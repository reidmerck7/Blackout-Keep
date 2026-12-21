/* Bodies for the zone's enemies (0.47.0): the hollowed old watch. The Watchman and the Cinder Thrower are the
   officer's own body, rotted (assets/characters/hollow.glb from production/characters/hollow/hollow_build.py:
   16k triangles, greyed and grimed maps), on the same skeleton and control joints (bindRiggedModel), so every
   pose tool works on them. Gear is small built geometry: a kettle helm, a round shield and a notched sword for
   the Watchman; a hood, a satchel and a cinder pot for the Thrower. The Crawler uses the same body crawling on
   all fours until its own sculpted body (Rodin) lands in 0.47.1.
   One material per type; every rig stays in the scene (so the shader warm-up compiles it) and is only shown
   while its room is. */
modelsNeeded.add("foes");
const FOE_TINT = { W: 0xffffff, T: 0xe6d2bc, C: 0xb8b0a4 };

// A skinned glTF scene, cloned with its own skeleton (three's SkeletonUtils.clone, which isn't vendored).
function foeCloneScene(src) {
  const clone = src.clone(true),
    map = new Map();
  const walk = (a, b) => {
    map.set(a, b);
    for (let i = 0; i < a.children.length; i++) walk(a.children[i], b.children[i]);
  };
  walk(src, clone);
  src.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const c = map.get(o);
    c.skeleton = new T.Skeleton(o.skeleton.bones.map((b) => map.get(b)), o.skeleton.boneInverses);
    c.bind(c.skeleton, o.bindMatrix);
  });
  return clone;
}

const FOE_GEAR = (() => {
  const iron = new T.MeshStandardMaterial({ color: 0x4a4640, roughness: 0.7, metalness: 0.6 }),
    rust = new T.MeshStandardMaterial({ color: 0x5a3a28, roughness: 0.85, metalness: 0.35 }),
    wood = new T.MeshStandardMaterial({ color: 0x3a2c20, roughness: 0.9, metalness: 0 }),
    cloth = new T.MeshStandardMaterial({ color: 0x2e2a26, roughness: 1, metalness: 0, side: T.DoubleSide }),
    ember = new T.MeshStandardMaterial({ color: 0x3a1a0a, emissive: 0xff5a10, emissiveIntensity: 1.6, roughness: 0.6 });
  // Kettle helm: a dome and a wide brim (lathe), in the head control's frame.
  const helmPts = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI * 0.5;
    helmPts.push(new T.Vector2(Math.max(0.001, 0.128 * Math.sin(a)), 0.13 * Math.cos(a)));
  }
  helmPts.push(new T.Vector2(0.135, -0.005), new T.Vector2(0.2, -0.035), new T.Vector2(0.2, -0.045), new T.Vector2(0.128, -0.02));
  const helm = new T.LatheGeometry(helmPts.reverse(), 18);
  // Round shield: +z out of the face, origin on its back (SHIELD_MOUNT convention, officer-shield.js).
  const shield = new T.CylinderGeometry(0.29, 0.29, 0.035, 22).rotateX(Math.PI / 2).translate(0, 0, 0.03);
  const boss = new T.SphereGeometry(0.07, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(0, 0, 0.045);
  const rim = new T.TorusGeometry(0.29, 0.012, 6, 28).translate(0, 0, 0.03);
  // Sword: blade along +z from the fist, a crossguard, a short grip behind.
  const blade = new T.BoxGeometry(0.045, 0.012, 0.78).translate(0, 0, 0.47);
  const guard = new T.BoxGeometry(0.2, 0.025, 0.03).translate(0, 0, 0.07);
  const grip = new T.CylinderGeometry(0.016, 0.016, 0.16, 6).rotateX(Math.PI / 2).translate(0, 0, -0.02);
  // Hood: an open cone over the head and shoulders.
  const hood = new T.CylinderGeometry(0.1, 0.24, 0.5, 14, 1, true).translate(0, 0.1, -0.03);
  const satchel = new T.BoxGeometry(0.22, 0.2, 0.1);
  const pot = new T.SphereGeometry(0.085, 10, 8);
  return { iron, rust, wood, cloth, ember, helm, shield, boss, rim, blade, guard, grip, hood, satchel, pot };
})();
function foeGear(e) {
  const G = FOE_GEAR,
    f = e.f,
    c = f.ctrl,
    add = (parent, geo, mat, p = [0, 0, 0], r = [0, 0, 0]) => {
      const m = new T.Mesh(geo, mat);
      m.position.fromArray(p);
      m.rotation.set(...r);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
  // Modelled gear (assets/props/foe-gear.glb, production/props/foe-gear/foe_gear_build.py) when it loaded,
  // else the built stand-ins below.
  const glb = (name) => {
    const src = foeGearGlb && foeGearGlb.getObjectByName(name);
    if (!src) return null;
    const m = src.clone();
    m.traverse((o) => o.isMesh && (o.castShadow = true));
    return m;
  };
  if (e.type === "W") {
    const helm = glb("w_helm");
    if (helm) c.head.add(helm), helm.position.set(0, 0.1, 0.005), helm.rotation.set(-0.12, 0, 0);
    else add(c.head, G.helm, G.iron, [0, 0.1, 0.005], [-0.12, 0, 0]);
    const s = new T.Group();
    // The officer's own shield (Reid, Dec 16: "it fits with the lore"); the modelled one only if it hasn't loaded.
    const own = typeof shieldModel !== "undefined" && shieldModel.children.length ? foeOwnShield() : null;
    const sh = own || glb("w_shield");
    if (own) f.foeShieldOwn = true;
    if (sh) s.add(sh);
    else add(s, G.shield, G.wood), add(s, G.boss, G.iron), add(s, G.rim, G.rust);
    c.forearmL.add(s);
    s.position.fromArray(SHIELD_MOUNT.arm.p);
    s.quaternion.fromArray(SHIELD_MOUNT.arm.q);
    f.foeShield = s;
    const w = new T.Group();
    const sw = glb("w_sword");
    if (sw) w.add(sw);
    else add(w, G.blade, G.rust), add(w, G.guard, G.iron), add(w, G.grip, G.wood);
    c.handR.add(w);
    w.position.set(0.0, -0.075, 0.02);
    f.foeSword = w;
  } else if (e.type === "G") {
    gaolerGear(e); // the chain-hook (foe-gaoler.js)
  } else if (e.type === "T") {
    add(c.head, G.hood, G.cloth, [0, 0.02, 0], [-0.25, 0, 0]);
    add(c.hips, G.satchel, G.cloth, [0.22, 0.02, 0.05], [0, 0, 0.15]);
    const pot = glb("t_pot");
    if (pot) c.handR.add(pot), pot.position.set(0, -0.1, 0.03), (f.foePot = pot);
    else f.foePot = add(c.handR, G.pot, G.ember, [0, -0.1, 0.03]);
    const kn = glb("t_knife");
    if (kn) c.handL.add(kn), kn.position.set(0, -0.075, 0.02), (f.foeKnife = kn);
  }
}
// Close the fists (the finger chains of officer-hands.js, bent once).
function foeFists(f) {
  for (const H of officerHandRig(f.ctrl)) {
    H.fingers.forEach((d, i) => {
      const b = HAND_POSES.fist[HAND_FINGERS[i]];
      d.joints.forEach((j, k) => j.quaternion.setFromAxisAngle(d.axis[k], b[k]));
    });
    const tb = HAND_POSES.fist.thumb;
    H.thumb.joints.forEach((j, k) => j.quaternion.setFromAxisAngle(H.thumb.axis[k], tb[k]));
  }
}
const foeMats = {};
const FOE_BODY_SCALE = { C: 1.7 / 1.91, G: 2.1 / 1.91 };
// The Gaoler's fitted rig (production/characters/zone1-bodies/gaoler_rig_build.py) has the officer's bones fitted to
// his body plus two-bone spring chains for what hangs off him: the apron (left and right halves), the key ring at his
// right hip and the shackles at his belt. They swing with springChains (officer-model.js).
const GAOLER_SPRINGS = ["apronL", "apronR", "keys", "cuffs"].flatMap((k) => [
  [k + "1", k + "1", "hips"],
  [k + "2", k + "2", k + "1"],
]);
const GAOLER_SPRING_R = { apronL: 0.17, apronR: 0.17, keys: 0.15, cuffs: 0.15 }; // leg capsule radius each keeps off
function foeBuild(e, gltf, own) {
  const f = figure();
  e.f = f;
  const scene0 = foeCloneScene(gltf.scene);
  const { skin, ctrl } = bindRiggedModel(f, { scene: scene0 }, OFFICER_JOINTS.concat(OFFICER_FINGERS, own && e.type === "G" ? GAOLER_SPRINGS : []), "foe-" + e.id);
  if (own) {
    // its own textures; 1.7 m upright (the skeleton is the officer's 1.91)
    f.rig.scale.setScalar(FOE_BODY_SCALE[e.type] || 1);
    skin.geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.7);
    skin.frustumCulled = true;
    skin.castShadow = true;
    skin.material.color.multiplyScalar(0.8); // Rodin's skin reads too pale in the torchlight
  } else if (!foeMats[e.type]) {
    const m = skin.material.clone();
    m.color.set(FOE_TINT[e.type]);
    m.metalness = 1;
    m.roughness = 1;
    m.envMapIntensity = 0.6;
    foeMats[e.type] = m;
  }
  if (!own) skin.material = foeMats[e.type];
  // Culled by a generous sphere round the body (the bind-pose bounds don't follow the skinning).
  skin.geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.7);
  skin.frustumCulled = true;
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
  f.skin = skin;
  if (own && e.type === "G" && ctrl.apronL1)
    f.foeSprings = ["apronL", "apronR", "keys", "cuffs"].map((k) => ({ bones: [ctrl[k + "1"], ctrl[k + "2"]], legR: GAOLER_SPRING_R[k] }));
  if (!own) foeFists(f); // the Crawler keeps its hooked fingers open
  foeGear(e);
  f.rig.position.copy(e.p);
  f.rig.rotation.y = e.yaw;
  f.rig.visible = e.state !== "perched";
}
let foeGearGlb = null;
{
  const load = (name) =>
    new Promise((res) =>
      new GLTFLoader(loadManager).load((window.EMBED || {})[name] || window.assetPaths[name], res, undefined, (e) => {
        console.error(name + " failed to load", e);
        res(null);
      }),
    );
  // The Crawler has its own body (0.48.4: Rodin from Astra's turnaround, rigged on the officer skeleton by
  // production/characters/zone1-bodies/rodin_body_build.py); the Gaoler's (gaoler.glb) waits for his fight.
  Promise.all([load("hollow.glb"), load("foe-gear.glb"), load("crawler.glb"), load("gaoler.glb")]).then(([gltf, gear, crawler, gaolerBody]) => {
    foeGearGlb = gear && gear.scene;
    if (gltf && typeof loreBuildGhosts === "function") loreBuildGhosts(gltf); // the lower watch's ghosts (lore.js)
    const own = { C: crawler, G: gaolerBody };
    if (gltf) for (const e of FOES) foeBuild(e, own[e.type] || gltf, !!own[e.type]);
    modelReady("foes");
  });
}
