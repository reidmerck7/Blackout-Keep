// Steering while exploring: turn rate (rad/s) of the travel direction for small heading changes.
const STEER_RATE = 7,
  STEER_BEND = 0.6;
// Movement speeds (m/s), set against Elden Ring (0.45.2; Astra's frame-stepped light-weapon refs, scaled to a
// 1.8 m body: walk ~1.35, run ~3.0, sprint ~4.7). Like ER, the default is the run, exploring and fighting
// alike (exploring used to default to a 1.75 walk); C toggles the walk; Shift sprints.
const MOVE = { walk: 1.75, run: 3.05, sprint: 4.6 };
let walkToggle = false;
const moveSpeed = () => (walkToggle ? MOVE.walk : MOVE.run);
function update(dt) {
  let sprinting = false;
  elapsed += dt;
  if (torchAct) advanceTorchAct(dt);
  advanceDrink(dt); // flask (progress.js)
  advanceRest(dt); // sitting down / getting up at the campfire (rest.js)
  progressUpdate(dt); // dropped runes and rune finds
  zoneUpdate(dt); // zone 1 rooms, doors and puzzles (zone.js, zone-interact.js)
  campfireFlicker();
  updateGuard(dt);
  updateParry(dt); // parry and riposte (parry.js)
  hurt = Math.max(0, hurt - dt);
  updateFlinch(dt);
  updateKnock(dt);
  bossHurt = Math.max(0, bossHurt - dt);
  ropeWait = Math.max(0, ropeWait - dt);
  expireBuffer();
  if (attack && attack.dodgeQueued && attack.time >= attackMove().dodgeAt) dodge();
  if (!roll && rollQueued) {
    const q = rollQueued;
    rollQueued = null;
    if (q === "dodge") dodge();
    else swing(q === "heavy");
  }
  if (keys.has("ArrowLeft")) cameraYaw += dt * 1.85;
  if (keys.has("ArrowRight")) cameraYaw -= dt * 1.85;
  if (locked && lockTarget()) {
    let desired = direction(lockTarget(), player);
    cameraYaw = turn(cameraYaw, desired, dt * 5);
  }
  followViewYaw(dt);
  walkSpeed = 0;
  if (roll > 0) {
    travelVelocity.set(0, 0, 0);
    const progress = 1 - roll / ROLL_TIME;
    // Face the destination during the gather instead of snapping on the first frame.
    knight.rig.rotation.y = turn(
      rollStartYaw,
      rollAimYaw,
      segment(progress, 0, 0.14),
    );
    const distance = dt * rollTravelSpeed(progress);
    // The roll travels as far as it can each frame: against Iven, a bench or a wall it slides along
    // the obstacle or stops there, and carries on if it gets past (it used to cancel all of its
    // remaining travel the first time a frame was blocked by more than about two thirds).
    if (distance > 0 && rollDir.lengthSq() > 0) blockMove(player, rollDir.clone().multiplyScalar(distance));
  } else {
    const input = attack || guardBroken > 0 || flinchLocked() || parryLocked() ? vec(0, 0, 0) : movement();
    sprinting =
      !attack &&
      !drinkAct &&
      guarding === 0 &&
      input.lengthSq() > 0 &&
      stamina > 1 &&
      (keys.has("ShiftLeft") || keys.has("ShiftRight"));
    // In the fight he moves at a run (Reid: strafing felt painstakingly slow at 2.15 m/s).
    const wish = input.multiplyScalar(
      drinkAct ? FLASK.walk : sprinting ? MOVE.sprint : guarding > 0 ? Math.min(SHIELD.walk, moveSpeed()) : moveSpeed(),
    );
    if (sprinting) stamina = Math.max(0, stamina - 10 * dt);
    // Exploring, a gentle change of heading (the camera steering him, 0.27.0) turns the travel instead of
    // cutting across it: cutting the corner slowed a sprint from 3.9 to ~2.9 m/s on a fast camera swing,
    // so the stride stuttered. Key changes past ~35 degrees and the duel keep the old blend.
    const speedNow = travelVelocity.length(),
      bend = speedNow > 0.3 && wish.lengthSq() > 0 && phase !== "duel" && !foeFighting() ? travelVelocity.angleTo(wish) : 0;
    if (bend > 1e-4 && bend < STEER_BEND) {
      const yawNow = Math.atan2(travelVelocity.x, travelVelocity.z),
        yawTo = turn(yawNow, Math.atan2(wish.x, wish.z), Math.min(1, (dt * STEER_RATE) / bend));
      travelVelocity.set(Math.sin(yawTo), 0, Math.cos(yawTo)).multiplyScalar(speedNow);
    }
    const change = wish.clone().sub(travelVelocity);
    travelVelocity.add(
      change.clampLength(
        0,
        dt * (wish.lengthSq() > 0 ? (phase === "duel" || foeFighting() ? 12 : 8.4) : 10.3),
      ),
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
    if (locked && lockTarget() && !attack && !knockActive())
      knight.rig.rotation.y = turn(
        knight.rig.rotation.y,
        direction(player, lockTarget()),
        dt * 13,
      );
  }
  if (attack) {
    const M = attackMove(),
      t0 = attack.time;
    attack.time += dt;
    // Early in the move he can still turn toward the target or the pressed direction.
    if (t0 < M.steerUntil) {
      const input = movement(),
        want =
          locked && lockTarget()
            ? direction(player, lockTarget())
            : input.lengthSq() > 0.1
              ? Math.atan2(input.x, input.z)
              : null;
      if (want !== null)
        knight.rig.rotation.y = turn(knight.rig.rotation.y, want, dt * 13);
      attack.yaw = knight.rig.rotation.y;
    }
    // The move carries him forward, but not into Iven.
    let travel = officerMoveTravel(attack, t0, attack.time);
    if (phase === "duel" && !attack.riposte && flatDist(player, keeper) < 1.35 + 0.78 * (IVEN_SIZE - 1)) travel = 0;
    if (!attack.riposte && FOES.some((e) => e.active && e.state !== "dead" && e.state !== "perched" && flatDist(player, e.p) < e.D.r + 0.55 && Math.abs(Math.atan2(Math.sin(direction(player, e.p) - knight.rig.rotation.y), Math.cos(direction(player, e.p) - knight.rig.rotation.y))) < 0.9)) travel = 0;
    if (travel > 0) {
      const y = knight.rig.rotation.y,
        before = player.clone();
      blockMove(player, vec(Math.sin(y) * travel, 0, Math.cos(y) * travel));
      // Keep the planted feet planted: the move frame slides only if a wall stopped him.
      const moved = Math.hypot(player.x - before.x, player.z - before.z);
      if (moved < travel - 1e-4 && attack.origin) {
        const lost = travel - moved;
        attack.origin.x -= Math.sin(y) * lost;
        attack.origin.z -= Math.cos(y) * lost;
      }
    }
    if (!attack.hit && attack.time >= M.hit[0] && t0 <= M.hit[1])
      attack.hit = resolveHit();
    if (attack.time >= M.hit[0] && t0 <= M.hit[1]) swingBreaks(M); // props in reach break (breakables.js)
    // Late in the recovery, pressing a direction walks out of the swing (no queued attack).
    const pressing = movement().lengthSq() > 0.1;
    if (
      pressing &&
      !queuedAttack &&
      attack.time >= (M.moveAt || M.dodgeAt + 0.06) &&
      attack.time < attack.duration
    ) {
      attack = null;
      queuedAttack = false;
    }
    if (attack) {
      const next = queuedAttack;
      if (next && !attack.heavy && attack.time >= M.chainAt) {
        attack = null;
        queuedAttack = false;
        swing(next === "heavy", true);
      } else if (attack.time >= attack.duration) {
        attack = null;
        queuedAttack = false;
        if (next) swing(next === "heavy", next === "light" && combo > 0);
      }
    }
  } else if (!roll && !sprinting)
    stamina = Math.min(
      maxStamina(),
      stamina + (phase === "duel" || foeFighting() ? 17 : 30) * (guarding > 0 ? SHIELD.regen : 1) * dt,
    );
  keeperAI(dt);
  foesUpdate(dt); // zone 1 enemies (foes.js)
  lockUpdate(dt); // lock-on (lock-on.js)
  if (roll > 0) roll = Math.max(0, roll - dt);
  if (!specialHint && player.z < 7 && phase === "walk") {
    specialHint = true;
  }
  if (phase === "after" || phase === "ending") {
    keeper.lerp(vec(-3.45, 0, -8.45), 1 - Math.exp(-dt * 2));
    iven.rig.rotation.y = turn(iven.rig.rotation.y, 0.18, dt * 3);
  }
  updateHud();
}
