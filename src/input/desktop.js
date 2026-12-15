addEventListener("resize", () => torchQuality(el("quality").value));
addEventListener("keydown", (e) => {
  if (e.target.matches?.("select,input")) return;
  if (mode === "film") {
    if (["Space", "Escape"].includes(e.code) && !e.repeat && film.time > 0.45) {
      e.preventDefault();
      finishFilm();
    }
    return;
  }
  if (
    [
      "Space",
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "Tab",
    ].includes(e.code) &&
    mode === "play"
  )
    e.preventDefault();
  if (mode === "pause" && (e.code === "Escape" || e.code === "KeyP")) {
    resume();
    return;
  }
  if (mode !== "play") return;
  keys.add(e.code);
  if (e.repeat) return;
  switch (e.code) {
    case "KeyB":
      if (phase === "walk") startFilm("review");
      break;
    case "Space":
      dodge();
      break;
    case "KeyC":
      walkToggle = !walkToggle;
      break;
    case "KeyJ":
      swing(false);
      break;
    case "KeyK":
      if (!shieldOut) swing(true); // with the shield out K is held to block (shield.js)
      break;
    case "KeyX":
      toggleShield();
      break;
    case "KeyF":
      plantTorch();
      break;
    case "KeyE":
      parryOrInteract(); // shield out and no prompt: parry (parry.js)
      break;
    case "KeyR":
      // R drinks a flask (progress.js), except at the rope, where it rings.
      if (!(phase === "choice" && heldRope && flatDist(player, rope) < 2.3)) drinkFlask();
      else if (
        phase === "choice" &&
        heldRope &&
        ropeWait <= 0 &&
        flatDist(player, rope) < 2.3
      ) {
        chime(98);
        heldRope = false;
        event("signal");
        announce(
          "Your call echoes away. Iven waits. Three knocks come again.",
          3,
        );
        knocks();
      }
      break;
    case "KeyV":
      if (phase === "walk" || phase === "after") {
        sideReview = !sideReview;
        reviewHeading = cameraYaw;
        cameraSnap = true;
        announce(
          sideReview ? "Side view · W to walk · V to return" : "Follow camera",
          1.8,
        );
      }
      break;
    case "Tab":
    case "KeyQ": // Q kept as a backup lock key
      lockKey(true); // lock-on.js (Iven in the duel, zone enemies in the walk)
      break;
    case "Escape":
    case "KeyP":
      pause();
      break;
  }
});
addEventListener("keyup", (e) => {
  keys.delete(e.code);
  if ((e.code === "Tab" || e.code === "KeyQ") && mode === "play") lockKey(false); // hold mode lets go
});
addEventListener("blur", () => {
  keys.clear();
  mouseHeld.clear();
  guardHeld = false;
  if (mode === "play") pause();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && mode === "play") pause();
});
renderer.domElement.addEventListener("mousedown", (e) => {
  if (mode !== "play") return;
  if (!document.pointerLockElement) capture();
  drag = true;
  mouseHeld.add(e.button);
  if (e.button === 0) swing(false);
  if (e.button === 2) {
    if (shieldOut) guardHeld = true;
    else swing(true);
  }
});
addEventListener("mouseup", (e) => {
  drag = false;
  mouseHeld.delete(e.button);
  if (e.button === 2) guardHeld = false;
});
renderer.domElement.oncontextmenu = (e) => e.preventDefault();
addEventListener("mousemove", (e) => {
  if (mode === "play" && locked) lockMouse(e.movementX); // flick to switch target (lock-on.js)
  if (
    mode !== "play" ||
    sideReview ||
    locked ||
    (!document.pointerLockElement && !drag)
  )
    return;
  cameraYaw -= e.movementX * 0.003;
  pitch = clamp(pitch + e.movementY * 0.006, -0.82, 1.85);
});
