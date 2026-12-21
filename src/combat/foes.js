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
  shout: 15, // m an alarm carries to idle foes (0.51.1)
  shoutSleep: 8,
};
const FOE_TYPES = {
  // react: s late it sees what the officer does (Iven 0.18). evade: chance to step out of a swing it reads;
  // counter: chance to strike out of the evade / a block. caution: HP share below which it turns careful.
  W: { name: "Watchman", hp: 25, runes: 30, r: 0.4, walk: 1.35, run: 3.4, turn: 5, sight: 11, cone: 0.15, hear: 6,
    keep: [2.0, 3.2], circle: 0.85, shield: 0.7, flinch: 0.5, rest: [1.1, 2.2], react: 0.32, evade: 0.07, counter: 0.35, soldier: true, retreat: 0.15, drinkReach: 3.5, runPast: 8,
    caution: 0.35, slot: "front", temp: 0.32,
    moves: ["combo", "overhead", "thrust", "bash", "kick", "lunge", "sweep", "charge", "feint", "rising", "counter", "backstep", "sidestep"] },
  C: { name: "Crawler", hp: 15, runes: 20, r: 0.42, walk: 1.7, run: 4.6, turn: 9, sight: 8, cone: 0.25, hear: 5,
    keep: [2.6, 4.2], circle: 2.2, shield: 0, flinch: 0.55, rest: [0.5, 1.2], react: 0.24, evade: 0.3, counter: 0.45,
    caution: 0.4, slot: "back", temp: 0.35, low: true,
    moves: ["pounce", "flurry", "bite", "leap", "rake", "snap", "skitter", "hop"] },
  T: { name: "Cinder Thrower", hp: 15, runes: 45, r: 0.36, walk: 1.4, run: 2.8, turn: 6, sight: 16, cone: 0.1, hear: 6,
    keep: [7, 11], circle: 1.0, shield: 0, flinch: 0.5, rest: [0.9, 1.9], react: 0.3, evade: 0.3, counter: 0.4, soldier: true, retreat: 0.2,
    caution: 0.5, slot: "far", temp: 0.25, ranged: true,
    moves: ["lob", "flick", "scatter", "fan", "fireline", "flare", "panic", "knife", "backstep"] },
  // The Gaoler (0.50.0, plan: project files enemy-revamp/plan.md section 4): a 2.1 m brute with an iron hook on ~4 m of
  // chain (foe-gaoler.js). Miniboss: Iven's reads with fewer chains, longer recoveries, no phase two (a chain spin
  // below 40%). Poise: flinches only on a heavy or a third cut inside 2.5 s. Stays dead (PROG.zone.gaoler / gaoler5).
  G: { name: "Gaoler", hp: 130, runes: 250, r: 0.62, walk: 0.85, run: 2.3, turn: 2.4, sight: 14, cone: 0.1, hear: 9,
    keep: [2.8, 3.8], circle: 0.7, shield: 0, flinch: 0.45, rest: [0.7, 1.3], footStep: 0.3, react: 0.3, evade: 0.08, counter: 0.3,
    caution: 0, slot: "front", temp: 0.3, heavy: 1.6, poise: 3, boss: true, // rest set below
    moves: ["gslam", "gsweep", "gcast", "gswing", "gdrag", "gbarge", "gspin", "gstep"],
    ans: {
      evade: "gstep",
      ready: 2.6,
      turtleAt: 4.5,
      flask: ["gcast", "gslam", "gswing", "gdrag"],
      counter: (d) => (d < 2.2 ? "gbarge" : d < 4.4 ? "gswing" : d < 8 ? "gcast" : null),
      whiff: (d) => (d < 2.2 ? "gbarge" : d < 3.2 ? "gslam" : "gswing"),
      turtle: (d) => (d < 2.2 ? "gbarge" : "gcast"),
      back: (d) => (d < 3.2 ? "gsweep" : d < 7 ? "gdrag" : null),
    } },
};
// Attacks. hits: [t0, t1, damage, blow type (shield cost / flinch size), reach (m from centre), arc (cos)];
// step: [t0, t1, metres, side] (side: 0 forward/back, +-1 sideways); track: turns toward you until this time;
// range: [min, max] distance to pick it; open: from this time on a cut lands as an opening; armor: [t0, t1] no
// flinch; evade: [t0, t1] the officer's blade can't find it (it's stepping clear); hold: [t, max] a held tell
// (the brain sets how long); throws: [{at, kind, spread}]; knock: a landed hit knocks the officer down;
// chain: moves it may flow into at `chainAt`. kind: what it is for (attack / evade / counter / gap).
// First-pass timings in the bible's pacing; Astra's frame-stepped references replace them.
const FOE_MOVES = {
  // Watchman
  combo: { dur: 2.05, track: 0.5, range: [0, 2.5], open: 1.45, hit: 0.62, kind: "attack",
    hits: [[0.62, 0.78, 13, "sweep", 2.05, 0.35], [1.2, 1.36, 13, "sweep", 2.05, 0.35]],
    step: [[0.42, 0.7, 0.85], [1.02, 1.24, 0.5]], track2: [0.95, 1.08], chain: ["thrust"], chainAt: 1.5 }, // Astra: ~0.5 BH step-in by the first cut
  overhead: { dur: 1.95, track: 0.72, range: [0, 2.4], open: 1.15, hit: 0.95, armor: [0.6, 1.1], kind: "attack", hold: [0.85, 0.8], holdMin: 0.3,
    hits: [[0.95, 1.08, 20, "slam", 2.2, 0.6]], step: [[0.72, 0.98, 0.6]] },
  thrust: { dur: 1.35, track: 0.4, range: [1.6, 3.1], open: 0.78, hit: 0.5, kind: "attack",
    hits: [[0.5, 0.62, 14, "cast", 2.9, 0.8]], step: [[0.38, 0.6, 0.85]] },
  bash: { dur: 1.2, track: 0.3, range: [0, 1.6], open: 0.62, hit: 0.36, kind: "attack", guardBreak: 1,
    hits: [[0.36, 0.5, 10, "bash", 1.45, 0.5]], step: [[0.25, 0.45, 0.8]], chain: ["combo", "thrust"], chainAt: 0.7 },
  kick: { dur: 1.0, track: 0.25, range: [0, 1.5], open: 0.5, hit: 0.3, kind: "attack", guardBreak: 1,
    hits: [[0.3, 0.42, 8, "kick", 1.4, 0.5]], step: [[0.2, 0.36, 0.55]], chain: ["overhead", "thrust"], chainAt: 0.55 },
  // Astra: the running attack is three beats, a low arrival, a ~0.3 s hold, then a late burst.
  lunge: { dur: 1.7, track: 0.5, range: [3.2, 8], open: 1.0, hit: 0.72, kind: "gap", hold: [0.56, 0.3], holdMin: 0.3,
    hits: [[0.72, 0.88, 16, "sweep", 2.1, 0.4]], step: [[0.1, 0.78, 4.6]] },
  counter: { dur: 1.05, track: 0.22, range: [0, 2.2], open: 0.62, hit: 0.28, kind: "counter",
    hits: [[0.28, 0.4, 14, "sweep", 2.1, 0.35]], step: [[0.15, 0.32, 0.45]] },
  backstep: { dur: 0.62, track: 0.05, range: [0, 0], open: 9, kind: "evade", evade: [0.02, 0.4], hits: [], step: [[0.02, 0.42, -2.0]] },
  // 0.48.2 variety (Reid: "a larger variety of attacks")
  // Sweep: a low flat cut across the whole front; sidestepping doesn't clear it, back off or roll.
  sweep: { dur: 1.75, track: 0.55, range: [0, 2.2], open: 1.05, hit: 0.78, kind: "attack",
    hits: [[0.78, 0.98, 14, "sweep", 2.25, -0.2]], step: [[0.6, 0.9, 0.4]] },
  // Shield charge: runs in behind the shield; breaks a guard and knocks him over if it lands.
  charge: { dur: 1.8, track: 0.75, range: [3.5, 9], open: 1.2, hit: 0.85, kind: "gap", guardBreak: 1, knock: 1, armor: [0.3, 1.0],
    hits: [[0.85, 1.05, 12, "bash", 1.5, 0.5]], step: [[0.25, 1.0, 5.2]] },
  // Feint: the overhead's wind-up, held, then a quick thrust under it instead.
  feint: { dur: 1.75, track: 0.95, range: [1.2, 2.6], open: 1.15, hit: 1.0, kind: "attack",
    hits: [[1.0, 1.12, 14, "cast", 2.8, 0.75]], step: [[0.85, 1.05, 0.7]] },
  // Rising cut: fast up from the guard, short reach; flows into the overhead.
  rising: { dur: 1.1, track: 0.25, range: [0, 2.0], open: 0.6, hit: 0.32, kind: "attack",
    hits: [[0.32, 0.44, 11, "sweep", 1.95, 0.45]], step: [[0.2, 0.38, 0.45]], chain: ["overhead"], chainAt: 0.62 },
  sidestep: { dur: 0.55, track: 0.05, range: [0, 0], open: 9, kind: "evade", evade: [0.02, 0.36], hits: [], step: [[0.02, 0.4, 1.7, 1]] },
  // Crawler
  pounce: { dur: 1.9, track: 0.42, range: [2.2, 6.2], open: 0.95, hit: 0.55, kind: "gap", knock: 1,
    hits: [[0.55, 0.86, 14, "leap", 1.05, 0.2]], step: [[0.45, 0.86, 3.8]], air: [0.48, 0.84, 0.55] },
  flurry: { dur: 1.55, track: 0.32, range: [0, 1.9], open: 1.05, hit: 0.42, kind: "attack", stopOnRoll: 1,
    hits: [[0.42, 0.52, 8, "cast", 1.35, 0.4], [0.68, 0.76, 7, "cast", 1.35, 0.4], [0.86, 0.94, 7, "cast", 1.35, 0.4]],
    step: [[0.3, 0.9, 1.1]] },
  bite: { dur: 0.85, track: 0.2, range: [0, 1.5], open: 0.5, hit: 0.24, kind: "attack",
    hits: [[0.24, 0.32, 8, "cast", 1.3, 0.45]], step: [[0.12, 0.28, 0.65]], chain: ["skitter", "hop"], chainAt: 0.45 },
  skitter: { dur: 0.45, track: 0, range: [0, 0], open: 9, kind: "evade", evade: [0.0, 0.34], hits: [], step: [[0.0, 0.38, 2.3, 1]] },
  hop: { dur: 0.5, track: 0, range: [0, 0], open: 9, kind: "evade", evade: [0.0, 0.36], hits: [], step: [[0.03, 0.4, -2.4]], air: [0.05, 0.4, 0.3] },
  // Leap: a high bound from far off, both claws on landing (wide), knocks him down.
  leap: { dur: 2.1, track: 0.62, range: [5, 9], open: 1.3, hit: 0.95, kind: "gap", knock: 1,
    hits: [[0.95, 1.15, 15, "leap", 1.5, -0.1]], step: [[0.4, 1.0, 6.6]], air: [0.4, 1.0, 1.4] },
  // Rake: scuttles across his front, claws trailing.
  rake: { dur: 1.2, track: 0.15, range: [0, 1.2], open: 0.85, hit: 0.35, kind: "attack",
    hits: [[0.35, 0.6, 9, "cast", 1.5, 0.1]], step: [[0.25, 0.65, 1.9, 1]] },
  // Ankle snap: very fast, low, short.
  snap: { dur: 0.7, track: 0.15, range: [0, 1.3], open: 0.42, hit: 0.18, kind: "attack",
    hits: [[0.18, 0.26, 6, "cast", 1.25, 0.4]], step: [[0.08, 0.22, 0.35]], chain: ["bite", "skitter"], chainAt: 0.36 },
  // Thrower
  lob: { dur: 1.6, track: 0.82, range: [3.5, 17], open: 1.0, hit: 0.85, kind: "ranged", hits: [], throws: [{ at: 0.85, kind: "lob" }] },
  flick: { dur: 1.0, track: 0.4, range: [2.5, 10], open: 0.6, hit: 0.42, kind: "ranged", hits: [], throws: [{ at: 0.42, kind: "flick" }] },
  scatter: { dur: 1.9, track: 1.0, range: [4, 13], open: 1.3, hit: 1.1, kind: "ranged", hits: [],
    throws: [{ at: 1.08, kind: "lob", spread: -0.38 }, { at: 1.14, kind: "lob", spread: 0 }, { at: 1.2, kind: "lob", spread: 0.38 }] },
  // Close-range fire (Astra T2): the hand stays high as you rush in and the blast goes off through a hit (armor).
  flare: { dur: 1.75, track: 0.5, range: [0, 2.8], open: 1.0, hit: 0.77, kind: "attack", flare: 1, armor: [0.2, 0.85],
    hits: [[0.77, 0.94, 12, "shoulder", 2.7, 0.3]] },
  // Fan: three quick flicks, left, centre, right.
  fan: { dur: 1.35, track: 0.5, range: [3, 9], open: 0.95, hit: 0.45, kind: "ranged", hits: [],
    throws: [{ at: 0.45, kind: "flick", spread: -0.22 }, { at: 0.62, kind: "flick", spread: 0 }, { at: 0.79, kind: "flick", spread: 0.22 }] },
  // Fire line: three pots short of him, a burning line across his approach.
  fireline: { dur: 1.8, track: 0.9, range: [5, 12], open: 1.25, hit: 1.0, kind: "ranged", hits: [],
    throws: [{ at: 0.98, kind: "lob", spread: -0.3, frac: 0.6 }, { at: 1.04, kind: "lob", spread: 0, frac: 0.55 }, { at: 1.1, kind: "lob", spread: 0.3, frac: 0.6 }] },
  // Knife: a quick belt-knife jab when he's on top of it.
  knife: { dur: 0.9, track: 0.2, range: [0, 1.6], open: 0.5, hit: 0.28, kind: "attack",
    hits: [[0.28, 0.38, 10, "cast", 1.5, 0.5]], step: [[0.18, 0.34, 0.6]], chain: ["backstep"], chainAt: 0.55 },
  panic: { dur: 1.25, track: 0.3, range: [0, 1.8], open: 0.68, hit: 0.42, kind: "attack",
    hits: [[0.42, 0.56, 14, "sweep", 1.6, 0.4]], step: [[0.3, 0.5, 0.65]] },
};
const CINDER = {
  lob: { dmg: 14, speed: 0, flight: [0.7, 0.045], radius: 1.2, fire: 2.6, fireR: 1.1, fireDps: 8 },
  flick: { dmg: 12, speed: 15, flight: null, radius: 0.7, fire: 0, fireR: 0, fireDps: 0 },
};
// The Gaoler's moves (times are final: Astra G1-G5 measured; no retime). hook: what the chain-hook does
// (foe-gaoler.js): "hand" = held as a mace, else it flies out on its own path.
Object.assign(FOE_MOVES, {
  // G1 heavy overhead: 1.2 s lift (knee up while the hook is still behind him), ~0.1 s fall, floor at 1.57, long crouch.
  gslam: { dur: 3.3, track: 1.0, range: [0, 3.2], open: 1.65, hit: 1.5, armor: [0.3, 1.6], kind: "attack", parry: false, hold: [1.1, 0.8],
    hits: [[1.42, 1.66, 32, "slam", 3.0, 0.5]], step: [[0.95, 1.5, 1.1]] },
  // G2 scoop then the wide return (arms stretched wide = the tell), 1.2 s apart.
  gsweep: { dur: 3.8, track: 1.0, track2: [2.25, 2.7], range: [0, 3.4], open: 3.15, hit: 1.75, kind: "attack", parry: true,
    hits: [[1.7, 1.95, 18, "sweep", 3.0, 0.2], [2.88, 3.12, 24, "sweep", 3.2, -0.3]], step: [[1.2, 1.75, 0.9], [2.5, 2.95, 0.5]],
    chain: ["gbarge", "gslam"], chainAt: 3.3 },
  // G3/G4 chain cast and pull: release 0.4, catch 0.53, taut, yank 1.13, arrives 1.47, follow-up strike 1.53.
  gcast: { dur: 2.3, track: 0.38, range: [3.8, 8], open: 1.75, hit: 0.53, kind: "gap", parry: true, hook: "cast", by: ["hook", "armR"],
    hits: [[1.47, 1.64, 16, "sweep", 2.0, 0.3]] },
  // Hook swing: chain let out, one flat circle at ~3.6 m (roll into him).
  gswing: { dur: 2.6, track: 0.62, range: [2.2, 4.4], open: 1.85, hit: 1.15, kind: "attack", parry: true, hook: "swing", by: ["hook", "chain"],
    hits: [[1.0, 1.6, 20, "sweep", 4.4, -1]] },
  // Hook drag: thrown past him, dragged back along the floor; it hits on the way back (from behind).
  // Astra G7: ~0.33 s in flight, folded until the line is taut, a fast haul, upright ~0.7 s after it starts.
  gdrag: { dur: 2.7, track: 0.42, range: [2.6, 7.5], open: 2.0, hit: 1.5, kind: "attack", parry: false, hook: "drag",
    hits: [[1.3, 1.85, 16, "sweep", 8, -1]] },
  // Shoulder barge: close guard breaker.
  gbarge: { dur: 1.9, track: 0.45, range: [0, 2.2], open: 1.1, hit: 0.75, kind: "attack", parry: false, guardBreak: 1, by: ["body"],
    hits: [[0.66, 0.88, 14, "bash", 2.0, 0.4]], step: [[0.42, 0.86, 1.4]], chain: ["gslam", "gsweep"], chainAt: 1.05 },
  // Chain spin (below 40%), Astra G8/G8F: a turn every 0.30 s while walking in (~1.4 m/s), the loop breaks open at
  // 2.6, one wide arm-length arc, a lift, and the slam lands ~1.1 s after the break; ~1.25 s to stand again.
  gspin: { dur: 5.1, track: 3.2, range: [0, 6.5], open: 3.9, hit: 1.0, kind: "attack", parry: false, hook: "spin", below: 0.4, walkIn: true, by: ["hook", "chain"],
    hits: [[0.9, 1.5, 10, "sweep", 4, -1], [1.5, 2.1, 10, "sweep", 4, -1], [2.1, 2.6, 10, "sweep", 4, -1], [3.62, 3.84, 24, "slam", 3.0, 0.5]],
    step: [[0.6, 2.6, 2.9], [3.0, 3.5, 0.5]] },
  gstep: { dur: 0.95, track: 0.1, range: [0, 0], open: 9, kind: "evade", evade: [0.1, 0.5], hits: [], step: [[0.1, 0.7, -1.4]] },
});
for (const k in FOE_MOVES) FOE_MOVES[k].key = k;
// Shield costs of their blows (shield.js): a kick or a bash breaks a guard unless he has the stamina for it.
Object.assign(SHIELD.cost, { kick: 62, bash: 48 });
LARGE_BLOWS.kick = 1;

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
// ---- entrance staging (art thread 0.48.0, ZONE1.staging [id, foe, kind, X, Y, Z, yawDeg, extra]) ----
// Where each foe waits and what it is busy with, so nobody is found standing frozen. Busy kinds hold a pose at
// their prop (foe-anim.js FOE_BUSY); breaches, water and coffins are hiding places; beams are perches.
const FOE_BUSY_KINDS = new Set(["table", "brazier", "grindstone", "altar_kneel", "seat", "niche", "door"]);
for (const [, fid, kind, X, Y, Z, yawDeg, extra] of ZONE1.staging || []) {
  const e = FOES.find((o) => o.id === fid);
  if (!e) continue;
  const a = (yawDeg * Math.PI) / 180;
  e.stage = kind;
  e.home = foeP(X, Y, Z);
  e.p.copy(e.home);
  e.homeYaw = e.yaw = Math.atan2(Math.cos(a), Math.sin(a));
  if (FOE_BUSY_KINDS.has(kind) && e.role !== "sleeper") e.busy = kind;
  if (kind === "crawlspace" || kind === "hole_wall") e.burstFrom = foeP(extra[0] + extra[2] * 0.45, extra[1] + extra[3] * 0.45, Z);
  if (kind === "water") e.burstDepth = extra || 0.9;
  if (kind === "coffin") {
    // Lying in the box (Z is its bed); climbs out over the near side, whichever way he comes from.
    e.coffinYaw = e.homeYaw;
    e.home.y -= 0.35; // the post he guards once out
    e.bed = e.home.clone(); // 0.52.0: home moves to where he climbed out, so he never walks back into the box
  }
  if (kind === "beam") e.perchY = Math.max(1.5, extra - Z);
  if (kind === "perch") e.perchBack = foeP(extra[0], extra[1], Z);
  if (kind === "door") e.door = extra[0];
}
// A guard behind a closed door can't see through it; opening it brings him (and his pair) straight at you.
function foeDoorOpened(id) {
  for (const e of FOES) if (e.door === id && e.state === "idle") (e.lastSeen = elapsed), foeWake(e);
}
const FOE_BURST = { breach: 0.55, water: 0.7, coffin: 0.85, plain: 0.35 };
const foeBurstKind = (e) => (e.burstFrom ? "breach" : e.burstDepth ? "water" : e.coffinYaw !== undefined ? "coffin" : "plain");

// ---- respawn: everything back at its post (on rest, death and a new game) ----
function foesReset() {
  for (const e of FOES) {
    if (e.bed) e.home.copy(e.bed);
    e.p.copy(e.home);
    if (e.coffinYaw !== undefined) e.p.y += 0.35;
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
    Object.assign(e, { fled: false, fleeing: false, cuts: [], pending: null, counterNext: false, idleGoal: null, busyW: e.busy ? 1 : 0, burstFx: false, coffinOut: null, handled: {}, retreated: false, alerted: false, strafe: 0, wakeAt: 0, shouter: false, readNext: 0, drift: 0, driftT: 0, menaceAt: 0, nextMove: null });
    e.react = null;
    e.gsta = undefined;
    e.ragdoll = false;
    e.tracked = false;
    if (e.f && typeof collapseStop === "function") collapseStop(e.f);
    if (e.f) {
      e.f.rig.visible = e.state !== "perched";
      e.f.rig.position.copy(e.p);
    }
  }
  if (typeof gaolerReset === "function") gaolerReset(); // a felled Gaoler stays down; the fog lifts (foe-gaoler.js)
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
  // Low props (tables, coffins, benches: the art pass's ZONE1.blocks) block feet, not eyes.
  const segs = foeSegsAt(e).filter((s) => !s.prop || s.z1 - s.z0 > 1.7);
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
    e.shouter = e.D.soldier && was !== e.state; // the one who saw you shouts and points (foe-anim.js alertPoint)
    if (e.D.soldier) foeShout(e);
    else sound(e.type === "C" ? 420 : 150, 0.35, "sawtooth", 0.03, e.type === "C" ? 760 : 110);
  }
  for (const o of FOES) {
    if (o === e || o.state === "dead" || o.state === "perched") continue;
    if (o.room === e.room && o.state === "idle" && o.p.distanceTo(e.p) < FOE.wakeRadius) foeWake(o, true);
    // The shout carries (Gatefront): anyone idle within FOE.shout m on this level turns out about a second later;
    // a sleeper only if it is close.
    else if (e.D.soldier && !o.D.boss && Math.abs(o.p.y - e.p.y) < 3 && !o.wakeAt && (o.room === e.room || foeCanSee(o, e.p))) {
      const dd = o.p.distanceTo(e.p);
      if (((o.state === "idle" || o.state === "return") && dd < FOE.shout) || (o.state === "asleep" && dd < FOE.shoutSleep)) o.wakeAt = elapsed + 0.8 + Math.random() * 0.45;
    }
  }
}
// "There!": a rising shout (a voice is the lore thread's; this is a synth bark) and the clang of a shield.
function foeShout(e) {
  const vol = clamp(1 - flatDist(e.p, player) / 25, 0.2, 1);
  sound(190, 0.32, "sawtooth", 0.05 * vol, 260);
  setTimeout(() => sound(250, 0.22, "sawtooth", 0.04 * vol, 170), 170);
}

// ---- movement ----
// Is a body (0.5 m) at this game spot inside one of the art pass's prop blocks?
function foeInBlock(x, z, y) {
  const X = x, Y = z - ZONE.oy, Z = y - ZONE.oz, r = 0.5;
  return (ZONE1.blocks || []).some(([x0, x1, y0, y1, bz, h]) => Math.abs(bz - Z) < 1.2 && X > x0 - r && X < x1 + r && Y > y0 - r && Y < y1 + r);
}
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
// Start a move. opts: { hold: s of held tell, side: +-1 for sidesteps, aim: a point to throw at }.
function foeStartMove(e, k, opts = {}) {
  const M = FOE_MOVES[k];
  e.move = { k, M, t: 0, hits: new Set(), thrown: new Set(), hold: opts.hold || 0, held: 0, side: opts.side || e.side, aim: opts.aim || null, landed: false };
  e.state = "attack";
  e.guardUp = 0;
  e.lastMove = k;
  if (M.kind !== "evade") event("foe " + e.id + " " + k + (opts.hold ? " hold " + opts.hold.toFixed(2) : ""));
  e.effortDone = false;
}
function foeAttackUpdate(e, dt) {
  const m = e.move,
    M = m.M;
  // A held tell: time stops at the hold mark for m.hold seconds (the body keeps tracking, see foe-anim.js).
  if (M.hold && m.hold > 0 && m.t >= M.hold[0] && m.held < m.hold) {
    m.held += dt;
    e.yaw = turn(e.yaw, direction(e.p, player), dt * 3);
    return;
  }
  const t0 = m.t;
  m.t += dt;
  const toP = direction(e.p, player);
  // Commitment (foe-react.js FOE_COMMIT): full tracking through ~40% of the wind-up, then at most 90 deg/s, so the
  // swing goes where it was aimed. The Gaoler keeps his measured tracking.
  const commitAt = FOE_COMMIT.on && !e.D.boss ? Math.min(M.track, (M.hit || M.track) * FOE_COMMIT.at) : M.track;
  if (m.t < commitAt || (M.track2 && m.t > M.track2[0] && m.t < M.track2[1])) e.yaw = turn(e.yaw, toP, dt * (m.t < M.track * 0.6 ? 6 : 3));
  else if (m.t < M.track) e.yaw = turn(e.yaw, toP, dt * FOE_COMMIT.cap);
  for (const [a, b, dist, side] of M.step || []) {
    const u0 = clamp((t0 - a) / (b - a), 0, 1),
      u1 = clamp((m.t - a) / (b - a), 0, 1);
    if (u1 > u0) {
      let s = dist * (ease(u1) - ease(u0));
      // Never step through the officer.
      if (s > 0 && !side && flatDist(e.p, player) < e.D.r + FOE.playerR + 0.15) s = 0;
      const y = e.yaw + (side ? (m.side * Math.PI) / 2 : 0);
      foeStep(e, Math.sin(y) * s, Math.cos(y) * s);
    }
  }
  const drive = (M.hit || (M.throws && M.throws[0].at) || 0) - 0.18;
  if (!e.effortDone && M.kind !== "evade" && m.t >= drive) (e.effortDone = true), foeSfxEffort(e, M.hits.some((h) => h[2] >= 16));
  if (M.hook) gaolerHookMove(e, m, t0, dt); // the chain-hook's own flight, catch and pull (foe-gaoler.js)
  if (M.update) M.update(e, m, t0, dt); // a move's own logic (the Gaoler's grab and snare, foe-gaoler-motion.js)
  // A flurry stops when he rolls away from it (Carrion Crow pecks stop short too).
  if (M.stopOnRoll && roll > 0 && m.t > M.hits[0][1] && m.t < M.hits[M.hits.length - 1][0]) m.t = Math.max(m.t, M.open);
  if (M.key === "gcast" && m.finish === undefined) m.finish = gaolerFinishPick(e); // foe-gaoler-moves.js
  const FIN = M.key === "gcast" ? GAOLER_FINISH[m.finish] : null;
  M.hits.forEach(([a, b, dmg, type, reach, arc], i) => {
    if (FIN && FIN.at) (b = FIN.at + b - a), (a = FIN.at); // the throw lands later: he holds him first
    if (e.move !== m || m.hits.has(i) || m.t < a || t0 > b) return; // (a parry ends the move: parry.js)
    if (FIN) (dmg = FIN.dmg), (type = FIN.type);
    // The posed weapon has to meet him (foe-strike.js); the reach/arc cone only when it wasn't posed lately.
    let touch = FIN && FIN.at && gaolerHooked() ? true : foeStrikeContact(e);
    if (FIN && FIN.lift) player.y = e.p.y; // hurled down out of his fists
    if (touch === null) {
      const d = flatDist(e.p, player),
        dy = Math.abs(player.y - e.p.y);
      touch = dy < 1.4 && d < reach + FOE.playerR * 0.5 && Math.cos(direction(e.p, player) - e.yaw) > arc;
    }
    if (touch) {
      m.hits.add(i);
      const r = injure(dmg, type, e.p, e);
      if (r) m.landed = true;
      if (r === "hit" && (M.knock || (FIN && FIN.knock)) && hp > 0) knockPlayer(FIN && FIN.over ? player.clone().multiplyScalar(2).sub(e.p) : e.p);
      if (r && FIN && FIN.then) e.nextMove = FIN.then; // the trip: the slam follows
      foeBrainLanded(e, r);
    }
  });
  if (e.move !== m) return; // turned by a parry (parry.js): he reels instead
  if (M.flare && !m.flared && m.t >= M.hit) {
    m.flared = true;
    const at = e.p.clone().add(vec(Math.sin(e.yaw) * 0.6, 1.3, Math.cos(e.yaw) * 0.6));
    sparks(at, vec(Math.sin(e.yaw), 0.2, Math.cos(e.yaw)), 1.4);
    // The blast fills the lane (T2): a burst of real fire a stride ahead and a tongue of flame toward him.
    for (let i = 1; i <= 3; i++) flameBurst(e.p.clone().add(vec(Math.sin(e.yaw) * 0.7 * i, 1.0 - 0.15 * i, Math.cos(e.yaw) * 0.7 * i)), 0.7 + 0.15 * i);
    sound(120, 0.4, "sawtooth", 0.05, 60);
  }
  for (const [i, T0] of (M.throws || []).entries()) {
    if (m.thrown.has(i) || m.t < T0.at) continue;
    m.thrown.add(i);
    let aim = m.aim;
    if (T0.frac) aim = e.p.clone().lerp(m.aim || player.clone().addScaledVector(travelVelocity, 0.35), T0.frac);
    foeThrow(e, T0.kind, T0.spread || 0, aim);
  }
  // Flow into a follow-up when the brain wants one.
  if (M.chain && !m.chained && m.t >= M.chainAt) {
    m.chained = true;
    const next = foeBrainChain(e, M);
    if (next) return foeStartMove(e, next);
  }
  if (m.t >= M.dur) {
    e.move = null;
    e.state = "fight";
    e.cool = e.D.rest[0] + Math.random() * (e.D.rest[1] - e.D.rest[0]);
    e.token = false;
    foeBrainMoveEnded(e, M, m);
  }
}
// Is this foe open for an opening cut right now? (recovering after its swing, or staggered)
function foeExposed(e) {
  return (e.move && e.move.t >= e.move.M.open && e.move.M.kind !== "evade") || foeReactOpen(e);
}
// Stepping clear of a cut (an evade's early part): the blade finds nothing.
function foeEvading(e) {
  const m = e.move;
  return !!(m && m.M.evade && m.t >= m.M.evade[0] && m.t <= m.M.evade[1]);
}

// ---- cinder pots ----
const foeShotGeo = new T.SphereGeometry(0.11, 10, 8),
  foeShotMat = new T.MeshBasicMaterial({ color: 0xffa040 }),
  foeFireMat = new T.MeshBasicMaterial({ color: 0xff7a20, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false }),
  foeFireGeo = new T.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
foeShotMat.visible = false; // the pot in flight is drawn as fire (flames.js); the mesh only carries its position
const foeShotPool = Array.from({ length: 6 }, () => {
  const m = new T.Mesh(foeShotGeo, foeShotMat);
  m.visible = false;
  scene.add(m);
  return m;
});
const foeShots = [],
  foeFires = [];
function foeThrow(e, kind, spread = 0, aimAt = null) {
  const C = CINDER[kind],
    mesh = foeShotPool.find((m) => !m.visible);
  if (!mesh) return;
  const from = e.p.clone().add(vec(Math.sin(e.yaw) * 0.3 - Math.cos(e.yaw) * 0.25, 1.75, Math.cos(e.yaw) * 0.3 + Math.sin(e.yaw) * 0.25));
  // Aim where he'll be: a little lead on his travel, or where the brain says (the end of his roll).
  const aim = aimAt ? aimAt.clone() : player.clone().addScaledVector(travelVelocity, 0.35);
  if (spread) {
    const dx = aim.x - e.p.x, dz = aim.z - e.p.z, c = Math.cos(spread), sn = Math.sin(spread);
    aim.x = e.p.x + dx * c + dz * sn;
    aim.z = e.p.z - dx * sn + dz * c;
  }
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
// The lit pot in a Thrower's hand from the light-up (Astra T1: ~0.17 s) until it leaves the hand.
function foePotFlame(e, dt) {
  const m = e.move;
  if (!m || !m.M.throws || !e.f || !e.f.foePot || !e.f.rig.visible || m.t < 0.17 || m.thrown.size >= m.M.throws.length) return;
  const at = e.f.foePot.getWorldPosition(new T.Vector3());
  if (Math.random() < dt * 45) flameEmit("flame", at.clone().add(vec((Math.random() - 0.5) * 0.06, 0.04, (Math.random() - 0.5) * 0.06)), vec(0, 0.7, 0), 0.1 + Math.random() * 0.07, 0.25);
  if (Math.random() < dt * 6) flameEmit("ember", at, vec((Math.random() - 0.5), 1 + Math.random(), (Math.random() - 0.5)), 0.03, 0.5);
}
function foeShotsUpdate(dt) {
  for (let i = foeShots.length - 1; i >= 0; i--) {
    const s = foeShots[i],
      p = s.mesh.position,
      before = p.clone();
    s.v.y -= (s.kind === "lob" ? 9.8 : 2) * dt;
    p.addScaledVector(s.v, dt);
    s.life -= dt;
    flameBall(p, s.v, dt); // a burning pot trailing flame (flames.js)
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
    flameBurst(p.clone(), s.C.fire ? 1.2 : 0.8);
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
    F.mesh.material.opacity = 0.16 + 0.08 * Math.sin(clock * 17 + i); // the glow under the flames
    if (F.t > 0.3) flamePatch(F.mesh.position, F.C.fireR, dt, 34 * Math.min(1, F.t / 0.8));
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
  flamesUpdate(dt); // every flame, ember and smoke puff (flames.js)
}

// ---- the player's sword (sword.js resolveHit hands over here in the zone) ----
function foesResolveHit(M) {
  if (!attack) return false;
  const hit = attack.foeHits || (attack.foeHits = new Set());
  const face = knight.rig.rotation.y,
    candidates = FOES.filter((e) => {
      if (e.state === "dead" || e.state === "perched" || !e.f || !e.f.rig.visible || hit.has(e) || foeEvading(e)) return false;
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
// A parry turned his blow (parry.js): he reels back; the third breaks his stance and he goes to a knee.
function foeParried(e, broken) {
  if (e.move) e.token = false;
  e.move = null;
  e.state = "stagger";
  e.t = 0;
  e.reel = broken ? "broken" : "parried";
  e.flinch = broken ? PARRY.open + PARRY.rise : PARRY.recoil;
  e.flinchFrom = direction(e.p, player);
  e.reelPushed = 0;
  e.lastSeen = elapsed;
}
function foeStruck(e, M) {
  if (e.reel === "impaled") return; // on the officer's blade (the riposte deals its own damage)
  const heavy = !!(attack && attack.heavy),
    from = direction(e.p, player);
  // A Watchman's raised shield, facing the cut, takes a light one; a heavy breaks his guard.
  const shielded = e.D.shield && e.guardUp > 0.6 && !e.move && e.state !== "stagger" && Math.cos(from - e.yaw) > 0.45 && Math.random() < e.D.shield;
  // The shield's stamina (foe-react.js): blocked cuts wear it down; empty, or a heavy, and the guard breaks.
  const guardBroke = shielded && (heavy || foeGuardSpend(e, FOE_SHIELD_STA.light * (attack && attack.move === "sprint" ? 1.5 : 1)));
  if (shielded && !guardBroke) {
    e.guardJolt = 0.35;
    e.hp -= M.damage * 0.2 * mightMul();
    if (e.hp <= 0) return foeDie(e);
    sfxBlock(0.5);
    sparks(e.p.clone().add(vec(Math.sin(e.yaw) * 0.45, 1.25, Math.cos(e.yaw) * 0.45)), vec(-Math.sin(from), 0.3, -Math.cos(from)), 0.6);
    freezeHit(0.05);
    if (attack) attack.deflect = { at: attack.time, across: 1 };
    event("foe " + e.id + " blocked");
    foeBrainBlocked(e);
    return;
  }
  const exposed = foeExposed(e);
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
  (e.cuts || (e.cuts = [])).push(elapsed);
  event("foe " + e.id + (exposed ? " opening" : " hit") + " hp " + Math.max(0, e.hp).toFixed(0));
  if (e.hp <= 0) return foeDie(e);
  const armored = e.move && e.move.M.armor && e.move.t > e.move.M.armor[0] && e.move.t < e.move.M.armor[1] && !heavy;
  if (armored) return;
  // Poise (the Gaoler): only a heavy or the poise-th cut inside 2.5 s makes him flinch.
  if (e.D.poise && !heavy && e.cuts.filter((t) => elapsed - t < 2.5).length < e.D.poise) return;
  e.reel = null; // parry.js reels end on a fresh cut
  const recent = e.cuts.filter((t) => elapsed - t < FOE_STUMBLE.within).length;
  const sprint = !!(attack && /^sprint/.test(attack.move));
  if (guardBroke) sfxBlock(1), sparks(e.p.clone().add(vec(Math.sin(e.yaw) * 0.45, 1.25, Math.cos(e.yaw) * 0.45)), vec(-Math.sin(from), 0.3, -Math.cos(from)), 1.2);
  foeReact(e, foeReactKind(e, { heavy, sprint, guardBroke, recent }), from);
}
function foeDie(e) {
  e.state = "dead";
  e.dead = 0;
  e.move = null;
  e.token = false;
  e.deadFrom = direction(e.p, player);
  e.react = null;
  e.ragdoll = foeCollapseStart(e); // the shared ragdoll (foe-react.js); else the keyed fall in foe-anim.js
  if (foeLock === e) (foeLock = null), lockFoeDied(); // lock-on.js: auto lock the next one
  gainRunes(e.D.runes, e.D.name);
  if (e.type === "G") gaolerDied(e); // stays dead, lifts the fog and the portcullis (foe-gaoler.js)
  sound(70, 0.6, "sine", 0.06, 40);
  event("foe " + e.id + " dead");
}

// ---- lock-on ----
function foeLockable(e, far = 14) {
  return e.state !== "dead" && e.state !== "perched" && e.state !== "hidden" && e.f && e.f.rig.visible && flatDist(player, e.p) < far && Math.abs(e.p.y - player.y) < 4 && foeCanSee(e, player);
}
// Q in the zone: the foe nearest the middle of the view, weighted by distance; again to let go.
function foeToggleLock(quiet) {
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
  if (!best && !quiet) announce("Nothing to focus on", 1);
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
  foeReads(); // what the officer is doing (foe-brain.js)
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
    const live = shown(e.room) || e.state === "fight" || e.state === "return" || e.state === "attack" || e.state === "stagger";
    e.active = live;
    if (!live) continue;
    e.t += dt;
    foeGuardUpdate(e, dt);
    if (e.wakeAt && elapsed >= e.wakeAt) {
      e.wakeAt = 0;
      if (e.state === "idle" || e.state === "return" || e.state === "asleep") foeWake(e, true), (e.lastSeen = elapsed);
    }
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
        if (e.t > 0.4 + Math.sqrt(e.perchY || 3.6) * 0.29) (e.state = "fight"), (e.cool = 0.2), foeWake(e);
        break;
      case "hidden":
        if (d < 4 && Math.abs(player.y - e.p.y) < 1.6 && foeCanSee(e, player)) foeWake(e);
        break;
      case "burst": {
        // Out of hiding: crawls out of a wall breach, rises out of the water, climbs out of a coffin, or (unstaged)
        // comes up from the rubble.
        const bk = foeBurstKind(e), dur = FOE_BURST[bk];
        e.yaw = turn(e.yaw, direction(e.p, player), dt * (bk === "breach" ? 4 : 10));
        if (!e.burstFx) {
          e.burstFx = true;
          if (bk === "water") sound(220, 0.5, "sine", 0.04, 90), sfxNoise({ type: "lowpass", f0: 1400, f1: 300, dur: 0.6, gain: 0.18 });
          else sparks(e.p.clone().add(vec(0, 0.2, 0)), vec(0, 1, 0), 0.5), sound(380, 0.3, "sawtooth", 0.03, 700);
          if (bk === "coffin") {
            // out over the long side nearer him
            const sx = Math.cos(e.coffinYaw), sz = -Math.sin(e.coffinYaw), toward = (player.x - e.home.x) * sx + (player.z - e.home.z) * sz >= 0 ? 1 : -1;
            // 0.52.0: far enough out to clear the coffin's block (a 45-degree coffin's box is 2.2 m square: C6c
            // landed inside it and was stuck)
            let k = 0.95;
            while (k < 2.4 && foeInBlock(e.home.x + sx * k * toward, e.home.z + sz * k * toward, e.home.y)) k += 0.1;
            e.coffinOut = e.home.clone().add(vec(sx * k * toward, 0, sz * k * toward));
          }
        }
        const u = ease(clamp(e.t / dur, 0, 1));
        if (bk === "breach") e.p.lerpVectors(e.burstFrom, e.home, u);
        if (bk === "coffin" && e.coffinOut) {
          const from = e.home.clone().add(vec(0, 0.35, 0));
          e.p.lerpVectors(from, e.coffinOut, ease(clamp((e.t - 0.35) / 0.5, 0, 1)));
          e.p.y += 0.35 * Math.sin(Math.PI * clamp((e.t - 0.35) / 0.5, 0, 1));
        }
        if (e.t > dur) {
          if (bk === "coffin" && e.coffinOut) e.home.copy(e.coffinOut);
          e.burstFx = false;
          e.state = "fight";
          e.cool = 0;
        }
        break;
      }
      case "asleep":
        if ((d < 3.2 && Math.abs(player.y - e.p.y) < 1.6) || (PROG.zone && PROG.zone.taken.includes("F1") && d < 7)) foeWake(e);
        break;
      case "rise":
        if (e.t > 1.3) (e.state = "fight"), (e.cool = 0.3);
        break;
      case "idle": {
        foeIdleAware(e, dt); // sight, hearing, suspicion, then its routine (foe-aware.js)
        break;
      }
      case "alert":
        // The wake entrance (foe-anim.js alertW/T/C): the Watchman bangs his shield, the Thrower strikes his pot.
        e.yaw = turn(e.yaw, direction(e.p, player), dt * 6);
        if (!e.alertFx && e.t > 0.3) {
          e.alertFx = true;
          if (e.type === "W" && !e.shouter) sfxBlock(0.35);
          if (e.type === "T") sparks(e.p.clone().add(vec(0, 1.3, 0)), vec(0, 1, 0), 0.5);
        }
        if (e.t > (e.type === "C" ? 0.45 : e.type === "T" && flatDist(e.p, player) < 4 ? 0.3 : e.shouter ? 0.95 : 0.6)) (e.state = "fight"), (e.alertFx = false), (e.shouter = false), (e.cool = Math.max(Math.min(e.cool, 0.2), e.D.soldier ? 0.6 : 0));
        break;
      case "stagger":
        if (e.reel) {
          // a parry's reel (parry.js) keeps its own timing; every other hit is a Gatefront reaction (foe-react.js)
          e.flinch -= dt;
          // Parried: driven back a step (0.3 m) over the first 0.45 s (parry.js).
          if (e.reel === "parried" || e.reel === "broken" || e.reel === "shoved") {
            const want = (e.reel === "shoved" ? 0.45 : 0.3) * ease(clamp(e.t / 0.45, 0, 1)),
              a = direction(player, e.p);
            if (want > (e.reelPushed || 0)) foeStep(e, Math.sin(a) * (want - e.reelPushed), Math.cos(a) * (want - e.reelPushed)), (e.reelPushed = want);
          }
          if (e.reel === "impaled") e.yaw = e.backstab ? direction(player, e.p) : direction(e.p, player); // a backstab keeps his back to you
          if (e.flinch <= 0) (e.state = "fight"), (e.reel = null), (e.backstab = false), (e.cool = Math.min(e.cool, 0.25));
        } else foeReactUpdate(e, dt);
        break;
      case "attack":
        foeAttackUpdate(e, dt);
        break;
      case "return": {
        e.speed = foeWalk(e, e.home, e.D.walk, dt);
        e.hp = Math.min(e.D.hp, e.hp + dt * 4);
        if ((e.think -= dt) <= 0) {
          const step = FOE.think - e.think;
          e.think = FOE.think;
          if (foeAware(e, step)) (e.aware = 0), foeWake(e); // on its way home it's still wary (x1.2 sight)
        }
        if (flatDist(e.p, e.home) < 0.4) (e.state = "idle"), (e.hp = e.D.hp), (e.alerted = false), (e.patrolI = 0);
        break;
      }
      case "fight":
        foeBrain(e, dt, d); // foe-brain.js
        break;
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
  if (foeLock && !foeLockable(foeLock, LOCK_BREAK)) {
    foeLock = null;
    locked = false;
  }
  foeShotsUpdate(dt);
  gaolerUpdate(dt); // fog, boss bar, the hook's hold (foe-gaoler.js)
}
foesReset();
