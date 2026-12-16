// Light presses chain through the combo (cut1 -> cut2 -> cut3 -> cut1; a sprint attack counts as cut1); a press late in
// a move is kept and plays at that move's chain point (see the input buffer below). A heavy needs the torch planted.
// Input buffer (0.34.0, Noah's playtest: "animation lock is annoying"). Attack, block and dodge pressed during a
// swing, a roll or a torch plant are kept and play at that move's cancel point, but only for INPUT.buffer
// seconds: an early press is dropped instead of firing half a second later. A button still held when its
// press runs out stays kept (Smash-style), so pressing early and holding is never ignored. The latest press
// wins. Slots: queuedAttack (chainAt), attack.dodgeQueued (dodgeAt), guardQueued (dodgeAt, shield.js),
// rollQueued ("light", "heavy" or "dodge", plays when the roll ends), torchAct.queued (interaction.js).
const INPUT = { buffer: 0.2 };
let rollQueued = null,
  bufferAt = -1;
const mouseHeld = new Set();
// Is the button for this buffered kind still down? (Dodge is a press only.)
function inputHeld(kind) {
  if (kind === "light") return keys.has("KeyJ") || mouseHeld.has(0);
  if (kind === "heavy") return !shieldOut && (keys.has("KeyK") || mouseHeld.has(2));
  if (kind === "guard") return guardInput();
  return false;
}
function bufferPress(kind) {
  bufferAt = elapsed;
  if (kind !== "guard") guardQueued = false;
  if (roll > 0) rollQueued = kind === "guard" ? null : kind;
  if (attack) {
    if (kind !== "dodge") attack.dodgeQueued = false;
    if (kind === "guard" || kind === "dodge") queuedAttack = false;
  }
}
function clearBuffer() {
  queuedAttack = false;
  rollQueued = null;
  guardQueued = false;
  if (attack) attack.dodgeQueued = false;
  if (torchAct) torchAct.queued = null;
}
// Called at the top of update(): drop whatever was pressed too long ago and is no longer held.
function expireBuffer() {
  if (elapsed - bufferAt <= INPUT.buffer) return;
  if (queuedAttack && !inputHeld(queuedAttack)) queuedAttack = false;
  if (rollQueued && !inputHeld(rollQueued)) rollQueued = null;
  if (guardQueued && !inputHeld("guard")) guardQueued = false;
  if (attack && attack.dodgeQueued) attack.dodgeQueued = false;
  if (torchAct && torchAct.queued && !inputHeld(torchAct.queued)) torchAct.queued = null;
}
function swing(heavy, chained = false) {
  if (gaolerHooked()) return; // on the Gaoler's chain (foe-gaoler.js)
  if (drinkAct || restActive()) return; // drinking or at the fire (progress.js, rest.js)
  if (mode === "play" && !chained && tryRiposte()) return; // in front of a broken stance: the riposte (parry.js)
  if (mode === "play" && parryBuffer(heavy ? "heavy" : "light")) return; // in a parry's recovery
  if (roll > 0 && mode === "play" && !chained) {
    bufferPress(heavy ? "heavy" : "light");
    return;
  }
  // Pressed while planting or lifting the torch: play it when the hand is free.
  if (torchAct && mode === "play" && !roll) {
    torchAct.queued = heavy ? "heavy" : "light";
    bufferAt = elapsed;
    return;
  }
  if (attack && !roll && mode === "play") {
    bufferPress(heavy ? "heavy" : "light");
    queuedAttack = heavy ? "heavy" : "light";
    return;
  }
  if (
    mode !== "play" ||
    roll ||
    attack ||
    torchAct ||
    flinchLocked() ||
    phase === "choice" ||
    phase === "after"
  )
    return;
  if (shieldAct || guardBroken > 0 || (heavy && shieldOut)) return;
  if (heavy && !planted) {
    announce("Plant your torch with F to free your sword hand.", 2.2);
    return;
  }
  // Pressed out of a sprint (not chained): the sprint attack, which keeps the run's momentum in its own step.
  const fromSprint = !chained && travelVelocity.length() > 3.3;
  combo = heavy ? 0 : chained ? (combo % 3) + 1 : 1;
  const name = heavy ? (fromSprint ? "sprintHeavy" : "heavy") : fromSprint ? "sprint" : "cut" + combo,
    M = OFFICER_MOVES[name];
  if (stamina < M.cost) return;
  stamina -= M.cost;
  queuedAttack = false;
  // Attacks are rooted: leftover run or sprint momentum would slide the body off the planted feet.
  travelVelocity.set(0, 0, 0);
  // He turns toward the target (or the pressed direction) during the wind-up; see update().
  // Step-in scales to the room in front of Iven: the travel stops 1.35 m (scaled) from him, so close in
  // the lunge is shorter (feet and travel together) instead of the feet lunging past a body that can't follow.
  // Walls and pillars do the same: the free run ahead is probed along the way he will face, so the stance
  // shrinks instead of the planted feet being dragged when the body is stopped.
  const full = M.root[M.root.length - 1][1];
  let room = full;
  if (phase === "duel") room = flatDist(player, keeper) - (1.35 + 0.78 * (IVEN_SIZE - 1));
  else if (typeof foeLock !== "undefined" && foeLock) room = flatDist(player, foeLock.p) - (0.75 + foeLock.D.r);
  const face = locked && lockTarget() ? direction(player, lockTarget()) : knight.rig.rotation.y,
    dir = vec(Math.sin(face), 0, Math.cos(face)),
    probe = player.clone();
  let free = 0;
  for (let i = 0; i < Math.ceil(full / 0.1) && free < room; i++) {
    const before = probe.clone();
    blockMove(probe, dir.clone().multiplyScalar(0.1));
    const ahead = probe.clone().sub(before).dot(dir);
    if (ahead < 0.05) break;
    free += ahead;
  }
  const step = clamp(Math.min(room, free) / Math.max(0.1, full), 0.45, 1);
  attack = {
    time: 0, duration: M.duration, heavy, hit: false, combo, move: name,
    origin: player.clone(), yaw: knight.rig.rotation.y, step,
  };
  sfxSwing(heavy);
}
const attackMove = () => (attack ? OFFICER_MOVES[attack.move] : null);
// Seconds of hit-stop left: the game runs at a tenth of its speed for a beat when a blow lands.
let hitStop = 0;
// Which way the officer's swing travels across Iven (+1 toward the officer's left), from the
// authored chest turn across the hit; 0 for a straight overhead blow.
function swingAcross(M) {
  const a = moveAt(M.chest, Math.max(0, M.hit[0] - 0.08))[0],
    b = moveAt(M.chest, Math.min(M.hit[1], M.duration))[0];
  return Math.abs(b - a) < 0.15 ? 0 : Math.sign(b - a);
}
// Called every frame of the hit window until the blade connects. Returns true on a hit.
function resolveHit() {
  const M = attackMove();
  if (phase !== "duel" && typeof foesResolveHit === "function") return foesResolveHit(M); // zone enemies (foes.js)
  // He is bigger than the reach was tuned for (0.12): his body starts further from his centre.
  // In the air (the falling sky) he is out of reach.
  // 0.42.0: he is out of reach while he hops or skips clear of a swing (iven-ai.js evade).
  if (move && move.evade && move.step && move.t < IVEN_STEPS[move.type].land) return false;
  if (phase !== "duel" || ivenAir > 0.8 || flatDist(player, keeper) > M.reach + 0.78 * (IVEN_SIZE - 1)) return false;
  let delta = direction(player, keeper) - knight.rig.rotation.y;
  if (Math.cos(delta) < 0.32) return false;
  let exposed =
    (!!move && move.t > move.wind + move.active - 0.03) ||
    (broken && cooldown > 0.6) ||
    !!ivenReel || // reeling from a parry (parry.js)
    (typeof elianListening === "function" && elianListening()); // listening to Elian's knock (elian.js)
  // Caught in the grate (0.42.1): the stance-break crit, x1.8 on the opening (ER ripostes run 2.6-4x a hit).
  const crit = broken && cooldown > 0.6 && !!move && move.stuck ? 1.8 : 1;
  const damage = (exposed ? M.opening * crit : M.damage) * mightMul() * ivenDealtMul(); // Might, level scaling (progress.js)
  guard = Math.max(0, guard - damage);
  bossHurt = 0.19;
  bossHits++;
  // Reactions: guarded, Iven braces and the blade kicks aside; caught in his recovery, his near
  // shoulder buckles, the yoke tips and a boot steps back to catch him (iven-anim.js).
  const across = swingAcross(M);
  // A blade travelling toward the officer's left meets Iven's left side first (they face each other).
  ivenReact(exposed ? "stagger" : "guard", across);
  if (!exposed && attack) attack.deflect = { at: attack.time, across: across || 1 };
  // Hit feedback (hit-feedback.js): a short freeze, heavier for openings and heavy cuts; a bloody
  // slash every time (0.19.1), deeper with more blood and a small camera kick on an opening.
  const heavy = !!(attack && attack.heavy);
  freezeHit((exposed ? 0.095 : 0.06) + (heavy ? 0.025 : 0));
  const c = cutContact();
  sfxSlash(exposed, heavy);
  bloodSpray(c.at, c.toward, exposed ? 1 : heavy ? 0.6 : 0.4);
  if (exposed) cameraKick(direction(player, keeper) + Math.PI, heavy ? 0.06 : 0.04);
  else if (heavy) cameraKick(direction(player, keeper) + Math.PI, 0.03);
  ivenStruck(heavy);
  event(exposed ? "opening hit" : "guard hit");
  if (guard <= 0) knockOutIven();
  return true;
}
// His guard is broken: he is knocked senseless. The blow lands in slow motion, then he staggers back
// and goes over backward like the officer's death (iven-knockout.js, then collapse.js "deathBack"), and
// the camera holds on him (follow.js) until the player moves.
function knockOutIven() {
  ivenKnockoutStart();
  hitStop = 0.32;
  hitSlow = true; // the knockout lands in slow motion, not a freeze
  sfxSlash(true, true);
  knockoutView = { t: 0 };
  phase = "choice";
  move = null;
  locked = false;
  el("boss").hidden = true;
  el("objective").textContent = "Return to the bell rope.";
  announce("Iven falls senseless. The rope is yours.", 4);
  showFelled(); // the gold banner and its swell (menu.js, 0.44.5)
  event("yield");
  if (!PROG.ivenPaid) {
    PROG.ivenPaid = true; // once per watch; placeholder amount until the damage and AI passes (progress.js)
    setTimeout(() => gainRunes(RUNES.iven, "Iven Rusk"), 1500);
  }
}
// `from`: where the blow comes from (a zone enemy, foes.js); Iven when left out.
let blowFrom = null;
function injure(amount, type, from, foe) {
  if (hurt > 0 || roll > 0 || knockActive()) return null; // down: nothing lands until he is up
  blowFrom = from || null;
  // A parry in its window turns the blow; locked in a riposte nothing lands (parry.js).
  const parried = parryCheck(amount, type, from, foe);
  if (parried) return parried === "riposte" ? null : parried;
  // A raised shield facing the blow takes it (shield.js): chip damage, no stagger.
  amount *= guardMul(); // Guard (progress.js)
  if (typeof wardActive === "function" && wardActive()) amount *= CHEST.ward.mul; // ward resin (chests.js)
  if (!from && !foe) amount *= ivenHitMul(); // Iven's blows, scaled to level 7 (progress.js, 0.52.0)
  const chip = blockHit(amount, type);
  if (chip !== null) {
    hp = Math.max(1, hp - chip);
    return "blocked";
  }
  hp = Math.max(0, hp - amount);
  spillDrink(); // a hit before the swallow spills the flask (progress.js)
  // The flinch, sound, hitstop and camera kick (hit-feedback.js); it cancels his attack.
  travelVelocity.set(0, 0, 0);
  officerFlinch(type);
  if (typeof iven2 !== "undefined") iven2.hits.length = 0; // struck: his flurry is broken (0.37.0)
  if (hp === 0) {
    totalDeaths++;
    event("death");
    progressDeath(); // the runes drop at the chapel door (progress.js)
    // The same death every time (0.18.0): he staggers back, looks down at himself and goes over
    // backward (chapel-scenes.js "fall", then collapse.js "deathBack").
    startFilm("fall");
  }
  return "hit";
}
