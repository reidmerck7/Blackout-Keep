/* Poses the officer from OFFICER_MOVES while an attack runs (called by officerBase).
   The sword hand follows its authored path by IK; the hand is turned so the blade points
   along its authored direction with the edge leading the cut; hips and chest drive the swing;
   the feet stand where the move puts them and stay planted while the body travels over them. */
const ATTACK_UP = new T.Vector3(0, 1, 0);

function moveAt(frames, t) {
  return rollCurve(t, frames);
}
// Where the move frame (the officer's stance when the attack began) is in the world.
function moveToWorld(a, x, z) {
  const c = Math.cos(a.yaw),
    s = Math.sin(a.yaw);
  return new T.Vector3(a.origin.x + x * c + z * s, 0, a.origin.z - x * s + z * c);
}
function worldToMove(a, w) {
  const dx = w.x - a.origin.x,
    dz = w.z - a.origin.z,
    c = Math.cos(a.yaw),
    s = Math.sin(a.yaw);
  return [dx * c - dz * s, dx * s + dz * c];
}
// Record where the feet are when a move begins, so the first step starts from there.
function beginOfficerMove(f, a) {
  if (!a.origin) a.origin = f.rig.position.clone();
  if (a.yaw === undefined) a.yaw = f.rig.rotation.y;
  f.rig.updateMatrixWorld(true);
  const last = officerAnim.feet || [f.ctrl.footL, f.ctrl.footR].map((b) => b.getWorldPosition(new T.Vector3()));
  a.feetStart = last.map((w) => w.clone());
  a.edge = null;
}
// Foot position in the move frame at time t, plus how high it is lifted.
function moveFoot(a, M, side, t) {
  const col = side === "L" ? 1 : 3,
    keys = M.feet.map((k) => [k[0], k[col], k[col + 1]]);
  let [x, z] = keysAt(clamp(t / M.duration, 0, 1), keys.map((k) => [k[0] / M.duration, k[1], k[2]]));
  // Step from wherever the foot really was onto the move's first stance.
  // The move frame can still turn early on (steering), so the start is kept in the world.
  const start = worldToMove(a, a.feetStart[side === "L" ? 0 : 1]),
    first = keys[0],
    gap = Math.hypot(start[0] - first[1], start[1] - first[2]),
    settle = keys[1][0] > 0 ? Math.min(0.16, keys[1][0]) : 0.12,
    u = segment(t, 0, settle);
  x = T.MathUtils.lerp(start[0], x, u);
  z = T.MathUtils.lerp(start[1], z, u);
  let lift = gap > 0.05 ? 0.06 * Math.sin(Math.PI * clamp(t / settle, 0, 1)) : 0;
  // Lift during any keyed step.
  for (let k = 1; k < keys.length; k++) {
    const [ta, xa, za] = keys[k - 1],
      [tb, xb, zb] = keys[k];
    if (t > ta && t < tb && Math.hypot(xb - xa, zb - za) > 0.05)
      lift = Math.max(lift, 0.075 * Math.sin((Math.PI * (t - ta)) / (tb - ta)));
  }
  return { x, z, lift };
}
// Split a hand rotation into twist about the forearm (given to the forearm) and the rest.
function shareForearmTwist(arm) {
  const q = arm.hand.quaternion,
    twist = new T.Quaternion(0, q.y, 0, q.w);
  if (twist.lengthSq() < 1e-8) return;
  twist.normalize();
  const part = new T.Quaternion().slerp(twist, 0.65);
  arm.lower.quaternion.multiply(part);
  arm.hand.quaternion.premultiply(part.clone().invert());
}
function officerAttackPose(f, dt) {
  const a = attack,
    M = OFFICER_MOVES[a.move],
    t = Math.min(a.time, M.duration);
  if (!a.feetStart) beginOfficerMove(f, a);
  const p = f.rig.position;

  // Hips and chest. The chest keys are measured from the rig, so the spine carries the
  // difference from the hips, shared over three joints.
  const drop = moveAt(M.drop, t)[0],
    lift = stairPitch(p.z) - p.y - drop;
  const [hy, hp, hr] = moveAt(M.hips, t),
    [cy, cp, cr] = moveAt(M.chest, t);
  f.ctrl.hips.rotation.set(hp, hy, hr, "YXZ");
  const share = [0.3, 0.35, 0.35];
  ["spine", "chest", "upperChest"].forEach((name, i) =>
    f.ctrl[name].rotation.set((cp - hp) * share[i], (cy - hy) * share[i], (cr - hr) * share[i], "YXZ"),
  );
  // Keep the head on the target: undo most of the chest's turn and lean.
  f.ctrl.neck.rotation.set(-cp * 0.25, -cy * 0.4, -cr * 0.3, "YXZ");
  f.ctrl.head.rotation.set(-cp * 0.3, -cy * 0.45, -cr * 0.3, "YXZ");
  f.body.position.set(0, lift, 0);

  // Feet stand where the move puts them, flat, toes along the move's facing.
  f.rig.updateMatrixWorld(true);
  ["R", "L"].forEach((side, i) => {
    const l = f.legs[i],
      foot = moveFoot(a, M, side, t),
      w = moveToWorld(a, foot.x, foot.z);
    w.y = floorHeight(w.z) + 0.1 + foot.lift;
    limb(l.thigh, l.shin, l.ankle.position, w, new T.Vector3(l.s * 0.15, 0.05, 1));
    f.rig.updateMatrixWorld(true);
    const flat = new T.Quaternion().setFromAxisAngle(ATTACK_UP, a.yaw + l.s * 0.18);
    l.ankle.quaternion.copy(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(flat));
  });

  // Sword arm: reach the hand along its path. A hand above the shoulder lifts the shoulder
  // with it (the clavicle rises and comes forward), so a high chamber isn't cramped.
  const arm = f.arms[1],
    hand = new T.Vector3(...moveAt(M.hand, t)),
    shrug = 0.32 * clamp((hand.y - 1.2) / 0.45, 0, 1);
  if (f.clavicles) {
    f.clavicles[0].rotation.set(0, 0.35 * shrug, -shrug, "YXZ");
    if (M.twoHanded) f.clavicles[1].rotation.set(0, -0.35 * shrug, shrug, "YXZ");
  }
  f.rig.updateMatrixWorld(true);
  const target = f.rig.localToWorld(hand.clone().add(new T.Vector3(0, lift, 0)));
  f.rig.updateMatrixWorld(true);
  const shoulder = arm.upper.getWorldPosition(new T.Vector3()),
    reach = 0.98 * (arm.lower.position.length() + arm.hand.position.length());
  if (target.distanceTo(shoulder) > reach) target.sub(shoulder).setLength(reach).add(shoulder);
  const rigQuat = f.rig.getWorldQuaternion(new T.Quaternion()),
    pole = new T.Vector3(...moveAt(M.elbow, t))
      .applyQuaternion(rigQuat)
      .applyQuaternion(arm.upper.parent.getWorldQuaternion(new T.Quaternion()).invert());
  limb(arm.upper, arm.lower, arm.hand.position, target, pole);
  f.rig.updateMatrixWorld(true);

  // Turn the hand so the blade points where authored. Start from the sword as a relaxed
  // wrist would hold it, swing the blade the shortest way onto the authored direction, then
  // roll it about its own length so the edge faces along the cut (the cut's plane is set
  // before the swing starts and held through it, as a swordsman sets his edge on the wind-up).
  const rigQ = f.rig.getWorldQuaternion(new T.Quaternion());
  const bladeAt = (u) => new T.Vector3(...moveAt(M.blade, clamp(u, 0, M.duration))).normalize();
  const tipAt = (u) => new T.Vector3(...moveAt(M.hand, clamp(u, 0, M.duration))).addScaledVector(bladeAt(u), 0.85);
  const b = bladeAt(t).applyQuaternion(rigQ);
  const grip = new T.Quaternion().setFromEuler(f.weapon.rotation);
  const relaxed = arm.lower.getWorldQuaternion(new T.Quaternion()).multiply(grip);
  const relaxedBlade = new T.Vector3(0, -1, 0).applyQuaternion(relaxed);
  // A wrist bends about 70 degrees at most; past that the blade lags its authored line.
  a.wristBend = relaxedBlade.angleTo(b);
  const WRIST = 1.2;
  if (a.wristBend > WRIST) {
    const axis = new T.Vector3().crossVectors(relaxedBlade, b).normalize();
    b.copy(relaxedBlade).applyAxisAngle(axis, WRIST);
  }
  const weaponWorld = new T.Quaternion().setFromUnitVectors(relaxedBlade, b).multiply(relaxed);
  if (!a.edge) {
    const mid = (M.hit[0] + M.hit[1]) / 2;
    a.edge = tipAt(mid + 0.02).sub(tipAt(mid - 0.02)).normalize();
  }
  const edgeWeight = segment(t, 0, Math.min(0.14, M.hit[0] * 0.6)) * (1 - segment(t, M.hit[1] + 0.08, M.duration));
  if (edgeWeight > 0.001) {
    const want = a.edge.clone().applyQuaternion(rigQ);
    want.addScaledVector(b, -want.dot(b));
    const have = new T.Vector3(0, 0, 1).applyQuaternion(weaponWorld);
    if (want.lengthSq() > 1e-4) {
      want.normalize();
      let angle = Math.atan2(new T.Vector3().crossVectors(have, want).dot(b), have.dot(want));
      // The blade is double-edged: lead with whichever edge needs the smaller roll.
      if (Math.abs(angle) > Math.PI / 2) angle -= Math.sign(angle) * Math.PI;
      weaponWorld.premultiply(new T.Quaternion().setFromAxisAngle(b, angle * edgeWeight));
    }
  }
  const handWorld = weaponWorld.clone().multiply(grip.clone().invert());
  arm.hand.quaternion.copy(arm.lower.getWorldQuaternion(new T.Quaternion()).invert().multiply(handWorld));
  shareForearmTwist(arm);
  f.rig.updateMatrixWorld(true);

  // The free arm: balance with the torch, or join the sword hand on the pommel.
  const free = f.arms[0];
  if (M.twoHanded) {
    const pommel = f.weapon.localToWorld(new T.Vector3(0, 0.16, 0));
    handTo(f, 0, pommel, new T.Vector3(free.s * 0.7, -0.75, -0.25));
    f.rig.updateMatrixWorld(true);
    free.hand.quaternion.copy(free.lower.getWorldQuaternion(new T.Quaternion()).invert().multiply(handWorld));
  } else if (M.torch) {
    const [up, splay, elbow] = moveAt(M.torch, t);
    free.upper.rotation.set(up, 0, free.s * splay);
    free.lower.rotation.set(elbow, 0, 0);
    free.hand.rotation.set(0.3, 0, 0);
  }
}
// How far the move carries the officer between two times.
function officerMoveTravel(a, t0, t1) {
  const M = OFFICER_MOVES[a.move];
  return moveAt(M.root, clamp(t1, 0, M.duration))[0] - moveAt(M.root, clamp(t0, 0, M.duration))[0];
}
