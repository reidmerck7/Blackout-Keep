/* Zone 1 enemies (0.47.0, plan: Claude project files zone1-enemies/plan.md).
   One system for every fodder enemy: the Watchman (sword and shield), the Crawler (fast, low ambusher) and the
   Cinder Thrower (lobs pots that leave fire). The Gaoler is 0.47.1 and keeps its stand-in control until then.

   Placement and roles come from ZONE1.enemies ([id, type, room, X, Y, Z, facing, patrol, role, group]; built by
   production/environments/zone1/zone1_layout.py). Roles: sentry, patrol, ambush (huddled, wakes close), drop
   (falls from the beams), ranged (a Thrower holding its perch), sleeper (slumped, wakes when you come close).

   Each foe is a record in FOES with a rig on the hollowed officer body (foe-bodies.js). Only foes in shown
   rooms think and draw. Attack tokens: at most FOE.tokens melee attackers at once, the rest circle.
   The player's sword reaches them through foesResolveHit (sword.js); they hurt him through injure(), so the
   shield, rolls and flinches all work as against Iven. Everything respawns on rest and on death.
   Tune here: FOE (global rules), FOE_TYPES (per enemy), FOE_MOVES (attacks: times in seconds from the start). */
const FOE = {
  tokens: 2, // melee attackers at once
  rangedTokens: 2,
  think: 0.2, // perception interval (s)
  lose: 7, // seconds without seeing you before they give up and walk home
  leash: 26, // m from home before they give up
  wakeRadius: 9, // a foe that wakes rouses others in its room this close
  torchSight: 1, // sight multiplier with the torch in hand; planted / dark: dark
  dark: 0.7,
  playerR: 0.42,
  fade: 4.5, // seconds a body lies before it sinks away
  draw: 24, // m: farther foes aren't drawn
};
const FOE_TYPES = {
  W: { name: "Watchman", hp: 25, runes: 30, r: 0.4, walk: 1.35, run: 2.8, turn: 5, sight: 11, cone: 0.15, hear: 6,
    keep: [1.7, 2.6], circle: 1.1, shield: 0.5, flinch: 0.5, rest: [1.1, 2.4], moves: ["combo", "overhead", "bash"] },
  C: { name: "Crawler", hp: 15, runes: 20, r: 0.42, walk: 1.6, run: 4.3, turn: 8, sight: 8, cone: 0.25, hear: 5,
    keep: [2.6, 4.2], circle: 1.8, shield: 0, flinch: 0.55, rest: [0.8, 1.7], moves: ["lunge", "claw"], low: true },
  T: { name: "Cinder Thrower", hp: 15, runes: 45, r: 0.36, walk: 1.3, run: 2.5, turn: 5, sight: 16, cone: 0.1, hear: 6,
    keep: [6, 11], circle: 0.9, shield: 0, flinch: 0.5, rest: [1.3, 2.6], moves: ["lob", "flick", "panic"], ranged: true },
};
// Attacks. hits: [t0, t1, damage, blow type (shield cost / flinch size), reach (m from centre), arc (cos)];
// step: [t0, t1, metres forward]; track: turns toward you until this time; range: [min, max] distance to pick it;
// open: from this time on a cut lands as an opening (exposed recovery); armor: [t0, t1] no flinch.
// Times are first-pass numbers in the bible's pacing; Astra's frame-stepped references (brief in project files
// zone1-enemies/) replace them in 0.47.2.
const FOE_MOVES = {
  combo: { dur: 2.05, track: 0.5, range: [0, 2.5], weight: 3, open: 1.45, armor: null,
    hits: [[0.62, 0.78, 15, "sweep", 2.05, 0.35], [1.2, 1.36, 15, "sweep", 2.05, 0.35]],
    step: [[0.45, 0.7, 0.55], [1.02, 1.24, 0.5]], track2: [0.95, 1.08] },
  overhead: { dur: 1.95, track: 0.72, range: [0, 2.7], weight: 2, open: 1.15, armor: [0.6, 1.1],
    hits: [[0.95, 1.08, 22, "slam", 2.2, 0.6]], step: [[0.72, 0.98, 0.6]] },
  bash: { dur: 1.2, track: 0.3, range: [0, 1.6], weight: 2, open: 0.62,
    hits: [[0.36, 0.5, 10, "shoulder", 1.45, 0.5]], step: [[0.25, 0.45, 0.55]] },
  lunge: { dur: 1.9, track: 0.42, range: [2.2, 5.6], weight: 3, open: 0.9,
    hits: [[0.55, 0.86, 18, "leap", 1.05, 0.2]], step: [[0.45, 0.86, 3.6]], air: [0.48, 0.84, 0.55] },
  claw: { dur: 1.3, track: 0.28, range: [0, 1.9], weight: 3, open: 0.85,
    hits: [[0.3, 0.42, 10, "cast", 1.35, 0.4], [0.58, 0.7, 10, "cast", 1.35, 0.4]], step: [[0.2, 0.6, 0.6]] },
  skitter: { dur: 0.55, track: 0, range: [0, 0], weight: 0, open: 9, hits: [], step: [[0.05, 0.45, -2.2]] },
  lob: { dur: 1.6, track: 0.82, range: [3.5, 17], weight: 3, open: 1.0, hits: [], throw: { at: 0.85, kind: "lob" } },
  flick: { dur: 1.0, track: 0.4, range: [2.5, 9], weight: 2, open: 0.6, hits: [], throw: { at: 0.42, kind: "flick" } },
  panic: { dur: 1.25, track: 0.3, range: [0, 2.2], weight: 5, open: 0.68,
    hits: [[0.42, 0.56, 16, "sweep", 1.6, 0.4]], step: [[0.3, 0.5, 0.35]] },
};
const CINDER = {
  lob: { dmg: 16, speed: 0, flight: [0.7, 0.045], radius: 1.2, fire: 2.6, fireR: 1.1, fireDps: 8 },
  flick: { dmg: 12, speed: 15, flight: null, radius: 0.7, fire: 0, fireR: 0, fireDps: 0 },
};
// Small blows the officer shrugs off without the big flinch (hit-feedback.js reads LARGE_BLOWS for the rest).

const FOES = [];
const foeTrail = []; // the player's recent path, for foes that lost sight of him round a corner
let foeLock = null; // the foe the camera holds (Q in the zone)

const FOE_DIRS = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0], SE: [1, 1], SW: [-1, 1], NE: [1, -1], NW: [-1, -1] };
const foeP = (X, Y, Z) => new T.Vector3(X, Z + ZONE.oz, Y + ZONE.oy);
function foeMake(row) {
  const [id, type, room, X, Y, Z, look, patrol, role, group] = row;
  const D = FOE_TYPES[type];
  if (!D) return null;
  const d = FOE_DIRS[look] || [0, 1];
  return {
    id, type, D, room, role: role || "sentry", group, patrol: patrol ? patrol.map(([x, y]) => foeP(x, y, Z)) : null,
    home: foeP(X, Y, Z), homeYaw: Math.atan2(d[0], d[1]), Z,
    p: foeP(X, Y, Z), yaw: Math.atan2(d[0], d[1]), f: null, hp: D.hp, state: "idle", t: 0, move: null, hitsDone: 0,
    seen: 0, think: Math.random() * FOE.think, lastSeen: 0, token: false, side: Math.random() < 0.5 ? 1 : -1,
    leg: Math.random(), speed: 0, flinch: 0, guardUp: 0, guardJolt: 0, patrolI: 0, stuck: 0, dead: 0, cool: 0.6,
    perchY: 0, alertBy: null, swingHit: -1,
  };
}
for (const row of ZONE1.enemies) {
  const e = foeMake(row);
  if (e) FOES.push(e);
}

// ---- respawn: everything back at its post (on rest, death and a new game) ----
function foesReset() {
  for (const e of FOES) {
    e.p.copy(e.home);
    e.yaw = e.homeYaw;
    e.hp = e.D.hp;
    e.state = e.role === "drop" ? "perched" : e.role === "ambush" ? "hidden" : e.role === "sleeper" ? "asleep" : "idle";
    e.move = null;
    e.t = e.flinch = e.guardJolt = e.dead = 0;
    e.cool = 0.6;
    e.token = false;
    e.lastSeen = 0;
    e.patrolI = 0;
    e.speed = 0;
    if (e.f) {
      e.f.rig.visible = e.state !== "perched";
      e.f.rig.position.copy(e.p);
    }
  }
  foeLock = null;
  foeShots.length = 0;
  for (const s of foeShotPool) s.visible = false;
  for (const fire of foeFires) fire.mesh.visible = false;
  foeFires.length = 0;
  foeTrail.length = 0;
}

// ---- perception ----
function foeSegsAt(e) {
  return zoneSegsFor(e.p.y - ZONE.oz);
}
function foeCanSee(e, P) {
  const segs = foeSegsAt(e);
  return !zoneCrosses(e.p.x, e.p.z - ZONE.oy, P.x, P.z - ZONE.oy, segs);
}
function foeNotices(e) {
  const D = e.D,
    d = flatDist(e.p, player),
    dy = Math.abs(player.y - e.p.y);
  if (dy > (D.ranged ? 8 : 2.6)) return false;
  const lit = !planted ? FOE.torchSight : FOE.dark,
    face = Math.cos(direction(e.p, player) - e.yaw);
  const sprintNoise = travelVelocity.length() > 3 || roll > 0 || attack ? 4 : 0;
  if (d < D.hear + sprintNoise && foeCanSee(e, player)) return true;
  return d < D.sight * lit && face > D.cone && foeCanSee(e, player);
}
function foeWake(e, quiet) {
  if (e.state === "dead") return;
  const was = e.state;
  if (e.state === "idle" || e.state === "return" || e.state === "hidden" || e.state === "asleep") {
    e.state = e.state === "asleep" ? "rise" : e.state === "hidden" ? "burst" : "alert";
    e.t = 0;
  }
  e.lastSeen = elapsed;
  // A group wakes together, however it was woken.
  if (e.group && was !== e.state) for (const o of FOES) if (o !== e && o.group === e.group && o.state !== "dead" && o.state !== "perched") foeWake(o, true);
  if (quiet) return;
  if (!e.alerted) {
    e.alerted = true;
    sound(e.type === "C" ? 420 : 150, 0.35, "sawtooth", 0.03, e.type === "C" ? 760 : 110);
  }
  for (const o of FOES) {
    if (o === e || o.state === "dead" || o.state === "perched") continue;
    if (o.room === e.room && o.state === "idle" && o.p.distanceTo(e.p) < FOE.wakeRadius) foeWake(o, true);
  }
}

// ---- movement ----
function foeStep(e, dx, dz) {
  const before = e.p.clone();
  zoneBlock(e.p, vec(dx, 0, dz));
  return Math.hypot(e.p.x - before.x, e.p.z - before.z);
}
// Where to walk to reach the player: straight at him if he's in sight, else the newest point of his trail it can see.
function foeGoal(e) {
  if (foeCanSee(e, player)) return player;
  for (let i = foeTrail.length - 1; i >= 0; i--) if (foeCanSee(e, foeTrail[i])) return foeTrail[i];
  return null;
}
function foeWalk(e, goal, speed, dt, face = true) {
  const dx = goal.x - e.p.x,
    dz = goal.z - e.p.z,
    l = Math.hypot(dx, dz);
  if (l < 0.05) return 0;
  const want = Math.atan2(dx, dz);
  if (face) e.yaw = turn(e.yaw, want, dt * e.D.turn);
  const s = Math.min(l, speed * dt);
  const moved = foeStep(e, (dx / l) * s, (dz / l) * s);
  e.stuck = moved < s * 0.3 ? e.stuck + dt : 0;
  if (e.stuck > 0.4) {
    // Blocked: slide sideways along whatever is in the way for a moment.
    foeStep(e, (-dz / l) * s * e.side, (dx / l) * s * e.side);
    if (e.stuck > 1.2) (e.side *= -1), (e.stuck = 0);
  }
  return moved / dt;
}

// ---- attacks ----
function foePickMove(e, d) {
  let total = 0;
  const ok = e.D.moves.filter((k) => {
    const M = FOE_MOVES[k];
    return d >= M.range[0] && d <= M.range[1];
  });
  for (const k of ok) total += FOE_MOVES[k].weight;
  let r = Math.random() * total;
  for (const k of ok) if ((r -= FOE_MOVES[k].weight) <= 0) return k;
  return null;
}
function foeStartMove(e, k) {
  e.move = { k, M: FOE_MOVES[k], t: 0, hits: new Set(), thrown: false };
  e.state = "attack";
  e.guardUp = 0;
  if (FOE_MOVES[k].hits.length || FOE_MOVES[k].throw) event("foe " + e.id + " " + k);
}
function foeAttackUpdate(e, dt) {
  const m = e.move,
    M = m.M,
    t0 = m.t;
  m.t += dt;
  const toP = direction(e.p, player);
  if (m.t < M.track || (M.track2 && m.t > M.track2[0] && m.t < M.track2[1])) e.yaw = turn(e.yaw, toP, dt * (m.t < M.track * 0.6 ? 6 : 3));
  for (const [a, b, dist] of M.step || []) {
    const u0 = clamp((t0 - a) / (b - a), 0, 1),
      u1 = clamp((m.t - a) / (b - a), 0, 1);
    if (u1 > u0) {
      let s = dist * (ease(u1) - ease(u0));
      // Never step through the officer.
      if (s > 0 && flatDist(e.p, player) < e.D.r + FOE.playerR + 0.15) s = 0;
      foeStep(e, Math.sin(e.yaw) * s, Math.cos(e.yaw) * s);
    }
  }
  M.hits.forEach(([a, b, dmg, type, reach, arc], i) => {
    if (m.hits.has(i) || m.t < a || t0 > b) return;
    const d = flatDist(e.p, player),
      dy = Math.abs(player.y - e.p.y);
    if (dy < 1.4 && d < reach + FOE.playerR * 0.5 && Math.cos(direction(e.p, player) - e.yaw) > arc) {
      m.hits.add(i);
      injure(dmg, type, e.p);
    }
  });
  if (M.throw && !m.thrown && m.t >= M.throw.at) {
    m.thrown = true;
    foeThrow(e, M.throw.kind);
  }
  if (m.t >= M.dur) {
    e.move = null;
    e.state = "fight";
    e.cool = e.D.rest[0] + Math.random() * (e.D.rest[1] - e.D.rest[0]);
    e.token = false;
    if (e.type === "C" && Math.random() < 0.45 && M !== FOE_MOVES.skitter) foeStartMove(e, "skitter");
  }
}
// Is this foe open for an opening cut right now? (recovering after its swing, or staggered)
function foeExposed(e) {
  return (e.move && e.move.t >= e.move.M.open) || e.state === "stagger";
}

// ---- cinder pots ----
const foeShotGeo = new T.SphereGeometry(0.11, 10, 8),
  foeShotMat = new T.MeshBasicMaterial({ color: 0xffa040 }),
  foeFireMat = new T.MeshBasicMaterial({ color: 0xff7a20, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false }),
  foeFireGeo = new T.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
const foeShotPool = Array.from({ length: 6 }, () => {
  const m = new T.Mesh(foeShotGeo, foeShotMat);
  m.visible = false;
  scene.add(m);
  return m;
});
const foeShots = [],
  foeFires = [];
function foeThrow(e, kind) {
  const C = CINDER[kind],
    mesh = foeShotPool.find((m) => !m.visible);
  if (!mesh) return;
  const from = e.p.clone().add(vec(Math.sin(e.yaw) * 0.3 - Math.cos(e.yaw) * 0.25, 1.75, Math.cos(e.yaw) * 0.3 + Math.sin(e.yaw) * 0.25));
  // Aim where he'll be: a little lead on his travel.
  const aim = player.clone().addScaledVector(travelVelocity, 0.35);
  aim.y += kind === "lob" ? 0.05 : 1.1;
  const d = flatDist(from, aim);
  let v;
  if (kind === "lob") {
    const tf = C.flight[0] + C.flight[1] * d * d ** 0.5 * 0.35;
    v = aim.clone().sub(from).divideScalar(tf);
    v.y += 0.5 * 9.8 * tf;
  } else v = aim.clone().sub(from).normalize().multiplyScalar(C.speed);
  mesh.position.copy(from);
  mesh.visible = true;
  foeShots.push({ mesh, v, C, kind, from: e.p.clone(), life: 3 });
  sound(240, 0.2, "triangle", 0.03, 120);
}
function foeShotsUpdate(dt) {
  for (let i = foeShots.length - 1; i >= 0; i--) {
    const s = foeShots[i],
      p = s.mesh.position,
      before = p.clone();
    s.v.y -= (s.kind === "lob" ? 9.8 : 2) * dt;
    p.addScaledVector(s.v, dt);
    s.life -= dt;
    const chest = player.clone();
    chest.y += 1.1;
    let burst = s.life <= 0;
    if (p.distanceTo(chest) < 0.55 + 0.11) {
      burst = true;
      injure(s.C.dmg, "cast", s.from);
    }
    const floor = ZONE.inside ? zoneFloor(p.x, p.z, before.y, true) : floorHeight(p.z, p.x);
    if (p.y <= floor + 0.05) burst = true;
    else if (zoneCrosses(before.x, before.z - ZONE.oy, p.x, p.z - ZONE.oy, zoneSegsFor(p.y - ZONE.oz - 1))) burst = true;
    if (!burst) continue;
    // Splash: anyone close takes it (the direct hit above already counted).
    if (s.life > 0 && flatDist(p, player) < s.C.radius && Math.abs(p.y - player.y - 0.3) < 1.2 && p.distanceTo(chest) >= 0.66)
      injure(s.C.dmg, "cast", s.from);
    sparks(p.clone(), vec(0, 1, 0), 0.8);
    sound(90, 0.3, "sawtooth", 0.04, 50);
    if (s.C.fire) {
      const mesh = new T.Mesh(foeFireGeo, foeFireMat);
      mesh.scale.setScalar(s.C.fireR);
      mesh.position.set(p.x, Math.max(floor, p.y - 0.2) + 0.04, p.z);
      scene.add(mesh);
      foeFires.push({ mesh, t: s.C.fire, C: s.C, tick: 0, from: s.from });
    }
    s.mesh.visible = false;
    foeShots.splice(i, 1);
  }
  for (let i = foeFires.length - 1; i >= 0; i--) {
    const F = foeFires[i];
    F.t -= dt;
    F.tick -= dt;
    F.mesh.material.opacity = 0.35 + 0.25 * Math.sin(clock * 17 + i);
    if (F.tick <= 0 && flatDist(F.mesh.position, player) < F.C.fireR && Math.abs(F.mesh.position.y - player.y) < 0.6 && roll <= 0 && !knockActive()) {
      F.tick = 0.5;
      const dmg = F.C.fireDps * 0.5;
      if (hp > dmg + 1) {
        hp -= dmg;
        sound(160, 0.12, "sawtooth", 0.02, 90);
        updateHud();
      } else injure(dmg, "cast", F.from);
    }
    if (F.t <= 0) {
      scene.remove(F.mesh);
      foeFires.splice(i, 1);
    }
  }
}

// ---- the player's sword (sword.js resolveHit hands over here in the zone) ----
function foesResolveHit(M) {
  if (!attack) return false;
  const hit = attack.foeHits || (attack.foeHits = new Set());
  const face = knight.rig.rotation.y,
    candidates = FOES.filter((e) => {
      if (e.state === "dead" || e.state === "perched" || !e.f || !e.f.rig.visible || hit.has(e)) return false;
      const d = flatDist(player, e.p);
      return d < M.reach + e.D.r - 0.15 && Math.abs(e.p.y - player.y) < 1.5 && Math.cos(direction(player, e.p) - face) > 0.32;
    }).sort((a, b) => flatDist(player, a.p) - flatDist(player, b.p));
  let any = false;
  for (const e of candidates.slice(0, 2 - hit.size)) {
    hit.add(e);
    any = true;
    foeStruck(e, M);
  }
  // Keep checking the rest of the window for a second body until two are hit.
  return hit.size >= 2;
}
function foeStruck(e, M) {
  const heavy = !!(attack && attack.heavy),
    from = direction(e.p, player);
  // A Watchman's raised shield, facing the cut, takes a light one; a heavy breaks his guard.
  const shielded = e.D.shield && e.guardUp > 0.6 && !e.move && e.state !== "stagger" && Math.cos(from - e.yaw) > 0.45 && Math.random() < e.D.shield;
  if (shielded && !heavy) {
    e.guardJolt = 0.35;
    e.hp -= M.damage * 0.2 * mightMul();
    if (e.hp <= 0) return foeDie(e);
    sfxBlock(0.5);
    sparks(e.p.clone().add(vec(Math.sin(e.yaw) * 0.45, 1.25, Math.cos(e.yaw) * 0.45)), vec(-Math.sin(from), 0.3, -Math.cos(from)), 0.6);
    freezeHit(0.05);
    if (attack) attack.deflect = { at: attack.time, across: 1 };
    event("foe " + e.id + " blocked");
    return;
  }
  const exposed = foeExposed(e) || shielded;
  const damage = (exposed ? M.opening : M.damage) * mightMul();
  e.hp -= damage;
  const at = e.p.clone();
  at.y += e.D.low ? 0.55 : 1.2;
  const toward = vec(player.x - e.p.x, 0, player.z - e.p.z).normalize();
  freezeHit((exposed ? 0.08 : 0.05) + (heavy ? 0.025 : 0));
  sfxSlash(exposed, heavy);
  bloodSpray(at, toward, exposed ? 0.9 : 0.45);
  if (exposed) cameraKick(direction(player, e.p) + Math.PI, 0.03);
  if (e.state !== "fight" && e.state !== "attack" && e.state !== "stagger") foeWake(e);
  e.lastSeen = elapsed;
  event("foe " + e.id + (exposed ? " opening" : " hit") + " hp " + Math.max(0, e.hp).toFixed(0));
  if (e.hp <= 0) return foeDie(e);
  const armored = e.move && e.move.M.armor && e.move.t > e.move.M.armor[0] && e.move.t < e.move.M.armor[1] && !heavy;
  if (armored) return;
  if (e.move) e.token = false;
  e.move = null;
  e.state = "stagger";
  e.t = 0;
  e.flinch = shielded ? 1.0 : e.D.flinch + (heavy ? 0.25 : 0);
  e.flinchFrom = from;
}
function foeDie(e) {
  e.state = "dead";
  e.dead = 0;
  e.move = null;
  e.token = false;
  e.deadFrom = direction(e.p, player);
  if (foeLock === e) foeLock = null;
  gainRunes(e.D.runes, e.D.name);
  sound(70, 0.6, "sine", 0.06, 40);
  event("foe " + e.id + " dead");
}

// ---- lock-on ----
function foeLockable(e) {
  return e.state !== "dead" && e.state !== "perched" && e.state !== "hidden" && e.f && e.f.rig.visible && flatDist(player, e.p) < 14 && Math.abs(e.p.y - player.y) < 4 && foeCanSee(e, player);
}
// Q in the zone: the foe nearest the middle of the view, weighted by distance; again to let go.
function foeToggleLock() {
  if (foeLock) {
    foeLock = null;
    locked = false;
    return;
  }
  let best = null,
    score = 1e9;
  const look = cameraYaw + Math.PI;
  for (const e of FOES) {
    if (!foeLockable(e)) continue;
    const off = Math.abs(Math.atan2(Math.sin(direction(player, e.p) - look), Math.cos(direction(player, e.p) - look)));
    const s = off * 6 + flatDist(player, e.p);
    if (off < 1.4 && s < score) (score = s), (best = e);
  }
  foeLock = best;
  locked = !!best;
  if (!best) announce("Nothing to focus on", 1);
}
// What the camera and the officer face while locked: Iven in the duel, else the foe held.
function lockTarget() {
  if (phase === "duel") return keeper;
  return foeLock ? foeLock.p : null;
}
// Fighting stance (run speed, combat stamina) while a foe is held or a fight is on near him.
function foeFighting() {
  return !!foeLock || FOES.some((e) => e.active && (e.state === "fight" || e.state === "attack") && flatDist(e.p, player) < 10);
}

// ---- the brain, every update ----
function foesUpdate(dt) {
  if (!ZONE.inside && !FOES.some((e) => e.state === "fight" || e.state === "attack")) {
    foeShotsUpdate(dt);
    return;
  }
  // The player's trail (for chasing round corners).
  const tl = foeTrail[foeTrail.length - 1];
  if (!tl || tl.distanceTo(player) > 0.9) {
    foeTrail.push(player.clone());
    if (foeTrail.length > 40) foeTrail.shift();
  }
  let melee = 0,
    ranged = 0;
  for (const e of FOES) if (e.token) e.D.ranged && e.move && e.move.M.throw ? ranged++ : melee++;
  const shown = (r) => !ZONE.rooms[r] || ZONE.rooms[r].visible;
  for (const e of FOES) {
    const live = shown(e.room) || e.state === "fight" || e.state === "attack" || e.state === "stagger";
    e.active = live;
    if (!live) continue;
    e.t += dt;
    const d = flatDist(e.p, player);
    switch (e.state) {
      case "dead":
        e.dead += dt;
        break;
      case "perched":
        if (d < 4.6 && player.y > e.p.y - 1 && player.y < e.p.y + 1.5) {
          e.state = "drop";
          e.t = 0;
          e.f && (e.f.rig.visible = true);
          sound(300, 0.25, "sawtooth", 0.03, 120);
        }
        break;
      case "drop":
        if (e.t > 0.95) (e.state = "fight"), (e.cool = 0.2), foeWake(e);
        break;
      case "hidden":
        if (d < 4 && Math.abs(player.y - e.p.y) < 1.6 && foeCanSee(e, player)) foeWake(e);
        break;
      case "burst":
        e.yaw = turn(e.yaw, direction(e.p, player), dt * 10);
        if (e.t > 0.35) {
          e.state = "fight";
          e.cool = 0;
        }
        break;
      case "asleep":
        if ((d < 3.2 && Math.abs(player.y - e.p.y) < 1.6) || (PROG.zone && PROG.zone.taken.includes("F1") && d < 7)) foeWake(e);
        break;
      case "rise":
        if (e.t > 1.3) (e.state = "fight"), (e.cool = 0.3);
        break;
      case "idle": {
        if ((e.think -= dt) <= 0) {
          e.think = FOE.think;
          if (foeNotices(e)) {
            foeWake(e);
            break;
          }
        }
        if (e.patrol) {
          const goal = e.patrol[e.patrolI % e.patrol.length];
          e.speed = foeWalk(e, goal, e.D.walk * 0.75, dt);
          if (flatDist(e.p, goal) < 0.3) e.patrolI++;
        } else {
          e.speed = 0;
          e.yaw = turn(e.yaw, e.homeYaw, dt * 2);
        }
        break;
      }
      case "alert":
        e.yaw = turn(e.yaw, direction(e.p, player), dt * 6);
        if (e.t > 0.45) e.state = "fight";
        break;
      case "stagger":
        e.flinch -= dt;
        if (e.flinch <= 0) (e.state = "fight"), (e.cool = Math.min(e.cool, 0.25));
        break;
      case "attack":
        foeAttackUpdate(e, dt);
        break;
      case "return": {
        e.speed = foeWalk(e, e.home, e.D.walk, dt);
        e.hp = Math.min(e.D.hp, e.hp + dt * 4);
        if ((e.think -= dt) <= 0) {
          e.think = FOE.think;
          if (foeNotices(e)) foeWake(e);
        }
        if (flatDist(e.p, e.home) < 0.4) (e.state = "idle"), (e.hp = e.D.hp), (e.alerted = false), (e.patrolI = 0);
        break;
      }
      case "fight": {
        const D = e.D;
        if (hp <= 0 || mode !== "play") {
          e.speed = 0;
          break;
        }
        if ((e.think -= dt) <= 0) {
          e.think = FOE.think;
          if (foeCanSee(e, player) && Math.abs(player.y - e.p.y) < (D.ranged ? 8 : 3)) e.lastSeen = elapsed;
        }
        if (elapsed - e.lastSeen > FOE.lose || e.p.distanceTo(e.home) > FOE.leash) {
          e.state = "return";
          e.token = false;
          if (foeLock === e) (foeLock = null), (locked = false);
          break;
        }
        e.cool -= dt;
        const toP = direction(e.p, player);
        const sees = foeCanSee(e, player) && Math.abs(player.y - e.p.y) < 1.6;
        // Attack when in range, rested and a token is free.
        if (e.cool <= 0 && sees && Math.abs(Math.atan2(Math.sin(toP - e.yaw), Math.cos(toP - e.yaw))) < 0.7) {
          const k = foePickMove(e, d);
          const isThrow = k && FOE_MOVES[k].throw;
          if (k && (isThrow ? ranged < FOE.rangedTokens : melee < FOE.tokens || k === "panic")) {
            e.token = true;
            isThrow ? ranged++ : melee++;
            foeStartMove(e, k);
            e.speed = 0;
            break;
          }
        }
        const ready = e.cool <= 0 && melee < FOE.tokens && !D.ranged;
        // Thrower with a line of sight but on another floor (a gallery): hold the perch and throw.
        if (D.ranged && Math.abs(player.y - e.p.y) > 1.6) {
          e.yaw = turn(e.yaw, toP, dt * D.turn);
          e.speed = 0;
          if (e.cool <= 0 && foeCanSee(e, player) && ranged < FOE.rangedTokens && d < 17) {
            e.token = true;
            ranged++;
            foeStartMove(e, "lob");
          }
          break;
        }
        const [near, far] = D.keep;
        const goal = foeGoal(e);
        e.guardUp = D.shield ? Math.min(1, e.guardUp + dt * 3) : 0;
        if (!goal) {
          e.speed = 0;
          break;
        }
        if (ready && goal === player && d > 1.2) {
          // Rested and a token is free: step in to striking distance.
          e.speed = foeWalk(e, goal, D.walk * 1.5, dt);
        } else if (goal !== player || d > far) {
          // Close in (run when far, walk when near).
          e.speed = foeWalk(e, goal, d > far + 3 ? D.run : D.walk * 1.25, dt);
          e.guardUp = d > far + 3 ? 0 : e.guardUp;
        } else if (d < near && !D.ranged) {
          // Too close and waiting: give a little ground.
          e.yaw = turn(e.yaw, toP, dt * D.turn);
          foeStep(e, -Math.sin(toP) * D.walk * 0.6 * dt, -Math.cos(toP) * D.walk * 0.6 * dt);
          e.speed = -D.walk * 0.6;
        } else if (d < near && D.ranged) {
          // A Thrower backs off to throwing range (or swings in panic: the move table handles it).
          e.yaw = turn(e.yaw, toP, dt * D.turn);
          foeStep(e, -Math.sin(toP) * D.walk * dt, -Math.cos(toP) * D.walk * dt);
          e.speed = -D.walk;
        } else {
          // Circle while waiting for an opening (and a token).
          e.yaw = turn(e.yaw, toP, dt * D.turn);
          const s = D.circle * dt;
          foeStep(e, Math.cos(toP) * s * e.side, -Math.sin(toP) * s * e.side);
          e.speed = D.circle;
          if (Math.random() < dt * 0.25) e.side *= -1;
        }
        break;
      }
    }
  }
  // Bodies don't overlap: each other, and the officer.
  for (const e of FOES) {
    if (!e.active || e.state === "dead" || e.state === "perched" || e.state === "hidden") continue;
    const r = e.D.r;
    const dp = flatDist(e.p, player),
      mp = r + FOE.playerR;
    if (dp < mp && dp > 1e-4 && Math.abs(e.p.y - player.y) < 1.5 && hp > 0) {
      const k = (mp - dp) / dp;
      foeStep(e, (e.p.x - player.x) * k * 0.7, (e.p.z - player.z) * k * 0.7);
      blockMove(player, vec((player.x - e.p.x) * k * 0.3, 0, (player.z - e.p.z) * k * 0.3));
    }
    for (const o of FOES) {
      if (o === e || !o.active || o.state === "dead" || o.state === "perched" || o.state === "hidden") continue;
      const dd = flatDist(e.p, o.p),
        m = r + o.D.r;
      if (dd < m && dd > 1e-4 && Math.abs(e.p.y - o.p.y) < 1.5) {
        const k = ((m - dd) / dd) * 0.5;
        foeStep(e, (e.p.x - o.p.x) * k, (e.p.z - o.p.z) * k);
      }
    }
  }
  if (foeLock && !foeLockable(foeLock)) {
    foeLock = null;
    locked = false;
  }
  foeShotsUpdate(dt);
}
foesReset();
