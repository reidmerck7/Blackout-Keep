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
  hook: 20,
  skywave: 14, // Falling sky's outer ring
  shoulder: 12, // Iron yoke, a reset into the knockdown (0.35.0)
  punish: 0, // The bell's breath: knockdown only (0.37.0)
};
const moves = {
  sweep: { label: "Short chain", wind: 0.83, heft: 1.08, active: 0.92, recover: 0.8 },
  cast: { label: "Loose chain", wind: 1.04, active: 1.12, recover: 0.9 },
  slam: { label: "Raised bell", wind: 1.14, active: 0.32, recover: 1.32 },
  // 0.35.0 (Luke): a deeper stoop held a beat before the drive (was wind 0.58, recover 0.71). On a hit
  // it knocks the officer down (knockdown.js) and the Falling sky follows (see keeperAI).
  shoulder: { label: "Iron yoke", wind: 0.95, active: 0.32, recover: 0.75 },
  hook: { label: "Hook", wind: 0.7, active: 0.52, recover: 0.94 },
  // 0.18.0
  upswing: { label: "Rising bell", wind: 0.6, active: 0.3, recover: 1.0 },
  whirl: { label: "Whirling bell", wind: 0.9, active: 1.0, recover: 1.5 },
  // holdAt: where in the wind-up a held (delayed) attack waits, as a share of it (default 0.85, the slam's top).
  leap: { label: "Falling bell", wind: 0.75, active: 0.35, recover: 1.4, holdAt: 0.68 },
  // 0.24.0: the long-range leap (iven-skyfall.js); its active time is the flight and varies with the hang.
  skyfall: { label: "Falling sky", wind: 0.8, active: 1.05, recover: 1.8 },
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
    type = pickWeighted(w);
  }
  moveIndex++;
  iven2.last.unshift(type);
  iven2.last.length = Math.min(iven2.last.length, 3);
  const base = moves[type];
  // Wind-up: anywhere from quick to slow; quicker in the second phase; a slam may be held at the top.
  // heft: the bigger body (0.12) winds the sweep a little longer, so its wider arc stays readable.
  if (type === "skyfall" && !opts.scale) opts = { ...opts, scale: iven2.quick ? 0.85 + 0.1 * ivenRand() : 0.95 + 0.15 * ivenRand() };
  let scale = (opts.scale || (iven2.quick ? 0.7 + 0.25 * ivenRand() : 0.8 + 0.45 * ivenRand())) * (moves[type].heft || 1);
  // The falling bell can also wait in its crouch (0.18.1), so a roll on reflex lands in it.
  const hold = (type === "slam" || type === "leap") && !opts.scale && ivenRand() < (iven2.quick ? 0.4 : 0.3) ? 0.35 + 0.3 * ivenRand() : 0;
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
  };
  if (type === "skyfall") skyfallSetup(move, opts);
  // Sometimes the momentum carries straight into a second move.
  const chainChance = iven2.quick ? 0.6 : 0.42; // was 0.55 / 0.3 (Reid: too easy after 0.17.0)
  if (!opts.noChain && !move.queue && ivenRand() < chainChance) {
    const follow = { sweep: "slam", hook: "sweep", shoulder: "sweep", slam: null, cast: null, upswing: "slam", whirl: null, leap: "sweep",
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
  if (guard < 125 / 2 && !iven2.quick) {
    iven2.quick = true;
    announce("The bell's rhythm quickens.", 2.6);
    chime(98);
    event("phase two");
  }
  // Hyper armour through the punish; the grate catch is the officer's opening, not a flurry.
  if (move && (move.type === "punish" || move.stuck)) return;
  if (!punishCount(heavy)) return;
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
      if (P.back > 0) {
        P.back -= dt;
        v = fwd.clone().multiplyScalar(-0.75 * IVEN_SIZE);
      } else {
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
    if (sky && !(P && P.t > 0)) chooseMove("skyfall");
    else if (cooldown <= 0 && d < 5.6 * IVEN_SIZE && !(P && P.t > 0)) chooseMove();
    return;
  }
  let m = move;
  const t0 = m.t;
  m.t += dt;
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
  if (m.t < m.wind * 0.76) {
    m.aim = turn(m.aim, direction(keeper, player), dt * 4);
    m.target.copy(player);
  }
  iven.rig.rotation.y = turn(iven.rig.rotation.y, m.aim, dt * 7);
  // The whirl: one full turn to his right over the active window, slow-fast-slow (0.18.0).
  if (m.type === "whirl" && m.t >= m.wind && m.t < m.wind + m.active) {
    const u = (m.t - m.wind) / m.active;
    iven.rig.rotation.y = m.aim - (u - Math.sin(u * Math.PI * 2) / (Math.PI * 2)) * Math.PI * 2;
  }
  if (m.type !== "skyfall" && m.type !== "punish" && m.t >= m.wind && m.t < m.wind + m.active) {
    let p = (m.t - m.wind) / m.active,
      tip = bellSpot(m),
      damage = IVEN_DAMAGE[m.type];
    let key = m.type === "sweep" || m.type === "cast" ? (p < 0.5 ? 1 : 2) : 1;
    clapperBreaks(tip); // props the clapper reaches break (breakables.js)
    if (!m.hits.has(key)) {
      let hit = false,
        ad = Math.cos(direction(keeper, player) - m.aim);
      if (m.type === "slam") {
        hit = p > 0.32 && flatDist(tip, player) < 1.16 * CLAPPER.k;
      } else if (m.type === "leap") {
        // The landing: the clapper itself, or the ring of the floor right round where he comes down.
        hit = p > 0.6 && (flatDist(tip, player) < 1.16 * CLAPPER.k || d < 1.45 * IVEN_SIZE);
      } else if (m.type === "shoulder") {
        hit = p > 0.25 && d < 1.8 * IVEN_SIZE && ad > 0.1;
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
    if (m.type === "leap" && p > 0.6 && !m.grate) {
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
  if (m.queue && m.queue.length && !m.stuck && m.t >= m.wind + m.active + (m.knockFollow ? 0.1 : 0.35)) {
    const next = m.queue;
    move = null;
    chooseMove(next[0], { noChain: true, scale: iven2.quick ? 0.75 : 0.85, knockFollow: m.knockFollow });
    move.queue = next.slice(1);
    return;
  }
  if (m.t >= m.wind + m.active + m.recover) {
    move = null;
    cooldown = iven2.quick ? 0.22 : 0.38;
    // Sometimes he gives ground after a move and circles before the next (0.17.0). Not out of a
    // stuck slam (that opening is the player's), and less often once he quickens.
    iven2.pace = null;
    if (!m.stuck && ivenRand() < (iven2.quick ? 0.08 : 0.2)) {
      const dir = ivenRand() < 0.5 ? -1 : 1;
      iven2.side = dir;
      iven2.pace = { back: 0.7, t: 0.7 + 0.8 + 0.6 * ivenRand(), dir };
    }
  }
}
