/* The officer's base motion: retargeted motion capture (officer-clips.js) blended by speed,
   a carry layer for the sword and torch, feet on stairs, and one pose blend that smooths
   every change of state (moving, rolling, attacking, cutscenes).

   Order each frame (from pose()):
     officerBase(dt)      -> locomotion or a clean rest pose, carry layer, stairs
     ...existing action code poses on top (attacks, dodge, cutscenes)...
     officerSettle(dt)    -> blends from the previous state's last pose when the state changes */
const officerAnim = {
  phase: 0,
  last: null,
  key: "loco",
  from: null,
  age: 9,
  blendTime: 0.2,
  ground: {},
  weights: { stand: 1, walk: 0, jog: 0, run: 0 },
  legYaw: 0,
};
const OFFICER_STAIR_POLE = new T.Vector3(0, 0.04, 1);

function officerJoints(f) {
  return officerClips.controls.map((name) => f.ctrl[name]);
}
// The officer's clip for a gait: his own authored walk (officer-walk.js) in place of the mocap walk.
const officerClip = (k) => officerClips.clips[k === "walk" ? WALK_KEY : k];
// Sample one clip at a phase (0..1) into quaternion and offset arrays.
function sampleOfficerClip(clip, phase, qs, off) {
  const rows = clip.frames,
    n = rows.length,
    x = (((phase % 1) + 1) % 1) * n,
    i = Math.floor(x) % n,
    j = clip.loop ? (i + 1) % n : Math.min(i + 1, n - 1),
    u = x - Math.floor(x),
    a = rows[i],
    b = rows[j],
    count = officerClips.controls.length;
  for (let k = 0; k < count; k++) {
    const qa = qs[k] || (qs[k] = new T.Quaternion()),
      o = k * 4;
    const q1 = new T.Quaternion(a[o], a[o + 1], a[o + 2], a[o + 3]),
      q2 = new T.Quaternion(b[o], b[o + 1], b[o + 2], b[o + 3]);
    qa.slerpQuaternions(q1, q2, u);
  }
  const o = count * 4;
  off.set(
    T.MathUtils.lerp(a[o], b[o], u),
    T.MathUtils.lerp(a[o + 1], b[o + 1], u),
    T.MathUtils.lerp(a[o + 2], b[o + 2], u),
  );
}
// Speed (m/s) to clip weights. The game walks at 1.75, fights at 2.15 and sprints at 2.85.
function officerWeights(v) {
  const w = { stand: 0, walk: 0, jog: 0, run: 0 };
  if (v < 0.9) {
    const t = ease(v / 0.9);
    w.stand = 1 - t;
    w.walk = t;
  } else if (v < 2.0) w.walk = 1;
  else if (v < 2.55) {
    const t = ease((v - 2.0) / 0.55);
    w.walk = 1 - t;
    w.jog = t;
  } else if (v < 3.1) {
    const t = ease((v - 2.55) / 0.55);
    w.jog = 1 - t;
    w.run = t;
  } else w.run = 1;
  return w;
}
// Lowest ankle height each clip produces over a cycle, so the stance foot lands on the floor.
function officerClipGround(f, name, cache = officerAnim.ground, ankle = 0.1, scale = 1) {
  if (cache[name] !== undefined) return cache[name];
  const clip = officerClips.clips[name],
    joints = officerJoints(f),
    qs = [],
    off = new T.Vector3(),
    rig = f.rig,
    keep = [rig.position.clone(), rig.rotation.clone()];
  rig.position.set(0, 0, 0);
  rig.rotation.set(0, 0, 0);
  const lows = [];
  for (let s = 0; s < 1; s += 1 / 24) {
    sampleOfficerClip(clip, s, qs, off);
    joints.forEach((j, k) => j.quaternion.copy(qs[k]));
    f.body.position.copy(off).multiplyScalar(scale);
    rig.updateMatrixWorld(true);
    lows.push(
      Math.min(
        f.ctrl.footL.getWorldPosition(new T.Vector3()).y,
        f.ctrl.footR.getWorldPosition(new T.Vector3()).y,
      ),
    );
  }
  rig.position.copy(keep[0]);
  // Restore the Euler angles, not the quaternion: the game turns the rig by rotation.y, and
  // re-deriving Euler angles from a quaternion can flip x and z to pi and reverse that turn.
  rig.rotation.copy(keep[1]);
  lows.sort((a, b) => a - b);
  // A clip with a flight phase (running) keeps it: ground to the stance frames only.
  const stance = lows[Math.floor(lows.length * 0.15)];
  // Ankles sit this far above the floor when standing (0.10 m for the officer).
  return (cache[name] = ankle - stance);
}
function officerBase(dt) {
  const f = knight,
    A = officerAnim,
    joints = officerJoints(f);
  officerWalkReady(f);
  for (const j of joints) j.quaternion.identity();
  f.body.quaternion.identity();
  f.body.position.set(0, 0, 0);
  f.freeLetGo = false;
  f.weapon.rotation.set(-0.62 + SWORD_GRIP.pitch, 0, 0);
  if (f.swordMount) f.swordMount.position.set(SWORD_GRIP.x, SWORD_GRIP.y, SWORD_GRIP.z);
  officerShieldMount(f);
  const p = f.rig.position;
  if (A.last === null) A.last = p.clone();
  const delta = p.clone().sub(A.last);
  A.last.copy(p);
  delta.y = 0;
  // Cutscenes walk on the same locomotion (film-walk.js); the death keeps its own pose.
  const filming = filmLocoActive();
  if ((mode !== "play" && mode !== "rest" && !filming) || roll > 0 || knockActive() || delta.length() > 1) return;
  if (attack && attack.move) {
    A.stepLag = 0;
    officerAttackPose(f, dt);
    return;
  }

  // Which way the feet travel relative to the way the officer faces. Travel is smoothed a little so a
  // reversal (D to A) or a key change doesn't snap the hips, lanes or cycle direction in one frame.
  const v = Math.min(4, delta.length() / Math.max(dt, 1e-4));
  const velNow = delta.clone().divideScalar(Math.max(dt, 1e-4));
  A.vel = A.vel ? A.vel.lerp(velNow, 1 - Math.exp(-dt * 30)) : velNow;
  const facing = f.rig.rotation.y,
    localX = A.vel.x * Math.cos(facing) - A.vel.z * Math.sin(facing),
    localZ = A.vel.x * Math.sin(facing) + A.vel.z * Math.cos(facing),
    angle = Math.atan2(localX, localZ),
    moved = A.vel.length() > 0.05;
  const backwards = filming && delta.length() > 1e-4 && Math.abs(angle) > 1.75; // cutscene back steps
  // Only while locked on: otherwise the officer turns to face where he walks.
  // Locked on: the run cycle turned into the line of travel (Elden Ring's strafe run), hips opened up
  // the full way into travel (up to ~90 degrees, so sideways the planted foot does not skate) with the
  // chest twisted back to the target. Going back, the cycle plays in reverse
  // (a backpedal) with the hips turned toward the opposite of travel; the two blend over 1.85-2.2 rad
  // instead of switching. Past the hip limit the feet keep to their own lanes (officerLanes).
  const backWant = locked && moved ? clamp((Math.abs(angle) - 1.85) / 0.35, 0, 1) : 0;
  A.back = T.MathUtils.lerp(A.back || 0, backWant, 1 - Math.exp(-dt * 10));
  const b = A.back,
    fwdYaw = clamp(angle, -1.6, 1.6),
    backYaw = clamp(turn(0, angle - Math.PI, 1), -1.0, 1.0),
    hipYaw = T.MathUtils.lerp(fwdYaw, backYaw, b),
    wrapAbs = (x) => Math.abs(Math.atan2(Math.sin(x), Math.cos(x))),
    residual = Math.min(wrapAbs(angle - hipYaw), wrapAbs(angle - Math.PI - hipYaw));
  const laneWant = locked ? clamp((residual - 0.2) / 0.3, 0, 1) * clamp(v / 1.0, 0, 1) : 0;
  A.lane = T.MathUtils.lerp(A.lane || 0, laneWant, 1 - Math.exp(-dt * 10));
  // Elden Ring's strafe keeps a wide base whenever the travel has a sideways part (diagonals included):
  // the feet run on two separate tracks, not the forward run's single line (Reid: diagonals too narrow).
  const wideWant = locked && moved ? clamp(Math.abs(Math.sin(angle)) / 0.6, 0, 1) * clamp(v / 1.0, 0, 1) : 0;
  A.wide = T.MathUtils.lerp(A.wide || 0, wideWant, 1 - Math.exp(-dt * 8));
  const wantYaw = locked && moved ? hipYaw : 0;
  A.legYaw = T.MathUtils.lerp(A.legYaw, wantYaw * clamp(v / 0.8, 0, 1), 1 - Math.exp(-dt * 12));

  const target = filming ? filmWeights(v, FILM_GAIT.officer) : officerWeights(walkSpeed);
  // Backpedal: the jog cycle reversed (the run's high heel kick reads as a moonwalk backwards), with
  // the forward lean taken out below.
  target.jog += target.run * b;
  target.run *= 1 - b;
  // Pick up the stride on the right foot: leaving an attack or a roll, or starting off from standing,
  // the walk cycle resumes at the point that matches where the feet actually are.
  const wasMoving = A.movingWeight > 0.3,
    willMove = target.stand < 0.7;
  if (A.movingWeight < 0.05) A.startMatched = false;
  if (A.lastFeet && (A.key !== "loco" || (!wasMoving && willMove && !A.startMatched))) {
    officerMatchPhase(f, A);
    A.startMatched = true;
  }
  // Stopping: the foot that is down stays down while the other comes in.
  if (wasMoving && target.stand > 0.95 && A.lastFeet && !A.plant) {
    A.plant = A.lastFeet.map((q) => (q.planted ? q.w.clone() : null));
    A.plantAge = 0;
    A.plantTime = 0.38;
  }
  for (const k in A.weights)
    A.weights[k] = T.MathUtils.lerp(A.weights[k], target[k], 1 - Math.exp(-dt * 9));
  const W = A.weights;
  // Exploring (not locked on, not in a cutscene): the upright carriage and the long sprint stride below.
  A.explore = T.MathUtils.lerp(A.explore === undefined ? 1 : A.explore, locked || filming ? 0 : 1, 1 - Math.exp(-dt * 6));
  const reach = 1 + (UPRIGHT.reach - 1) * A.explore * clamp((v - 3.1) / 0.7, 0, 1) * W.run;
  let stride = 0,
    moving = 0;
  for (const k of ["walk", "jog", "run"]) {
    stride += W[k] * officerClip(k).stride * (k === "run" ? 1 + (reach - 1) * UPRIGHT.reachStride : k === "walk" && WALK_KEY === "walk" ? UPRIGHT.walkStride : 1);
    moving += W[k];
  }
  // The cycle advances by the travel along the way the legs point, so it runs backwards in a backpedal
  // and slows through a reversal instead of flipping direction. In a cutscene the shorter step is the
  // walk blended toward standing: advance by that step.
  const legDir = new T.Vector3(Math.sin(facing + A.legYaw), 0, Math.cos(facing + A.legYaw));
  if (moving > 1e-3 && filming) A.phase += ((backwards ? -1 : 1) * delta.length()) / ((stride / moving) * Math.max(0.3, moving));
  else if (moving > 1e-3) A.phase += (locked ? delta.dot(legDir) : delta.length()) / (stride / moving);
  A.movingWeight = moving;

  // Blend the clips. Quaternions are averaged by weight in a shared hemisphere.
  const acc = joints.map(() => new T.Quaternion(0, 0, 0, 0)),
    offset = new T.Vector3(),
    qs = [],
    off = new T.Vector3();
  let ground = 0;
  for (const k of ["stand", "walk", "jog", "run"]) {
    const w = W[k];
    if (w < 1e-3) continue;
    sampleOfficerClip(officerClip(k), k === "stand" ? 0 : A.phase, qs, off);
    qs.forEach((q, i) => {
      const a = acc[i],
        s = a.x * q.x + a.y * q.y + a.z * q.z + a.w * q.w < 0 ? -w : w;
      a.set(a.x + q.x * s, a.y + q.y * s, a.z + q.z * s, a.w + q.w * s);
    });
    offset.addScaledVector(off, w);
    ground += w * officerClipGround(f, k === "walk" ? WALK_KEY : k);
  }
  joints.forEach((j, i) => j.quaternion.copy(acc[i].normalize()));
  // Standing still: breathe, settle the weight, let the head wander a little.
  const still = W.stand;
  f.ctrl.chest.rotation.x += 0.014 * Math.sin(clock * 1.35) * still;
  f.ctrl.head.rotation.y += 0.07 * Math.sin(clock * 0.5) * still;
  f.ctrl.head.rotation.x += 0.025 * Math.sin(clock * 0.83 + 0.4) * still;
  offset.x += 0.012 * Math.sin(clock * 0.62) * still;
  f.body.position.copy(offset);
  f.body.position.y += ground + stairPitch(p.z, p.x) - p.y;

  // Weight and turning: lean into a start and back out of a stop; in a turn the hips lead, the
  // chest and head follow a beat later, and the body banks toward the inside of the curve.
  const yawNow = f.rig.rotation.y,
    omega = A.lastYaw === undefined ? 0 : Math.atan2(Math.sin(yawNow - A.lastYaw), Math.cos(yawNow - A.lastYaw)) / Math.max(dt, 1e-4);
  A.lastYaw = yawNow;
  A.omega = T.MathUtils.lerp(A.omega || 0, clamp(omega, -8, 8), 1 - Math.exp(-dt * 8));
  const accel = (v - (A.lastV === undefined ? v : A.lastV)) / Math.max(dt, 1e-4);
  A.lastV = v;
  A.accel = T.MathUtils.lerp(A.accel || 0, clamp(accel, -12, 12), 1 - Math.exp(-dt * 10));
  f.ctrl.spine.rotation.x += clamp(A.accel * 0.012, -0.1, 0.1);
  // Backpedal: the jog's forward lean out and only a slight lean back (Reid: 0.13.3 and 0.14.5 leaned too far).
  f.ctrl.spine.rotation.x -= 0.2 * A.back;
  f.ctrl.chest.rotation.x -= 0.07 * A.back;
  f.ctrl.head.rotation.x += 0.03 * A.back;
  f.ctrl.chest.rotation.x += clamp(A.accel * 0.008, -0.07, 0.07);
  // (The legs already turn with the rig, so "hips lead" is the upper body lagging behind them;
  // rotating the hips themselves would drag the planted feet.)
  const lead = A.omega;
  f.ctrl.spine.quaternion.premultiply(new T.Quaternion().setFromEuler(new T.Euler(0, clamp(-lead * 0.04, -0.16, 0.16), clamp(-lead * v * 0.02, -0.1, 0.1))));
  f.ctrl.chest.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), clamp(-lead * 0.03, -0.12, 0.12)));
  f.ctrl.head.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), clamp(-lead * 0.025, -0.1, 0.1)));

  officerUpright(f, A, W, reach, dt, v);
  // Legs follow the direction of travel when strafing; the chest keeps facing forward.
  if (Math.abs(A.legYaw) > 1e-3) {
    const yaw = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), A.legYaw);
    f.ctrl.hips.quaternion.premultiply(yaw);
    // Twist back up the spine so the chest ends ~20% off the target and the head on it.
    f.ctrl.spine.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -A.legYaw * 0.5));
    f.ctrl.chest.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -A.legYaw * 0.3));
    f.ctrl.head.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -A.legYaw * 0.15));
  }
  officerLanes(f, A);
  officerIdleStance(f, A, W.stand, dt);
  officerStandLag(f, A, W, dt);
  officerCarry(f);
  officerStairs(f, dt);
  officerTorchAct(f);
  officerShield(f, A, dt);
  officerRestPose(f, dt); // sitting at the campfire, drinking a flask (officer-rest.js)
}
// Planting the torch: he sinks and leans, the torch hand lowers until the shaft meets the stone
// (sliding up the shaft to just under the head), lets go, and the hand falls back to his side; only
// the heavy is two-handed. Picking it up runs the other way. torchAct.t is the
// clock (interaction.js); `planted` flips at the contact.
const TORCH_PLANT = { drop: 0.36, lean: 0.7, grip: 0.55, elbowOut: 0.7, elbowY: -0.75, elbowZ: -0.25 };
function officerTorchAct(f) {
  const a = torchAct,
    c = TORCH_ACT.contact,
    free = f.arms[0];
  let down = 0;
  if (a) {
    const n = clamp(a.t / TORCH_ACT.time, 0, 1),
      before = n < c,
      u = before ? ease(n / c) : ease((n - c) / (1 - c));
    down = before ? u : 1 - u;
  }
  f.torchDown = down;
  if (down < 1e-3) return;
  if (down > 0) {
    f.rig.updateMatrixWorld(true);
    const feet = f.legs.map((l) => l.ankle.getWorldPosition(new T.Vector3()));
    f.body.position.y -= TORCH_PLANT.drop * down;
    const lean = new T.Quaternion().setFromEuler(new T.Euler(TORCH_PLANT.lean * 0.6 * down, 0.25 * free.s * down, 0));
    f.ctrl.spine.quaternion.premultiply(lean);
    f.ctrl.chest.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), TORCH_PLANT.lean * 0.4 * down));
    f.rig.updateMatrixWorld(true);
    f.legs.forEach((l, i) => {
      limb(l.thigh, l.shin, l.ankle.position, feet[i], OFFICER_STAIR_POLE);
      f.rig.updateMatrixWorld(true);
    });
  }
  const base = free.hand.getWorldPosition(new T.Vector3()),
    stone = plant.clone().add(new T.Vector3(0, TORCH_PLANT.grip, 0)),
    target = base.lerp(stone, down),
    pole = new T.Vector3(free.s * TORCH_PLANT.elbowOut, TORCH_PLANT.elbowY + 0.5 * down, TORCH_PLANT.elbowZ - 0.3 * down);
  const handWas = free.hand.getWorldQuaternion(new T.Quaternion());
  handTo(f, 0, target, pole);
  f.rig.updateMatrixWorld(true);
  free.hand.quaternion.copy(free.lower.getWorldQuaternion(new T.Quaternion()).invert().multiply(handWas));
  f.rig.updateMatrixWorld(true);
  clearElbow(f, 0);
}
// Exploring stands tall (Reid, Dec 8: "stand tall and proud"; ref aRRBR4JKEBA walk ~0:16, run ~0:44,
// sprint ~1:11). Elden Ring's walk carries the trunk vertical with the chest up and the head level; the run
// and sprint lean ~15-25 deg, but as one straight line from the hips with the head up, never a curled back.
// The mocap walk rounds the upper back and looks at the floor; the run curls chest and neck forward. Offsets
// (rad, +x bends forward) per gait, faded by A.explore so the locked-on strafe keeps its approved carriage.
// The sprint also lengthens its stride (reach): the thighs swing further and the cycle slows to match.
const UPRIGHT = {
  // walk: lower back -4 -> -2, upper back +7 -> +2, gaze 20 -> 3 deg down, shoulders 2 cm back
  walk: { spine: 0.07, chest: -0.16, neck: 0.09, head: -0.3 },
  // sprint: trunk 11 -> ~20 deg as one line (lower ~19, upper ~21, head in line), gaze 3 deg down
  run: { spine: 0.41, chest: -0.33, neck: -0.02, head: 0.05 },
  // explore idle: the combat stance stays, the gaze comes up from 24 to ~6 deg down
  stand: { head: -0.3 },
  // walk: the planted knee straightens toward this bend (rad) at midstance, lifting the body at most lift (m)
  knee: 0.2,
  lift: 0.05,
  liftRate: 14,
  // sprint steps 1.21 -> 1.57 m at 3.9 m/s (3.2 -> 2.5 steps/s)
  reach: 1.3,
  // ...but the feet only cover half of that extra swing on the floor (planted-foot slip ~6 -> ~1 cm)
  reachStride: 0.5,
  // the walk clip covers ~10% less ground per cycle than its stride says: at 1.56 the planted foot slid
  // ~8 cm and snapped forward at toe-off (Reid: "jittery"). Used everywhere the walk plays.
  walkStride: 0.9,
  // Lean by speed (0.52.4, Reid: "the forward lean might be working against us"). Elden Ring walks nearly
  // upright, runs with a small lean and only really leans into a sprint; the weight comes from the hips and
  // shoulders counter-rotating, not from tilting the trunk. Our run and sprint both leaned ~20 deg. At run
  // speed the trunk now pitches back by runBack (rad, from the hips as one line; the head takes most of it
  // back so the gaze stays level), fading out by sprint speed (fast..sprint m/s). The shoulders swing
  // against the hips by twist x more at a run (the clip's own counter-rotation, amplified).
  runBack: { spine: -0.23, chest: -0.03, head: 0.2, fast: 3.2, sprint: 4.0, twist: 1.45 },
};
function officerUpright(f, A, W, reach, dt, v = 0) {
  const e = A.explore;
  if (e < 1e-3) return;
  const g = W.walk * e,
    r = (W.run + W.jog) * e,
    c = f.ctrl;
  c.spine.rotation.x += UPRIGHT.walk.spine * g + UPRIGHT.run.spine * r;
  c.chest.rotation.x += UPRIGHT.walk.chest * g + UPRIGHT.run.chest * r;
  c.neck.rotation.x += UPRIGHT.walk.neck * g + UPRIGHT.run.neck * r;
  c.head.rotation.x += UPRIGHT.walk.head * g + UPRIGHT.run.head * r + UPRIGHT.stand.head * W.stand * e;
  const RB = UPRIGHT.runBack,
    sprintK = clamp((v - RB.fast) / (RB.sprint - RB.fast), 0, 1);
  A.runBackK = T.MathUtils.lerp(A.runBackK === undefined ? 1 - sprintK : A.runBackK, 1 - sprintK, 1 - Math.exp(-dt * 5));
  const back = r * A.runBackK;
  c.spine.rotation.x += RB.spine * back;
  c.chest.rotation.x += RB.chest * back;
  c.head.rotation.x += RB.head * back;
  if (back > 1e-3) {
    const k = 1 + (RB.twist - 1) * back;
    c.spine.rotation.y *= k;
    c.chest.rotation.y *= k;
  }
  // Straighter legs in the walk (Reid, 0.26.0): the mocap walker sinks onto a ~34 deg knee at midstance,
  // where a proud walk vaults over a nearly straight leg. The body rises by however much the planted leg(s)
  // can straighten toward UPRIGHT.knee (so most at midstance, nothing at contact or toe-off, where the clip's
  // legs are already straight), capped at UPRIGHT.lift; the planted legs are re-solved to keep their feet
  // where the clip put them, so the foot lock sees the same footprints. The swinging leg just rides up.
  A.lift = 0;
  // (the authored walk already carries its own pelvis height: only the mocap walk needs the lift)
  if (g <= 1e-3 || WALK_KEY !== "walk") A.liftS = 0;
  else {
    f.rig.updateMatrixWorld(true);
    const pre = f.legs.map((l) => l.ankle.getWorldPosition(new T.Vector3())),
      sws = pre.map((p) => 1 - clamp((p.y - floorHeight(p.z, p.x) - 0.1 - 0.03) / 0.06, 0, 1));
    let lift = UPRIGHT.lift;
    f.legs.forEach((l, i) => {
      if (sws[i] < 1e-3) return;
      const a = l.shin.position.length(),
        b = l.ankle.position.length(),
        reach = Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(UPRIGHT.knee)),
        hip = l.thigh.getWorldPosition(new T.Vector3()),
        dy = hip.y - pre[i].y,
        dh = Math.hypot(hip.x - pre[i].x, hip.z - pre[i].z),
        room = dh < reach ? Math.max(0, Math.sqrt(reach * reach - dh * dh) - dy) : 0;
      lift = Math.min(lift, T.MathUtils.lerp(UPRIGHT.lift, room, sws[i]));
    });
    // Eased in time so a heel strike doesn't jerk the hips up (a short lag only leaves the knee a touch bent).
    A.liftS = T.MathUtils.lerp(A.liftS || 0, lift * g, 1 - Math.exp(-dt * UPRIGHT.liftRate));
    A.lift = Math.min(A.liftS, lift * g); // never more than the planted leg allows: the foot stays down
    f.body.position.y += A.lift;
    f.rig.updateMatrixWorld(true);
    f.legs.forEach((l, i) => {
      if (sws[i] < 1e-3) return;
      const footQ = l.ankle.getWorldQuaternion(new T.Quaternion()),
        knee = l.shin.getWorldPosition(new T.Vector3()),
        hip = l.thigh.getWorldPosition(new T.Vector3()),
        pole = knee.sub(hip).applyQuaternion(l.thigh.parent.getWorldQuaternion(new T.Quaternion()).invert()).normalize().add(new T.Vector3(0, 0, 0.2));
      limb(l.thigh, l.shin, l.ankle.position, pre[i].clone().setY(pre[i].y + A.lift * (1 - sws[i])), pole);
      f.rig.updateMatrixWorld(true);
      l.ankle.quaternion.copy(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(footQ));
    });
    f.rig.updateMatrixWorld(true);
  }
  // Longer stride: scale each thigh's swing about the hip (its clip rotation from rest) by reach.
  if (reach > 1.001)
    for (const l of f.legs) {
      const q = l.thigh.quaternion,
        w = clamp(q.w, -1, 1),
        ang = 2 * Math.acos(Math.abs(w)),
        sn = Math.sqrt(Math.max(0, 1 - w * w));
      if (sn < 1e-5) continue;
      const half = (ang * reach) / 2,
        sg = w < 0 ? -1 : 1;
      q.set((q.x / sn) * sg * Math.sin(half), (q.y / sn) * sg * Math.sin(half), (q.z / sn) * sg * Math.sin(half), Math.cos(half));
    }
}
// Combat idle (Elden Ring's one-handed idle, ref aRRBR4JKEBA 0:00): feet wider than the shoulders and
// staggered (off-hand foot forward, sword-side foot back, toes out), knees soft and the hips sunk, the
// body bladed a little with the sword shoulder back, chest rounded forward and the head down a touch.
// Layered on the stand clip by its weight, so walking and running are untouched.
const IDLE = { width: 0.17, front: 0.13, back: -0.1, sink: 0.05, blade: 0.22, lean: 0.09, head: 0.06, toe: 0.22 };
function officerIdleStance(f, A, w, dt) {
  // Each foot keeps its stance placement while it carries weight and only lets go once the walk cycle
  // lifts it, so starting off doesn't drag a planted foot in from the wide stance.
  A.idleFeet = A.idleFeet || [0, 0];
  if (w < 0.01 && A.idleFeet[0] < 0.01 && A.idleFeet[1] < 0.01) return;
  const k = ease(clamp(w, 0, 1)),
    up = new T.Vector3(0, 1, 0);
  f.body.position.y -= IDLE.sink * k;
  // Blade (+X is his left): hips turn the sword side back, the chest and head turn most of it back to the front.
  f.ctrl.hips.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(up, -IDLE.blade * k));
  f.ctrl.spine.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(up, IDLE.blade * 0.4 * k));
  f.ctrl.chest.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(up, IDLE.blade * 0.3 * k));
  f.ctrl.chest.rotation.x += IDLE.lean * k;
  f.ctrl.head.rotation.x += IDLE.head * k;
  f.rig.updateMatrixWorld(true);
  const inv = f.rig.matrixWorld.clone().invert(),
    yaw = f.rig.rotation.y;
  f.legs.forEach((l, i) => {
    const now = l.ankle.getWorldPosition(new T.Vector3()),
      lifted = now.y - (floorHeight(now.z, now.x) + 0.1) > 0.03;
    if (k >= A.idleFeet[i]) A.idleFeet[i] = T.MathUtils.lerp(A.idleFeet[i], k, 1 - Math.exp(-dt * 10));
    else if (lifted) A.idleFeet[i] = T.MathUtils.lerp(A.idleFeet[i], k, 1 - Math.exp(-dt * 20));
    const kf = A.idleFeet[i];
    if (kf < 0.005) return;
    const local = now.clone().applyMatrix4(inv),
      left = l.s > 0,
      want = local.clone();
    want.x = l.s * Math.max(Math.abs(local.x), IDLE.width);
    want.z = (left ? IDLE.front : IDLE.back) + local.z * 0.3;
    const target = local.lerp(want, kf).applyMatrix4(f.rig.matrixWorld);
    target.y = now.y;
    limb(l.thigh, l.shin, l.ankle.position, target, new T.Vector3(l.s * 0.12, 0.05, 1));
    f.rig.updateMatrixWorld(true);
    const flat = new T.Quaternion().setFromAxisAngle(up, yaw + l.s * IDLE.toe),
      clipQ = l.ankle.getWorldQuaternion(new T.Quaternion());
    l.ankle.quaternion.copy(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(clipQ.slerp(flat, kf)));
    f.rig.updateMatrixWorld(true);
  });
}
// Strafe run: past the hip limit the travel runs across the legs, so keep each ankle at least LANE out
// to its own side of the hips (measured along the hips' own right axis, which never flips the way the
// line of travel does in a reversal), so the legs never cross. A small abduction of the thigh keeps the
// knee bend and the foot's roll from the clip. Blended in by A.lane.
const LANE = 0.09,
  WIDE_LANE = 0.19; // half the ankle-to-ankle width on a strafe (0.38 m vs the run's ~0.24 m)
function officerLanes(f, A) {
  const wide = A.wide || 0,
    w = Math.max(A.lane || 0, wide),
    half = LANE + (WIDE_LANE - LANE) * wide;
  if (w < 0.01) return;
  f.rig.updateMatrixWorld(true);
  const p = f.ctrl.hips.getWorldPosition(new T.Vector3()),
    n = new T.Vector3(1, 0, 0).applyQuaternion(f.ctrl.hips.getWorldQuaternion(new T.Quaternion())).setY(0).normalize();
  f.legs.forEach((l) => {
    const hip = l.thigh.getWorldPosition(new T.Vector3()),
      side = Math.sign(hip.clone().sub(p).dot(n)) || l.s,
      a = l.ankle.getWorldPosition(new T.Vector3()),
      push = (half - a.clone().sub(p).dot(n) * side) * w;
    if (push <= 0) return;
    const to = a.clone().sub(hip),
      want = to.clone().addScaledVector(n, push * side),
      q = new T.Quaternion().setFromUnitVectors(to.normalize(), want.normalize()),
      parent = l.thigh.parent.getWorldQuaternion(new T.Quaternion());
    l.thigh.quaternion.premultiply(parent.clone().invert().multiply(q).multiply(parent));
    f.rig.updateMatrixWorld(true);
  });
}
// Walk-cycle phase table per clip: how far the left foot is ahead of the right at each phase.
const officerFootTables = {};
function officerFootTable(f, name) {
  if (officerFootTables[name]) return officerFootTables[name];
  const clip = officerClips.clips[name],
    joints = officerJoints(f),
    rig = f.rig,
    keep = [rig.position.clone(), rig.rotation.clone(), f.body.position.clone(), joints.map((j) => j.quaternion.clone())],
    qs = [],
    off = new T.Vector3(),
    table = [];
  rig.position.set(0, 0, 0);
  rig.rotation.set(0, 0, 0);
  for (let i = 0; i < 32; i++) {
    sampleOfficerClip(clip, i / 32, qs, off);
    joints.forEach((j, k) => j.quaternion.copy(qs[k]));
    f.body.position.copy(off);
    rig.updateMatrixWorld(true);
    table.push(f.ctrl.footL.getWorldPosition(new T.Vector3()).z - f.ctrl.footR.getWorldPosition(new T.Vector3()).z);
  }
  rig.position.copy(keep[0]);
  rig.rotation.copy(keep[1]);
  f.body.position.copy(keep[2]);
  joints.forEach((j, k) => j.quaternion.copy(keep[3][k]));
  return (officerFootTables[name] = table);
}
// Set the walk phase to where the feet are now, choosing the half of the cycle in which the
// rear foot is the next to swing.
function officerMatchPhase(f, A) {
  const table = officerFootTable(f, WALK_KEY),
    inv = new T.Matrix4().copy(f.rig.matrixWorld).invert(),
    l = A.lastFeet[0].w.clone().applyMatrix4(inv),
    r = A.lastFeet[1].w.clone().applyMatrix4(inv),
    d = clamp(l.z - r.z, Math.min(...table), Math.max(...table));
  let best = 0,
    err = 1e9;
  for (let i = 0; i < 32; i++) {
    const slope = table[(i + 1) % 32] - table[i],
      // left ahead (d > 0): the right swings next, so d is falling; and the reverse
      wrongWay = (d > 0.03 && slope > 0) || (d < -0.03 && slope < 0),
      e = Math.abs(table[i] - d) + (wrongWay ? 0.5 : 0);
    if (e < err) (err = e), (best = i);
  }
  A.phase = Math.floor(A.phase) + best / 32;
}
// Hold the torch up and out, the sword low and ready; both arms keep some of the walk's swing.
function officerCarry(f) {
  const torch = f.arms[0],
    sword = f.arms[1],
    e = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z));
  if (!planted) {
    torch.upper.quaternion.slerpQuaternions(e(-0.38, 0, torch.s * 0.34), torch.upper.quaternion.clone(), 0.18);
    torch.lower.quaternion.slerpQuaternions(e(-0.85, 0, 0), torch.lower.quaternion.clone(), 0.12);
    torch.hand.quaternion.slerpQuaternions(e(0.3, 0, 0), torch.hand.quaternion.clone(), 0.2);
  }
  sword.upper.quaternion.slerpQuaternions(e(-0.1, 0, sword.s * 0.1), sword.upper.quaternion.clone(), 0.6);
  sword.lower.quaternion.slerpQuaternions(e(-0.38, 0, 0), sword.lower.quaternion.clone(), 0.45);
  // Carried, the wrist is cocked toward the little finger (ulnar, ~30 degrees) so the blade still points down and
  // forward with the grip square across the palm (SWORD_GRIP.pitch).
  sword.hand.quaternion.slerpQuaternions(e(-0.15 + 0.3, 0, 0), sword.hand.quaternion.clone(), 0.3);
}
// On the stairs, put each foot on its own tread and drop the pelvis for the lower one (0.45.2 rework).
// Each foot carries its own tread offset (height of the tread under it against the smooth stair line the
// body follows). A planted foot keeps the tread it landed on; a swinging foot looks ahead along its travel
// and rises in time to clear the next nose. The offset never moves faster than STAIR.rate, so no foot
// jumps a riser in one frame (it used to: ~0.18 m/frame at every tread edge, the "choppy" stair sprint).
// Elden Ring keeps the plain run/sprint cycle on a flight (Astra, throne stairs: same 0.68 s cycle, no
// gathering steps), so the legs are only lifted onto the treads; the cycle itself is untouched.
const STAIR = { rate: 2.6, ahead: 0.09, toe: 0.2, heel: 0.05, clear: 0.025, lean: 0.07 };
function officerStairs(f, dt) {
  const p = f.rig.position,
    A = officerAnim,
    step = dt || 1 / 60;
  const onStairs = !(Math.abs(stairPitch(p.z, p.x) - floorHeight(p.z, p.x)) < 1e-3 && (p.z < 7.5 || p.z > ZONE_EDGE));
  // On the stairs the pelvis sits a fixed amount lower so either foot can reach its tread. It
  // used to follow the lower foot, which jumps a tread at a time; that read as camera shake.
  A.stairDrop = T.MathUtils.lerp(A.stairDrop || 0, onStairs ? -0.085 : 0, 1 - Math.exp(-step * 5));
  // 0.52.0: off the flight (a landing, the top or the foot) the feet keep their stair IK until they've settled and
  // no tread is within a stride: switching it off at once snapped them back to the animation, 0.3-0.45 m in a frame,
  // at every landing of the zone's two-flight stairs.
  let near = onStairs;
  if (!near && p.z > ZONE_EDGE) {
    const yaw0 = f.rig.rotation.y, gx = Math.sin(yaw0), gz = Math.cos(yaw0);
    near = (A.stairFeet || []).some((q) => Math.abs(q.d) > 0.004) ||
      [-0.6, 0.6, 1.2].some((a) => Math.abs(floorHeight(p.z + gz * a, p.x + gx * a) - stairPitch(p.z + gz * a, p.x + gx * a)) > 0.003);
  }
  if (!near) {
    f.body.position.y += A.stairDrop;
    A.stairFeet = null;
    return;
  }
  f.rig.updateMatrixWorld(true);
  const groundY = (z, x) => floorHeight(z, x) - stairPitch(z, x);
  // 0.52.0: probe along the way he faces, not along +z. The chapel stair climbs +z, so +z was "toward the toe"
  // there; the zone's stairs run every way (and he walks down them too), and the probes landed behind his heel or
  // off to the side, so the feet hunted between treads (Reid: "the legs shake and move in unnatural ways").
  const yaw = f.rig.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw);
  const at = (x, z, a) => groundY(z + fz * a, x + fx * a);
  const feet = f.legs.map((l, i) => {
    const w = l.ankle.getWorldPosition(new T.Vector3()),
      high = w.y - stairPitch(p.z, p.x) - 0.1,
      prev = A.stairFeet && A.stairFeet[i],
      vx = prev ? (w.x - prev.x) / step : 0,
      vz = prev ? (w.z - prev.z) / step : 0,
      planted = high < 0.03;
    // Planted: the tread under the ball of the foot. Swinging: the highest tread under the foot over the
    // next moment of travel, plus clearance.
    let want;
    if (planted) want = Math.max(at(w.x, w.z, -0.02), at(w.x, w.z, STAIR.toe)); // never toes in a riser
    else {
      const x2 = w.x + vx * STAIR.ahead, z2 = w.z + vz * STAIR.ahead;
      want = Math.max(at(w.x, w.z, -STAIR.heel), at(w.x, w.z, STAIR.toe), at(x2, z2, -STAIR.heel), at(x2, z2, STAIR.toe)) + STAIR.clear * clamp(high / 0.06, 0, 1);
    }
    let d = prev ? prev.d : want;
    d += clamp(want - d, -STAIR.rate * step, STAIR.rate * step);
    return { l, w, d, x: w.x, z: w.z };
  });
  A.stairFeet = feet.map(({ d, x, z }) => ({ d, x, z }));
  f.body.position.y += A.stairDrop;
  // Going up at speed the trunk tips into the climb a little more.
  const up = clamp((A.vel ? A.vel.z : 0) / 3, -1, 1);
  f.ctrl.spine.rotation.x += STAIR.lean * up * clamp(((A.vel ? A.vel.length() : 0) - 1.5) / 2, 0, 1);
  f.rig.updateMatrixWorld(true);
  for (const { l, w, d } of feet) {
    const target = w.clone();
    target.y += d + stairPitch(w.z, w.x) - stairPitch(p.z, p.x); // onto the tread at the foot, not at the hips
    const footQ = l.ankle.getWorldQuaternion(new T.Quaternion());
    limb(l.thigh, l.shin, l.ankle.position, target, OFFICER_STAIR_POLE);
    f.rig.updateMatrixWorld(true);
    l.ankle.quaternion.copy(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(footQ));
    f.rig.updateMatrixWorld(true);
  }
}
// One transition for every change of state (moving, rolling, attacking, cutscenes): inertialized,
// so motion carries through the switch (see inertialize.js). Feet that were planted when the switch
// happened stay put while the offset dies away, so nothing skates.
const OFFICER_HALFLIFE = { roll: 0.05, film: 0, loco: 0.11, attack: 0.075, knock: 0.05 };
function officerSettle(dt) {
  const f = knight,
    A = officerAnim;
  if (!A.inert) A.inert = new Inertializer(officerJoints(f), f.body);
  const key = mode === "film" && !filmLocoActive() ? "film" : knockActive() ? "knock" : roll > 0 ? "roll" : attack ? "attack" + combo : "loco";
  if (key !== A.key) {
    const kind = key.startsWith("attack") ? "attack" : key;
    let hl = OFFICER_HALFLIFE[kind];
    if (kind === "loco" && A.key === "roll") hl = 0.15;
    if (kind === "loco" && A.key === "knock") hl = 0.12;
    A.key = key;
    if (hl > 0) {
      A.inert.begin(hl);
      // Remember which feet are on the floor right now.
      A.plant = (A.lastFeet || []).map((p) => (p && p.planted ? p.w.clone() : null));
      A.plantAge = 0;
      A.plantTime = hl * 2.2;
    } else {
      A.inert.off = null;
      A.plant = null;
    }
  }
  A.inert.apply(dt);
  // Hold planted feet in place while the transition settles, letting go smoothly.
  if (A.plant && A.plantYaw === undefined) A.plantYaw = f.rig.rotation.y;
  if (!A.plant) A.plantYaw = undefined;
  // A planted foot can't hold through a spin: let go once he has turned more than ~30 degrees.
  if (A.plant && Math.abs(Math.atan2(Math.sin(f.rig.rotation.y - A.plantYaw), Math.cos(f.rig.rotation.y - A.plantYaw))) > 0.5) A.plantAge = Math.max(A.plantAge, A.plantTime * 0.85);
  if (A.plant && kind_allows_plant(key)) {
    A.plantAge += dt;
    const w = 1 - ease(A.plantAge / A.plantTime);
    if (w <= 0.001) A.plant = null;
    else {
      f.rig.updateMatrixWorld(true);
      f.legs.forEach((l, i) => {
        const p = A.plant && A.plant[i === 0 ? 1 : 0];
        if (!p) return;
        const now = l.ankle.getWorldPosition(new T.Vector3()),
          target = now.clone().lerp(p, w);
        limb(l.thigh, l.shin, l.ankle.position, target, new T.Vector3(l.s * 0.1, 0.05, 1));
        f.rig.updateMatrixWorld(true);
      });
    }
  }
  if (key === "loco" && filmLocoActive() && (A.filmSit > 0 || A.filmNoFeet)) {
    // Seated (officerSit placed the legs).
    A.lock = A.filmLock = null;
  } else if (key === "loco" && (filmLocoActive() || mode === "play") && A.weights.stand > 0.6 && (A.lastV || 0) < 0.08) {
    // Standing (in play or a cutscene): turns are stepped (0.32.0: in play too, with the hips lagging).
    filmStepFeet(f, A, dt);
    A.lock = null;
  } else if (key === "loco") {
    // Setting off in a cutscene: the foot lock takes over the feet where the steps left them.
    // A foot caught mid-step lets go from where it is (it used to snap to the clip in one frame).
    if (A.filmLock)
      A.lock = A.filmLock.map((k) =>
        k.step ? { at: (k.cur || k.w).clone(), w: 1, yaw: k.yaw, out: true, step: true } : { at: (k.cur || k.w).clone(), w: 1, yaw: k.yaw, out: false },
      );
    A.filmLock = null;
    officerFootLock(f, A, dt);
    A.armTwist = null;
    A.lastWeapon = null;
  } else {
    A.lock = null;
    A.filmLock = null;
  }
  A.inert.record(dt);
  // A body that has gone limp (collapse.js) overrides the pose; the cloth still swings on it.
  collapseUpdate(f, dt);
  // Skirt and capelet swing on springs.
  if (f.cloth) springChains(f, f.cloth, dt);
  // The helmeted head trails the body by a hair (not while rolling or in cutscenes).
  if (key === "loco" || key.startsWith("attack")) {
    f.rig.updateMatrixWorld(true);
    A.lagHead = A.lagHead || {};
    lagJoint(A.lagHead, f.ctrl.head, dt, 22, 0.75, 0.2);
  } else A.lagHead = null;
  // Feet this frame (index 0 = left, 1 = right), and whether each is planted.
  f.rig.updateMatrixWorld(true);
  A.lastFeet = [f.ctrl.footL, f.ctrl.footR].map((b, i) => {
    const w = b.getWorldPosition(new T.Vector3()),
      prev = A.lastFeet && A.lastFeet[i] ? A.lastFeet[i].w : w,
      speed = w.distanceTo(prev) / Math.max(dt, 1e-4);
    return { w, planted: w.y - floorHeight(w.z + 0.05, w.x) < 0.115 && speed < 0.6 };
  });
  A.feet = A.lastFeet.map((p) => p.w.clone());
  // The free arm standing with the torch planted: where a two-handed move lets go of the grip to (officer-attack.js).
  if (key === "loco" && planted && !torchAct && !shieldOut && A.weights && A.weights.stand > 0.9 && (A.lastV || 0) < 0.1 && !A.plant)
    A.freeRest = [f.arms[0].upper, f.arms[0].lower, f.arms[0].hand].map((b) => b.quaternion.clone());
  A.snapshot = { q: officerJoints(f).map((j) => j.quaternion.clone()), body: f.body.position.clone() };
}
// Only settling back into locomotion holds feet; rolls and attacks place the feet themselves.
// Foot lock while walking and running: a foot the clip puts down stays where it landed for the
// whole stance (the clip's stride never matches the ground exactly, and turns drag it), and lets go
// smoothly as the clip lifts it. The leg reaches it by IK; the knee keeps the clip's direction and
// the foot keeps its own orientation.
const OFFICER_FOOT_LOCK = { height: 0.045, speed: 1.4, reach: 0.26, release: 0.11, yaw: 0.9, clear: 0.04 };
function officerFootLock(f, A, dt) {
  // A.footLock: the thresholds for a bigger body (Iven, 0.17.0); the officer uses FOOT_LOCK.
  const FOOT_LOCK = A.footLock || OFFICER_FOOT_LOCK;
  if (!A.lock) A.lock = [null, null];
  f.rig.updateMatrixWorld(true);
  f.legs.forEach((l, i) => {
    // legs[0] is the right leg; A.lock follows the leg index.
    const now = l.ankle.getWorldPosition(new T.Vector3()),
      floor = floorHeight(now.z, now.x) + 0.1,
      prev = A.lockPrev && A.lockPrev[i] ? A.lockPrev[i] : now,
      speed = Math.hypot(now.x - prev.x, now.z - prev.z) / Math.max(dt, 1e-4),
      down = now.y - floor < FOOT_LOCK.height && speed < FOOT_LOCK.speed;
    let L = A.lock[i];
    // A transition plant already holds this foot.
    const planting = A.plant && A.plant[i === 0 ? 1 : 0];
    if (!L && down && !planting) L = A.lock[i] = { at: now.clone(), w: 0, yaw: f.rig.rotation.y, out: false };
    const target = now.clone();
    if (L) {
      const twist = Math.abs(Math.atan2(Math.sin(f.rig.rotation.y - L.yaw), Math.cos(f.rig.rotation.y - L.yaw)));
      const away = Math.hypot(now.x - L.at.x, now.z - L.at.z),
        other = A.lock[1 - i],
        // One foot at a time: while the other foot is stepping, this one stays planted (it carries the
        // weight) unless it is stretched really far. Starting off sideways from a stand this turns the
        // hips' swing over both planted feet into a step and then a pivot, instead of both feet skating.
        waitTurn = A.weights.stand > 0.2 && other && other.out && !planting && away < FOOT_LOCK.reach * 1.8;
      if (!waitTurn && (!down || planting || twist > FOOT_LOCK.yaw || away > FOOT_LOCK.reach)) {
        // Let go while still on the floor (a turn, or the stance stretched too far): take a short step.
        // (0.32.0: also when the clip is already sweeping it fast along the floor, so it lifts instead of gliding.)
        if (!L.out) L.step = now.y - floor < FOOT_LOCK.height * 2;
        L.out = true;
      }
      L.w = L.out ? L.w - dt / FOOT_LOCK.release : Math.min(1, L.w + dt / 0.09);
      if (L.w <= 0) A.lock[i] = null;
      else {
        const w = ease(clamp(L.w, 0, 1));
        target.lerp(new T.Vector3(L.at.x, Math.max(now.y, L.at.y), L.at.z), w);
        if (L.out && L.step) target.y += 0.05 * Math.sin(Math.PI * clamp(1 - L.w, 0, 1));
      }
    }
    // A foot swinging forward clears the floor (blending out of standing, the clip's lift is diluted).
    A.clear = A.clear || [0, 0];
    const wantClear = !A.lock[i] || A.lock[i].out ? FOOT_LOCK.clear * clamp((speed - 1.0) / 1.5, 0, 1) : 0;
    A.clear[i] += (wantClear - A.clear[i]) * (1 - Math.exp(-dt * 18));
    target.y = Math.max(target.y, floor + A.clear[i]);
    if (target.distanceToSquared(now) > 1e-8) {
      const footQ = l.ankle.getWorldQuaternion(new T.Quaternion()),
        knee = l.shin.getWorldPosition(new T.Vector3()),
        hip = l.thigh.getWorldPosition(new T.Vector3()),
        pole = knee
          .sub(hip)
          .applyQuaternion(l.thigh.parent.getWorldQuaternion(new T.Quaternion()).invert())
          .normalize()
          .add(new T.Vector3(l.s * 0.02, 0.01, 0.2)); // a nearly straight leg still bends forward
      limb(l.thigh, l.shin, l.ankle.position, target, pole);
      f.rig.updateMatrixWorld(true);
      l.ankle.quaternion.copy(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(footQ));
      f.rig.updateMatrixWorld(true);
    }
    A.lockPrev = A.lockPrev || [];
    A.lockPrev[i] = now;
  });
}
// Turning in place (0.32.0): the rig turns as fast as before (lock-on stays snappy), but standing the hips
// stay with the feet (filmStepFeet holds them and steps them round one at a time) and the spine and chest
// twist the rest of the way, so the upper body faces the new way at once and the legs catch up in steps.
const STAND_TURN = { max: 0.75, spine: 0.55, chest: 0.3 };
function officerStandLag(f, A, W, dt) {
  const L = A.filmLock,
    yaw = f.rig.rotation.y,
    wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  let want = 0;
  if (L && mode === "play" && !filmLocoActive()) {
    // Where the feet point now (a stepping foot counts as far as it has come).
    const footYaw = (k) => (k.step ? k.step.fromYaw + wrap(yaw - k.step.fromYaw) * ease(Math.min(1, k.step.t)) : k.yaw);
    const mean = footYaw(L[0]) + wrap(footYaw(L[1]) - footYaw(L[0])) / 2;
    want = clamp(wrap(mean - yaw), -STAND_TURN.max, STAND_TURN.max) * clamp((W.stand - 0.6) / 0.3, 0, 1);
  }
  // Out of standing the lag unwinds quickly (the foot lock and the start step take the feet).
  A.stepLag = L ? want : T.MathUtils.lerp(A.stepLag || 0, 0, 1 - Math.exp(-dt * 14));
  const lag = A.stepLag;
  if (Math.abs(lag) < 1e-4) return;
  const up = new T.Vector3(0, 1, 0);
  f.ctrl.hips.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(up, lag));
  f.ctrl.spine.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(up, -lag * STAND_TURN.spine));
  f.ctrl.chest.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(up, -lag * STAND_TURN.chest));
  f.ctrl.head.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(up, -lag * (1 - STAND_TURN.spine - STAND_TURN.chest)));
}
function kind_allows_plant(key) {
  return key === "loco";
}

