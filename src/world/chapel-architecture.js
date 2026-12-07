// Body and camera follow the stair pitch. Soles still sample individual treads.
function stairPitch(z) {
  return T.MathUtils.clamp((z - 8 + 0.24) * (0.19 / 0.48), 0, 3.42);
}
function floorHeight(z) {
  return z > 8 ? Math.min(3.42, Math.floor((z - 8) / 0.48 + 1) * 0.19) : 0;
}
box(root, floorMat, 0, -0.2, 2, 13, 0.4, 25);
for (let i = 0; i < 18; i++)
  box(root, floorMat, 0, 0.095 + i * 0.19, 8.24 + i * 0.48, 11, 0.19, 0.48);
box(root, floorMat, 0, 3.25, 18, 11, 0.34, 3);
for (const s of [-1, 1]) {
  box(root, stone, s * 6.4, 4.6, 3.7, 0.85, 9.4, 32);
  box(root, trim, s * 6.02, 0.34, 1, 0.25, 0.68, 25);
  box(root, trim, s * 5.96, 4.7, 1, 0.22, 0.16, 25);
}
box(root, stone, 0, 1.42, -10.65, 13, 2.84, 0.9);
for (const s of [-1, 1]) box(root, stone, s * 4.7, 6.1, -10.65, 3.6, 7, 0.9);
box(root, stone, 0, 10, -10.65, 13, 2, 0.9);
box(root, stone, 0, 9.7, 4, 13, 0.75, 32);
function arch(z, r, base) {
  for (let i = 0; i < 22; i++) {
    let a = (i * Math.PI) / 22,
      b = ((i + 1) * Math.PI) / 22;
    let shape = new T.Shape();
    let point = (ang, rad) => [
      Math.cos(ang) * rad,
      base + Math.sin(ang) * rad * 0.86,
    ];
    shape.moveTo(...point(a, r));
    shape.lineTo(...point(b, r));
    shape.lineTo(...point(b, r + 0.37));
    shape.lineTo(...point(a, r + 0.37));
    shape.closePath();
    mesh(
      root,
      new T.ExtrudeGeometry(shape, {
        depth: 0.56,
        bevelEnabled: true,
        bevelSegments: 1,
        steps: 1,
        bevelSize: 0.018,
        bevelThickness: 0.015,
      }),
      i % 4 === 0 ? pale : trim,
      0,
      0,
      z,
    );
  }
}
for (const m of [trim, pale]) {
  m.map = floorMat.map;
  m.normalMap = floorMat.normalMap;
  m.roughnessMap = floorMat.roughnessMap;
  m.normalScale = new T.Vector2(0.46, 0.46);
  m.userData.mapping = 0.7;
  m.color.set(m === pale ? 0xc7c0ad : 0x9a9ca1);
}
const columnZ = [-8.9, -3.7, 1.5, 6.7, 12.3, 17.2],
  obstacles = [];
for (const z of columnZ) {
  let base = Math.max(0, floorHeight(z));
  arch(z, 5.55, 4.55);
  for (const s of [-1, 1]) {
    let x = s * 5.56;
    box(root, trim, x, base + 0.21, z + 0.25, 1.12, 0.42, 1.08);
    cyl(root, pale, x, base + 0.52, z + 0.25, 0.53, 0.65, 0.25, 8);
    cyl(
      root,
      trim,
      x,
      (4.55 + base + 0.61) / 2,
      z + 0.25,
      0.43,
      0.5,
      Math.max(0.3, 4.55 - base - 0.61),
      12,
    );
    for (let i = 0; i < 6; i++) {
      let a = (i * Math.PI) / 3;
      cyl(
        root,
        pale,
        x + 0.39 * Math.cos(a),
        (4.65 + base + 0.62) / 2,
        z + 0.25 + 0.39 * Math.sin(a),
        0.09,
        0.11,
        Math.max(0.2, 4.6 - base - 0.62),
        8,
      );
    }
    box(root, pale, x, 4.45, z + 0.25, 1.15, 0.2, 0.98);
    obstacles.push([x, z + 0.25, 0.61]);
  }
}
const glass = canvasMap(512, 512, (c, w, h) => {
  let g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#445b66");
  g.addColorStop(0.45, "#c7d7d7");
  g.addColorStop(1, "#394c57");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 26000; i++) {
    let v = rand() * 200;
    c.fillStyle = "rgba(" + v + "," + v + "," + v + ",.16)";
    c.fillRect(rand() * w, rand() * h, 1 + rand() * 4, 1 + rand() * 11);
  }
  c.strokeStyle = "#56656a";
  c.lineWidth = 2;
  for (let i = -600; i < 1024; i += 50) {
    c.beginPath();
    c.moveTo(i, 0);
    c.lineTo(i + 320, 512);
    c.stroke();
    c.beginPath();
    c.moveTo(i, 0);
    c.lineTo(i - 320, 512);
    c.stroke();
  }
});
glass.colorSpace = T.SRGBColorSpace;
const windowMat = new T.MeshBasicMaterial({ map: glass, color: 0xd7e0e6 });
box(root, windowMat, 0, 5.8, -10.72, 6, 6, 0.09);
for (let i = -3; i <= 3; i++) {
  box(root, trim, i * 0.89, 5.9, -10.11, 0.17, 6, 0.3);
  for (const s of [-1, 1])
    rod(
      root,
      dark,
      [i * 0.89, 5, -10.02],
      [i * 0.89 + s * 0.43, 6.4, -10.02],
      0.035,
    );
}
for (let j = 0; j < 4; j++)
  box(root, dark, 0, 3.6 + j * 1.3, -10.05, 5.9, 0.08, 0.2);
tor(root, trim, 0, 7.75, -9.99, 1.17, 0.13);
for (let i = 0; i < 8; i++) {
  let a = (i * Math.PI) / 4;
  rod(
    root,
    trim,
    [0, 7.75, -9.97],
    [Math.cos(a) * 1.1, 7.75 + Math.sin(a) * 1.1, -9.97],
    0.055,
  );
}
function bell(p, x, y, z, r, m) {
  profile(
    p,
    m,
    x,
    y,
    z,
    [
      [0.03 * r, 0],
      [r, 0],
      [r, 0.09 * r],
      [0.86 * r, 0.24 * r],
      [0.72 * r, 0.72 * r],
      [0.64 * r, 1.22 * r],
      [0.45 * r, 1.5 * r],
      [0.1 * r, 1.55 * r],
    ],
    40,
  );
  for (let h of [0.09, 0.27, 1.19])
    band(
      p,
      gold,
      x,
      y + h * r,
      z,
      (h > 1 ? 0.66 : h > 0.1 ? 0.86 : 1) * r,
      0.027 * r,
    );
  orb(p, iron, x, y - 0.04 * r, z, 0.12 * r, 0.15 * r, 0.12 * r);
}
bell(root, 0, 5.85, -6.9, 1.03, brass);
box(root, wood, 0, 7.75, -6.9, 7, 0.34, 0.38);
rod(root, iron, [0, 7.32, -6.9], [0, 7.74, -6.9], 0.055);
const ropeX = 1.25,
  ropeZ = -4.7;
// The rope hangs from a pivot at the wheel so the atmosphere layer can let it sway.
const ropeGroup = group(root, 0.52, 7.7, -6.9),
  ropeInner = group(ropeGroup, -0.52, -7.7, 6.9);
curveRod(
  ropeInner,
  leather,
  [
    [0.52, 7.7, -6.9],
    [1.15, 7.2, -5.4],
    [ropeX, 5, ropeZ],
    [ropeX, 1, ropeZ],
  ],
  0.045,
);
tor(ropeInner, brass, ropeX, 0.99, ropeZ, 0.13, 0.036);
// Kept in their own group (not merged by bake) so the modelled pews can replace them.
const benchGroup = group(root);
function bench(x, z) {
  box(benchGroup, wood, x, 0.51, z, 2.3, 0.14, 0.61);
  box(benchGroup, wood, x, 0.97, z - 0.26, 2.25, 0.34, 0.11);
  for (const s of [-1, 1]) {
    box(benchGroup, iron, x + s * 0.85, 0.25, z, 0.12, 0.5, 0.43);
    rod(
      benchGroup,
      iron,
      [x + s * 0.85, 0.4, z - 0.24],
      [x + s * 0.85, 1.14, z - 0.24],
      0.045,
    );
  }
}
bench(-1.75, -6.25);
for (let s of [-1, 1])
  for (let z of [2, 5]) {
    bench(s * 3.9, z);
    obstacles.push([s * 3.9, z, 0.87]);
  }
for (let h of [0.62, 1.07]) {
  rod(root, brass, [-5.82, h, -9.9], [-5.82, h, 8], 0.11);
  for (let z = -9; z < 7; z += 2)
    rod(root, iron, [-5.82, h, z], [-5.82, h, z + 0.12], 0.15);
}
curveRod(
  root,
  brass,
  [
    [-5.8, 1, -6.7],
    [-4.1, 1, -6.7],
    [-4.05, 1.0, -6],
    [-3.9, 1.3, -6],
  ],
  0.11,
);
const grate = { x: 0, z: -1.6, r: 1.42 };
box(root, dark, 0, 0.009, grate.z, 2.6, 0.018, 2.3);
const grateBars = [];
for (let i = -6; i <= 6; i++)
  grateBars.push(
    box(scene, iron, i * 0.19, 0.032, grate.z, 0.058, 0.045, 2.25),
  );
for (let i of [-1, 1])
  box(root, brass, 0, 0.043, grate.z + i * 1.1, 2.7, 0.065, 0.07);
for (let i = 0; i < 3; i++)
  curveRod(
    root,
    dark,
    [
      [0.4, 0.045, -0.45],
      [0.5 + i * 0.13, 0.048, -0.1],
      [0.67 + i * 0.23, 0.045, 0.18 + i * 0.24],
    ],
    0.014,
  );
const fireSprite = canvasMap(128, 256, (c, w, h) => {
  let glow = c.createRadialGradient(64, 166, 1, 64, 154, 75);
  glow.addColorStop(0, "rgba(255,185,72,.86)");
  glow.addColorStop(0.48, "rgba(255,115,24,.35)");
  glow.addColorStop(1, "rgba(255,80,5,0)");
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    let x = 61 + rand() * 12,
      y = 26 + rand() * 77;
    c.fillStyle = i < 4 ? "rgba(255,141,28,.82)" : "rgba(255,235,158,.9)";
    c.beginPath();
    c.moveTo(63, 222);
    c.bezierCurveTo(18 + i * 4, 196, 85, 133, x, y + i * 7);
    c.bezierCurveTo(x + 5, 120, 112 - i * 4, 177, 63, 222);
    c.fill();
  }
});
fireSprite.colorSpace = T.SRGBColorSpace;
