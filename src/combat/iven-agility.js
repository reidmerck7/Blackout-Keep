/* Iven's agility pass (0.41.0, Luke's playtest: "unnaturally agile for his age"; plan: project files
   agility/plan.md, references frame-stepped by Astra: agility/astra-agility-brief.md and the two PDFs).
   Same tells, faster bodies:
   - TELL: the tell pose arrives early in the wind-up and is held "alive" (it keeps deepening and he keeps
     turning to you), then the strike snaps. No reference holds truly still (Gehrman, Godfrey, Margit).
   - HOLDS: tracking holds instead of feints (no reference pulls a tell back; FromSoft delays). Margit holds
     his cane 1.50-1.60 s across three takes.
   - Footwork between attacks: back-hops (ER heavy backstep: down by ~0.45 s, 1.2-1.5 BH), a high floaty
     back-hop (Margit free camera: 0.67 s in the air, crest ~0.43 s), a low glide that opens into an attack
     with its momentum (Godfrey's rushing slam), and side-skips while circling.
   Move choice (which attack, when) is unchanged: that is the AI thread's work. */
const AGILITY = {
  // Tell pose reached at this share of the (unheld) wind-up; the keys between the tell and the strike play
  // this much faster (a 0.15-0.3 s snap from leaving the tell to contact, as measured).
  tellAt: 0.55,
  snap: 0.6,
  // How much deeper the held pose sinks and coils while he holds it (fraction of the pose), and how fast.
  alive: 0.13,
  aliveIn: 0.5,
  minWind: 0.45, // no wind-up shorter than this, phase two included
  chainGap: 0.2, // was 0.35: the next move of a chain starts this long after the hit window
  cooldown: [0.15, 0.08], // was 0.38 / 0.22 (0.41.0: 0.25 / 0.12)
  // Tracking holds, per move: chance [phase one, phase two], length range. long = the rare Margit hold.
  holds: {
    slam: { p: [0.3, 0.4], len: [0.35, 0.65], long: 0.1, longLen: [1.2, 1.5] },
    leap: { p: [0.3, 0.4], len: [0.35, 0.65] },
    sweep: { p: [0.2, 0.2], len: [0.2, 0.45] },
    upswing: { p: [0.2, 0.2], len: [0.2, 0.45] },
    hook: { p: [0.2, 0.2], len: [0.2, 0.45] },
  },
  hopOpener: 0.25, // a slam or a cast from close range opens with a back-hop this often
  highHop: 0.35, // giving ground after a big move (slam, whirl, leaps): the high back-hop this often
  glide: { chance: 0.5, from: 3.4, to: 7, carry: 1.0 }, // far out (in his sizes): glide in and attack
  skip: 0.5, // chance of one side-skip while circling
  followAfterLand: 0.13, // Margit: the next attack starts 0.12-0.15 s after a back-hop lands
};
// Steps: authored like moves (iven-moves.js) but carry no blow. follow: the feet ride with him (keys are
// relative to his body), so a planted foot stays planted once the root stops. rootX: sideways travel
// (+ = his left). air [t, m]: the body off the floor; tuck lifts the feet further.
// land: when he is down again (a following attack starts AGILITY.followAfterLand after it).
const IVEN_STEPS = {
  // Heavy backstep (UBxqHGD4NGY 18:47, front take 19:04): both feet down within ~0.05 s, right toe first,
  // ~0.28 BH catch crouch. Ours: 0.47 s to land, ~2.2 m (1 BH; 1.3 BH is too far for the rotunda).
  hopBack: {
    duration: 0.72,
    land: 0.47,
    root: [[0, 0], [0.12, 0], [0.3, -1.25], [0.45, -1.86], [0.72, -1.86]],
    air: [[0, 0], [0.12, 0], [0.28, 0.23], [0.44, 0.02], [0.47, 0]],
    tuck: [[0, 0], [0.14, 0], [0.28, 0.12], [0.42, 0.02], [0.47, 0]],
    drop: [[0, 0], [0.09, 0.16], [0.14, 0.02], [0.3, -0.04], [0.47, 0.18], [0.52, 0.47], [0.62, 0.38], [0.72, 0.12]],
    shift: [[0, 0], [0.1, -0.08], [0.47, -0.15], [0.62, 0.05], [0.72, 0]],
    hips: [[0, 0, 0], [0.1, 0, 0.2], [0.3, 0, -0.05], [0.52, 0, 0.35], [0.72, 0, 0.1]],
    chest: [[0, 0, 0.1, 0], [0.1, 0, 0.35, 0], [0.3, 0, 0.0, 0], [0.52, 0, 0.55, 0], [0.72, 0, 0.25, 0]],
    feet: [[0, 0.17, 0.05, -0.17, -0.05], [0.1, 0.17, 0.05, -0.17, -0.05], [0.3, 0.2, -0.05, -0.2, -0.3],
      [0.44, 0.22, 0.25, -0.22, -0.32], [0.47, 0.22, 0.28, -0.22, -0.32], [0.72, 0.2, 0.2, -0.2, -0.25]],
  },
  // Margit's free-camera back-hop: feet clear by +0.10 s, crest 0.40-0.47 s, down at 0.75-0.78 s, feet
  // 0.33-0.54 BH up with the knees exchanging height, loaded crouch 0.25 BH.
  hopBackHigh: {
    duration: 1.2,
    land: 0.95,
    root: [[0, 0], [0.22, 0], [0.55, -1.05], [0.92, -1.86], [1.2, -1.86]],
    air: [[0, 0], [0.2, 0], [0.4, 0.34], [0.6, 0.45], [0.8, 0.3], [0.93, 0.03], [0.95, 0]],
    tuck: [[0, 0], [0.22, 0], [0.45, 0.25], [0.62, 0.35], [0.82, 0.15], [0.95, 0]],
    drop: [[0, 0], [0.16, 0.42], [0.22, 0.05], [0.6, -0.05], [0.95, 0.2], [1.0, 0.42], [1.2, 0.15]],
    shift: [[0, 0], [0.16, -0.1], [0.6, -0.15], [1.0, 0.06], [1.2, 0]],
    hips: [[0, 0, 0], [0.16, 0, 0.35], [0.4, 0, -0.15], [0.7, 0, 0.1], [1.0, 0, 0.35], [1.2, 0, 0.1]],
    chest: [[0, 0, 0.1, 0], [0.16, 0, 0.6, 0], [0.4, 0, -0.1, 0], [0.7, 0, 0.2, 0], [1.0, 0, 0.6, 0], [1.2, 0, 0.25, 0]],
    feet: [[0, 0.17, 0.05, -0.17, -0.05], [0.18, 0.17, 0.05, -0.17, -0.05], [0.5, 0.17, -0.1, -0.22, -0.25],
      [0.75, 0.2, 0.15, -0.2, -0.2], [0.92, 0.22, 0.25, -0.2, -0.3], [0.95, 0.22, 0.28, -0.2, -0.3], [1.2, 0.2, 0.2, -0.2, -0.25]],
  },
  // A low glide toward you (Gehrman's skating approach, Godfrey's rushing load): 0.45 s, ~2.2 m, feet
  // barely off the stone, chest low and on you. An attack usually comes straight out of it.
  glide: {
    duration: 0.5,
    land: 0.45,
    root: [[0, 0], [0.06, 0], [0.25, 0.95], [0.45, 1.86], [0.5, 1.9]],
    air: [[0, 0], [0.08, 0], [0.18, 0.05], [0.28, 0.02], [0.36, 0.05], [0.45, 0]],
    drop: [[0, 0], [0.06, 0.18], [0.2, 0.26], [0.45, 0.3], [0.5, 0.28]],
    shift: [[0, 0], [0.06, -0.06], [0.2, 0.14], [0.45, 0.12], [0.5, 0.08]],
    hips: [[0, 0, 0], [0.06, 0, 0.15], [0.2, 0, 0.3], [0.5, 0, 0.25]],
    chest: [[0, 0, 0.1, 0], [0.06, 0, 0.3, 0], [0.2, 0, 0.55, 0], [0.5, 0, 0.45, 0]],
    feet: [[0, 0.17, 0.05, -0.17, -0.05], [0.06, 0.17, 0.05, -0.17, -0.05], [0.2, 0.2, -0.35, -0.2, 0.4],
      [0.34, 0.2, 0.45, -0.2, -0.3], [0.45, 0.2, 0.3, -0.2, -0.15], [0.5, 0.2, 0.25, -0.2, -0.1]],
  },
  // A side-skip while circling: lead foot, then the trail foot, ~1.4 m in 0.32 s, chest on you throughout.
  skipL: {
    duration: 0.5,
    land: 0.3,
    rootX: [[0, 0], [0.05, 0], [0.18, 0.75], [0.3, 1.18], [0.5, 1.18]],
    air: [[0, 0], [0.06, 0], [0.15, 0.06], [0.26, 0.01], [0.3, 0]],
    drop: [[0, 0], [0.05, 0.12], [0.15, 0.04], [0.3, 0.2], [0.5, 0.08]],
    shift: [[0, 0], [0.5, 0]],
    hips: [[0, 0, 0], [0.05, 0.12, 0.08], [0.3, 0.05, 0.15], [0.5, 0, 0.05]],
    chest: [[0, 0, 0.1, 0], [0.05, -0.08, 0.15, 0.06], [0.3, 0, 0.25, -0.05], [0.5, 0, 0.12, 0]],
    feet: [[0, 0.17, 0.05, -0.17, -0.05], [0.05, 0.17, 0.05, -0.17, -0.05], [0.17, -0.05, 0.05, -0.45, -0.05],
      [0.27, 0.15, 0.05, -0.35, -0.05], [0.3, 0.17, 0.05, -0.2, -0.05], [0.5, 0.17, 0.05, -0.17, -0.05]],
  },
};
// The mirror for skipping to his right.
IVEN_STEPS.skipR = {
  ...IVEN_STEPS.skipL,
  rootX: IVEN_STEPS.skipL.rootX.map(([t, x]) => [t, -x]),
  hips: IVEN_STEPS.skipL.hips.map(([t, y, p]) => [t, -y, p]),
  chest: IVEN_STEPS.skipL.chest.map(([t, y, p, r]) => [t, -y, p, -r]),
  feet: IVEN_STEPS.skipL.feet.map(([t, lx, lz, rx, rz]) => [t, -rx, rz, -lx, lz]),
};
// Steps share the move machinery: the clapper stays in the ready grip, swinging a little with the body.
for (const k in IVEN_STEPS) {
  const S = IVEN_STEPS[k];
  S.step = true;
  S.follow = true;
  S.grip = [[0, ...IVEN_READY.grip], [S.land * 0.5, IVEN_READY.grip[0], IVEN_READY.grip[1] + 0.08, IVEN_READY.grip[2] - 0.05],
    [S.land + 0.08, IVEN_READY.grip[0], IVEN_READY.grip[1] - 0.06, IVEN_READY.grip[2] + 0.04], [S.duration, ...IVEN_READY.grip]];
  S.aim = [[0, ...IVEN_READY.aim], [S.duration, ...IVEN_READY.aim]];
  if (!S.root) S.root = [[0, 0], [S.duration, 0]];
  IVEN_MOVES[k] = S;
}
// The tell's time warp for the wind-up (iven-anim.js ivenMoveTime): real time -> key time, and how
// "alive" the held pose is (0..1). M.tell is the authored key time of the tell pose.
function ivenTellTime(m, M, t) {
  const base = (M.spans && M.spans.wind) || m.baseWind || m.wind,
    W = m.wind,
    h = m.hold || 0,
    snapK = Math.max(0, base - M.tell),
    snapR = Math.min(snapK * AGILITY.snap, 0.4 * W),
    arrive = Math.min(AGILITY.tellAt * (W - h), W - snapR - 0.05);
  if (t < arrive) return { t: (t / arrive) * M.tell, alive: 0 };
  if (t < W - snapR) return { t: M.tell, alive: ease(clamp((t - arrive) / AGILITY.aliveIn, 0, 1)) };
  const u = (t - (W - snapR)) / Math.max(snapR, 1e-4),
    held = ease(clamp((W - snapR - arrive) / AGILITY.aliveIn, 0, 1));
  return { t: M.tell + u * snapK, alive: held * (1 - u) };
}
// Until when he keeps turning to you in a wind-up (keeperAI): through the held tell, up to the snap.
function ivenTrackUntil(m) {
  const M = IVEN_MOVES[m.type];
  if (M && M.step) return 1e9;
  if (!M || M.tell === undefined) return m.wind * 0.76 + (m.hold || 0) * 0.5;
  const base = (M.spans && M.spans.wind) || m.baseWind || m.wind,
    snapR = Math.min(Math.max(0, base - M.tell) * AGILITY.snap, 0.4 * m.wind);
  return m.wind - snapR - 0.08;
}
// Start a step (no blow). next: a move to start as it lands ("*" = pick one as usual), with nextOpts.
function startStep(type, next, nextOpts) {
  const S = IVEN_STEPS[type];
  move = {
    type,
    step: true,
    wind: 0,
    baseWind: 0,
    windScale: 1,
    hold: 0,
    active: S.land,
    recover: S.duration - S.land,
    t: 0,
    aim: direction(keeper, player),
    target: player.clone(),
    hits: new Set(),
    next,
    nextOpts: nextOpts || {},
  };
}
