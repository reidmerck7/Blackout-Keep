/* Ring columns that break (0.44.2, Reid: "during the two spins, if the weapon collides with a pillar, I want them
   to break and crumble, having the rubble visible on the floor for a second or two before clearing").
   The columns are baked into chapel.glb's merged meshes, so a broken one is cut away in the chapel shader above
   its stump (COLUMN_BREAK, chapel-model.js), a jagged cap closes the stump, and the shaft falls as rubble chunks
   with a cheap physics step (gravity, floor bounce, friction). The chunks lie on the floor COLUMN_FALL.rest s,
   then sink and fade. The stump keeps the column's collision circle. reset() (checkpoint.js, via
   resetBreakables) stands every column up again. Iven's Tolling chain breaks them (bellkeeper.js). */
const COLUMN_FALL = {
  stump: [0.7, 1.4], // m: the stump left standing (random in this range)
  top: 8.6, // the column's top (the shader cuts up to here)
  cut: 1.05, // m: the cut's radius around the column's axis (shaft + capital)
  chunks: 18,
  size: [0.2, 0.5],
  gravity: 9.8,
  bounce: 0.25,
  friction: 5,
  rest: 1.6, // s on the floor before clearing (Reid: a second or two)
  clear: 0.7, // s to sink and fade
};
// x, z, stump height (99 = standing), one per ring column; read by the chapel shader.
const COLUMN_BREAK = RING_COLUMNS.map(([x, z]) => new T.Vector3(x, z, 99));
const columnRubble = { chunks: [], caps: [], mat: null };
function columnStoneMat() {
  // The columns' own dressed stone (the kit's block texture), darkened to sit with the baked, lightmapped shell.
  return (columnRubble.mat ||= new T.MeshStandardMaterial({ map: mapFile("block-color.jpg", true), normalMap: mapFile("block-normal.jpg"),
    color: 0x5c5853, roughness: 0.95, metalness: 0, transparent: true, envMapIntensity: 0.2 }));
}
// A rough lump of stone: a low-poly ball or block with its corners knocked about.
function rubbleGeometry(s) {
  const g = rand() < 0.55 ? new T.IcosahedronGeometry(s, 0) : new T.BoxGeometry(s * 1.5, s * 0.9, s * 1.1, 2, 1, 2);
  const p = g.attributes.position,
    seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = p.getX(i).toFixed(3) + p.getY(i).toFixed(3) + p.getZ(i).toFixed(3);
    if (!seen.has(key)) seen.set(key, [1 + (rand() - 0.5) * 0.5, 1 + (rand() - 0.5) * 0.5, 1 + (rand() - 0.5) * 0.5]);
    const k = seen.get(key);
    p.setXYZ(i, p.getX(i) * k[0], p.getY(i) * k[1], p.getZ(i) * k[2]);
  }
  g.computeVertexNormals();
  return g;
}
// A jagged cap over the cut stump.
function columnCap(x, z, h) {
  const g = new T.CylinderGeometry(RING.colR * 0.98, RING.colR, 0.3, 14, 1),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + (rand() - 0.5) * 0.35);
  g.computeVertexNormals();
  const m = new T.Mesh(g, columnStoneMat().clone());
  m.material.transparent = false;
  m.position.set(x, floorHeight(z) + h - 0.12, z);
  scene.add(m);
  columnRubble.caps.push(m);
}
// Break column i, struck from `from` (the clapper) moving along `dir`.
function breakColumn(i, from, dir) {
  const C = COLUMN_BREAK[i];
  if (!C || C.z < 99) return;
  const [a, b] = COLUMN_FALL.stump,
    h = a + (b - a) * rand();
  C.z = floorHeight(C.y) + h;
  columnCap(C.x, C.y, h);
  const out = vec(C.x - from.x, 0, C.y - from.z).normalize();
  for (let k = 0; k < COLUMN_FALL.chunks; k++) {
    const [s0, s1] = COLUMN_FALL.size,
      s = s0 + (s1 - s0) * rand(),
      g = rubbleGeometry(s),
      m = new T.Mesh(g, columnStoneMat().clone()),
      y = h + (COLUMN_FALL.top - h) * (k / COLUMN_FALL.chunks) * 0.85,
      ang = rand() * Math.PI * 2;
    m.position.set(C.x + Math.cos(ang) * RING.colR * 0.6, floorHeight(C.y) + y, C.y + Math.sin(ang) * RING.colR * 0.6);
    m.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    scene.add(m);
    // The struck side goes first: pushed along the swing and away from him; higher pieces fall later and further.
    const v = out.clone().multiplyScalar(1.5 + 2.5 * rand()).addScaledVector(dir, 2 + 2 * rand());
    v.y = 0.5 + rand() * 1.5;
    columnRubble.chunks.push({ m, v, spin: vec(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(8), r: s * 0.7, floor: 0, t: 0 });
  }
  breakDust(vec(C.x, floorHeight(C.y) + h + 0.5, C.y), out, 1.0, "stone");
  breakDust(vec(C.x, floorHeight(C.y) + 0.3, C.y), out, 0.8, "stone");
  sound(55, 0.5, "sawtooth", 0.22, 25);
  sound(90, 0.35, "triangle", 0.14, 40);
  event("column breaks");
}
// The clapper at `tip` (and moving along `dir`): any standing column it reaches breaks.
function clapperColumnBreaks(tip, dir) {
  for (let i = 0; i < COLUMN_BREAK.length; i++) {
    const C = COLUMN_BREAK[i];
    if (C.z < 99) continue;
    if (Math.hypot(tip.x - C.x, tip.z - C.y) < RING.colR + 0.45 && tip.y < COLUMN_FALL.top) breakColumn(i, tip, dir);
  }
}
function updateColumnBreaks(dt) {
  const R = columnRubble.chunks;
  for (let i = R.length - 1; i >= 0; i--) {
    const c = R[i],
      p = c.m.position,
      f = floorHeight(p.z) + c.r * 0.6;
    c.t += dt;
    if (c.floor > COLUMN_FALL.rest) {
      // Clearing: sink into the floor and fade.
      const u = (c.floor - COLUMN_FALL.rest) / COLUMN_FALL.clear;
      c.m.material.opacity = Math.max(0, 1 - u);
      p.y -= dt * 0.25;
      c.floor += dt;
      if (u >= 1) {
        scene.remove(c.m);
        c.m.geometry.dispose();
        c.m.material.dispose();
        R.splice(i, 1);
      }
      continue;
    }
    c.v.y -= COLUMN_FALL.gravity * dt;
    p.addScaledVector(c.v, dt);
    c.m.rotation.x += c.spin.x * dt;
    c.m.rotation.y += c.spin.y * dt;
    c.m.rotation.z += c.spin.z * dt;
    if (p.y < f) {
      p.y = f;
      if (c.v.y < -1) c.v.y = -c.v.y * COLUMN_FALL.bounce;
      else c.v.y = 0;
      const k = Math.max(0, 1 - COLUMN_FALL.friction * dt);
      c.v.x *= k;
      c.v.z *= k;
      c.spin.multiplyScalar(k);
    }
    // Counted as on the floor once it has slowed there (or after 3 s whatever it is doing).
    if ((p.y <= f + 0.01 && c.v.lengthSq() < 0.3) || c.t > 3) c.floor += dt;
  }
}
function resetColumnBreaks() {
  for (const C of COLUMN_BREAK) C.z = 99;
  for (const c of columnRubble.chunks) {
    scene.remove(c.m);
    c.m.geometry.dispose();
    c.m.material.dispose();
  }
  for (const m of columnRubble.caps) {
    scene.remove(m);
    m.geometry.dispose();
  }
  columnRubble.chunks.length = 0;
  columnRubble.caps.length = 0;
}
