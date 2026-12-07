function blockMove(p, delta, avoid = true) {
  let x = clamp(p.x + delta.x, -5.52, 5.52),
    z = clamp(p.z + delta.z, -9.25, 17.6);
  for (const [ox, oz, r] of obstacles) {
    let dx = x - ox,
      dz = z - oz,
      len = Math.hypot(dx, dz),
      min = r + 0.24;
    if (len < min && len > 0.001) {
      x = ox + (dx / len) * min;
      z = oz + (dz / len) * min;
    }
  }
  if (avoid && phase === "duel") {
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
}
