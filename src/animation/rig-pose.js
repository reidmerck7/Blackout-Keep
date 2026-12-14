function animateBody(f, t, stride, seat = false) {
  const wave = Math.sin(t) * stride;
  f.body.position.x = f.body.position.z = 0;
  f.body.position.y = seat ? -0.35 : Math.abs(Math.cos(t)) * 0.034 * stride;
  f.body.rotation.set(seat ? 0.1 : 0, Math.sin(t) * stride * 0.04, 0);
  f.head.rotation.x = seat ? 0.17 : 0;
  for (let i = 0; i < 2; i++) {
    let leg = f.legs[i],
      arm = f.arms[i],
      sign = leg.s;
    leg.thigh.rotation.set(seat ? -1.22 : wave * sign * 0.58, 0, sign * 0.035);
    leg.shin.rotation.x = seat ? 1.42 : Math.max(0, -wave * sign) * 0.67;
    arm.upper.rotation.set(
      seat ? -0.34 : -0.1 - wave * sign * 0.31,
      0,
      sign * 0.12,
    );
    arm.lower.rotation.set(seat ? -0.86 : -0.4, 0, 0);
  }
}
function pose(dt) {
  for (let i = 0; i < grateBars.length; i++) {
    let b = grateBars[i],
      j = i - 6,
      crumple = broken ? Math.max(0, 1 - Math.abs(j - 1) / 4) : 0;
    b.rotation.z = crumple * 0.36;
    b.rotation.x = crumple * 0.3;
    b.position.x = grate.x + j * 0.19 + crumple * 0.12;
  }
  const moving = mode === "play" ? walkSpeed : 0;
  // The ending scene walks and sits him on his locomotion too (film-walk.js).
  const officer = !!knight.officerModel && (phase !== "ending" || mode === "film");
  if (officer) officerBase(dt);
  else {
    knight.legs.forEach((l) => l.ankle.quaternion.identity());
    animateBody(knight, step, Math.min(1, moving / 3), phase === "ending");
    if (knight.spine) for (const k in knight.spine) knight.spine[k].rotation.set(0, 0, 0);
  }
  // Rotations below were authored for a sword in the +x hand; `side` mirrors them.
  const side = knight.arms[1].s;
  // Struck: the officer flinches away from the blow (hit-feedback.js; replaced the 0.18 wobble).
  if (officer) officerFlinchPose(knight);
  else knight.body.rotation.z = 0;
  updateSparks(dt);
  skyFxUpdate(dt);
  punishFxUpdate(dt);
  updateBreakables(dt);
  if (!planted && !officer) {
    knight.arms[0].upper.rotation.x = -0.48;
    knight.arms[0].lower.rotation.x = -0.94;
  }
  if (attack && !officer) {
    const f = attack.time / attack.duration,
      s = Math.sin(Math.PI * f);
    knight.body.rotation.y =
      side * (attack.heavy ? 1.1 : 0.78) * Math.sin(f * Math.PI * 2);
    knight.arms[1].upper.rotation.x = -0.4 - s * 1.75;
    knight.arms[1].upper.rotation.z = side * (0.32 + Math.sin(f * 2 * Math.PI) * 1.13);
    knight.arms[1].lower.rotation.x = -0.32 - s * 0.5;
    if (attack.heavy) {
      knight.arms[0].upper.rotation.x = -1.3;
      knight.arms[0].upper.rotation.z = side * -0.5;
    }
  }
  const seated = phase === "walk" || phase === "after" || phase === "ending";
  animateBody(iven, keeperStep, phase === "duel" && !move ? 0.7 : 0, seated);
  if (seated) {
    if (iven.ivenModel) sit(iven, 1);
    iven.arms[0].upper.rotation.z = -0.72;
    iven.arms[0].lower.rotation.x = -0.78;
    iven.head.rotation.z = -0.1;
  } else {
    iven.head.rotation.z = 0;
    iven.body.rotation.z = bossHurt > 0 ? 0.1 : 0;
  }
  if (phase === "choice" && !iven.ivenModel) {
    // The old stand-in's slump; the Rodin Iven staggers and falls (iven-knockout.js).
    iven.body.rotation.x = 0.42;
    iven.head.rotation.x = 0.3;
  }
  if (move) {
    let m = move,
      f = clamp(m.t / m.wind, 0, 1),
      p = clamp((m.t - m.wind) / m.active, 0, 1);
    const arm = iven.arms[1].upper,
      l = iven.arms[1].lower;
    if (m.type === "slam") {
      arm.rotation.x = -2.6 * f + 2.1 * Math.min(1, p * 2.5);
      iven.arms[0].upper.rotation.x = arm.rotation.x;
      iven.body.rotation.x = -0.17 * f + 0.55 * p;
    } else if (m.type === "shoulder") {
      iven.body.rotation.y = 0.72 * f - 1.23 * p;
      iven.body.rotation.x = 0.27 * f;
      arm.rotation.z = 0.2;
    } else {
      iven.body.rotation.y = 0.64 * f - 1.23 * Math.sin(p * Math.PI);
      arm.rotation.z = 0.2 + f * 0.94;
      arm.rotation.x = -0.45 - f * 0.36 - Math.sin(p * Math.PI) * 0.7;
      l.rotation.x = -1.16 * f + 0.83 * p;
    }
  }
  performancePose(dt);
  const hand = knight.arms[0].hand.getWorldPosition(vec());
  if (planted) {
    torch.quaternion.identity();
    torch.position.copy(plant).add(vec(0, 0.41, 0));
  } else {
    placeCarriedTorch(knight.arms[0].hand);
    // Planting: the hand slides up the shaft and the torch comes upright as it nears the stone.
    const down = (torchAct && knight.torchDown) || 0;
    if (down > 0) {
      const up = vec(0, 1, 0).applyQuaternion(torch.quaternion);
      torch.position.addScaledVector(up, -0.19);
      torch.quaternion.slerp(new T.Quaternion(), down);
      torch.position.addScaledVector(vec(0, 1, 0).applyQuaternion(torch.quaternion), 0.19 - 0.33 * down);
    }
  }
  if (knight.officerModel) officerRestProps(); // the flask in hand; the torch held clear while drinking
  fireLight.position.copy(torch.position).add(vec(0, 0.38, 0));
  if (!planted && knight.officerModel) {
    // A flame at arm's length would blow out the armour nearest it. Keep the light at least
    // 0.95 m from the chest (outward and up), and above the floor while rolling.
    const chest = knight.body.localToWorld(vec(0, 1.25, 0));
    const away = fireLight.position.clone().sub(chest);
    if (away.length() < 0.95) {
      if (away.lengthSq() < 1e-4) away.set(0, 1, 0);
      fireLight.position.copy(chest).addScaledVector(away.normalize(), 0.95);
    }
    fireLight.position.y = Math.max(fireLight.position.y, floorHeight(fireLight.position.z, fireLight.position.x) + 0.85);
  }
  officerHands(knight, dt); // fingers close on the sword grip and the torch shaft (officer-hands.js)
  collapseLate(knight); // a dropped torch lies where it fell
  fireLight.intensity =
    37 + Math.sin(clock * 12) * 1.8 + Math.sin(clock * 19) * 1.2;
  chapelFlicker();
  updateAtmosphere(dt);
  if (mode === "film" && film.kind === "rope")
    fireLight.intensity *= 1 - 0.65 * segment(film.time, 3.2, 6.1);
  for (let i = 0; i < flames.length; i++) {
    let f = flames[i];
    f.rotation.z = 0.1 * Math.sin(clock * 8 + i) + 0.04 * Math.sin(clock * 19);
    f.children[0].scale.y = 0.75 + 0.066 * Math.sin(clock * 11 + i);
  }
  if (iven.ivenModel) {
    handBell.visible = false;
    for (const l of chainLinks) l.visible = false;
    ivenPose(dt);
  } else {
  let anchor = iven.weapon.getWorldPosition(vec()),
    tip = move ? bellSpot(move) : anchor.clone().add(vec(0.12, -0.56, 0.08));
  tip.y = Math.max(0.055, tip.y);
  handBell.position.copy(tip);
  handBell.rotation.z = move ? 0.2 * Math.sin(move.t * 5) : -0.12;
  drawChain(anchor, tip.clone().add(vec(0, 0.34, 0)));
  }
  motes.rotation.y = 0.012 * Math.sin(clock * 0.14);
}
