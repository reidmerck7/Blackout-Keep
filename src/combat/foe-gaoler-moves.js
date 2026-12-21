/* The Gaoler rework, moves and life (plan: project files enemy-revamp/gaoler-rework-plan.md B and C; Reid on 0.50.1:
   "he slides, he's not agile, he's slow, and repetitive ... I expected more combos. I LOVE the grab and pull").
   - Strings: his moves now chain about half the time (FOE_TYPES.G.chainP; before, his chain lists never fired): the
     sweep runs on into a backhand, a barge or the slam; the backhand into the slam or the barge; the barge into the
     slam or the sweep. Any string can stop early, so you can't learn its length.
   - New moves: gback (the backhand return), gwhip (a hop back out of your reach with a mace blow as he lands),
     gturn (you got behind him: he wheels round with a wide swing), gcharge (a run-up barge across the room).
   - The grab and pull keeps its cast, catch and yank, and now ends four ways: the strike as before, a stomp, a throw
     over his shoulder, or (caught from under ~4 m) a trip that drops you and the slam that follows.
   - Life: the hook hangs from his fist on a short length of chain and swings (simulated) whenever he isn't using it,
     his heavy gait rolls the shoulders and drops the hips on each step, and in a fight he shuffles side to side like
     Iven does, only heavier (foe-brain.js foeGuardDrift with his own FOE_TYPES.G.drift).
   Times are seconds from the move's start, final (no retime). */
const G_GUARD2 = [[-0.25, 0.95, 0.3], [0, -0.3, 1]];
Object.assign(FOE_MOVES, {
  // The backhand: from his left across his front to his right, quick, short step in.
  gback: { dur: 1.6, track: 0.3, range: [0, 3.0], open: 0.95, hit: 0.45, kind: "attack", parry: true,
    hits: [[0.38, 0.62, 16, "sweep", 2.9, -0.1]], step: [[0.15, 0.5, 0.55]], chain: ["gslam", "gbarge"], chainAt: 0.95 },
  // Hop back out of reach, the mace blow on landing.
  gwhip: { dur: 1.7, track: 0.4, range: [0, 1.4], open: 1.05, hit: 0.72, kind: "attack", parry: true, evade: [0.05, 0.36],
    hits: [[0.66, 0.84, 14, "sweep", 2.8, 0.3]], step: [[0.05, 0.38, -1.1], [0.5, 0.74, 0.75]], air: [0.05, 0.36, 0.14] },
  // You're behind him: he wheels round (fast tracking) with a swing that covers his whole back.
  gturn: { dur: 1.8, track: 0.5, range: [0, 3.2], open: 1.05, hit: 0.62, kind: "attack", parry: true,
    hits: [[0.52, 0.8, 18, "sweep", 3.1, -1]], step: [[0.2, 0.6, 0.45]], chain: ["gslam", "gbarge"], chainAt: 1.05 },
  // A run-up shoulder barge from across the room; breaks a guard, knocks you down.
  gcharge: { dur: 2.4, track: 0.9, range: [4.5, 9.5], open: 1.5, hit: 1.15, kind: "gap", parry: false, guardBreak: 1, knock: 1, armor: [0.3, 1.3], by: ["body"],
    hits: [[1.08, 1.32, 18, "bash", 2.1, 0.4]], step: [[0.25, 1.25, 5.6]] },
});
for (const k of ["gback", "gwhip", "gturn", "gcharge"]) FOE_MOVES[k].key = k;
// The strings (chain lists on his older moves).
FOE_MOVES.gsweep.chain = ["gback", "gbarge", "gslam"];
FOE_MOVES.gsweep.chainAt = 3.3;
FOE_MOVES.gbarge.chain = ["gslam", "gsweep", "gback"];
Object.assign(FOE_TYPES.G, {
  moves: ["gslam", "gsweep", "gcast", "gswing", "gdrag", "gbarge", "gspin", "gstep", "gback", "gwhip", "gturn", "gcharge"],
  rest: [0.25, 0.55],
  chainP: 0.6,
  drift: { speed: 0.95, go: [0.45, 1.0], hold: [0.12, 0.35] },
});
Object.assign(FOE_TYPES.G.ans, {
  evade: () => (Math.random() < 0.45 ? "gwhip" : "gstep"),
  back: (d) => (d < 3.2 ? "gturn" : d < 7 ? "gdrag" : null),
  counter: (d) => (d < 2.2 ? (Math.random() < 0.5 ? "gbarge" : "gback") : d < 4.4 ? "gswing" : d < 8 ? "gcast" : null),
});

Object.assign(FOE_HAND, {
  gback: [[0, ...G_GUARD2], [0.25, [0.6, 1.3, -0.1], [0.5, 0.5, -0.6]], [0.45, [0.0, 1.05, 0.85], [-0.2, -0.1, 1]],
    [0.62, [-0.65, 1.0, 0.25], [-0.9, -0.2, 0.1]], [1.0, [-0.5, 0.95, 0.3], [-0.6, -0.4, 0.5]], [1.6, ...G_GUARD2]],
  gwhip: [[0, ...G_GUARD2], [0.3, [-0.25, 1.95, -0.25], [0, 0.4, -0.9]], [0.6, [-0.05, 1.5, 0.75], [0, -0.1, 1]], [0.72, [0, 1.05, 1.2], [0, -0.6, 0.8]],
    [1.0, [0, 0.75, 0.95], [0, -0.9, 0.4]], [1.7, ...G_GUARD2]],
  gturn: [[0, ...G_GUARD2], [0.3, [0.65, 1.35, -0.2], [0.4, 0.4, -0.8]], [0.62, [-0.1, 1.0, 0.95], [-0.3, -0.1, 1]],
    [0.8, [-0.75, 1.0, 0.2], [-0.95, -0.2, 0]], [1.2, [-0.55, 0.95, 0.3], [-0.6, -0.4, 0.5]], [1.8, ...G_GUARD2]],
});
Object.assign(FOE_KEYS, {
  gback: [[0, {}], [0.25, { spine: [0.05, 0.6, 0], chest: [0, 0.3, 0], by: -0.06 }], [0.45, { spine: [0.2, -0.2, 0], chest: [0, -0.1, 0], by: -0.12, bz: 0.06 }],
    [0.62, { spine: [0.25, -0.65, 0], chest: [0, -0.3, 0], by: -0.14 }], [1.0, { spine: [0.15, -0.4, 0], by: -0.1 }], [1.6, {}]],
  gwhip: [[0, {}], [0.12, { spine: [-0.1, 0, 0], by: -0.1 }], [0.3, { spine: [-0.3, 0, 0], chest: [-0.1, 0, 0] }],
    [0.72, { spine: [0.45, 0, 0], chest: [0.15, 0, 0], neck: [-0.2, 0, 0], by: -0.22 }], [1.0, { spine: [0.4, 0, 0], by: -0.2 }], [1.7, {}]],
  gturn: [[0, {}], [0.3, { spine: [0.05, 0.75, 0], chest: [0, 0.35, 0], by: -0.08 }], [0.62, { spine: [0.2, -0.2, 0], by: -0.14, bz: 0.08 }],
    [0.8, { spine: [0.3, -0.75, 0], chest: [0, -0.35, 0], by: -0.16 }], [1.2, { spine: [0.2, -0.45, 0], by: -0.12 }], [1.8, {}]],
  gcharge: [[0, {}], [0.3, { spine: [0.3, -0.4, 0], upperArmL: [-0.3, 0, 0.5], forearmL: [-1.3, 0, 0], by: -0.1 }],
    [1.0, { spine: [0.4, -0.7, 0], chest: [0, -0.3, 0], upperArmL: [-0.4, 0, 0.7], forearmL: [-1.5, 0, 0], by: -0.16 }],
    [1.18, { spine: [0.45, -0.85, 0], chest: [0, -0.35, 0], upperArmL: [-0.4, 0, 0.7], forearmL: [-1.5, 0, 0], by: -0.2, bz: 0.18 }],
    [1.7, { spine: [0.25, -0.4, 0], by: -0.12 }], [2.4, {}]],
});

// ---- the grab and pull's four endings ----
// Chosen as the cast starts; applied to the cast's follow-up blow (foes.js foeAttackUpdate) and posed here.
const GAOLER_FINISH = {
  strike: null,
  stomp: { dmg: 20, type: "slam", knock: true },
  throw: { dmg: 24, type: "slam", knock: true, at: 1.88, lift: [1.5, 1.76] }, // 0.55.7: caught, hoisted, then thrown
  trip: { dmg: 10, type: "kick", knock: true, then: "gslam" },
};
function gaolerFinishPick(e) {
  if (flatDist(e.p, player) < 4) return "trip";
  const r = Math.random();
  return r < 0.34 ? "strike" : r < 0.67 ? "stomp" : "throw";
}
const GAOLER_FINISH_KEYS = {
  stomp: [[1.2, {}], [1.38, { thighR: [-1.25, 0, 0], shinR: [1.35, 0, 0], spine: [-0.15, 0, 0] }], [1.52, { thighR: [-0.35, 0, 0], shinR: [0.3, 0, 0], spine: [0.3, 0, 0], by: -0.12 }], [2.0, {}]],
  // Both fists take him as he arrives (1.47), hoist him to the chest (1.76), then hurl him down past (1.88).
  throw: [[1.3, {}], [1.5, { upperArmL: [-1.2, 0, 0.25], upperArmR: [-1.2, 0, -0.25], forearmL: [-0.9, 0, 0], forearmR: [-0.9, 0, 0], spine: [0.15, 0, 0], by: -0.12 }],
    [1.76, { upperArmL: [-2.2, 0, 0.2], upperArmR: [-2.2, 0, -0.2], forearmL: [-0.5, 0, 0], forearmR: [-0.5, 0, 0], spine: [-0.3, 0, 0], chest: [-0.1, 0, 0], by: 0.02 }],
    [1.9, { upperArmL: [-0.9, 0, 0.2], upperArmR: [-0.9, 0, -0.2], forearmL: [-0.2, 0, 0], forearmR: [-0.2, 0, 0], spine: [0.6, 0, 0], chest: [0.2, 0, 0], by: -0.2 }, "in"],
    [2.3, {}]],
  trip: [[1.15, {}], [1.4, { spine: [0.35, -0.3, 0], upperArmR: [0.4, -0.3, -0.3], forearmR: [-1.0, 0, 0], by: -0.22 }], [1.8, {}]],
};
function gaolerFinishPose(e, f, acc) {
  const m = e.move,
    K = m && m.k === "gcast" && GAOLER_FINISH_KEYS[m.finish];
  if (!K || m.t < K[0][0] || m.t > K[K.length - 1][0]) return;
  const P = foeKeyPose(K, m.t);
  foeLayer(f, P.a, P.b, P.u, 1, acc);
}

// ---- the hook hanging from his fist ----
// When the hook isn't in use it hangs ~0.45 m below his right fist on the chain and swings as a pendulum (verlet),
// carried by his walk, turns and the fist's own motion.
const GAOLER_HANG = { len: 0.45, damp: 1.6, g: 9.8 };
function gaolerHang(e, dt) {
  const f = e.f;
  if (!f || !f.foeHook || !f.rig.visible) return false;
  const busy = e.state === "attack" && e.move && (e.move.M.hook || FOE_HAND[e.move.k]);
  if (busy || e.state === "dead") {
    f.hang = null;
    return false;
  }
  f.rig.updateMatrixWorld(true);
  const a = f.ctrl.handR.localToWorld(new T.Vector3(0, -0.09, 0.02)),
    len = GAOLER_HANG.len * f.rig.scale.x;
  let H = f.hang;
  if (!H || H.p.distanceTo(a) > len * 3) H = f.hang = { p: a.clone().add(new T.Vector3(0, -len, 0)), q: a.clone().add(new T.Vector3(0, -len, 0)) };
  const h = Math.min(dt, 1 / 30),
    v = H.p.clone().sub(H.q).multiplyScalar(Math.exp(-GAOLER_HANG.damp * h));
  H.q.copy(H.p);
  H.p.add(v);
  H.p.y -= GAOLER_HANG.g * h * h;
  H.p.sub(a).setLength(len).add(a); // the chain's length
  const floor = e.p.y + 0.06;
  if (H.p.y < floor) H.p.y = floor;
  gaolerHookAt(f, H.p, H.p.clone().sub(a));
  return true;
}

// ---- his heavy gait ----
// Over the borrowed walk cycle: hips drop at each heel strike, the shoulders roll against the hips, the arms swing wide.
function gaolerGait(e, f, acc) {
  const w = clamp(Math.abs(e.v || 0) / 1.2, 0, 1);
  if (w < 0.02) return;
  const ph = e.leg * Math.PI * 2;
  foeLayer(f, {
    chest: [0, 0.14 * Math.sin(ph), 0.04 * Math.sin(ph)],
    spine: [0.04, -0.06 * Math.sin(ph), 0],
    upperArmL: [0, 0, 0.18 + 0.06 * Math.sin(ph)],
    upperArmR: [0, 0, -0.18 + 0.06 * Math.sin(ph)],
    neck: [0, -0.08 * Math.sin(ph), 0],
  }, {}, 0, w, acc);
  acc.by -= w * (0.035 + 0.03 * Math.abs(Math.cos(ph)));
}
