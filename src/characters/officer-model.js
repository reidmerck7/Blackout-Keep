/* The relief officer as a rigged glTF model (assets/characters/officer.glb, from the Rodin
   high-poly model: production/characters/officer/rodin/).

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
// Finger bones (0.19.0, production/characters/officer/hands/hand_rig.py): three per finger and three for the
// thumb (thumb1 is its metacarpal), all under the hand. Posed by officer-hands.js. (Iven shares OFFICER_JOINTS
// but has no finger bones.)
const OFFICER_FINGERS = ["L", "R"].flatMap((side) =>
  ["index", "middle", "ring", "pinky", "thumb"].flatMap((d) =>
    [1, 2, 3].map((k) => [d + k + side, d + k + side, k === 1 ? "hand" + side : d + (k - 1) + side]),
  ),
);
// The officer's cloth: four two-bone chains in the skirt below the belt and two in the capelet
// down the back. They swing as springs (springChains, below).
const OFFICER_CLOTH = ["FL", "FR", "BL", "BR"]
  .flatMap((k) => [
    ["coat1" + k, "coat1" + k, "hips"],
    ["coat2" + k, "coat2" + k, "coat1" + k],
  ])
  .concat(
    ["L", "R"].flatMap((k) => [
      ["cape1" + k, "cape1" + k, "upperChest"],
      ["cape2" + k, "cape2" + k, "cape1" + k],
    ]),
  );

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
    const parts = ["upperArm", "forearm", "hand", "fingers", "thumb"].map((p) => p + side);
    for (const [name] of joints) if (/^(index|middle|ring|pinky|thumb)\d/.test(name) && name.endsWith(side)) parts.push(name);
    for (const part of parts) {
      const r = rest[part];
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
  // Retire the stand-in joint frame (figure-rig.js) and show the rig, now with the real model.
  f.rig.children.forEach((o) => {
    if (o !== ctrl.body) o.visible = false;
  });
  f.body.visible = false;
  f.rig.visible = true;
  skin.frustumCulled = false;
  skin.castShadow = skin.receiveShadow = true;
  skin.bindMode = "attached";
  f.rig.add(skin);
  return { skin, ctrl };
}

function equipOfficer(f, gltf) {
  const { skin, ctrl } = bindRiggedModel(f, gltf, OFFICER_JOINTS.concat(OFFICER_FINGERS, OFFICER_CLOTH), "officer");
  // Full PBR from the model: colour (with baked ambient occlusion), metal / roughness and normal
  // maps. The scalars multiply the maps, so they stay at 1.
  const m = skin.material;
  m.color.setScalar(1);
  m.metalness = 1;
  m.roughness = 1;
  m.envMapIntensity = 1.0; // the environment is the chapel's own reflection probe (glint.js)
  if (m.normalMap) m.normalScale.set(1, 1);
  for (const t of [m.map, m.normalMap, m.metalnessMap]) if (t) t.anisotropy = 8;
  if (typeof glintWear === "function") glintWear(m);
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
  f.hands = officerHandRig(ctrl); // finger chains and their bend axes (officer-hands.js)
  f.spine = { hips: ctrl.hips, spine: ctrl.spine, chest: ctrl.chest, upperChest: ctrl.upperChest, neck: ctrl.neck };
  f.clavicles = [ctrl.clavicleR, ctrl.clavicleL];
  f.cloth = [
    ...["FL", "FR", "BL", "BR"].map((k) => ({ bones: [ctrl["coat1" + k], ctrl["coat2" + k]], legR: 0.13 })),
    ...["L", "R"].map((k) => ({ bones: [ctrl["cape1" + k], ctrl["cape2" + k]], legR: 0, backR: 0.2 })),
  ];
  f.officerModel = skin;
  // Anything cached against the old joints is rebuilt on next use.
  if (typeof diveRoll !== "undefined") diveRoll.probes = null;
  if (typeof heldItems !== "undefined") heldItems.sword = null;
}

// Cloth springs (the officer's skirt and capelet, Iven's coat): each chain's two joints chase
// where their parent would carry them, with a little gravity, pushed out of the way by the legs
// (capsules along thigh and shin, radius legR) and, for the capelet, by the back (a capsule from
// the hips to the neck, radius backR). Chain: { bones: [b1, b2], len2?, legR, backR? }.
const CAPE_SHIELD = { margin: 0.07, reach: 0.42 };
function springChains(f, chains, dt) {
  dt = Math.min(dt, 1 / 30);
  f.rig.updateMatrixWorld(true);
  const wp = (o) => o.getWorldPosition(new T.Vector3());
  const legs = f.legs.map((l) => [wp(l.thigh), wp(l.shin), wp(l.ankle)]);
  const back = f.spine ? [wp(f.spine.hips), wp(f.spine.neck)] : null;
  // The shield slung on his back (officer-shield.js) is a wall for the capelet: its points stay on the
  // body's side of the shield's back face, CAPE_SHIELD.margin in front of it (the cloth mesh stands out
  // from its bones), within the shield's radius plus a hem's width.
  let wall = null;
  if (f.shield && f.shieldOn === "back" && !f.shieldGlide && f.shield.parent) {
    const q = f.shield.getWorldQuaternion(new T.Quaternion());
    wall = { p: wp(f.shield), n: new T.Vector3(0, 0, 1).applyQuaternion(q) };
  }
  // Cloth is carried most of the way through the rig's own turn and half its travel, so a quick
  // spin or a dash swings the hem behind him instead of leaving it a full turn behind.
  const at = f.rig.position,
    yaw = f.rig.rotation.y,
    S = (f.clothFrame = f.clothFrame || { at: at.clone(), yaw });
  let dyaw = yaw - S.yaw;
  dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
  const carry = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), dyaw * 0.85),
    move = at.clone().sub(S.at).multiplyScalar(0.5);
  for (const c of chains)
    if (c.tips) {
      for (const p of c.tips) p.sub(at).applyQuaternion(carry).add(at).add(move);
      for (const v of c.vel) v.applyQuaternion(carry);
    }
  S.at.copy(at);
  S.yaw = yaw;
  const push = (p, a, b, r, fallback) => {
    const ab = b.clone().sub(a),
      t = clamp(p.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1),
      near = a.clone().addScaledVector(ab, t),
      off = p.clone().sub(near);
    if (off.length() < r) p.copy(near).addScaledVector(off.lengthSq() > 1e-8 ? off.normalize() : fallback, r);
  };
  for (const c of chains) {
    const [b1, b2] = c.bones;
    b1.quaternion.identity();
    b2.quaternion.identity();
    b1.updateMatrixWorld(true);
    const root = wp(b1),
      restMid = wp(b2),
      len1 = restMid.distanceTo(root),
      len2 = c.len2 || len1,
      dir = restMid.clone().sub(root).normalize(),
      restTip = restMid.clone().addScaledVector(dir, len2),
      rest = [restMid, restTip];
    if (!c.tips) {
      c.tips = [restMid.clone(), restTip.clone()];
      c.vel = [new T.Vector3(), new T.Vector3()];
    }
    // A teleport (checkpoint, cutscene cut) snaps the cloth back to rest.
    if (c.tips[0].distanceTo(restMid) > 1) {
      c.tips[0].copy(restMid);
      c.tips[1].copy(restTip);
      c.vel.forEach((v) => v.set(0, 0, 0));
    }
    for (let i = 0; i < 2; i++) {
      const p = c.tips[i],
        v = c.vel[i];
      // A body lying on the floor (collapse.js sets clothDrape 0-1): the cloth lets go of its shape
      // and hangs under its own weight.
      const drape = f.clothDrape || 0;
      v.addScaledVector(rest[i].clone().sub(p), (i ? 70 : 110) * (1 - 0.88 * drape) * dt);
      v.y -= (2.0 + 14 * drape) * dt;
      v.multiplyScalar(Math.exp(-(i ? 7 : 9) * dt));
      p.addScaledVector(v, dt);
    }
    const keepLengths = () => {
      c.tips[0].sub(root).setLength(len1).add(root);
      c.tips[1].sub(c.tips[0]).setLength(len2).add(c.tips[0]);
    };
    keepLengths();
    for (const p of c.tips) {
      if (c.legR)
        for (const [hip, knee, ankle] of legs) {
          push(p, hip, knee, c.legR, dir);
          push(p, knee, ankle, c.legR, dir);
        }
      if (c.backR && back) push(p, back[0], back[1], c.backR, dir);
      if (c.backR && wall) {
        const off = p.clone().sub(wall.p),
          d = off.dot(wall.n),
          side = off.clone().addScaledVector(wall.n, -d).length();
        if (d > -CAPE_SHIELD.margin && side < CAPE_SHIELD.reach) p.addScaledVector(wall.n, -(d + CAPE_SHIELD.margin));
      }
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
    const mid = wp(b2),
      dir2 = dir.clone().applyQuaternion(q1);
    turnBone(b2, new T.Quaternion().setFromUnitVectors(dir2, c.tips[1].clone().sub(mid).normalize()));
  }
}

// The arming sword sits edge-down in the fist; `weapon.rotation.x` stays the pitch control
// the action code already uses.
// pitch: the grip runs diagonally across the palm (index knuckle to heel of the hand), as a real hammer grip
// does; before, it ran nearly along the hand, so the pommel pointed at the elbow and the grip seemed to slide.
// x/z: the sword's axis runs through the closed fist instead of along the palm's surface (Reid, Dec 7).
// Every place that sets the sword's pitch in the hand adds SWORD_GRIP.pitch.
const SWORD_GRIP = { y: 0.01, twoHanded: 0.01, pitch: -0.35, x: 0.045, z: -0.058 };
function equipOfficerSword(f, gltf) {
  const turn = new T.Group();
  turn.rotation.y = Math.PI / 2;
  turn.add(gltf.scene);
  gltf.scene.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
  f.weapon.add(turn);
  f.weapon.position.set(0, -0.008, 0.004);
  // The standard one-handed grip for a hand-and-a-half sword (Reid, Dec 7, after trying the hand low on the
  // grip): the fist right under the guard with the forefinger against the crossguard, and the rest of the
  // grip and the pommel free behind it. The grip runs from the guard top at -0.05 to 0.17 in the sword's
  // frame; the fist closes ~6 cm blade-side of the wrist bone, so the sword sits 1.5 cm down its own axis.
  // SWORD_GRIP.twoHanded is where it sits in two-handed moves (the same: the free hand closes below it).
  f.swordMount = turn;
  turn.position.set(SWORD_GRIP.x, SWORD_GRIP.y, SWORD_GRIP.z);
  if (typeof heldItems !== "undefined") heldItems.sword = null;
}
const officerAssets = {};
function officerAssetReady(name, gltf) {
  officerAssets[name] = gltf;
  if (!officerAssets.body || !officerAssets.sword || knight.officerModel) return;
  equipOfficer(knight, officerAssets.body.value);
  equipOfficerSword(knight, officerAssets.sword.value);
  modelReady("officer");
}
for (const [name, file] of [["body", "officer.glb"], ["sword", "officer-sword.glb"]])
  new GLTFLoader(loadManager).load(
    (window.EMBED || {})[file] || window.assetPaths[file],
    (gltf) => officerAssetReady(name, { value: gltf }),
    undefined,
    (e) => console.error(file + " failed to load", e),
  );
