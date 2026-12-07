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
  const wantYaw = locked && delta.length() > 1e-4 ? clamp(backwards ? turn(0, angle - Math.PI, 1) : angle, -1.0, 1.0) : 0;
  A.legYaw = T.MathUtils.lerp(A.legYaw, wantYaw * clamp(v / 0.8, 0, 1), 1 - Math.exp(-dt * 10));

  const target = officerWeights(walkSpeed);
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

  // Legs follow the direction of travel when strafing; the chest keeps facing forward.
  if (Math.abs(A.legYaw) > 1e-3) {
    const yaw = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), A.legYaw);
    f.ctrl.hips.quaternion.premultiply(yaw);
    const back = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -A.legYaw * 0.75);
    f.ctrl.spine.quaternion.premultiply(back);
  }
  officerCarry(f);
  officerStairs(f, dt);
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
// One blend for every change of state. Records the final pose each frame.
function officerSettle(dt) {
  const f = knight,
    A = officerAnim,
    joints = officerJoints(f);
  const key = mode === "film" ? "film" : roll > 0 ? "roll" : attack ? "attack" + combo : "loco";
  if (key !== A.key) {
    const into = { roll: 0.07, film: 0, loco: A.key === "roll" ? 0.22 : 0.16 }[key.startsWith("attack") ? "attack" : key];
    A.blendTime = into === undefined ? 0.1 : into;
    A.key = key;
    A.age = 0;
    A.from = A.snapshot;
  }
  A.age += dt;
  if (A.from && A.blendTime > 0 && A.age < A.blendTime) {
    const w = ease(A.age / A.blendTime);
    joints.forEach((j, i) => j.quaternion.slerpQuaternions(A.from.q[i], j.quaternion.clone(), w));
    f.body.position.lerpVectors(A.from.body, f.body.position.clone(), w);
  }
  A.snapshot = {
    q: joints.map((j) => j.quaternion.clone()),
    body: f.body.position.clone(),
  };
  // Where the feet ended up this frame, so an attack can step from them next frame.
  f.rig.updateMatrixWorld(true);
  A.feet = [f.ctrl.footL, f.ctrl.footR].map((b) => b.getWorldPosition(new T.Vector3()));
}

// Close each hand around what it holds: the sword always, the torch while carried.
function officerGrip(f) {
  if (!f.grips) return;
  f.grips.forEach((g, i) => {
    const holding = i === 1 || !planted;
    g.fingers.rotation.set(0, 0, holding ? -g.s * 1.35 : -g.s * 0.35);
    g.thumb.rotation.set(holding ? -0.3 : 0, 0, holding ? -g.s * 0.7 : -g.s * 0.2);
  });
}
