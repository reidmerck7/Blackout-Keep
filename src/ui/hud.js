function updateHud() {
  el("health").style.width = hp + "%";
  el("stamina").style.width = stamina + "%";
  el("resolve").style.width = (guard / 125) * 100 + "%";
  el("stance").textContent = shieldOut
    ? guardBroken > 0
      ? "Guard broken"
      : "Sword and shield  ·  hold right click to block"
    : planted
    ? "Two-handed  ·  torch planted  ·  X for the shield"
    : "Watch sword  ·  torch carried";
  el("reticle").hidden = true;
  el("place").textContent = player.z > 7 ? "GATEHOUSE STAIR" : "BELL CHAPEL";
  let s = "";
  if (phase === "walk" && flatDist(player, rope) < 2.25)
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
