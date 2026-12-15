const travelVelocity = new T.Vector3();
// The heading the camera actually shows (0.27.0). The mouse moves cameraYaw in uneven jumps (its reports
// don't line up with frames, worst on a 120 Hz screen), and W/A/S/D used to take that raw value, so the
// officer's path and facing jerked with every mouse report. viewYaw eases after it over ~35 ms; the
// camera and the movement keys both use it. Locked on, the camera is turned by code and is already smooth.
let viewYaw = 0;
function followViewYaw(dt) {
  viewYaw = cameraSnap || locked || mode !== "play" ? cameraYaw : turn(viewYaw, cameraYaw, 1 - Math.exp(-dt * VIEW_YAW_RATE));
}
const VIEW_YAW_RATE = 28;
function movement() {
  if (restActive()) return vec(0, 0, 0); // sitting down or getting up at the fire
  let x = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0),
    z = (keys.has("KeyS") ? 1 : 0) - (keys.has("KeyW") ? 1 : 0);
  return vec(
    x * Math.cos(viewYaw) + z * Math.sin(viewYaw),
    0,
    -x * Math.sin(viewYaw) + z * Math.cos(viewYaw),
  ).normalize();
}
// Stamina per dodge (Reid, Dec 7: half of the old 22).
const DODGE_COST = 11;
function dodge() {
<<<<<<< HEAD
  if (drinkAct || restActive() || gaolerHooked()) return; // on the Gaoler's chain: no roll (foe-gaoler.js)
=======
  if (drinkAct || restActive()) return;
  if (mode === "play" && parryBuffer("dodge")) return; // rolls at the parry's cancel point (parry.js)
>>>>>>> 65d726d (0.49.3: shield parry (E), 3-parry stance break and riposte stab, enemy and Iven reactions)
  if (mode === "play" && roll > 0) {
    bufferPress("dodge");
    return;
  }
  if (mode === "play" && knockActive()) {
    knockDodge(); // pressed while getting up: rolls out the moment he can (knockdown.js)
    return;
  }
  if (mode !== "play" || roll || flinchLocked() || guardBroken > 0) return;
  if (stamina < DODGE_COST) {
    announce("Not enough stamina to dodge", 1.3);
    return;
  }
  if (attack && attack.time < attackMove().dodgeAt) {
    // Buffered (sword.js INPUT.buffer): it fires at the recovery cancel point if that comes soon enough.
    // The latest press wins: a dodge drops a queued attack, an attack press drops the dodge.
    bufferPress("dodge");
    attack.dodgeQueued = true;
    return;
  }
  if (attack) { attack = null; queuedAttack = false; }
  roll = ROLL_TIME;
  stamina -= DODGE_COST;
  rollDir = movement();
  if (rollDir.lengthSq() < 0.1) {
    const a = knight.rig.rotation.y;
    rollDir.set(-Math.sin(a), 0, -Math.cos(a));
  }
  rollStartYaw = knight.rig.rotation.y;
  rollAimYaw = Math.atan2(rollDir.x, rollDir.z);
  rollCount++;
  sound(95, 0.18, "triangle", 0.09, 36);
}
