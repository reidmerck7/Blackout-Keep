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
    len2: 0.33,
    legR: 0.15,
  }));
  // The yoke's left hoop, where the clapper chain is made fast (measured on the model).
  const uc = new T.Vector3();
  for (let o = ctrl.upperChest; o && o !== f.rig; o = o.parent) uc.add(o.position);
  f.hoop = group(ctrl.upperChest, 0.34 - uc.x, 1.68 - uc.y, 0.0 - uc.z);
  f.ivenModel = skin;
  if (typeof ivenModelReady === "function") ivenModelReady(f);
}

// Coat springs: the skirt swings behind a stride and settles when he stops (springChains, in
// officer-model.js, is shared with the officer's capelet and skirt).
function ivenCoat(f, dt) {
  if (f.coat) springChains(f, f.coat, dt);
}

for (const [name, file] of [["iven", "iven.glb"]])
  new GLTFLoader(loadManager).load(
    (window.EMBED || {})[file] || window.assetPaths[file],
    (gltf) => equipIven(iven, gltf),
    undefined,
    (e) => console.error(file + " failed to load", e),
  );
