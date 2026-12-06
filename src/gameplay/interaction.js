function startDuel() {
  sideReview = false;
  phase = "duel";
  locked = true;
  move = null;
  cooldown = 1.1;
  guard = 125;
  el("boss").hidden = false;
  el("objective").textContent = "Break Iven’s guard. Listen for the pipe.";
  announce("Q releases focus · Space + direction to dodge · Click to cut", 5);
  event("duel");
}
function interact() {
  if (mode !== "play" || roll || attack) return;
  if (phase === "walk" && flatDist(player, rope) < 2.25) {
    startFilm("rope");
  } else if (phase === "choice" && flatDist(player, rope) < 2.3) {
    if (!heldRope) {
      heldRope = true;
      ropeWait = 0.95;
      knocks();
      announce("Three knocks. A pause. The rope is in your hand.", 4);
      event("knocks");
    } else if (ropeWait <= 0) {
      phase = "ending";
      locked = false;
      event("listen");
      startFilm("bench");
    }
  } else if (phase === "after" && flatDist(player, rope) < 2.3) restart();
}
function restart() {
  reset(true);
  resume();
  announce("The chapel checkpoint · Approach the rope and press E.", 4);
}
function plantTorch() {
  if (mode !== "play" || roll || attack) return;
  if (planted && flatDist(player, plant) > 1.7) {
    announce("Return to the flame to recover your torch.", 2);
    return;
  }
  planted = !planted;
  if (planted) {
    const a = knight.rig.rotation.y;
    plant
      .copy(player)
      .add(vec(Math.sin(a + 0.7) * 0.6, 0, Math.cos(a + 0.7) * 0.6));
    plant.y = floorHeight(plant.z);
  }
  sound(140, 0.13, "triangle", 0.1, 65);
  announce(
    planted
      ? "Torch planted · Right-click for a two-handed blow"
      : "Torch recovered",
    2,
  );
}
