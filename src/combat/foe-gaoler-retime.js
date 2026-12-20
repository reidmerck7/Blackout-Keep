/* Gaoler move retimes (0.55.1). Reid on 0.53.4: "Some of his moves are still too weird and slow, like he's dancing
   through it instead of attacking." Plan: project files enemy-revamp/anim-natural-plan.md (approved Dec 17).
   - gslam: a faster lift with both feet planted (the knee raise is gone), the same fast drop, a shorter crouch.
   - gsweep: the second swing comes straight off the first (hits ~1.1 and ~1.85, was 1.66 and 2.88). The arms-wide
     pose between the two swings is gone.
   - gswing: an earlier hit window, a shorter recovery.
   - gspin: rebuilt as an overhead whirl. He raises the hook and whirls it over his head (tilted, low in front) while
     shuffling in at you in heavy planted steps, then breaks into one arc and the slam. 3.6 s, was 5.1 s, most of it
     standing still while the hook circled at waist height. The hook path is in foe-gaoler.js (M.hook "whirl").
   Every time in a move (hits, steps, chain, open, tracking, armour, the hand path and the body keys) goes through
   one piecewise-linear warp, so the order of load, drive, strike and recovery is kept. */
function gaolerWarpMove(k, anchors) {
  const W = foeWarp(anchors),
    M = FOE_MOVES[k],
    r = (v) => +W(v).toFixed(3);
  M.hits = M.hits.map((h) => [r(h[0]), r(h[1]), ...h.slice(2)]);
  if (M.step) M.step = M.step.map((s) => [r(s[0]), r(s[1]), ...s.slice(2)]);
  for (const f of ["chainAt", "open", "hit", "track"]) if (typeof M[f] === "number") M[f] = r(M[f]);
  for (const f of ["track2", "armor", "evade"]) if (M[f]) M[f] = M[f].map(r);
  if (FOE_HAND[k]) FOE_HAND[k] = FOE_HAND[k].map((h) => [r(h[0]), ...h.slice(1)]);
  if (FOE_KEYS[k]) FOE_KEYS[k] = FOE_KEYS[k].map((h) => [r(h[0]), ...h.slice(1)]);
  M.dur = r(M.dur);
}
const _gStrip = (k, joints) => FOE_KEYS[k].forEach((key) => joints.forEach((j) => delete key[1][j]));
// The slam: no knee raise (a lifted foot under that crest is what read as dancing), lift 1.1 -> 0.82 s.
_gStrip("gslam", ["thighR", "shinR", "thighL", "shinL"]);
gaolerWarpMove("gslam", [[0, 0], [1.1, 0.82], [1.35, 1.0], [1.42, 1.07], [1.66, 1.31], [2.7, 2.25]]);
// The sweep: no arms-wide hold, the return comes straight off the scoop.
_gStrip("gsweep", ["upperArmL", "forearmL"]);
gaolerWarpMove("gsweep", [[0, 0], [1.35, 0.92], [1.58, 1.02], [1.66, 1.1], [1.95, 1.36], [2.35, 1.55], [2.88, 1.85], [3.12, 2.07], [3.59, 2.72]]);
gaolerWarpMove("gswing", [[0, 0], [0.8, 0.66], [1.0, 0.82], [1.55, 1.37], [2.2, 1.95]]);
// The overhead whirl (replaces the waist-high chain spin; still his below-40% move).
Object.assign(FOE_MOVES.gspin, {
  dur: 3.6, track: 1.95, range: [0, 5], open: 2.6, hit: 0.75, hook: "whirl", walkIn: false,
  hits: [[0.75, 1.35, 10, "sweep", 3.2, -1], [1.35, 1.95, 10, "sweep", 3.2, -1], [2.3, 2.5, 24, "slam", 3.0, 0.5]],
  // Three heavy shuffle steps in (planted footwork, foe-feet.js), then one into the slam.
  step: [[0.4, 0.72, 0.5], [0.86, 1.18, 0.5], [1.32, 1.64, 0.5], [2.02, 2.3, 0.4]],
});
FOE_KEYS.gspin = [
  [0, {}],
  // Arm high, trunk leaning back a touch against the whirling iron.
  [0.35, { upperArmR: [-2.95, 0, -0.2], forearmR: [-0.2, 0, 0], spine: [-0.4, 0, 0], chest: [-0.25, 0, 0], neck: [0.15, 0, 0], by: -0.06 }, "out"],
  [1.95, { upperArmR: [-2.95, 0, -0.2], forearmR: [-0.2, 0, 0], spine: [-0.36, 0, 0], chest: [-0.22, 0, 0], neck: [0.12, 0, 0], by: -0.08 }],
  [2.1, { upperArmR: [-1.6, 0.6, -1.0], forearmR: [-0.2, 0, 0], spine: [0.05, -0.4, 0], chest: [0, -0.2, 0], by: -0.1 }, "out"],
  [2.22, { upperArmR: [-2.85, 0, -0.2], forearmR: [-0.3, 0, 0], spine: [-0.2, 0.1, 0], by: -0.04 }, "out"],
  [2.33, { upperArmR: [-0.8, 0, -0.2], forearmR: [0.3, 0, 0], spine: [0.5, 0, 0], chest: [0.15, 0, 0], neck: [-0.2, 0, 0], by: -0.24 }, "in"],
  [2.9, { spine: [0.45, 0, 0], upperArmR: [-0.7, 0, -0.2], by: -0.2 }, "out"],
  [3.6, {}],
];
// The chain runs from his LEFT fist (foe-gaoler.js gaolerChain), so the whirl and the slam are thrown by the left
// arm: the keys above are written for the right and mirrored here.
for (const key of FOE_KEYS.gspin) {
  const P = key[1];
  if (P.upperArmR) (P.upperArmL = [P.upperArmR[0], -P.upperArmR[1], -P.upperArmR[2]]), delete P.upperArmR;
  if (P.forearmR) (P.forearmL = [P.forearmR[0], -P.forearmR[1], -P.forearmR[2]]), delete P.forearmR;
}
// The whirl path (foe-gaoler.js): s per turn, radius growing r0 -> r, centre height over him, tilt (low in front).
const GAOLER_WHIRL = { rev: 0.42, r0: 0.6, r: 1.75, base: 2.35, tilt: 0.8, start: 0.35, brk: 1.95 };
// AI ranges set to the measured reach (foe_hits.py, 0.55.1): the faster slam and sweep reach 2.2 m.
FOE_MOVES.gslam.range = [0, 2.2];
FOE_MOVES.gsweep.range = [0, 2.2];
