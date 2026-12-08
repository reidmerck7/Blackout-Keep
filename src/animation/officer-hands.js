/* The officer's hands (0.19.0): three joints per finger and three for the thumb
   (production/characters/officer/hands/hand_rig.py).

   Each joint bends about its bone's own X axis: positive curls it toward the palm. At rest (the model's own
   shape) the gloved fingers already hang a little curled.

   Holding something, the fingers close around its handle: every joint of a finger bends together and a
   joint stops as soon as the part beyond it reaches the handle's surface (the ones further out keep going),
   so the fist wraps the real thickness of the grip instead of folding through it. Handles: the sword's grip
   (either hand: the free hand closes on it in two-handed moves when it is close enough), the carried torch's
   shaft (left), and the shield's strap handle (a closed fist). Otherwise the hand relaxes, or hangs limp
   when he falls. Poses blend toward their target, so catching and letting go take a moment. */

const HAND_FINGERS = ["index", "middle", "ring", "pinky"];
// Poses: per finger the bend of its three joints (radians), thumb likewise.
const HAND_POSES = {
  relaxed: { index: [0.1, 0.2, 0.1], middle: [0.14, 0.24, 0.12], ring: [0.18, 0.28, 0.14], pinky: [0.24, 0.3, 0.16], thumb: [0.1, 0.1, 0.1] },
  limp: { index: [0.2, 0.35, 0.2], middle: [0.24, 0.4, 0.22], ring: [0.28, 0.42, 0.24], pinky: [0.32, 0.45, 0.25], thumb: [0.05, 0.2, 0.15] },
  fist: { index: [1.35, 1.6, 0.95], middle: [1.45, 1.6, 0.95], ring: [1.5, 1.6, 0.95], pinky: [1.55, 1.55, 0.9], thumb: [0.55, 0.75, 0.7] },
};
// Closing on a handle: each joint's bend rate (relative) and limit, fingers and thumb.
const HAND_CLOSE = {
  rate: [1.0, 1.1, 0.75],
  max: [1.65, 1.8, 1.25],
  thumbRate: [0.7, 1.0, 1.0],
  thumbMax: [0.75, 1.1, 1.2],
  step: 0.04,
  pad: 0.015, // the glove's half-thickness: a joint's centre line stops this far out from the handle
};
// Handles, in the frame of what carries them: a segment (a, b) and a radius.
const HAND_HANDLES = {
  sword: { a: [0, -0.045, 0], b: [0, 0.15, 0], r: 0.021 }, // officer-sword.glb, measured
  torch: { a: [0, -0.3, 0], b: [0, -0.08, 0], r: 0.041 }, // torch-chain-quality.js: tapered leather shaft
};
const HAND_REACH = 0.075; // a free palm this close to the sword grip's axis closes on it

// Called once the model is bound: the chains, their axes and the palm, in each hand control's frame.
function officerHandRig(ctrl) {
  return ["L", "R"].map((side, i) => {
    const digit = (name) => {
      const joints = [1, 2, 3].map((k) => ctrl[name + k + side]);
      const bones = joints.map((c) => c.children.find((o) => o.isBone));
      const tip = new T.Vector3().fromArray(bones[2].userData.tip || [0, 0.025, 0]).applyQuaternion(bones[2].quaternion);
      return {
        joints,
        axis: bones.map((b) => new T.Vector3(1, 0, 0).applyQuaternion(b.quaternion)),
        offs: [joints[0].position.clone(), joints[1].position.clone(), joints[2].position.clone(), tip],
        bend: [0, 0, 0],
      };
    };
    const fingers = HAND_FINGERS.map(digit),
      thumb = digit("thumb");
    const palm = new T.Vector3();
    fingers.forEach((d) => palm.add(d.offs[0]));
    palm.multiplyScalar(0.25 * 0.6);
    return { side, i, hand: ctrl["hand" + side], fingers, thumb, palm, mode: "relaxed" };
  });
}

// Where a chain's joints and tip are, in the hand control's frame, for bends a.
const _hq = [new T.Quaternion(), new T.Quaternion(), new T.Quaternion()],
  _hr = new T.Quaternion();
function handChainPoints(d, a, out) {
  let q = _hr.identity();
  let p = out[0].copy(d.offs[0]);
  for (let k = 0; k < 3; k++) {
    q = _hq[k].copy(q).multiply(new T.Quaternion().setFromAxisAngle(d.axis[k], a[k]));
    out[k + 1].copy(d.offs[k + 1]).applyQuaternion(q).add(out[k]);
  }
  return out;
}
// Closest distance between segments p0-p1 and q0-q1.
function segSegDistance(p0, p1, q0, q1) {
  const d1 = p1.clone().sub(p0),
    d2 = q1.clone().sub(q0),
    r = p0.clone().sub(q0),
    a = d1.dot(d1),
    e = d2.dot(d2),
    f = d2.dot(r);
  let s, t;
  const c = d1.dot(r),
    b = d1.dot(d2),
    den = a * e - b * b;
  s = den > 1e-12 ? clamp((b * f - c * e) / den, 0, 1) : 0;
  t = (b * s + f) / e;
  if (t < 0) {
    t = 0;
    s = clamp(-c / a, 0, 1);
  } else if (t > 1) {
    t = 1;
    s = clamp((b - c) / a, 0, 1);
  }
  return p0.clone().addScaledVector(d1, s).distanceTo(q0.clone().addScaledVector(d2, t));
}
// Close one chain on a handle (segment ha-hb, radius r, in the hand's frame), starting from bends a0.
// All joints bend together; when the part beyond joint k would pass inside the handle, joints 0..k stop.
// A part that already starts inside (the handle sits through the palm's edge) may not go any deeper.
const _hp = [new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3()];
function closeChain(d, a0, ha, hb, r, rate, max) {
  const a = a0.slice(),
    live = [true, true, true],
    pts = handChainPoints(d, a, _hp),
    limit = [0, 1, 2].map((k) => Math.min(r + HAND_CLOSE.pad, segSegDistance(pts[k], pts[k + 1], ha, hb) - 0.002));
  for (let it = 0; it < 60 && live.some((x) => x); it++) {
    const next = a.map((x, k) => (live[k] ? Math.min(max[k], x + HAND_CLOSE.step * rate[k]) : x));
    handChainPoints(d, next, _hp);
    let hit = -1;
    for (let k = 2; k >= 0; k--)
      if (segSegDistance(_hp[k], _hp[k + 1], ha, hb) < limit[k]) {
        hit = k;
        break;
      }
    if (hit >= 0) {
      for (let k = 0; k <= hit; k++) live[k] = false;
      for (let k = hit + 1; k < 3; k++) a[k] = next[k]; // the joints beyond it carry on next time round
      continue;
    }
    for (let k = 0; k < 3; k++) {
      a[k] = next[k];
      if (a[k] >= max[k]) live[k] = false;
    }
  }
  return a;
}

// The handle each hand should hold this frame, in world space: { a, b, r } or null.
function officerHandHandle(f, h) {
  const at = (obj, H) => ({ a: obj.localToWorld(new T.Vector3(...H.a)), b: obj.localToWorld(new T.Vector3(...H.b)), r: H.r });
  const palmW = h.hand.localToWorld(h.palm.clone());
  if (f.swordMount && f.weapon && f.weapon.visible !== false) {
    const s = at(f.swordMount, HAND_HANDLES.sword);
    // f.freeLetGo: the free hand opens off the grip before a two-handed move's recovery pulls it away (officer-attack.js).
    if (h.i === 1 || (!f.freeLetGo && segSegDistance(palmW, palmW, s.a, s.b) < HAND_REACH)) {
      // Not when the sword has fallen out of this hand (collapse.js drops it).
      if (segSegDistance(palmW, palmW, s.a, s.b) < 0.12) return s;
    }
  }
  if (h.i === 0 && typeof torch !== "undefined" && typeof planted !== "undefined" && !planted && torch.parent) {
    const t = at(torch, HAND_HANDLES.torch);
    if (segSegDistance(palmW, palmW, t.a, t.b) < 0.12) return t;
  }
  return null;
}

// Per frame, after the arms, the sword and the torch are placed (rig-pose.js).
function officerHands(f, dt) {
  if (!f.hands) return;
  f.rig.updateMatrixWorld(true);
  const limp = typeof collapseActive === "function" && collapseActive(f),
    cs = limp && typeof collapseState !== "undefined" ? collapseState.get(f) : null; // the shield falls off in a death (0.18.6)
  const k = 1 - Math.exp(-dt * (limp ? 6 : 22));
  for (const h of f.hands) {
    let targets;
    const handle = officerHandHandle(f, h);
    if (h.i === 0 && typeof shieldOut !== "undefined" && shieldOut && f.shield && !handle && !(cs && cs.active && cs.props.some((p) => p.name === "shield" && p.free))) {
      h.mode = "shield";
      targets = HAND_POSES.fist;
    } else if (handle) {
      h.mode = "grip";
      const inv = h.hand.matrixWorld.clone().invert(),
        a = handle.a.applyMatrix4(inv),
        b = handle.b.applyMatrix4(inv);
      targets = {};
      HAND_FINGERS.forEach((n, j) => {
        targets[n] = closeChain(h.fingers[j], HAND_POSES.relaxed[n], a, b, handle.r, HAND_CLOSE.rate, HAND_CLOSE.max);
      });
      targets.thumb = closeChain(h.thumb, HAND_POSES.relaxed.thumb, a, b, handle.r, HAND_CLOSE.thumbRate, HAND_CLOSE.thumbMax);
    } else {
      h.mode = limp ? "limp" : "relaxed";
      targets = HAND_POSES[h.mode];
    }
    const apply = (d, t) => {
      for (let j = 0; j < 3; j++) {
        d.bend[j] += (t[j] - d.bend[j]) * k;
        d.joints[j].quaternion.setFromAxisAngle(d.axis[j], d.bend[j]);
      }
    };
    HAND_FINGERS.forEach((n, j) => apply(h.fingers[j], targets[n]));
    apply(h.thumb, targets.thumb);
  }
  f.rig.updateMatrixWorld(true);
}
