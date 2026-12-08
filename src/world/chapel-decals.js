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
  const wall = (cell, side, z, y, w, h) =>
    quad(cell, w, h, (m) => {
      m.rotation.set(0, side < 0 ? Math.PI / 2 : -Math.PI / 2, (rnd() - 0.5) * 0.25);
      m.position.set(side * 5.968, y, z);
    });
  // floor: damp patches, old blood near the altar and the bench, soot drifts along the walls
  for (const [x, z, s] of [[-3, -1, 2.2], [2.5, 3, 2.8], [0.5, -4, 1.6], [4, -7, 2.0], [-4.3, 6, 2.4], [-1.5, 4.5, 1.4], [3.2, -2.2, 1.3]]) floor(1, x, z, s);
  for (const [x, z, s] of [[-0.6, -7.7, 1.2], [1.9, 0.6, 0.8], [-2.2, -5.4, 0.7]]) floor(2, x, z, s);
  for (const [x, z, s] of [[-5.2, -2, 1.8], [5.1, 4, 2.0], [-5.0, 3.2, 1.5], [5.2, -5.5, 1.7], [0, -9.0, 1.6]]) floor(3, x, z, s);
  // walls: cracks running down from the string course, damp blooms above the plinth
  for (const [s, z, y, h] of [[-1, -6, 3.0, 2.4], [-1, -1, 2.7, 1.8], [-1, 4.5, 3.2, 2.6], [1, -3.5, 2.9, 2.2], [1, 2, 3.4, 2.0], [1, 6.2, 2.6, 1.6]])
    wall(0, s, z, y, h * 0.7, h);
  for (const [s, z] of [[-1, -3], [-1, 2], [1, -7], [1, 0.5], [1, 5]]) wall(1, s, z, 1.75, 1.8, 1.25);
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
