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
function dodge() {
  if (mode !== "play" || roll || hurt > 0.25) return;
  if (stamina < 22) {
    dodgeBuffer = 0;
    announce("Not enough stamina to dodge", 1.3);
    return;
  }
  if (attack && attack.time < attack.duration * 0.5) {
    dodgeBuffer = 0.3;
    return;
  }
  if (attack) { attack = null; queuedAttack = false; }
  dodgeBuffer = 0;
  roll = 0.59;
  stamina -= 22;
  rollDir = movement();
  if (rollDir.lengthSq() < 0.1) {
    const a = knight.rig.rotation.y;
    rollDir.set(-Math.sin(a), 0, -Math.cos(a));
  }
  rollStartYaw = knight.rig.rotation.y;
  rollAimYaw = Math.atan2(rollDir.x, rollDir.z);
  knight.rig.rotation.y = rollAimYaw;
  rollCount++;
  sound(95, 0.18, "triangle", 0.09, 36);
}
