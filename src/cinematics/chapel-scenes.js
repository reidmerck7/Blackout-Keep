const film = {
  kind: "",
  time: 0,
  shot: 0,
  cues: new Set(),
  p: null,
  b: null,
  pa: 0,
  ba: 0,
};
const lengthOf = { rope: 12.2, fall: 7.7, bench: 13.8, review: 9.5 };
const cinCaption = () => el("filmCaption");
function startFilm(kind) {
  if (kind === "review") {
    player.set(0.75, 0, -1.5);
    keeper.set(-3, 0, -8.45);
    knight.rig.rotation.y = Math.PI;
    iven.rig.rotation.y = 0.18;
    travelVelocity.set(0, 0, 0);
    officerGait.active = false;
    officerGait.phase = 0;
  }
  film.kind = kind;
  film.cameraReady = false;
  film.catchShot = null;
  film.fallAim = null;
  film.fallYaw = undefined;
  film.time = 0;
  film.cues.clear();
  film.p = player.clone();
  film.b = keeper.clone();
  film.pa = knight.rig.rotation.y;
  film.ba = iven.rig.rotation.y;
  officerAnim.filmSit = 0;
  officerAnim.filmNoFeet = false;
  officerAnim.lock = officerAnim.filmLock = null; // he may have been placed: feet start from the pose
  ivenAnim.drag = null;
  film.S = filmScript(kind);
  film.length = film.S.length || lengthOf[kind];
  mode = "film";
  keys.clear();
  drag = false;
  walkSpeed = 0;
  attack = null;
  roll = 0;
  el("film").hidden = false;
  el("hud").hidden = true;
  el("filmSkip").textContent =
    kind === "fall" ? "Space · Retry now" : "Space · Skip scene";
  cinCaption().textContent = "";
  event("film " + kind);
}
// Each scene's timeline: walks are timed paths (film-walk.js) whose length follows the distance, and
// the beats after a walk wait for it to arrive.
function filmScript(kind) {
  const G = FILM_GAIT,
    S = {};
  if (kind === "review") {
    const stop = vec(-0.5, 0, -6.71);
    S.walk = filmPath([film.p, stop], 0.55, G.officer, { from: Math.PI, face: direction(stop, keeper) });
    // His first steps start while he is still straightening (push 5.55-7.05): two heavy steps on.
    S.ivenGo = 6.35;
    const on = vec(film.b.x + Math.sin(0.18) * 1.0, 0, film.b.z + Math.cos(0.18) * 1.0);
    S.iven = filmPath([film.b, on], S.ivenGo, G.iven, { from: 0.18 });
    S.length = Math.max(9.5, S.iven.end + 0.7);
  } else if (kind === "rope") {
    const at = vec(-0.19, 0, -6.67);
    S.walk = filmPath([film.p, at], 0, G.officer, { from: film.pa, face: Math.PI });
    // The beats after the reach (knocks at 1.43, the keeper rising at 3.04) wait for him to arrive.
    S.d = Math.max(0, S.walk.arrive - 1.9);
    // The keeper rises (3.04-4.46) and comes for him with urgency: a longer, quicker heavy stride.
    const meet = vec(-0.67, 0, -7.35);
    S.iven = filmPath([film.b, meet], S.d + 3.95, { ...G.iven, cruise: 1.1, ramp: 0.9, stride: 0.85 }, { from: 0.57, face: direction(meet, at) });
    S.catchAt = S.iven.arrive - 0.7; // his hand closes on the wrist as he arrives
    S.catchShot = S.catchAt - 0.1;
    S.catchEnd = S.catchShot + 5.0;
    // Then they separate, each backing off a step or two into the fight.
    const pFrom = at,
      iFrom = meet;
    S.awayP = filmPath([pFrom, vec(-0.19, 0, -6.01)], S.catchEnd - 0.05, G.officer);
    S.awayI = filmPath([iFrom, vec(-1.3, 0, -7.35)], S.catchEnd + 0.1, G.iven);
    S.awayP.hold = S.awayI.hold = true;
    S.length = Math.max(S.awayP.end, S.awayI.end) + 0.35;
  } else if (kind === "fall") {
    // The officer's death, the same every time: struck, he staggers back two steps, looks down at
    // himself, and goes over backward (collapse.js "deathBack" from S.fallAt).
    const yaw = knight.rig.rotation.y,
      back = vec(-Math.sin(yaw), 0, -Math.cos(yaw));
    S.yaw = yaw;
    S.back = filmPath([film.p, film.p.clone().addScaledVector(back, 0.6)], 0.0, { cruise: 0.9, ramp: 0.45, stride: 0.75, turnRate: 1.5 });
    S.back.hold = true;
    S.fallAt = 2.4; // he starts to tip back
    S.downAt = S.fallAt + OFFICER_FALL.time; // his back meets the stone: the ragdoll takes over
  } else if (kind === "bench") {
    const rope = vec(-0.24, 0, -6.68);
    S.clear = filmPath([film.p, rope], 0.3, G.officer, { from: film.pa, face: Math.PI });
    S.answer = Math.max(1.05, S.clear.arrive - 0.6);
    S.letGo = [S.answer, S.answer + 1.45];
    // Knocked out (collapse.js): he lies there until the pipe answers, then gets up (ivenGetUp).
    const rest = typeof collapseRest === "function" ? collapseRest(iven) : null;
    let from = film.b,
      fromYaw = film.ba,
      after = S.answer + 1.5;
    if (rest) {
      S.up = ivenGetUpSpot(rest);
      keeper.set(S.up.p0.x, 0, S.up.p0.z); // the floor pose stays where it lies (world space)
      iven.rig.rotation.y = S.up.yaw;
      // On his back (0.28.0: he goes over like the officer) he first rolls onto his front.
      S.roll = rest.prone ? 0 : IVEN_WAKE_ROLL;
      S.rollYaw = rest.yaw;
      S.rollAt = S.answer + 0.7;
      S.wake = S.rollAt + S.roll;
      S.upEnd = S.wake + IVEN_GETUP.total;
      from = null; // filled in below: where he stands up
      fromYaw = S.up.yaw;
      after = S.upEnd + 0.3;
    }
    // The keeper walks home and turns to sit.
    const home = vec(-3.12, 0, -8.42);
    if (!from) {
      // He comes up a thigh's length forward over his front foot (ivenGetUp).
      from = S.up.p0.clone().addScaledVector(S.up.fwd, S.up.lead);
      S.upFrom = from;
    }
    S.home = filmPath([from, home], Math.max(2.55, after), G.iven, { from: fromYaw, face: 0.2 });
    S.sitI = S.home.arrive + S.home.settle * 0.55;
    const d = S.sitI + 1.38 - 6.8; // the beats after he sits wait for him
    S.speak = 6.91 + d;
    S.scoot = 7.1 + d;
    // The officer walks over, turns, and sits beside him.
    const beside = vec(-2.3, 0, -8.36);
    S.join = filmPath([rope, beside], 8.1 + d, G.officer, { from: Math.PI, face: 0.18 });
    S.sitP = S.join.arrive + S.join.settle * 0.7;
    S.last = S.sitP + 1.2;
    S.length = S.last + 1.7;
  }
  return S;
}
function cue(name, at, fn) {
  if (film.time >= at && !film.cues.has(name)) {
    film.cues.add(name);
    fn();
  }
}
function filmAdvance(dt) {
  if (document.hidden) return;
  film.time += dt;
  let t = film.time;
  const S = film.S;
  if (film.kind === "review") {
    // He walks in, stops, and turns to the keeper; the keeper's first steps come out of his rise.
    walkSpeed = filmMove(knight.rig, player, S.walk, t).v;
    if (t > S.ivenGo) filmMove(iven.rig, keeper, S.iven, t);
  } else if (film.kind === "rope") {
    // He walks up to the rope and reaches as he arrives; the keeper, still listening on the bench,
    // rises at the knocks and comes for him, fast and heavy, and catches his wrist.
    walkSpeed = filmMove(knight.rig, player, S.walk, t).v;
    const u = t - S.d; // the beats after his arrival
    if (t > S.iven.start) filmMove(iven.rig, keeper, S.iven, t);
    else iven.rig.rotation.y = turn(0.18, 0.57, segment(u, 3.2, 4.2));
    cue("pipe", S.d + 1.43, knocks);
    cue("link", S.d + 3.9, () => chime(145));
    cinCaption().textContent =
      u > 1.43 && u < 3.15
        ? "[Three knocks in the pipe]"
        : t > S.catchAt + 1.0 && t < S.catchEnd + 0.5
          ? "“Wait. There’s someone down there.”"
          : "";
    // Then both back off a step into the fight.
    if (t > S.awayP.start) {
      filmMove(knight.rig, player, S.awayP, t);
      knight.rig.rotation.y = turn(Math.PI, direction(player, keeper), segment(t, S.awayP.start, S.awayP.end + 0.3));
    }
    if (t > S.awayI.start) filmMove(iven.rig, keeper, S.awayI, t);
  } else if (film.kind === "fall") {
    // He staggers back (held facing), then goes over (collapse.js drives him from S.fallAt).
    if (t < S.fallAt) {
      walkSpeed = filmMove(knight.rig, player, S.back, t).v;
      knight.rig.rotation.y = S.yaw;
    }
    cue("fallBack", S.downAt, () => {
      const front = player.clone().add(vec(Math.sin(S.yaw), 0, Math.cos(S.yaw)));
      collapseStart(knight, "deathBack", { from: front, side: 1 });
    });
    // Iven finishes his swing and stands over him.
    if (move) {
      move.t += dt;
      if (move.t > move.wind + move.active + move.recover) move = null;
    }
    cinCaption().textContent = t > S.downAt + 0.6 ? "Your watch falters." : "";
  } else {
    // The ending: he lets the rope go and steps clear; the keeper walks home to the bench, turns and
    // sits, and makes room; the officer walks over and sits beside him.
    filmMove(knight.rig, player, t < S.join.start ? S.clear : S.join, t);
    if (t > S.home.start) filmMove(iven.rig, keeper, S.home, t);
    else if (S.up && t > S.rollAt && !S.released) {
      // He stirs, rolls onto his front, and pushes up from the floor: the floor pose blends into the get-up.
      S.released = true;
      collapseRelease(iven, S.roll + IVEN_GETUP.fours, { roll: S.roll, yaw: S.rollYaw });
    }
    // Shuffling along the bench to make room (seated).
    keeper.x -= 0.34 * segment(t, S.scoot, S.scoot + 1.25);
    cue("answer", S.answer, knocks);
    cue("last", S.last, knocks);
    cinCaption().textContent =
      t > S.answer + 0.07 && t < S.answer + 1.55
        ? "[The pipe answers]"
        : t > S.speak && t < S.speak + 3.34
          ? "“Here. You can hear better here.”"
          : "";
  }
  el("filmShade").style.opacity =
    film.kind === "fall"
      ? String(segment(t, film.S.fallAt + 4.0, film.S.fallAt + 5.1))
      : String(Math.max(0, 1 - segment(t, 0, 0.34)) * 0.66);
  if (t >= (film.length || lengthOf[film.kind])) finishFilm();
}
function finishFilm() {
  if (mode !== "film") return;
  const k = film.kind;
  el("film").hidden = true;
  el("hud").hidden = false;
  cinCaption().textContent = "";
  keys.clear();
  cameraSnap = true;
  knight.weapon.visible = true;
  if (k === "review") {
    reset(true);
    mode = "play";
    announce("Review complete · B to replay", 3);
    return;
  }
  if (k === "fall") {
    // He wakes at the campfire (0.40.0); what he carried lies at the chapel door (progress.js).
    respawnAtCampfire();
    mode = "play";
    const lost = PROG.lostLast ? `The ${PROG.lostLast} runes you left behind are lost. ` : "",
      left = PROG.drop ? `Your ${PROG.drop.runes} runes lie at the chapel door.` : "",
      torchNote = planted && flatDist(player, plant) > 1.7 ? " Your torch still stands where you planted it." : "";
    announce((lost + left || "You wake by the fire.") + torchNote, lost || left || torchNote ? 4.5 : 1.8);
    return;
  }
  mode = "play";
  knight.head.rotation.y = 0;
  if (k === "rope") {
    player.set(1.06, 0, -3.61);
    keeper.set(-0.05, 0, -4.95);
    knight.rig.rotation.y = direction(player, keeper);
    cameraYaw = direction(keeper, player);
    startDuel();
  } else {
    phase = "after";
    keeper.set(-3.45, 0, -8.45);
    player.set(-1.28, 0, -5.46);
    knight.rig.rotation.y = 0.18;
    cameraYaw = Math.PI;
    el("objective").textContent = "Your watch is complete.";
    event("bench ending");
  }
}
// Score candidate shots by subject separation, distance and clear sight lines.
function confrontationCamera(dt) {
  const people = [player.clone().add(vec(0, 1.1, 0)), keeper.clone().add(vec(0, 1.1, 0))];
  const points = film.time < film.S.catchEnd - 0.2 ? [...people, vec(ropeX, 1.13, ropeZ)] : people;
  const centre = points.reduce((sum, p) => sum.add(p), vec()).multiplyScalar(1 / points.length);
  let best = null, bestScore = -Infinity;
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8;
    const [ex, ez] = arenaClamp(centre.x + Math.cos(angle) * 4.8, centre.z + Math.sin(angle) * 4.8, 0.7, 16.8);
    const eye = vec(ex, 2.15, ez);
    const forward = centre.clone().sub(eye); forward.y = 0; forward.normalize();
    const right = vec(forward.z, 0, -forward.x);
    const screenX = points.map(p => p.clone().sub(eye).dot(right));
    let separation = Math.abs(screenX[0] - screenX[1]);
    let score = Math.min(separation, 2.1) * 3;
    if (points.length === 3) score += Math.min(Math.abs(screenX[2] - screenX[1]), 1) * 0.7;
    score -= Math.abs(eye.clone().sub(centre).length() - 5) * 0.5;
    for (const [ox, oz, radius] of obstacles) {
      for (const target of points) {
        const dx = target.x - eye.x, dz = target.z - eye.z;
        const length = dx * dx + dz * dz;
        const u = clamp(((ox - eye.x) * dx + (oz - eye.z) * dz) / Math.max(length, 0.001), 0, 1);
        if (u > 0.05 && u < 0.96 && Math.hypot(eye.x + dx * u - ox, eye.z + dz * u - oz) < radius + 0.15) score -= 5;
      }
    }
    if (film.cameraReady) score -= eye.distanceTo(camera.position) * 0.8;
    if (score > bestScore) { bestScore = score; best = eye; }
  }
  if (!film.cameraReady) {
    camera.position.copy(best);
    film.cameraAim = centre.clone();
    film.cameraReady = true;
  } else {
    camera.position.lerp(best, 1 - Math.exp(-dt * 1.8));
    film.cameraAim.lerp(centre, 1 - Math.exp(-dt * 2.5));
  }
  camera.lookAt(film.cameraAim);
  setLens(52);
}
// Compose in world space so the source of a sound and the listener fit in one geography.
function filmCamera() {
  const t = film.time,
    k = film.kind;
  let pos,
    aim,
    lens = 43;
  if (k === "review") {
    pos = vec(2.55, 1.65, -4.4);
    aim = vec(-1.7, 1.05, -6.95);
    lens = 47;
  } else if (k === "rope" && t >= film.S.catchShot && t < film.S.catchEnd) {
    // The wrist catch, framed and held (Astra's note 5): a two-shot from the side, low enough that
    // the officer's hand on the rope and Iven's hand closing on the wrist read, with both faces above.
    if (!film.catchShot) {
      const rope = vec(ropeX, 1.13, ropeZ),
        mid = player.clone().add(keeper).multiplyScalar(0.5),
        across = keeper.clone().sub(player);
      across.y = 0;
      const side = vec(across.z, 0, -across.x).normalize();
      // The side the officer faces (toward the rope), so his face and both hands are toward the lens.
      if (side.dot(rope.clone().sub(player)) < 0) side.negate();
      const aim0 = rope.clone().lerp(mid.clone().add(vec(0, 1.6, 0)), 0.5);
      film.catchShot = { aim: aim0, eye: aim0.clone().addScaledVector(side, 3.1).add(vec(0, 0.12, 0)), side };
    }
    const S = film.catchShot,
      push = ease(segment(t, film.S.catchShot, film.S.catchEnd));
    camera.position.copy(S.eye).addScaledVector(S.side, -0.35 * push);
    camera.lookAt(S.aim);
    setLens(44);
    film.cameraReady = false; // cut back to the wide shot afterwards
    return;
  } else if (k === "rope") {
    confrontationCamera(Math.min(0.09, Math.max(0.001, (performance.now() - (film.cameraTime || performance.now())) / 1000)));
    film.cameraTime = performance.now();
    return;
  } else if (k === "fall") {
    // Hold on him as he goes down: a slow push in that settles low, beside the body.
    const rest = collapseRest(knight),
      body = rest ? rest.hips.clone().lerp(rest.head, 0.35) : player.clone().add(vec(0, 1.3, 0)); // standing: his chest and face
    film.fallAim = film.fallAim || body.clone();
    film.fallAim.lerp(body, 0.12);
    if (film.fallYaw === undefined) film.fallYaw = clearShotYaw(player, film.pa, 3.1);
    const F = film.S.fallAt;
    const a = film.fallYaw + 0.12 * segment(t, 0, F + 3);
    const d = 3.1 - 0.75 * segment(t, F - 1.0, F + 3.0);
    pos = vec(player.x + Math.sin(a) * d, floorHeight(player.z, player.x) + 1.55 - 0.5 * segment(t, F - 0.3, F + 2.6), player.z + Math.cos(a) * d);
    aim = film.fallAim.clone();
  } else if (film.S.up && t >= film.S.rollAt - 0.4 && t < film.S.home.start + 1.2) {
    // Iven getting up, from low on the officer's side of him, rising with him.
    const S = film.S;
    if (S.upYaw === undefined) S.upYaw = clearShotYaw(S.up.p0, direction(S.up.p0, player), 3.6);
    const rise = segment(t, S.wake + IVEN_GETUP.total - IVEN_GETUP.stand - 0.3, S.upEnd + 0.4);
    pos = vec(S.up.p0.x + Math.sin(S.upYaw) * 3.6, 0.95 + 0.6 * rise, S.up.p0.z + Math.cos(S.upYaw) * 3.6);
    aim = S.up.p0.clone().addScaledVector(S.up.fwd, 0.3).add(vec(0, 0.55 + 0.85 * rise, 0));
    lens = 42;
  } else if (t < film.S.home.start) {
    pos = vec(0.86, 1.48, -6.58);
    aim = vec(-0.1, 1.16, -7.05);
    lens = 43;
  } else if (t < film.S.sitI + 1.35) {
    pos = vec(-0.66, 1.6, -4.57);
    aim = keeper.clone().add(vec(0, 1.25, 0));
    lens = 45;
  } else if (t < film.S.join.start + 1.6) {
    pos = vec(-1.82, 1.44, -6.99);
    aim = iven.head.localToWorld(vec(0, 0.15, 0));
    lens = 40;
  } else {
    pos = vec(-1.54, 1.57, -5);
    aim = vec(-3.04, 1.16, -8.53);
    pos.z += segment(t, film.S.join.start + 1.6, film.length) * 0.39;
    lens = 40;
  }
  camera.position.copy(pos);
  camera.lookAt(aim);
  setLens(lens);
}
// A camera bearing around a point that keeps the lens out of walls and columns (first clear of
// the candidates, starting three-quarters behind the facing).
function clearShotYaw(at, facing, dist) {
  for (const off of [0.98, -0.98, 1.9, -1.9, 0.3, -0.3, 2.7, -2.7]) {
    const a = facing + off,
      ex = at.x + Math.sin(a) * dist,
      ez = at.z + Math.cos(a) * dist;
    if (Math.abs(ex) > 5.2 || ez < -9.0 || ez > 17.3) continue;
    let blocked = false;
    for (const [ox, oz, r] of obstacles.concat([[keeper.x, keeper.z, 0.75 * IVEN_SIZE]]))
      for (let k = 0; k <= 10; k++) {
        const x = at.x + (ex - at.x) * (k / 10),
          z = at.z + (ez - at.z) * (k / 10);
        if (Math.hypot(x - ox, z - oz) < r + 0.3) blocked = true;
      }
    if (!blocked) return a;
  }
  return facing + 0.98;
}
function setLens(fov) {
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}
// The listening bench: seat top 0.58 m, its depth centred at z -8.65 (the plain pew in chapel_props.py).
const IVEN_SEAT = { y: 0.69, z: -8.67 };
// Iven on the Rodin model sits by placing his hips on the bench and his boots on the floor in front of
// it (the joint-angle sit below was made for the old figure's proportions). v: 0 standing, 1 seated.
function ivenSit(f, v) {
  f.rig.updateMatrixWorld(true);
  const hipsRest = f.ctrl.hips.position,
    seat = f.rig.worldToLocal(vec(f.rig.position.x, IVEN_SEAT.y, IVEN_SEAT.z)),
    sitAt = seat.clone().sub(hipsRest);
  sitAt.x = 0;
  // From whatever is underneath (standing on his locomotion in cutscenes, 0.16.0) to seated.
  if (v <= 0) return;
  const ankles = f.legs.map((l) => l.ankle.getWorldPosition(vec()));
  f.body.position.lerp(sitAt, v);
  f.body.rotation.x *= 1 - v; // the body pivots at the floor; lean with the spine instead
  f.ctrl.spine.quaternion.slerp(new T.Quaternion().setFromEuler(new T.Euler(0.1, 0, 0)), v);
  f.rig.updateMatrixWorld(true);
  for (const l of f.legs) {
    const stand = ankles[f.legs.indexOf(l)],
      foot = f.rig.localToWorld(vec(l.s * 0.2, 0, sitAt.z + 0.5));
    foot.y = floorHeight(foot.z, foot.x) + IVEN_ANKLE;
    stand.y = Math.max(stand.y, floorHeight(stand.z, stand.x) + IVEN_ANKLE);
    limb(l.thigh, l.shin, l.ankle.position, stand.lerp(foot, v), vec(l.s * 0.1, 0.1, 1));
    f.rig.updateMatrixWorld(true);
    const flat = new T.Quaternion().setFromAxisAngle(vec(0, 1, 0), f.rig.rotation.y + l.s * 0.15);
    l.ankle.quaternion.slerp(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(flat), v);
  }
}
function sit(f, v) {
  if (f === iven && f.ivenModel) return ivenSit(f, v);
  f.body.position.y = -0.35 * v;
  for (const l of f.legs) {
    l.thigh.rotation.x = -1.24 * v;
    l.shin.rotation.x = 1.4 * v;
  }
}
function strides(f, n, amount) {
  for (const l of f.legs) {
    let s = Math.sin(n + (l.s * Math.PI) / 2);
    l.thigh.rotation.x = 0.62 * s * amount;
    l.shin.rotation.x = Math.max(0, -s) * 0.97 * amount;
  }
  f.body.position.y += 0.03 * Math.sin(n * 2) * amount;
}
// Astra's note: stillness at the knock, the hand lingers on the pipe, a boot is drawn under, the
// weight comes forward over it, he pushes up, and the first step starts before he is fully upright.
function ivenRise(t) {
  const f = iven,
    ease = (x) => x * x * (3 - 2 * x),
    listen = ease(segment(t, 3.25, 4.3)),
    draw = ease(segment(t, 4.45, 5.25)),
    shift = ease(segment(t, 4.95, 5.8)),
    push = ease(segment(t, 5.55, 7.05)),
    release = ease(segment(t, 5.0, 5.75));
  // Breath, held while he listens.
  const breath = 0.012 * Math.sin(t * 2.2) * (1 - segment(t, 2.9, 3.25) + segment(t, 4.6, 5.2));
  sit(f, 1 - push);
  const lead = f.legs.find((l) => Math.sign(l.s) === Math.sign(f.arms[1].s)) || f.legs[0];
  for (const l of f.legs) {
    const under = l === lead ? draw : 0.35 * draw;
    l.shin.rotation.x += 0.42 * under * (1 - push);
    l.thigh.rotation.x += 0.1 * under * (1 - push);
  }
  // (His first steps, from 6.35 while he is still straightening, are the walk underneath.)
  // Weight forward over the drawn boot, then up through it.
  f.body.rotation.x += 0.24 * shift * (1 - push) + 0.1 * Math.sin(Math.PI * push) + breath;
  f.body.rotation.z += -0.05 * Math.sign(lead.s) * shift * (1 - push);
  f.head.rotation.y = -0.3 + 0.62 * listen;
  f.head.rotation.z = -0.13 * (1 - listen);
  f.head.rotation.x += 0.08 * listen - 0.06 * shift * (1 - push) - 0.04 * push;
  // The hand stays on the pipe after the knock, then lets go as the weight comes off the bench.
  if (release < 1) {
    scene.updateMatrixWorld(true);
    const rest = f.arms[0].hand.getWorldPosition(vec());
    handTo(f, 0, pipeMouth.clone().add(vec(0.04, 0.105, 0.018)).lerp(rest, release));
  }
  f.arms[0].upper.rotation.z += -0.72 * (1 - push) * release;
  f.arms[0].lower.rotation.x += -0.5 * (1 - push) * release;
}
// Iven on his locomotion in a cutscene (walking, standing, stepping round); sitting layers on top.
function ivenFilmLoco(dt, gait = FILM_GAIT.iven) {
  if (!iven.ivenModel) return;
  ivenAnim.filmWalk = true;
  ivenLoco(iven, dt, gait);
  iven.rig.updateMatrixWorld(true);
}
function filmPose(dt) {
  let t = film.time;
  const S = film.S;
  ivenAnim.filmWalk = false;
  knight.weapon.visible = film.kind === "fall";
  if (film.kind === "review") {
    knight.weapon.visible = true;
    if (t > 5.55) ivenFilmLoco(dt);
    ivenRise(t);
  } else if (film.kind === "rope") {
    if (!planted && !knight.officerModel) {
      knight.arms[0].upper.rotation.set(0.22, -0.19, -0.48);
      knight.arms[0].lower.rotation.x = -0.25;
    }
    const u = t - S.d;
    let rise = segment(u, 3.04, 4.46);
    if (u > 3.04) ivenFilmLoco(dt, t < S.awayI.start ? S.iven.gait : FILM_GAIT.iven);
    sit(iven, 1 - rise);
    iven.body.rotation.x = T.MathUtils.lerp(0.23, 0.12, segment(u, 4.0, 5.0)) + 0.35 * Math.sin(rise * Math.PI);
    iven.head.rotation.y = -0.53 * (1 - rise) + 0.24 * rise;
    iven.head.rotation.z = -0.19 * (1 - rise);
    if (u < 4.15)
      handTo(iven, 0, pipeMouth.clone().add(vec(0.04, 0.105, 0.018)));
    const reach = segment(t, S.walk.arrive - 0.9, S.walk.arrive + 0.2) * (1 - segment(t, S.catchEnd - 0.2, S.catchEnd + 1.1));
    if (reach > 0) {
      scene.updateMatrixWorld(true);
      const palm = knight.arms[1].hand.getWorldPosition(vec());
      palm.lerp(vec(ropeX, 1.13, ropeZ), reach);
      handTo(knight, 1, palm);
      scene.updateMatrixWorld(true);
    }
    if (t > S.catchAt) {
      let wrist = knight.arms[1].lower.localToWorld(vec(0, -0.24, 0));
      handTo(
        iven,
        1,
        iven.arms[1].hand
          .getWorldPosition(vec())
          .lerp(wrist, segment(t, S.catchAt, S.catchAt + 0.97) * (1 - segment(t, S.catchEnd - 0.1, S.catchEnd + 0.85))),
      );
    }
    iven.head.rotation.x = 0.23 * (1 - segment(t, S.catchAt - 0.25, S.catchAt + 1.95));
    knight.head.rotation.y = -0.43 * segment(t, S.catchAt + 0.9, S.catchAt + 2.2);
  } else if (film.kind === "fall") {
    // Before he goes over (then the body is the ragdoll's, collapse.js): the blow rocks him back,
    // then he looks down at himself, the torch hand comes to his stomach, the sword arm hangs, and
    // his knees soften as the strength goes; at the end his weight tips back.
    officerAnim.filmNoFeet = t >= S.fallAt;
    if (t < S.downAt) officerStruck(knight, Math.min(t, S.fallAt), S.fallAt);
    if (t >= S.fallAt && t < S.downAt) officerFallBack(knight, t - S.fallAt);
  } else {
    // The keeper walks on his locomotion until he has settled on the bench, then his seated pose.
    const down = segment(t, S.sitI, S.sitI + 1.38);
    if (t < S.sitI + 1.5) ivenFilmLoco(dt);
    if (S.up && t > S.rollAt && t < S.home.start) ivenGetUp(iven, Math.max(0, t - S.wake), S.up, dt);
    sit(iven, down);
    officerSit(knight, segment(t, S.sitP, S.sitP + 1.2));
    // Holding the rope until the pipe answers (if he is at it), then letting go.
    const onRope = (1 - segment(t, S.letGo[0], S.letGo[1])) * clamp((1.0 - flatDist(player, rope)) / 0.4, 0, 1);
    if (onRope > 0) {
      scene.updateMatrixWorld(true);
      const palm = knight.arms[1].hand.getWorldPosition(vec());
      handTo(knight, 1, palm.lerp(vec(-0.06, 1.19, -7.11), onRope));
    }
    if (t > S.sitI + 0.9) {
      iven.head.rotation.y = 0.58 * (1 - segment(t, S.speak + 1.4, S.speak + 5.0));
      iven.arms[1].upper.rotation.z =
        0.29 + 0.69 * Math.sin(Math.PI * segment(t, S.sitI + 1.3, S.sitI + 2.85));
      handTo(iven, 0, pipeMouth.clone().add(vec(0.04, 0.105, 0.018)));
    }
  }
}
