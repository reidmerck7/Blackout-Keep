// What each of Iven's blows takes off the officer's 100 HP (0.39.0, Luke's playtest: the biggest impacts
// hurt most, the quick pokes least; plan: project files damage/plan.md). Shield chip is 25% of these.
// Was: sweep 28, cast 31, slam 43, hook 25, upswing 26, whirl 30, leap 40, skyfall 46, skywave 22.
const IVEN_DAMAGE = {
  skyfall: 52, // Falling sky, the crater under him
  slam: 48, // Raised bell
  leap: 44, // Falling bell
  whirl: 34, // Whirling bell
  upswing: 28, // Rising bell
  cast: 24, // Loose chain, a reach poke
  sweep: 22, // Short chain, per hit
  chainspin: 22, // Tolling chain, the clapper, per turn (0.43.0)
  spinchain: 8, // ... the taut chain between him and it (0.43.2)
  hook: 20,
  skywave: 14, // Falling sky's outer ring
  shoulder: 12, // Iron yoke, a reset into the knockdown (0.35.0)
  punish: 0, // The bell's breath: knockdown only (0.37.0)
};
// 0.41.0 agility pass (plan: project files agility/plan.md): was sweep active 0.92 / recover 0.8, cast
// 1.04 / 1.12 / 0.9, slam recover 1.32, yoke recover 0.75, hook 0.7 / 0.94, upswing recover 1.0, whirl
// 1.0 / 1.5, leap 0.75 / 0.35 / 1.4, skyfall wind 0.8 (recover in SKY). The keys stay as authored; the
// played lengths map onto them (IVEN_MOVES[...].spans, iven-anim.js ivenMoveTime).
const moves = {
  sweep: { label: "Short chain", wind: 0.83, heft: 1.08, active: 0.78, recover: 0.6 },
  cast: { label: "Loose chain", wind: 0.95, active: 1.0, recover: 0.75 },
  slam: { label: "Raised bell", wind: 1.14, active: 0.32, recover: 1.2 },
  // 0.35.0 (Luke): a deeper stoop held a beat before the drive (was wind 0.58, recover 0.71). On a hit
  // it knocks the officer down (knockdown.js) and the Falling sky follows (see keeperAI).
  shoulder: { label: "Iron yoke", wind: 0.95, active: 0.32, recover: 0.65 },
  hook: { label: "Hook", wind: 0.62, active: 0.52, recover: 0.75 },
  // 0.18.0
  upswing: { label: "Rising bell", wind: 0.6, active: 0.3, recover: 0.8 },
  whirl: { label: "Whirling bell", wind: 0.9, active: 0.85, recover: 1.2 },
  // 0.43.0: two turns with the clapper out on the chain (iven-moves.js chainspin); dizzy after.
  // 0.43.1 (Reid): he picks the chain up and makes one free turn dragging the clapper off the floor (the wind),
  // then two turns that hit (~0.7 s apart: one roll, then barely time for the next), then yanks it home.
  // 0.43.2 (Reid): all three turns hit (the first, gathering speed, too), so the wind is just the pick-up.
  chainspin: { label: "Tolling chain", wind: 0.45, active: 2.25, recover: 1.3 },
  // holdAt: where in the wind-up a held (delayed) attack waits, as a share of it (default 0.85, the slam's top).
  leap: { label: "Falling bell", wind: 0.7, active: 0.5, recover: 1.2, holdAt: 0.68 },
  // 0.24.0: the long-range leap (iven-skyfall.js); its active time is the flight and varies with the hang.
  skyfall: { label: "Falling sky", wind: 0.65, active: 1.05, recover: 1.5 },
  // 0.37.0: the answer to three quick cuts (iven-punish.js). Wind = stagger 0.5 + keel 0.95; active = the
  // snap upright and the wave's run out; the Falling sky follows at its end (recover unused).
  punish: { label: "The bell's breath", wind: 1.45, active: 0.47, recover: 0.6 },
};
// How Iven picks his next move (0.8): by distance and where you stand, with randomness, never the
// same move three times running. Wind-ups vary in length (and a slam is sometimes held at the top), he
// sometimes chains one move straight into another, answers a flurry of cuts with a quick yoke check,
// and below half his guard he quickens and adds the toll: slam, slam, sweep.
const iven2 = { last: [], hits: [], quick: false, tolled: false, pace: null, side: 1 };
function ivenRand() {
  return rand();
}
function pickWeighted(weights) {
  const last = iven2.last;
  for (const k in weights) {
    if (last.length >= 2 && last[0] === k && last[1] === k) weights[k] = 0;
    else if (last[0] === k) weights[k] *= 0.45;
  }
  let total = 0;
  for (const k in weights) total += weights[k];
  let r = ivenRand() * total;
  for (const k in weights) if ((r -= weights[k]) <= 0) return k;
  return Object.keys(weights)[0];
}
function chooseMove(forced, opts = {}) {
  iven2.pace = null;
  let d = flatDist(keeper, player),
    behind = Math.cos(direction(keeper, player) - iven.rig.rotation.y) < -0.15;
  let type = forced;
  if (!type) {
    // The toll, once, as he crosses into his second phase.
    if (iven2.quick && !iven2.tolled && d < 3.2 * IVEN_SIZE) {
      iven2.tolled = true;
      return startCombo(["slam", "slam", "sweep"]);
    }
    // 0.18.0: the upswing answers crowding and flanking, the whirl is a mid-range option, the leap
    // was second phase only; since 0.18.1 it comes in both, more often once he quickens.
    const w = behind
      ? { shoulder: 4, sweep: 2, hook: 1, upswing: 3 }
      : d > 3.25 * IVEN_SIZE
        ? { cast: 4, sweep: 0.6 }
        : d > 1.8 * IVEN_SIZE
          ? { sweep: 3, slam: 3, hook: 2, cast: 1, shoulder: 0.5, whirl: 1.5 }
          : { shoulder: 3, hook: 2, sweep: 2, slam: 1, upswing: 2.5 };
    // Reid (Dec 7): the falling bell in both phases, and more often once he quickens.
    if (!behind && d > 1.8 * IVEN_SIZE) w.leap = (d > 3.25 * IVEN_SIZE ? 3 : 2) * (iven2.quick ? 1.5 : 1);
    // 0.42.0 (iven-ai.js): the moves scored against what the officer is doing; the table above is the fallback.
    const scored = IVEN_AI.on && ivenAIWeights(d, behind);
    if (scored) ivenAI.stats.picks.scored = (ivenAI.stats.picks.scored || 0) + 1;
    type = pickWeighted(scored || w);
  }
  // 0.41.0: from close in, a slam or a cast sometimes opens with a back-hop (ER colossal backstep attack:
  // hop, catch, and straight back in); the blow starts AGILITY.followAfterLand after he lands.
  if ((type === "slam" || type === "cast") && !opts.scale && !opts.fromHop && d < 2.4 * IVEN_SIZE && ivenRand() < AGILITY.hopOpener) {
    startStep("hopBack", type, { fromHop: true });
    return;
  }
  moveIndex++;
  iven2.last.unshift(type);
  iven2.last.length = Math.min(iven2.last.length, 3);
  const base = moves[type];
  // Wind-up: anywhere from quick to slow; quicker in the second phase; a slam may be held at the top.
  // heft: the bigger body (0.12) winds the sweep a little longer, so its wider arc stays readable.
  if (type === "skyfall" && !opts.scale) opts = { ...opts, scale: iven2.quick ? 0.85 + 0.1 * ivenRand() : 0.95 + 0.15 * ivenRand() };
  // 0.41.1: phase one winds 0.75-1.1x (was 0.8-1.25x); the held tells keep them readable.
  let scale = (opts.scale || (iven2.quick ? 0.7 + 0.25 * ivenRand() : 0.75 + 0.35 * ivenRand())) * (moves[type].heft || 1);
  scale = Math.max(scale, AGILITY.minWind / base.wind); // no wind-up under 0.45 s (0.41.0)
  if (type === "chainspin") scale = 1; // its wind is a full turn, timed to the spin (0.43.1)
  // Tracking holds (0.41.0; the falling bell since 0.18.1): he holds the tell and keeps turning to you, so a
  // roll on reflex lands in it. Now also short holds on the sweep, upswing and hook, and a rare long hold on
  // the slam (Margit holds his cane 1.5-1.6 s). Not in chains, combos or the Falling sky.
  const HD = AGILITY.holds[type];
  let hold = 0;
  if (HD && !opts.scale && ivenRand() < HD.p[iven2.quick ? 1 : 0]) {
    const [a, b] = HD.long && ivenRand() < HD.long ? HD.longLen : HD.len;
    hold = a + (b - a) * ivenRand();
  }
  // 0.42.0: an officer who keeps rolling early gets a hold timed to land just after his roll (iven-ai.js).
  if (!opts.scale) hold = Math.max(hold, ivenAIRollHold(type));
  move = {
    ...base,
    wind: base.wind * scale + hold,
    baseWind: base.wind,
    windScale: scale,
    hold,
    type,
    t: 0,
    aim: direction(keeper, player),
    target: player.clone(),
    hits: new Set(),
    grate: false,
    stuck: false,
    carry: opts.carry || 0, // out of a glide: its momentum carries into the wind-up (0.41.0)
  };
  if (type === "skyfall") skyfallSetup(move, opts);
  move.trackUntil = ivenTrackUntil(move);
  // Sometimes the momentum carries straight into a second move.
  const chainChance = iven2.quick ? 0.7 : 0.55; // 0.41.1 (Reid: "much too easy"), was 0.6 / 0.42 // was 0.55 / 0.3 (Reid: too easy after 0.17.0)
  if (IVEN_AI.on && type !== "skyfall") {
    // 0.42.0: the follow-up scored among the moves that flow out of this one; a third in phase two.
    const depth = opts.depth || 0;
    if (!move.queue && ((depth === 0 && !opts.noChain && ivenRand() < chainChance) || depth === 1)) {
      const f = ivenAIFollow(type, depth);
      if (f) move.queue = f;
    }
    move.depth = depth;
  } else if (!opts.noChain && !move.queue && ivenRand() < chainChance) {
    const follow = { sweep: "slam", hook: "sweep", shoulder: "sweep", slam: null, cast: null, upswing: "slam", whirl: null, chainspin: null, leap: "sweep",
      skyfall: iven2.quick ? "sweep" : null }[type];
    if (follow) move.queue = [follow];
  }
  event(type);
}
function startCombo(list) {
  chooseMove(list[0], { noChain: true, scale: 0.85 });
  move.queue = list.slice(1);
}
// Called when the officer lands a cut. Three light cuts in a row (0.37.0, iven-punish.js): he answers
// with the bell's breath (shockwave, then the Falling sky); inside its cooldown, with the quick yoke check.
function ivenStruck(heavy) {
  ivenAIStruck(); // 0.42.0: he remembers being cut (iven-ai.js)
  if (guard < ivenMaxGuard() / 2 && !iven2.quick) {
    iven2.quick = true;
    announce("The bell's rhythm quickens.", 2.6);
    chime(98);
    event("phase two");
  }
  // Hyper armour through the punish; the grate catch is the officer's opening, not a flurry.
  if (move && (move.type === "punish" || move.stuck)) return;
  if (!punishCount(heavy)) {
    ivenAIRetreat(); // two quick cuts: he leaves rather than trade (0.42.0)
    return;
  }
  const busy = move && !(move.t > move.wind + move.active + 0.15);
  if (punishReady()) {
    iven2.hits.length = 0;
    // Mid-swing: it starts the moment that swing's hit window ends (keeperAI).
    if (busy) punishState.pending = true;
    else punishStart();
  } else if (!busy) {
    iven2.hits.length = 0;
    move = null;
    chooseMove("shoulder", { noChain: true, scale: 0.68 }); // ~0.65 s with the 0.35.0 wind-up
  }
}
function bellSpot(m) {
  // On the rigged model the clapper is posed each frame; its flight is the striking point.
  if (iven.ivenModel) return clapperState.tip.clone();
  const a = m.aim,
    origin = keeper.clone(),
    p = clamp((m.t - m.wind) / m.active, 0, 1),
    pre = clamp(m.t / m.wind, 0, 1);
  let ang = a,
    r = 1,
    y = 1;
  if (m.type === "sweep" || m.type === "hook") {
    let sweep = m.type === "sweep" ? (p < 0.5 ? p * 2 : 2 - p * 2) : p;
    ang = a + 1.72 - sweep * 3.44;
    r = 1.25 + (m.type === "sweep" ? 0.9 : 0.49) * Math.sin(sweep * Math.PI);
    y = 0.95 + 0.25 * Math.cos(sweep * Math.PI);
  }
  if (m.type === "cast") {
    r =
      0.85 +
      Math.max(2.2, Math.min(5.3, flatDist(m.target, keeper)) - 0.4) *
        (1 - Math.abs(2 * p - 1));
    y = 0.51 + Math.sin(p * Math.PI) * 0.35;
  }
  if (m.type === "shoulder") {
    r = 0.7 + p * 0.64;
    y = 1.2;
  }
  if (m.type === "slam") {
    if (m.t < m.wind) {
      r = 0.5;
      y = 1.35 + pre * 1.47;
    } else {
      r = Math.min(2.55, flatDist(m.target, keeper));
      y = 2.8 - 2.64 * Math.min(1, p * 2.5);
    }
  }
  if (m.t < m.wind && m.type !== "slam") {
    r *= 0.55 + 0.3 * pre;
    ang = a + 1.65 * pre;
    y = 1 + pre * 0.48;
  }
  return origin.add(vec(Math.sin(ang) * r, y, Math.cos(ang) * r));
}
function keeperAI(dt) {
  if (phase !== "duel") return;
  if (!move || move.type !== "skyfall") ivenAir = 0;
  skyWaveHit(dt);
  punishWaveHit(dt);
  if (ivenReelUpdate(dt)) return; // reeling from a parry or on a knee (parry.js)
  ivenAIWatch(dt); // 0.42.0: reads the officer a reaction time late (iven-ai.js)
  let d = flatDist(keeper, player);
  if (!move && punishState.pending && !playerDown()) {
    punishStart();
    return;
  }
  if (!move) {
    cooldown -= dt;
    const a = direction(keeper, player);
    iven.rig.rotation.y = turn(iven.rig.rotation.y, a, dt * 3.4);
    const fwd = vec(Math.sin(a), 0, Math.cos(a)),
      side = vec(Math.cos(a), 0, -Math.sin(a)),
      P = iven2.pace;
    let v = null;
    if (P && P.t > 0) {
      // Between attacks (0.17.0): a step or two back, then circling you, sizing you up. Speeds are
      // the walk's, in his own scale; he still comes in if you drift out of reach.
      P.t -= dt;
      // 0.41.0: the step back is a back-hop now (high and floaty after a big move), and once while
      // circling he may skip sideways.
      if (P.back > 0) {
        P.back = 0;
        startStep(P.high ? "hopBackHigh" : "hopBack");
        return;
      }
      if (P.skipAt > 0 && P.t <= P.skipAt && !playerDown()) {
        P.skipAt = 0;
        startStep(P.dir > 0 ? "skipL" : "skipR");
        return;
      }
      {
        v = side.clone().multiplyScalar(P.dir * 0.62 * IVEN_SIZE);
        if (d > 2.4 * IVEN_SIZE) v.addScaledVector(fwd, 0.55 * IVEN_SIZE);
        else if (d < 1.5 * IVEN_SIZE) v.addScaledVector(fwd, -0.35 * IVEN_SIZE);
      }
    } else if (d > 1.7 * IVEN_SIZE) {
      v = fwd.clone().multiplyScalar(d > 4 * IVEN_SIZE ? 2.75 : 1.55); // longer legs than before 0.12
      // Closing in from middle distance he angles round you rather than marching straight at you.
      if (d < 3.2 * IVEN_SIZE) v.addScaledVector(side, (iven2.side || 1) * 0.45 * IVEN_SIZE);
    }
    if (v) {
      const from = keeper.clone();
      blockMove(keeper, v.multiplyScalar(dt), false);
      keeperStep += dt * 7;
      // Blocked (a pillar, a bench, the wall): turn the circle the other way.
      if (flatDist(from, keeper) < 0.4 * v.length()) {
        iven2.side = -(iven2.side || 1);
        if (P) P.dir = -P.dir;
      }
    }
    // Kept at a distance, he may leap the gap (0.24.0, iven-skyfall.js).
    // The officer on his back (knockdown.js): Iven does not press.
    if (playerDown()) return;
    const sky = skyfallWanted(dt, d);
    const G = AGILITY.glide;
    // 0.42.0: the officer hanging back (far, drinking, standing still) brings him in hard.
    const passive = IVEN_AI.on && ivenAI.passive > IVEN_AI.passive.full && cooldown <= 0;
    if (passive) ivenAI.passive = 0;
    if (passive && d >= SKY.far && skyState.ready < SKY.every[iven2.quick ? 1 : 0] - 3) {
      skyState.ready = SKY.every[iven2.quick ? 1 : 0];
      chooseMove("skyfall");
    } else if (passive && d > G.from * IVEN_SIZE * 0.7) startStep("glide", "*", { carry: G.carry });
    else if (sky && !(P && P.t > 0)) chooseMove("skyfall");
    // 0.41.0: far out he sometimes glides in low and attacks straight out of it, carrying its momentum.
    else if (cooldown <= 0 && !(P && P.t > 0) && d > G.from * IVEN_SIZE && d < G.to * IVEN_SIZE && ivenRand() < G.chance) {
      cooldown = 0.6;
      startStep("glide", "*", { carry: G.carry });
    } else if (cooldown <= 0 && d < 5.6 * IVEN_SIZE && !(P && P.t > 0)) chooseMove();
    return;
  }
  let m = move;
  const t0 = m.t;
  m.t += dt;
  if (m.step) {
    ivenStepUpdate(m, t0, d, dt);
    return;
  }
  // A flurry answered while he was mid-swing (0.37.0): it starts as that swing's hit window ends.
  if (punishState.pending && m.type !== "punish") {
    if (m.stuck) punishState.pending = false;
    else if (m.t >= m.wind + m.active) {
      punishStart();
      return;
    }
  }
  // The yoke check's stamp as the coil lets go (0.35.0): the tell's last beat.
  if (m.type === "shoulder" && t0 < m.wind - 0.04 && m.t >= m.wind - 0.04) {
    sound(48, 0.2, "triangle", 0.16, 30);
    skyDustAt(keeper, 0.35, false);
  }
  // The move's own steps carry him (lunges, the yoke check), but not through the officer.
  if (iven.ivenModel) {
    let travel = ivenMoveTravel(m, t0, m.t);
    // Momentum carried in from a glide, spent over the wind-up (0.41.0).
    if (m.carry && t0 < m.wind) travel += m.carry * (Math.min(1, m.t / m.wind) - t0 / m.wind);
    // Lunges stop 1.3 m short of the officer (yoke check: 0.95 m, it is meant to connect).
    if (travel > 0) travel = Math.min(travel, Math.max(0, d - (m.type === "shoulder" ? 0.95 : 1.3) * IVEN_SIZE));
    if (travel) {
      const y = iven.rig.rotation.y;
      blockMove(keeper, vec(Math.sin(y) * travel, 0, Math.cos(y) * travel), false);
    }
  }
  if (m.type === "skyfall") skyfallUpdate(m, dt);
  if (m.type === "punish") {
    punishUpdate(m, dt);
    if (m.t >= m.wind + m.active) {
      punishFollow(m);
      return;
    }
  }
  if (m.t < Math.min(m.wind, m.trackUntil || m.wind * 0.76)) {
    m.aim = turn(m.aim, direction(keeper, player), dt * 4);
    m.target.copy(player);
  }
  iven.rig.rotation.y = turn(iven.rig.rotation.y, m.aim, dt * 7);
  // The whirl: one full turn to his right over the active window, slow-fast-slow (0.18.0).
  if (m.type === "whirl" && m.t >= m.wind && m.t < m.wind + m.active) {
    const u = (m.t - m.wind) / m.active;
    iven.rig.rotation.y = m.aim - (u - Math.sin(u * Math.PI * 2) / (Math.PI * 2)) * Math.PI * 2;
  }
  // The chain spin (0.43.1): from SPIN.pick he turns once to his right gathering speed (the wind, no hit), then
  // two turns at a steady ~0.7 s each with the hit live. The clapper trails half a turn behind his facing, so it
  // passes your bearing a quarter and three quarters of the way through the active window: one hit per turn.
  if (m.type === "chainspin") {
    if (m.t >= SPIN.pick && m.spinBase === undefined) m.spinBase = m.aim;
    if (m.spinBase !== undefined && m.t < m.wind + m.active) {
      // First turn gathering speed (SPIN.first s), then steady turns of SPIN.turn s (0.43.2: all three hit).
      const tau = m.t - SPIN.pick,
        a = 2 * Math.PI * (tau < SPIN.first ? Math.pow(tau / SPIN.first, 1.5) : 1 + (tau - SPIN.first) / SPIN.turn);
      m.turns = a / (2 * Math.PI);
      iven.rig.rotation.y = m.spinBase - a;
    }
    if (m.spinBase !== undefined) m.spinYaw = iven.rig.rotation.y + Math.PI;
    spinCue(m, dt);
    // 0.44.2: the clapper smashes any ring column it reaches on its hitting turns (column-break.js).
    if (m.t >= m.wind && m.t < m.wind + m.active && iven.ivenModel)
      clapperColumnBreaks(clapperState.tip, vec(-Math.cos(m.spinYaw), 0, Math.sin(m.spinYaw)));
  }
  if (m.type !== "skyfall" && m.type !== "punish" && m.t >= m.wind && m.t < m.wind + m.active) {
    let p = (m.t - m.wind) / m.active,
      tip = bellSpot(m),
      damage = IVEN_DAMAGE[m.type];
    let key = m.type === "sweep" || m.type === "cast" ? (p < 0.5 ? 1 : 2) : m.type === "chainspin" ? 1 + Math.min(2, Math.floor(m.turns || 0)) : 1;
    clapperBreaks(tip); // props the clapper reaches break (breakables.js)
    if (!m.hits.has(key)) {
      let hit = false,
        ad = Math.cos(direction(keeper, player) - m.aim);
      if (m.type === "slam") {
        hit = p > 0.32 && flatDist(tip, player) < 1.16 * CLAPPER.k;
      } else if (m.type === "leap") {
        // The landing: the clapper itself, or the ring of the floor right round where he comes down.
        hit = p > LEAP_LAND && (flatDist(tip, player) < 1.16 * CLAPPER.k || d < 1.45 * IVEN_SIZE);
      } else if (m.type === "shoulder") {
        hit = p > 0.25 && d < 1.8 * IVEN_SIZE && ad > 0.1;
      } else if (m.type === "chainspin") {
        // The clapper or the taut chain passing your bearing; hugging him is under it, far out is clear.
        const off = Math.atan2(Math.sin(direction(keeper, player) - m.spinYaw), Math.cos(direction(keeper, player) - m.spinYaw));
        // 0.43.2: the clapper's end of the circle does full damage, the taut chain inside it a little.
        hit = d > 1.0 && d < ORBIT.live + 0.45 && Math.abs(off) < 0.3;
        if (hit && d < ORBIT.live - 1.0) damage = IVEN_DAMAGE.spinchain;
      } else if (m.type === "cast") {
        hit = flatDist(tip, player) < 0.89 * CLAPPER.k;
      } else {
        let bearing = direction(keeper, tip);
        hit =
          d < flatDist(tip, keeper) + 0.12 && // was 0.31; his longer reach covers the rest (0.12)
          Math.cos(direction(keeper, player) - bearing) > 0.83;
      }
      if (hit) {
        m.hits.add(key);
        const landed = injure(damage, m.type);
        // The yoke check is a reset (0.35.0): it throws the officer onto his back, and while he gets up
        // Iven leaps for the Falling sky, timed to land just after he can move again.
        if (m.type === "shoulder" && landed === "hit" && hp > 0) {
          knockPlayer(keeper);
          m.queue = ["skyfall"];
          m.knockFollow = true;
        }
      }
    }
    if (m.type === "leap" && p > LEAP_LAND && !m.grate) {
      m.grate = true; // (only marks the landing)
      chime(70);
    }
    if (m.type === "slam" && p > 0.32 && !m.grate) {
      m.grate = true;
      chime(75);
      if (
        !broken &&
        Math.abs(tip.x - grate.x) < 1.45 * 1.1 && // the bigger bulb (0.12)
        Math.abs(tip.z - grate.z) < 1.35 * 1.1
      ) {
        broken = true;
        grateBreaks++;
        m.recover = 2.5; // long enough for one heavy and a cut (was 3.5 s)
        m.stuck = true;
        m.queue = null;
        announce("The bell is caught in the grate. His guard is open.", 3);
        event("grate");
      }
    }
  }
  // A chained move begins out of this one's follow-through instead of its full recovery.
  if (m.queue && m.queue.length && !m.stuck && m.t >= m.wind + m.active + (m.knockFollow ? 0.1 : AGILITY.chainGap)) {
    const next = m.queue,
      o = { noChain: true, scale: iven2.quick ? 0.75 : 0.85, knockFollow: m.knockFollow, depth: (m.depth || 0) + 1 };
    move = null;
    // A step inside a string (0.42.0): the blow after it starts out of its landing.
    if (IVEN_STEPS[next[0]]) {
      startStep(next[0], next[1] || "*", o);
      return;
    }
    chooseMove(next[0], o);
    if (next.length > 1) move.queue = next.slice(1);
    return;
  }
  if (m.t >= m.wind + m.active + m.recover) {
    move = null;
    cooldown = AGILITY.cooldown[iven2.quick ? 1 : 0];
    // Sometimes he gives ground after a move and circles before the next (0.17.0). Not out of a
    // stuck slam (that opening is the player's), and less often once he quickens.
    iven2.pace = null;
    if (!m.stuck && ivenRand() < (iven2.quick ? 0.04 : 0.1)) { // 0.41.1, was 0.08 / 0.2
      const dir = ivenRand() < 0.5 ? -1 : 1;
      iven2.side = dir;
      const t = 0.8 + 0.6 * ivenRand(),
        big = m.type === "slam" || m.type === "whirl" || m.type === "chainspin" || m.type === "leap" || m.type === "skyfall";
      iven2.pace = { back: 1, t, dir, high: big && ivenRand() < AGILITY.highHop, skipAt: ivenRand() < AGILITY.skip ? t * (0.3 + 0.4 * ivenRand()) : 0 };
    }
  }
}

// The Falling bell lands at this share of its active time (0.41.0: a longer, higher hop; was 0.6).
const LEAP_LAND = 0.82;
// A step (iven-agility.js): carry him along its root, keep him turned to you, and start what follows.
function ivenStepUpdate(m, t0, d, dt) {
  const S = IVEN_STEPS[m.type];
  let travel = ivenMoveTravel(m, t0, m.t);
  if (travel > 0) travel = Math.min(travel, Math.max(0, d - 1.3 * IVEN_SIZE));
  const side = ivenMoveSide(m, t0, m.t),
    y = iven.rig.rotation.y;
  if (travel || side) blockMove(keeper, vec(Math.sin(y) * travel + Math.cos(y) * side, 0, Math.cos(y) * travel - Math.sin(y) * side), false);
  m.aim = turn(m.aim, direction(keeper, player), dt * 5);
  iven.rig.rotation.y = turn(iven.rig.rotation.y, m.aim, dt * 7);
  if (t0 < S.land && m.t >= S.land) skyDustAt(keeper, 0.25, false);
  if (m.next && m.t >= Math.min(S.land + AGILITY.followAfterLand, S.duration - 1e-3)) {
    const next = m.next === "*" ? null : m.next;
    move = null;
    if (playerDown()) return;
    chooseMove(next, m.nextOpts);
    return;
  }
  if (m.t >= S.duration) move = null;
}

// The Tolling chain's first (hitting) turn is easy to miss while the clapper is still coming off the floor
// (Reid, 0.44.2: "that hit feels cheap, sharpen the cue"). So: a chain rattle as he picks it up, then the iron
// grinding the stone, sparks and a rising scrape all along its path until it lifts clear.
const SPIN_SPARKS = [0, 1, 2, 3].map(() => makeBurst(22, 0xffb060, 0.045, 0.4, true));
function spinCue(m, dt) {
  if (m.t - dt < SPIN.pick && m.t >= SPIN.pick)
    for (let k = 0; k < 4; k++) sound(820 + 140 * k, 0.05, "square", 0.05, 600, k * 0.055); // the chain paid out
  const tip = clapperState.tip;
  if (m.t < SPIN.pick + 0.15 || m.t > SPIN.pick + SPIN.first || tip.y > floorHeight(tip.z, tip.x) + 0.5) return;
  m.cueT = (m.cueT || 0) + dt;
  if (m.cueT < 0.06) return;
  m.cueT = 0;
  const along = vec(-Math.cos(m.spinYaw), 0.25, Math.sin(m.spinYaw)),
    S = SPIN_SPARKS[(m.cueN = (m.cueN || 0) + 1) % 4];
  fireBurst(S, vec(tip.x, floorHeight(tip.z, tip.x) + 0.05, tip.z), along, 0.8, [1.5, 2.5], 0.7);
  const u = (m.t - SPIN.pick) / SPIN.first;
  sound(140 + 260 * u, 0.09, "sawtooth", 0.06, 120 + 240 * u);
}
