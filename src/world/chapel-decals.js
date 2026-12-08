/* Decals (0.20.0): cracks in the side walls, damp and old blood stains on the floor, soot banks along the
   wall foot. One atlas (assets/chapel/decals.png, made by production/environments/chapel/chapel_decals.py),
   2x2 cells: 0 crack, 1 damp, 2 old blood/rust, 3 soot. Lit like the stone (they only darken it), drawn on
   top with a polygon offset, no depth write. About 30 quads merged into one mesh. */
const DECALS = { group: new T.Group(), mat: null };
(() => {
  const atlas = mapFile("decals.png", true);
  atlas.wrapS = atlas.wrapT = T.ClampToEdgeWrapping;
  DECALS.mat = new T.MeshStandardMaterial({
    map: atlas,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    roughness: 0.85,
    envMapIntensity: 0.2,
  });
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // cell, width, height, then the placement
  function quad(cell, w, h, place) {
    const g = new T.PlaneGeometry(w, h),
      uv = g.attributes.uv,
      u0 = (cell % 2) * 0.5,
      v0 = cell < 2 ? 0.5 : 0; // atlas row 0 is the top (flipY)
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * 0.5, v0 + uv.getY(i) * 0.5);
    const m = new T.Object3D();
    place(m);
    m.updateMatrix();
    g.applyMatrix4(m.matrix);
    parts.push(g);
  }
  const parts = [];
  const floor = (cell, x, z, s) =>
    quad(cell, s, s * (0.75 + 0.5 * rnd()), (m) => {
      m.rotation.set(-Math.PI / 2, 0, rnd() * Math.PI * 2);
      m.position.set(x, floorHeight(z) + 0.004, z);
    });
  // On the ring wall at an angle in degrees (from east, counter-clockwise as on Astra's plan), facing in.
  const wall = (cell, deg, y, w, h) =>
    quad(cell, w, h, (m) => {
      const a = (deg * Math.PI) / 180, r = RING.wall - 0.012;
      m.rotation.set(0, Math.atan2(-Math.cos(a), Math.sin(a)), (rnd() - 0.5) * 0.25);
      m.position.set(RING.x + Math.cos(a) * r, y, RING.z - Math.sin(a) * r);
    });
  const at = (X, Y) => ringAt(X, Y);
  // floor: damp patches, old blood near the bench and the rope, soot drifts against the wall
  for (const [X, Y, s] of [[-3.5, 1.2, 2.2], [3.2, -2.5, 2.8], [0.8, 3.5, 1.6], [5.5, 5.0, 2.0], [-5.8, -4.5, 2.4], [-1.5, -5.0, 1.4], [4.0, 1.5, 1.3], [-7.5, 4.0, 2.0], [7.8, -6.0, 2.2]])
    floor(1, ...at(X, Y), s);
  for (const [X, Y, s] of [[-0.6, 2.2, 1.2], [1.9, -4.0, 0.8], [-2.2, 3.4, 0.7]]) floor(2, ...at(X, Y), s);
  for (const [deg, s] of [[20, 1.8], [75, 2.0], [140, 1.5], [200, 1.7], [235, 1.6], [305, 1.8], [340, 1.5]]) {
    const a = (deg * Math.PI) / 180;
    floor(3, ...at(Math.cos(a) * 12.6, Math.sin(a) * 12.6), s);
  }
  // walls: cracks running down from the string course, damp blooms above the plinth
  for (const [deg, y, h] of [[15, 3.0, 2.4], [52, 2.7, 1.8], [128, 3.2, 2.6], [165, 2.9, 2.2], [222, 3.4, 2.0], [318, 2.6, 1.6]])
    wall(0, deg, y, h * 0.7, h);
  for (const [deg] of [[40], [100], [170], [200], [345]]) wall(1, deg, 1.75, 1.8, 1.25);
  // One mesh, one draw call (0.21.0 perf pass).
  const merged = new T.BufferGeometry();
  for (const k of ["position", "normal", "uv"]) {
    const n = parts[0].attributes[k].itemSize,
      arr = new Float32Array(parts.reduce((a, g) => a + g.attributes[k].array.length, 0));
    let o = 0;
    for (const g of parts) (arr.set(g.attributes[k].array, o), (o += g.attributes[k].array.length));
    merged.setAttribute(k, new T.BufferAttribute(arr, n));
  }
  const idx = [];
  let base = 0;
  for (const g of parts) (g.index.array.forEach((i) => idx.push(i + base)), (base += g.attributes.position.count));
  merged.setIndex(idx);
  const mesh = new T.Mesh(merged, DECALS.mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  DECALS.group.add(mesh);
  scene.add(DECALS.group);
})();
