/* The bell rotunda (0.23.0). Layout by Astra (project files arena/: plan, section, numbers): a round
   chapel 27.2 m across inside the wall, a 20 m fight floor clear to the column ring, a 2 m ambulatory
   behind the columns, the bell hanging in a broken dome over the centre, the stairs from the gatehouse
   entering through an 11 m arch on the south (+z), the altar in an apse on the north (-z).
   Astra's plan is in metres from the ring centre with north +Y; in game space x = X, z = RING.z - Y.
   The Blender shell (chapel.glb) replaces the rough procedural one below once it loads. */
const RING = { x: 0, z: -5.6, floor: 10.0, cols: 10.8, colR: 0.8, wall: 13.6, thick: 0.8, portal: 5.5 };
const ringAt = (X, Y) => [RING.x + X, RING.z - Y];
const RING_COLUMNS = [[9.62, 4.9], [3.34, 10.27], [-3.34, 10.27], [-9.62, 4.9], [-10.67, -1.69], [-6.35, -8.74], [6.35, -8.74], [10.67, -1.69]]
  .map(([X, Y]) => ringAt(X, Y));
// Keep a point (x, z) inside the room: the ring, or the lane of the entrance arch and the stairs.
function arenaClamp(x, z, inset, zMax) {
  const half = RING.portal - inset,
    R = RING.wall - inset,
    lane = RING.z + Math.sqrt(R * R - half * half);
  if (z > lane && Math.abs(x) <= half) return [x, Math.min(z, zMax)];
  if (z > lane) return [T.MathUtils.clamp(x, -half, half), Math.min(z, zMax)];
  const dx = x - RING.x, dz = z - RING.z, r = Math.hypot(dx, dz);
  return r > R ? [RING.x + (dx / r) * R, RING.z + (dz / r) * R] : [x, z];
}
// Body and camera follow the stair pitch. Soles still sample individual treads.
function chapelPitch(z) {
  return T.MathUtils.clamp((z - 8 + 0.24) * (0.19 / 0.48), 0, 3.42);
}
function chapelFloor(z) {
  return z > 8 ? Math.min(3.42, Math.floor((z - 8) / 0.48 + 1) * 0.19) : 0;
}
// Zone 1 (0.46.0) starts at the top landing: south of ZONE_EDGE the zone's walk surfaces answer (world/zone.js),
// with x and a reference height (default: the officer's) to pick the floor where levels stack. The chapel
// and its stair keep their exact functions, so everything in the rotunda behaves as before.
const ZONE_EDGE = 16.6;
function floorHeight(z, x, yRef) {
  if (z > ZONE_EDGE && typeof zoneFloor === "function") return zoneFloor(x ?? player.x, z, yRef ?? player.y, false);
  return chapelFloor(z);
}
function stairPitch(z, x, yRef) {
  if (z > ZONE_EDGE && typeof zoneFloor === "function") return zoneFloor(x ?? player.x, z, yRef ?? player.y, true);
  return chapelPitch(z);
}
// The rough procedural shell (hidden when chapel.glb loads): floor, stairs, ring wall, columns.
cyl(root, floorMat, RING.x, -0.2, RING.z, RING.wall + 0.4, RING.wall + 0.4, 0.4, 48);
box(root, floorMat, 0, -0.2, 7.2, 11, 0.4, 2);
for (let i = 0; i < 18; i++)
  box(root, floorMat, 0, 0.095 + i * 0.19, 8.24 + i * 0.48, 11, 0.19, 0.48);
box(root, floorMat, 0, 3.25, 18, 11, 0.34, 3);
for (const s of [-1, 1]) box(root, stone, s * 6.4, 4.6, 13.5, 0.85, 9.4, 12.5);
{
  const n = 40, chord = 2 * (RING.wall + RING.thick / 2) * Math.sin(Math.PI / n);
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2, // 0 = south (+z)
      sx = Math.sin(a), sz = Math.cos(a), r = RING.wall + RING.thick / 2;
    const w = box(root, stone, RING.x + sx * r, 4.5, RING.z + sz * r, chord + 0.05, 9, RING.thick);
    w.rotation.y = a;
    if (sz > 0 && Math.abs(sx * r) < RING.portal + 0.4) {
      w.scale.y = 0.25; // only the wall over the arch
      w.position.y = 8.9;
    }
  }
}
for (const [x, z] of RING_COLUMNS) {
  box(root, trim, x, 0.21, z, 1.9, 0.42, 1.9);
  cyl(root, pale, x, 4.5, z, RING.colR, RING.colR, 8.2, 16);
  box(root, pale, x, 8.5, z, 1.9, 0.3, 1.9);
}
const obstacles = RING_COLUMNS.map(([x, z]) => [x, z, RING.colR + 0.05]);
// Columns between the camera and the fighters fade out (0.24.1): x, z and how faded (0..1, set in follow.js,
// read by the chapel shell's shader in chapel-model.js).
const COLUMN_FADE = RING_COLUMNS.map(([x, z]) => new T.Vector3(x, z, 0));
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
// (0.24.0: the old nave's lower bell and its beam, left over at 5.85-7.75 m beside the centre, are gone:
// they stood in the falling sky's flight path, and the rotunda's bell is the one over the centre.)
// The bell hangs over the ring centre (body 9.6-12.0 m) from a timber headstock across the dome.
bell(root, RING.x, 9.6, RING.z, 1.55, brass);
box(root, wood, RING.x, 12.3, RING.z, 12.4, 0.45, 0.5);
rod(root, iron, [RING.x, 11.95, RING.z], [RING.x, 12.3, RING.z], 0.08);
// The rope drops from the clapper to a floor point 1.5 m north of centre (where Iven's bench faces).
const ropeX = 0,
  ropeZ = RING.z - 1.5;
// The rope hangs from a pivot at the clapper so the atmosphere layer can let it sway.
const ropeGroup = group(root, RING.x, 9.45, RING.z),
  ropeInner = group(ropeGroup, -RING.x, -9.45, -RING.z);
curveRod(
  ropeInner,
  leather,
  [
    [RING.x, 9.45, RING.z],
    [ropeX, 7.0, ropeZ + 0.55],
    [ropeX, 5, ropeZ],
    [ropeX, 1, ropeZ],
  ],
  0.045,
);
tor(ropeInner, brass, ropeX, 0.99, ropeZ, 0.13, 0.036);
// The listening horn's pipe comes up out of the floor beside the bench (flood-marks-and-pipe.js has the horn).
curveRod(root, brass, [[-5.4, -0.05, -8.1], [-5.4, 0.85, -8.2], [-5.25, 1.22, -8.34], [-5.15, 1.3, -8.4]], 0.11);
// The flood pipe: two runs along the east wall, behind the statue in its niche.
for (const h of [0.62, 1.07]) {
  const pts = [];
  for (let a = -0.55; a <= 0.551; a += 0.11) pts.push([RING.x + Math.cos(a) * 13.42, h, RING.z - Math.sin(a) * 13.42]);
  curveRod(root, brass, pts, 0.11);
  for (let a = -0.5; a < 0.55; a += 0.25)
    rod(root, iron, [RING.x + Math.cos(a) * 13.38, h, RING.z - Math.sin(a) * 13.38], [RING.x + Math.cos(a) * 13.6, h, RING.z - Math.sin(a) * 13.6], 0.15);
}
// The drain grate (his clapper can wedge in it), flush with the floor.
const grate = { x: -3.0, z: RING.z + 1.5, r: 1.42 };
box(root, dark, grate.x, 0.009, grate.z, 2.6, 0.018, 2.3);
const grateBars = [];
for (let i = -6; i <= 6; i++)
  grateBars.push(
    box(scene, iron, grate.x + i * 0.19, 0.032, grate.z, 0.058, 0.045, 2.25),
  );
for (let i of [-1, 1])
  box(root, brass, grate.x, 0.043, grate.z + i * 1.1, 2.7, 0.065, 0.07);
for (let i = 0; i < 3; i++)
  curveRod(
    root,
    dark,
    [
      [grate.x + 0.4, 0.045, grate.z + 1.15],
      [grate.x + 0.5 + i * 0.13, 0.048, grate.z + 1.5],
      [grate.x + 0.67 + i * 0.23, 0.045, grate.z + 1.78 + i * 0.24],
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
