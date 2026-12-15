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
    s = ease(u),
    pos = [0, 1, 2].map((j) => {
      const P0 = p0[j], P1 = a[1][j], P2 = b[1][j], P3 = p3[j];
      return 0.5 * (2 * P1 + (-P0 + P2) * u + (2 * P0 - 5 * P1 + 4 * P2 - P3) * u * u + (-P0 + 3 * P1 - 3 * P2 + P3) * u * u * u);
    }),
    dir = new T.Vector3(...a[2]).normalize().lerp(new T.Vector3(...b[2]).normalize(), s).normalize();
  return { pos: new T.Vector3(...pos), dir };
}
// Pose the weapon arm along the move's path (after the feet, so the body is final).
function foeHands(e, dt) {
  const m = e.state === "attack" && e.move,
    f = e.f;
  for (const [table, arm, obj, pole] of [
    [FOE_HAND, f.arms && f.arms[1], f.foeSword, new T.Vector3(-0.9, -0.5, -0.4)],
    [FOE_HAND_L, f.arms && f.arms[0], f.foeKnife, new T.Vector3(0.9, -0.5, -0.4)],
  ]) {
    const K = m && table[m.k];
    if (!K || !arm || !obj) continue;
    const w = clamp(Math.min(m.t / 0.12, (m.M.dur - m.t) / 0.15), 0, 1);
    if (w <= 0) continue;
    const H = foeHandAt(K, m.t),
      rig = f.rig;
    rig.updateMatrixWorld(true);
    const target = rig.localToWorld(H.pos.clone());
    const cur = arm.hand.getWorldPosition(_fh[0]);
    limb(arm.upper, arm.lower, arm.hand.position, cur.lerp(target, w).clone(), pole);
    arm.upper.updateMatrixWorld(true);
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
}
