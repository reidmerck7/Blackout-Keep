/* Iven's answer to a flurry (0.37.0, Luke's playtest; plan: project files punish/plan.md).
   Three light cuts that land, each within PUNISH.gap of the last, and he is rocked back, drives the
   clapper into the floor and folds over it gathering power, then snaps upright with his arms flung
   wide: a ring of dust and grit tears outward from his feet. It does no damage, but it throws the
   officer onto his back (knockdown.js) unless he rolls through it, and the Falling sky follows, timed
   off the knockdown (iven-skyfall.js, knockFollow) to land just after he can act again.
   Hyper armour throughout: cuts land on his guard but neither stagger him nor start a new count.
   No lights (Reid's lighting rule): dust, a ring on the floor, a crack and sound. */
const PUNISH = {
  gap: 1.5, // seconds allowed between the cuts of a streak
  every: [14, 10], // cooldown, phase one / two; inside it three cuts get the quick yoke check instead
  scale: [1, 0.86], // wind-up (stagger + keel) speed: phase two keels ~0.75 s instead of 0.95
  release: 0.12, // seconds from the end of the wind-up to the wave leaving his feet (the snap upright)
  wave: [0.4, 6.5, 0.35, 0.55], // from, to (m), seconds, half the band's width
  push: 1.15, // knockdown throw, times KNOCK.push
};
const punishState = { ready: 0, pending: false, wave: null, mesh: null, inner: null, grit: null, rumble: 0 };
(() => {
  const ring = (inner, color, opacity) => {
    const m = new T.Mesh(
      new T.RingGeometry(inner, 1, 96),
      new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    );
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    m.renderOrder = 2;
    scene.add(m);
    return m;
  };
  punishState.mesh = ring(0.86, 0xb8ad98, 0);
  punishState.inner = ring(0.94, 0x8a8172, 0);
})();
// Floor grit drawn in toward him while he gathers, then the ring of dust the wave throws up.
const punishGrit = makeBurst(70, 0x5f584e, 0.06, 1.0, false);
const punishDust = makeBurst(90, 0x746b5f, 0.1, 1.3, false);

// Called from ivenStruck for every cut that lands. Returns true when the punish should start.
function punishCount(heavy) {
  const now = elapsed;
  if (heavy) {
    iven2.hits.length = 0;
    return false;
  }
  if (iven2.hits.length && now - iven2.hits[iven2.hits.length - 1] > PUNISH.gap) iven2.hits.length = 0;
  iven2.hits.push(now);
  return iven2.hits.length >= 3;
}
function punishReady() {
  return punishState.ready <= 0;
}
// Start it now (bellkeeper.js): the move, the cooldown.
function punishStart() {
  const q = iven2.quick ? 1 : 0;
  punishState.ready = PUNISH.every[q];
  punishState.pending = false;
  ivenAnim.react = null; // his own stagger takes over from the hit reaction
  move = null;
  chooseMove("punish", { noChain: true, scale: PUNISH.scale[q] });
  move.punish = { fired: false, knocked: false, gather: 0 };
  event("punish");
}
// Every frame of the move (keeperAI).
function punishUpdate(m, dt) {
  const P = m.punish,
    M = IVEN_MOVES.punish,
    t = ivenMoveTime(m, M);
  // The clapper goes into the floor.
  if (!P.planted && t >= M.plant) {
    P.planted = true;
    sound(52, 0.22, "triangle", 0.18, 28);
    sfxNoise({ type: "lowpass", f0: 700, f1: 200, q: 0.7, dur: 0.3, gain: 0.25 });
    skyDustAt(clapperState.tip, 0.35, false);
  }
  // Gathering: a rising rumble and creak, grit lifting off the floor and drawn in toward him.
  if (t >= M.keel[0] && t < M.keel[1]) {
    const u = (t - M.keel[0]) / (M.keel[1] - M.keel[0]);
    P.gather -= dt;
    if (P.gather <= 0) {
      P.gather = 0.24 - 0.12 * u;
      sfxTone({ f0: 38 + 30 * u, f1: 42 + 34 * u, type: "sawtooth", dur: 0.3, gain: 0.05 + 0.1 * u, attack: 0.08 });
      if (u > 0.4) sfxNoise({ type: "bandpass", f0: 260 + 400 * u, f1: 300 + 500 * u, q: 3, dur: 0.18, gain: 0.04 + 0.06 * u });
      const a = Math.random() * Math.PI * 2,
        r = 2.2 + 1.6 * Math.random(),
        at = vec(keeper.x + Math.sin(a) * r, 0, keeper.z + Math.cos(a) * r);
      at.y = floorHeight(at.z, at.x) + 0.04;
      fireBurst(punishGrit, at, vec(0, 0.5, 0), 0.5 + 0.5 * u, [0.4, 0.4], 0.6);
      // Drawn inward and lifted, light enough to hang.
      const inward = vec(keeper.x - at.x, 0, keeper.z - at.z).normalize();
      punishGrit.vel.forEach((v) => {
        v.x = inward.x * (1.6 + Math.random()) + (Math.random() - 0.5) * 0.3;
        v.z = inward.z * (1.6 + Math.random()) + (Math.random() - 0.5) * 0.3;
        v.y = 2.2 + Math.random() * 1.6;
      });
    }
  }
  // The release: he snaps upright, arms wide, and the wave leaves his feet.
  if (!P.fired && m.t >= m.wind + PUNISH.release) {
    P.fired = true;
    punishState.wave = { at: keeper.clone(), t: 0, done: false };
    sfxTone({ f0: 64, f1: 26, type: "sine", dur: 1.1, gain: 0.7 });
    sfxNoise({ type: "lowpass", f0: 1400, f1: 120, q: 0.6, dur: 0.9, gain: 0.5 });
    sfxNoise({ type: "bandpass", f0: 2400, f1: 600, q: 1.2, dur: 0.45, gain: 0.18 });
    chime(49);
    skyCrack(keeper, 2.2);
    skyDustAt(keeper, 1, true);
    const at = vec(keeper.x, floorHeight(keeper.z, keeper.x) + 0.05, keeper.z);
    fireBurst(punishDust, at, vec(0, 0.1, 0), 1, [5, 5], 2.4);
    punishDust.vel.forEach((v) => {
      const h = Math.hypot(v.x, v.z) || 1;
      v.x = (v.x / h) * (9 + Math.random() * 6);
      v.z = (v.z / h) * (9 + Math.random() * 6);
      v.y = 0.4 + Math.random() * 1.4;
    });
    cameraKick(direction(player, keeper) + Math.PI, 0.05);
    event("punish wave");
  }
}
// Every frame (keeperAI), whatever move he has gone on to: the wave's reach.
function punishWaveHit(dt) {
  const W = punishState.wave;
  punishState.ready -= dt;
  if (!W) return;
  W.t += dt;
  const [r0, r1, dur, half] = PUNISH.wave;
  if (W.t > dur + 0.25) {
    punishState.wave = null;
    return;
  }
  const r = r0 + (r1 - r0) * Math.min(1, W.t / dur),
    d = flatDist(W.at, player);
  if (W.t <= dur) blastBreaks(W.at, r - half, r + half);
  // It reaches him once; a roll's i-frames (or already being down, or dead) let it pass.
  if (!W.done && W.t <= dur && d < r + half) {
    W.done = true;
    if (phase === "duel" && hp > 0 && roll <= 0 && hurt <= 0 && !knockActive()) {
      knockPlayer(W.at, { push: KNOCK.push * PUNISH.push });
      W.knocked = true;
      iven2.hits.length = 0;
      event("punish knockdown");
    } else event("punish dodged");
  }
}
// Fired when the release is done (keeperAI): straight into the Falling sky.
function punishFollow(m) {
  const W = punishState.wave,
    knocked = !!(W && W.knocked) || knockActive(),
    from = m.pin;
  move = null;
  skyState.ready = SKY.every[iven2.quick ? 1 : 0]; // counts as his Falling sky for the cooldown
  skyState.far = 0;
  chooseMove("skyfall", knocked ? { noChain: true, knockFollow: true } : { noChain: true });
  // He takes the clapper back up out of the floor in the crouch.
  if (from) move.pickup = { grip: from.grip.clone(), aim: from.aim.clone(), len: 0.3 };
}
// From pose (pose dt): the rings and the dust.
function punishFxUpdate(dt) {
  stepBurst(punishGrit, dt);
  stepBurst(punishDust, dt);
  const W = punishState.wave,
    m = punishState.mesh,
    n = punishState.inner;
  if (W && phase === "duel") {
    const [r0, r1, dur] = PUNISH.wave,
      x = clamp(W.t / dur, 0, 1),
      y = floorHeight(W.at.z, W.at.x) + 0.035,
      r = r0 + (r1 - r0) * (1 - Math.pow(1 - x, 1.6));
    m.visible = n.visible = true;
    m.position.set(W.at.x, y, W.at.z);
    n.position.set(W.at.x, y + 0.002, W.at.z);
    m.scale.setScalar(r);
    n.scale.setScalar(Math.max(0.2, r * 0.72));
    m.material.opacity = 0.55 * (1 - x * x);
    n.material.opacity = 0.3 * (1 - x);
  } else m.visible = n.visible = false;
}
function punishReset() {
  punishState.ready = 0;
  punishState.pending = false;
  punishState.wave = null;
  punishState.mesh.visible = punishState.inner.visible = false;
}
