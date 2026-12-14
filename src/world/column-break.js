/* Ring columns that break (0.44.2, Reid: "during the two spins, if the weapon collides with a pillar, I want them
   to break and crumble, having the rubble visible on the floor for a second or two before clearing").
   The columns are baked into chapel.glb's merged meshes, so a broken one is cut away in the chapel shader above
   its stump (COLUMN_BREAK, chapel-model.js), a jagged cap closes the stump, and the shaft falls as rubble chunks
   with a cheap physics step (gravity, floor bounce, friction). The chunks lie on the floor COLUMN_FALL.rest s,
   then sink and fade. The stump keeps the column's collision circle. reset() (checkpoint.js, via
   resetBreakables) stands every column up again. Iven's Tolling chain breaks them (bellkeeper.js).
   0.44.3 (Reid: "the break caused a lag spike... that cannot happen"): nothing is created at the break any more.
   A pool of rubble meshes (one shared material, geometries made up front) and the stump caps are built while the
   game loads, their shader program, geometry buffers and textures are pushed to the GPU then (columnPrewarm), and
   a break only moves pooled meshes into place. Clearing shrinks and sinks them (no per-piece material to fade). */
const COLUMN_FALL = {
  stump: [0.7, 1.4], // m: the stump left standing (random in this range)
  top: 8.6, // the column's top (the shader cuts up to here)
  cut: 1.05, // m: the cut's radius around the column's axis (shaft + capital)
  chunks: 11, // 0.44.4 (Reid: "bigger, heavier pieces... not sent as far"; was 18)
  size: [0.35, 0.75], // was 0.2-0.5
  gravity: 9.8,
  bounce: 0.1, // was 0.25
  friction: 10, // was 5
  rest: 1.6, // s on the floor before clearing (Reid: a second or two)
  clear: 0.7, // s to sink and fade
};
// x, z, stump height (99 = standing), one per ring column; read by the chapel shader.
// x, z, stump height (99 = standing), one per ring column; read by the chapel shader.
const COLUMN_BREAK = RING_COLUMNS.map(([x, z]) => new T.Vector3(x, z, 99));
const COLUMN_POOL = 30; // two columns' worth of rubble at once, plus spare
const columnRubble = { chunks: [], pool: [], caps: [], mat: null, warm: 0 };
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
// Built once at load: the shared stone (the kit's block texture, darkened to sit with the lightmapped shell), the
// pooled lumps and a jagged cap per column, all hidden.
(() => {
  const mat = (columnRubble.mat = new T.MeshStandardMaterial({ map: mapFile("block-color.jpg", true), normalMap: mapFile("block-normal.jpg"),
    color: 0x5c5853, roughness: 0.95, metalness: 0, envMapIntensity: 0.2 }));
  for (let k = 0; k < COLUMN_POOL; k++) {
    const [s0, s1] = COLUMN_FALL.size,
      s = s0 + (s1 - s0) * rand(),
      m = new T.Mesh(rubbleGeometry(s), mat);
    m.visible = false;
    m.matrixAutoUpdate = true;
    scene.add(m);
    columnRubble.pool.push({ m, r: s * 0.7, v: new T.Vector3(), spin: new T.Vector3(), floor: 0, t: 0 });
  }
  for (const [x, z] of RING_COLUMNS) {
    const g = new T.CylinderGeometry(RING.colR * 0.98, RING.colR, 0.3, 14, 1),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + (rand() - 0.5) * 0.35);
    g.computeVertexNormals();
    const m = new T.Mesh(g, mat);
    m.position.set(x, -50, z);
    m.visible = false;
    scene.add(m);
    columnRubble.caps.push(m);
  }
})();
// Once, while loading (first frame with a renderer): compile the stone's program and upload the lumps, the caps
// and the textures, so the first break costs nothing. The pieces are shown for that one compile, far under the floor.
function columnPrewarm() {
  if (columnRubble.warm === 2 || typeof renderer === "undefined" || typeof camera === "undefined") return;
  const M = columnRubble.mat;
  if (columnRubble.warm === 0) {
    breakFxInit();
    // The dust, splinter and spark bursts are hidden until fired: show them for the compile too.
    const bursts = [...breakFx.dust, ...breakFx.splinters, ...(typeof SPIN_SPARKS !== "undefined" ? SPIN_SPARKS : [])].map((B) => B.points);
    const all = columnRubble.pool.map((c) => c.m).concat(columnRubble.caps),
      was = bursts.map((b) => b.visible);
    for (const m of all) (m.visible = true), m.position.setY(-50);
    for (const b of bursts) b.visible = true;
    renderer.compile(scene, camera);
    for (const m of all) m.visible = false;
    bursts.forEach((b, i) => (b.visible = was[i]));
    columnRubble.warm = 1;
  }
  // The textures upload once their images are in.
  if (M.map.image && M.normalMap.image) {
    renderer.initTexture(M.map);
    renderer.initTexture(M.normalMap);
    columnRubble.warm = 2;
  }
}
// Break column i, struck from `from` (the clapper) moving along `dir`.
function breakColumn(i, from, dir) {
  const C = COLUMN_BREAK[i];
  if (!C || C.z < 99) return;
  const [a, b] = COLUMN_FALL.stump,
    h = a + (b - a) * rand();
  C.z = floorHeight(C.y) + h;
  const cap = columnRubble.caps[i];
  cap.position.set(C.x, floorHeight(C.y) + h - 0.12, C.y);
  cap.visible = true;
  const out = vec(C.x - from.x, 0, C.y - from.z).normalize();
  for (let k = 0; k < COLUMN_FALL.chunks; k++) {
    // From the pool; if it's empty, the oldest piece still lying about is taken.
    const c = columnRubble.pool.pop() || columnRubble.chunks.shift();
    if (!c) break;
    const y = h + (COLUMN_FALL.top - h) * (k / COLUMN_FALL.chunks) * 0.85,
      ang = rand() * Math.PI * 2;
    c.m.position.set(C.x + Math.cos(ang) * RING.colR * 0.6, floorHeight(C.y) + y, C.y + Math.sin(ang) * RING.colR * 0.6);
    c.m.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    c.m.scale.setScalar(1);
    c.m.visible = true;
    // The struck side goes first: pushed along the swing and away from him; higher pieces fall later and further.
    // 0.44.4: heavy, so they mostly drop where they were: a short shove (was 1.5-4 + 2-4 m/s), little lift and spin.
    c.v.copy(out).multiplyScalar(0.5 + 0.9 * rand()).addScaledVector(dir, 0.7 + 0.8 * rand());
    c.v.y = 0.1 + rand() * 0.5;
    c.spin.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(3.5);
    c.floor = 0;
    c.t = 0;
    columnRubble.chunks.push(c);
  }
  breakDust(vec(C.x, floorHeight(C.y) + h + 0.5, C.y), out, 1.0, "stone");
  breakDust(vec(C.x, floorHeight(C.y) + 0.3, C.y), out, 0.8, "stone");
  // A heavy stone thud, not a ring (0.44.5, Reid: "still sounds like a cowbell"): a dropping sub thump, a low
  // noise body, then the gravel of the rubble settling.
  sfxTone({ f0: 62, f1: 30, dur: 0.55, gain: 0.7, attack: 0.004 });
  sfxNoise({ type: "lowpass", f0: 520, f1: 70, q: 0.8, dur: 0.7, gain: 0.6, attack: 0.003 });
  sfxNoise({ type: "bandpass", f0: 900, f1: 380, q: 0.9, dur: 0.9, gain: 0.12, delay: 0.12, attack: 0.05 });
  sfxTone({ f0: 44, f1: 28, dur: 0.4, gain: 0.45, delay: 0.55, attack: 0.004 }); // the shaft lands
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
  columnPrewarm();
  const R = columnRubble.chunks;
  for (let i = R.length - 1; i >= 0; i--) {
    const c = R[i],
      p = c.m.position,
      f = floorHeight(p.z, p.x) + c.r * 0.6;
    c.t += dt;
    if (c.floor > COLUMN_FALL.rest) {
      // Clearing: shrink and sink into the floor.
      const u = (c.floor - COLUMN_FALL.rest) / COLUMN_FALL.clear;
      c.m.scale.setScalar(Math.max(0.01, 1 - u * u));
      p.y -= dt * 0.25;
      c.floor += dt;
      if (u >= 1) {
        c.m.visible = false;
        R.splice(i, 1);
        columnRubble.pool.push(c);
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
  for (const c of columnRubble.chunks) (c.m.visible = false), columnRubble.pool.push(c);
  columnRubble.chunks.length = 0;
  for (const m of columnRubble.caps) m.visible = false;
}
