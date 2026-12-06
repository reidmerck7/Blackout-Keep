function armorRing(p, m, y, rx, rz, z = 0, t = 0.018) {
  let r = band(p, m, 0, y, z, rx, t);
  r.scale.y = rz / rx;
  return r;
}
function shell(p, m, levels) {
  const o = profile(
    p,
    m,
    0,
    0,
    0,
    levels.map(([y, r]) => [r, y]),
  );
  o.scale.z = 0.72;
  return o;
}
function figure(isKeeper = false) {
  const rig = group(scene),
    body = group(rig),
    coat = isKeeper ? red : cloth,
    plate = isKeeper ? iron : steel;
  shell(body, coat, [
    [0.62, 0.34],
    [0.81, 0.37],
    [1.05, 0.28],
    [1.36, 0.32],
    [1.52, 0.39],
    [1.62, 0.17],
  ]);
  shell(body, plate, [
    [1.03, 0.25],
    [1.14, 0.3],
    [1.33, 0.34],
    [1.47, 0.385],
    [1.56, 0.32],
    [1.62, 0.18],
  ]);
  for (let i = 0; i < 3; i++) {
    shell(body, plate, [
      [0.87 + i * 0.074, 0.34 - i * 0.012],
      [0.94 + i * 0.074, 0.32 - i * 0.012],
    ]);
    armorRing(
      body,
      silver,
      0.88 + i * 0.074,
      0.337 - i * 0.012,
      0.239 - i * 0.008,
    );
  }
  armorRing(body, gold, 1.52, 0.335, 0.247, 0, 0.012);
  armorRing(body, leather, 1.03, 0.3, 0.225, 0, 0.042);
  box(body, brass, 0, 1.03, 0.228, 0.1, 0.07, 0.025);
  for (const s of [-1, 1]) {
    curveRod(
      body,
      silver,
      [
        [s * 0.23, 1.49, 0.18],
        [s * 0.13, 1.33, 0.23],
        [0, 1.1, 0.22],
      ],
      0.013,
    );
    for (let j = 0; j < 4; j++)
      orb(
        body,
        gold,
        s * (0.16 + j * 0.046),
        1.47,
        0.224 - j * 0.023,
        0.012,
        0.013,
        0.009,
      );
  }
  // Pleated fabric and overlapping hip lames.
  for (let i = 0; i < 14; i++) {
    let a = (i * 2 * Math.PI) / 14;
    const o = orb(
      body,
      coat,
      Math.cos(a) * 0.28,
      0.78,
      Math.sin(a) * 0.209,
      0.104,
      0.29 + (i % 3) * 0.015,
      0.057,
    );
    o.rotation.y = -a + Math.PI / 2;
    o.rotation.z = Math.cos(a) * 0.15;
  }
  for (let s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      let o = orb(
        body,
        plate,
        s * 0.23,
        0.94 - i * 0.068,
        0.15,
        0.145,
        0.086,
        0.059,
      );
      o.rotation.z = s * 0.17;
    }
  const head = group(body, 0, 1.62, 0);
  orb(head, leather, 0, 0.012, 0, 0.132, 0.13, 0.13);
  if (!isKeeper) {
    orb(head, silver, 0, 0.185, 0, 0.193, 0.25, 0.174);
    let visor = orb(head, steel, 0, 0.18, 0.106, 0.198, 0.131, 0.111);
    visor.rotation.x = -0.09;
    for (let s of [-1, 1]) {
      let slit = box(head, dark, s * 0.087, 0.214, 0.2, 0.138, 0.018, 0.018);
      slit.rotation.z = s * 0.06;
      for (let i = 0; i < 4; i++) {
        let v = box(
          head,
          dark,
          s * (0.044 + i * 0.03),
          0.139,
          0.211 - i * 0.014,
          0.009,
          0.049,
          0.009,
        );
        v.rotation.z = s * 0.12;
      }
      orb(head, brass, s * 0.19, 0.2, 0.07, 0.025, 0.023, 0.026);
    }
    curveRod(
      head,
      silver,
      [
        [0, 0.419, -0.09],
        [0, 0.451, 0.01],
        [0, 0.375, 0.12],
        [0, 0.268, 0.19],
      ],
      0.025,
    );
  } else {
    orb(head, skin, 0, 0.186, 0.012, 0.168, 0.225, 0.155);
    orb(head, skin, 0, 0.109, 0.088, 0.134, 0.126, 0.094);
    for (let s of [-1, 1]) {
      orb(head, skin, s * 0.158, 0.172, 0.008, 0.033, 0.059, 0.032);
      orb(head, dark, s * 0.066, 0.216, 0.149, 0.043, 0.017, 0.015);
      orb(head, white, s * 0.066, 0.214, 0.161, 0.021, 0.008, 0.008);
      orb(head, dark, s * 0.067, 0.213, 0.167, 0.008, 0.009, 0.004);
      let brow = orb(head, white, s * 0.069, 0.24, 0.144, 0.055, 0.017, 0.025);
      brow.rotation.z = s * 0.21;
      orb(head, skin, s * 0.092, 0.165, 0.127, 0.054, 0.032, 0.026);
    }
    orb(head, skin, 0, 0.168, 0.171, 0.033, 0.063, 0.043);
    orb(head, leather, 0, 0.096, 0.175, 0.06, 0.008, 0.009);
    for (let i = 0; i < 42; i++) {
      let a = (i / 42) * Math.PI * 2;
      let x = Math.cos(a) * 0.115,
        z = 0.075 + Math.sin(a) * 0.087;
      orb(
        head,
        white,
        x,
        0.065 + rand() * 0.05,
        z,
        0.026,
        0.073 + rand() * 0.05,
        0.026,
      );
    }
    for (let s of [-1, 1])
      for (let i = 0; i < 11; i++)
        orb(
          head,
          white,
          s * (0.139 + rand() * 0.018),
          0.21 + rand() * 0.104,
          -0.065 + rand() * 0.072,
          0.031,
          0.066,
          0.032,
        );
  }
  const arms = [],
    legs = [];
  for (const s of [-1, 1]) {
    const upper = group(body, s * 0.345, 1.5, 0),
      lower = group(upper, 0, -0.325, 0),
      hand = group(lower, 0, -0.287, 0.015);
    orb(upper, coat, 0, -0.165, 0, 0.101, 0.205, 0.104);
    for (let i = 0; i < 3; i++) {
      let o = orb(
        upper,
        plate,
        s * 0.025,
        -0.02 - i * 0.054,
        0,
        0.185 - i * 0.016,
        0.115,
        0.164 - i * 0.014,
      );
      o.rotation.z = s * 0.18;
      let edge = armorRing(
        upper,
        i === 0 ? gold : silver,
        -0.061 - i * 0.054,
        0.164 - i * 0.016,
        0.143 - i * 0.014,
      );
      edge.position.x = s * 0.025;
    }
    orb(lower, plate, 0, 0.004, 0, 0.109, 0.104, 0.109);
    cyl(lower, plate, 0, -0.154, 0, 0.1, 0.068, 0.21, 14);
    band(lower, silver, 0, -0.24, 0, 0.072, 0.012);
    orb(hand, isKeeper ? skin : steel, 0, -0.032, 0, 0.079, 0.09, 0.07);
    for (let j = 0; j < 4; j++)
      orb(
        hand,
        isKeeper ? skin : silver,
        (j - 1.5) * 0.028,
        -0.088,
        0.029,
        0.018,
        0.049,
        0.023,
      );
    arms.push({ upper, lower, hand, s });
    const thigh = group(body, s * 0.159, 0.87, 0),
      shin = group(thigh, 0, -0.405, 0);
    orb(thigh, leather, 0, -0.17, 0, 0.122, 0.241, 0.131);
    orb(thigh, plate, 0, -0.195, 0.063, 0.118, 0.186, 0.085);
    orb(shin, silver, 0, 0, 0.07, 0.119, 0.115, 0.087);
    orb(shin, plate, 0, -0.187, 0.023, 0.099, 0.219, 0.095);
    armorRing(shin, leather, -0.112, 0.105, 0.1);
    orb(shin, leather, 0, -0.354, 0.055, 0.108, 0.084, 0.183);
    for (let j = 0; j < 3; j++)
      orb(
        shin,
        plate,
        0,
        -0.344,
        0.104 + j * 0.038,
        0.111 - j * 0.009,
        0.05,
        0.075,
      );
    legs.push({ thigh, shin, s });
    for (const k of [hand, lower, upper, shin, thigh]) bake(k);
  }
  bake(head);
  bake(body);
  const weapon = group(arms[1].hand, 0, -0.068, 0);
  if (!isKeeper) {
    cyl(weapon, leather, 0, 0, 0, 0.031, 0.032, 0.23);
    orb(weapon, brass, 0, 0.15, 0, 0.049, 0.058, 0.049);
    let guard = rod(
      weapon,
      brass,
      [-0.18, -0.13, 0.008],
      [0.18, -0.13, 0.008],
      0.024,
    );
    for (let s of [-1, 1])
      orb(weapon, gold, s * 0.18, -0.13, 0, 0.032, 0.033, 0.026);
    const blade = new T.BufferGeometry();
    let verts = [],
      indices = [];
    for (const [y, w] of [
      [-0.14, 0.063],
      [-0.32, 0.059],
      [-1.01, 0.036],
      [-1.16, 0.001],
    ])
      verts.push(-w, y, 0, 0, y, 0.016, w, y, 0, 0, y, -0.016);
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 4; i++) {
        let a = r * 4 + i,
          b = r * 4 + ((i + 1) % 4);
        indices.push(a, b, a + 4, b, b + 4, a + 4);
      }
    blade.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
    blade.setIndex(indices);
    blade.computeVertexNormals();
    const bladeMat = silver.clone();
    bladeMat.side = T.DoubleSide;
    mesh(weapon, blade, bladeMat);
    weapon.rotation.x = -0.87;
  } else {
    cyl(weapon, leather, 0, -0.05, 0, 0.043, 0.035, 0.34);
    tor(weapon, brass, 0, -0.22, 0, 0.05, 0.012);
  }
  bake(weapon);
  if (isKeeper) rig.scale.setScalar(1.14);
  return { rig, body, head, arms, legs, weapon };
}
const knight = figure(),
  iven = figure(true);
