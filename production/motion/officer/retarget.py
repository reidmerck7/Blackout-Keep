"""Retarget CMU BVH locomotion onto the officer's control joints and write looping clips.

Control space: every control rests with identity rotation, world-aligned, arms hanging down;
x = the character's left, y = up, z = forward. A control's world rotation at time t is
    C * R_src(t) * S^-1 * A
where C maps the clip's world into game axes (mean facing -> +z), S maps the source's rest
pose into the same axes, and A turns our rest bone direction onto the source's rest direction.
"""
import json, sys
import numpy as np
from bvh import BVH

CONTROLS = [
    # control, source joint, parent control, child control used for the rest direction
    ("hips", "Hips", None, "spine"),
    ("spine", "LowerBack", "hips", "chest"),
    ("chest", "Spine", "spine", "upperChest"),
    ("upperChest", "Spine1", "chest", "neck"),
    ("neck", "Neck", "upperChest", "head"),
    ("head", "Head", "neck", None),
    ("clavicleL", "LeftShoulder", "upperChest", "upperArmL"),
    ("upperArmL", "LeftArm", "clavicleL", "forearmL"),
    ("forearmL", "LeftForeArm", "upperArmL", "handL"),
    ("handL", "LeftHand", "forearmL", None),
    ("clavicleR", "RightShoulder", "upperChest", "upperArmR"),
    ("upperArmR", "RightArm", "clavicleR", "forearmR"),
    ("forearmR", "RightForeArm", "upperArmR", "handR"),
    ("handR", "RightHand", "forearmR", None),
    ("thighL", "LeftUpLeg", "hips", "shinL"),
    ("shinL", "LeftLeg", "thighL", "footL"),
    ("footL", "LeftFoot", "shinL", "toeL"),
    ("toeL", "LeftToeBase", "footL", None),
    ("thighR", "RightUpLeg", "hips", "shinR"),
    ("shinR", "RightLeg", "thighR", "footR"),
    ("footR", "RightFoot", "shinR", "toeR"),
    ("toeR", "RightToeBase", "footR", None),
]
SRC_CHILD = {"Hips": "Spine", "LowerBack": "Spine", "Spine": "Spine1", "Spine1": "Neck1", "Neck": "Neck1",
             "Head": "Head_end", "LeftShoulder": "LeftArm", "LeftArm": "LeftForeArm", "LeftForeArm": "LeftHand",
             "LeftHand": "LeftHandIndex1", "RightShoulder": "RightArm", "RightArm": "RightForeArm",
             "RightForeArm": "RightHand", "RightHand": "RightHandIndex1", "LeftUpLeg": "LeftLeg",
             "LeftLeg": "LeftFoot", "LeftFoot": "LeftToeBase", "LeftToeBase": "LeftToeBase_end",
             "RightUpLeg": "RightLeg", "RightLeg": "RightFoot", "RightFoot": "RightToeBase",
             "RightToeBase": "RightToeBase_end"}


def norm(v):
    return v / np.linalg.norm(v)


def frame_from(left, up):
    """Rows: left (x), up (y), forward (z) — maps world vectors into character axes."""
    up = norm(up)
    left = norm(left - up * left.dot(up))
    fwd = np.cross(left, up)  # left x up = forward in a right-handed frame with x=left, y=up
    return np.stack([left, up, fwd])


def align(a, b):
    """Smallest rotation matrix turning unit vector a onto b."""
    a, b = norm(a), norm(b)
    v = np.cross(a, b); c = a.dot(b)
    if c < -0.9999:
        axis = norm(np.cross(a, [1, 0, 0]) if abs(a[0]) < 0.9 else np.cross(a, [0, 1, 0]))
        return 2 * np.outer(axis, axis) - np.eye(3)
    vx = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + vx + vx @ vx / (1 + c)


def quat(m):
    t = np.trace(m)
    if t > 0:
        s = np.sqrt(t + 1) * 2
        return [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, 0.25 * s]
    i = int(np.argmax([m[0, 0], m[1, 1], m[2, 2]]))
    if i == 0:
        s = np.sqrt(1 + m[0, 0] - m[1, 1] - m[2, 2]) * 2
        return [0.25 * s, (m[0, 1] + m[1, 0]) / s, (m[0, 2] + m[2, 0]) / s, (m[2, 1] - m[1, 2]) / s]
    if i == 1:
        s = np.sqrt(1 + m[1, 1] - m[0, 0] - m[2, 2]) * 2
        return [(m[0, 1] + m[1, 0]) / s, 0.25 * s, (m[1, 2] + m[2, 1]) / s, (m[0, 2] - m[2, 0]) / s]
    s = np.sqrt(1 + m[2, 2] - m[0, 0] - m[1, 1]) * 2
    return [(m[0, 2] + m[2, 0]) / s, (m[1, 2] + m[2, 1]) / s, 0.25 * s, (m[1, 0] - m[0, 1]) / s]


def retarget(path, our_rest, leg_length, samples=40, search=None):
    b = BVH(path)
    pos, rot = b.fk()
    idx = {n: i for i, n in enumerate(b.names)}
    rest = b.rest()
    up = np.array([0.0, 1.0, 0.0])
    S = frame_from(rest[idx["LeftUpLeg"]] - rest[idx["RightUpLeg"]], up)
    src_leg = np.linalg.norm(rest[idx["LeftUpLeg"]] - rest[idx["LeftFoot"]])
    scale = leg_length / src_leg
    # Mean facing over the clip -> game axes.
    lr = pos[:, idx["LeftUpLeg"]] - pos[:, idx["RightUpLeg"]]
    C = frame_from(lr.mean(0), up)
    # Rest-direction alignment per control.
    A = {}
    for ctrl, src, parent, child in CONTROLS:
        if child is None:
            A[ctrl] = np.eye(3)
            continue
        d_our = our_rest[child] - our_rest[ctrl]
        d_src = S @ (rest[idx[SRC_CHILD[src]]] - rest[idx[src]])
        A[ctrl] = align(d_our, d_src)
    # Gait cycle: from a left-foot low point to the next comparable pose ~1 cycle later.
    hips = pos[:, idx["Hips"]] @ C.T
    lf = pos[:, idx["LeftFoot"]] @ C.T
    rf = pos[:, idx["RightFoot"]] @ C.T
    speed = np.median(np.linalg.norm(np.diff(hips[:, [0, 2]], axis=0), axis=1)) / b.dt
    rel = lf[:, 2] - hips[:, 2]  # left foot ahead of hips (forward)
    win = 15
    peaks = [i for i in range(1, len(rel) - 1) if rel[i] == rel[max(0, i - win):i + win + 1].max() and rel[i] > np.median(rel)]
    start, end = peaks[0], peaks[1]
    if search:
        start, end = search
    cycle = np.arange(start, end)
    travel = hips[end, 2] - hips[start, 2]
    # Joint world rotations in game axes, relative to the source rest.
    Sinv = S.T
    world = {ctrl: np.einsum("ij,fjk,kl,lm->fim", C, rot[:, idx[src]], Sinv, A[ctrl]) for ctrl, src, _, _ in CONTROLS}
    out = []
    n = end - start
    for k in range(samples):
        t = start + k * n / samples
        f0 = int(np.floor(t)); a = t - f0; f1 = min(f0 + 1, len(rot) - 1)
        row = {}
        locals_ = {}
        for ctrl, src, parent, _ in CONTROLS:
            w = world[ctrl][f0] if a < 0.5 else world[ctrl][f1]
            if parent is None:
                local = w
            else:
                pw = world[parent][f0] if a < 0.5 else world[parent][f1]
                local = pw.T @ w
            u, _, vt = np.linalg.svd(local)
            row[ctrl] = quat(u @ vt)
        # Pelvis offset (in place): remove the straight-line travel.
        h = hips[f0] * (1 - a) + hips[f1] * a
        lin = hips[start] + (hips[end] - hips[start]) * (t - start) / n
        off = (h - lin) * scale
        row["bodyOffset"] = [off[0], h[1] * scale, off[2]]
        out.append(row)
    mean_y = np.mean([r["bodyOffset"][1] for r in out])
    for r in out:
        r["bodyOffset"][1] -= mean_y
    return {
        "source": path, "samples": out, "stride": float(abs(travel) * scale),
        "seconds": float(n * b.dt), "speed": float(abs(travel) * scale / (n * b.dt)),
    }


if __name__ == "__main__":
    rest = json.load(open(sys.argv[1]))
    our = {k: np.array(v) for k, v in rest["joints"].items()}
    clips = {}
    for name, path in [("walk", "16_21.bvh"), ("jog", "16_35.bvh"), ("run", "09_01.bvh")]:
        clips[name] = retarget(path, our, rest["leg"])
        print(name, "stride %.2f m, %.2f s, %.2f m/s" % (clips[name]["stride"], clips[name]["seconds"], clips[name]["speed"]))
    json.dump(clips, open(sys.argv[2], "w"))
