/* Iven as a rigged glTF model (assets/characters/iven.glb), on the same control joints as the
   officer, plus four two-bone chains in the coat skirt that swing as springs. His weapon is the
   great bell's clapper: an iron striker with an eye at the top, chained to the left hoop of his
   yoke (see iven-clapper.js for the chain). */
const IVEN_JOINTS = OFFICER_JOINTS.concat(
  ["FL", "FR", "BL", "BR"].flatMap((k) => [
    ["coat1" + k, "coat1" + k, "hips"],
    ["coat2" + k, "coat2" + k, "coat1" + k],
  ]),
);

function equipIven(f, gltf) {
  f.rig.scale.setScalar(1);
  const { skin, ctrl } = bindRiggedModel(f, gltf, IVEN_JOINTS, "iven");
  skin.material.color.setScalar(0.62);
  skin.material.metalness = 0.05;
  skin.material.roughness = 0.86;
  skin.material.envMapIntensity = 0.45;
  f.ctrl = ctrl;
  f.body = ctrl.body;
  f.head = ctrl.head;
  // As on the old figure: index 0 is his right hand (the pipe and listening hand), 1 his left.
  f.arms = [
    { upper: ctrl.upperArmR, lower: ctrl.forearmR, hand: ctrl.handR, s: -1 },
    { upper: ctrl.upperArmL, lower: ctrl.forearmL, hand: ctrl.handL, s: 1 },
  ];
  f.legs = [
    { thigh: ctrl.thighR, shin: ctrl.shinR, ankle: ctrl.footR, s: -1 },
    { thigh: ctrl.thighL, shin: ctrl.shinL, ankle: ctrl.footL, s: 1 },
  ];
  f.grips = [
    { fingers: ctrl.fingersR, thumb: ctrl.thumbR, s: -1 },
    { fingers: ctrl.fingersL, thumb: ctrl.thumbL, s: 1 },
  ];
  f.spine = { hips: ctrl.hips, spine: ctrl.spine, chest: ctrl.chest, upperChest: ctrl.upperChest, neck: ctrl.neck };
  f.clavicles = [ctrl.clavicleR, ctrl.clavicleL];
  f.coat = ["FL", "FR", "BL", "BR"].map((k) => ({
    key: k,
    bones: [ctrl["coat1" + k], ctrl["coat2" + k]],
    tips: null,
    last: null,
  }));
  // The yoke's left hoop, where the clapper chain is made fast (measured on the model).
  const uc = new T.Vector3();
  for (let o = ctrl.upperChest; o && o !== f.rig; o = o.parent) uc.add(o.position);
  f.hoop = group(ctrl.upperChest, 0.34 - uc.x, 1.68 - uc.y, 0.0 - uc.z);
  f.ivenModel = skin;
  if (typeof ivenModelReady === "function") ivenModelReady(f);
}

// Coat springs: each chain's two joints chase where the hips would carry them, pushed out of
// the way by the legs, so the skirt swings behind a stride and settles when he stops.
function ivenCoat(f, dt) {
  if (!f.coat) return;
  dt = Math.min(dt, 1 / 30);
  f.rig.updateMatrixWorld(true);
  const legs = f.legs.map((l) => [
    l.thigh.getWorldPosition(new T.Vector3()),
    l.shin.getWorldPosition(new T.Vector3()),
    l.ankle.getWorldPosition(new T.Vector3()),
  ]);
  const LEN2 = 0.33;
  for (const c of f.coat) {
    const [b1, b2] = c.bones;
    b1.quaternion.identity();
    b2.quaternion.identity();
    b1.updateMatrixWorld(true);
    const root = b1.getWorldPosition(new T.Vector3()),
      restMid = b2.getWorldPosition(new T.Vector3()),
      len1 = restMid.distanceTo(root),
      dir = restMid.clone().sub(root).normalize(),
      restTip = restMid.clone().addScaledVector(dir, LEN2),
      rest = [restMid, restTip];
    if (!c.tips) {
      c.tips = [restMid.clone(), restTip.clone()];
      c.vel = [new T.Vector3(), new T.Vector3()];
    }
    for (let i = 0; i < 2; i++) {
      const p = c.tips[i],
        v = c.vel[i];
      // A damped spring toward where the hips carry the point, with a little gravity.
      v.addScaledVector(rest[i].clone().sub(p), (i ? 70 : 110) * dt);
      v.y -= 2.0 * dt;
      v.multiplyScalar(Math.exp(-(i ? 7 : 9) * dt));
      p.addScaledVector(v, dt);
    }
    const keepLengths = () => {
      c.tips[0].sub(root).setLength(len1).add(root);
      c.tips[1].sub(c.tips[0]).setLength(LEN2).add(c.tips[0]);
    };
    keepLengths();
    // The legs push the cloth aside (capsules along thigh and shin).
    for (const [hip, knee, ankle] of legs)
      for (const p of c.tips)
        for (const [a, b] of [[hip, knee], [knee, ankle]]) {
          const ab = b.clone().sub(a),
            t = clamp(p.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1),
            near = a.clone().addScaledVector(ab, t),
            off = p.clone().sub(near),
            r = 0.15;
          if (off.length() < r) p.copy(near).addScaledVector(off.lengthSq() > 1e-8 ? off.normalize() : dir, r);
        }
    keepLengths();
    // Aim the bones at the simulated points: world = q * parent, so local = parent^-1 q parent.
    const turnBone = (bone, q) => {
      const pq = bone.parent.getWorldQuaternion(new T.Quaternion());
      bone.quaternion.copy(pq.clone().invert().multiply(q).multiply(pq));
    };
    const q1 = new T.Quaternion().setFromUnitVectors(dir, c.tips[0].clone().sub(root).normalize());
    turnBone(b1, q1);
    b1.updateMatrixWorld(true);
    const mid = b2.getWorldPosition(new T.Vector3()),
      dir2 = dir.clone().applyQuaternion(q1);
    turnBone(b2, new T.Quaternion().setFromUnitVectors(dir2, c.tips[1].clone().sub(mid).normalize()));
  }
}

for (const [name, file] of [["iven", "iven.glb"]])
  new GLTFLoader(loadManager).load(
    (window.EMBED || {})[file] || window.assetPaths[file],
    (gltf) => equipIven(iven, gltf),
    undefined,
    (e) => console.error(file + " failed to load", e),
  );
