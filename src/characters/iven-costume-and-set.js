/* Silhouette first: the officer's preserved head, mantle and mended watch coat. */
const keeperFace = iven.head.children.find((o) => o.isMesh && o.visible);
keeperFace.material.map = gltfMap("keeper-aged.jpg", true);
const faceMesh = keeperFace.geometry,
  coords = faceMesh.attributes.position;
for (let i = 0; i < coords.count; i++) {
  const x = coords.getX(i),
    y = coords.getY(i),
    z = coords.getZ(i);
  const cheek = Math.exp(
    -Math.pow((y - 0.155) / 0.066, 2) -
      Math.pow((Math.abs(x) - 0.085) / 0.044, 2),
  );
  coords.setXYZ(
    i,
    x * (1 - 0.1 * cheek),
    y,
    z - 0.018 * cheek * Math.max(0, z / 0.14),
  );
}
faceMesh.computeVertexNormals();
const coatTex = mapFile("keeper-cloth.jpg", true),
  coatRough = mapFile("keeper-rough.jpg");
const burialCloth = mat(0xc7c0a3, 0, 1, {
  map: coatTex,
  roughnessMap: coatRough,
  side: T.DoubleSide,
});
const crust = mat(0xaaa58b, 0.04, 0.93),
  thread = mat(0x7d7553, 0.1, 0.89),
  oxide = mat(0x534733, 0.39, 0.78, { roughnessMap: coatRough });
const oldMetal = new Map();
iven.rig.traverse((o) => {
  if (!o.isMesh || !o.material || o.parent === iven.head) return;
  if ([silver, steel, iron, gold, brass].includes(o.material)) {
    if (!oldMetal.has(o.material)) {
      let m = o.material.clone();
      m.color.lerp(new T.Color(0x564a36), 0.57);
      m.roughness = 0.81;
      m.metalness = 0.39;
      m.roughnessMap = coatRough;
      oldMetal.set(o.material, m);
    }
    o.material = oldMetal.get(o.material);
  }
});
function cutCloth(parent, levels, angleA, angleB, torn) {
  const g = new T.PlaneGeometry(1, 1, 48, levels.length - 1),
    a = g.attributes.position;
  for (let j = 0; j < levels.length; j++)
    for (let i = 0; i <= 48; i++) {
      const u = i / 48,
        theta = angleA + (angleB - angleA) * u,
        lv = levels[j],
        f = j / (levels.length - 1);
      const pleat =
        (0.017 * Math.cos(theta * 13 + 0.4 * f) +
          0.011 * Math.sin(theta * 22 - 1.7 * f)) *
        (0.35 + f);
      let h = lv[0] - 0.025 * Math.cos(theta + 0.6);
      if (torn && j === levels.length - 1)
        h +=
          0.058 * Math.sin(theta * 9) +
          0.025 * Math.sin(theta * 31) +
          0.03 * Math.cos(theta);
      a.setXYZ(
        j * 49 + i,
        Math.sin(theta) * (lv[1] + pleat),
        h,
        Math.cos(theta) * (lv[2] + pleat) - 0.018,
      );
    }
  g.computeVertexNormals();
  return mesh(parent, g, burialCloth);
}
// A watch officer wore waxed canvas over his uniform. Replace the ceremonial plates
// with a fitted undercoat, separate sleeves and a hood worn through at the brow.
function hideDirectMeshes(node) {
  for (const child of node.children) if (child.isMesh) child.visible = false;
}
hideDirectMeshes(iven.body);
const faded = mat(0xa5a598, 0.03, 0.97, {
  map: coatTex,
  roughnessMap: coatRough,
  side: T.DoubleSide,
});
function sleeve(node, levels, material) {
  const g = new T.PlaneGeometry(1, 1, 28, levels.length - 1),
    p = g.attributes.position;
  for (let j = 0; j < levels.length; j++)
    for (let i = 0; i <= 28; i++) {
      let [y, r, d] = levels[j],
        a = (TAU_LOCAL * i) / 28,
        fold = 1 + 0.067 * Math.cos(a * 7 + j * 0.62);
      p.setXYZ(j * 29 + i, Math.sin(a) * r * fold, y, Math.cos(a) * d * fold);
    }
  g.computeVertexNormals();
  return mesh(node, g, material);
}
const TAU_LOCAL = Math.PI * 2;
sleeve(
  iven.body,
  [
    [1.65, 0.14, 0.14],
    [1.55, 0.31, 0.21],
    [1.42, 0.34, 0.218],
    [1.18, 0.27, 0.202],
    [1.03, 0.27, 0.202],
    [0.89, 0.31, 0.213],
    [0.65, 0.31, 0.23],
  ],
  faded,
);
for (const a of iven.arms) {
  hideDirectMeshes(a.upper);
  hideDirectMeshes(a.lower);
  sleeve(
    a.upper,
    [
      [0.085, 0.068, 0.063],
      [0.044, 0.119, 0.128],
      [-0.042, 0.134, 0.126],
      [-0.146, 0.119, 0.12],
      [-0.167, 0.107, 0.107],
      [-0.188, 0.114, 0.11],
      [-0.293, 0.093, 0.099],
      [-0.34, 0.086, 0.091],
    ],
    burialCloth,
  );
  sleeve(
    a.lower,
    [
      [0.026, 0.083, 0.092],
      [-0.034, 0.095, 0.106],
      [-0.116, 0.089, 0.09],
      [-0.204, 0.067, 0.079],
      [-0.246, 0.075, 0.083],
      [-0.272, 0.069, 0.077],
    ],
    faded,
  );
  for (const h of [-0.12, -0.17, -0.223]) {
    let b = band(a.lower, leather, 0, h, 0, 0.078 + (h + 0.2) * 0.12, 0.009);
    b.rotation.z = 0.09;
  }
  for (const m of a.hand.children)
    if (m.isMesh)
      m.material = mat(0x766c55, 0, 0.87, { roughnessMap: coatRough });
}
for (const l of iven.legs) {
  hideDirectMeshes(l.thigh);
  hideDirectMeshes(l.shin);
  sleeve(
    l.thigh,
    [
      [0.01, 0.08, 0.1],
      [-0.06, 0.139, 0.151],
      [-0.24, 0.123, 0.13],
      [-0.37, 0.1, 0.093],
      [-0.413, 0.087, 0.087],
    ],
    faded,
  );
  sleeve(
    l.shin,
    [
      [0.035, 0.105, 0.11],
      [-0.048, 0.106, 0.11],
      [-0.11, 0.106, 0.113],
      [-0.214, 0.082, 0.089],
      [-0.341, 0.072, 0.082],
    ],
    leather,
  );
  orb(l.shin, leather, 0, -0.354, 0.064, 0.098, 0.068, 0.18);
  orb(l.shin, oxide, 0, -0.399, 0.058, 0.103, 0.016, 0.18);
}
const hoodLevels = [
  [0.46, 0.026, 0.025, 0.14],
  [0.441, 0.106, 0.094, 0.19],
  [0.396, 0.153, 0.138, 0.34],
  [0.342, 0.171, 0.167, 0.48],
  [0.264, 0.183, 0.189, 0.69],
  [0.172, 0.177, 0.192, 0.88],
  [0.08, 0.167, 0.187, 0.68],
  [0.012, 0.159, 0.175, 0.61],
  [-0.038, 0.194, 0.185, 0.47],
  [-0.078, 0.221, 0.194, 0.29],
];
const hoodGeo = new T.PlaneGeometry(1, 1, 42, hoodLevels.length - 1),
  hpv = hoodGeo.attributes.position;
for (let j = 0; j < hoodLevels.length; j++)
  for (let i = 0; i <= 42; i++) {
    const [y, r, d, opening] = hoodLevels[j],
      a = opening + ((TAU_LOCAL - 2 * opening) * i) / 42,
      fold = 0.008 * Math.cos(12 * a + 0.48 * j);
    hpv.setXYZ(
      j * 43 + i,
      (r + fold) * Math.sin(a),
      y + 0.006 * Math.cos(a * 6),
      -0.018 + (d + fold) * Math.cos(a),
    );
  }
hoodGeo.computeVertexNormals();
mesh(iven.head, hoodGeo, burialCloth);
for (const side of [-1, 1]) {
  const points = hoodLevels.map(([y, r, d, a]) => [
    side * r * Math.sin(a),
    y,
    -0.016 + d * Math.cos(a),
  ]);
  curveRod(iven.head, thread, points, 0.006);
}
cutCloth(
  iven.body,
  [
    [1.68, 0.155, 0.15],
    [1.6, 0.33, 0.27],
    [1.48, 0.47, 0.3],
    [1.34, 0.43, 0.275],
    [1.22, 0.365, 0.26],
  ],
  0.28,
  Math.PI * 2 - 0.22,
  true,
);
cutCloth(
  iven.body,
  [
    [1.06, 0.29, 0.225],
    [0.93, 0.34, 0.25],
    [0.76, 0.36, 0.265],
    [0.55, 0.38, 0.285],
    [0.37, 0.42, 0.29],
  ],
  0.38,
  Math.PI * 2 - 0.3,
  true,
);
for (let j = 0; j < 5; j++) {
  let a = 0.39 + j * 0.34;
  curveRod(
    iven.body,
    thread,
    [
      [Math.sin(a) * 0.36, 0.79, 0.257 * Math.cos(a)],
      [Math.sin(a + 0.07) * 0.38, 0.66, 0.27 * Math.cos(a + 0.07)],
      [Math.sin(a + 0.03) * 0.4, 0.48, 0.286 * Math.cos(a + 0.03)],
    ],
    0.0035,
  );
}
for (let i = 0; i < 30; i++) {
  let a = rand() * 6.28,
    y = 0.4 + rand() * 0.38;
  orb(
    iven.body,
    crust,
    Math.sin(a) * (0.41 - (y - 0.4) * 0.12),
    y,
    Math.cos(a) * 0.285 - 0.018,
    0.006 + rand() * 0.011,
    0.003 + rand() * 0.004,
    0.007,
  );
}
const buckle = tor(iven.body, oxide, 0.12, 1.54, 0.242, 0.064, 0.012);
for (let j = 0; j < 3; j++)
  rod(
    iven.body,
    thread,
    [0.085, 1.53 + j * 0.014, 0.248],
    [0.15, 1.53 + j * 0.014, 0.248],
    0.0035,
  );
