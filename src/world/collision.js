function blockMove(p, delta, avoid = true) {
  if (p.z + delta.z > ZONE_EDGE || p.z > ZONE_EDGE) return zoneBlock(p, delta); // zone 1 (zone.js)
  let [x, z] = arenaClamp(p.x + delta.x, p.z + delta.z, 0.48, 17.6); // the ring wall or the entrance lane
  let hit = null;
  for (const ob of obstacles) {
    const [ox, oz, r] = ob;
    let dx = x - ox,
      dz = z - oz,
      len = Math.hypot(dx, dz),
      min = r + 0.24;
    if (len < min && len > 0.001) {
      // A breakable gives way instead of stopping him (breakables.js).
      if (ob.brk && (p === player || p === keeper)) {
        hit = ob.brk;
        continue;
      }
      x = ox + (dx / len) * min;
      z = oz + (dz / len) * min;
    }
  }
  if (avoid && phase === "duel" && !(ivenAir > 1)) {
    const dx = x - keeper.x,
      dz = z - keeper.z,
      l = Math.hypot(dx, dz);
    const r = 0.78 * IVEN_SIZE; // his body and coat (he is scaled, 0.12)
    if (l < r && l > 0.001) {
      x = keeper.x + (dx / l) * r;
      z = keeper.z + (dz / l) * r;
    }
  }
  p.set(x, floorHeight(z), z);
  if (hit) bodyBreaks(hit, p, delta);
}
