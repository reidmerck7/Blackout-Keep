// Worn-metal roughness for the horn and the hand bell .
const coatRough = mapFile("keeper-rough.jpg"),
  oxide = mat(0x534733, 0.39, 0.78, { roughnessMap: coatRough });
// A flared listening horn and polished lip give his fingertips a real target.
const pipeMouth = new T.Vector3(-3.5, 1.26, -8.27);
curveRod(
  scene,
  brass,
  [
    [-5.15, 1.3, -8.4],
    [-4.55, 1.19, -8.47],
    [-3.77, 1.13, -8.5],
    pipeMouth.toArray(),
  ],
  0.075,
);
const horn = profile(
  scene,
  oxide,
  pipeMouth.x,
  pipeMouth.y - 0.07,
  pipeMouth.z,
  [
    [0.062, 0],
    [0.077, 0.08],
    [0.105, 0.14],
    [0.127, 0.17],
  ],
  32,
);
band(scene, brass, pipeMouth.x, pipeMouth.y + 0.1, pipeMouth.z, 0.127, 0.011);
cyl(
  scene,
  dark,
  pipeMouth.x,
  pipeMouth.y + 0.099,
  pipeMouth.z,
  0.112,
  0.112,
  0.004,
  32,
);
const saltMap = canvasMap(768, 160, (c, w, h) => {
  for (let i = 0; i < 8500; i++) {
    const x = rand() * w,
      y =
        90 +
        10 * Math.sin(x * 0.015) +
        5 * Math.sin(x * 0.04) +
        (rand() - 0.5) * 20;
    c.fillStyle = "rgba(185,179,152," + rand() * 0.24 + ")";
    c.fillRect(x, y, rand() * 8 + 1, rand() * 2 + 1);
  }
  for (let i = 0; i < 90; i++) {
    let x = rand() * w,
      y = 12 + rand() * 42;
    c.fillStyle = "rgba(46,55,47,.08)";
    c.fillRect(x, y, 1 + rand() * 7, 95 - y + rand() * 18);
  }
});
saltMap.colorSpace = T.SRGBColorSpace;
saltMap.wrapS = T.RepeatWrapping;
saltMap.repeat.x = 20;
// The flood's salt line runs round the ring wall (open where the arch is).
{
  const gap = Math.asin((RING.portal + 0.3) / RING.wall),
    stain = mesh(
      scene,
      new T.CylinderGeometry(RING.wall - 0.025, RING.wall - 0.025, 0.94, 96, 1, true, gap, Math.PI * 2 - 2 * gap),
      new T.MeshStandardMaterial({ map: saltMap, transparent: true, depthWrite: false, roughness: 0.53, side: T.BackSide }),
      RING.x,
      1.39,
      RING.z,
    );
}

// Scale the grain to the bench boards and keep the hand-polished edges legible in close-up.
const timber = canvasMap(512, 256, (c, w, h) => {
  c.fillStyle = "#a39284";
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 1450; i++) {
    let y = rand() * h,
      x = rand() * w;
    c.strokeStyle =
      rand() > 0.52 ? "rgba(34,26,19,.18)" : "rgba(242,213,166,.13)";
    c.lineWidth = 0.4 + rand() * 1.5;
    c.beginPath();
    c.moveTo(x, y);
    c.bezierCurveTo(
      x + 18,
      y + 2,
      x + 69,
      y - 1,
      x + 20 + rand() * 200,
      y + rand() * 2,
    );
    c.stroke();
  }
});
timber.colorSpace = T.SRGBColorSpace;
wood.map = timber;
wood.color.set(0x645246);
wood.needsUpdate = true;
for (const m of handBell.children)
  if (m.isMesh) {
    const aged = m.material.clone();
    aged.color.lerp(new T.Color(0x506252), 0.52);
    aged.roughness = 0.66;
    aged.roughnessMap = coatRough;
    aged.metalness = 0.55;
    m.material = aged;
  }
// A slate sits at the end of the listening bench, inside a worn oak frame.
const slateWriting = canvasMap(640, 384, (c, w, h) => {
  c.fillStyle = "#353b39";
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 15800; i++) {
    let v = 50 + rand() * 68;
    c.fillStyle = "rgba(" + v + "," + v + "," + v + ",.19)";
    c.fillRect(rand() * w, rand() * h, rand() * 7 + 1, 1);
  }
  c.fillStyle = "#d7cec1";
  c.font = "italic 40px Georgia";
  c.fillText("Anja,", 47, 93);
  c.font = "italic 33px Georgia";
  c.fillText("You were right to bring the shirt.", 48, 170);
  c.fillStyle = "#a19e90";
});
slateWriting.colorSpace = T.SRGBColorSpace;
const slate = group(scene, -2.04, 0.604, -8.63);
slate.rotation.y = 0.19;
box(slate, wood, 0, 0, 0, 0.37, 0.025, 0.229);
const scriptFace = mesh(
  slate,
  new T.PlaneGeometry(0.344, 0.204),
  mat(0xddd9c9, 0, 0.91, { map: slateWriting }),
  0,
  0.014,
  0,
);
scriptFace.rotation.x = -Math.PI / 2;
