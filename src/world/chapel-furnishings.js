function standard(x, z, turn = 0) {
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
  const g = group(root, x, 0, z);
  g.rotation.y = turn;
  mesh(g, geo, mat(0xd3c4ad, 0, 0.98, { map: col, side: T.DoubleSide }), 0, 4.24, 0);
  rod(g, brass, [-0.73, 5.74, 0], [0.73, 5.74, 0], 0.033);
}
// The gate office's standards hang either side of the apse, on the ring wall, facing the ring.
for (const s of [-1, 1]) {
  const a = ((90 + s * 22) * Math.PI) / 180,
    x = RING.x + Math.cos(a) * (RING.wall - 0.12),
    z = RING.z - Math.sin(a) * (RING.wall - 0.12);
  standard(x, z, Math.atan2(RING.x - x, RING.z - z));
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
// The flood notice stands in the ambulatory just west of the arch, facing the ring.
{
  const [x, z] = ringAt(-4.31, -11.84),
    g = group(root, x, 0, z);
  g.rotation.y = Math.atan2(RING.x - x, RING.z - z);
  for (const dx of [-1, 1]) box(g, wood, dx, 0.99, 0, 0.12, 2.05, 0.13);
  box(g, iron, 0, 2.18, 0, 2.47, 1.29, 0.12);
  mesh(g, new T.PlaneGeometry(2.4, 1.2), mat(0xdfd5bf, 0.32, 0.65, { map: notice }), 0, 2.18, 0.072);
}

bake(root);
