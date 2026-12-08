const travelVelocity = new T.Vector3();
function movement() {
  let x = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0),
    z = (keys.has("KeyS") ? 1 : 0) - (keys.has("KeyW") ? 1 : 0);
  return vec(
    x * Math.cos(cameraYaw) + z * Math.sin(cameraYaw),
    0,
    -x * Math.sin(cameraYaw) + z * Math.cos(cameraYaw),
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
