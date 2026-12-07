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
  ["clavicleR", "clavicleR", "upperChest"],
  ["upperArmR", "upper_armR", "clavicleR"],
  ["forearmR", "forearmR", "upperArmR"],
  ["handR", "handR", "forearmR"],
  ["thighL", "thighL", "hips"],
  ["shinL", "shinL", "thighL"],
  ["footL", "footL", "shinL"],
  ["toeL", "toeL", "footL"],
  ["thighR", "thighR", "hips"],
  ["shinR", "shinR", "thighR"],
  ["footR", "footR", "shinR"],
  ["toeR", "toeR", "footR"],
];

function equipOfficer(f, gltf) {
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  let skin = null;
  root.traverse((o) => {
    if (o.isSkinnedMesh) skin = o;
  });
  if (!skin) throw new Error("officer.glb has no skinned mesh");
  const bones = {};
  for (const b of skin.skeleton.bones) bones[b.name.replace(/\./g, "")] = b;

  // Rest transforms as bound, in model space.
  const rest = {};
  for (const [name, boneName] of OFFICER_JOINTS) {
    const b = bones[boneName];
    if (!b) throw new Error("officer.glb is missing bone " + boneName);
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
    for (const part of ["upperArm", "forearm", "hand"]) {
      const r = rest[part + side];
      r.p.sub(shoulder).applyQuaternion(down).add(shoulder);
      r.q.premultiply(down);
    }
  }

  // Controls: identity rotation at rest, positioned at each joint.
  const ctrl = {};
  for (const [name, , parent] of OFFICER_JOINTS) {
    const c = new T.Object3D();
    c.name = "officer-" + name;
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
  for (const [name, boneName] of OFFICER_JOINTS) {
    const b = bones[boneName];
    ctrl[name].add(b);
    b.position.set(0, 0, 0);
    b.quaternion.copy(rest[name].q);
    b.scale.set(1, 1, 1);
  }

  // Swap the visuals: hide the old procedural body, keep the sword, show the new mesh.
  const oldBody = f.body;
  f.rig.children.forEach((o) => {
    if (o !== ctrl.body) o.visible = false;
  });
  oldBody.visible = false;
  skin.frustumCulled = false;
  skin.castShadow = skin.receiveShadow = true;
  skin.bindMode = "attached";
  f.rig.add(skin);
  skin.material.envMapIntensity = 0.6;
  ctrl.handL.add(f.weapon);

  // Re-point the figure at the new joints. Index 0 is the officer's right side (torch),
  // index 1 the left (sword), matching the existing rig.
  f.body = ctrl.body;
  f.head = ctrl.head;
  f.arms = [
    { upper: ctrl.upperArmR, lower: ctrl.forearmR, hand: ctrl.handR, s: -1 },
    { upper: ctrl.upperArmL, lower: ctrl.forearmL, hand: ctrl.handL, s: 1 },
  ];
  f.legs = [
    { thigh: ctrl.thighR, shin: ctrl.shinR, ankle: ctrl.footR, s: -1 },
    { thigh: ctrl.thighL, shin: ctrl.shinL, ankle: ctrl.footL, s: 1 },
  ];
  f.spine = { hips: ctrl.hips, spine: ctrl.spine, chest: ctrl.chest, upperChest: ctrl.upperChest, neck: ctrl.neck };
  f.clavicles = [ctrl.clavicleR, ctrl.clavicleL];
  f.officerModel = skin;
  // Anything cached against the old joints is rebuilt on next use.
  if (typeof diveRoll !== "undefined") diveRoll.probes = null;
  if (typeof heldItems !== "undefined") heldItems.sword = null;
}

new GLTFLoader(loadManager).load(
  (window.EMBED || {})["officer.glb"] || window.assetPaths["officer.glb"],
  (gltf) => equipOfficer(knight, gltf),
  undefined,
  (e) => console.error("officer.glb failed to load", e),
);
