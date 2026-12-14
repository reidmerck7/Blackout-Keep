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
    k0 = M.feet[0][col + 1],
    st = a.step === undefined ? 1 : a.step,
    // Short of room (a.step < 1, see swing()) the stance and step-in shrink together about the first stance.
    keys = M.feet.map((k) => [k[0], k[col], k0 + (k[col + 1] - k0) * st]);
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
    // A long lunge step clears the floor higher (and sooner) than a shuffle.
    const len = Math.hypot(xb - xa, zb - za);
    if (t > ta && t < tb && len > 0.05)
      lift = Math.max(lift, Math.min(0.16, 0.05 + 0.08 * len) * Math.pow(Math.sin((Math.PI * (t - ta)) / (tb - ta)), 0.7));
  }
  return { x, z, lift };
}
// Split the hand's rotation into twist about the forearm and the rest (the bend), and share the
// twist the way an arm does: most of it is the forearm turning, the wrist itself only twists a little.
// Real ranges from neutral (thumb forward with the arm hanging; the rig's rest pose): pronation and
// supination ~90 degrees each, so forearm 75 + wrist 15 (it was 106 + 17, and Reid saw the hand turned an
// impossible way on cut2). The twist is kept continuous from frame to frame (taken the short way it can flip
// sign near a half turn, which spun the hand round); whatever is beyond the arm's range is left out, so the
// blade rolls a little less than authored.
const ARM_TWIST = { wrist: 0.26, forearm: 1.31 };
// Wrist bend limits in the hand's frame (radians; the bone's +Y runs up the arm, the thumb is on +Z, the palm
// on +X): about Z, flexion (+, fingers toward the palm) 75 deg / extension 65 deg; about X, ulnar deviation
// (+, away from the thumb) 35 deg / radial 22 deg. The bend is pulled back onto that ellipse.
const WRIST_RANGE = { flex: 1.31, ext: 1.13, ulnar: 0.7, radial: 0.38 };
// The hand's twist about the forearm, continuous with state.twist (without changing it).
function twistOf(arm, state) {
  const q = arm.hand.quaternion;
  let theta = 2 * Math.atan2(q.y, q.w);
  if (state && state.twist !== undefined) theta += 2 * Math.PI * Math.round((state.twist - theta) / (2 * Math.PI));
  return theta;
}
function shareForearmTwist(arm, state, dt) {
  const raw = twistOf(arm, state);
  let theta = raw;
  // A real forearm turns at most ~900 degrees/s even in a fast cut; faster than that read as the arm flicking
  // from one frame to the next (Reid, Dec 8: "the arm could still be stabilized").
  if (state && dt && state.twist !== undefined) theta = state.twist + clamp(theta - state.twist, -15.7 * dt, 15.7 * dt);
  const wrist = clamp(theta * 0.18, -ARM_TWIST.wrist, ARM_TWIST.wrist),
    fore = clamp(theta - wrist, -ARM_TWIST.forearm, ARM_TWIST.forearm),
    lost = raw - wrist - fore; // what the forearm can't turn (past its range, or faster than it can) is dropped
  if (state) state.twist = theta;
  const Y = new T.Vector3(0, 1, 0);
  arm.lower.quaternion.multiply(new T.Quaternion().setFromAxisAngle(Y, fore));
  arm.hand.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(Y, -fore));
  if (Math.abs(lost) > 1e-4) arm.hand.quaternion.multiply(new T.Quaternion().setFromAxisAngle(Y, -lost));
  clampWristBend(arm.hand.quaternion);
}
// Pull the wrist's bend (the swing part, about X and Z) back inside WRIST_RANGE, keeping its direction.
function clampWristBend(h) {
  const tw = new T.Quaternion(0, h.y, 0, h.w).normalize(),
    swing = h.clone().multiply(tw.clone().invert());
  if (swing.w < 0) swing.set(-swing.x, -swing.y, -swing.z, -swing.w);
  const ang = 2 * Math.acos(clamp(swing.w, 0, 1));
  if (ang < 1e-4) return;
  const sn = Math.sin(ang / 2),
    rx = (swing.x / sn) * ang,
    rz = (swing.z / sn) * ang;
  const ax = rx >= 0 ? WRIST_RANGE.ulnar : WRIST_RANGE.radial,
    az = rz >= 0 ? WRIST_RANGE.flex : WRIST_RANGE.ext,
    e = Math.hypot(rx / ax, rz / az);
  if (e <= 1) return;
  const k = 1 / e,
    v = new T.Vector3(rx * k, 0, rz * k),
    a2 = v.length();
  h.copy(new T.Quaternion().setFromAxisAngle(v.normalize(), a2).multiply(tw));
}
const COMMIT = { hipLead: 0.07, chestLead: 0.022, turn: 1.25, load: 0.04, shift: 0.85, lean: 0.2, over: 0.18 };
// The body's share of a swing, at move time t. Returns extra yaw / pitch / roll for the chest
// (the hips take part of it), extra pelvis drop, the pelvis's shift over the feet (rig frame), and
// how much of the extra turn the sword arm is carried through (carry).
function officerCommit(f, a, M, t) {
  const [h0, h1] = M.hit,
    windEnd = Math.max(0.05, h0 - 0.06),
    // 0 at rest, toward -1 loading the back foot, +1 driving over the front foot.
    load = -segment(t, 0, windEnd) * (1 - segment(t, windEnd, h0 + 0.02)),
    drive = segment(t, windEnd, h1) * (1 - segment(t, h1 + 0.12, M.duration)),
    weight = load + drive;
  // Feet in the move frame now: which is in front.
  // Which foot is the front one is fixed per move (the one ahead at the hit): deciding it frame by frame
  // swapped them the moment a lunging foot passed the other, and the pelvis jumped ~12 cm in one frame.
  const L = moveFoot(a, M, "L", t),
    R = moveFoot(a, M, "R", t);
  if (a.leadL === undefined) a.leadL = moveFoot(a, M, "L", M.hit[1]).z >= moveFoot(a, M, "R", M.hit[1]).z;
  const front = a.leadL ? L : R,
    back = a.leadL ? R : L,
    midX = (L.x + R.x) / 2,
    midZ = (L.z + R.z) / 2,
    // The pelvis leans toward the back foot while loading and over the front foot in the drive, as a sum of the
    // two (each smooth), not by picking a side from the sign of the weight: that switch put a kink in the
    // pelvis's speed (~2 m/s) the frame the weight crossed over. The rock back is small (the lunges' wide
    // stances made it ~10 cm and reversing it into the lunge read as a hitch).
    kd = drive * COMMIT.shift * 0.5,
    kl = -load * COMMIT.shift * 0.5 * 0.35;
  // Move frame -> rig frame (the rig can have steered a little since the move began).
  const dyaw = f.rig.rotation.y - a.yaw,
    sx = (front.x - midX) * kd + (back.x - midX) * kl,
    sz = (front.z - midZ) * kd + (back.z - midZ) * kl,
    c = Math.cos(dyaw),
    s = Math.sin(dyaw);
  // Soft limit (a hard clamp at 10 cm stopped the pelvis dead in one frame during the lunge).
  const soft = (v) => 0.12 * Math.tanh(v / 0.12);
  const shift = { x: soft(sx * c - sz * s), z: soft(sx * s + sz * c) };
  // The swing's direction of turn (from the authored chest yaw across the hit).
  const dir = Math.sign(moveAt(M.chest, Math.min(h1, M.duration))[0] - moveAt(M.chest, Math.max(0, h0 - 0.08))[0]) || 1;
  // Follow-through: carried past the hit, then caught (one damped swing back).
  const u = (t - h1) / Math.max(0.2, (M.duration - h1) * 0.7),
    over = u > 0 && u < 1 ? COMMIT.over * dir * Math.sin(Math.PI * u) * Math.exp(-1.5 * u) * 1.6 : 0;
  // Wind-up: coil a little further away from the cut.
  const coil = -dir * 0.08 * Math.sin(Math.PI * clamp(t / (h0 + 0.02), 0, 1)) * (1 - segment(t, h0 - 0.02, h0 + 0.04));
  const lean = COMMIT.lean * Math.sin(Math.PI * clamp((t - windEnd) / (h1 + 0.25 - windEnd), 0, 1)) - 0.05 * Math.max(0, -weight);
  return {
    yaw: over + coil,
    pitch: lean,
    roll: -0.05 * weight * (front === L ? 1 : -1),
    drop: COMMIT.load * Math.max(0, -weight) + 0.03 * Math.max(0, weight),
    shift,
    carry: (over + coil) * 0.7,
  };
}
// A blow Iven guards kicks the blade back the way it came, and up: the hand is thrown back toward
// the officer and the blade turned aside, then the swing carries on from there.
function officerDeflect(a) {
  const none = { offset: new T.Vector3(), yaw: 0 };
  if (!a.deflect) return none;
  const u = a.time - a.deflect.at;
  if (u < 0 || u > 0.6) return none;
  const env = u < 0.05 ? u / 0.05 : Math.exp(-(u - 0.05) * 8),
    k = a.deflect.across;
  return { offset: new T.Vector3(-k * 0.13 * env, 0.07 * env, -0.16 * env), yaw: -k * 0.55 * env };
}
function officerAttackPose(f, dt) {
  const a = attack,
    M = OFFICER_MOVES[a.move],
    t = Math.min(a.time, M.duration);
  if (!a.feetStart) beginOfficerMove(f, a);
  // Two-handed: the sword hand slides up to the guard during the coil and back down in the recovery, so the
  // free hand closes on the grip below it.
  if (M.twoHanded && f.swordMount) {
    const slide = segment(t, 0.04, 0.3) * (1 - segment(t, M.duration - 0.3, M.duration - 0.05));
    f.swordMount.position.y = T.MathUtils.lerp(SWORD_GRIP.y, SWORD_GRIP.twoHanded, slide);
  }
  const p = f.rig.position;

  // Hips and chest. The chest keys are measured from the rig, so the spine carries the
  // difference from the hips, shared over three joints.
  // Whole-body commitment (layered on the authored keys, so timings and hit windows are unchanged):
  // the hips lead the chest and the chest leads the arm; the weight loads onto the back foot in
  // the wind-up and drives over the front foot through the hit; the body overshoots after the hit
  // and has to be caught. See officerCommit().
  const C = officerCommit(f, a, M, t);
  const drop = moveAt(M.drop, t)[0] + C.drop,
    lift = stairPitch(p.z, p.x) - p.y - drop;
  const [hy0, hp0, hr0] = moveAt(M.hips, Math.min(t + COMMIT.hipLead, M.duration)),
    [cy0, cp0, cr0] = moveAt(M.chest, Math.min(t + COMMIT.chestLead, M.duration));
  const hy = hy0 * COMMIT.turn + C.yaw * 0.6,
    hp = hp0 + C.pitch * 0.3,
    hr = hr0,
    cy = cy0 * COMMIT.turn + C.yaw,
    cp = cp0 + C.pitch,
    cr = cr0 + C.roll;
  f.ctrl.hips.rotation.set(hp, hy, hr, "YXZ");
  const share = [0.3, 0.35, 0.35];
  ["spine", "chest", "upperChest"].forEach((name, i) =>
    f.ctrl[name].rotation.set((cp - hp) * share[i], (cy - hy) * share[i], (cr - hr) * share[i], "YXZ"),
  );
  // Keep the head on the target: undo most of the chest's turn and lean.
  f.ctrl.neck.rotation.set(-cp * 0.25, -cy * 0.4, -cr * 0.3, "YXZ");
  f.ctrl.head.rotation.set(-cp * 0.3, -cy * 0.45, -cr * 0.3, "YXZ");
  f.body.position.set(C.shift.x, lift, C.shift.z);

  // Feet stand where the move puts them, flat, toes along the move's facing.
  f.rig.updateMatrixWorld(true);
  ["R", "L"].forEach((side, i) => {
    const l = f.legs[i],
      foot = moveFoot(a, M, side, t),
      w = moveToWorld(a, foot.x, foot.z);
    w.y = floorHeight(w.z, w.x) + 0.1 + foot.lift;
    // The back leg of a deep lunge runs out of length: the heel comes up (the ball of the foot stays
    // planted) instead of the ankle being dragged toward the hips, which slid the foot.
    const hip = l.thigh.getWorldPosition(new T.Vector3()),
      legLen = 0.985 * (l.shin.position.length() + l.ankle.position.length()),
      flatD = Math.hypot(w.x - hip.x, w.z - hip.z);
    let heel = 0;
    if (hip.distanceTo(w) > legLen && flatD < legLen) heel = Math.min(0.09, hip.y - Math.sqrt(legLen * legLen - flatD * flatD) - w.y);
    heel = Math.max(0, heel);
    w.y += heel;
    limb(l.thigh, l.shin, l.ankle.position, w, new T.Vector3(l.s * 0.15, 0.05, 1));
    f.rig.updateMatrixWorld(true);
    // The back foot of the lunge turns out (toes ~35 degrees off the line, as in the Elden Ring stance) once the
    // weight drives forward; the front foot points along the cut.
    const isBack = a.leadL !== undefined && (side === "L") !== a.leadL,
      out = isBack ? 0.42 * segment(t, M.hit[0] - 0.1, M.hit[0] + 0.05) * (1 - segment(t, M.duration - 0.25, M.duration)) : 0;
    const flat = new T.Quaternion().setFromAxisAngle(ATTACK_UP, a.yaw + l.s * (0.18 + out));
    // Toes down by the heel's rise (pivoting on the ball of the foot, ~0.15 m ahead of the ankle).
    if (heel > 0) flat.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.asin(Math.min(1, heel / 0.15))));
    l.ankle.quaternion.copy(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(flat));
  });

  // Sword arm: reach the hand along its path. A hand above the shoulder lifts the shoulder
  // with it (the clavicle rises and comes forward), so a high chamber isn't cramped.
  const arm = f.arms[1],
    D = officerDeflect(a),
    hand = new T.Vector3(...moveAt(M.hand, t)).applyAxisAngle(ATTACK_UP, C.carry).add(new T.Vector3(C.shift.x, 0, C.shift.z)).add(D.offset),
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
  // Elbow swivel for the wrist: the authored pole is a start; the elbow turns about the shoulder-hand line
  // (which keeps the hand where it is) to whichever angle lets the wrist point the blade inside its real
  // range (WRIST_RANGE). Without it the wrist was asked for ~100 degrees of radial deviation in some frames.
  // The swivel is smoothed from frame to frame so the elbow doesn't jump between solutions.
  const bWant = new T.Vector3(...moveAt(M.blade, t)).normalize().applyAxisAngle(ATTACK_UP, C.carry + D.yaw).applyQuaternion(f.rig.getWorldQuaternion(new T.Quaternion())),
    gripQ = new T.Quaternion().setFromEuler(f.weapon.rotation),
    axis = arm.upper.parent.worldToLocal(target.clone()).sub(arm.upper.position).normalize();
  const tryPole = (phi) => {
    limb(arm.upper, arm.lower, arm.hand.position, target, pole.clone().applyAxisAngle(axis, phi));
    arm.upper.updateMatrixWorld(true);
    const lq = arm.lower.getWorldQuaternion(new T.Quaternion()),
      rb = new T.Vector3(0, -1, 0).applyQuaternion(lq.clone().multiply(gripQ)),
      bend = new T.Quaternion().setFromUnitVectors(rb, bWant),
      local = lq.clone().invert().multiply(bend).multiply(lq);
    if (local.w < 0) local.set(-local.x, -local.y, -local.z, -local.w);
    const ang = 2 * Math.acos(clamp(local.w, 0, 1)),
      sn = Math.sin(ang / 2) || 1,
      rx = (local.x / sn) * ang,
      rz = (local.z / sn) * ang;
    return Math.hypot(rx / (rx >= 0 ? WRIST_RANGE.ulnar : WRIST_RANGE.radial), rz / (rz >= 0 ? WRIST_RANGE.flex : WRIST_RANGE.ext));
  };
  // Carried over from the last cut when chaining (resetting it snapped the elbow at each new cut); from rest it starts at 0.
  if (officerAnim.swivelFor !== a && !(clock - (officerAnim.swivelAt || -9) < 0.1)) officerAnim.swivel = 0;
  officerAnim.swivelFor = a;
  officerAnim.swivelAt = clock;
  let bestPhi = 0,
    bestCost = Infinity;
  for (let phi = -1.4; phi <= 1.41; phi += 0.2) {
    const cost = Math.max(0, tryPole(phi) - 0.8) + 0.12 * Math.abs(phi) + 0.3 * Math.abs(phi - officerAnim.swivel);
    if (cost < bestCost) (bestCost = cost), (bestPhi = phi);
  }
  officerAnim.swivel = T.MathUtils.lerp(officerAnim.swivel, bestPhi, 1 - Math.exp(-(dt || 1 / 60) * 10));
  limb(arm.upper, arm.lower, arm.hand.position, target, pole.clone().applyAxisAngle(axis, officerAnim.swivel));
  f.rig.updateMatrixWorld(true);

  // Turn the hand so the blade points where authored. Start from the sword as a relaxed
  // wrist would hold it, swing the blade the shortest way onto the authored direction, then
  // roll it about its own length so the edge faces along the cut (the cut's plane is set
  // before the swing starts and held through it, as a swordsman sets his edge on the wind-up).
  const rigQ = f.rig.getWorldQuaternion(new T.Quaternion());
  const bladeAt = (u) => new T.Vector3(...moveAt(M.blade, clamp(u, 0, M.duration))).normalize().applyAxisAngle(ATTACK_UP, C.carry + D.yaw);
  const tipAt = (u) => new T.Vector3(...moveAt(M.hand, clamp(u, 0, M.duration))).addScaledVector(bladeAt(u), 0.85);
  const b = bladeAt(t).applyQuaternion(rigQ);
  const grip = new T.Quaternion().setFromEuler(f.weapon.rotation);
  const relaxed = arm.lower.getWorldQuaternion(new T.Quaternion()).multiply(grip);
  const relaxedBlade = new T.Vector3(0, -1, 0).applyQuaternion(relaxed);
  // A wrist bends about 70 degrees at most; past that the blade lags its authored line.
  a.wristBend = relaxedBlade.angleTo(b);
  const WRIST = 1.2;
  if (a.wristBend > WRIST) {
    // Near a half turn the bend's axis is ill-defined and can flip; keep last frame's then.
    let axis = new T.Vector3().crossVectors(relaxedBlade, b);
    if (a.bendAxis && (axis.length() < 0.35 || axis.dot(a.bendAxis) < 0) && a.wristBend > 2.4) axis = a.bendAxis.clone();
    axis.normalize();
    a.bendAxis = axis.clone();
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
    // When the blade points nearly along the cut, "edge first" no longer says which way to roll
    // (and the answer swings wildly from frame to frame): let go of the edge until it's clear again.
    const clarity = clamp((want.length() - 0.2) / 0.35, 0, 1);
    if (want.lengthSq() > 1e-4 && clarity > 0) {
      want.normalize();
      let angle = Math.atan2(new T.Vector3().crossVectors(have, want).dot(b), have.dot(want));
      // The blade is double-edged: lead with whichever edge keeps the sword turning smoothly from
      // last frame (choosing the smaller roll afresh flipped the hand half a turn between cuts).
      const flip = angle - Math.sign(angle || 1) * Math.PI,
        last = officerAnim.lastWeapon;
      const roll = (ang) => weaponWorld.clone().premultiply(new T.Quaternion().setFromAxisAngle(b, ang * edgeWeight * clarity));
      // While the edge is barely set (each move eases it in from nothing) take the smaller roll;
      // once it holds, stay on the same edge.
      let best = Math.abs(angle) <= Math.abs(flip) ? angle : flip;
      if (edgeWeight > 0.2) a.edgeHeld = true;
      if (last && a.edgeHeld) {
        const d = (ang) => 1 - Math.abs(roll(ang).dot(last));
        best = d(angle) <= d(flip) ? angle : flip;
      }
      weaponWorld.copy(roll(best));
    }
  }
  officerAnim.lastWeapon = weaponWorld.clone();
  const handWorld = weaponWorld.clone().multiply(grip.clone().invert());
  // The arm's twist is tracked through each move (and starts afresh with the next).
  // Tracked through each move, and carried over into the next when chaining (like the elbow swivel).
  if (officerAnim.armTwistFor !== a && !(clock - (officerAnim.armTwistAt || -9) < 0.1)) officerAnim.armTwist = null;
  officerAnim.armTwistFor = a;
  officerAnim.armTwistAt = clock;
  const S = (officerAnim.armTwist = officerAnim.armTwist || {});
  const handFrom = () => arm.hand.quaternion.copy(arm.lower.getWorldQuaternion(new T.Quaternion()).invert().multiply(handWorld));
  handFrom();
  shareForearmTwist(arm, S, dt);
  f.rig.updateMatrixWorld(true);

  // The free arm: balance with the torch, or join the sword hand on the pommel.
  const free = f.arms[0];
  if (M.twoHanded) {
    const pommel = f.weapon.localToWorld(new T.Vector3(0, 0.16 + (f.swordMount ? f.swordMount.position.y : 0), 0));
    handTo(f, 0, pommel, new T.Vector3(free.s * 0.7, -0.75, -0.25));
    f.rig.updateMatrixWorld(true);
    free.hand.quaternion.copy(free.lower.getWorldQuaternion(new T.Quaternion()).invert().multiply(handWorld));
    if (officerAnim.freeElbowFor !== a) officerAnim.freeElbow = { ang: 0 };
    officerAnim.freeElbowFor = a;
    clearElbow(f, 0, 0.21, officerAnim.freeElbow, dt || 1 / 60);
    // Letting go: in the recovery the free hand leaves the grip and the arm eases down to the pose it will
    // have standing (captured in officerSettle), so it arrives there as the move ends. It used to hold the
    // pommel to the last frame, stop, then be pulled away by the switch back to standing (Reid: a pop).
    const R = officerAnim.freeRest,
      rel = R ? ease(segment(t, M.duration - 0.42, M.duration - 0.06)) : 0;
    // The fingers open first (~0.1 s, officer-hands.js), then the arm leaves, so they don't drag through the grip.
    f.freeLetGo = t > M.duration - 0.52;
    if (rel > 1e-3) {
      [free.upper, free.lower, free.hand].forEach((b, i) => b.quaternion.slerp(R[i], rel));
      f.rig.updateMatrixWorld(true);
    }
  } else if (M.torch && shieldOut && f.shield && f.shieldOn === "arm") {
    officerAttackShield(f, a, M, t, dt);
  } else if (M.torch) {
    const [up, splay, elbow] = moveAt(M.torch, t);
    free.upper.rotation.set(up, 0, free.s * splay);
    free.lower.rotation.set(elbow, 0, 0);
    free.hand.rotation.set(0.3, 0, 0);
  }
}
// The shield arm during a one-handed cut (0.18.6). A sword-and-shield fighter doesn't fling the shield arm
// back like the torch: the shield stays up in front of the left side, carried round by the chest's turn,
// and is opened out to the left (and a little back) when the sword arm comes across the body, so the arm
// and blade pass in front of it, then closes again. The torch keys' upper-arm pitch already says when
// the off arm goes back (sword crossing) or forward (sword out to the right), so it drives the same timing.
const SHIELD_CUT = {
  // Hand targets in the upper chest's frame (x his left, z forward), elbow poles, and where the face points.
  guard: [0.16, -0.04, 0.3], guardPole: [1, -0.9, -0.3], guardFace: [0.3, 0, 1], // half way from carry to brace
  open: [0.44, -0.12, 0.16], openPole: [1, -0.6, -0.6], openFace: [0.85, 0, 0.5], // out to his left, face out
  close: [0.08, -0.1, 0.34], closePole: [1, -0.8, -0.1], closeFace: [0.05, 0.05, 1], // across the chest, below the eyes
};
function officerAttackShield(f, a, M, t, dt) {
  const S = SHIELD_CUT,
    up = moveAt(M.torch, t)[0],
    // Torch upper-arm pitch: about -0.55 forward ... +0.5 back; rest -0.4.
    open = ease(clamp((up + 0.25) / 0.7, 0, 1)),
    close = ease(clamp((-up - 0.42) / 0.13, 0, 1)) * (1 - open),
    mix = (p, q, k) => p.map((x, i) => x + (q[i] - x) * k);
  const want = [
    mix(mix(S.guard, S.open, open), S.close, close),
    mix(mix(S.guardPole, S.openPole, open), S.closePole, close),
    mix(mix(S.guardFace, S.openFace, open), S.closeFace, close),
  ];
  // Followed with a lag (a shield is heavy, and the torch keys swing faster than it should), carried across
  // chained cuts; from rest it starts from the guard.
  const A = officerAnim;
  if (!A.shieldCut || (A.shieldCutFor !== a && clock - (A.shieldCutAt || -9) > 0.1)) A.shieldCut = [S.guard, S.guardPole, S.guardFace].map((v) => v.slice());
  A.shieldCutFor = a;
  A.shieldCutAt = clock;
  const k = 1 - Math.exp(-(dt || 1 / 60) * 11);
  A.shieldCut = A.shieldCut.map((v, i) => mix(v, want[i], k));
  const [hand, pole, face] = A.shieldCut;
  // (The switch into the move from the carry is inertialized like every other joint.)
  handToward(f, 0, hand, pole, 1);
  shieldForearmTwist(f, dt || 1 / 60);
  // The forearm turns in the straps so the face points where it should: the arm IK alone left the twist to
  // its shortest swing, which spun the forearm up to 40 degrees in a frame as the hand moved.
  f.rig.updateMatrixWorld(true);
  shieldAlign(f, new T.Vector3(0, 0, 1), new T.Vector3(...face).normalize().applyQuaternion(f.ctrl.upperChest.getWorldQuaternion(new T.Quaternion())), 1);
}
// How far the move carries the officer between two times.
function officerMoveTravel(a, t0, t1) {
  const M = OFFICER_MOVES[a.move],
    st = a.step === undefined ? 1 : a.step;
  return st * (moveAt(M.root, clamp(t1, 0, M.duration))[0] - moveAt(M.root, clamp(t0, 0, M.duration))[0]);
}
