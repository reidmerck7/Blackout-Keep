reset();
mode = "cover";
el("hud").hidden = true;
player.set(2.9, 0, 1.55);
knight.rig.rotation.y = -2.84;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.09, Math.max(0.001, (now - previous) / 1000));
  previous = now;
  clock += dt;
  if (clock > noticeEnd) el("hint").style.opacity = 0;
  if (mode === "play") {
    let left = dt;
    // Hitstop (hit-feedback.js): a true freeze of both fighters on contact; the knockout runs slowly.
    if (hitStop > 0) {
      hitStop -= dt;
      left = hitSlow ? dt * 0.1 : 0;
    }
    while (left > 0 && mode === "play") {
      const chunk = Math.min(1 / 60, left);
      update(chunk);
      left -= chunk;
    }
  }
  if (mode === "film") filmAdvance(dt);
  if (mode === "rest") advanceRest(dt); // the campfire's transition screen and menu (rest.js)
  voiceUpdate(dt); // spoken lines duck the music (voice.js)
  loreUpdate(mode === "play" ? dt : 0); // ghosts, lamps, the reading card (lore.js)
  itemsUpdate(mode === "play" ? dt : 0);
  elianUpdate(mode === "pause" || mode === "cover" ? 0 : dt); // Elian and Iven's lines (elian.js) // ember jars, ward resin (chests.js)
  conduct();
  pose(mode === "play" && hitStop > 0 && !hitSlow ? 0.001 : dt);
  foesPose(mode === "play" && hitStop > 0 && !hitSlow ? 0.001 : mode === "play" ? dt : 0); // zone enemies (foe-anim.js)
  view(dt);
  renderFrame();
}
requestAnimationFrame(frame);
