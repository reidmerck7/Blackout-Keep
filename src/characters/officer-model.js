/* The relief officer as a rigged glTF model (assets/characters/officer.glb).

   The game's animation code drives a simple set of joints — body, head, arms (upper, lower,
   hand) and legs (thigh, shin, ankle) — each resting with no rotation, aligned to the world,
   arms hanging down. This file builds exactly that set of "control" joints from the model's
   skeleton and hangs each skin bone from its control, so every existing pose, IK and dodge
   routine drives the new model unchanged. The extra spine joints (hips, spine, chest,
   upper chest, neck, clavicles) are exposed on the figure for poses that need them. */
const OFFICER_JOINTS = [
  // [control name, skin bone name (glTF-sanitised), parent control]
  ["body", "body", null],
  ["hips", "hips", "body"],
  ["spine", "spine", "hips"],
  ["chest", "chest", "spine"],
  ["upperChest", "upper_chest", "chest"],
  ["neck", "neck", "upperChest"],
  ["head", "head", "neck"],
  ["clavicleL", "clavicleL", "upperChest"],
  ["upperArmL", "upper_armL", "clavicleL"],
  ["forearmL", "forearmL", "upperArmL"],
  ["handL", "handL", "forearmL"],
  ["fingersL", "fingersL", "handL"],
  ["thumbL", "thumbL", "handL"],
  ["clavicleR", "clavicleR", "upperChest"],
  ["upperArmR", "upper_armR", "clavicleR"],
  ["forearmR", "forearmR", "upperArmR"],
  ["handR", "handR", "forearmR"],
  ["fingersR", "fingersR", "handR"],
  ["thumbR", "thumbR", "handR"],
  ["thighL", "thighL", "hips"],
  ["shinL", "shinL", "thighL"],
  ["footL", "footL", "shinL"],
  ["toeL", "toeL", "footL"],
  ["thighR", "thighR", "hips"],
  ["shinR", "shinR", "thighR"],
  ["footR", "footR", "shinR"],
  ["toeR", "toeR", "footR"],
];

// Build control joints for a rigged glTF character and hang its skin bones from them.
// `joints` lists [control, bone, parent control]; returns the skinned mesh and the controls.
function bindRiggedModel(f, gltf, joints, label) {
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  let skin = null;
  root.traverse((o) => {
    if (o.isSkinnedMesh) skin = o;
  });
  if (!skin) throw new Error(label + " has no skinned mesh");
  const bones = {};
  for (const b of skin.skeleton.bones) bones[b.name.replace(/\./g, "")] = b;

  // Rest transforms as bound, in model space.
  const rest = {};
  for (const [name, boneName] of joints) {
    const b = bones[boneName];
    if (!b) throw new Error(label + " is missing bone " + boneName);
    const p = new T.Vector3(),
      q = new T.Quaternion();
    b.matrixWorld.decompose(p, q, new T.Vector3());
    rest[name] = { p, q };
  }
  // The model is bound in an A-pose; the game's rest pose has the arms hanging down.
  for (const side of ["L", "R"]) {
    const shoulder = rest["upperArm" + side].p.clone(),
      wrist = rest["hand" + side].p.clone();
    const down = new T.Quaternion().setFromUnitVectors(
      wrist.sub(shoulder).normalize(),
      new T.Vector3(0, -1, 0),
    );
    for (const part of ["upperArm", "forearm", "hand", "fingers", "thumb"]) {
      const r = rest[part + side];
      r.p.sub(shoulder).applyQuaternion(down).add(shoulder);
      r.q.premultiply(down);
    }
  }

  // Controls: identity rotation at rest, positioned at each joint.
  const ctrl = {};
  for (const [name, , parent] of joints) {
    const c = new T.Object3D();
    c.name = label + "-" + name;
    ctrl[name] = c;
    if (parent) {
      ctrl[parent].add(c);
      c.position.copy(rest[name].p).sub(rest[parent].p);
    } else {
      f.rig.add(c);
      c.position.copy(rest[name].p);
    }
  }
  // Each skin bone hangs from its control with the rotation it has in the down pose.
  for (const [name, boneName] of joints) {
    const b = bones[boneName];
    ctrl[name].add(b);
    b.position.set(0, 0, 0);
    b.quaternion.copy(rest[name].q);
    b.scale.set(1, 1, 1);
  }
  // Hide the old procedural body and show the new mesh.
  f.rig.children.forEach((o) => {
    if (o !== ctrl.body) o.visible = false;
  });
  f.body.visible = false;
  skin.frustumCulled = false;
  skin.castShadow = skin.receiveShadow = true;
  skin.bindMode = "attached";
  f.rig.add(skin);
  return { skin, ctrl };
}

function equipOfficer(f, gltf) {
  const { skin, ctrl } = bindRiggedModel(f, gltf, OFFICER_JOINTS, "officer");
  // The baked colour already carries the concept art's highlights; keep the live sheen low.
  skin.material.color.setScalar(0.7);
  skin.material.metalness = 0.18;
  skin.material.roughness = 0.74;
  skin.material.envMapIntensity = 0.6;
  ctrl.handR.add(f.weapon);

  // Re-point the figure at the new joints. Index 0 is the torch arm (left), index 1 the sword
  // arm (right), as in the concept art. `s` is the side's sign on x (+1 left, -1 right).
  f.ctrl = ctrl;
  f.body = ctrl.body;
  f.head = ctrl.head;
  f.arms = [
    { upper: ctrl.upperArmL, lower: ctrl.forearmL, hand: ctrl.handL, s: 1 },
    { upper: ctrl.upperArmR, lower: ctrl.forearmR, hand: ctrl.handR, s: -1 },
  ];
  f.legs = [
    { thigh: ctrl.thighR, shin: ctrl.shinR, ankle: ctrl.footR, s: -1 },
    { thigh: ctrl.thighL, shin: ctrl.shinL, ankle: ctrl.footL, s: 1 },
  ];
  f.grips = [
    { fingers: ctrl.fingersL, thumb: ctrl.thumbL, s: 1 },
    { fingers: ctrl.fingersR, thumb: ctrl.thumbR, s: -1 },
  ];
  f.spine = { hips: ctrl.hips, spine: ctrl.spine, chest: ctrl.chest, upperChest: ctrl.upperChest, neck: ctrl.neck };
  f.clavicles = [ctrl.clavicleR, ctrl.clavicleL];
  f.officerModel = skin;
  // Anything cached against the old joints is rebuilt on next use.
  if (typeof diveRoll !== "undefined") diveRoll.probes = null;
  if (typeof heldItems !== "undefined") heldItems.sword = null;
}

// The arming sword sits edge-down in the fist; `weapon.rotation.x` stays the pitch control
// the action code already uses.
function equipOfficerSword(f, gltf) {
  f.weapon.children.forEach((o) => (o.visible = false));
  const turn = new T.Group();
  turn.rotation.y = Math.PI / 2;
  turn.add(gltf.scene);
  gltf.scene.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
  f.weapon.add(turn);
  f.weapon.position.set(0, -0.078, 0.004);
  if (typeof heldItems !== "undefined") heldItems.sword = null;
}
const officerAssets = {};
function officerAssetReady(name, gltf) {
  officerAssets[name] = gltf;
  if (!officerAssets.body || !officerAssets.sword || knight.officerModel) return;
  equipOfficer(knight, officerAssets.body.value);
  equipOfficerSword(knight, officerAssets.sword.value);
}
for (const [name, file] of [["body", "officer.glb"], ["sword", "officer-sword.glb"]])
  new GLTFLoader(loadManager).load(
    (window.EMBED || {})[file] || window.assetPaths[file],
    (gltf) => officerAssetReady(name, { value: gltf }),
    undefined,
    (e) => console.error(file + " failed to load", e),
  );
