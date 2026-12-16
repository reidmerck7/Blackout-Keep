/* The Gaoler's motion pass (0.53.1). Reid on 0.53.0: "his arms seem like he's glued to his body ... unnaturally
   buttery smooth and slow ... more like he's doing a dance, rather than trying to savagely kill you ... where he
   throws the chain hook in a horizontal arc, the momentum doesn't come from his body movements at all. I want
   realism in his movements, and supernatural stamina to link attacks."
   Measured first (tools/review/gaoler_motion.py): every key eased in and out (no acceleration into contact), the
   swing's hook ran on a fixed circle while his hand moved at 3 m/s, the hook popped between hung, held and thrown,
   and his left forearm sat 0.25 m from his trunk axis (on the belly).
   - Keys: he snaps into the coil ("out"), holds, and the strike speeds up all the way into contact ("in"), then
     a fast follow-through; a stiffer spring with a longer hips -> chest -> arm -> hand wave (hips fire first).
   - The body leads the hook: on held swings his hips and trunk turn toward where the fist is about to be.
   - The horizontal swing: the hook trails his fist on the chain (an angular spring off the fist's bearing), so
     it lags while his body winds and drives, and whips past when his body stops; slow = the chain sags.
   - Arms off the body: a wider brute carriage, and the left (chain) arm counter-swings against every turn.
   - Tempo: recoveries after his melee blows are ~40% shorter and he links up to four blows, then takes a breather
     (the opening). */
FOE_SPRING_T.G = { w: 2 * Math.PI * 7, z: 0.42 };
FOE_LAG_T.G = { chest: 0.035, upperChest: 0.045, neck: 0.06, head: 0.07, clavicleL: 0.05, clavicleR: 0.05, upperArmL: 0.08, upperArmR: 0.08, forearmL: 0.11, forearmR: 0.11, handL: 0.13, handR: 0.13 };
FOE_HAND_LAG.G = 0.06;

// ---- arms off the body ----
Object.assign(FOE_CARRY.G, { upperArmR: [-0.3, 0, -0.42], forearmR: [-0.75, 0, 0], upperArmL: [-0.35, 0, 0.5], forearmL: [-1.05, 0, 0] });
G_GUARD[0].splice(0, 3, -0.5, 1.0, 0.42); // the held hook's guard: out at his side, not on the belly
G_GUARD2[0].splice(0, 3, -0.5, 1.0, 0.42);

// ---- the horizontal swing, thrown by his body ----
// Fist path (rig space: +x his left, +z ahead): drawn back to his right rear fast, held, driven round through the
// front at arm's length, out across to his left.
FOE_MOVES.gswing.dur = 2.2;
FOE_MOVES.gswing.open = 1.6;
FOE_MOVES.gswing.step = [[0.82, 1.22, 0.55]];
FOE_HAND.gswing = [[0, ...G_GUARD], [0.45, [-0.75, 1.2, -0.3], [0, 0, 1]], [0.8, [-0.8, 1.15, -0.4], [0, 0, 1]],
  [1.05, [-0.6, 1.3, 0.55], [0, 0, 1]], [1.2, [0.05, 1.35, 0.85], [0, 0, 1]], [1.42, [0.65, 1.25, 0.3], [0, 0, 1]],
  [1.75, [0.35, 1.1, 0.45], [0, 0, 1]], [2.2, ...G_GUARD]];
FOE_KEYS.gswing = [[0, {}],
  [0.45, { hips: [0, -0.35, 0], spine: [0.1, -0.6, 0], chest: [0, -0.35, 0], upperArmL: [-1.0, 0, 0.35], forearmL: [-0.5, 0, 0], thighL: [-0.25, 0, 0], by: -0.12 }],
  [0.8, { hips: [0, -0.42, 0], spine: [0.12, -0.7, 0], chest: [0, -0.4, 0], upperArmL: [-1.1, 0, 0.4], forearmL: [-0.45, 0, 0], thighL: [-0.3, 0, 0], by: -0.15 }],
  [1.08, { hips: [0, 0.25, 0], spine: [0.2, 0.3, 0], chest: [0, 0.2, 0], upperArmL: [0.2, 0, 0.8], forearmL: [-0.9, 0, 0], by: -0.2, bz: 0.08 }],
  [1.3, { hips: [0, 0.45, 0], spine: [0.25, 0.75, 0], chest: [0, 0.4, 0], upperArmL: [0.5, 0, 1.0], forearmL: [-0.7, 0, 0], by: -0.2 }],
  [1.75, { hips: [0, 0.3, 0], spine: [0.15, 0.4, 0], chest: [0, 0.15, 0], by: -0.12 }], [2.2, {}]];
FOE_MOVES.gswing.hits = [[1.0, 1.55, 20, "sweep", 4.4, -1]];
const GAOLER_SWING = { w: 2 * Math.PI * 2.0, z: 0.25, vmax: 7, out: [0.45, 0.95], back: [1.65, 2.05] };
function gaolerSwingHook(e, m, t, hand, dt) {
  if (t < 0.3 || t > GAOLER_SWING.back[1]) return (m.sw = null);
  const th = Math.atan2(hand.x - e.p.x, hand.z - e.p.z);
  let S = m.sw;
  if (!S) S = m.sw = { a: th - 0.4, v: 0 };
  const W = GAOLER_SWING.w,
    n = Math.max(1, Math.ceil(dt / 0.01)),
    h = dt / n;
  for (let i = 0; i < n; i++) {
    const d = Math.atan2(Math.sin(th - S.a), Math.cos(th - S.a));
    S.v += (W * W * d - 2 * GAOLER_SWING.z * W * S.v) * h;
    S.v = clamp(S.v, -GAOLER_SWING.vmax, GAOLER_SWING.vmax); // iron on a chain: ~25 m/s at full length
    S.a += S.v * h;
  }
  // Let out on the draw, reeled back after; taut with speed, sagging and low when slow.
  const [o0, o1] = GAOLER_SWING.out,
    [b0, b1] = GAOLER_SWING.back,
    L = t < o1 ? T.MathUtils.lerp(0.7, GAOLER.swingR, ease(clamp((t - o0) / (o1 - o0), 0, 1))) : t < b0 ? GAOLER.swingR : T.MathUtils.lerp(GAOLER.swingR, 0.5, ease((t - b0) / (b1 - b0))),
    taut = clamp(Math.abs(S.v) / 6, 0, 1),
    r = L * (0.55 + 0.45 * taut),
    p = gAround(e, S.a, r, 0.25 + 0.8 * taut);
  if (t > b0) p.lerp(hand, ease((t - b0) / (b1 - b0)) * 0.8);
  return [p, vec(Math.cos(S.a), 0, -Math.sin(S.a)).multiplyScalar(Math.sign(S.v) || 1)];
}

// The sweep's two blows: he holds low (then wide) a beat longer and the blow itself is quicker (0.45 -> 0.28 s,
// 0.3 -> 0.18 s), the Astra contact times unchanged.
{
  const K = FOE_HAND.gsweep, at = (t) => K.findIndex((k) => Math.abs(k[0] - t) < 1e-3);
  K.splice(at(1.5) + 1, 0, [1.6, K[at(1.5)][1].slice(), K[at(1.5)][2].slice()]);
  K[at(1.8)][0] = 1.78;
  K.splice(at(2.7) + 1, 0, [2.82, K[at(2.7)][1].slice(), K[at(2.7)][2].slice()]);
  K[at(3.0)][0] = 2.98;
}
// ---- the body leads the held hook ----
function gaolerBodyLead(e, f) {
  const m = e.state === "attack" && e.move,
    K = m && !m.M.hook && FOE_HAND[m.k];
  if (!K) return;
  const w = clamp(Math.min(m.t / 0.15, (m.M.dur - m.t) / 0.2), 0, 1),
    H = foeHandAt(K, m.t + 0.05).pos,
    g = Math.atan2(G_GUARD[0][0], G_GUARD[0][2]),
    y = w * 0.4 * clamp(Math.atan2(H.x, H.z) - g, -1.8, 1.8);
  for (const [j, s] of [["hips", 0.4], ["spine", 0.35], ["chest", 0.25]]) if (f.ctrl[j]) f.ctrl[j].quaternion.multiply(_fq.setFromEuler(_fe.set(0, y * s, 0)));
}
// ---- the left arm counter-swings against his turn ----
function gaolerCounterArm(e, f) {
  const S = e.spr,
    tw = S ? (S.spine ? S.spine.x[1] : 0) + (S.chest ? S.chest.x[1] : 0) : 0,
    vt = S ? (S.spine ? S.spine.v[1] : 0) : 0;
  if (!f.ctrl.upperArmL || Math.abs(tw) + Math.abs(vt) < 0.02) return;
  f.ctrl.upperArmL.quaternion.multiply(_fq.setFromEuler(_fe.set(clamp(0.7 * tw, -0.8, 0.8), 0, clamp(0.12 * Math.abs(vt), 0, 0.6))));
}

// ---- no pops: the hook eases from where it was when it changes between hung, held and thrown ----
function gaolerHookBlend(e, f, dt) {
  const h = f.foeHook,
    mode = h.userData.held ? "held" : e.state === "attack" && e.move && e.move.hookOut ? "out" : "hang",
    now = h.getWorldPosition(new T.Vector3());
  if (f.hookMode && f.hookMode !== mode && f.hookLast && f.hookLast.distanceTo(now) > 0.12) f.hookBlend = { from: f.hookLast.clone(), t: 0 };
  f.hookMode = mode;
  const B = f.hookBlend;
  if (B) {
    B.t += dt;
    const u = clamp(B.t / 0.16, 0, 1);
    if (u >= 1) f.hookBlend = null;
    else {
      const dir = new T.Vector3(0, 0, 1).transformDirection(h.matrixWorld);
      const p = B.from.clone().lerp(now, ease(u));
      gaolerHookAt(f, p, dir.negate());
      now.copy(p);
    }
  }
  f.hookLast = now;
}

// ---- tempo: shorter recoveries after his melee blows ----
function gaolerSqueeze(k, f = 0.6) {
  const M = FOE_MOVES[k],
    t0 = Math.max(...M.hits.map((h) => h[1])) + 0.15,
    s = (t) => (t > t0 ? t0 + (t - t0) * f : t);
  for (const K of [FOE_KEYS[k], FOE_HAND[k]]) if (K) for (const key of K) key[0] = s(key[0]);
  M.dur = s(M.dur);
  M.open = s(M.open);
  if (M.chainAt) M.chainAt = s(M.chainAt);
  if (M.armor) M.armor = [M.armor[0], s(M.armor[1])];
  if (M.step) M.step = M.step.map(([a, b, d]) => [s(a), s(b), d]);
}
// The curves: the strike into contact speeds up; its coil and follow-through are fast off, slow in.
function gaolerCurves(k) {
  const M = FOE_MOVES[k];
  for (const [K, at] of [[FOE_KEYS[k], 2], [FOE_HAND[k], 3]]) {
    if (!K) continue;
    const strike = (i) => i > 0 && i < K.length && M.hits.some((h) => K[i][0] >= h[0] - 0.12 && K[i][0] <= h[1] + 0.05 && K[i - 1][0] < h[0] - 0.02);
    for (let i = 1; i < K.length; i++) {
      const c = strike(i) ? "in" : (strike(i + 1) && K[i][0] - K[i - 1][0] >= 0.35) || M.hits.some((h) => K[i - 1][0] >= h[0] - 0.05 && K[i - 1][0] <= h[1] + 0.12) ? "out" : null;
      if (c) K[i][at] = c;
    }
  }
}
for (const k of ["gslam", "gsweep", "gbarge", "gback", "gwhip", "gturn", "gcharge"]) gaolerSqueeze(k);
for (const k of ["gslam", "gsweep", "gbarge", "gback", "gwhip", "gturn", "gcharge", "gswing", "gdrag", "gcast"]) gaolerCurves(k);

// ---- stamina: long strings, then a breather ----
const GAOLER_STRING = { max: 4, breather: [1.5, 2.2] };
Object.assign(FOE_MOVES.gslam, { chain: ["gsweep", "gback", "gbarge"], chainAt: FOE_MOVES.gslam.hits[0][1] + 0.45 });
Object.assign(FOE_MOVES.gswing, { chain: ["gslam", "gback", "gbarge"], chainAt: 1.75 });
Object.assign(FOE_MOVES.gwhip, { chain: ["gcharge", "gslam", "gsweep"], chainAt: FOE_MOVES.gwhip.hits[0][1] + 0.3 });
Object.assign(FOE_MOVES.gcharge, { chain: ["gslam", "gsweep", "gback"], chainAt: FOE_MOVES.gcharge.hits[0][1] + 0.3 });
FOE_MOVES.gturn.chain = ["gslam", "gbarge", "gback"];
FOE_MOVES.gback.chain = ["gslam", "gbarge", "gsweep"];
for (const k of ["gsweep", "gbarge", "gback", "gturn"]) FOE_MOVES[k].chainAt = Math.min(FOE_MOVES[k].chainAt, FOE_MOVES[k].hits[FOE_MOVES[k].hits.length - 1][1] + 0.3);
for (const k of ["gslam", "gswing", "gwhip", "gcharge", "gsweep", "gbarge", "gback", "gturn"]) FOE_MOVES[k].chainAt = Math.min(FOE_MOVES[k].chainAt, FOE_MOVES[k].dur - 0.05);
FOE_TYPES.G.chainP = 0.62;
const _gaolerChainBase = foeBrainChain,
  _gaolerEndedBase = foeBrainMoveEnded;
foeBrainChain = function (e, M) {
  if (e.type !== "G") return _gaolerChainBase(e, M);
  if ((e.string || 1) >= GAOLER_STRING.max) return null;
  const next = _gaolerChainBase(e, M);
  if (next) e.string = (e.string || 1) + 1;
  return next;
};
foeBrainMoveEnded = function (e, M, m) {
  const r = _gaolerEndedBase(e, M, m);
  if (e.type === "G") {
    if ((e.string || 1) >= 3 && e.state === "fight") e.cool = Math.max(e.cool, GAOLER_STRING.breather[0] + Math.random() * (GAOLER_STRING.breather[1] - GAOLER_STRING.breather[0]));
    e.string = 1;
  }
  return r;
};
// Reach after the body pass (foe_hits.py): the backhand and the wheel-round land to ~2.0 m.
FOE_MOVES.gback.range = [0, 2.2];
FOE_MOVES.gturn.range = [0, 2.2];
