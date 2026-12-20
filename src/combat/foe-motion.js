/* The Gaoler method on the fodder (0.55.2 Watchman; 0.55.3 the Thrower; the Crawler's planted trot is foeCrawlFeet in foe-feet.js). Reid: "Regular enemies seem
   unchanged, and animations need revamps as well." Plan: project files enemy-revamp/anim-natural-plan.md.
   Measured first (tools/review/foe_motion.py TYPE=W): every Watchman cut peaked at 3.4-7.8 m/s at the hand with
   the arm moving before the body in half of them (lead -0.08 to -0.63 s): an arm swinging on a still trunk.
   Per type, generalised from foe-gaoler-motion.js rather than copied:
   - a stiffer spring with a longer hips -> chest -> arm -> hand wave (the hips fire first, the arm is thrown);
   - key curves: snap into the coil ("out"), hold, speed up into contact ("in"), fast follow-through;
   - the trunk turns toward where the sword hand is about to be (foeBodyLead);
   - human joint ranges and joint speed caps (GAOLER_ROM is human ranges on the shared bone names);
   - the shield arm swings with his momentum, on a short leash (the pendulum at a third of the Gaoler's swing),
     so the shield moves with weight but stays up; foeShieldClear still keeps it out of his body;
   - recoveries ~25% shorter after the last cut so they chain like the Gatefront soldiers (Astra: ~1.0 s to guard). */
const FOE_MOTION = {
  W: {
    spring: { w: 2 * Math.PI * 6.5, z: 0.45 },
    lag: { chest: 0.03, upperChest: 0.04, neck: 0.05, head: 0.06, clavicleL: 0.04, clavicleR: 0.045, upperArmL: 0.06, upperArmR: 0.07, forearmL: 0.08, forearmR: 0.095, handL: 0.1, handR: 0.11 },
    handLag: 0.05,
    lead: 0.45, // share of the bearing to the coming hand the trunk turns
    offArm: 0.35,
    squeeze: 0.75,
    moves: ["combo", "overhead", "thrust", "bash", "lunge", "sweep", "charge", "feint", "rising", "counter"],
  },
  // 0.55.3 Thrower: throws are thrown by the body too; the free (left) hand swings with him; the knife is quick.
  T: {
    spring: { w: 2 * Math.PI * 6.5, z: 0.45 },
    lag: { chest: 0.03, upperChest: 0.04, neck: 0.05, head: 0.06, clavicleL: 0.04, clavicleR: 0.045, upperArmL: 0.06, upperArmR: 0.07, forearmL: 0.08, forearmR: 0.095, handL: 0.1, handR: 0.11 },
    handLag: 0.04,
    lead: 0.4,
    offArm: 0.8,
    squeeze: 0.8,
    moves: ["lob", "flick", "scatter", "fan", "fireline", "flare", "panic", "knife"],
  },
};
for (const t in FOE_MOTION) {
  const D = FOE_MOTION[t];
  FOE_SPRING_T[t] = D.spring;
  FOE_LAG_T[t] = D.lag;
  FOE_HAND_LAG[t] = D.handLag;
  for (const k of D.moves) {
    const M = FOE_MOVES[k];
    if (!M) continue;
    // A throw's release stands in for a hit window (the curves and the squeeze key off the windows).
    const real = M.hits,
      proxy = !real.length && M.throws ? M.throws.map((th) => [th.at - 0.06, th.at + 0.04]) : null;
    if (!real.length && !proxy) continue;
    if (proxy) M.hits = proxy;
    if (D.squeeze) gaolerSqueeze(k, D.squeeze);
    gaolerCurves(k);
    if (proxy) {
      // the squeeze moved the windows' recovery only; the throws' own times are before it and stay
      M.hits = real;
    }
  }
}
// The trunk leads the sword hand: hips, spine and chest turn toward where the hand is about to be, measured from
// the move's own first (guard) key.
function foeBodyLead(e, f) {
  const D = FOE_MOTION[e.type],
    m = e.state === "attack" && e.move,
    K = D && m && FOE_HAND[m.k];
  if (!K) return;
  const w = clamp(Math.min(m.t / 0.15, (m.M.dur - m.t) / 0.2), 0, 1),
    H = foeHandAt(K, m.t + 0.05).pos,
    g = Math.atan2(K[0][1][0], K[0][1][2]),
    y = w * D.lead * clamp(Math.atan2(H.x, H.z) - g, -1.6, 1.6);
  for (const [j, s] of [["hips", 0.4], ["spine", 0.35], ["chest", 0.25]]) if (f.ctrl[j]) f.ctrl[j].quaternion.multiply(_fq.setFromEuler(_fe.set(0, y * s, 0)));
}
// The free / shield arm on the Gaoler's pendulum, scaled per type (FOE_MOTION[t].offArm).
function foeOffArm(e, f, dt) {
  const D = FOE_MOTION[e.type];
  if (!D || !D.offArm) return;
  const c = f.ctrl.upperArmL;
  if (!c) return;
  const before = c.quaternion.clone(),
    fb = f.ctrl.forearmL && f.ctrl.forearmL.quaternion.clone();
  gaolerOffArm(e, f, dt);
  c.quaternion.copy(before.slerp(c.quaternion, D.offArm));
  if (fb) f.ctrl.forearmL.quaternion.copy(fb.slerp(f.ctrl.forearmL.quaternion, D.offArm));
}
// AI ranges set to the measured blade reach (foe_hits.py W, 0.55.2): several reached for him from out of range.
Object.assign(FOE_MOVES.overhead, { range: [0, 1.9] });
Object.assign(FOE_MOVES.sweep, { range: [0, 1.5] });
Object.assign(FOE_MOVES.counter, { range: [0, 1.7] });
Object.assign(FOE_MOVES.rising, { range: [0, 1.9] });
Object.assign(FOE_MOVES.thrust, { range: [1.2, 2.3] });
Object.assign(FOE_MOVES.feint, { range: [1.0, 1.9] });
