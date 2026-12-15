"""Zone 1 Rodin bodies (0.48.4): the Crawler and the Gaoler from Astra's turnarounds (project files
zone1-enemies/astra-output/turnarounds.zip) through Rodin Gen-2.5 Low (zone1-enemies/rodin/<Name>_base_basic_pbr.glb).
Rigged on the officer's own skeleton (assets/characters/officer.glb) so every officer clip and the foe pose code run on
them: the Rodin mesh is scaled to the officer's 1.91 m, decimated, the officer's armature joints are moved onto this
body's shoulders, elbows, hands, hips, knees and feet, and each vertex is weighted to its nearest limb segments
(smooth inverse-distance falloff, kept to its own side for arms and legs; no bone heat, the Rodin mesh isn't
manifold). The game scales the rig to the design height (Crawler 1.7 m upright, Gaoler 2.1 m).
Run: python3 -I rodin_body_build.py RODIN.glb OUT.glb [tris]"""
import bpy, bmesh, sys, os, numpy as np
from mathutils import Vector
SRC, OUT = sys.argv[1], sys.argv[2]
TRIS = int(sys.argv[3]) if len(sys.argv) > 3 else 18000
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../.."))
H = 1.91
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "assets/characters/officer.glb"))
arm = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]
for o in [o for o in bpy.data.objects if o.type == "MESH"]: bpy.data.objects.remove(o)
bpy.ops.import_scene.gltf(filepath=SRC)
body = [o for o in bpy.data.objects if o.type == "MESH"][0]
for o in [o for o in bpy.data.objects if o.type == "MESH" and o != body]: bpy.data.objects.remove(o)
bpy.context.view_layer.objects.active = body
bpy.ops.object.select_all(action="DESELECT"); body.select_set(True)
body.parent = None
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
V = np.array([v.co[:] for v in body.data.vertices])
lo, hi = V.min(0), V.max(0)
s = H / (hi[2] - lo[2])
off = Vector((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]))
for v in body.data.vertices: v.co = (v.co + off) * s
# decimate
tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
m = body.modifiers.new("dec", "DECIMATE"); m.ratio = min(1.0, TRIS / tris)
bpy.ops.object.modifier_apply(modifier="dec")
V = np.array([v.co[:] for v in body.data.vertices])
print("body", tris, "->", sum(len(p.vertices) - 2 for p in body.data.polygons), "tris; scale", round(s, 3))
# ---- landmarks from the mesh (A-pose, facing -y) ----
def slab(z0, z1, side=None):
    q = V[(V[:, 2] > z0) & (V[:, 2] < z1)]
    if side: q = q[q[:, 0] * side > 0.02]
    return q
L = {}
for side, sx in (("L", 1), ("R", -1)):
    S = V[V[:, 0] * sx > 0]
    tip = S[np.argmax(S[:, 0] * sx)]                         # the furthest-out point: finger tips
    # hand: up the arm from the tip; wrist ~0.17 m (scaled) up the line toward the shoulder
    sh_z = 0.745 * H
    torso = slab(sh_z - 0.08, sh_z, sx)
    sh_x = np.percentile(torso[:, 0] * sx, 80) - 0.07           # just inside the outside of the shoulder
    shoulder = np.array([sh_x * sx, np.median(torso[:, 1]), sh_z - 0.02])
    d = tip - shoulder; Ld = np.linalg.norm(d); u = d / Ld
    hand = shoulder + u * (Ld - 0.19)
    elbow = shoulder + u * (Ld - 0.19) * 0.5 + np.array([0, 0.03, 0])
    # legs: the leg's centre at knee and ankle height
    def leg_c(z):
        q = slab(z - 0.04, z + 0.04, sx); q = q[np.abs(q[:, 0]) < 0.35]
        return np.array([np.median(q[:, 0]), np.median(q[:, 1]), z])
    hip = np.array([0.1 * sx * (np.percentile(slab(0.45 * H, 0.47 * H, sx)[:, 0] * sx, 50) / 0.1), 0.0, 0.466 * H])
    knee = leg_c(0.288 * H); ankle = leg_c(0.052 * H)
    hip[0] = (hip[0] + knee[0]) / 2
    L[side] = dict(shoulder=shoulder, elbow=elbow, hand=hand, tip=tip, hip=hip, knee=knee, ankle=ankle)
    print(side, {k: [round(x, 3) for x in v] for k, v in L[side].items()})
# Symmetrise (rags, hair and key rings skew one side): average |x| and y of both sides; hips over the knees.
for k in L["L"]:
    a, b = L["L"][k], L["R"][k]
    x, y, z = (abs(a[0]) + abs(b[0])) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2
    if k == "shoulder": x = max(abs(a[0]), abs(b[0]))
    L["L"][k] = np.array([x, y, z]); L["R"][k] = np.array([-x, y, z])
for sd, sx in (("L", 1), ("R", -1)):
    L[sd]["hip"] = np.array([sx * max(0.09, abs(L[sd]["knee"][0])), 0.0, 0.466 * H])
    L[sd]["knee"][1] = min(L[sd]["knee"][1], 0.0) * 0.3   # aprons and rags hang in front of the knee
    d = L[sd]["hand"] - L[sd]["shoulder"]
    L[sd]["elbow"] = L[sd]["shoulder"] + d * 0.5 + np.array([0, 0.03, 0])
print("sym", {k: [round(x, 3) for x in v] for k, v in L["L"].items()})
# ---- move the officer joints onto them ----
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
E = arm.data.edit_bones
def move_chain(names, new_heads, last_tail):
    for i, n in enumerate(names):
        b = E[n]; old = b.head.copy()
        b.head = Vector(new_heads[i]); b.tail = Vector(new_heads[i + 1] if i + 1 < len(names) else last_tail)
for side in ("L", "R"):
    P = L[side]
    clav = E["clavicle." + side]; clav.tail = Vector(P["shoulder"])
    # keep each moved child's whole subtree with it (fingers ride with the hand)
    hand_old = E["hand." + side].head.copy()
    move_chain(["upper_arm." + side, "forearm." + side, "hand." + side], [P["shoulder"], P["elbow"], P["hand"]], P["hand"] + (P["tip"] - P["hand"]) * 0.35)
    dh = E["hand." + side].head - hand_old
    for b in E:
        if b.parent and b.name not in ("hand." + side,) and any(b.name.startswith(k) and b.name.endswith("." + side) for k in ("fingers", "index", "middle", "ring", "pinky", "thumb")):
            b.head += dh; b.tail += dh
    foot = E["foot." + side]; toe = E["toe." + side]
    ft = Vector(P["ankle"]) + (foot.tail - foot.head); tt = ft + (toe.tail - toe.head)
    move_chain(["thigh." + side, "shin." + side], [P["hip"], P["knee"]], P["ankle"])
    foot.head = Vector(P["ankle"]); foot.tail = ft; toe.head = ft; toe.tail = tt
bpy.ops.object.mode_set(mode="OBJECT")
# ---- weights: nearest limb segments ----
DEF = ["hips", "spine", "chest", "upper_chest", "neck", "head"] + [n + "." + s for s in "LR" for n in ("clavicle", "upper_arm", "forearm", "hand", "thigh", "shin", "foot", "toe")]
segs = []
for n in DEF:
    b = arm.data.bones[n]; segs.append((n, np.array(b.head_local[:]), np.array(b.tail_local[:])))
def seg_dist(P, a, b):
    ab = b - a; t = np.clip(((P - a) @ ab) / max(ab @ ab, 1e-9), 0, 1)
    return np.linalg.norm(P - (a + t[:, None] * ab), axis=1)
D = np.stack([seg_dist(V, a, b) for _, a, b in segs], 1)
side = np.sign(V[:, 0])
for j, (n, a, b) in enumerate(segs):
    if n.endswith(".L"): D[side < -0.0, j] += 0.5 if not n.startswith("clavicle") else 0.2
    if n.endswith(".R"): D[side > 0.0, j] += 0.5 if not n.startswith("clavicle") else 0.2
    if n.startswith(("thigh", "shin", "foot", "toe")): D[V[:, 2] > 0.5 * H, j] += 0.6  # legs don't take the hands
W = 1.0 / np.maximum(D, 0.01) ** 5
top = np.argsort(-W, 1)[:, :3]
mask = np.zeros_like(W); np.put_along_axis(mask, top, 1, 1); W *= mask; W /= W.sum(1, keepdims=True)
for n in DEF: body.vertex_groups.new(name=n)
for i in range(len(V)):
    for j in top[i]:
        if W[i, j] > 0.02: body.vertex_groups[DEF[j]].add([i], float(W[i, j]), "REPLACE")
body.parent = arm
mod = body.modifiers.new("arm", "ARMATURE"); mod.object = arm
body.name = "FoeBody"
# textures to 1K
for img in bpy.data.images:
    if img.size[0] > 1024: img.scale(1024, 1024)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_skins=True, export_animations=False,
                          export_image_format="JPEG", export_jpeg_quality=85)
print("wrote", OUT, os.path.getsize(OUT))
