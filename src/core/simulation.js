function update(dt) {
  elapsed += dt;
  hurt = Math.max(0, hurt - dt);
  bossHurt = Math.max(0, bossHurt - dt);
  ropeWait = Math.max(0, ropeWait - dt);
  if (keys.has("ArrowLeft")) cameraYaw += dt * 1.85;
  if (keys.has("ArrowRight")) cameraYaw -= dt * 1.85;
  if (locked && phase === "duel") {
    let desired = direction(keeper, player);
    cameraYaw = turn(cameraYaw, desired, dt * 5);
  }
  walkSpeed = 0;
  if (roll > 0) {
    travelVelocity.set(0, 0, 0);
    const progress = 1 - roll / 0.59;
    knight.rig.rotation.y = turn(rollStartYaw, rollAimYaw, segment(progress, 0, 0.2));
    const distance = progress < 0.2 ? 0 : dt * (roll > 0.19 ? 5.9 : 2.35);
    const before = player.clone();
    if (distance > 0 && rollDir.lengthSq() > 0) {
      const candidate = player.clone();
      blockMove(candidate, rollDir.clone().multiplyScalar(distance));
      const forward = candidate.clone().sub(before).dot(rollDir);
      if (forward < distance * 0.35) rollDir.set(0, 0, 0);
      else player.copy(candidate);
    }
  } else {
    const wish = movement().multiplyScalar(
      attack ? 0.74 : phase === "duel" ? 2.04 : 1.54,
    );
    const change = wish.clone().sub(travelVelocity);
    travelVelocity.add(
      change.clampLength(0, dt * (wish.lengthSq() > 0 ? 8.4 : 10.3)),
    );
    walkSpeed = travelVelocity.length();
    let v = travelVelocity.clone().normalize();
    if (walkSpeed) {
      blockMove(player, v.multiplyScalar(dt * walkSpeed));
      step += dt * walkSpeed * 3.05;
      let stepNumber = Math.floor(step / Math.PI);
      if (stepNumber !== lastStepSound) {
        lastStepSound = stepNumber;
        sound(79, 0.105, "triangle", 0.12, 41);
        sound(580, 0.055, "sine", 0.026, 290);
      }
      if (!locked && !attack)
        knight.rig.rotation.y = turn(
          knight.rig.rotation.y,
          Math.atan2(v.x, v.z),
          dt * 13,
        );
    }
    if (locked)
      knight.rig.rotation.y = turn(
        knight.rig.rotation.y,
        direction(player, keeper),
        dt * 13,
      );
  }
  if (attack) {
    attack.time += dt;
    if (!attack.hit && attack.time >= attack.duration * 0.4) {
      attack.hit = true;
      resolveHit();
    }
    if (attack.time >= attack.duration) {
      const chain = queuedAttack && !attack.heavy;
      attack = null;
      queuedAttack = false;
      if (chain) swing(false, true);
    }
  } else if (!roll)
    stamina = Math.min(100, stamina + (phase === "duel" ? 17 : 30) * dt);
  keeperAI(dt);
  if (roll > 0) roll = Math.max(0, roll - dt);
  if (!specialHint && player.z < 7 && phase === "walk") {
    specialHint = true;
  }
  if (phase === "after" || phase === "ending") {
    keeper.lerp(vec(-2.2, 0, -6.05), 1 - Math.exp(-dt * 2));
    iven.rig.rotation.y = turn(iven.rig.rotation.y, 0.18, dt * 3);
  }
  updateHud();
}
