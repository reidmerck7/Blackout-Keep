/* Walking in cutscenes (0.16.0). The scenes used to slide the actors between two points; now each
   walk is a path with a speed curve (a couple of short steps to get going, a steady pace, a slowing
   step into the stop) and the characters walk it on the same motion-capture walk they use in play,
   with the feet held on the floor. The walk cadence follows the travel, so feet never skate.

   filmPath(points, start, gait, opts) -> a timed path; filmPathAt(path, t) -> {pos, yaw, v}.
   Turns before a walk are stepped (filmStepFeet), not spun.

   Pacing (Claude's direction, Dec 7): slower and heavier than play. The officer walks at 1.0 m/s
   with shorter steps than his 1.6 m/s mocap walk (careful, not slow motion). Iven walks at 0.8 m/s
   with long, slow steps and his weight rolling over each one. */
const FILM_GAIT = {
  // cruise m/s; ramp: seconds to reach cruise from standing (and to stop); stride: share of the
  // mocap stride at cruise (the walk blends toward standing, which shortens the step).
  officer: { cruise: 1.0, ramp: 0.9, stride: 0.8, turnRate: 1.5 },
  iven: { cruise: 0.8, ramp: 1.2, stride: 0.72, turnRate: 1.1 },
};
// Films in which the officer runs on his locomotion (the death keeps its own pose code).
function filmLocoActive() {
  return mode === "film" && (film.kind === "review" || film.kind === "rope" || film.kind === "bench" || (film.kind === "fall" && !collapseActive(knight)));
}
// Clip weights for a cutscene walk at speed v: the step lengthens with speed up to gait.stride of
// the mocap stride (a slow walk takes shorter steps, not the same steps slower).
function filmWeights(v, gait) {
  const g = clamp(v / gait.cruise, 0, 1.15) * gait.stride;
  return { stand: 1 - Math.min(1, g), walk: Math.min(1, g), jog: 0, run: 0 };
}
// Distance along a smooth start/stop speed curve: velocity is cruise * smoothstep on the ramps.
function filmRampDist(u, cruise, ramp) {
  u = clamp(u, 0, 1);
  return cruise * ramp * (u * u * u - (u * u * u * u) / 2);
}
// A timed path. points: world positions (y ignored). start: scene time the first step begins.
// opts.from: yaw he faces before the walk (a big turn is stepped round first);
// opts.face: yaw to turn to after arriving (stepped too).
function filmPath(points, start, gait, opts = {}) {
  const pts = points.map((p) => vec(p.x, 0, p.z)),
    cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + flatDist(pts[i - 1], pts[i]));
  const L = cum[cum.length - 1];
  let cruise = gait.cruise,
    ramp = gait.ramp;
  if (L < cruise * ramp) {
    // Too short to reach the pace: a shorter, slower walk (still two ramps).
    ramp = Math.max(0.6, Math.sqrt(L * ramp / cruise));
    cruise = L / ramp;
  }
  const W = { pts, cum, L, cruise, ramp, gait, face: opts.face };
  W.pathYaw0 = L > 1e-3 ? direction(pts[0], filmPathPoint(W, Math.min(L, 0.45))) : opts.from || 0;
  // A turn of more than ~70 degrees is stepped round before the first step.
  const from = opts.from === undefined ? W.pathYaw0 : opts.from,
    swing = Math.abs(Math.atan2(Math.sin(W.pathYaw0 - from), Math.cos(W.pathYaw0 - from)));
  W.from = from;
  W.pivot = swing > 1.2 ? 0.25 + swing / gait.turnRate : 0;
  W.start = start;
  W.go = start + W.pivot;
  W.walk = L > 1e-3 ? 2 * ramp + Math.max(0, L - cruise * ramp) / cruise : 0;
  W.arrive = W.go + W.walk;
  W.endYaw = L > 1e-3 ? direction(filmPathPoint(W, Math.max(0, L - 0.45)), pts[pts.length - 1]) : from;
  if (W.face !== undefined) {
    const s = Math.abs(Math.atan2(Math.sin(W.face - W.endYaw), Math.cos(W.face - W.endYaw)));
    W.settle = s > 0.05 ? 0.2 + s / gait.turnRate : 0;
  } else W.settle = 0;
  W.end = W.arrive + W.settle;
  return W;
}
function filmPathPoint(W, s) {
  const { pts, cum } = W;
  if (pts.length < 2) return pts[0].clone();
  let i = 1;
  while (i < pts.length - 1 && cum[i] < s) i++;
  const u = (s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
  return pts[i - 1].clone().lerp(pts[i], clamp(u, 0, 1));
}
// Where along the path at time t, which way he faces, and how fast he goes.
function filmPathAt(W, t) {
  const { L, cruise, ramp } = W;
  const u = t - W.go;
  let s;
  if (u <= 0 || L < 1e-3) s = 0;
  else if (u >= W.walk) s = L;
  else if (u < ramp) s = filmRampDist(u / ramp, cruise, ramp);
  else if (u > W.walk - ramp) s = L - filmRampDist((W.walk - u) / ramp, cruise, ramp);
  else s = filmRampDist(1, cruise, ramp) + cruise * (u - ramp);
  const v =
    u <= 0 || u >= W.walk || L < 1e-3
      ? 0
      : cruise * ease(Math.min(u, W.walk - u) / ramp);
  const pos = filmPathPoint(W, s);
  // Facing: rounds corners by looking a little ahead; turns from the start facing over the first
  // steps (or steps round first if the turn is big), and to the final facing after arriving.
  let yaw;
  if (L < 1e-3) yaw = W.from;
  else {
    const ahead = filmPathPoint(W, Math.min(L, s + 0.45)),
      behind = filmPathPoint(W, Math.max(0, s - 0.05));
    yaw = s > L - 0.4 ? W.endYaw : direction(behind, ahead);
    if (t < W.go) yaw = turn(W.from, W.pathYaw0, ease((t - W.start) / Math.max(W.pivot, 1e-3)));
    else if (!W.pivot) yaw = turn(W.from, yaw, ease(s / 0.6));
  }
  if (W.face !== undefined && t > W.arrive) yaw = turn(yaw, W.face, ease((t - W.arrive) / Math.max(W.settle, 1e-3)));
  return { pos, yaw, v, s };
}
// Put an actor on its path: position and facing.
function filmMove(rig, at, W, t) {
  const p = filmPathAt(W, t);
  at.x = p.pos.x;
  at.z = p.pos.z;
  // A held path backs or sidesteps: the facing is left to the scene.
  if (!W.hold) rig.rotation.y = p.yaw;
  return p;
}

// Standing in a cutscene the officer turns by stepping, like Iven (ivenPlantFeet): each foot stays
// where it is until the stance has turned or drifted away from it, then steps there, lifted.
function filmStepFeet(f, A, dt) {
  f.rig.updateMatrixWorld(true);
  const yaw = f.rig.rotation.y,
    lag = A.stepLag || 0,
    pivot = f.rig.position,
    // In play the hips lag behind the rig (officerStandLag): the feet's places are the unlagged ones.
    want = f.legs.map((l) => {
      const a = l.ankle.getWorldPosition(vec()),
        x = a.x - pivot.x,
        z = a.z - pivot.z,
        c = Math.cos(-lag),
        s = Math.sin(-lag);
      return vec(pivot.x + x * c + z * s, a.y, pivot.z - x * s + z * c);
    });
  // A cut or a respawn moved him: start over where he stands instead of stepping across the room.
  if (A.filmLock && A.filmLock.some((k, i) => flatDist(k.w, want[i]) > 0.8)) A.filmLock = null;
  // Coming to a stop, start from where the walk's foot lock holds the feet.
  if (!A.filmLock)
    A.filmLock = want.map((w, i) => {
      const held = A.lock && A.lock[i] && A.lock[i].w > 0.5 ? A.lock[i].at.clone() : w.clone();
      held.y = w.y;
      return { w: held, cur: held.clone(), yaw, step: null };
    });
  const L = A.filmLock;
  if (!L.some((k) => k.step)) {
    let worst = -1,
      err = 0;
    L.forEach((k, i) => {
      const e = flatDist(k.w, want[i]) / 0.16 + Math.abs(Math.atan2(Math.sin(yaw - k.yaw), Math.cos(yaw - k.yaw))) / 0.4;
      if (e > 1 && e > err) (err = e), (worst = i);
    });
    if (worst >= 0) L[worst].step = { from: L[worst].w.clone(), fromYaw: L[worst].yaw, t: 0 };
  }
  f.legs.forEach((l, i) => {
    const k = L[i];
    let target = k.w.clone(),
      footYaw = k.yaw;
    if (k.step) {
      k.step.t += dt / 0.3;
      const u = ease(Math.min(1, k.step.t));
      target = k.step.from.clone().lerp(want[i], u);
      target.y += 0.07 * Math.sin(Math.PI * Math.min(1, k.step.t));
      footYaw = k.step.fromYaw + Math.atan2(Math.sin(yaw - k.step.fromYaw), Math.cos(yaw - k.step.fromYaw)) * u;
      if (k.step.t >= 1) {
        k.w.copy(want[i]);
        k.yaw = yaw;
        k.step = null;
      }
    }
    target.y = Math.max(target.y, want[i].y, floorHeight(target.z, target.x) + 0.1);
    k.cur = target.clone();
    const footQ = l.ankle.getWorldQuaternion(new T.Quaternion()),
      turnQ = new T.Quaternion().setFromAxisAngle(vec(0, 1, 0), Math.atan2(Math.sin(footYaw - yaw - lag), Math.cos(footYaw - yaw - lag)));
    limb(l.thigh, l.shin, l.ankle.position, target, vec(l.s * 0.1, 0.05, 1));
    f.rig.updateMatrixWorld(true);
    l.ankle.quaternion.copy(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(turnQ.multiply(footQ)));
    f.rig.updateMatrixWorld(true);
  });
}

// The listening bench (seat top 0.58 m, depth centred at z -8.65). The officer sits the way Iven
// does (ivenSit): hips onto the seat, boots on the floor in front, by IK. v: 0 standing, 1 seated.
const OFFICER_SEAT = { y: 0.66, z: -8.62 };
function officerSit(f, v) {
  const A = officerAnim;
  A.filmSit = v;
  if (v <= 0) return (A.sitFeet = null);
  v = ease(v);
  f.rig.updateMatrixWorld(true);
  // Lower from where the feet stand (held by filmStepFeet), not where the clip would put them.
  if (!A.sitFeet) A.sitFeet = A.filmLock ? A.filmLock.map((k) => (k.cur || k.w).clone()) : f.legs.map((l) => l.ankle.getWorldPosition(vec()));
  const ankles = A.sitFeet.map((w) => w.clone()),
    hipsRest = f.ctrl.hips.position,
    seat = f.rig.worldToLocal(vec(f.rig.position.x, OFFICER_SEAT.y, OFFICER_SEAT.z)),
    sitAt = seat.clone().sub(hipsRest);
  sitAt.x = 0;
  // Lowering: the weight goes back over the heels late, the chest comes forward to balance.
  f.body.position.lerp(sitAt, v);
  f.ctrl.spine.rotateX(0.32 * Math.sin(Math.PI * Math.min(1, v * 1.15)) + 0.06 * v);
  f.ctrl.chest.rotateX(0.05 * v);
  f.rig.updateMatrixWorld(true);
  f.legs.forEach((l, i) => {
    const foot = f.rig.localToWorld(vec(l.s * 0.17, 0, sitAt.z + 0.47));
    foot.y = floorHeight(foot.z, foot.x) + 0.1;
    const footQ = l.ankle.getWorldQuaternion(new T.Quaternion());
    limb(l.thigh, l.shin, l.ankle.position, ankles[i].clone().lerp(foot, v), vec(l.s * 0.1, 0.1, 1));
    f.rig.updateMatrixWorld(true);
    const flat = new T.Quaternion().setFromAxisAngle(vec(0, 1, 0), f.rig.rotation.y);
    l.ankle.quaternion.copy(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(footQ.slerp(flat, v)));
    f.rig.updateMatrixWorld(true);
  });
  // Hands come to rest on the thighs.
  f.arms.forEach((a, i) => {
    const knee = f.legs[i === 0 ? 1 : 0].shin.getWorldPosition(vec()),
      hip = f.legs[i === 0 ? 1 : 0].thigh.getWorldPosition(vec()),
      rest = a.hand.getWorldPosition(vec()),
      onThigh = hip.lerp(knee, 0.62).add(vec(0, 0.07, 0));
    if (i === 0 && !planted) return; // the torch hand keeps the torch
    handTo(f, i, rest.lerp(onThigh, v));
  });
}

// Iven wakes (0.16.1). Knocked out (collapse.js), he lies face down until the pipe answers, then gets up
// the way a heavy, hurt man does: pushes up onto hands and knees (from the floor pose, by
// collapseRelease), hangs there a breath, brings one boot forward under him onto one knee with a hand on
// that knee, waits, then drives up over the front foot while the back foot comes in beside it.
// The stand at the end is his locomotion's standing pose, so the walk home follows without a seam.
// Times in seconds from the start of the push.
// 0.16.2 (Reid: "could be smoother"): a longer push from the floor, shorter pauses, and each stage
// starts before the last one has fully stopped, so the weight keeps travelling.
const IVEN_WAKE_ROLL = 1.2; // knocked out on his back (0.28.0): rolling onto his front before the push
const IVEN_GETUP = { fours: 1.8, hold1: 0.25, knee: 1.45, hold2: 0.3, stand: 1.7, overlap: 0.35 };
IVEN_GETUP.total = IVEN_GETUP.fours + IVEN_GETUP.hold1 + IVEN_GETUP.knee + IVEN_GETUP.hold2 + IVEN_GETUP.stand;
// The spot he gets up on: where his hips lie, facing the way his head points (he comes up over it).
function ivenGetUpSpot(rest) {
  const fwd = vec(Math.sin(rest.yaw), 0, Math.cos(rest.yaw));
  return { p0: vec(rest.hips.x, 0, rest.hips.z), yaw: rest.yaw, fwd, lead: 0.55 }; // lead: the front boot lands this far ahead of the kneeling hips (m)
}
// u: seconds since the push began. Call after ivenLoco has set his standing pose (the base).
// Moves keeper forward over the front foot as he stands; returns true while it is driving him.
function ivenGetUp(f, u, G, dt) {
  const K = IVEN_GETUP;
  if (u >= K.total) return false;
  const k = segment(u, K.fours + K.hold1 - K.overlap, K.fours + K.hold1 + K.knee),
    s = segment(u, K.total - K.stand - K.overlap, K.total),
    up = vec(0, 1, 0),
    side = vec(G.fwd.z, 0, -G.fwd.x); // the character's left
  // Leg lengths from the standing base.
  f.rig.updateMatrixWorld(true);
  const L0 = f.legs[0],
    hip0 = L0.thigh.getWorldPosition(vec()),
    knee0 = L0.shin.getWorldPosition(vec()),
    ank0 = L0.ankle.getWorldPosition(vec()),
    thigh = hip0.distanceTo(knee0),
    shin = knee0.distanceTo(ank0),
    lead = G.lead;
  // He rises forward over the front foot: the rig (his standing spot) follows.
  keeper.copy(G.p0).addScaledVector(G.fwd, lead * s);
  f.rig.rotation.y = G.yaw;
  ivenAnim.lock = null; // the standing step logic starts fresh from the base when he is up
  f.rig.updateMatrixWorld(true);
  const baseHips = f.ctrl.hips.getWorldPosition(vec()),
    baseAnk = f.legs.map((l) => l.ankle.getWorldPosition(vec())),
    baseHand = f.arms.map((a) => a.hand.getWorldPosition(vec()));
  // Hips: low on hands and knees, a little forward on one knee, then up to standing.
  const low = thigh + 0.07,
    hipsFours = G.p0.clone().addScaledVector(up, low),
    hipsKneel = G.p0.clone().addScaledVector(G.fwd, 0.08).addScaledVector(up, low + 0.03),
    hips = hipsFours.clone().lerp(hipsKneel, k).lerp(baseHips, ease(s));
  // Torso: nearly flat over the hands, upright-ish on the knee (weight forward), upright standing.
  const pitch = (1.2 * (1 - k) + 0.42 * k) * (1 - s) + 0.25 * Math.sin(Math.PI * s);
  const lift = 0.05 * Math.sin(Math.PI * clamp((u - K.fours) / K.hold1, 0, 1)) + 0.012 * Math.sin(u * 3.1); // heavy breaths
  const hipsLocal = f.rig.worldToLocal(hips.clone());
  f.body.quaternion.identity();
  f.body.position.copy(hipsLocal.sub(f.ctrl.hips.position));
  f.ctrl.spine.rotateX(pitch * 0.55 - lift);
  f.ctrl.chest.rotateX(pitch * 0.3);
  f.ctrl.upperChest.rotateX(pitch * 0.15);
  f.ctrl.neck.rotateX(-pitch * 0.25);
  f.ctrl.head.rotateX(-pitch * 0.3 + 0.25 * (1 - k) * (1 - s)); // head hangs on all fours, lifts on the knee
  f.rig.updateMatrixWorld(true);
  // Legs. 0 (right) is the lead: knee down behind -> boot forward (lifted) -> planted while he rises.
  // 1 (left) stays kneeling, toes on the stone, then comes in beside the front boot.
  const floorY = floorHeight(G.p0.z, G.p0.x) + 0.1;
  const kneeDown = (l) => {
    const at = G.p0.clone().addScaledVector(side, l.s * 0.17 * IVEN_SIZE).addScaledVector(G.fwd, -0.06);
    return at.addScaledVector(G.fwd, -shin * 0.92).setY(floorY + 0.02);
  };
  const leadFoot = G.p0.clone().addScaledVector(side, f.legs[0].s * 0.2 * IVEN_SIZE).addScaledVector(G.fwd, lead).setY(floorY);
  const targets = [
    kneeDown(f.legs[0]).lerp(leadFoot, k).add(vec(0, 0.22 * Math.sin(Math.PI * k), 0)).lerp(baseAnk[0], ease(segment(s, 0.6, 1))),
    (() => {
      const kd = kneeDown(f.legs[1]),
        step = segment(s, 0.45, 1);
      return kd.lerp(baseAnk[1], step).add(vec(0, 0.12 * Math.sin(Math.PI * step), 0));
    })(),
  ];
  f.legs.forEach((l, i) => {
    const kneeling = i === 1 ? 1 - segment(s, 0.2, 0.6) : 1 - k;
    const footQ = l.ankle.getWorldQuaternion(new T.Quaternion());
    limb(l.thigh, l.shin, l.ankle.position, targets[i], vec(l.s * 0.12, -0.35 * kneeling, 1));
    f.rig.updateMatrixWorld(true);
    // Kneeling, the foot rests on its toes (pointed); standing, flat on the floor.
    const flat = new T.Quaternion().setFromAxisAngle(up, G.yaw + l.s * 0.15);
    const point = new T.Quaternion().setFromAxisAngle(side, -0.9 * kneeling).multiply(flat);
    l.ankle.quaternion.copy(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(footQ.slerp(point, 1 - ease(s))));
    f.rig.updateMatrixWorld(true);
  });
  // Hands: both flat on the stone under the shoulders on all fours; then the right goes to the front knee
  // and pushes off it as he rises; the left hangs.
  f.arms.forEach((a, i) => {
    const shoulder = a.upper.getWorldPosition(vec()),
      floorHand = shoulder.clone().addScaledVector(G.fwd, 0.06).setY(floorHeight(shoulder.z, shoulder.x) + 0.07),
      knee = f.legs[0].shin.getWorldPosition(vec()).add(vec(0, 0.1, 0)).addScaledVector(side, -f.legs[0].s * 0.04);
    let goal, w;
    if (i === 0) {
      goal = floorHand.lerp(knee, ease(segment(k, 0.35, 1)));
      w = 1 - segment(s, 0.35, 0.85);
    } else {
      goal = floorHand;
      w = 1 - segment(k, 0.1, 0.6);
    }
    if (w > 0.001) handTo(f, i, baseHand[i].clone().lerp(goal, w));
  });
  f.rig.updateMatrixWorld(true);
  return true;
}

// The officer's death, before he goes over (0.18.0): layered on his standing/stepping locomotion.
function officerStruck(f, t, fallAt) {
  const recoil = t < 0.12 ? ease(t / 0.12) : Math.exp(-(t - 0.12) * 3.2),
    look = segment(t, 0.75, 1.55),
    weak = segment(t, 1.3, fallAt),
    tip = segment(t, fallAt - 0.45, fallAt);
  // Knocked back at the chest, head snapped back, then curling over the wound to look at it.
  f.ctrl.spine.rotateX(-0.22 * recoil + 0.1 * look - 0.12 * tip);
  f.ctrl.chest.rotateX(-0.16 * recoil + 0.14 * look - 0.06 * tip);
  f.ctrl.neck.rotateX(-0.18 * recoil + 0.28 * look);
  f.ctrl.head.rotateX(-0.2 * recoil + 0.42 * look - 0.1 * tip);
  f.ctrl.head.rotateY(0.08 * look);
  f.body.position.y -= 0.06 * weak; // the knees soften
  f.rig.updateMatrixWorld(true);
  // The torch hand comes to his stomach; the sword arm hangs heavy.
  const belly = f.ctrl.spine.localToWorld(vec(0.02, 0.08, 0.16));
  const torchHand = f.arms[0].hand.getWorldPosition(vec());
  const press = segment(t, 0.55, 1.35) * (1 - 0.3 * tip);
  if (typeof shieldOut !== "undefined" && shieldOut) {
    // With the shield strapped on, that arm can't come in to the stomach (it would put the shield in
    // him): it sags instead, heavy at his side, the shield hanging off the forearm.
    const sag = f.arms[0].upper.getWorldPosition(vec()).add(vec(0, -0.5, 0))
      .addScaledVector(vec(Math.cos(f.rig.rotation.y), 0, -Math.sin(f.rig.rotation.y)), 0.1)
      .addScaledVector(vec(Math.sin(f.rig.rotation.y), 0, Math.cos(f.rig.rotation.y)), 0.14);
    const w = segment(t, 0.2, 1.1);
    if (w > 0.001) handTo(f, 0, torchHand.lerp(sag, w), vec(0.5, -0.3, -1));
  } else if (press > 0.001) handTo(f, 0, torchHand.lerp(belly, press));
  const swordHand = f.arms[1].hand.getWorldPosition(vec()),
    hang = f.arms[1].upper.getWorldPosition(vec()).add(vec(0, -0.6, 0)).addScaledVector(vec(Math.sin(f.rig.rotation.y), 0, Math.cos(f.rig.rotation.y)), 0.08);
  handTo(f, 1, swordHand.lerp(hang, 0.6 * weak));
  f.rig.updateMatrixWorld(true);
}

// He goes over backward (0.18.0): the whole body tips back about his heels like a felled man, slow
// at first and gathering speed as gravity takes it, the knees giving a little, the arms lifting
// forward off his sides, the chin tucked; the ragdoll takes over as his back meets the stone.
const OFFICER_FALL = { time: 1.45, lean: 1.42 };
function officerFallBack(f, u) {
  const k = clamp(u / OFFICER_FALL.time, 0, 1),
    th = OFFICER_FALL.lean * Math.pow(k, 2.3); // slow start, accelerating
  // Pivot about the heels: rotate the body back about a point a little behind the ankles.
  const pivotZ = -0.08,
    hipsH = 0.95;
  f.body.rotation.x -= th;
  // Keep the heels where they are while the body rotates about its floor origin: shift by the
  // rotated pivot offset, and lift by the thickness of his back armour and the shield as he lies.
  f.body.position.z += pivotZ - pivotZ * Math.cos(th);
  f.body.position.y += -pivotZ * Math.sin(th) * 0 + 0.16 * Math.sin(th) + 0.02 * hipsH * k;
  // Knees give a little and the hips fold as he goes; arms rise off his sides; chin tucks.
  f.legs.forEach((l) => {
    l.thigh.rotateX(-0.35 * Math.sin(Math.PI * k));
    l.shin.rotateX(0.55 * Math.sin(Math.PI * k));
  });
  f.ctrl.spine.rotateX(0.18 * k);
  f.ctrl.head.rotateX(0.35 * k);
  f.arms.forEach((a) => a.upper.rotateX(-0.6 * k));
  f.rig.updateMatrixWorld(true);
}
