function standard(x, z) {
  const col = canvasMap(256, 512, (c, w, h) => {
    c.fillStyle = "#4e4435";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 8500; i++) {
      c.fillStyle =
        rand() > 0.5 ? "rgba(19,16,13,.20)" : "rgba(215,189,149,.1)";
      c.fillRect(rand() * w, rand() * h, 1, 1 + rand() * 19);
    }
    c.strokeStyle = "#ae9865";
    c.lineWidth = 5;
    c.strokeRect(15, 12, w - 30, h - 29);
    c.strokeRect(23, 19, w - 46, h - 46);
    c.beginPath();
    c.arc(128, 178, 54, 0, Math.PI * 2);
    c.stroke();
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(86, 167 + i * 12);
      c.quadraticCurveTo(106, 154 + i * 12, 126, 167 + i * 12);
      c.quadraticCurveTo(149, 180 + i * 12, 171, 164 + i * 12);
      c.stroke();
    }
    c.textAlign = "center";
    c.fillStyle = "#d1bd94";
    c.font = "18px Georgia";
    c.fillText("VEY R".replace("Y ", "Y"), 128, 308);
    c.font = "11px Georgia";
    c.fillText("GATE OFFICE", 128, 331);
  });
  col.colorSpace = T.SRGBColorSpace;
  const geo = new T.PlaneGeometry(1.13, 2.97, 12, 23),
    p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let u = p.getX(i),
      v = p.getY(i);
    p.setZ(i, 0.05 * Math.sin(u * 17 + v * 0.45) + 0.012 * Math.cos(v * 13));
    if (v < -1.45) p.setY(i, v + Math.abs(u) * 0.46 + rand() * 0.095);
  }
  geo.computeVertexNormals();
  mesh(
    root,
    geo,
    mat(0xd3c4ad, 0, 0.98, { map: col, side: T.DoubleSide }),
    x,
    4.24,
    z,
  );
  rod(root, brass, [x - 0.73, 5.74, z], [x + 0.73, 5.74, z], 0.033);
}
standard(-3.92, -10.03);
standard(3.92, -10.03);
for (const bay of [-6.3, -1.1, 4.1, 9.5])
  for (let side of [-1, 1])
    for (let dir of [-1, 1]) {
      const x = 5.45 * side,
        off = 2.55 * dir;
      curveRod(
        root,
        trim,
        [
          [x, 4.68, bay + off],
          [x * 0.83, 6.53, bay + off * 0.83],
          [x * 0.49, 8.24, bay + off * 0.48],
          [0, 9.22, bay],
        ],
        0.115,
      );
    }
for (let z of [-8.8, -3.5, 1.6, 6.8, 12.2])
  for (let s of [-1, 1])
    for (let j = 0; j < 3; j++) {
      let o = box(
        root,
        pale,
        s * (5.54 - j * 0.06),
        4.72 + j * 0.18,
        z + 0.23,
        1.15 + j * 0.08,
        0.12,
        1.05 + j * 0.08,
      );
    }
for (let s of [-1, 1]) {
  rod(root, brass, [s * 5.92, 1.64, -10], [s * 5.92, 1.64, 7.8], 0.018);
  for (let i = 0; i < 6; i++)
    box(
      root,
      brass,
      s * 5.91,
      1.55 - i * 0.13,
      -3.1,
      0.035,
      0.018,
      i % 2 ? 0.13 : 0.25,
    );
}
const notice = canvasMap(768, 384, (c, w, h) => {
  c.fillStyle = "#51493c";
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 30000; i++) {
    c.fillStyle = rand() > 0.5 ? "#594f40" : "#473f34";
    c.fillRect(rand() * w, rand() * h, rand() * 4, 1);
  }
  c.strokeStyle = "#af9975";
  c.lineWidth = 4;
  c.strokeRect(16, 16, w - 32, h - 32);
  c.textAlign = "center";
  c.fillStyle = "#dbc9a4";
  c.font = "22px Georgia";
  c.fillText("IN REMEMBRANCE OF THE EASTERN FLOOD", w / 2, 85);
  c.font = "36px Georgia";
  c.fillText("All hands were withdrawn", w / 2, 176);
  c.fillText("before the lower works were sealed.", w / 2, 229);
  c.font = "21px Georgia";
  c.fillText("CITY OF VEYR", w / 2, 315);
});
notice.colorSpace = T.SRGBColorSpace;
for (const x of [-4.58, -2.58]) box(root, wood, x, 0.99, 7, 0.12, 2.05, 0.13);
box(root, iron, -3.58, 2.18, 7, 2.47, 1.29, 0.12);
mesh(
  root,
  new T.PlaneGeometry(2.4, 1.2),
  mat(0xdfd5bf, 0.32, 0.65, { map: notice }),
  -3.58,
  2.18,
  7.072,
);

bake(root);
