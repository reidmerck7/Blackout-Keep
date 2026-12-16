function updateHud() {
  // Bars grow with Vigor and Endurance (progress.js), souls-style; the fill is the share of the max.
  el("health").style.width = (hp / maxHp()) * 100 + "%";
  el("stamina").style.width = (stamina / maxStamina()) * 100 + "%";
  el("health").parentElement.style.width = maxHp() + "%";
  el("stamina").parentElement.style.width = 0.83 * maxStamina() + "%";
  updateProgressHud();
  const gb = gaolerBar(); // the Gaoler's bar shares Iven's (foe-gaoler.js)
  el("resolve").style.width = (gb !== null ? gb : guard / ivenMaxGuard()) * 100 + "%";
  el("stance").textContent = shieldOut
    ? guardBroken > 0
      ? "Guard broken"
      : "Sword and shield  ·  hold right click to block  ·  E to parry"
    : planted
    ? "Two-handed  ·  torch planted  ·  X for the shield"
    : "Watch sword  ·  torch carried";
  el("reticle").hidden = true;
  el("place").textContent = player.z > ZONE_EDGE ? zonePlace() : player.z > 7 ? "GATEHOUSE STAIR" : "BELL CHAPEL";
  let s = progressPrompt() || (mode === "play" ? restPrompt() || zonePrompt() : "");
  if (s);
  else if (phase === "walk" && flatDist(player, rope) < 2.25)
    s = "E   ·   Take the bell rope";
  else if (phase === "choice" && flatDist(player, rope) < 2.3 && !ivenKnockoutPending())
    s = heldRope
      ? ropeWait > 0
        ? "Listen…"
        : "E   ·   Release and listen     /     R   ·   Ring"
      : "E   ·   Take the bell rope";
  else if (phase === "after" && flatDist(player, rope) < 2.3)
    s = "E   ·   Replay the watch";
  else if (planted && flatDist(player, plant) < 1.7)
    s = "F   ·   Recover torch";
  el("prompt").hidden = !s;
  el("prompt").textContent = s;
}
