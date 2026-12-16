// keepKit (0.32.2, Noah's playtest): a death keeps what the officer had in hand. The torch stays in his
// hand or stands where he planted it, and the shield stays on his arm or on his back, instead of everything
// going back to torch-in-hand. A half-finished plant/pick-up or draw/stow keeps the last finished state.
function reset(near = false, keepKit = false) {
  const kit = keepKit ? { planted, shieldOut, plant: plant.clone() } : null;
  phase = "walk";
  hp = maxHp(); // levels (progress.js)
  stamina = maxStamina();
  drinkAct = restAct = null;
  parryReset(); // parry.js
  el("rest").hidden = true;
  el("restVeil").classList.remove("shown");
  knight.rig.visible = torch.visible = true;
  hurtState.push.set(0, 0, 0); // the killing blow's knockback isn't carried into the respawn (0.40.2)
  guard = ivenMaxGuard();
  roll = 0;
  attack = move = null;
  cooldown = 0.85;
  planted = locked = broken = heldRope = specialHint = false;
  torchAct = null;
  shieldOut = guardHeld = false;
  shieldAct = null;
  if (kit) {
    planted = kit.planted;
    shieldOut = kit.planted && kit.shieldOut; // the shield only comes out with the torch on the ground
    plant.copy(kit.plant);
  }
  guarding = shieldJolt = guardBroken = guardTap = 0;
  guardQueued = guardWasDown = false;
  rollQueued = null;
  knockStop();
  collapseStop(knight);
  collapseStop(iven);
  ivenKnockoutStop();
  knockoutView = null;
  hurt = bossHurt = combo = moveIndex = 0;
  if (typeof skyfallReset !== "undefined") skyfallReset();
  if (typeof punishReset !== "undefined") punishReset();
  if (typeof resetBreakables !== "undefined") resetBreakables();
  if (typeof foesReset !== "undefined") foesReset(); // zone enemies respawn (foes.js)
  if (typeof iven2 !== "undefined") Object.assign(iven2, { last: [], hits: [], quick: false, tolled: false, pace: null, side: 1 });
  if (typeof ivenAIReset !== "undefined") ivenAIReset();
  clearBuffer();
  queuedAttack = false;
  ropeWait = 0;
  travelVelocity.set(0, 0, 0);
  cameraRailY = null;
  sideReview = false;
  player.set(near ? -0.5 : 0, 0, near ? -4.4 : 15.5);
  player.y = floorHeight(player.z, player.x);
  keeper.set(-3, 0, -8.45);
  knight.rig.rotation.set(0, Math.PI, 0);
  iven.rig.rotation.set(0, 0.18, 0);
  cameraYaw = pitch = 0;
  cameraSnap = true;
  if (!near) zoneStart(); // zone 1 (0.46.0): the gatehouse spawn, the last fire rested at, or ?at=
  keys.clear();
  el("hud").hidden = false;
  el("boss").hidden = true;
  el("objective").textContent = "Ring the signal for Elian.";
  el("place").textContent = near ? "BELL CHAPEL" : "GATEHOUSE STAIR";
  updateHud();
}
function begin() {
  audioCtx =
    audioCtx || new (window.AudioContext || window.webkitAudioContext)();
  audioCtx.resume().catch(() => {});
  openScore();
  el("cover").hidden = true;
  closePopup();
  if (!loadProgress()) newProgress();
  reset();
  testRunes();
  mode = "play";
  capture();
  announce(PROG.level > 1 || PROG.runes || PROG.deaths ? "The watch continues · R to drink a flask" : "WASD to walk · Shift to sprint · E at the bell rope · R to drink a flask", 6);
}
el("begin").onclick = begin;
// A save in this browser: the title offers to continue it or to start a new watch (wipes it).
el("newWatch").onclick = () => {
  newProgress();
  begin();
};
function titleSaveButtons() {
  const saved = hasSave();
  el("newWatch").hidden = !saved;
  return saved;
}
// Browsers only allow sound after a gesture: the first click or key on the title starts its music.
function wakeScore() {
  if (mode !== "cover") return;
  audioCtx =
    audioCtx || new (window.AudioContext || window.webkitAudioContext)();
  audioCtx.resume().catch(() => {});
  openScore();
}
addEventListener("pointerdown", wakeScore);
addEventListener("keydown", wakeScore);
el("musicVolume").oninput = (e) => (music.gain = Number(e.target.value));
el("filmSkip").onclick = () => {
  if (film.time > 0.45) finishFilm();
};
loadManager.onError = (url) => {
  el("error").hidden = false;
  el("error").textContent =
    "A chapel texture could not load. Open the complete standalone HTML, or serve the source folder with all its assets.";
};
if (assetsReady) {
  el("begin").disabled = false;
  el("begin").textContent = titleSaveButtons() ? "Continue the watch  →" : "Enter the keep  →";
}
