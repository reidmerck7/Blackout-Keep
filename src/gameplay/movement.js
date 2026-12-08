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
  if (mode === "play" && roll > 0) {
    bufferPress("dodge");
    return;
  }
  if (mode !== "play" || roll || flinchLocked() || guardBroken > 0) return;
  if (stamina < DODGE_COST) {
    dodgeBuffer = 0;
    announce("Not enough stamina to dodge", 1.3);
    return;
  }
  if (attack && attack.time < attackMove().dodgeAt) {
    // Buffered for the rest of the swing (Reid, as with the block): it fires at the recovery cancel
    // point. The latest press wins: a dodge drops a queued attack, an attack press drops the dodge.
    bufferPress("dodge");
    attack.dodgeQueued = true;
    dodgeBuffer = 0;
    return;
  }
  if (attack) { attack = null; queuedAttack = false; }
  dodgeBuffer = 0;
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
