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
  for (const j of joints) j.quaternion.identity();
  f.body.quaternion.identity();
  f.body.position.set(0, 0, 0);
  f.weapon.rotation.set(-0.62, 0, 0);
  officerGrip(f);
  const p = f.rig.position;
  if (A.last === null) A.last = p.clone();
  const delta = p.clone().sub(A.last);
  A.last.copy(p);
  delta.y = 0;
  if (mode !== "play" || roll > 0 || delta.length() > 1) return;
  if (attack && attack.move) {
    officerAttackPose(f, dt);
    return;
  }

  // Which way the feet travel relative to the way the officer faces.
  const v = Math.min(4, delta.length() / Math.max(dt, 1e-4));
  const facing = f.rig.rotation.y,
    localX = delta.x * Math.cos(facing) - delta.z * Math.sin(facing),
    localZ = delta.x * Math.sin(facing) + delta.z * Math.cos(facing),
    angle = Math.atan2(localX, localZ);
  const backwards = locked && delta.length() > 1e-4 && Math.abs(angle) > 1.75;
  // Only while locked on: otherwise the officer turns to face where he walks.
  // Locked on and moving sideways or back: step (officerStrafe) instead of turning the walk cycle.
  const strafeWant = locked && v > 0.25 && Math.abs(angle) > 0.55 ? 1 : 0;
  A.strafe = T.MathUtils.lerp(A.strafe || 0, strafeWant, 1 - Math.exp(-dt * 8));
  const wantYaw = locked && delta.length() > 1e-4 ? clamp(backwards ? turn(0, angle - Math.PI, 1) : angle, -1.0, 1.0) * (1 - A.strafe) : 0;
  A.legYaw = T.MathUtils.lerp(A.legYaw, wantYaw * clamp(v / 0.8, 0, 1), 1 - Math.exp(-dt * 10));

  const target = officerWeights(walkSpeed);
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
  let stride = 0,
    moving = 0;
  for (const k of ["walk", "jog", "run"]) {
    stride += W[k] * officerClips.clips[k].stride;
    moving += W[k];
  }
  if (moving > 1e-3) A.phase += ((backwards ? -1 : 1) * delta.length()) / (stride / moving);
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
    sampleOfficerClip(officerClips.clips[k], k === "stand" ? 0 : A.phase, qs, off);
    qs.forEach((q, i) => {
      const a = acc[i],
        s = a.x * q.x + a.y * q.y + a.z * q.z + a.w * q.w < 0 ? -w : w;
      a.set(a.x + q.x * s, a.y + q.y * s, a.z + q.z * s, a.w + q.w * s);
    });
    offset.addScaledVector(off, w);
    ground += w * officerClipGround(f, k);
  }
  joints.forEach((j, i) => j.quaternion.copy(acc[i].normalize()));
  // Standing still: breathe, settle the weight, let the head wander a little.
  const still = W.stand;
  f.ctrl.chest.rotation.x += 0.014 * Math.sin(clock * 1.35) * still;
  f.ctrl.head.rotation.y += 0.07 * Math.sin(clock * 0.5) * still;
  f.ctrl.head.rotation.x += 0.025 * Math.sin(clock * 0.83 + 0.4) * still;
  offset.x += 0.012 * Math.sin(clock * 0.62) * still;
  f.body.position.copy(offset);
  f.body.position.y += ground + stairPitch(p.z) - p.y;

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
  f.ctrl.chest.rotation.x += clamp(A.accel * 0.008, -0.07, 0.07);
  // (The legs already turn with the rig, so "hips lead" is the upper body lagging behind them;
  // rotating the hips themselves would drag the planted feet.)
  const lead = A.omega;
  f.ctrl.spine.quaternion.premultiply(new T.Quaternion().setFromEuler(new T.Euler(0, clamp(-lead * 0.04, -0.16, 0.16), clamp(-lead * v * 0.02, -0.1, 0.1))));
  f.ctrl.chest.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), clamp(-lead * 0.03, -0.12, 0.12)));
  f.ctrl.head.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), clamp(-lead * 0.025, -0.1, 0.1)));

  // Legs follow the direction of travel when strafing; the chest keeps facing forward.
  if (Math.abs(A.legYaw) > 1e-3) {
    const yaw = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), A.legYaw);
    f.ctrl.hips.quaternion.premultiply(yaw);
    const back = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -A.legYaw * 0.75);
    f.ctrl.spine.quaternion.premultiply(back);
  }
  officerCarry(f);
  officerStairs(f, dt);
  officerStrafe(f, A, dt, delta);
  officerTorchAct(f);
}
// Planting the torch: he sinks and leans, the torch hand lowers until the shaft meets the stone
// (sliding up the shaft to just under the head), lets go, and goes straight to the sword's pommel,
// where it stays while the torch is planted. Picking it up runs the other way. torchAct.t is the
// clock (interaction.js); `planted` flips at the contact.
const TORCH_PLANT = { drop: 0.36, lean: 0.7, grip: 0.55, guardX: 0, guardY: 1.25, guardZ: 0.6, twist: 0.25, protract: 0.4, swordPoleY: -0.3, swordPoleZ: 0, elbowOut: 1, elbowY: -0.3, elbowZ: 0 };
function officerTorchAct(f) {
  const a = torchAct,
    c = TORCH_ACT.contact,
    free = f.arms[0];
  let down = 0,
    grip = planted ? 1 : 0;
  if (a) {
    const n = clamp(a.t / TORCH_ACT.time, 0, 1),
      before = n < c,
      u = before ? ease(n / c) : ease((n - c) / (1 - c));
    down = before ? u : 1 - u;
    grip = a.lift ? (before ? 1 - u : 0) : before ? 0 : u;
  }
  f.torchDown = down;
  f.pommelHold = grip > 0.5;
  if (down < 1e-3 && grip < 1e-3) return;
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
  // Two-handed ready: the sword hand comes in front of the belt so the free hand can reach the
  // pommel without passing through the body.
  if (grip > 0) {
    const sw = f.arms[1];
    // Square the free shoulder toward the front, as a two-handed guard does; the head stays on target.
    const tw = TORCH_PLANT.twist * grip * sw.s;
    f.ctrl.spine.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), tw * 0.45));
    f.ctrl.chest.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), tw * 0.55));
    f.ctrl.head.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -tw * 0.8));
    // Both shoulders come forward a little to reach the hilt.
    if (f.clavicles) {
      f.clavicles[0].rotation.y += TORCH_PLANT.protract * grip;
      f.clavicles[1].rotation.y -= TORCH_PLANT.protract * grip;
    }
    f.rig.updateMatrixWorld(true);
    const at = sw.hand.getWorldPosition(new T.Vector3()),
      guard = f.rig.localToWorld(new T.Vector3(sw.s * TORCH_PLANT.guardX, TORCH_PLANT.guardY - TORCH_PLANT.drop * down, TORCH_PLANT.guardZ));
    handTo(f, 1, at.lerp(guard, grip), new T.Vector3(sw.s * 0.9, TORCH_PLANT.swordPoleY, TORCH_PLANT.swordPoleZ));
    f.rig.updateMatrixWorld(true);
    // Blade low and forward, point toward the floor a couple of metres out.
    const tip = f.weapon.localToWorld(new T.Vector3(0, -0.84, 0)),
      hilt = f.weapon.getWorldPosition(new T.Vector3()),
      now = tip.sub(hilt).normalize(),
      want = f.rig.localToWorld(new T.Vector3(-sw.s * 0.12, 0.62, 1)).sub(f.rig.getWorldPosition(new T.Vector3()));
    want.y -= 0.62 + 0.5; want.normalize();
    const turnQ = new T.Quaternion().setFromUnitVectors(now, want.lerp(now, 1 - grip).normalize());
    const wq = turnQ.multiply(sw.hand.getWorldQuaternion(new T.Quaternion()));
    sw.hand.quaternion.copy(sw.lower.getWorldQuaternion(new T.Quaternion()).invert().multiply(wq));
    f.rig.updateMatrixWorld(true);
  }
  const base = free.hand.getWorldPosition(new T.Vector3()),
    pommel = f.weapon.localToWorld(new T.Vector3(0, 0.16, 0)),
    stone = plant.clone().add(new T.Vector3(0, TORCH_PLANT.grip, 0)),
    target = base.lerp(pommel, grip).lerp(stone, down),
    pole = new T.Vector3(free.s * TORCH_PLANT.elbowOut, TORCH_PLANT.elbowY + 0.5 * down, TORCH_PLANT.elbowZ - 0.3 * down);
  const handWas = free.hand.getWorldQuaternion(new T.Quaternion());
  handTo(f, 0, target, pole);
  f.rig.updateMatrixWorld(true);
  const sword = f.arms[1].hand.getWorldQuaternion(new T.Quaternion()),
    want = handWas.slerp(sword, grip);
  free.hand.quaternion.copy(free.lower.getWorldQuaternion(new T.Quaternion()).invert().multiply(want));
  f.rig.updateMatrixWorld(true);
  if (grip > 0) {
    clearElbow(f, 1);
    clearElbow(f, 0);
  }
}
// Combat footwork when locked on: sidesteps and backsteps. The hips stay square to the target and
// each foot stays where it was put until the body has moved off it, then steps (one foot at a time,
// lifted) to where it will be needed, so he shuffles sideways and gives ground backwards like a
// fencer instead of running a forward cycle turned sideways. Blended in by A.strafe.
const STRAFE = { width: 0.15, reach: 0.17, time: 0.23, lift: 0.07, lead: 0.14, crouch: 0.045, gallop: 0.2, gap: 0.2, hop: 0.035 };
function officerStrafe(f, A, dt, delta) {
  const S = A.strafe || 0;
  if (S < 0.01) {
    A.stepper = null;
    return;
  }
  const yaw = f.rig.rotation.y,
    rq = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw),
    vel = delta.clone().divideScalar(Math.max(dt, 1e-4)),
    p = f.rig.position;
  // Where each foot belongs now (legs[0] right, legs[1] left), a little ahead along the motion.
  const home = f.legs.map((l) => {
    const h = new T.Vector3(l.s * STRAFE.width, 0, 0.02).applyQuaternion(rq).add(p).addScaledVector(vel, STRAFE.lead);
    h.y = floorHeight(h.z) + 0.1;
    return h;
  });
  if (!A.stepper) {
    f.rig.updateMatrixWorld(true);
    A.stepper = f.legs.map((l, i) => ({ at: l.ankle.getWorldPosition(new T.Vector3()).setY(home[i].y), step: null }));
  }
  const F = A.stepper;
  const local = vel.clone().applyQuaternion(rq.clone().invert()),
    side = local.x,
    gallop = Math.abs(side) > 0.3 && Math.abs(side) > Math.abs(local.z) * 0.8;
  if (gallop) {
    // Sideways: a gallop (chasse). The lead foot reaches out, the trailing foot closes up behind it
    // while the lead is still landing, so there's a short skip with both feet off the floor, and the
    // feet never cross. Each lands a little ahead of where the body will be.
    const L = f.legs.findIndex((l) => Math.sign(l.s) === Math.sign(side)),
      Tr = 1 - L,
      dir = new T.Vector3(Math.sign(side), 0, 0).applyQuaternion(rq),
      ahead = Math.abs(side) * STRAFE.gallop * 0.9;
    const lead = F[L],
      trail = F[Tr];
    const leadErr = Math.hypot(lead.at.x - home[L].x, lead.at.z - home[L].z);
    if (!lead.step && !trail.step && (F.next !== Tr || F.lastSide !== Math.sign(side)) && leadErr > STRAFE.reach * 0.6) {
      lead.step = { from: lead.at.clone(), t: 0, land: home[L].clone().addScaledVector(dir, ahead), time: STRAFE.gallop };
      F.next = Tr;
    }
    if (lead.step && !trail.step && F.next === Tr && lead.step.t > 0.45) {
      const land = home[Tr].clone().addScaledVector(dir, ahead * 0.9),
        gap = land.clone().sub(lead.step.land).dot(dir);
      if (gap > -STRAFE.gap) land.addScaledVector(dir, -STRAFE.gap - gap);
      trail.step = { from: trail.at.clone(), t: 0, land, time: STRAFE.gallop };
      F.next = L;
    }
    F.lastSide = Math.sign(side);
  } else if (!F.some((k) => k.step)) {
    F.next = undefined;
    // Back or forward: the foot furthest from where it belongs steps, one at a time.
    const errs = F.map((k, i) => Math.hypot(k.at.x - home[i].x, k.at.z - home[i].z));
    const pick = errs[0] > errs[1] ? 0 : 1;
    if (errs[pick] > STRAFE.reach || errs[1 - pick] > STRAFE.reach) F[pick].step = { from: F[pick].at.clone(), t: 0 };
  }
  // Crouch into a fighting stance, bobbing a little with each step.
  const stepping = F.reduce((m, k) => Math.max(m, k.step ? Math.sin(Math.PI * Math.min(1, k.step.t)) : 0), 0);
  // Both feet up at once in a gallop: a small skip.
  const flight = F.every((k) => k.step) ? Math.min(...F.map((k) => Math.sin(Math.PI * Math.min(1, k.step.t)))) : 0;
  f.body.position.y -= S * (STRAFE.crouch - 0.012 * stepping - STRAFE.hop * flight);
  f.rig.updateMatrixWorld(true);
  f.legs.forEach((l, i) => {
    const k = F[i];
    let target = k.at.clone();
    if (k.step) {
      k.step.t += dt / (k.step.time || STRAFE.time);
      const u = ease(Math.min(1, k.step.t));
      const land = k.step.land || home[i];
      target = k.step.from.clone().lerp(land, u);
      target.y += STRAFE.lift * Math.sin(Math.PI * Math.min(1, k.step.t));
      if (k.step.t >= 1) {
        k.at.copy(land);
        k.step = null;
      }
    }
    const clip = l.ankle.getWorldPosition(new T.Vector3()),
      want = clip.lerp(target, S);
    limb(l.thigh, l.shin, l.ankle.position, want, new T.Vector3(l.s * 0.15, 0.05, 1));
    f.rig.updateMatrixWorld(true);
    const flat = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw + l.s * 0.25);
    l.ankle.quaternion.copy(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(flat));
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
  const table = officerFootTable(f, "walk"),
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
  sword.hand.quaternion.slerpQuaternions(e(-0.15, 0, 0), sword.hand.quaternion.clone(), 0.3);
}
// On the stairs, put each foot on its own tread and drop the pelvis for the lower one.
function officerStairs(f, dt) {
  const p = f.rig.position,
    A = officerAnim;
  const onStairs = !(Math.abs(stairPitch(p.z) - floorHeight(p.z)) < 1e-3 && p.z < 7.5);
  // On the stairs the pelvis sits a fixed amount lower so either foot can reach its tread. It
  // used to follow the lower foot, which jumps a tread at a time; that read as camera shake.
  A.stairDrop = T.MathUtils.lerp(A.stairDrop || 0, onStairs ? -0.085 : 0, 1 - Math.exp(-(dt || 1 / 60) * 5));
  if (!onStairs) {
    f.body.position.y += A.stairDrop;
    return;
  }
  f.rig.updateMatrixWorld(true);
  const feet = f.legs.map((l) => {
    const w = l.ankle.getWorldPosition(new T.Vector3());
    return { l, w, d: floorHeight(w.z + 0.05) - stairPitch(w.z) };
  });
  f.body.position.y += A.stairDrop;
  f.rig.updateMatrixWorld(true);
  for (const { l, w, d } of feet) {
    const target = w.clone();
    target.y += d;
    limb(l.thigh, l.shin, l.ankle.position, target, OFFICER_STAIR_POLE);
    f.rig.updateMatrixWorld(true);
  }
}
// One transition for every change of state (moving, rolling, attacking, cutscenes): inertialized,
// so motion carries through the switch (see inertialize.js). Feet that were planted when the switch
// happened stay put while the offset dies away, so nothing skates.
const OFFICER_HALFLIFE = { roll: 0.05, film: 0, loco: 0.11, attack: 0.075 };
function officerSettle(dt) {
  const f = knight,
    A = officerAnim;
  if (!A.inert) A.inert = new Inertializer(officerJoints(f), f.body);
  const key = mode === "film" ? "film" : roll > 0 ? "roll" : attack ? "attack" + combo : "loco";
  if (key !== A.key) {
    const kind = key.startsWith("attack") ? "attack" : key;
    let hl = OFFICER_HALFLIFE[kind];
    if (kind === "loco" && A.key === "roll") hl = 0.15;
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
  if (key === "loco" && (A.strafe || 0) < 0.3) {
    officerFootLock(f, A, dt);
    A.armTwist = null;
    A.lastWeapon = null;
  } else {
    A.lock = null;
    if (key !== "loco") A.stepper = null;
  }
  A.inert.record(dt);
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
    return { w, planted: w.y - floorHeight(w.z + 0.05) < 0.115 && speed < 0.6 };
  });
  A.feet = A.lastFeet.map((p) => p.w.clone());
  A.snapshot = { q: officerJoints(f).map((j) => j.quaternion.clone()), body: f.body.position.clone() };
}
// Only settling back into locomotion holds feet; rolls and attacks place the feet themselves.
// Foot lock while walking and running: a foot the clip puts down stays where it landed for the
// whole stance (the clip's stride never matches the ground exactly, and turns drag it), and lets go
// smoothly as the clip lifts it. The leg reaches it by IK; the knee keeps the clip's direction and
// the foot keeps its own orientation.
const FOOT_LOCK = { height: 0.03, speed: 1.4, reach: 0.16, release: 0.11, yaw: 0.9, clear: 0.04 };
function officerFootLock(f, A, dt) {
  if (!A.lock) A.lock = [null, null];
  f.rig.updateMatrixWorld(true);
  f.legs.forEach((l, i) => {
    // legs[0] is the right leg; A.lock follows the leg index.
    const now = l.ankle.getWorldPosition(new T.Vector3()),
      floor = floorHeight(now.z) + 0.1,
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
      if (!down || planting || twist > FOOT_LOCK.yaw || Math.hypot(now.x - L.at.x, now.z - L.at.z) > FOOT_LOCK.reach) {
        // Let go while still on the floor (a turn, or the stance stretched too far): take a short step.
        if (!L.out) L.step = down;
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
function kind_allows_plant(key) {
  return key === "loco";
}

// Close each hand around what it holds: the sword always, the torch while carried.
function officerGrip(f) {
  if (!f.grips) return;
  f.grips.forEach((g, i) => {
    const holding = i === 1 || !planted || (i === 0 && f.pommelHold);
    g.fingers.rotation.set(0, 0, holding ? -g.s * 1.35 : -g.s * 0.35);
    g.thumb.rotation.set(holding ? -0.3 : 0, 0, holding ? -g.s * 0.7 : -g.s * 0.2);
  });
}
