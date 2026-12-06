const root = new T.Group();
scene.add(root);
function group(parent, x = 0, y = 0, z = 0) {
  const o = new T.Group();
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
function mesh(parent, geo, m, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
  return o;
}
function box(p, m, x, y, z, w, h, d) {
  return mesh(p, new T.BoxGeometry(w, h, d), m, x, y, z);
}
function orb(p, m, x, y, z, a, b, c) {
  const o = mesh(p, new T.SphereGeometry(1, 18, 14), m, x, y, z);
  o.scale.set(a, b, c);
  return o;
}
function cyl(p, m, x, y, z, a, b, h, n = 24) {
  return mesh(p, new T.CylinderGeometry(a, b, h, n), m, x, y, z);
}
function rod(p, m, a, b, r, rb = r) {
  const v = new T.Vector3(...a),
    q = new T.Vector3(...b),
    d = q.clone().sub(v);
  const o = cyl(p, m, 0, 0, 0, rb, r, d.length(), 12);
  o.position.copy(v).lerp(q, 0.5);
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  return o;
}
function tor(p, m, x, y, z, r, t) {
  return mesh(p, new T.TorusGeometry(r, t, 8, 32), m, x, y, z);
}
function profile(p, m, x, y, z, points, n = 36) {
  return mesh(
    p,
    new T.LatheGeometry(
      points.map((a) => new T.Vector2(...a)),
      n,
    ),
    m,
    x,
    y,
    z,
  );
}
function band(p, m, x, y, z, r, t) {
  let o = tor(p, m, x, y, z, r, t);
  o.rotation.x = Math.PI / 2;
  return o;
}
/* Bake stationary pieces by material, retaining independently animated joints. */
function bake(p) {
  p.updateWorldMatrix(true, true);
  const inv = p.matrixWorld.clone().invert(),
    sets = new Map();
  for (const o of [...p.children]) {
    if (!o.isMesh) continue;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    let a = sets.get(o.material);
    if (!a) {
      a = { pos: [], norm: [], uv: [] };
      sets.set(o.material, a);
    }
    const pos = g.attributes.position,
      n = g.attributes.normal,
      u = g.attributes.uv,
      k = o.material.userData.mapping;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i),
        nx = n.getX(i),
        ny = n.getY(i),
        nz = n.getZ(i);
      a.pos.push(x, y, z);
      a.norm.push(nx, ny, nz);
      if (k) {
        a.uv.push(
          (Math.abs(nx) > 0.65 ? z : x) * k,
          (Math.abs(ny) > 0.65 ? z : y) * k,
        );
      } else a.uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
    }
    p.remove(o);
    o.geometry.dispose();
    g.dispose();
  }
  for (const [m, a] of sets) {
    const g = new T.BufferGeometry();
    for (const [key, arr, size] of [
      ["position", a.pos, 3],
      ["normal", a.norm, 3],
      ["uv", a.uv, 2],
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(arr, size));
    mesh(p, g, m);
  }
}
function curveRod(p, m, points, r) {
  return mesh(
    p,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points.map((a) => new T.Vector3(...a))),
      22,
      r,
      7,
      false,
    ),
    m,
  );
}
