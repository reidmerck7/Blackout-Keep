let cameraRailY = null,
  sideReview = false,
  reviewHeading = 0;
function view(dt) {
  if (mode === "film") {
    filmCamera();
    return;
  }
  setLens(55);
  if (phase === "ending") {
    camera.position.set(0.35, 1.43, -3.55);
    camera.lookAt(-1.78, 1.03, -6.05);
    return;
  }
  if (mode === "cover") {
    camera.position.set(3.4 + Math.sin(clock * 0.13) * 0.22, 2.85, 5.2);
    camera.lookAt(0.1, 2.83, -6.7);
    return;
  }
  const height = stairPitch(player.z);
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
  let a = cameraYaw,
    dist = locked ? 4.15 : 3.2,
    focus = vec(player.x, cameraRailY + 1.37, player.z),
    behind = vec(Math.sin(a), 0, Math.cos(a));
  let side = vec(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(
    locked ? 0.62 : 0.5,
  );
  let desired = focus.clone().addScaledVector(behind, dist).add(side);
  desired.x = clamp(desired.x, -5.76, 5.76);
  desired.z = clamp(desired.z, -9.74, 18.8);
  // High enough to see over the officer's shoulders and helmet (raised 0.65 m in 0.6.1).
  desired.y = Math.max(stairPitch(desired.z) + 1.3, focus.y + 1.25 + pitch);
  // Shorten the camera arm at columns so the view stays on the player.
  for (const [x, z, r] of obstacles) {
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
  camera.position.lerp(desired, cameraSnap ? 1 : 1 - Math.exp(-dt * 11));
  cameraSnap = false;
  let aim = focus.clone().addScaledVector(behind, -2.75).add(side);
  aim.y -= pitch * 0.72 + 0.42;
  if (locked) {
    aim.lerp(keeper.clone().add(vec(0, 1.22, 0)), 0.7);
  }
  camera.lookAt(aim);
}
