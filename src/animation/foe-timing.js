/* Enemy move timings from Astra's frame-stepped Elden Ring references (0.49.1; project files
   zone1-enemies/astra-output, wind-ups there run 1.5-2.5x ours). Each move's first-pass times (FOE_MOVES in foes.js,
   FOE_KEYS in foe-anim.js) are mapped through a piecewise-linear time warp, so the authored order of load, drive,
   strike and recovery is kept and only the pacing changes. Measured moves have their own anchor pairs
   [old t, new t]; the rest stretch by their type's wind / combo / recovery factors. Then every move gets a low
   recovery key (the body stays down after the strike and rises late: "the long crouch after the miss conveys mass").
   ?foetime=old keeps the first-pass times (A/B). */
const FOE_RETIME = {
  // Watchman (W1-W3: Godrick soldier two strokes, overhead; Crucible Knight bash as the heavier stand-in)
  // 0.51.2, Astra Gatefront study: the first cut lands 0.68-0.77 s from the carry, the next 1.05-1.2 s after, the shield
  // rim is back ~1.0 s after the last; the overhead's hand goes high, holds (brain: at least 0.3 s), falls in ~0.1 s.
  combo: [[0, 0], [0.5, 0.6], [0.62, 0.72], [0.8, 0.88], [1.05, 1.55], [1.2, 1.84], [1.38, 1.98], [2.05, 2.95]],
  overhead: [[0, 0], [0.75, 0.82], [0.92, 1.02], [0.95, 1.06], [1.08, 1.14], [1.95, 2.2]],
  bash: [[0, 0], [0.3, 0.7], [0.36, 0.78], [0.5, 1.0], [1.2, 2.0]],
  // Crawler (C1 imp leap: hips almost to the floor, push 0.30, strike descends 0.9-1.0; C2 two passes ~0.67 s apart;
  // C3 back hop, shortened: an evade can't spend 0.47 s compressing)
  pounce: [[0, 0], [0.42, 0.3], [0.48, 0.36], [0.6, 0.5], [0.84, 1.0], [0.86, 1.02], [1.9, 2.1]],
  flurry: [[0, 0], [0.32, 0.34], [0.42, 0.42], [0.52, 0.6], [0.62, 0.8], [0.68, 0.9], [0.76, 1.02], [0.86, 1.3], [0.94, 1.42], [1.55, 2.1]],
  hop: [[0, 0], [0.05, 0.22], [0.12, 0.3], [0.4, 0.66], [0.5, 0.95]],
  // Thrower (T1 lob: lit hand 0.17, release 0.73, ready 1.77; T3 Exile soldier panic swing: low sweep 0.67-0.80)
  lob: [[0, 0], [0.7, 0.62], [0.85, 0.73], [0.92, 0.8], [1.6, 1.77]],
  panic: [[0, 0], [0.36, 0.46], [0.42, 0.56], [0.56, 0.72], [1.25, 1.75]], // a little under T3 (0.67): a cornered Thrower must answer
  flare: [[0, 0], [10, 10]], // keyed in final times from T2 (foe-anim.js)
  // The belt knife stays a quick jab (no reference; a Thrower run down has to be able to answer).
  knife: [[0, 0], [0.16, 0.18], [0.28, 0.3], [0.38, 0.42], [0.9, 1.15]],
};
// Window overrides after the warp (move: [[t0, t1] per hit]).
const FOE_RETIME_HITS = { pounce: [[0.85, 1.04]] };
// Unmeasured moves: wind-up x w, between first and last strike x c, recovery x r. Evades stay quick (x e).
const FOE_RETIME_TYPE = { W: { w: 1.6, c: 1.25, r: 1.35, e: 1.1 }, C: { w: 1.25, c: 1.2, r: 1.3, e: 1.05 }, T: { w: 1.3, c: 1.2, r: 1.3, e: 1.1 } };
const FOE_RETIME_ON = !/[?&]foetime=old/.test(location.search);

function foeWarp(anchors) {
  return (t) => {
    if (t <= anchors[0][0]) return t;
    for (let i = 1; i < anchors.length; i++) {
      const [a0, b0] = anchors[i - 1],
        [a1, b1] = anchors[i];
      if (t <= a1) return b0 + ((t - a0) / (a1 - a0)) * (b1 - b0);
    }
    const [a, b] = anchors[anchors.length - 1],
      [pa, pb] = anchors[anchors.length - 2];
    return b + (t - a) * ((b - pb) / (a - pa));
  };
}
function foeRetimeAnchors(M, F) {
  if (M.kind === "evade") return [[0, 0], [M.dur, M.dur * F.e]];
  const first = M.hits.length ? M.hits[0][0] : M.throws ? M.throws[0].at : M.hit || M.dur * 0.45,
    last = M.hits.length ? M.hits[M.hits.length - 1][1] : M.throws ? M.throws[M.throws.length - 1].at + 0.05 : first + 0.1,
    f1 = first * F.w,
    l1 = f1 + (last - first) * F.c;
  return [[0, 0], [first, f1], [last, l1], [M.dur, l1 + (M.dur - last) * F.r]];
}
function foeRetime() {
  const typeOf = {};
  for (const t in FOE_TYPES) for (const k of FOE_TYPES[t].moves) typeOf[k] = typeOf[k] || t;
  for (const k in FOE_MOVES) {
    const M = FOE_MOVES[k],
      F = FOE_RETIME_TYPE[typeOf[k]];
    if (!F && !FOE_RETIME[k]) continue;
    const w = foeWarp(FOE_RETIME[k] || foeRetimeAnchors(M, F)),
      r2 = (p) => p && [w(p[0]), w(p[1])];
    const old = { dur: M.dur };
    M.dur = w(M.dur);
    M.track = w(M.track);
    if (M.track2) M.track2 = r2(M.track2);
    if (M.open < 9) M.open = w(M.open);
    if (M.hit) M.hit = w(M.hit);
    if (M.chainAt) M.chainAt = w(M.chainAt);
    if (M.hold) M.hold = [w(M.hold[0]), M.hold[1]];
    if (M.armor) M.armor = r2(M.armor);
    if (M.evade) M.evade = r2(M.evade);
    if (M.air) M.air = [w(M.air[0]), w(M.air[1]), M.air[2]];
    M.hits = M.hits.map((h, i) => {
      const o = FOE_RETIME_HITS[k] && FOE_RETIME_HITS[k][i];
      // The weapon is live from the drive to just past the follow-through; contact (foe-strike.js) decides.
      return [o ? o[0] : w(h[0]), o ? o[1] : w(h[1]) + 0.06, ...h.slice(2)];
    });
    if (M.step) M.step = M.step.map(([a, b, ...rest]) => [w(a), w(b), ...rest]);
    if (M.throws) M.throws = M.throws.map((T0) => Object.assign({}, T0, { at: w(T0.at) }));
    for (const H of [FOE_HAND[k], FOE_HAND_L[k]]) if (H) for (const key of H) key[0] = w(key[0]);
    const K = FOE_KEYS[k];
    if (K) {
      for (const key of K) key[0] = w(key[0]);
      // Recovery stays low: halfway through the recovery the body still holds ~55% of the strike pose, a little deeper.
      if (M.kind !== "evade" && K.length >= 3) {
        const strike = K[K.length - 2],
          tEnd = K[K.length - 1][0],
          tRec = strike[0] + 0.45 * (tEnd - strike[0]),
          P = {};
        for (const j in strike[1]) P[j] = j === "by" || j === "bz" ? strike[1][j] * 0.55 : strike[1][j].map((v) => v * 0.55);
        P.by = (P.by || 0) - (typeOf[k] === "C" ? 0.02 : 0.05);
        if (tEnd - strike[0] > 0.35) K.splice(K.length - 1, 0, [tRec, P]);
      }
    }
    M.retimed = old.dur;
  }
}
if (FOE_RETIME_ON) foeRetime();
