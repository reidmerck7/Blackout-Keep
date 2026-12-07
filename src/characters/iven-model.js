/* Iven as a rigged glTF model (Rodin, 0.12.0) (assets/characters/iven.glb), on the same control joints as the
   officer, plus four two-bone chains in the coat skirt that swing as springs. His weapon is the
   great bell's clapper: an iron striker with an eye at the top, chained to the left hoop of his
   yoke (see iven-clapper.js for the chain). */
// The model is 1.90 m (2.05 m to the crown if he stood straight; his head juts forward). The game
// scales his rig so he stands 2.25 m, a head over the officer. Anything authored in his own frame
// (moves, grips, feet) scales with the rig; world-space numbers about him multiply by IVEN_SIZE.
const IVEN_SIZE = 2.25 / 1.9;
const IVEN_JOINTS = OFFICER_JOINTS.concat(
  ["FL", "FR", "BL", "BR"].flatMap((k) => [
    ["coat1" + k, "coat1" + k, "hips"],
    ["coat2" + k, "coat2" + k, "coat1" + k],
  ]),
);

function equipIven(f, gltf) {
  f.rig.scale.setScalar(IVEN_SIZE);
  const { skin, ctrl } = bindRiggedModel(f, gltf, IVEN_JOINTS, "iven");
  // Full PBR from the model (colour with baked AO, metal / roughness, normals), as on the officer.
  const m = skin.material;
  m.color.setScalar(1);
  m.metalness = 1;
  m.roughness = 1;
  m.envMapIntensity = 0.8;
  if (m.normalMap) m.normalScale.set(1, 1);
  for (const t of [m.map, m.normalMap, m.metalnessMap]) if (t) t.anisotropy = 8;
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
    len2: 0.4,
    legR: 0.16 * IVEN_SIZE,
  }));
  // The yoke's left hoop, where the clapper chain is made fast (top of the hoop, measured on the model).
  const uc = new T.Vector3();
  for (let o = ctrl.upperChest; o && o !== f.rig; o = o.parent) uc.add(o.position);
  f.hoop = group(ctrl.upperChest, 0.26 - uc.x, 1.77 - uc.y, -0.04 - uc.z);
  f.ivenModel = skin;
  if (typeof ivenModelReady === "function") ivenModelReady(f);
  modelReady("iven");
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
