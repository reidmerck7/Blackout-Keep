function swing(heavy, chained = false) {
  if (attack && !heavy && !attack.heavy && !roll && mode === "play") {
    queuedAttack = true;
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
  let cost = heavy ? 29 : 15;
  if (stamina < cost) return;
  stamina -= cost;
  combo = heavy ? 0 : chained ? (combo % 3) + 1 : 1;
  queuedAttack = false;
  attack = { time: 0, duration: heavy ? 0.94 : 0.58, heavy, hit: false, combo };
  if (locked && phase === "duel")
    knight.rig.rotation.y = direction(player, keeper);
  sound(170, heavy ? 0.24 : 0.14, "triangle", 0.1, 38);
}
function resolveHit() {
  if (
    phase !== "duel" ||
    flatDist(player, keeper) > (attack.heavy ? 2.28 : 2.07)
  )
    return;
  let delta = direction(player, keeper) - knight.rig.rotation.y;
  if (Math.cos(delta) < 0.32) return;
  let exposed =
    (!!move && move.t > move.wind + move.active - 0.03) ||
    (broken && cooldown > 0.6);
  const damage = attack.heavy ? (exposed ? 27 : 10) : exposed ? 16 : 5;
  guard = Math.max(0, guard - damage);
  bossHurt = 0.19;
  bossHits++;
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
