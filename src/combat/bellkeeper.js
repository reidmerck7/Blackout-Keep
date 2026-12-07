const moves = {
  sweep: { label: "Short chain", wind: 0.83, active: 0.92, recover: 0.8 },
  cast: { label: "Loose chain", wind: 1.04, active: 1.12, recover: 0.9 },
  slam: { label: "Raised bell", wind: 1.14, active: 0.32, recover: 1.32 },
  shoulder: { label: "Iron yoke", wind: 0.58, active: 0.32, recover: 0.71 },
  hook: { label: "Hook", wind: 0.7, active: 0.52, recover: 0.94 },
};
function chooseMove() {
  let d = flatDist(keeper, player),
    behind = Math.cos(direction(keeper, player) - iven.rig.rotation.y) < -0.15;
  let pattern = broken
    ? ["hook", "sweep", "slam", "shoulder", "cast"]
    : ["sweep", "slam", "cast", "sweep", "shoulder", "slam"];
  let type =
    d > 3.25
      ? "cast"
      : behind
        ? "shoulder"
        : pattern[moveIndex % pattern.length];
  moveIndex++;
  move = {
    ...moves[type],
    type,
    t: 0,
    aim: direction(keeper, player),
    target: player.clone(),
    hits: new Set(),
    grate: false,
  };
  event(type);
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
  let d = flatDist(keeper, player);
  if (!move) {
    cooldown -= dt;
    const a = direction(keeper, player);
    iven.rig.rotation.y = turn(iven.rig.rotation.y, a, dt * 3.4);
    if (d > 1.7) {
      let v = vec(Math.sin(a), 0, Math.cos(a)).multiplyScalar(
        dt * (d > 4 ? 2.55 : 1.42),
      );
      blockMove(keeper, v, false);
      keeperStep += dt * 7;
    }
    if (cooldown <= 0 && d < 5.6) chooseMove();
    return;
  }
  let m = move;
  const t0 = m.t;
  m.t += dt;
  // The move's own steps carry him (lunges, the yoke check), but not through the officer.
  if (iven.ivenModel) {
    let travel = ivenMoveTravel(m, t0, m.t);
    // Lunges stop 1.3 m short of the officer (yoke check: 0.95 m, it is meant to connect).
    if (travel > 0) travel = Math.min(travel, Math.max(0, d - (m.type === "shoulder" ? 0.95 : 1.3)));
    if (travel) {
      const y = iven.rig.rotation.y;
      blockMove(keeper, vec(Math.sin(y) * travel, 0, Math.cos(y) * travel), false);
    }
  }
  if (m.t < m.wind * 0.76) {
    m.aim = turn(m.aim, direction(keeper, player), dt * 4);
    m.target.copy(player);
  }
  iven.rig.rotation.y = turn(iven.rig.rotation.y, m.aim, dt * 7);
  if (m.t >= m.wind && m.t < m.wind + m.active) {
    let p = (m.t - m.wind) / m.active,
      tip = bellSpot(m),
      damage = { sweep: 28, cast: 31, slam: 43, shoulder: 22, hook: 25 }[
        m.type
      ];
    let key = m.type === "sweep" || m.type === "cast" ? (p < 0.5 ? 1 : 2) : 1;
    if (!m.hits.has(key)) {
      let hit = false,
        ad = Math.cos(direction(keeper, player) - m.aim);
      if (m.type === "slam") {
        hit = p > 0.32 && flatDist(tip, player) < 1.16;
      } else if (m.type === "shoulder") {
        hit = p > 0.25 && d < 1.8 && ad > 0.1;
      } else if (m.type === "cast") {
        hit = flatDist(tip, player) < 0.89;
      } else {
        let bearing = direction(keeper, tip);
        hit =
          d < flatDist(tip, keeper) + 0.31 &&
          Math.cos(direction(keeper, player) - bearing) > 0.83;
      }
      if (hit) {
        m.hits.add(key);
        injure(damage);
      }
    }
    if (m.type === "slam" && p > 0.32 && !m.grate) {
      m.grate = true;
      chime(75);
      if (
        !broken &&
        Math.abs(tip.x - grate.x) < 1.45 &&
        Math.abs(tip.z - grate.z) < 1.35
      ) {
        broken = true;
        grateBreaks++;
        m.recover = 3.5;
        announce("The bell is caught in the grate. His guard is open.", 3);
        event("grate");
      }
    }
  }
  if (m.t >= m.wind + m.active + m.recover) {
    move = null;
    cooldown = 0.38;
  }
}
