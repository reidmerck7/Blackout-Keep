/* Weapon-hand paths for the enemies' blade moves (0.49.1). The first-pass keys only turned the arm joints, so a
   slash never reached forward: the blade stayed ~1 m from the body and the cone hit test hid it. Now the weapon hand
   follows an authored path through the move (rig space: x = the foe's left, y up from its feet, z forward) by
   two-bone IK, and the hand turns so the blade points along the authored direction. Path shapes follow the
   reference: wound back behind the shoulder on the load, the arm reaching full length at contact with the blade
   level and forward, and a follow-through that carries low across the body before the recovery (Astra W1/W2:
   "the whole torso folds", "the shield comes forward before the sword clears the helmet").
   Times are the first-pass move times: foe-timing.js warps them with the rest of the move.
   Keys: [t, [hand x, y, z], [blade dir x, y, z]]. GUARD is the carriage's hand. */
const FOE_GUARD_HAND = [[-0.22, 1.02, 0.3], [0, 0.75, 0.65]];
const FOE_HAND = {
  combo: [
    [0, ...FOE_GUARD_HAND],
    [0.5, [-0.52, 1.45, -0.05], [-0.5, 0.55, -0.7]],
    [0.62, [-0.42, 1.32, 0.42], [-0.8, 0.1, 0.6]],
    [0.7, [-0.02, 1.2, 0.66], [-0.05, -0.05, 1]],
    [0.8, [0.4, 1.04, 0.38], [0.85, -0.25, 0.4]],
    [1.05, [0.42, 1.36, 0.12], [0.7, 0.4, -0.45]],
    [1.2, [0.25, 1.25, 0.52], [0.6, 0, 0.8]],
    [1.28, [-0.05, 1.16, 0.66], [0, -0.05, 1]],
    [1.38, [-0.44, 1.0, 0.36], [-0.85, -0.25, 0.4]],
    [1.75, [-0.34, 0.96, 0.32], [-0.35, 0.35, 0.85]],
    [2.05, ...FOE_GUARD_HAND],
  ],
  overhead: [
    [0, ...FOE_GUARD_HAND],
    [0.75, [-0.15, 1.95, -0.05], [0, 0.3, -0.95]],
    [0.92, [-0.12, 2.0, -0.1], [0, -0.3, -0.95]],
    [1.0, [-0.08, 1.78, 0.42], [0, 0.6, 0.8]],
    [1.06, [-0.05, 1.18, 0.68], [0, -0.5, 0.87]],
    [1.14, [-0.05, 0.85, 0.62], [0, -0.85, 0.5]],
    [1.5, [-0.08, 0.8, 0.56], [0, -0.7, 0.7]],
    [1.95, ...FOE_GUARD_HAND],
  ],
  thrust: [
    [0, ...FOE_GUARD_HAND],
    [0.38, [-0.3, 1.25, -0.15], [0, 0.1, 1]],
    [0.5, [-0.2, 1.25, 0.3], [0, 0, 1]],
    [0.58, [-0.08, 1.25, 0.72], [0.05, -0.05, 1]],
    [0.85, [-0.15, 1.2, 0.55], [0, 0.1, 1]],
    [1.35, ...FOE_GUARD_HAND],
  ],
  lunge: [
    [0, ...FOE_GUARD_HAND],
    [0.62, [-0.5, 1.4, 0.0], [-0.6, 0.4, -0.6]],
    [0.76, [0, 1.15, 0.68], [0, -0.05, 1]],
    [0.86, [0.38, 1.0, 0.4], [0.85, -0.3, 0.4]],
    [1.25, [0.3, 0.98, 0.35], [0.6, 0, 0.8]],
    [1.7, ...FOE_GUARD_HAND],
  ],
  sweep: [
    [0, ...FOE_GUARD_HAND],
    [0.6, [-0.55, 0.9, -0.1], [-0.7, -0.2, -0.6]],
    [0.82, [-0.3, 0.75, 0.58], [-0.7, -0.25, 0.65]],
    [0.9, [0.1, 0.7, 0.68], [0.2, -0.3, 0.93]],
    [1.0, [0.45, 0.75, 0.35], [0.9, -0.2, 0.3]],
    [1.25, [0.4, 0.8, 0.3], [0.6, 0, 0.8]],
    [1.75, ...FOE_GUARD_HAND],
  ],
  feint: [
    [0, ...FOE_GUARD_HAND],
    [0.7, [-0.15, 1.95, -0.05], [0, 0.3, -0.95]],
    [0.85, [-0.25, 1.35, 0.0], [0, 0.1, 1]],
    [1.0, [-0.15, 1.25, 0.4], [0, 0, 1]],
    [1.06, [-0.05, 1.25, 0.72], [0.05, -0.05, 1]],
    [1.3, [-0.12, 1.2, 0.5], [0, 0.1, 1]],
    [1.75, ...FOE_GUARD_HAND],
  ],
  rising: [
    [0, ...FOE_GUARD_HAND],
    [0.22, [-0.35, 0.75, 0.25], [-0.3, -0.6, 0.7]],
    [0.34, [-0.15, 1.1, 0.62], [0.1, 0.5, 0.85]],
    [0.42, [0.05, 1.65, 0.45], [0.1, 0.9, 0.3]],
    [0.7, [-0.05, 1.6, 0.35], [0, 0.9, 0.2]],
    [1.1, ...FOE_GUARD_HAND],
  ],
  counter: [
    [0, ...FOE_GUARD_HAND],
    [0.2, [-0.45, 1.3, 0.1], [-0.6, 0.3, -0.5]],
    [0.3, [0, 1.2, 0.64], [0, -0.05, 1]],
    [0.4, [0.38, 1.05, 0.4], [0.85, -0.2, 0.4]],
    [0.7, [0.3, 1.0, 0.36], [0.5, 0.2, 0.8]],
    [1.05, ...FOE_GUARD_HAND],
  ],
};
// The Thrower's belt knife (left hand).
const FOE_HAND_L = {
  knife: [
    [0, [0.22, 1.0, 0.25], [0, 0.4, 0.9]],
    [0.16, [0.28, 1.2, -0.02], [0, 0, 1]],
    [0.3, [0.1, 1.2, 0.66], [-0.05, -0.05, 1]],
    [0.45, [0.18, 1.15, 0.42], [0, 0.1, 1]],
    [0.9, [0.22, 1.0, 0.25], [0, 0.4, 0.9]],
  ],
};
const _fh = [new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3()],
  _fhq = new T.Quaternion(),
  _fhq2 = new T.Quaternion();
// Catmull-Rom through the key positions; the blade direction blends between keys.
function foeHandAt(K, t) {
  let i = 0;
  while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const a = K[i],
    b = K[i + 1],
    u = clamp((t - a[0]) / Math.max(1e-4, b[0] - a[0]), 0, 1),
    p0 = K[Math.max(0, i - 1)][1],
    p3 = K[Math.min(K.length - 1, i + 2)][1],
    s = foeCurve(b[3], u),
    v = b[3] ? s : u, // a curved key moves along the path at its curve's pace (0.53.1)
    pos = [0, 1, 2].map((j) => {
      const P0 = p0[j], P1 = a[1][j], P2 = b[1][j], P3 = p3[j], u = v;
      return 0.5 * (2 * P1 + (-P0 + P2) * u + (2 * P0 - 5 * P1 + 4 * P2 - P3) * u * u + (-P0 + 3 * P1 - 3 * P2 + P3) * u * u * u);
    }),
    dir = new T.Vector3(...a[2]).normalize().lerp(new T.Vector3(...b[2]).normalize(), s).normalize();
  return { pos: new T.Vector3(...pos), dir };
}
// The hand runs this far behind the move's clock (0.53.1, the Gaoler: the hips and chest fire first, the arm after).
const FOE_HAND_LAG = {};
const FOE_HAND_SPRING = { G: 9, W: 11, T: 11 }; // Hz (0.55.7)
// Pose the weapon arm along the move's path (after the feet, so the body is final).
function foeHands(e, dt) {
  const m = e.state === "attack" && e.move,
    f = e.f;
  for (const [table, arm, obj, pole] of [
    [FOE_HAND, f.arms && f.arms[1], f.foeSword || (f.foeHook && f.foeHook.userData.held && f.foeHook), new T.Vector3(-0.9, -0.5, -0.4)],
    [FOE_HAND_L, f.arms && f.arms[0], f.foeKnife, new T.Vector3(0.9, -0.5, -0.4)],
  ]) {
    const K = m && table[m.k];
    // A path with no held weapon (the Gaoler's hook out on its chain, 0.53.1) still places the fist.
    if (!K || !arm || (!obj && !(table === FOE_HAND && (m.M.hook || f.hookBlend)))) continue;
    const w = clamp(Math.min(m.t / 0.12, (m.M.dur - m.t) / 0.15), 0, 1);
    if (w <= 0) continue;
    const H = foeHandAt(K, Math.max(0, m.t - (FOE_HAND_LAG[e.type] || 0))),
      rig = f.rig;
    rig.updateMatrixWorld(true);
    // Into a move, the fist starts from where it last was (0.53.1: a chained blow no longer pops from the last
    // blow's follow-through back to the carriage); out of it, it hands back to the pose.
    const ht = table === FOE_HAND ? "handFrom" : "handFromL";
    if (!m[ht]) (m[ht] = (arm.last && arm.last.clone()) || rig.worldToLocal(arm.hand.getWorldPosition(new T.Vector3()))), (m[ht + "T"] = m.t);
    const u0 = (m.t - m[ht + "T"]) / 0.12,
      into = u0 < 1;
    let target = rig.localToWorld(into ? m[ht].clone().lerp(H.pos, ease(clamp(u0, 0, 1))) : H.pos.clone());
    // 0.55.7: the fist follows its path through a stiff, nearly critically damped spring (FOE_HAND_SPRING Hz), in rig
    // space. The keyed paths have velocity kinks at key joins and where a held tell lets go (Reid: "kinda jerky";
    // foe_jerk.py gslam 63 cm/f^2 at the drop); the spring rounds them off without slowing the blow much (~25 ms).
    const hz = FOE_HAND_SPRING[e.type];
    if (hz && dt > 0 && dt < 0.1) {
      const loc = rig.worldToLocal(target.clone()), sk = table === FOE_HAND ? "handSm" : "handSmL";
      let S = m[sk];
      if (!S) S = m[sk] = { p: rig.worldToLocal(arm.hand.getWorldPosition(new T.Vector3())), v: arm.lastV && clock - arm.lastVT < 0.05 ? arm.lastV.clone() : new T.Vector3() };
      const w = 2 * Math.PI * hz, z = 0.9, n = Math.ceil(dt / 0.005), h = dt / n;
      for (let i = 0; i < n; i++) {
        S.v.addScaledVector(loc.clone().sub(S.p), w * w * h).multiplyScalar(1 - 2 * z * w * h);
        S.p.addScaledVector(S.v, h);
      }
      arm.lastV = S.v.clone();
      arm.lastVT = clock;
      target = rig.localToWorld(S.p.clone());
    }
    const cur = arm.hand.getWorldPosition(_fh[0]);
    limb(arm.upper, arm.lower, arm.hand.position, into ? target.clone() : cur.lerp(target, w).clone(), pole);
    arm.upper.updateMatrixWorld(true);
    if (!obj) continue;
    // Turn the hand so the blade lies along the path's direction.
    const A = strikeAxis(obj),
      axisW = _fh[1].copy(A.b).sub(A.a).normalize().transformDirection(obj.matrixWorld),
      want = _fh[2].copy(H.dir).transformDirection(rig.matrixWorld),
      handW = arm.hand.getWorldQuaternion(_fhq),
      turnQ = _fhq2.setFromUnitVectors(axisW, want);
    const goalW = turnQ.multiply(handW),
      parentW = arm.lower.getWorldQuaternion(new T.Quaternion()).invert();
    arm.hand.quaternion.slerp(parentW.multiply(goalW), w);
  }
  // Where each fist ended this frame (rig space), for the next move to start from.
  if (f.arms) for (const arm of f.arms) if (arm) arm.last = f.rig.worldToLocal(arm.hand.getWorldPosition(arm.last || new T.Vector3()));
}

// ---- the Gaoler (0.50.0): body keys and the held hook's paths (final times, Astra G1/G2; foe-gaoler.js) ----
const G_GUARD = [[-0.25, 0.95, 0.3], [0, -0.3, 1]];
Object.assign(FOE_HAND, {
  // G1: lift with the knee rising while the hook is still behind him, crest, a ~0.1 s fall, the floor at 1.57, stays low.
  gslam: [
    [0, ...G_GUARD],
    [0.5, [-0.25, 1.5, 0.0], [0, 0.7, -0.7]],
    [1.1, [-0.15, 2.05, -0.25], [0, -0.2, -1]],
    [1.35, [-0.12, 1.95, -0.2], [0, -0.4, -0.9]],
    [1.47, [-0.05, 1.45, 0.55], [0, 0.3, 0.95]],
    [1.57, [0, 0.55, 0.78], [0, -0.9, 0.4]],
    [2.3, [0, 0.5, 0.72], [0, -0.85, 0.5]],
    [3.3, ...G_GUARD],
  ],
  // G2: folds, low scoop across, up and reload, the arms stretched wide (the tell), the flat return.
  gsweep: [
    [0, ...G_GUARD],
    [0.9, [-0.45, 1.2, -0.3], [-0.6, 0.3, -0.7]],
    [1.5, [-0.55, 0.6, 0.1], [-0.7, -0.5, 0.4]],
    [1.8, [0.0, 0.5, 0.78], [0.1, -0.4, 0.9]],
    [1.95, [0.45, 1.0, 0.5], [0.7, 0.4, 0.6]],
    [2.35, [0.6, 1.5, -0.1], [0.6, 0.6, -0.5]],
    [2.7, [0.72, 1.2, 0.25], [1, 0, 0.1]],
    [3.0, [0, 1.05, 0.82], [0, -0.1, 1]],
    [3.15, [-0.6, 1.0, 0.35], [-0.9, -0.2, 0.3]],
    [3.75, ...G_GUARD],
  ],
});
Object.assign(FOE_KEYS, {
  gslam: [[0, {}], [0.7, { spine: [-0.25, 0, 0], chest: [-0.1, 0, 0], by: 0.02 }],
    [1.2, { spine: [-0.35, 0, 0], chest: [-0.15, 0, 0], thighR: [-1.1, 0, 0], shinR: [1.2, 0, 0] }],
    [1.45, { spine: [-0.3, 0, 0], thighR: [-0.5, 0, 0], shinR: [0.4, 0, 0] }],
    [1.57, { spine: [0.6, 0, 0], chest: [0.2, 0, 0], neck: [-0.3, 0, 0], by: -0.35 }],
    [2.3, { spine: [0.55, 0, 0], chest: [0.15, 0, 0], neck: [-0.25, 0, 0], by: -0.32 }], [3.3, {}]],
  gsweep: [[0, {}], [0.9, { spine: [0.1, -0.7, 0], chest: [0, -0.3, 0], by: -0.05 }], [1.5, { spine: [0.4, -0.5, 0], by: -0.22 }],
    [1.8, { spine: [0.35, 0.3, 0], by: -0.2 }], [2.35, { spine: [0, 0.6, 0], chest: [0, 0.3, 0], by: -0.05 }],
    [2.7, { spine: [0.05, 0.75, 0], chest: [0, 0.35, 0], upperArmL: [-0.2, 0, 1.2], by: -0.1 }],
    [3.0, { spine: [0.15, -0.6, 0], chest: [0, -0.3, 0], by: -0.15 }], [3.75, {}]],
  gcast: [[0, {}], [0.3, { spine: [0, -0.4, 0], upperArmR: [0.3, -0.6, -0.6], forearmR: [-0.6, 0, 0] }],
    [0.45, { spine: [0.15, 0.3, 0], upperArmR: [-1.5, 0.2, -0.1], forearmR: [0, 0, 0] }],
    [1.0, { spine: [-0.25, 0, 0], upperArmR: [-1.2, 0, -0.2], forearmR: [-0.3, 0, 0], upperArmL: [-0.9, 0, 0.2], forearmL: [-0.6, 0, 0], by: -0.12 }],
    [1.25, { spine: [-0.35, 0.4, 0], upperArmR: [-0.4, 0.3, -0.3], forearmR: [-1.2, 0, 0], upperArmL: [-0.3, 0, 0.2], forearmL: [-1.3, 0, 0], by: -0.15 }],
    [1.55, { spine: [0.3, -0.3, 0], upperArmR: [-1.3, -0.3, -0.4], forearmR: [0.2, 0, 0], bz: 0.1 }], [2.3, {}]],
  gswing: [[0, {}], [0.55, { spine: [0, -0.5, 0], upperArmR: [-0.6, -0.8, -1.0] }],
    [1.0, { spine: [0.1, -0.3, 0], upperArmR: [-1.2, -0.6, -1.2], by: -0.08 }],
    [1.6, { spine: [0.1, 0.6, 0], upperArmR: [-1.2, 1.2, -1.2], by: -0.1 }], [2.2, { spine: [0, 0.2, 0], upperArmR: [-0.6, 0.3, -0.5] }], [2.6, {}]],
  // Astra G7: cast into a long forward lunge, stays folded while the hook lies out, hand back past the hip as he rises.
  gdrag: [[0, {}], [0.35, { spine: [-0.1, -0.4, 0], upperArmR: [-0.2, -0.6, -0.5], forearmR: [-0.8, 0, 0] }],
    [0.55, { spine: [0.45, 0.2, 0], chest: [0.15, 0, 0], upperArmR: [-1.6, 0.2, -0.2], by: -0.2 }],
    [1.3, { spine: [0.5, 0, 0], chest: [0.15, 0, 0], upperArmR: [-1.2, 0, -0.2], by: -0.24 }],
    [1.85, { spine: [0.05, -0.3, 0], upperArmR: [0.5, -0.2, -0.3], forearmR: [-0.9, 0, 0], upperArmL: [-0.4, 0, 0.2], forearmL: [-1.2, 0, 0], by: -0.14 }],
    [2.7, {}]],
  gbarge: [[0, {}], [0.4, { spine: [0.25, -0.6, 0], chest: [0, -0.3, 0], upperArmL: [-0.3, 0, 0.6], forearmL: [-1.4, 0, 0], by: -0.12 }],
    [0.75, { spine: [0.35, -0.8, 0], chest: [0, -0.35, 0], upperArmL: [-0.4, 0, 0.7], forearmL: [-1.5, 0, 0], by: -0.18, bz: 0.15 }],
    [1.2, { spine: [0.2, -0.4, 0], by: -0.12 }], [1.9, {}]],
  // Astra G8/G8F: the hand stays up and close while it whirls; the break opens into a shoulder-wide arc, a knee lift,
  // the arm goes up again and the slam lands on that second descent; folded, then a slow rise.
  gspin: [[0, {}], [0.4, { upperArmR: [-2.2, 0, -0.4], forearmR: [-0.6, 0, 0], spine: [-0.1, 0, 0] }],
    [2.6, { upperArmR: [-2.3, 0, -0.4], forearmR: [-0.5, 0, 0], spine: [-0.1, 0, 0] }],
    [3.0, { upperArmR: [-1.2, 0.8, -1.2], forearmR: [-0.2, 0, 0], spine: [0, -0.5, 0], thighL: [-1.1, 0, 0], shinL: [1.3, 0, 0] }],
    [3.35, { upperArmR: [-2.9, 0, -0.2], forearmR: [-0.3, 0, 0], spine: [-0.15, 0.1, 0] }],
    [3.62, { upperArmR: [-0.8, 0, -0.2], forearmR: [0.3, 0, 0], spine: [0.5, 0, 0], by: -0.2 }],
    [4.4, { spine: [0.45, 0, 0], upperArmR: [-0.7, 0, -0.2], by: -0.2 }], [5.1, {}]],
  gstep: [[0, {}], [0.15, { spine: [-0.15, 0, 0], by: -0.06 }], [0.95, {}]],
});

// ---- the Watchman's shield never sinks into his body (Reid, Dec 15) ----
// Its rim (sampled) is kept outside capsules round the trunk, the head and the left thigh: while any rim point is
// inside, the upper arm turns about the shoulder to carry the shield out along the push (a few small steps).
const SHIELD_CLEAR = { trunk: 0.19, head: 0.14, thigh: 0.1, pad: 0.012, iters: 10, samples: 14 };
function foeShieldRim(obj) {
  if (obj.userData.rim) return obj.userData.rim;
  obj.updateWorldMatrix(true, true);
  const inv = new T.Matrix4().copy(obj.matrixWorld).invert(),
    box = new T.Box3(),
    b = new T.Box3();
  obj.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.boundingBox || o.geometry.computeBoundingBox();
    box.union(b.copy(o.geometry.boundingBox).applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
  });
  const size = box.getSize(new T.Vector3()),
    c = box.getCenter(new T.Vector3()),
    axes = ["x", "y", "z"].sort((p, q) => size[q] - size[p]), // two big axes span the disc
    r = (size[axes[0]] + size[axes[1]]) * 0.25,
    pts = [c.clone()];
  for (let i = 0; i < SHIELD_CLEAR.samples; i++) {
    const a = (i / SHIELD_CLEAR.samples) * Math.PI * 2,
      p = c.clone();
    p[axes[0]] += Math.cos(a) * r;
    p[axes[1]] += Math.sin(a) * r;
    pts.push(p);
  }
  return (obj.userData.rim = pts);
}
const _sc = [new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3()],
  _scq = new T.Quaternion(),
  _scq2 = new T.Quaternion();
// The shield is placed, not left to the forearm's twist: in a guard the left hand comes in front of the chest by IK
// (elbow out and down, forearm across the body, Astra W4 "the helmet stays visible above the rim") and the shield
// stands upright on the forearm's front, face to the enemy; carried, it hangs on the forearm's outside, face out;
// in a bash or charge it drives forward. Its world pose is set from those, so it can't turn into the body.
const FOE_SHIELD_POSE = {
  guardHand: [0.1, 1.2, 0.4], // rig space
  guardPole: [1, -0.7, -0.3],
  off: 0.07, // m from the forearm's line to the shield's back
  offOwn: 0.055, // the officer's shield (its back at the origin, foeOwnShield): clear of the forearm's flesh
  tiltBack: 0.12, // rad the face leans back in a guard
};
const FOE_SHIELD_DRIVE = new Set(["bash", "charge"]);
// The officer's shield for a Watchman: turned so its face is +z in the frame foeShieldClear places (its strap side
// against the forearm).
function foeOwnShield() {
  const g = new T.Group(),
    m = shieldModel.clone(true);
  m.rotation.y = Math.PI;
  g.add(m);
  // Measured once: push it so its whole depth (dish and boss) sits in front of the group origin (the strap side).
  g.updateMatrixWorld(true);
  const b = new T.Box3().setFromObject(m);
  m.position.z -= b.min.z;
  return g;
}
function foeShieldClear(e, dt = 1 / 60) {
  const f = e.f,
    c = f.ctrl,
    sh = f.foeShield,
    arm = f.arms && f.arms[0];
  if (!sh || !arm || !f.rig.visible) return;
  if (!f.foeShieldOwn && typeof shieldModel !== "undefined" && shieldModel.children.length) {
    // The officer's shield loaded after this foe was built: swap it in.
    sh.clear();
    sh.add(foeOwnShield());
    sh.userData.rim = null;
    f.foeShieldOwn = true;
  }
  const m = e.state === "attack" && e.move,
    drive = m && FOE_SHIELD_DRIVE.has(m.k),
    guard = drive ? 0 : clamp(Math.max(e.guardW || 0, m ? 0.75 : 0), 0, 1);
  f.rig.updateMatrixWorld(true);
  // 1. The guard: the left hand in front of the chest.
  if (guard > 0.01) {
    const target = f.rig.localToWorld(_sc[0].fromArray(FOE_SHIELD_POSE.guardHand)),
      cur = arm.hand.getWorldPosition(_sc[1]);
    limb(arm.upper, arm.lower, arm.hand.position, cur.lerp(target, guard).clone(), _sc[2].fromArray(FOE_SHIELD_POSE.guardPole));
    arm.upper.updateMatrixWorld(true);
  }
  // 2. The shield's facing: out to the side when carried, to the front in a guard or a drive (rig space, then world).
  const out = new T.Vector3(1, 0, 0.25).normalize(),
    front = new T.Vector3(0.15, Math.sin(FOE_SHIELD_POSE.tiltBack), 1).normalize(),
    w = drive ? 1 : guard,
    n = out.lerp(front, w).normalize().transformDirection(f.rig.matrixWorld),
    up = _sc[3].set(0, 1, 0);
  const el = arm.lower.getWorldPosition(new T.Vector3()),
    wr = arm.hand.getWorldPosition(new T.Vector3()),
    mid = el.lerp(wr, 0.55),
    at = mid.addScaledVector(n, f.foeShieldOwn ? FOE_SHIELD_POSE.offOwn : FOE_SHIELD_POSE.off);
  // Face (+z) along n, its top toward the sky.
  const zA = n.clone(),
    xA = new T.Vector3().crossVectors(up, zA).normalize(),
    yA = new T.Vector3().crossVectors(zA, xA),
    qW = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(xA, yA, zA)),
    parentW = sh.parent.getWorldQuaternion(new T.Quaternion()).invert();
  sh.quaternion.copy(parentW.multiply(qW));
  sh.position.copy(sh.parent.worldToLocal(at.clone()));
  sh.updateMatrixWorld(true);
  // 3. A deep fold (an overhead's follow-through) can still bring the trunk to it: slide it out along its face.
  const k = f.rig.scale.x,
    caps = [
      [c.hips.getWorldPosition(new T.Vector3()), c.neck.getWorldPosition(new T.Vector3()), SHIELD_CLEAR.trunk * k],
      [c.thighL.getWorldPosition(new T.Vector3()), c.shinL.getWorldPosition(new T.Vector3()), SHIELD_CLEAR.thigh * k],
    ],
    rim = foeShieldRim(sh);
  for (let i = 0; i < 3; i++) {
    const pen = foeShieldPen(sh, rim, caps);
    if (pen <= 0.004) break;
    at.addScaledVector(n, pen + 0.01);
    sh.position.copy(sh.parent.worldToLocal(at.clone()));
    sh.updateMatrixWorld(true);
  }
}
function foeShieldPen(sh, rim, caps) {
  let worst = 0;
  for (const [a, b, r] of caps) {
    const ab = _sc[0].subVectors(b, a),
      L2 = ab.lengthSq() || 1;
    for (const lp of rim) {
      const p = sh.localToWorld(_sc[1].copy(lp)),
        u = clamp(_sc[2].subVectors(p, a).dot(ab) / L2, 0, 1),
        d = p.distanceTo(_sc[3].copy(a).addScaledVector(ab, u));
      worst = Math.max(worst, r + SHIELD_CLEAR.pad - d);
    }
  }
  return worst;
}
