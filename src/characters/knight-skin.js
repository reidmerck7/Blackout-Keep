function scannedGeometry(name) {
  const data = chapelModels[name],
    g = new T.BufferGeometry();
  function bytes(s) {
    return Uint8Array.from(atob(s), (v) => v.charCodeAt(0)).buffer;
  }
  for (let [key, attr, n] of [
    ["p", "position", 3],
    ["n", "normal", 3],
    ["u", "uv", 2],
  ])
    g.setAttribute(
      attr,
      new T.BufferAttribute(new Float32Array(bytes(data[key])), n),
    );
  g.setIndex(new T.BufferAttribute(new Uint16Array(bytes(data.i)), 1));
  return g;
}
function gltfMap(name, color = false) {
  const m = mapFile(name, color);
  m.flipY = false;
  return m;
}
function harnessMaterial(name) {
  const orm = gltfMap(name + "-orm.jpg");
  return mat(0xd6d2c7, 0.92, 0.86, {
    map: gltfMap(name + "-color.jpg", true),
    roughnessMap: orm,
    metalnessMap: orm,
    normalMap: gltfMap(name + "-normal.jpg"),
  });
}
function equipKnight(f) {
  f.body.traverse((o) => {
    if (o.isMesh) o.visible = false;
  });
  f.weapon.traverse((o) => (o.visible = true));
  const g = scannedGeometry("armor"),
    pos = g.attributes.position,
    bones = [f.body];
  for (const a of f.arms) bones.push(a.upper, a.lower, a.hand);
  for (const l of f.legs) bones.push(l.thigh, l.shin);
  for (const l of f.legs) {
    l.ankle = group(l.shin, 0, -0.355, 0);
    bones.push(l.ankle);
  }
  const indices = [],
    weights = [];
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i),
      y = pos.getY(i),
      side = x < 0 ? 0 : 1,
      abs = Math.abs(x);
    let first = 0,
      second = 0,
      blend = 0;
    if (y < 0.85 && abs < 0.265) {
      first = 7 + side * 2;
      second = first + 1;
      blend = T.MathUtils.smoothstep(0.52 - y, 0, 0.13);
      if (y > 0.74) {
        second = 0;
        blend = T.MathUtils.smoothstep(y, 0.74, 0.85);
      }
    } else if (abs > (y > 1.38 ? 0.212 : 0.245) && y > 0.7 && y < 1.55) {
      first = 1 + side * 3;
      second = first + 1;
      blend = T.MathUtils.smoothstep(1.26 - y, 0, 0.14);
      if (y < 0.983) {
        first++;
        second++;
        blend = T.MathUtils.smoothstep(0.983 - y, 0, 0.14);
      }
      if (y > 1.43) {
        first = 0;
        second = 1 + side * 3;
        blend = T.MathUtils.smoothstep(abs, 0.192, 0.291);
      }
    }
    if (y < 0.164) {
      first = side === 0 ? 8 : 10;
      second = 11 + side;
      blend = 1 - T.MathUtils.smoothstep(y, 0.095, 0.164);
    }
    indices.push(first, second, 0, 0);
    weights.push(1 - blend, blend, 0, 0);
  }
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
  g.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  const harness = new T.SkinnedMesh(g, harnessMaterial("armor"));
  f.rig.add(harness);
  harness.castShadow = harness.receiveShadow = true;
  harness.frustumCulled = false;
  f.rig.updateMatrixWorld(true);
  harness.bind(new T.Skeleton(bones));
  mesh(f.head, scannedGeometry("helm"), harnessMaterial("helm"));
}
equipKnight(knight);
// The relief officer wears the river office's three-wave insignia on a short mantle.
const mantleTexture = canvasMap(256, 384, (c, w, h) => {
  c.fillStyle = "#604038";
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 14500; i++) {
    c.fillStyle =
      rand() > 0.48 ? "rgba(194,139,104,.16)" : "rgba(23,20,18,.27)";
    c.fillRect(rand() * w, rand() * h, 1, 2 + rand() * 7);
  }
  c.strokeStyle = "#b39a68";
  c.lineWidth = 2;
  c.strokeRect(9, 8, w - 18, h - 22);
  c.beginPath();
  c.arc(124, 155, 39, 0, 2 * Math.PI);
  c.stroke();
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(93, 145 + i * 10);
    c.bezierCurveTo(107, 130 + i * 10, 131, 163 + i * 10, 154, 146 + i * 10);
    c.stroke();
  }
});
mantleTexture.colorSpace = T.SRGBColorSpace;
const mantleGeo = new T.PlaneGeometry(1, 1, 22, 30),
  mantlePos = mantleGeo.attributes.position;
for (let i = 0; i < mantlePos.count; i++) {
  let u = mantlePos.getX(i) + 0.5,
    v = 0.5 - mantlePos.getY(i);
  let x = (u - 0.5) * (0.45 + 0.16 * v) - 0.055;
  let y = 1.57 - v * (0.67 + 0.14 * u) + 0.013 * Math.cos(u * 25) * v;
  let z =
    -0.205 -
    0.05 * Math.sin(Math.PI * v) -
    0.11 * v -
    0.032 * Math.cos(u * 27 + v * 2) * (0.35 + 0.65 * v) +
    0.16 * (2 * u - 1) ** 2;
  mantlePos.setXYZ(i, x, y, z);
}
mantleGeo.computeVertexNormals();
mesh(
  knight.body,
  mantleGeo,
  mat(0xf2e1cd, 0, 0.96, { map: mantleTexture, side: T.DoubleSide }),
);
for (const o of iven.head.children) if (o.isMesh) o.visible = false;
mesh(
  iven.head,
  scannedGeometry("face"),
  mat(0xc4b19a, 0, 0.79, {
    map: gltfMap("iven-face.jpg", true),
    normalMap: gltfMap("iven-normal.jpg"),
  }),
);
