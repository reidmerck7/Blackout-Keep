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
  return mode === "film" && (film.kind === "review" || film.kind === "rope" || film.kind === "bench");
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
    want = f.legs.map((l) => l.ankle.getWorldPosition(vec()));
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
    target.y = Math.max(target.y, want[i].y, floorHeight(target.z) + 0.1);
    k.cur = target.clone();
    const footQ = l.ankle.getWorldQuaternion(new T.Quaternion()),
      turnQ = new T.Quaternion().setFromAxisAngle(vec(0, 1, 0), Math.atan2(Math.sin(footYaw - yaw), Math.cos(footYaw - yaw)));
    limb(l.thigh, l.shin, l.ankle.position, target, vec(l.s * 0.1, 0.05, 1));
    f.rig.updateMatrixWorld(true);
    l.ankle.quaternion.copy(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(turnQ.multiply(footQ)));
    f.rig.updateMatrixWorld(true);
  });
}

// The listening bench (seat top 0.58 m, depth centred at z -6.25). The officer sits the way Iven
// does (ivenSit): hips onto the seat, boots on the floor in front, by IK. v: 0 standing, 1 seated.
const OFFICER_SEAT = { y: 0.66, z: -6.22 };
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
    foot.y = floorHeight(foot.z) + 0.1;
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
