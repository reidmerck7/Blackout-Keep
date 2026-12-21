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
FOE_SPRING_T.G = { w: 2 * Math.PI * 6, z: 0.75 }; // 0.55.7: was 7 Hz z 0.42, which overshot ~23% past every key (a wobble Reid read as jerky)
FOE_LAG_T.G = { chest: 0.035, upperChest: 0.045, neck: 0.06, head: 0.07, clavicleL: 0.05, clavicleR: 0.05, upperArmL: 0.08, upperArmR: 0.08, forearmL: 0.11, forearmR: 0.11, handL: 0.13, handR: 0.13 };
FOE_HAND_LAG.G = 0.06;

// ---- arms off the body ----
Object.assign(FOE_CARRY.G, { upperArmR: [-0.3, 0, -0.42], forearmR: [-0.75, 0, 0], upperArmL: [0.04, 0, 0.3], forearmL: [-0.22, 0, 0] }); // 0.53.3: the free arm hangs by his side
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
  [0.45, { hips: [0, -0.35, 0], spine: [0.1, -0.6, 0], chest: [0, -0.35, 0], thighL: [-0.25, 0, 0], by: -0.12 }],
  [0.8, { hips: [0, -0.42, 0], spine: [0.12, -0.7, 0], chest: [0, -0.4, 0], thighL: [-0.3, 0, 0], by: -0.15 }],
  [1.08, { hips: [0, 0.25, 0], spine: [0.2, 0.3, 0], chest: [0, 0.2, 0], by: -0.2, bz: 0.08 }],
  [1.3, { hips: [0, 0.45, 0], spine: [0.25, 0.75, 0], chest: [0, 0.4, 0], by: -0.2 }],
  [1.75, { hips: [0, 0.3, 0], spine: [0.15, 0.4, 0], chest: [0, 0.15, 0], by: -0.12 }], [2.2, {}]];
FOE_MOVES.gswing.hits = [[1.0, 1.55, 20, "sweep", 4.4, -1]];
const GAOLER_SWING = { w: 2 * Math.PI * 2.0, z: 0.25, vmax: 7, out: [0.45, 0.95], back: [1.65, 2.05] };
function gaolerSwingHook(e, m, t, hand, dt) {
  const G = m.M.sw || GAOLER_SWING; // a move's own timing (the snare, 0.53.3)
  if (t < 0.3 || t > G.back[1]) return (m.sw = null);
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
  const [o0, o1] = G.out,
    [b0, b1] = G.back,
    L = t < o1 ? T.MathUtils.lerp(0.7, GAOLER.swingR, ease(clamp((t - o0) / (o1 - o0), 0, 1))) : t < b0 ? GAOLER.swingR : T.MathUtils.lerp(GAOLER.swingR, 0.5, ease((t - b0) / (b1 - b0))),
    taut = clamp(Math.abs(S.v) / 6, 0, 1),
    r = L * (0.55 + 0.45 * taut),
    p = gAround(e, S.a, r, G.low ? 0.12 + 0.15 * taut : 0.25 + 0.8 * taut);
  if (t > b0) p.lerp(hand, ease((t - b0) / (b1 - b0)) * 0.8);
  return [p, vec(Math.cos(S.a), 0, -Math.sin(S.a)).multiplyScalar(Math.sign(S.v) || 1)];
}

// The sweep's first blow, low to high across his body (0.53.4, Reid: "the reach back should take a bit, and then a
// quick swipe low to high ... right now it's so slow that the momentum behind the attack isn't there"). Before: a
// 0.6 s drop to the fold and a 0.45 s scoop up (fist peak ~11 m/s, the blow eased in and out of each key). Now: a
// long, deep load (0.55 -> 1.35 s, down and back behind his right hip, knees bent), a held coil to 1.58, then one
// continuous 0.28 s swipe, legs and hips first, accelerating through the low front (1.7), fastest across his body
// (1.78) and still fast as it rises past his left shoulder (1.86), then a high follow-through. Contact window 1.66-1.88.
{
  const H = FOE_HAND.gsweep, rest = H.filter((k) => k[0] >= 2.3);
  H.length = 0;
  H.push([0, ...G_GUARD], [0.55, [-0.55, 1.1, -0.35], [-0.6, 0.3, -0.7], "out"], [1.35, [-0.7, 0.55, -0.45], [-0.6, -0.6, -0.4]],
    [1.58, [-0.72, 0.5, -0.42], [-0.6, -0.6, -0.4]], [1.7, [-0.35, 0.42, 0.7], [0.3, -0.2, 1], "in"], [1.78, [0.2, 0.75, 0.85], [0.7, 0.3, 0.6], "lin"],
    [1.86, [0.62, 1.35, 0.35], [0.8, 0.6, 0], "lin"], [2.05, [0.65, 1.6, -0.05], [0.5, 0.8, -0.3], "out"], ...rest);
  const K = FOE_KEYS.gsweep, restK = K.filter((k) => k[0] >= 2.3),
    load = { hips: [0, -0.45, 0], spine: [0.5, -0.8, 0], chest: [0.1, -0.4, 0], thighR: [-0.55, 0, 0], shinR: [0.8, 0, 0], thighL: [-0.3, 0, 0], shinL: [0.45, 0, 0], by: -0.32 };
  K.length = 0;
  K.push([0, {}], [0.55, { hips: [0, -0.2, 0], spine: [0.15, -0.5, 0], chest: [0, -0.25, 0], by: -0.08 }, "out"], [1.35, load], [1.58, load],
    [1.7, { hips: [0, 0.1, 0], spine: [0.35, -0.1, 0], chest: [0, -0.1, 0], by: -0.22 }, "in"],
    [1.8, { hips: [0, 0.45, 0], spine: [0.1, 0.45, 0], chest: [-0.05, 0.3, 0], by: -0.05 }, "lin"],
    [1.95, { hips: [0, 0.55, 0], spine: [-0.1, 0.7, 0], chest: [-0.1, 0.35, 0], by: 0 }, "out"], ...restK);
  const M = FOE_MOVES.gsweep;
  M.hits[0] = [1.66, 1.88, M.hits[0][2], M.hits[0][3], M.hits[0][4], M.hits[0][5]];
  M.hit = 1.7;
  M.step = [[1.58, 1.82, 0.9], ...M.step.slice(1)];
  M.hold = undefined;
  // The second blow (the wide return) as before: held wide a beat longer, then quicker.
  const at = (t) => H.findIndex((k) => Math.abs(k[0] - t) < 1e-3);
  H.splice(at(2.7) + 1, 0, [2.82, H[at(2.7)][1].slice(), H[at(2.7)][2].slice()]);
  H[at(3.0)][0] = 2.98;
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
// ---- the free (left) arm hangs at his side and swings with his momentum (0.53.3) ----
// Reid on 0.53.2: "I don't like how his non dominant hand hangs under his chest, as if he keeps it pulled up. Have it
// by his side and incorporate it into the momentum of his animations." A pendulum at the shoulder (~1 Hz, light
// damping) driven by what his body does: it lags back when he surges forward, flies forward when he stops, swings
// across when his trunk turns, and flies out in a fast turn. Keys that use the arm (the barge's guard, the throw)
// still pose it on top.
const GAOLER_OFFARM = { w: 2 * Math.PI * 1.0, z: 0.18, acc: 1.4, twist: 0.5, spin: 0.4 };
function gaolerOffArm(e, f, dt) {
  const c = f.ctrl.upperArmL;
  if (!c || dt <= 0 || dt > 0.1 || e.state === "dead") return;
  const S = f.offArm || (f.offArm = { x: 0, z: 0, vx: 0, vz: 0, y: null, w: 0, p: e.p.clone(), v: new T.Vector3() });
  const sp = e.spr || {},
    yaw = e.yaw + (sp.hips ? sp.hips.x[1] : 0) + (sp.spine ? sp.spine.x[1] : 0) + (sp.chest ? sp.chest.x[1] : 0);
  if (S.y === null) S.y = yaw;
  const w = Math.atan2(Math.sin(yaw - S.y), Math.cos(yaw - S.y)) / dt,
    al = clamp((w - S.w) / dt, -80, 80),
    v = e.p.clone().sub(S.p).divideScalar(dt),
    a = v.clone().sub(S.v).divideScalar(dt);
  S.y = yaw;
  S.w = w;
  S.p.copy(e.p);
  S.v.copy(v);
  const fw = clamp(a.x * Math.sin(e.yaw) + a.z * Math.cos(e.yaw), -25, 25),
    lat = clamp(a.x * Math.cos(e.yaw) - a.z * Math.sin(e.yaw), -25, 25), // + = toward his left
    O = GAOLER_OFFARM,
    K = O.w * O.w,
    C = 2 * O.z * O.w,
    n = Math.ceil(dt / 0.01),
    h = dt / n;
  for (let i = 0; i < n; i++) {
    S.vx += (-K * S.x - C * S.vx + O.acc * fw - O.twist * al) * h;
    S.vz += (-K * S.z - C * S.vz - O.acc * lat + O.spin * w * w) * h;
    S.x = clamp(S.x + S.vx * h, -1.2, 0.9);
    S.z = clamp(S.z + S.vz * h, -0.15, 1.0);
  }
  // 0.55.1: the whirl holds the chain overhead in this hand, so the pendulum lets go of it (eased).
  S.hold = T.MathUtils.lerp(S.hold || 0, e.state === "attack" && e.move && e.move.M.hook === "whirl" ? 1 : 0, 1 - Math.exp(-dt * 10));
  if (S.hold > 0.98) return;
  c.quaternion.multiply(_fq.setFromEuler(_fe.set(S.x * (1 - S.hold), 0, S.z * (1 - S.hold))));
  if (f.ctrl.forearmL) f.ctrl.forearmL.quaternion.multiply(_fq.setFromEuler(_fe.set(-0.35 * Math.abs(S.x), 0, 0))); // the elbow gives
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
      if (c && !K[i][at]) K[i][at] = c; // a key's own curve stands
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
// With the joint locks (0.53.2) the arm can't over-reach: ranges set to the measured reach.
FOE_MOVES.gslam.range = [0, 2.8];
FOE_MOVES.gsweep.range = [0, 2.4];
FOE_MOVES.gback.range = [0, 1.8];
FOE_MOVES.gturn.range = [0, 2.1];

// ---- joint locks (0.53.2, Reid: "his joints need locks. They're moving in crazy ways. Make normal human range
// locks on each joint") ----
// Applied last (after keys, feet and the arm IK, before the hook is placed), on each control's rotation from rest
// (the controls are identity at rest: arms hanging, legs straight). Each rotation splits into a twist about the bone
// and a swing of the bone; the swing's two parts and the twist are each held to a human range (radians):
// x = the swing about his side-to-side axis (flex/extend: arm forward is -, knee bend is +, spine forward is +),
// s = the other swing (about front-to-back for upright bones: + moves the bone toward his left; about up for
// the feet), t = the twist about the bone. Ranges after standard ROM tables (shoulder 170 flex / 50 ext / 170 abd,
// elbow 145, knee 140, hip 120 flex, ankle 45 plantar / 20 dorsi, spine segments ~30-50 deg).
const GAOLER_ROM = {
  hips: { x: [-0.6, 0.9], s: [-0.5, 0.5], t: [-1.7, 1.7] }, // the pelvis over planted feet (the ER strafe opens it ~90 deg)
  spine: { x: [-0.45, 0.95], s: [-0.45, 0.45], t: [-0.75, 0.75] },
  chest: { x: [-0.35, 0.6], s: [-0.35, 0.35], t: [-0.55, 0.55] },
  upperChest: { x: [-0.3, 0.4], s: [-0.25, 0.25], t: [-0.35, 0.35] },
  neck: { x: [-0.8, 0.9], s: [-0.6, 0.6], t: [-1.2, 1.2] },
  head: { x: [-0.6, 0.6], s: [-0.4, 0.4], t: [-0.7, 0.7] },
  clavicleL: { x: [-0.35, 0.35], s: [-0.2, 0.45], t: [-0.3, 0.3] },
  clavicleR: { x: [-0.35, 0.35], s: [-0.45, 0.2], t: [-0.3, 0.3] },
  // Across the body (s toward the other side) the arm goes ~70 deg once raised: the hook hand's backhand wind-up.
  upperArmL: { x: [-3.0, 0.9], s: [-1.2, 3.0], t: [-1.4, 1.4] },
  upperArmR: { x: [-3.0, 0.9], s: [-3.0, 1.2], t: [-1.4, 1.4] },
  forearmL: { x: [-2.5, 0.05], s: [-0.15, 0.15], t: [-1.4, 1.4] },
  forearmR: { x: [-2.5, 0.05], s: [-0.15, 0.15], t: [-1.4, 1.4] },
  handL: { x: [-1.2, 1.1], s: [-0.45, 0.45], t: [-0.3, 0.3] },
  handR: { x: [-1.2, 1.1], s: [-0.45, 0.45], t: [-0.3, 0.3] },
  thighL: { x: [-2.1, 0.5], s: [-0.4, 0.8], t: [-0.7, 0.7] },
  thighR: { x: [-2.1, 0.5], s: [-0.8, 0.4], t: [-0.7, 0.7] },
  shinL: { x: [-0.05, 2.45], s: [-0.1, 0.1], t: [-0.35, 0.35] },
  shinR: { x: [-0.05, 2.45], s: [-0.1, 0.1], t: [-0.35, 0.35] },
  footL: { x: [-0.45, 0.85], s: [-0.5, 0.5], t: [-0.5, 0.5] },
  footR: { x: [-0.45, 0.85], s: [-0.5, 0.5], t: [-0.5, 0.5] },
  toeL: { x: [-0.8, 0.8], s: [-0.1, 0.1], t: [-0.1, 0.1] },
  toeR: { x: [-0.8, 0.8], s: [-0.1, 0.1], t: [-0.1, 0.1] },
};
const GAOLER_ROM_CHILD = { hips: "spine", spine: "chest", chest: "upperChest", upperChest: "neck", neck: "head", clavicleL: "upperArmL", clavicleR: "upperArmR",
  upperArmL: "forearmL", upperArmR: "forearmR", forearmL: "handL", forearmR: "handR", thighL: "shinL", thighR: "shinR", shinL: "footL", shinR: "footR", footL: "toeL", footR: "toeR" };
const _rq = [new T.Quaternion(), new T.Quaternion(), new T.Quaternion()],
  _rv = [new T.Vector3(), new T.Vector3(), new T.Vector3()],
  _rX = new T.Vector3(1, 0, 0);
// The bone's axis in its control's space (toward its child at rest); the hand runs on from the forearm.
function gaolerRomAxes(f) {
  if (f.romAx) return f.romAx;
  const A = (f.romAx = {});
  for (const j in GAOLER_ROM) {
    const c = f.ctrl[j];
    if (!c) continue;
    const ch = f.ctrl[GAOLER_ROM_CHILD[j]];
    let a = ch ? ch.position.clone() : j.startsWith("hand") && f.ctrl["forearm" + j.slice(4)] ? c.position.clone() : j.startsWith("toe") ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0);
    if (a.lengthSq() < 1e-8) a.set(0, 1, 0);
    a.normalize();
    // The "s" swing axis: front-to-back for bones that run up or down, up for the feet and toes (they run forward).
    // Both made square to the bone, so swing and twist rebuild exactly.
    const x = _rX.clone().addScaledVector(a, -_rX.dot(a)).normalize(),
      s0 = Math.abs(a.y) > 0.6 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0),
      s = s0.addScaledVector(a, -s0.dot(a)).addScaledVector(x, -s0.dot(x)).normalize();
    A[j] = { a, x, s };
  }
  return A;
}
// And no joint turns faster than a man can turn it (deg/s, swinging iron): an arm-IK solution that flips from one
// frame to the next (the elbow passing its pole) becomes a quick turn instead of a pop.
const GAOLER_ROM_SPEED = { arm: 1300, trunk: 700, leg: 1000 };
// 0.55.0: run in two parts. "body" (trunk and legs) BEFORE the leg IK, so a clamp never drags a planted foot off its
// spot (it did, 6-40 cm); "arms" after the weapon-arm IK. No part = everything (old order).
// Soft joint limits (0.55.7): inside the last stretch of a range (a quarter of it, at most 0.35 rad) the joint slows
// into the edge (tanh) instead of stopping dead at it. The hard stops were most of the Gaoler's arm jerks (foe_jerk.py).
function romSoft(v, lo, hi) {
  const m = Math.min(0.35, 0.25 * (hi - lo));
  if (v > hi - m) return hi - m + m * Math.tanh((v - (hi - m)) / m);
  if (v < lo + m) return lo + m - m * Math.tanh((lo + m - v) / m);
  return v;
}
function gaolerLimits(f, dt = 1 / 60, part) {
  const A = gaolerRomAxes(f),
    P = f.romPrev || (f.romPrev = {}),
    O = f.romOut || (f.romOut = {});
  for (const j in A) {
    if (part && (part === "arms") !== /Arm|forearm|hand|clavicle/.test(j)) continue;
    const c = f.ctrl[j],
      L = GAOLER_ROM[j],
      { a, x, s } = A[j],
      q = c.quaternion;
    const o = O[j],
      lim = (/Arm|forearm|hand|clavicle/.test(j) ? GAOLER_ROM_SPEED.arm : /thigh|shin|foot|toe/.test(j) ? GAOLER_ROM_SPEED.leg : GAOLER_ROM_SPEED.trunk) * dt / 57.3;
    if (o && dt > 0 && dt < 0.1) {
      const turn = 2 * Math.acos(Math.min(1, Math.abs(o.dot(q))));
      // 0.55.7 soft cap: the allowed turn eases toward the cap (tanh) instead of cutting in at it (a kink each time it engaged)
      const allow = lim * Math.tanh(turn / lim);
      if (turn > 1e-6 && allow < turn - 1e-6) q.copy(o.clone().slerp(q, allow / turn));
    }
    // Twist about the bone: the quaternion's part along the axis.
    const d = q.x * a.x + q.y * a.y + q.z * a.z;
    let tw = 2 * Math.atan2(d, q.w);
    if (tw > Math.PI) tw -= 2 * Math.PI;
    if (tw < -Math.PI) tw += 2 * Math.PI;
    const pr = P[j] || (P[j] = { tw: 0, r: new T.Vector3() });
    // Kept continuous with last frame: a turn that passes half a circle stays on the side it came from, so the lock
    // holds it at the edge instead of flipping it to the far edge (a pop).
    tw = pr.tw + Math.atan2(Math.sin(tw - pr.tw), Math.cos(tw - pr.tw));
    const twQ = _rq[0].setFromAxisAngle(a, tw),
      sw = _rq[1].copy(q).multiply(_rq[2].copy(twQ).invert()); // swing = q * twist^-1
    if (sw.w < 0) sw.set(-sw.x, -sw.y, -sw.z, -sw.w);
    // The swing as a rotation vector, split on x and s.
    const sin = Math.sqrt(sw.x * sw.x + sw.y * sw.y + sw.z * sw.z),
      ang = 2 * Math.atan2(sin, sw.w),
      r = sin > 1e-6 ? _rv[0].set(sw.x, sw.y, sw.z).multiplyScalar(ang / sin) : _rv[0].set(0, 0, 0);
    if (pr.r.lengthSq() > 4 && r.dot(pr.r) < 0 && ang > 2) r.multiplyScalar((ang - 2 * Math.PI) / ang); // past 180 deg
    const rx = r.dot(x),
      rs = r.dot(s),
      cx = romSoft(rx, L.x[0], L.x[1]),
      cs = romSoft(rs, L.s[0], L.s[1]),
      ct = romSoft(tw, L.t[0], L.t[1]);
    if (cx !== rx || cs !== rs || ct !== tw) {
      // Rebuild: the clamped swing about x and s (whatever else the swing held, along the bone, is dropped).
      const v = _rv[1].copy(x).multiplyScalar(cx).addScaledVector(s, cs),
        va = v.length();
      const swQ = va > 1e-6 ? _rq[1].setFromAxisAngle(v.divideScalar(va), va) : _rq[1].identity();
      q.copy(swQ).multiply(_rq[0].setFromAxisAngle(a, ct));
    }
    O[j] = (O[j] || new T.Quaternion()).copy(q);
    // What was kept, for next frame's continuity.
    const d2 = q.x * a.x + q.y * a.y + q.z * a.z;
    pr.tw = pr.tw + Math.atan2(Math.sin(2 * Math.atan2(d2, q.w) - pr.tw), Math.cos(2 * Math.atan2(d2, q.w) - pr.tw));
    pr.r.copy(x).multiplyScalar(cx).addScaledVector(s, cs);
  }
}

// ---- harder (0.53.3, Reid: "I also want him to be harder. Maybe add some new attacks") ----
// The snare: crouched low, the chain let out and whipped round him at ankle height (~280 deg, the body drives it and
// the hook whips on past). Can't be parried or blocked low; roll through it. It trips: down, and the slam follows.
// The grab: his free hand. A short lunge and he seizes you (goes past a raised shield), hauls you up off your feet
// and drives you into the floor. Roll away or sidestep; a miss leaves him stumbling forward (an opening).
Object.assign(FOE_MOVES, {
  gsnare: { dur: 2.3, track: 0.5, range: [0, 3.8], open: 1.75, hit: 1.0, kind: "attack", parry: false, hook: "swing", by: ["hook", "chain"], knock: 1,
    sw: { out: [0.35, 0.85], back: [1.6, 2.0], low: true }, hits: [[0.92, 1.5, 14, "kick", 3.8, -1]], step: [[0.75, 1.05, 0.35]],
    update: (e, m) => {
      if (m.landed && !m.thenSet && knockActive()) (m.thenSet = true), (e.nextMove = "gslam"); // tripped: the slam
    } },
  ggrab: { dur: 2.1, track: 0.55, range: [0, 1.9], open: 0.8, hit: 0.6, kind: "attack", parry: false, armor: [0.35, 0.65], hits: [], step: [[0.38, 0.66, 0.9]],
    update: (e, m, t0, dt) => gaolerGrab(e, m, dt) },
});
for (const k of ["gsnare", "ggrab"]) FOE_MOVES[k].key = k;

FOE_HAND.gsnare = [[0, ...G_GUARD], [0.45, [-0.7, 0.65, -0.4], [0, 0, 1]], [0.72, [-0.75, 0.6, -0.45], [0, 0, 1]],
  [0.92, [-0.6, 0.55, 0.5], [0, 0, 1]], [1.05, [0.05, 0.5, 0.85], [0, 0, 1]], [1.2, [0.7, 0.55, 0.3], [0, 0, 1]],
  [1.45, [0.55, 0.75, 0.0], [0, 0, 1]], [2.3, ...G_GUARD]];
FOE_KEYS.gsnare = [[0, {}],
  [0.45, { hips: [0, -0.4, 0], spine: [0.45, -0.6, 0], chest: [0.1, -0.3, 0], thighL: [-0.7, 0, 0.1], shinL: [0.9, 0, 0], thighR: [-0.5, 0, -0.1], shinR: [0.7, 0, 0], by: -0.38 }],
  [0.72, { hips: [0, -0.5, 0], spine: [0.5, -0.7, 0], chest: [0.1, -0.35, 0], thighL: [-0.75, 0, 0.1], shinL: [0.95, 0, 0], thighR: [-0.55, 0, -0.1], shinR: [0.75, 0, 0], by: -0.42 }],
  [0.95, { hips: [0, 0.3, 0], spine: [0.5, 0.35, 0], chest: [0.1, 0.2, 0], thighL: [-0.7, 0, 0.1], shinL: [0.9, 0, 0], by: -0.42 }],
  [1.2, { hips: [0, 0.6, 0], spine: [0.45, 0.75, 0], chest: [0.1, 0.4, 0], thighR: [-0.6, 0, -0.1], shinR: [0.8, 0, 0], by: -0.4 }],
  [1.6, { hips: [0, 0.35, 0], spine: [0.3, 0.4, 0], by: -0.25 }], [2.3, {}]];
FOE_KEYS.ggrab = [[0, {}],
  [0.38, { spine: [0.2, 0.35, 0], chest: [0, 0.2, 0], upperArmL: [0.45, 0, 0.35], forearmL: [-0.6, 0, 0], thighR: [-0.3, 0, 0], by: -0.15 }],
  [0.6, { spine: [0.45, -0.25, 0], chest: [0.1, -0.15, 0], upperArmL: [-1.45, 0, 0.1], forearmL: [-0.15, 0, 0], neck: [-0.25, 0, 0], by: -0.22, bz: 0.12 }, "in"],
  [0.75, { spine: [0.4, -0.2, 0], upperArmL: [-1.35, 0, 0.1], forearmL: [-0.35, 0, 0], by: -0.2 }, "out"],
  [0.95, { spine: [0.1, -0.1, 0], upperArmL: [-1.9, 0, 0.1], forearmL: [-0.45, 0, 0], by: -0.1 }],
  [1.25, { spine: [-0.25, 0, 0], chest: [-0.1, 0, 0], upperArmL: [-2.5, 0, 0.1], forearmL: [-0.5, 0, 0], upperArmR: [-0.6, 0, -0.5], by: 0.02 }],
  [1.42, { spine: [0.65, 0, 0], chest: [0.2, 0, 0], neck: [-0.3, 0, 0], upperArmL: [-0.7, 0, 0.1], forearmL: [-0.2, 0, 0], by: -0.35 }, "in"],
  [1.7, { spine: [0.5, 0, 0], upperArmL: [-0.5, 0, 0.2], by: -0.3 }, "out"], [2.1, {}]];
// The grab: caught at 0.6 if you're in front of his hand and not rolling; held, lifted, then driven down at 1.42.
const GAOLER_GRAB = { at: 0.6, reach: 1.75, cos: 0.55, hold: 0.95, slam: 1.42, dmg: 26, miss: 1.55, collar: 1.4 };
function gaolerGrab(e, m, dt) {
  const G = GAOLER_GRAB,
    t = m.t;
  if (m.grab === undefined && t >= G.at) {
    const d = flatDist(e.p, player),
      ok = d < G.reach && Math.cos(direction(e.p, player) - e.yaw) > G.cos && Math.abs(player.y - e.p.y) < 1.2 && roll <= 0 && hp > 0 && !knockActive();
    m.grab = ok;
    if (ok) {
      sfxBlock && sfxBlock(0.25);
      sound(80, 0.3, "square", 0.06, 50);
      event("gaoler grab");
    } else m.t = Math.max(m.t, G.miss); // a miss: he stumbles on through it (the keys' recovery)
  }
  if (m.grab && t < G.slam) {
    // Held at his fist (0.55.7: lifted with it; before, the officer stood on the floor a stride away while the
    // empty fist went up, which Reid saw as "grip ... still a bit off"). The collar rides the fist, never below the
    // floor, above the fist or closer than a stride.
    e.f.rig.updateMatrixWorld(true);
    const fist = e.f.ctrl.handL.getWorldPosition(new T.Vector3()),
      want = e.p.clone().addScaledVector(gFwd(e), G.hold),
      fy = fist.clone().sub(e.p).dot(gFwd(e));
    if (fy > G.hold) want.addScaledVector(gFwd(e), Math.min(0.4, fy - G.hold));
    zoneBlock(player, vec(want.x - player.x, 0, want.z - player.z));
    if (m.fist0 === undefined) m.fist0 = fist.y;
    m.liftY = clamp(Math.min(Math.max(m.liftY || 0, fist.y - m.fist0 - 0.05), fist.y - e.p.y - G.collar + 0.15), 0, 0.9); // rises with the fist, collar never above it
    player.y = e.p.y + m.liftY;
    knight.rig.rotation.y = direction(player, e.p);
  }
  if (m.grab && !m.slammed && t >= G.slam) {
    m.slammed = true;
    player.y = e.p.y; // driven down onto the floor
    m.liftY = 0;
    guarding = 0; // seized: the shield is no use
    hurt = 0;
    roll = 0;
    const r = injure(G.dmg, "slam", e.p, e);
    if (r) m.landed = true;
    if (r === "hit" && hp > 0) knockPlayer(e.p);
    sparks(player.clone().setY(e.p.y + 0.1), vec(0, 1, 0), 1);
    foeBrainLanded(e, r);
  }
}
FOE_TYPES.G.moves.push("gsnare", "ggrab");
FOE_MOVES.gsweep.chain.push("gsnare");
FOE_MOVES.gbarge.chain.push("ggrab");
FOE_MOVES.gback.chain.push("ggrab");
Object.assign(FOE_TYPES.G, { rest: [0.15, 0.4], chainP: 0.7 });
Object.assign(GAOLER_STRING, { max: 5, breather: [1.0, 1.6] });
// 0.55.7 (Reid: "the gaoler is also too easy"): more health, takes a fourth cut before he flinches, reads faster,
// counters more often and rests less between strings.
Object.assign(FOE_TYPES.G, { hp: 175, poise: 4, react: 0.22, counter: 0.45, rest: [0.1, 0.3] });
Object.assign(GAOLER_STRING, { breather: [0.7, 1.2] });
{
  const A = FOE_TYPES.G.ans, back = A.back, turtle = A.turtle, counter = A.counter;
  A.back = (d) => (d < 3.4 && Math.random() < 0.5 ? "gsnare" : back(d)); // behind him: the snare covers his back too
  A.turtle = (d) => (d < 1.9 && Math.random() < 0.65 ? "ggrab" : turtle(d)); // a raised shield: he takes hold of you
  A.counter = (d) => (d < 1.8 && Math.random() < 0.3 ? "ggrab" : counter(d));
}
gaolerCurves("gsnare");
