/* Awareness and idle life (0.53.4). Reid: "the fodder enemies should also have an awareness mechanic ... if their
   back is to me I should be able to move around. Also any stagnant enemies unless they're prepared to ambush should
   be pacing or doing something else."
   Before: an idle foe woke the moment you were within its hearing radius (6 m) with a clear line, whatever its
   facing and however quietly you moved. Now, as in Elden Ring, it has to see you or hear you, and it builds up:
   - Sight: a ~120 deg front cone (full rate) with ~80 deg more at the edges (slow), clear line, up to its sight
     range (x0.7 with no torch in hand); faster the closer you are. Behind it, it can't see you at all.
   - Hearing: by what you do, not where you are: walking ~2 m, running ~5.5 m, sprinting ~9 m, a roll 7 m, a swing
     8 m; heard through a wall at 60% range.
   - Levels: unaware (its routine) -> suspicious (aware past 0.35: it stops, turns and looks toward what it noticed;
     if that stops, after a beat it walks over to check, then goes back) -> engaged (aware 1: the usual wake, alerts
     its group and shouts). Awareness drains when nothing feeds it.
   - Backstab: an attack pressed behind an unaware or merely suspicious foe, close, is a critical (the riposte's stab
     and damage; parry.js riposteTarget).
   - Idle life: sentries, Throwers (short, on their perch) and the Gaolers pace a beat along their post (to and fro,
     a pause and a look out at each end) or walk a small loop round it; a man busy at a prop leaves it every 10-22 s
     for a few steps and a look round, then goes back; patrols, the seated, sleepers and ambushers keep what they had. */
const FOE_AWARE = {
  on: 0.35, // suspicious from here
  full: 1, // engaged
  drain: 0.22, // per s with nothing feeding it
  sight: 2.6, // per s close in, falling to 0.5 at the edge of sight
  edge: 0.35, // the cone's edges see at this share
  coneFull: 0.5, // cos of the full-rate half angle (60 deg)
  hear: 1.6, // per s while a noise reaches it
  walls: 0.6, // a noise through a wall carries this share of its range
  touch: 1.3, // m: this close in front, it knows at once
  investigate: 1.4, // s suspicious and unfed before it walks over to look
};
// How far the officer's noise carries now (m).
function foeNoise() {
  const v = travelVelocity.length();
  let n = v < 0.3 ? 0.6 : v < 2.2 ? 2.0 : v < 3.6 ? 5.5 : 9;
  if (roll > 0) n = Math.max(n, 7);
  if (attack) n = Math.max(n, 8);
  if (typeof drinkAct !== "undefined" && drinkAct) n = Math.max(n, 3);
  return n;
}
// One perception tick (FOE.think): true when it engages.
function foeAware(e, dt) {
  const A = FOE_AWARE,
    D = e.D,
    d = flatDist(e.p, player),
    dy = Math.abs(player.y - e.p.y);
  let gain = 0;
  if (dy < (D.ranged ? 8 : 2.6) && hp > 0) {
    const face = Math.cos(direction(e.p, player) - e.yaw),
      lit = !planted ? FOE.torchSight : FOE.dark,
      range = D.sight * lit * (e.state === "return" ? 1.2 : 1);
    const los = d < Math.max(range, 10) ? foeCanSee(e, player) : false;
    if (los && face > 0.5 && d < A.touch) return true;
    if (los && d < range && face > D.cone) {
      const near = 1 - d / range;
      gain += (0.5 + (A.sight - 0.5) * near) * (face > A.coneFull ? 1 : A.edge);
    }
    const n = foeNoise();
    if (d < n * (los ? 1 : A.walls)) {
      gain += A.hear * (1 - (0.5 * d) / n);
      e.susP = player.clone();
    }
    if (gain > 0 && los) e.susP = player.clone();
  }
  if (gain > 0) (e.aware = (e.aware || 0) + gain * dt), (e.susFed = elapsed);
  else e.aware = Math.max(0, (e.aware || 0) - A.drain * dt);
  return e.aware >= A.full;
}
// The idle tick: awareness first, then either suspicion or the routine. Returns true when it engaged.
function foeIdleAware(e, dt) {
  if ((e.think -= dt) <= 0) {
    const step = FOE.think - e.think;
    e.think = FOE.think;
    if (foeAware(e, step)) {
      e.aware = 0;
      e.sus = null;
      foeWake(e);
      return true;
    }
  }
  if ((e.aware || 0) >= FOE_AWARE.on && e.susP) {
    // Suspicious: stop, turn to it, look; if it goes quiet, walk over and look round.
    const S = e.sus || (e.sus = { t: 0 });
    S.t += dt;
    const quiet = elapsed - (e.susFed || 0);
    if (quiet > FOE_AWARE.investigate && flatDist(e.p, e.susP) > 1.2 && flatDist(e.susP, e.home) < FOE.leash * 0.6) e.speed = foeWalk(e, e.susP, e.D.walk * 0.8, dt);
    else {
      e.speed = 0;
      e.yaw = turn(e.yaw, direction(e.p, e.susP), dt * 3);
    }
    e.look = Math.sin(S.t * 1.1) * 0.5 * clamp(quiet / 2, 0, 1); // scanning once it lost it
    return false;
  }
  if (e.sus) {
    e.sus = null;
    e.idleGoal = e.home.clone(); // nothing there: back to its post
  }
  foeIdle(e, dt);
  return false;
}

// ---- idle life: sentries pace or walk a loop (no more standing still) ----
function foePaceSetup(e) {
  if (e.paceDone) return;
  e.paceDone = true;
  if (e.patrol || e.busy || !["sentry", "ranged", "elite"].includes(e.role)) return;
  const reach = e.role === "ranged" ? 0.9 : e.role === "elite" ? 2.6 : 2.2; // a Thrower keeps to his perch
  const segs = foeSegsAt(e).filter((s) => !s.prop || s.z1 - s.z0 > 0.5),
    clear = (P) => !zoneCrosses(e.home.x, e.home.z - ZONE.oy, P.x, P.z - ZONE.oy, segs);
  const pts = [];
  if (Math.random() < 0.55 || e.role === "ranged") {
    // To and fro across its post (along its facing's side), as far as the room allows (up to ~2 m each way).
    const a = e.homeYaw + Math.PI / 2;
    for (const s of [1, -1]) {
      let L = reach;
      while (L > 0.5 && !clear(e.home.clone().add(vec(Math.sin(a) * s * (L + 0.6), 0, Math.cos(a) * s * (L + 0.6))))) L -= 0.4;
      if (L > 0.5) pts.push(e.home.clone().add(vec(Math.sin(a) * s * L, 0, Math.cos(a) * s * L)));
    }
  } else {
    // A small loop round its post.
    for (let i = 0; i < 4; i++) {
      const a = e.homeYaw + (i * Math.PI) / 2 + 0.4,
        P = e.home.clone().add(vec(Math.sin(a) * reach * 0.8, 0, Math.cos(a) * reach * 0.8));
      if (clear(P.clone().add(vec(Math.sin(a) * 0.6, 0, Math.cos(a) * 0.6)))) pts.push(P);
    }
  }
  if (pts.length >= 2) e.pace = pts;
}
const _foeIdleBase = foeIdle;
// Busy at a prop (a table, a brazier, a grindstone, a door): every so often he leaves it for a few steps, a stretch
// and a look round, then goes back to it.
const FOE_BREAK = { every: [10, 22], away: [1.4, 2.6], look: [2, 4.5] };
function foeBusyBreak(e, dt) {
  const B = FOE_BREAK;
  if (e.brk) {
    const K = e.brk;
    if (K.stage === 0) {
      e.speed = foeWalk(e, K.to, e.D.walk * 0.55, dt);
      if (flatDist(e.p, K.to) < 0.3 || e.stuck > 0.8) (K.stage = 1), (K.t = B.look[0] + Math.random() * (B.look[1] - B.look[0]));
    } else if (K.stage === 1) {
      e.speed = 0;
      K.t -= dt;
      e.look = Math.sin(K.t * 1.2) * 0.7;
      e.yaw = turn(e.yaw, K.face, dt * 1.5);
      if (K.t <= 0) K.stage = 2;
    } else {
      e.speed = foeWalk(e, e.home, e.D.walk * 0.55, dt);
      if (flatDist(e.p, e.home) < 0.25 || e.stuck > 0.8) (e.busy = K.kind), (e.brk = null), (e.brkT = B.every[0] + Math.random() * (B.every[1] - B.every[0]));
    }
    return true;
  }
  if (!e.busy || e.busy === "seat") return false; // a seated man stays sat (and sleepers sleep)
  if ((e.brkT ??= 4 + Math.random() * B.every[1]) > 0) return (e.brkT -= dt), false;
  const segs = foeSegsAt(e).filter((q) => !q.prop || q.z1 - q.z0 > 0.5);
  for (let i = 0; i < 6; i++) {
    const a = e.homeYaw + Math.PI + (Math.random() - 0.5) * 2.6,
      L = B.away[0] + Math.random() * (B.away[1] - B.away[0]),
      to = e.home.clone().add(vec(Math.sin(a) * L, 0, Math.cos(a) * L)),
      probe = e.home.clone().add(vec(Math.sin(a) * (L + 0.6), 0, Math.cos(a) * (L + 0.6)));
    if (!zoneCrosses(e.home.x, e.home.z - ZONE.oy, probe.x, probe.z - ZONE.oy, segs) && !(typeof foeInBlock === "function" && foeInBlock(to.x, to.z, e.home.y))) {
      e.brk = { kind: e.busy, to, stage: 0, face: a + (Math.random() - 0.5), t: 0 };
      e.busy = null;
      return true;
    }
  }
  e.brkT = 5;
  return false;
}
foeIdle = function (e, dt) {
  if (foeBusyBreak(e, dt)) return;
  foePaceSetup(e);
  if (!e.pace) return _foeIdleBase(e, dt);
  // Pacing: walk, pause and look out over its post at each end, now and then stop for a longer look round.
  if (e.pause > 0) {
    e.pause -= dt;
    e.speed = 0;
    e.yaw = turn(e.yaw, e.homeYaw + (e.paceLook || 0), dt * 2);
    e.look = Math.sin(e.pause * 1.3) * 0.6;
    return;
  }
  const goal = e.pace[(e.paceI || 0) % e.pace.length];
  e.speed = foeWalk(e, goal, e.D.walk * 0.55, dt);
  e.look = 0;
  if (flatDist(e.p, goal) < 0.3 || e.stuck > 0.8) {
    e.paceI = (e.paceI || 0) + 1;
    e.pause = Math.random() < 0.25 ? 3 + Math.random() * 3 : 0.8 + Math.random() * 1.4;
    e.paceLook = (Math.random() - 0.5) * 1.2;
  }
};
