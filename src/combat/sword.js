// Light presses chain through the combo (cut1 -> cut2 -> cut3 -> cut1); a press during a
// move is kept and plays at that move's chain point. A heavy needs the torch planted.
function swing(heavy, chained = false) {
  if (attack && !roll && mode === "play") {
    queuedAttack = heavy ? "heavy" : "light";
    return;
  }
  if (
    mode !== "play" ||
    roll ||
    attack ||
    hurt > 0.18 ||
    phase === "choice" ||
    phase === "after"
  )
    return;
  if (heavy && !planted) {
    announce("Plant your torch with F to free your sword hand.", 2.2);
    return;
  }
  combo = heavy ? 0 : chained ? (combo % 3) + 1 : 1;
  const name = heavy ? "heavy" : "cut" + combo,
    M = OFFICER_MOVES[name];
  if (stamina < M.cost) return;
  stamina -= M.cost;
  queuedAttack = false;
  // He turns toward the target (or the pressed direction) during the wind-up; see update().
  attack = {
    time: 0, duration: M.duration, heavy, hit: false, combo, move: name,
    origin: player.clone(), yaw: knight.rig.rotation.y,
  };
  sound(170, heavy ? 0.24 : 0.14, "triangle", 0.1, 38);
}
const attackMove = () => (attack ? OFFICER_MOVES[attack.move] : null);
// Called every frame of the hit window until the blade connects. Returns true on a hit.
function resolveHit() {
  const M = attackMove();
  if (phase !== "duel" || flatDist(player, keeper) > M.reach) return false;
  let delta = direction(player, keeper) - knight.rig.rotation.y;
  if (Math.cos(delta) < 0.32) return false;
  let exposed =
    (!!move && move.t > move.wind + move.active - 0.03) ||
    (broken && cooldown > 0.6);
  const damage = exposed ? M.opening : M.damage;
  guard = Math.max(0, guard - damage);
  bossHurt = 0.19;
  bossHits++;
  ivenStruck();
  chime(exposed ? 175 : 310);
  event(exposed ? "opening hit" : "guard hit");
  if (guard <= 0) {
    phase = "choice";
    move = null;
    locked = false;
    el("boss").hidden = true;
    el("objective").textContent = "Return to the bell rope.";
    announce("Iven loses his grip. The rope is yours.", 4);
    event("yield");
  }
  return true;
}
function injure(amount) {
  if (hurt > 0 || roll > 0) return;
  hp = Math.max(0, hp - amount);
  hurt = 0.48;
  sound(132, 0.22, "sawtooth", 0.11, 38);
  if (hp === 0) {
    totalDeaths++;
    event("death");
    startFilm("fall");
  }
}
