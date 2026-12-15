let cameraRailY = null,
  sideReview = false,
  reviewHeading = 0;
function view(dt) {
  // The hit kick (hit-feedback.js) is re-added each frame on top of the rigid camera below.
  camKick.applied.set(0, 0, 0);
  updateHurtTint(dt);
  if (mode === "film" || mode === "cover" || phase === "ending") for (const c of COLUMN_FADE) c.z = 0;
  if (mode === "film") {
    filmCamera();
    return;
  }
  setLens(55);
  if (phase === "ending") {
    camera.position.set(-0.9, 1.43, -5.95);
    camera.lookAt(-3.03, 1.03, -8.45);
    return;
  }
  if (mode === "cover") {
    // Title: across the ring from the south-east, Iven on his bench under the bell rope.
    camera.position.set(4.6 + Math.sin(clock * 0.13) * 0.22, 2.7, 2.6);
    camera.lookAt(-1.4, 3.0, -8.2);
    return;
  }
  const height = stairPitch(player.z, player.x);
  cameraRailY =
    cameraSnap || cameraRailY === null
      ? height
      : T.MathUtils.lerp(cameraRailY, height, 1 - Math.exp(-dt * 12));
  if (sideReview && mode === "play" && !locked) {
    const centre = vec(player.x, cameraRailY + 1.02, player.z);
    const eye = centre
      .clone()
      .add(
        vec(
          Math.cos(reviewHeading) * 3.75,
          0.1,
          -Math.sin(reviewHeading) * 3.75,
        ),
      );
    camera.position.copy(eye);
    camera.lookAt(centre);
    cameraSnap = false;
    return;
  }
  // Iven in the air (the falling sky, 0.24.0): locked on, the camera drops and pulls back to look up at him.
  camAir = T.MathUtils.lerp(camAir, locked && phase === "duel" ? clamp(ivenAir / 3, 0, 1) : 0, 1 - Math.exp(-dt * 6));
  followViewYaw(0);
  // The follow point trails the officer (the old position lerp, rate 11), but the camera turns rigidly
  // around it with the view (0.27.0): it used to lerp its whole position, so turning swung the eye
  // round late while the aim turned at once, and the officer slid across the screen with each mouse report.
  camFollow = cameraSnap || !camFollow ? vec(player.x, 0, player.z) : camFollow.lerp(vec(player.x, 0, player.z), 1 - Math.exp(-dt * 11));
  let a = viewYaw,
    dist = (locked ? lockCamDist() : 3.2) + 1.5 * camAir,
    focus = vec(camFollow.x, cameraRailY + 1.37, camFollow.z),
    behind = vec(Math.sin(a), 0, Math.cos(a));
  let side = vec(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(
    locked ? 0.62 : 0.5,
  );
  let desired = focus.clone().addScaledVector(behind, dist).add(side);
  if (player.z > ZONE_EDGE) {
    desired.y = Math.max(stairPitch(desired.z, desired.x) + 1.3, focus.y + 1.25 + pitch - 1.1 * camAir);
    zoneCamera(focus, desired); // walls and ceilings of zone 1 (zone.js)
  } else {
  [desired.x, desired.z] = arenaClamp(desired.x, desired.z, 0.22, 18.8);
  // High enough to see over the officer's shoulders and helmet (raised 0.65 m in 0.6.1).
  desired.y = Math.max(stairPitch(desired.z, desired.x) + 1.3, focus.y + 1.25 + pitch - 1.1 * camAir);
  }
  // Shorten the camera arm at props so the view stays on the player. Columns don't pull it in any more
  // (0.24.1): they fade out instead (fadeColumns below).
  for (const [x, z, r] of obstacles) {
    if (COLUMN_FADE.some((c) => c.x === x && c.y === z)) continue;
    const dx = desired.x - focus.x,
      dz = desired.z - focus.z,
      len = dx * dx + dz * dz;
    if (len < 0.02) continue;
    let t = clamp(((x - focus.x) * dx + (z - focus.z) * dz) / len, 0, 1);
    if (
      Math.hypot(focus.x + t * dx - x, focus.z + t * dz - z) < r + 0.12 &&
      t > 0.09
    ) {
      desired.lerpVectors(
        focus,
        desired,
        Math.max(0.18, t - (r + 0.14) / Math.sqrt(len)),
      );
    }
  }
  // Props and the arena wall still pull the arm in smoothly: the offset from the follow point eases in
  // the camera's own frame, so it doesn't lag the turn.
  const ca = Math.cos(a), sa = Math.sin(a),
    off = desired.clone().sub(focus),
    local = vec(off.x * ca - off.z * sa, off.y, off.x * sa + off.z * ca);
  camArm = cameraSnap || !camArm ? local : camArm.lerp(local, 1 - Math.exp(-dt * 11));
  camera.position.set(focus.x + camArm.x * ca + camArm.z * sa, focus.y + camArm.y, focus.z - camArm.x * sa + camArm.z * ca);
  cameraSnap = false;
  let aim = focus.clone().addScaledVector(behind, -2.75).add(side);
  aim.y -= pitch * 0.72 + 0.42;
  if (locked && phase === "duel") {
    aim.lerp(keeper.clone().add(vec(0, 1.22 + 0.7 * ivenAir, 0)), 0.7);
  } else if (locked && lockTarget()) {
    aim.lerp(lockTarget().clone().add(vec(0, foeLock && foeLock.D.low ? 0.55 : 1.15, 0)), 0.6); // a zone enemy (foes.js)
  }
  knockoutCamera(dt, aim);
  camera.lookAt(aim);
  camera.position.add(cameraKickOffset(dt));
  fadeColumns(dt);
}
let camAir = 0,
  camFollow = null,
  camArm = null;
// Fade any column standing between the camera and the officer, or Iven while they fight.
function fadeColumns(dt) {
  const eye = camera.position,
    targets = [player];
  if (phase === "duel" || phase === "choice") targets.push(keeper);
  for (const c of COLUMN_FADE) {
    let hide = 0;
    for (const p of targets) {
      const dx = p.x - eye.x,
        dz = p.z - eye.z,
        len = dx * dx + dz * dz;
      if (len < 0.01) continue;
      const t = clamp(((c.x - eye.x) * dx + (c.y - eye.z) * dz) / len, 0, 1),
        gap = Math.hypot(eye.x + t * dx - c.x, eye.z + t * dz - c.y);
      // Only columns in front of the target (not behind Iven), with a margin for the body's width.
      if (t < 0.98 && gap < RING.colR + 0.45) hide = 1;
    }
    c.z = T.MathUtils.lerp(c.z, hide, 1 - Math.exp(-dt * (hide ? 10 : 4)));
  }
}
// Iven knocked out: the camera eases onto him from over the officer's shoulder and holds while he
// staggers back and goes over (0.28.0, iven-knockout.js), dropping low enough to see him reach the
// floor. Moving (after the first second) hands it back.
const KO_VIEW = { hold: 6.2, out: 7.1, lowFrom: 2.2, lowTo: 4.6 };
function knockoutCamera(dt, aim) {
  const K = knockoutView;
  if (!K || mode !== "play") return;
  K.t += dt;
  if (K.t > 1.0 && movement().lengthSq() > 0.1) K.t = Math.max(K.t, KO_VIEW.hold);
  const w = segment(K.t, 0.0, 0.7) * (1 - segment(K.t, KO_VIEW.hold, KO_VIEW.out));
  if (K.t > KO_VIEW.out) {
    knockoutView = null;
    return;
  }
  const rest = collapseRest(iven);
  // On his feet the camera watches his chest; on the floor, between his hips and head.
  const body = rest ? rest.hips.clone().lerp(rest.head, 0.4) : iven.ctrl ? iven.ctrl.chest.getWorldPosition(vec()).lerp(keeper, 0.25) : keeper.clone().add(vec(0, 1.0, 0));
  K.aim = K.aim ? K.aim.lerp(body, 1 - Math.exp(-dt * 4)) : body.clone();
  const from = vec(player.x - K.aim.x, 0, player.z - K.aim.z);
  if (from.lengthSq() < 1e-4) from.set(0, 0, 1);
  from.normalize();
  const across = vec(-from.z, 0, from.x);
  if (!K.eye) {
    // Over whichever shoulder the camera is already nearer.
    K.side = across.dot(camera.position.clone().sub(player)) >= 0 ? 1 : -1;
  }
  const eye = player.clone().addScaledVector(from, 1.5).addScaledVector(across, 0.95 * K.side);
  eye.y = floorHeight(player.z, player.x) + 1.85 - 0.25 * segment(K.t, KO_VIEW.lowFrom, KO_VIEW.lowTo);
  K.eye = eye;
  camera.position.lerp(eye, w);
  aim.lerp(K.aim, w);
}
