/* Iven on his rigged model: walking (the officer's motion-capture clips, scaled to his size,
   heavier and stooped), the ready stance with the clapper in both hands, the authored moves
   (iven-moves.js), the coat springs, and the clapper and its chain. Seated and cutscene poses
   still come from the shared pose code; this runs last each frame (from pose()). */
const ivenAnim = {
  phase: 0,
  weights: { stand: 1, walk: 0 },
  ground: {},
  last: null,
  key: "",
  from: null,
  age: 9,
  blend: 0.25,
  snapshot: null,
  feet: null,
};
// IVEN_ANKLE: ankle height above the floor in the world; IVEN_SCALE: his legs against the officer's
// clips, in his own frame (the rig itself is scaled by IVEN_SIZE).
// The duel gait (0.17.0): cruise is the AI's walk-in speed; above jogFrom (m/s) a fast approach
// lengthens into a heavy jog instead of an over-quick walk.
const IVEN_DUEL_GAIT = { duel: true, cruise: 1.55, stride: 1, jogFrom: 2.1 };
const IVEN_FOOT_LOCK = { height: 0.12, speed: 2.2, reach: 0.42, release: 0.13, yaw: 0.9, clear: 0.05 };
const IVEN_ANKLE = 0.126 * IVEN_SIZE,
  IVEN_SCALE = 0.98 / 0.88;

function ivenModelReady(f) {
  f.weapon.visible = false;
  clapper.visible = true;
}
function ivenJoints(f) {
  return Object.values(f.ctrl);
}
// Walking and standing from the officer's clips: same control joints, longer legs.
// gait (cutscenes, film-walk.js): the step lengthens with speed and the cadence follows the step.
function ivenLoco(f, dt, gait) {
  const A = ivenAnim,
    p = f.rig.position;
  if (!A.last) A.last = p.clone();
  const dx = p.x - A.last.x,
    dz = p.z - A.last.z,
    step = Math.hypot(dx, dz);
  A.last.copy(p);
  const v = step > 1 ? 0 : step / Math.max(dt, 1e-4);
  // Backing away (cutscenes): the walk runs backwards.
  const yaw = f.rig.rotation.y,
    back = gait && step > 1e-5 && dx * Math.sin(yaw) + dz * Math.cos(yaw) < -0.3 * step;
  let want = gait ? Math.min(1, clamp(v / gait.cruise, 0, 1.15) * gait.stride) : v < 0.3 ? 0 : clamp((v - 0.3) / 0.6, 0, 1);
  // In the duel (0.17.0) only travel along his facing walks the legs: forward, or backward with the
  // cycle reversed. Sideways (circling) he stays in his stance and steps (ivenPlantFeet), and a
  // fast approach lengthens into a heavy jog.
  let fwd = 0,
    jog = 0;
  if (gait && gait.duel) {
    fwd = step > 1 ? 0 : (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / Math.max(dt, 1e-4);
    const lat = step > 1 ? 0 : (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(dt, 1e-4),
      along = clamp((Math.abs(fwd) - 0.7 * Math.abs(lat)) / 0.35, 0, 1);
    want = clamp((Math.abs(fwd) - 0.25) / 0.6, 0, 1) * along;
    jog = clamp((fwd - gait.jogFrom) / 0.6, 0, 1);
    A.vel = A.vel || new T.Vector3();
    A.vel.lerp(new T.Vector3(step > 1 ? 0 : dx / Math.max(dt, 1e-4), 0, step > 1 ? 0 : dz / Math.max(dt, 1e-4)), 1 - Math.exp(-dt * 8));
  } else A.vel = null;
  A.weights.walk = T.MathUtils.lerp(A.weights.walk, want, 1 - Math.exp(-dt * 6));
  A.weights.stand = 1 - A.weights.walk;
  A.jog = T.MathUtils.lerp(A.jog || 0, jog, 1 - Math.exp(-dt * 4));
  const stride = officerClips.clips.walk.stride * IVEN_SCALE * IVEN_SIZE;
  if (gait && gait.duel) {
    const jogStride = officerClips.clips.jog.stride * IVEN_SCALE * IVEN_SIZE;
    if (step < 1) A.phase += (fwd * dt) / T.MathUtils.lerp(stride, jogStride, A.jog);
  } else if (step < 1) A.phase += (back ? -step : step) / (stride * (gait ? Math.max(0.3, A.weights.walk) : 1));
  const joints = officerClips.controls.map((n) => f.ctrl[n]),
    acc = joints.map(() => new T.Quaternion(0, 0, 0, 0)),
    offset = new T.Vector3(),
    qs = [],
    off = new T.Vector3();
  let ground = 0;
  const jogW = gait && gait.duel ? A.weights.walk * A.jog : 0;
  for (const k of ["stand", "walk", "jog"]) {
    const w = k === "jog" ? jogW : k === "walk" ? A.weights.walk - jogW : A.weights[k];
    if (w < 1e-3) continue;
    sampleOfficerClip(officerClips.clips[k], k === "stand" ? 0 : A.phase, qs, off);
    qs.forEach((q, i) => {
      const a = acc[i],
        s = a.x * q.x + a.y * q.y + a.z * q.z + a.w * q.w < 0 ? -w : w;
      a.set(a.x + q.x * s, a.y + q.y * s, a.z + q.z * s, a.w + q.w * s);
    });
    offset.addScaledVector(off, w * IVEN_SCALE);
    ground += w * officerClipGround(f, k, A.ground, IVEN_ANKLE, IVEN_SCALE);
  }
  joints.forEach((j, i) => j.quaternion.copy(acc[i].normalize()));
  f.body.position.copy(offset);
  f.body.position.y += (ground + floorHeight(p.z, p.x) - p.y) / IVEN_SIZE;
  // An old man's carriage: stooped at the chest, chin up to see past the yoke, slow breath.
  f.ctrl.chest.rotation.x += 0.16 + 0.012 * Math.sin(clock * 1.1);
  f.ctrl.upperChest.rotation.x += 0.08;
  f.ctrl.neck.rotation.x -= 0.06;
  f.ctrl.head.rotation.x -= 0.05;
  if (gait) {
    // Walking in a cutscene he is heavier: knees softer, the yoke's weight rolling over each step.
    const w = A.weights.walk,
      roll = Math.sin(A.phase * TAU);
    f.body.position.y -= 0.02 * w;
    f.ctrl.spine.rotateZ(0.035 * roll * w);
    f.ctrl.upperChest.rotateZ(-0.02 * roll * w);
    f.ctrl.chest.rotateX(0.05 * w);
  }
  // 0.41.0: alive between attacks (Gehrman ref: chest always on you, a slow side-to-side sway of the upper
  // body ~0.08 BH, the coat swinging more than the head). Standing only; the feet stay planted.
  if (gait && gait.duel) {
    const s = A.weights.stand,
      w = clock * 1.25;
    f.body.position.x += 0.045 * s * Math.sin(w);
    f.ctrl.spine.rotateZ(-0.035 * s * Math.sin(w));
    f.ctrl.upperChest.rotateZ(0.02 * s * Math.sin(w - 0.6));
    f.ctrl.head.rotateZ(0.02 * s * Math.sin(w - 0.9));
    f.ctrl.chest.rotateX(0.02 * s * Math.sin(clock * 0.9 + 1.1));
  }
  ivenPlantFeet(f, dt);
  // Walking in a cutscene his feet are held on the stone through each stance (the officer's foot lock).
  if (gait && A.weights.stand < 0.6) {
    A.walkFeet = A.walkFeet || {};
    A.walkFeet.weights = A.weights; // officerFootLock reads the stand weight (0.14.1 start steps)
    // His feet are bigger and his stride longer than the officer's (0.17.0).
    A.walkFeet.footLock = IVEN_FOOT_LOCK;
    if (A.standLock) {
      A.walkFeet.lock = A.standLock.map((k) => (k.step ? null : { at: k.w.clone(), w: 1, yaw: k.yaw, out: false }));
      A.standLock = null;
    }
    officerFootLock(f, A.walkFeet, dt);
  } else if (A.walkFeet) A.walkFeet = null;
}
// Standing, Iven turns by stepping: each foot stays where it is until the stance has turned or
// drifted away from it, then steps (one foot at a time, lifted) to where the stance wants it.
function ivenPlantFeet(f, dt) {
  const A = ivenAnim,
    vel = A.vel && A.vel.lengthSq() > 0.04 ? A.vel : null;
  if (A.weights.stand < 0.6) {
    if (A.lock) A.standLock = A.lock;
    A.lock = null;
    return;
  }
  f.rig.updateMatrixWorld(true);
  const yaw = f.rig.rotation.y,
    want = f.legs.map((l) => l.ankle.getWorldPosition(new T.Vector3()));
  // Circling or giving ground (duel): each step lands ahead of the stance along the way he is going,
  // so the leading foot opens the stance and the other closes it (step-together, never crossing).
  const here = want.map((w) => w.clone());
  if (vel) want.forEach((w) => w.addScaledVector(vel, 0.3));
  // Stopping from a cutscene walk: start from where the walk held the feet.
  if (!A.lock) {
    const held = A.walkFeet && A.walkFeet.lock;
    A.lock = here.map((w, i) => ({ w: held && held[i] && held[i].w > 0.5 ? held[i].at.clone() : w.clone(), yaw, step: null }));
  }
  A.standLock = null;
  // Start a step for the foot that is furthest off, if neither is stepping.
  if (!A.lock.some((k) => k.step)) {
    let worst = -1,
      err = 0;
    A.lock.forEach((k, i) => {
      let e = Math.hypot(k.w.x - want[i].x, k.w.z - want[i].z) / (0.2 * IVEN_SIZE) + Math.abs(Math.atan2(Math.sin(yaw - k.yaw), Math.cos(yaw - k.yaw))) / 0.45;
      // Moving, the foot on the side he is going leads.
      if (vel) {
        const c = f.rig.position,
          lead = (k.w.x - c.x) * vel.x + (k.w.z - c.z) * vel.z > 0;
        if (lead) e *= 1.3;
      }
      if (e > 1 && e > err) (err = e), (worst = i);
    });
    if (worst >= 0) A.lock[worst].step = { from: A.lock[worst].w.clone(), fromYaw: A.lock[worst].yaw, t: 0 };
  }
  f.legs.forEach((l, i) => {
    const k = A.lock[i];
    let target = k.w.clone(),
      footYaw = k.yaw;
    if (k.step) {
      k.step.t += dt / (vel ? 0.4 : 0.34);
      const u = ease(Math.min(1, k.step.t));
      target = k.step.from.clone().lerp(want[i], u);
      target.y += 0.09 * IVEN_SIZE * Math.sin(Math.PI * Math.min(1, k.step.t));
      footYaw = k.step.fromYaw + Math.atan2(Math.sin(yaw - k.step.fromYaw), Math.cos(yaw - k.step.fromYaw)) * u;
      if (k.step.t >= 1) {
        k.w.copy(want[i]);
        k.yaw = yaw;
        k.step = null;
      }
    }
    target.y = Math.max(target.y, floorHeight(target.z, target.x) + IVEN_ANKLE);
    limb(l.thigh, l.shin, l.ankle.position, target, new T.Vector3(l.s * 0.15, 0.05, 1));
    f.rig.updateMatrixWorld(true);
    const flat = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), footYaw + l.s * 0.22);
    l.ankle.quaternion.copy(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(flat));
  });
}
// Chest frame: the rig frame turned by the chest's yaw (authored grip and aim live here).
function ivenChestToWorld(f, v, yaw, dropY, isDir) {
  const r = new T.Vector3(...v).applyAxisAngle(new T.Vector3(0, 1, 0), yaw);
  if (isDir) return r.applyQuaternion(f.rig.getWorldQuaternion(new T.Quaternion())).normalize();
  r.y -= dropY;
  return f.rig.localToWorld(r);
}
// Both hands on the clapper: the left near the eye, the right a forearm further down.
function ivenHoldClapper(f, grip, aim) {
  ivenAnim.hold = true;
  const side = new T.Vector3(0, 1, 0).cross(aim).normalize();
  placeClapper(grip, aim, side.lengthSq() > 0.1 ? side : null);
  f.rig.updateMatrixWorld(true);
  handTo(f, 1, clapperState.grip.clone(), new T.Vector3(0.8, -0.4, -0.5));
  handTo(f, 0, clapperState.grip.clone().addScaledVector(aim, 0.3 * IVEN_SIZE), new T.Vector3(-0.8, -0.4, -0.5));
  f.rig.updateMatrixWorld(true);
}
function ivenReadyPose(f) {
  const yaw = 0,
    grip = ivenChestToWorld(f, IVEN_READY.grip, yaw, 0),
    aim = ivenChestToWorld(f, IVEN_READY.aim, yaw, 0, true);
  ivenHoldClapper(f, grip, aim);
}
// Move key time, stretched when the slam is stuck in the grate (hold at the impact, then recover).
// 0.41.0: a move may be keyed at other lengths than it plays (M.spans: the authored active/recover),
// and a move with a tell (M.tell) reaches its tell pose early and holds it alive (iven-agility.js).
function ivenMoveTime(m, M) {
  const S = M.spans || {},
    end = M.grip[M.grip.length - 1][0],
    base = S.wind || m.baseWind || m.wind; // the authored wind-up
  // The wind-up plays faster or slower than authored; a held slam pauses near the top.
  let t = m.t;
  if (t < m.wind) {
    if (M.tell !== undefined && !m.noTell) return ivenTellTime(m, M, t).t;
    // Real wind (unheld) = played base x scale; keys run over the authored wind (base).
    const real = (m.baseWind || m.wind) * (m.windScale || 1),
      h = m.hold || 0,
      at = m.holdAt || 0.85,
      top = at * real;
    t = t < top ? (t / real) * base : t < top + h ? at * base + 0.03 * Math.sin((t - top) * 9) : ((t - h) / real) * base;
  } else {
    const u = t - m.wind;
    // Played active/recover lengths mapped onto the authored ones (not through the falling sky's hang).
    if (S.active && !m.airHold) t = base + (u < m.active ? (u * S.active) / m.active : S.active + (u - m.active));
    else t = u + base;
  }
  // The falling sky's hang (0.24.0): the authored pose waits at airHold.at for airHold.len seconds.
  const H = m.airHold;
  if (H && t > H.at) t = t < H.at + H.len ? H.at : t - H.len;
  if (m.stuck) {
    const total = base + m.active - (H ? H.len : 0) + m.recover,
      hold = M.impact + 0.25,
      rest = end - hold;
    return t < hold ? t : t > total - rest ? hold + (t - (total - rest)) : hold;
  }
  // The recovery played shorter (or longer) than keyed.
  if (S.recover && m.t >= m.wind) {
    const r0 = base + (S.active || m.active);
    if (t > r0) t = r0 + ((t - r0) * S.recover) / Math.max(m.recover, 1e-3);
  }
  return Math.min(t, end);
}
function ivenMovePose(f, m, dt) {
  const M = IVEN_MOVES[m.type],
    t = ivenMoveTime(m, M),
    p = f.rig.position;
  if (!m.frame) {
    f.rig.updateMatrixWorld(true);
    m.frame = {
      origin: p.clone(),
      yaw: f.rig.rotation.y,
      feetStart: ivenAnim.feet ? ivenAnim.feet.map((w) => w.clone()) : [f.ctrl.footL, f.ctrl.footR].map((b) => b.getWorldPosition(new T.Vector3())),
    };
  }
  const a = m.frame;
  // 0.41.0: when he turns during a move, the frame turns about where he stands now, not about where the
  // move began, so a lunge or a hop that has carried him away doesn't swing his planted feet across the floor.
  const dy = f.rig.rotation.y - a.yaw;
  if (Math.abs(dy) > 1e-6 && !M.follow) {
    const c = Math.cos(dy),
      s = Math.sin(dy),
      ox = a.origin.x - p.x,
      oz = a.origin.z - p.z;
    a.origin.x = p.x + ox * c + oz * s;
    a.origin.z = p.z - ox * s + oz * c;
  }
  a.yaw = f.rig.rotation.y;
  // A move that carries him far on its own (the falling sky) keeps its frame, and his feet, with him.
  if (M.follow) a.origin.set(p.x, a.origin.y, p.z);
  // Height above the floor (the falling sky's flight, bellkeeper.js), and the feet drawn up under him.
  const air = m.type === "skyfall" ? ivenAir : M.air ? moveAt(M.air, t)[0] * IVEN_SIZE : 0,
    tuck = M.tuck ? moveAt(M.tuck, t)[0] : 0;
  const D = { feet: M.feet, duration: M.feet[M.feet.length - 1][0] };
  // Feet are authored in his own frame; the feet he starts from are in the world (scaled down here).
  const aLocal = { ...a, feetStart: a.feetStart.map((w) => w.clone().sub(a.origin).divideScalar(IVEN_SIZE).add(a.origin)) };
  for (const j of ivenJoints(f)) j.quaternion.identity();
  // 0.41.0 body wave (measured on ER rig tracks): on wide swings the hips start unwinding 1-2 frames
  // before the chest (M.wave > 0: the chest and arms trail); on overheads the chest leads (M.wave < 0).
  const wave = M.wave || 0,
    tc = Math.max(0, t - Math.max(0, wave)),
    th = Math.max(0, t + Math.min(0, wave));
  // A held tell is alive: it keeps sinking and coiling a little deeper until it lets go.
  const alive = M.tell !== undefined && !m.noTell && m.t < m.wind ? ivenTellTime(m, M, m.t).alive : 0,
    deep = 1 + AGILITY.alive * alive;
  let [hy, hp] = moveAt(M.hips, th),
    [cy, cp, cr] = moveAt(M.chest, tc),
    drop = moveAt(M.drop, t)[0];
  if (alive > 0) {
    hy *= deep;
    hp *= deep;
    cy *= deep;
    cp = cp * deep + 0.012 * alive * Math.sin(m.t * 2.6);
    drop = drop * deep + 0.04 * alive;
  }
  // Stuck in the grate: he heaves at it.
  const stuck = m.stuck && t >= M.impact + 0.25 - 1e-6 && t <= M.impact + 0.25,
    heave = stuck ? Math.max(0, Math.sin(m.t * 5.2)) : 0;
  f.ctrl.hips.rotation.set(hp - 0.25 * heave, hy, 0, "YXZ");
  const share = [0.3, 0.35, 0.35];
  ["spine", "chest", "upperChest"].forEach((n, i) =>
    f.ctrl[n].rotation.set((cp - hp - 0.3 * heave) * share[i], (cy - hy) * share[i], cr * share[i], "YXZ"),
  );
  f.ctrl.neck.rotation.set(-cp * 0.35, -cy * 0.4, 0, "YXZ");
  f.ctrl.head.rotation.set(-cp * 0.3, -cy * 0.4, 0, "YXZ");
  // Weight over the front or back foot (0.17.0): the pelvis rides forward into a blow, back into a coil.
  const shift = M.shift ? moveAt(M.shift, t)[0] : 0;
  f.body.position.set(0, -drop + air / IVEN_SIZE + 0.06 * heave + (floorHeight(p.z, p.x) - p.y) / IVEN_SIZE, shift);
  // The punish's keel (0.37.0): a tremble that builds as he gathers and shakes out after the release.
  if (M.keel) {
    const [k0, k1] = M.keel,
      amp = t < k1 ? Math.pow(segment(t, k0 + 0.15, k1), 1.5) : Math.exp(-(t - k1) * 9);
    if (amp > 1e-3) {
      const w = m.t;
      f.ctrl.spine.rotateX(0.03 * amp * Math.sin(w * 47));
      f.ctrl.chest.rotateZ(0.035 * amp * Math.sin(w * 39 + 1.3));
      f.ctrl.upperChest.rotateX(0.025 * amp * Math.sin(w * 53 + 0.7));
      f.ctrl.head.rotateY(0.05 * amp * Math.sin(w * 31 + 2.1));
      f.body.position.y += 0.012 * amp * Math.sin(w * 61);
      f.body.position.x += 0.01 * amp * Math.sin(w * 43 + 0.4);
    }
  }
  f.rig.updateMatrixWorld(true);
  ["R", "L"].forEach((side, i) => {
    const l = f.legs[i],
      foot = moveFoot(aLocal, D, side, Math.min(t, D.duration)),
      w = moveToWorld(a, foot.x * IVEN_SIZE, foot.z * IVEN_SIZE);
    w.y = floorHeight(w.z, w.x) + IVEN_ANKLE + (foot.lift + tuck) * IVEN_SIZE + air;
    limb(l.thigh, l.shin, l.ankle.position, w, new T.Vector3(l.s * 0.15, 0.05, 1));
    f.rig.updateMatrixWorld(true);
    const flat = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a.yaw + l.s * 0.22);
    l.ankle.quaternion.copy(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(flat));
  });
  f.rig.updateMatrixWorld(true);
  const grip = ivenChestToWorld(f, moveAt(M.grip, tc), cy, drop - air / IVEN_SIZE),
    aim = ivenChestToWorld(f, moveAt(M.aim, tc), cy, 0, true);
  if (M.orbit && t >= M.orbit[0] && t < M.orbit[2]) {
    // The chain spin (0.43.0): the clapper flies round him on the chain.
    ivenOrbit(f, m, M, t, grip, aim);
  } else if (M.release !== undefined && t >= M.release && t < M.catch) {
    // The clapper is out on the chain: hands empty, reaching and then hauling.
    handTo(f, 1, grip, new T.Vector3(0.8, -0.4, -0.5));
    handTo(f, 0, grip.clone().add(new T.Vector3(0, -0.05, 0)).addScaledVector(aim, 0.12 * IVEN_SIZE), new T.Vector3(-0.8, -0.4, -0.5));
    ivenCastFlight(f, m, M, t);
    ivenAnim.hold = false;
  } else if (M.release !== undefined && t >= M.catch && t < M.catch + 0.25 && m.flightEnd) {
    // Taking it back up off the floor.
    const u = ease((t - M.catch) / 0.25);
    const g = m.flightEnd.grip.clone().lerp(grip, u),
      d = m.flightEnd.aim.clone().lerp(aim, u).normalize();
    ivenHoldClapper(f, g, d);
  } else if (M.free !== undefined && t >= M.free) {
    // The punish's release: the clapper stays standing in the floor, his arms are flung wide.
    if (!m.pin) {
      m.pin = { grip: clapperState.grip.clone(), aim: new T.Vector3(0, -1, 0).applyQuaternion(clapper.quaternion) };
      m.handsFrom = [0, 1].map((i) => f.arms[i].hand.getWorldPosition(new T.Vector3()));
    }
    placeClapper(m.pin.grip.clone(), m.pin.aim.clone(), new T.Vector3(0, 1, 0).cross(m.pin.aim).normalize());
    const u = ease(segment(t, M.free, M.free + 0.12));
    [0, 1].forEach((i) => {
      const s = i === 0 ? -1 : 1, // arms[0] his right (x is his left)
        wide = f.rig.localToWorld(new T.Vector3(s * PUNISH_ARMS[0], PUNISH_ARMS[1] - drop, PUNISH_ARMS[2]));
      handTo(f, i, m.handsFrom[i].clone().lerp(wide, u), new T.Vector3(s * 0.2, -1, -0.3));
    });
    ivenAnim.hold = false;
  } else if ((m.type === "slam" || m.type === "skyfall") && t >= M.impact) {
    // From the impact on, the clapper lies where it struck until he lifts it; stuck, it stays.
    if (!m.pin) m.pin = { grip: grip.clone(), aim: aim.clone() };
    const [l0, l1] = M.pinLift || [0.45, 0.9],
      lift = m.stuck ? 0 : segment(t, M.impact + l0, M.impact + l1);
    const g = m.pin.grip.clone().lerp(grip, lift),
      d = m.pin.aim.clone().lerp(aim, lift).normalize();
    if (m.stuck && m.t > m.wind + m.active + m.recover - 1.2) {
      const u = segment(m.t, m.wind + m.active + m.recover - 1.2, m.wind + m.active + m.recover - 0.5);
      g.lerp(grip, u);
      d.lerp(aim, u).normalize();
    }
    ivenHoldClapper(f, g, d);
  } else if (m.pickup && t < m.pickup.len) {
    // Out of the punish: he takes the clapper back up out of the floor (0.37.0).
    const u = ease(t / m.pickup.len);
    ivenHoldClapper(f, m.pickup.grip.clone().lerp(grip, u), m.pickup.aim.clone().lerp(aim, u).normalize());
  } else ivenHoldClapper(f, grip, aim);
}
// The chain spin (0.43.1): picked up at orbit[0] the clapper drags out along the floor behind him and lifts
// to ORBIT.y over his first (free) turn (ORBIT.out s), flies at ORBIT.r for the two hitting turns, and from orbit[1]
// he yanks the chain: it flies back up into his hands by orbit[2].
// 0.43.2 (Reid): on the hitting turns after the first the chain is fully taut at the officer's shoulder height
// (ORBIT.y): r is solved each frame so the eye sits a chain's length from the yoke hoop. ORBIT.live = the radius
// now (bellkeeper.js hit test).
const ORBIT = { r: 3.3, y: 1.4, out: 1.0, start: 0.9, lag: 0, live: 3.3 };
const SPIN = { pick: 0.3, first: 1.0, turn: 0.7 };
function ivenOrbit(f, m, M, t, grip, aim) {
  const [o0, o1, o2] = M.orbit,
    yaw = m.spinYaw !== undefined ? m.spinYaw : f.rig.rotation.y + Math.PI,
    out = segment(t, o0, o0 + ORBIT.out),
    home = ease(segment(t, o1, o2)),
    hoop = f.hoop.getWorldPosition(new T.Vector3()),
    eyeBack = (CLAPPER.eye - CLAPPER.flight) * CLAPPER.k, // eye to the flight's centre
    dy = hoop.y - (floorHeight(keeper.z, keeper.x) + ORBIT.y + 0.1),
    taut = Math.sqrt(Math.max(1, (CLAPPER.chain * 0.97) ** 2 - dy * dy)) + eyeBack - 0.15,
    r = T.MathUtils.lerp(ORBIT.start, taut, ease(out)) * (1 - home),
    dir = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)),
    pos = keeper.clone().addScaledVector(dir, r);
  ORBIT.live = r;
  // Dragged on the floor, lifting as it comes round; a high arc as it is yanked home.
  pos.y = floorHeight(pos.z, pos.x) + T.MathUtils.lerp(0.14, ORBIT.y, Math.pow(out, 1.4)) + 0.04 * Math.sin(t * 9) * out * (1 - home) +
    home * 1.0 + 0.9 * Math.sin(Math.PI * home);
  const flightAim = dir.clone().add(new T.Vector3(0, -0.12, 0)).normalize();
  let g = pos.clone().addScaledVector(flightAim, -CLAPPER.flight * CLAPPER.k),
    a = flightAim;
  // Out of his hands at the start, back into them at the end.
  const hold = Math.max(1 - segment(t, o0, o0 + 0.18), segment(t, o2 - 0.1, o2));
  if (hold > 0) {
    g = g.lerp(grip, ease(hold));
    a = a.clone().lerp(aim, ease(hold)).normalize();
  }
  placeClapper(g, a, new T.Vector3(0, 1, 0).cross(a).lengthSq() > 0.1 ? new T.Vector3(0, 1, 0).cross(a).normalize() : null);
  // Both hands on the chain in front of his chest, leaning back against it.
  handTo(f, 1, grip, new T.Vector3(0.8, -0.4, -0.5));
  handTo(f, 0, grip.clone().add(new T.Vector3(0, -0.05, 0)).addScaledVector(aim, 0.12 * IVEN_SIZE), new T.Vector3(-0.8, -0.4, -0.5));
  ivenAnim.hold = false;
}
// Where his hands go when he throws his arms wide (rig space: out, up, forward).
const PUNISH_ARMS = [1.15, 1.95, -0.25]; // was [1.0, 1.9, -0.22]: flung wider (0.41.0)
// Out on the chain: a throw toward where the officer stood, a landing, then dragged home.
function ivenCastFlight(f, m, M, t) {
  if (!m.flight) {
    const hoop = f.hoop.getWorldPosition(new T.Vector3()),
      start = clapperState.grip.clone(),
      to = m.target.clone().sub(hoop);
    to.y = 0;
    const reach = Math.sqrt(Math.max(0.5, clapperReach() ** 2 - hoop.y ** 2)) - 0.2;
    to.setLength(Math.min(reach, Math.max(1.6 * IVEN_SIZE, to.length())));
    const land = hoop.clone().add(to);
    land.y = floorHeight(land.z, land.x) + 0.14 * IVEN_SIZE;
    const home = f.rig.localToWorld(new T.Vector3(0.1, 0, 1.25));
    home.y = floorHeight(home.z, home.x) + 0.14 * IVEN_SIZE;
    m.flight = { start, land, home, dir: to.clone().normalize() };
  }
  const F = m.flight;
  let pos, aim;
  if (t < M.land) {
    const u = (t - M.release) / (M.land - M.release);
    pos = F.start.clone().lerp(F.land, u);
    pos.y = T.MathUtils.lerp(F.start.y, F.land.y, u) + Math.sin(Math.PI * u) * 1.1;
    // It tumbles end over end in the air.
    const spin = u * Math.PI * 2.5;
    aim = F.dir.clone().multiplyScalar(Math.cos(spin)).add(new T.Vector3(0, -Math.sin(spin), 0)).normalize();
  } else {
    const u = segment(t, M.land + 0.1, M.haulEnd);
    pos = F.land.clone().lerp(F.home, u);
    // Dragged by the eye: the flight trails away from him, lying on the floor.
    aim = F.dir.clone().add(new T.Vector3(0, -0.15, 0)).normalize();
  }
  // The grip point is behind the eye; place the clapper so its flight sits at `pos`.
  const grip = pos.clone().addScaledVector(aim, -CLAPPER.flight * CLAPPER.k);
  placeClapper(grip, aim, new T.Vector3(0, 1, 0).cross(aim).lengthSq() > 0.1 ? new T.Vector3(0, 1, 0).cross(aim).normalize() : null);
  m.flightEnd = { grip: clapperState.grip.clone(), aim: aim.clone() };
}
// Away from the fight the clapper lies on the floor at his left, chain still on the yoke.
function ivenRestClapper(f) {
  f.rig.updateMatrixWorld(true);
  const grip = f.rig.localToWorld(new T.Vector3(0.55, 0.06, 0.15)),
    aim = new T.Vector3(0.25, 0, 1).applyQuaternion(f.rig.getWorldQuaternion(new T.Quaternion())).normalize();
  placeClapper(grip, aim, new T.Vector3(0, 1, 0).cross(aim).normalize());
}
// Walking in a cutscene he drags the clapper on its chain: it lies where it was and is pulled along
// the stone behind his left side once the slack is taken up, turning to trail him.
function ivenDragClapper(f, dt) {
  f.rig.updateMatrixWorld(true);
  const rest = f.rig.localToWorld(new T.Vector3(0.55, 0.06, 0.15)),
    restAim = new T.Vector3(0.25, 0, 1).applyQuaternion(f.rig.getWorldQuaternion(new T.Quaternion())).normalize();
  let D = ivenAnim.drag;
  if (!D) D = ivenAnim.drag = { grip: rest.clone(), aim: restAim.clone() };
  const hoop = f.hoop.getWorldPosition(new T.Vector3()),
    slack = 0.75 * IVEN_SIZE,
    pull = new T.Vector3(hoop.x - D.grip.x, 0, hoop.z - D.grip.z),
    far = pull.length();
  if (far > slack) {
    const by = far - slack;
    pull.normalize();
    D.grip.addScaledVector(pull, by);
    // Dragged, the heavy end swings round to trail behind the grip.
    D.aim.lerp(pull.clone().negate(), clamp(by * 2.5, 0, 1)).normalize();
  } else {
    // Standing over it, it settles at his side again.
    D.grip.lerp(rest, 1 - Math.exp(-dt * 0.6));
    D.aim.lerp(restAim, 1 - Math.exp(-dt * 0.6)).normalize();
  }
  D.grip.y = floorHeight(D.grip.z, D.grip.x) + 0.06;
  D.aim.y = 0;
  D.aim.normalize();
  placeClapper(D.grip.clone(), D.aim.clone(), new T.Vector3(0, 1, 0).cross(D.aim).normalize());
}
// Inertialized, like the officer (inertialize.js): motion carries through every switch.
function ivenSettle(f, dt, key) {
  const A = ivenAnim;
  if (!A.inert) A.inert = new Inertializer(ivenJoints(f).filter((j) => !/coat/.test(j.name)), f.body);
  if (key !== A.key) {
    A.age = 0;
    // Into and out of walking in a cutscene blends; other cutscene cuts are clean.
    const fromWalk = A.key === "film-walk";
    if ((key === "film" || key === "seated") && !fromWalk) A.inert.off = null;
    else A.inert.begin(key === "ready" ? 0.16 : key === "film-walk" || fromWalk ? 0.2 : 0.12);
    A.key = key;
  }
  A.age += dt;
  A.blend = 0.35;
  A.inert.apply(dt);
  A.inert.record(dt);
}
function ivenPose(dt) {
  const f = iven;
  if (!f.ivenModel) return;
  const combat = (mode !== "film" || film.kind === "fall") && (phase === "duel" || phase === "choice");
  let key;
  ivenAnim.hold = false;
  if (combat && ivenKnockoutPending() && ivenKnockoutPose(f, dt)) {
    key = "ko"; // knocked out: staggering and going over backward (iven-knockout.js)
  } else if (combat && move && IVEN_MOVES[move.type]) {
    ivenMovePose(f, move, dt);
    key = "move-" + move.type;
  } else if (combat && phase === "duel") {
    ivenLoco(f, dt, IVEN_DUEL_GAIT);
    f.rig.updateMatrixWorld(true);
    ivenReadyPose(f);
    key = "ready";
  } else {
    const walking = mode === "film" && ivenAnim.filmWalk;
    if (!combat && !walking) ivenAnim.last = null;
    key = mode === "film" ? (walking ? "film-walk" : "film") : "seated";
    if (walking) ivenDragClapper(f, dt);
    else {
      ivenAnim.drag = null;
      ivenRestClapper(f);
    }
  }
  ivenSettle(f, dt, key);
  const reacting = combat && !!ivenAnim.react;
  if (combat) ivenReactPose(f, dt);
  else ivenAnim.react = null;
  // The blend (or a hit reaction) moves the hands; put them back on the clapper where it is.
  if (ivenAnim.hold && (ivenAnim.age < ivenAnim.blend || reacting)) {
    f.rig.updateMatrixWorld(true);
    const aim = new T.Vector3(0, -1, 0).applyQuaternion(clapper.quaternion);
    handTo(f, 1, clapperState.grip.clone(), new T.Vector3(0.8, -0.4, -0.5));
    handTo(f, 0, clapperState.grip.clone().addScaledVector(aim, 0.3 * IVEN_SIZE), new T.Vector3(-0.8, -0.4, -0.5));
  }
  // His head rides a long neck: it trails the body a little and settles.
  if (mode !== "film") {
    f.rig.updateMatrixWorld(true);
    ivenAnim.lagNeck = ivenAnim.lagNeck || {};
    ivenAnim.lagHead = ivenAnim.lagHead || {};
    lagJoint(ivenAnim.lagNeck, f.ctrl.neck, dt, 13, 0.6, 0.3);
    f.rig.updateMatrixWorld(true);
    lagJoint(ivenAnim.lagHead, f.ctrl.head, dt, 11, 0.55, 0.35);
  } else ivenAnim.lagNeck = ivenAnim.lagHead = null;
  collapseUpdate(f, dt); // knocked out (collapse.js): the ragdoll and the dropped clapper
  ivenCoat(f, dt);
  f.rig.updateMatrixWorld(true);
  updateClapperChain(f.hoop.getWorldPosition(new T.Vector3()), clapperState.eye.clone(), dt);
  ivenAnim.feet = [f.ctrl.footL, f.ctrl.footR].map((b) => b.getWorldPosition(new T.Vector3()));
}
// Hit reactions, layered on whatever he is doing. kind "guard": a brace (knees give a little, he
// leans into the blow, chin tucks). kind "stagger" (struck in his recovery): the near shoulder
// buckles and the yoke tips toward it, the chest turns away and leans back, his weight drops, and the
// near boot steps back to catch him, then returns. across: which way the blade travelled (+1 toward
// the officer's left, i.e. it met Iven's left side first; 0 straight down).
const IVEN_REACT = { guard: 0.42, stagger: 1.0, parried: 1.0, broken: 4.3, impaled: 4.0, shoved: 2.0 }; // parry.js kinds
const IVEN_REEL = new Set(["parried", "broken", "impaled", "shoved"]);
function ivenReact(kind, across) {
  ivenAnim.react = { kind, side: across, t: 0, pushed: 0 };
}
function ivenReactPose(f, dt) {
  const R = ivenAnim.react;
  if (!R) return;
  R.t += dt;
  const u = R.t;
  if (u > IVEN_REACT[R.kind]) {
    ivenAnim.react = null;
    return;
  }
  if (IVEN_REEL.has(R.kind)) return ivenReelPose(f, R, u);
  const s = R.side; // +1: his left side was hit
  if (R.kind === "guard") {
    const env = u < 0.06 ? u / 0.06 : Math.exp(-(u - 0.06) * 8);
    f.body.position.y -= 0.035 * env;
    f.ctrl.chest.rotateX(0.1 * env); // into the blow
    f.ctrl.upperChest.rotateZ(-s * 0.05 * env);
    f.ctrl.head.rotateX(0.12 * env);
    f.ctrl.spine.rotateY(s * 0.06 * env);
    return;
  }
  const env = u < 0.09 ? ease(u / 0.09) : Math.exp(-(u - 0.09) * 3.4);
  const side = s || 1;
  f.body.position.y -= 0.075 * env;
  f.ctrl.spine.rotateY(side * 0.26 * env); // the struck shoulder goes back
  f.ctrl.chest.rotateX(-0.16 * env); // knocked back
  f.ctrl.upperChest.rotateZ(-side * 0.2 * env); // the yoke tips toward the struck side
  const clav = side > 0 ? f.ctrl.clavicleL : f.ctrl.clavicleR;
  if (clav) clav.rotateZ(-side * 0.28 * env); // the near shoulder buckles
  f.ctrl.head.rotateX(0.15 * env);
  // Shoved back a little (real travel, away from the officer).
  const push = 0.12 * IVEN_SIZE * clamp(u / 0.22, 0, 1);
  const away = new T.Vector3(keeper.x - player.x, 0, keeper.z - player.z);
  if (away.lengthSq() > 1e-6 && push > R.pushed) {
    away.normalize().multiplyScalar(push - R.pushed);
    keeper.add(away);
    R.pushed = push;
  }
  // The near boot steps back and catches him, then comes back under him.
  const step = segment(u, 0.08, 0.32) * (1 - segment(u, 0.62, 0.92));
  const lifting = (u > 0.08 && u < 0.32) || (u > 0.62 && u < 0.92);
  const leg = side > 0 ? f.legs[1] : f.legs[0];
  if (step > 0.001 && leg) {
    f.rig.updateMatrixWorld(true);
    const at = leg.ankle.getWorldPosition(new T.Vector3()),
      back = new T.Vector3(0, 0, -1).applyQuaternion(f.rig.getWorldQuaternion(new T.Quaternion()));
    at.addScaledVector(back, 0.22 * IVEN_SIZE * step);
    at.x += 0; // keep the line
    if (lifting) at.y += 0.07 * IVEN_SIZE * Math.sin(Math.PI * (u < 0.5 ? segment(u, 0.08, 0.32) : segment(u, 0.62, 0.92)));
    const footQ = leg.ankle.getWorldQuaternion(new T.Quaternion());
    limb(leg.thigh, leg.shin, leg.ankle.position, at, new T.Vector3(leg.s * 0.15, 0.05, 1));
    f.rig.updateMatrixWorld(true);
    leg.ankle.quaternion.copy(leg.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(footQ));
  }
}
// Root motion for a move between two times (keeper travel along his facing).
function ivenMoveTravel(m, t0, t1) {
  const M = IVEN_MOVES[m.type];
  if (!M) return 0;
  const a = ivenMoveTime({ ...m, t: t0 }, M),
    b = ivenMoveTime({ ...m, t: t1 }, M);
  return (moveAt(M.root, b)[0] - moveAt(M.root, a)[0]) * IVEN_SIZE;
}
// Sideways root motion (+ = his left), for the side-skips (0.41.0).
function ivenMoveSide(m, t0, t1) {
  const M = IVEN_MOVES[m.type];
  if (!M || !M.rootX) return 0;
  const a = ivenMoveTime({ ...m, t: t0 }, M),
    b = ivenMoveTime({ ...m, t: t1 }, M);
  return (moveAt(M.rootX, b)[0] - moveAt(M.rootX, a)[0]) * IVEN_SIZE;
}

// Parry reactions (parry.js, 0.49.3), timed from Astra's sheets (project files parry/astra-output):
// parried: the clapper rebounds up and out, the chest arches, a step back, settled by 1 s (2A/2B, shortened);
// broken (third parry): arch 0.15-0.45 s, fold from 0.67 s, down on his right knee by 0.85 s with the head over
// the lead thigh and the clapper's head grounded, held, then up again from 3.2 s (2B/2C);
// impaled (riposte): still kneeling, jerked up and back on the stab (1.05 s), hunched on the blade, then
// pitched back off it at the pull (3.0 s); shoved: down low, then back on his feet by 2 s (3).
function ivenReelPose(f, R, u) {
  const seg = (a, b) => ease(clamp((u - a) / (b - a), 0, 1));
  let kneel = 0, arch = 0, fold = 0, push = 0, swing = 0;
  if (R.kind === "parried") {
    arch = seg(0, 0.14) * (1 - seg(0.3, 0.6));
    fold = seg(0.3, 0.55) * (1 - seg(0.6, 1.0)) * 0.6;
    kneel = 0.18 * seg(0.25, 0.5) * (1 - seg(0.55, 1.0));
    push = 0.32 * seg(0, 0.45);
    swing = arch;
  } else if (R.kind === "broken") {
    arch = seg(0, 0.15) * (1 - seg(0.45, 0.7));
    swing = arch;
    fold = seg(0.5, 0.9) * (1 - seg(3.2, 4.0));
    kneel = seg(0.6, 0.88) * (1 - seg(3.25, 4.1));
    push = 0.25 * seg(0, 0.5);
  } else if (R.kind === "impaled") {
    const jerk = seg(1.0, 1.15) * (1 - seg(1.4, 1.9) * 0.6);
    arch = jerk * (1 - seg(2.9, 3.1)) + 0.7 * seg(3.0, 3.25);
    fold = 1 - seg(1.0, 1.12) + 0.75 * seg(1.4, 1.9) * (1 - seg(2.9, 3.1));
    kneel = 1 - 0.45 * seg(1.0, 1.15) * (1 - seg(3.0, 3.4)) + 0.25 * seg(3.1, 3.6);
    push = 0.35 * seg(3.0, 3.5);
  } else {
    // shoved: low and arched back off the blade, then rising
    arch = 0.7 * (1 - seg(0.6, 1.3));
    kneel = 1.25 * (1 - seg(0.9, 1.9));
    fold = 0.4 * seg(0.6, 1.1) * (1 - seg(1.3, 1.9));
  }
  const S = IVEN_SIZE;
  if (!R.feet) {
    f.rig.updateMatrixWorld(true);
    R.feet = f.legs.map((l) => l.ankle.getWorldPosition(new T.Vector3()));
  }
  // Real travel away from the officer.
  const away = new T.Vector3(keeper.x - player.x, 0, keeper.z - player.z);
  if (away.lengthSq() > 1e-6 && push > R.pushed) {
    away.normalize().multiplyScalar((push - R.pushed) * S);
    keeper.add(away);
    R.feet.forEach((p) => p.add(away));
    R.pushed = push;
  }
  // Body: down onto the knee, chest thrown open, then folded over the lead thigh.
  f.body.position.y -= 0.42 * kneel;
  f.body.position.z -= 0.08 * kneel;
  f.ctrl.spine.rotateX(0.5 * fold - 0.3 * arch);
  f.ctrl.chest.rotateX(0.25 * fold - 0.22 * arch);
  f.ctrl.upperChest.rotateZ(0.06 * arch);
  f.ctrl.head.rotateX(0.35 * fold - 0.35 * arch);
  if (f.ctrl.clavicleR) f.ctrl.clavicleR.rotateZ(0.25 * swing);
  if (f.ctrl.clavicleL) f.ctrl.clavicleL.rotateZ(-0.12 * swing);
  // Legs: the lead (left) foot stays planted ahead, the right knee goes to the floor, the foot behind it.
  f.rig.updateMatrixWorld(true);
  const rigQ = f.rig.getWorldQuaternion(new T.Quaternion()),
    fwd = new T.Vector3(0, 0, 1).applyQuaternion(rigQ),
    left = new T.Vector3(1, 0, 0).applyQuaternion(rigQ);
  f.legs.forEach((l, i) => {
    const lead = l.s > 0,
      at = R.feet[i].clone();
    if (lead) at.addScaledVector(fwd, 0.16 * S * Math.min(1, kneel));
    else {
      const hipW = f.rig.position.clone().addScaledVector(left, -0.1 * S).addScaledVector(fwd, -0.22 * S);
      at.lerp(new T.Vector3(hipW.x, at.y + 0.04 * S, hipW.z), Math.min(1, kneel));
    }
    const footQ = l.ankle.getWorldQuaternion(new T.Quaternion());
    limb(l.thigh, l.shin, l.ankle.position, at, new T.Vector3(l.s * 0.15, lead ? 0.05 : -0.4, 1));
    f.rig.updateMatrixWorld(true);
    l.ankle.quaternion.copy(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(footQ));
  });
  // The clapper: rebounding up and out on a parry; on the knee its head rests on the floor ahead-right.
  if (ivenAnim.hold && (kneel > 0.05 || swing > 0.05)) {
    const g = clapperState.grip.clone(),
      down = Math.max(0, Math.min(1, kneel));
    const low = keeper.clone().addScaledVector(fwd, 0.42 * S).addScaledVector(left, -0.22 * S);
    low.y += 0.55 * S;
    g.lerp(low, down);
    g.y += 0.25 * S * swing * (1 - down);
    // aim runs from the head toward the hands (placeClapper): the head goes forward, right and down.
    const aim = fwd.clone().multiplyScalar(-0.55).addScaledVector(left, 0.25).add(new T.Vector3(0, 0.8, 0)).normalize();
    const was = new T.Vector3(0, -1, 0).applyQuaternion(clapper.quaternion);
    placeClapper(g, was.lerp(aim, down).normalize(), null);
  }
}
