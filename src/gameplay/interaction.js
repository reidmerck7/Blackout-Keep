function startDuel() {
  sideReview = false;
  phase = "duel";
  locked = true;
  move = null;
  cooldown = 1.1;
  guard = ivenMaxGuard();
  el("boss").hidden = false;
  el("objective").textContent = "Break Iven’s guard. Listen for the pipe.";
  announce("Q releases focus · Space + direction to dodge · Click to cut", 5);
  event("duel");
}
function interact() {
  if (mode !== "play" || roll || attack || restActive()) return;
  if (progressInteract()) return; // rune finds (progress.js)
  if (nearCampfire() && startRest()) return; // the campfire (rest.js)
  if (zoneInteract()) return; // zone 1 doors, levers, pickups, puzzles (zone-interact.js)
  if (phase === "walk" && flatDist(player, rope) < 2.25) {
    startFilm("rope");
  } else if (phase === "choice" && flatDist(player, rope) < 2.3 && !ivenKnockoutPending()) {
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
  PROG.ivenPaid = false;
  reset(true);
  resume();
  announce("The chapel checkpoint · Approach the rope and press E.", 4);
}
// The plant and the pick-up are short actions (officer only): the torch hand lowers, the shaft
// touches stone, the hand lets go and goes straight to the sword grip; the pick-up reverses it.
// `planted` flips at the contact. See officerTorchAct (officer-anim.js).
const TORCH_ACT = { time: 0.62, contact: 0.52 };
function plantTorch() {
  if (mode !== "play" || roll || knockActive() || attack || torchAct || shieldAct || drinkAct || restActive()) return;
  if (shieldOut) {
    // The left hand is on the shield: put it on his back first, then take up the torch.
    if (flatDist(player, plant) > 1.7) {
      announce("Return to the flame to recover your torch.", 2);
      return;
    }
    toggleShield();
    if (shieldAct) shieldAct.queued = "torch";
    return;
  }
  if (knight.officerModel && !(planted && flatDist(player, plant) > 1.7)) {
    const lift = planted;
    if (!lift) {
      const a = knight.rig.rotation.y;
      plant.copy(player).add(vec(Math.sin(a + 0.55) * 0.45, 0, Math.cos(a + 0.55) * 0.45));
      plant.y = floorHeight(plant.z, plant.x);
    }
    torchAct = { lift, t: 0, flipped: false };
    return;
  }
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
    plant.y = floorHeight(plant.z, plant.x);
  }
  torchContactSound();
}
function torchContactSound() {
  sound(140, 0.13, "triangle", 0.1, 65);
  announce(
    planted
      ? "Torch planted · Right-click for a two-handed blow · X for the shield"
      : "Torch recovered",
    2,
  );
}
function advanceTorchAct(dt) {
  const a = torchAct;
  a.t += dt;
  // A roll or a hit cuts it short: finish the half that matters at once.
  const cut = roll > 0 || hurt > 0.18 || mode !== "play";
  if (!a.flipped && (cut || a.t >= TORCH_ACT.time * TORCH_ACT.contact)) {
    a.flipped = true;
    // The shaft stands where it met the stone.
    if (!a.lift && !cut) {
      plant.x = torch.position.x;
      plant.z = torch.position.z;
      plant.y = floorHeight(plant.z, plant.x);
    }
    planted = !a.lift;
    torchContactSound();
  }
  if (cut || a.t >= TORCH_ACT.time) {
    torchAct = null;
    if (a.queued && !cut) swing(a.queued === "heavy");
  }
}
