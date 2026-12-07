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
const lengthOf = { rope: 12.2, fall: 5.6, bench: 13.8, review: 9.5 };
const cinCaption = () => el("filmCaption");
function startFilm(kind) {
  if (kind === "review") {
    player.set(0.75, 0, -1.5);
    keeper.set(-1.75, 0, -6.05);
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
  if (film.kind === "review") {
    const progress = segment(t, 0.55, 3.55);
    player.lerpVectors(film.p, vec(0.75, 0, -4.30696), progress);
    knight.rig.rotation.y = turn(Math.PI, direction(player, keeper), segment(t, 3.8, 4.75));
    walkSpeed = t > 0.55 && t < 3.55 ? 1.1 : 0;
    // His first step starts while he is still straightening.
    const step = segment(t, 6.35, 7.55);
    keeper.x = film.b.x + Math.sin(0.18) * 0.3 * step;
    keeper.z = film.b.z + Math.cos(0.18) * 0.3 * step;
  } else if (film.kind === "rope") {
    // At the loop, the player reaches while the keeper is still listening on the bench.
    player.lerpVectors(film.p, vec(1.06, 0, -4.27), segment(t, 0, 1.9));
    knight.rig.rotation.y = turn(film.pa, Math.PI, segment(t, 0, 1.9));
    const travel = segment(t, 4.15, 6.74);
    keeper.lerpVectors(film.b, vec(0.58, 0, -4.95), travel);
    iven.rig.rotation.y = turn(0.18, 0.57, segment(t, 3.2, 6.15));
    cue("pipe", 1.43, knocks);
    cue("link", 3.9, () => chime(145));
    cinCaption().textContent =
      t > 1.43 && t < 3.15
        ? "[Three knocks in the pipe]"
        : t > 6.95 && t < 10.7
          ? "“Wait. There’s someone down there.”"
          : "";
    if (t > 10.65) {
      const away = segment(t, 10.65, 12.16);
      player.z += away * 0.66;
      keeper.x -= away * 0.63;
    }
  } else if (film.kind === "fall") {
    // Iven finishes his swing and stands over him (collapse.js drives the officer).
    if (move) {
      move.t += dt;
      if (move.t > move.wind + move.active + move.recover) move = null;
    }
    cinCaption().textContent = t > 2.6 ? "Your watch falters." : "";
  } else {
    let v = segment(t, 0.3, 2.6);
    player.lerpVectors(film.p, vec(1.01, 0, -4.28), v);
    knight.rig.rotation.y = turn(film.pa, Math.PI, v);
    let home = segment(t, 2.55, 5.85);
    keeper.lerpVectors(film.b, vec(-1.87, 0, -6.02), home);
    iven.rig.rotation.y = turn(
      film.ba,
      direction(film.b, vec(-1.87, 0, -6.02)),
      segment(t, 2.4, 3.0),
    );
    iven.rig.rotation.y = turn(iven.rig.rotation.y, 0.2, segment(t, 5.05, 6.3));
    keeper.x -= 0.34 * segment(t, 7.1, 8.35);
    if (t > 8.1) {
      let join = segment(t, 8.1, 11.45);
      player.lerpVectors(vec(1.01, 0, -4.28), vec(-1.29, 0, -6.01), join);
      knight.rig.rotation.y = turn(-2.12, 0.18, segment(t, 10.9, 11.9));
    }
    cue("answer", 1.05, knocks);
    cue("last", 12.12, knocks);
    cinCaption().textContent =
      t > 1.12 && t < 2.6
        ? "[The pipe answers]"
        : t > 6.91 && t < 10.25
          ? "“Here. You can hear better here.”"
          : "";
  }
  el("filmShade").style.opacity =
    film.kind === "fall"
      ? String(segment(t, 4.35, 5.5))
      : String(Math.max(0, 1 - segment(t, 0, 0.34)) * 0.66);
  if (t >= lengthOf[film.kind]) finishFilm();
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
    reset(true);
    mode = "play";
    announce("Chapel checkpoint", 1.8);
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
    keeper.set(-2.2, 0, -6.05);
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
  const points = film.time < 10.5 ? [...people, vec(ropeX, 1.13, ropeZ)] : people;
  const centre = points.reduce((sum, p) => sum.add(p), vec()).multiplyScalar(1 / points.length);
  let best = null, bestScore = -Infinity;
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8;
    const eye = vec(clamp(centre.x + Math.cos(angle) * 4.8, -5.05, 5.05), 2.15,
      clamp(centre.z + Math.sin(angle) * 4.8, -8.8, 16.8));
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
    pos = vec(3.8, 1.65, -2.0);
    aim = vec(-0.45, 1.05, -4.55);
    lens = 47;
  } else if (k === "rope" && t >= 5.7 && t < 10.7) {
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
      push = ease(segment(t, 5.7, 10.7));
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
      body = rest ? rest.hips.clone().lerp(rest.head, 0.35) : player.clone().add(vec(0, 0.9, 0));
    film.fallAim = film.fallAim || body.clone();
    film.fallAim.lerp(body, 0.12);
    if (film.fallYaw === undefined) film.fallYaw = clearShotYaw(player, film.pa, 3.1);
    const a = film.fallYaw + 0.12 * segment(t, 0, 5);
    const d = 3.1 - 0.75 * segment(t, 0.4, 4.4);
    pos = vec(player.x + Math.sin(a) * d, floorHeight(player.z) + 1.55 - 0.5 * segment(t, 0.3, 3.6), player.z + Math.cos(a) * d);
    aim = film.fallAim.clone();
  } else if (t < 2.55) {
    pos = vec(2.11, 1.48, -4.18);
    aim = vec(1.15, 1.16, -4.65);
    lens = 43;
  } else if (t < 6.77) {
    pos = vec(0.59, 1.6, -2.17);
    aim = keeper.clone().add(vec(0, 1.25, 0));
    lens = 45;
  } else if (t < 9.72) {
    pos = vec(-0.57, 1.44, -4.59);
    aim = iven.head.localToWorld(vec(0, 0.15, 0));
    lens = 40;
  } else {
    pos = vec(-0.29, 1.57, -2.6);
    aim = vec(-1.79, 1.16, -6.13);
    pos.z += segment(t, 9.72, 13.8) * 0.39;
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
// The listening bench: seat top 0.58 m, its depth centred at z -6.25 (the plain pew in chapel_props.py).
const IVEN_SEAT = { y: 0.69, z: -6.27 };
// Iven on the Rodin model sits by placing his hips on the bench and his boots on the floor in front of
// it (the joint-angle sit below was made for the old figure's proportions). v: 0 standing, 1 seated.
function ivenSit(f, v) {
  f.rig.updateMatrixWorld(true);
  const hipsRest = f.ctrl.hips.position,
    seat = f.rig.worldToLocal(vec(f.rig.position.x, IVEN_SEAT.y, IVEN_SEAT.z)),
    sitAt = seat.clone().sub(hipsRest);
  sitAt.x = 0;
  f.body.position.set(0, 0, 0).lerp(sitAt, v);
  f.body.rotation.x *= 1 - v; // the body pivots at the floor; lean with the spine instead
  f.ctrl.spine.rotation.set(0.1 * v, 0, 0);
  f.rig.updateMatrixWorld(true);
  for (const l of f.legs) {
    const stand = f.rig.localToWorld(vec(l.s * 0.17, 0, 0.02)),
      foot = f.rig.localToWorld(vec(l.s * 0.2, 0, sitAt.z + 0.5));
    foot.y = floorHeight(foot.z) + IVEN_ANKLE;
    stand.y = floorHeight(stand.z) + IVEN_ANKLE;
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
    step = segment(t, 6.35, 7.55),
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
  if (step > 0) {
    const swing = Math.sin(Math.PI * step);
    lead.thigh.rotation.x += -0.45 * swing;
    lead.shin.rotation.x += 0.55 * swing;
    const back = f.legs.find((l) => l !== lead);
    if (back) back.thigh.rotation.x += 0.2 * step * (1 - step);
  }
  // Weight forward over the drawn boot, then up through it.
  f.body.rotation.x += 0.24 * shift * (1 - push) + 0.1 * Math.sin(Math.PI * push) + breath;
  f.body.rotation.z += -0.05 * Math.sign(lead.s) * shift * (1 - push);
  f.body.position.y += 0.03 * Math.sin(Math.PI * step) * step;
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
function filmPose() {
  let t = film.time;
  knight.weapon.visible = film.kind === "fall";
  if (film.kind === "review") {
    knight.weapon.visible = true;
    ivenRise(t);
  } else if (film.kind === "rope") {
    if (!planted) {
      knight.arms[0].upper.rotation.set(0.22, -0.19, -0.48);
      knight.arms[0].lower.rotation.x = -0.25;
    }
    let rise = segment(t, 3.04, 4.46);
    sit(iven, 1 - rise);
    iven.body.rotation.x = 0.23 + 0.35 * Math.sin(rise * Math.PI);
    iven.head.rotation.y = -0.53 * (1 - rise) + 0.24 * rise;
    iven.head.rotation.z = -0.19 * (1 - rise);
    if (t < 4.15)
      handTo(iven, 0, pipeMouth.clone().add(vec(0.04, 0.105, 0.018)));
    if (t > 4.15 && t < 6.74)
      strides(
        iven,
        (t - 4.15) * 7.1,
        Math.sin(Math.PI * segment(t, 4.15, 6.74)),
      );
    const reach = segment(t, 0.75, 1.9) * (1 - segment(t, 10.5, 11.8));
    if (reach > 0) {
      scene.updateMatrixWorld(true);
      const palm = knight.arms[1].hand.getWorldPosition(vec());
      palm.lerp(vec(ropeX, 1.13, ropeZ), reach);
      handTo(knight, 1, palm);
      scene.updateMatrixWorld(true);
    }
    if (t > 5.8) {
      let wrist = knight.arms[1].lower.localToWorld(vec(0, -0.24, 0));
      handTo(
        iven,
        1,
        iven.arms[1].hand
          .getWorldPosition(vec())
          .lerp(wrist, segment(t, 5.8, 6.77) * (1 - segment(t, 10.6, 11.55))),
      );
    }
    iven.head.rotation.x = 0.23 * (1 - segment(t, 5.55, 7.75));
    knight.head.rotation.y = -0.43 * segment(t, 6.7, 8);
  } else if (film.kind === "fall") {
    // The body is the ragdoll's (collapse.js, applied in officerSettle).
  } else {
    sit(iven, segment(t, 5.42, 6.8));
    sit(knight, segment(t, 10.99, 12.2));
    if (t < 5.55 && t > 2.6) strides(iven, (t - 2.6) * 6.3, 0.76);
    if (t < 11.2 && t > 8.1) strides(knight, (t - 8.1) * 6.8, 0.84);
    if (t < 2.5) {
      const palm = knight.arms[1].hand.getWorldPosition(vec());
      handTo(
        knight,
        1,
        palm.lerp(vec(1.19, 1.19, -4.71), 1 - segment(t, 1.05, 2.5)),
      );
    }
    if (t > 6.3) {
      iven.head.rotation.y = 0.58 * (1 - segment(t, 8.3, 11.9));
      iven.arms[1].upper.rotation.z =
        0.29 + 0.69 * Math.sin(Math.PI * segment(t, 6.7, 8.25));
      handTo(iven, 0, pipeMouth.clone().add(vec(0.04, 0.105, 0.018)));
    }
  }
}
