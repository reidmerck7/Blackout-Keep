/* The great bell's clapper and its chain.
   The clapper (assets/props/clapper.glb, built in production/props/clapper) is a forged iron
   striker: an eye at the top where the chain is made fast, a leather grip bound with rope, a square
   hammered shank with riveted collars, the pear-shaped bulb that strikes the bell, and the short
   flight below it. It scales with Iven (IVEN_SIZE); CLAPPER numbers are in its own frame, world
   lengths are times CLAPPER.k. Its local frame: origin at the lead grip,
   +y toward the eye, -y toward the flight. The chain runs from the left hoop of Iven's yoke to
   the eye; it is simulated (verlet, floor contact) so it swings, drags and piles up on its own. */
const CLAPPER = { eye: 0.3, flight: -1.06, tip: -1.28, k: IVEN_SIZE, chain: 3.6 * IVEN_SIZE, links: 46 };
const clapper = group(scene);
clapper.scale.setScalar(CLAPPER.k);
(() => {
  const m = typeof oxide !== "undefined" ? oxide : iron;
  tor(clapper, m, 0, CLAPPER.eye, 0, 0.055, 0.017).rotation.y = Math.PI / 2;
  cyl(clapper, m, 0, CLAPPER.eye - 0.08, 0, 0.034, 0.03, 0.07);
  cyl(clapper, iron, 0, -0.45, 0, 0.026, 0.034, 1.12, 12);
  cyl(clapper, m, 0, -0.95, 0, 0.034, 0.06, 0.12, 14);
  profile(clapper, iron, 0, CLAPPER.flight, 0, [
    [0.001, 0.15],
    [0.06, 0.13],
    [0.115, 0.05],
    [0.125, -0.03],
    [0.1, -0.11],
    [0.05, -0.15],
    [0.001, -0.155],
  ], 20);
  bake(clapper);
})();
// The modelled clapper replaces the placeholder once it loads.
new GLTFLoader(loadManager).load(
  (window.EMBED || {})["clapper.glb"] || window.assetPaths["clapper.glb"],
  (gltf) => {
    clapper.children.forEach((o) => (o.visible = false));
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      const m = o.material;
      m.color.setScalar(1);
      m.metalness = m.roughness = 1;
      m.envMapIntensity = 1.0;
      for (const t of [m.map, m.normalMap, m.metalnessMap]) if (t) t.anisotropy = 8;
      if (typeof glintWear === "function") glintWear(m);
    });
    clapper.add(gltf.scene);
  },
  undefined,
  (e) => console.error("clapper.glb failed to load", e),
);
clapper.visible = false;
const clapperChain = {
  points: [],
  prev: [],
  meshes: [],
  ready: false,
};
for (let i = 0; i < CLAPPER.links; i++) {
  const link = tor(scene, iron, 0, 0, 0, 0.026 * CLAPPER.k, 0.0075 * CLAPPER.k);
  link.scale.y = 1.5;
  link.visible = false;
  clapperChain.meshes.push(link);
}
// World positions of the clapper's parts this frame (read by the combat code).
const clapperState = { tip: new T.Vector3(), eye: new T.Vector3(), grip: new T.Vector3(), flying: false };

// Place the clapper: grip point, the direction from grip toward the flight, and an "up" hint.
function placeClapper(grip, toFlight, side) {
  const y = toFlight.clone().normalize().negate(),
    x = new T.Vector3().crossVectors(y, side || new T.Vector3(0, 0, 1));
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  x.normalize();
  const z = new T.Vector3().crossVectors(x, y).normalize();
  clapper.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
  clapper.position.copy(grip);
  // Never through the floor: lift the whole clapper if the flight would go under.
  const tipW = new T.Vector3(0, CLAPPER.tip * CLAPPER.k, 0).applyQuaternion(clapper.quaternion).add(grip);
  const under = floorHeight(tipW.z) + 0.03 - tipW.y;
  if (under > 0) clapper.position.y += under;
  clapper.updateMatrixWorld(true);
  clapperState.grip.copy(clapper.position);
  clapperState.eye.copy(clapper.localToWorld(new T.Vector3(0, CLAPPER.eye, 0)));
  clapperState.tip.copy(clapper.localToWorld(new T.Vector3(0, CLAPPER.flight, 0)));
  return clapperState.tip;
}
// Chain from the yoke hoop to the clapper's eye. Both ends pinned; gravity, floor, fixed length.
function updateClapperChain(start, end, dt) {
  const C = clapperChain,
    n = CLAPPER.links,
    seg = CLAPPER.chain / (n - 1);
  if (!C.ready) {
    for (let i = 0; i < n; i++) {
      const p = start.clone().lerp(end, i / (n - 1));
      p.y = Math.max(floorHeight(p.z) + 0.02, p.y - Math.sin((Math.PI * i) / (n - 1)) * 0.6);
      C.points.push(p);
      C.prev.push(p.clone());
    }
    C.ready = true;
  }
  dt = Math.min(dt, 1 / 30);
  const P = C.points,
    Q = C.prev,
    g = 9.8 * dt * dt;
  for (let i = 1; i < n - 1; i++) {
    const p = P[i],
      v = p.clone().sub(Q[i]).multiplyScalar(0.985);
    Q[i].copy(p);
    p.add(v);
    p.y -= g;
  }
  P[0].copy(start);
  P[n - 1].copy(end);
  for (let it = 0; it < 14; it++) {
    for (let i = 0; i < n - 1; i++) {
      const a = P[i],
        b = P[i + 1],
        d = b.clone().sub(a),
        l = d.length();
      if (l < 1e-6 || l <= seg) continue; // a chain only resists stretching
      const wa = i === 0 ? 0 : 1,
        wb = i + 1 === n - 1 ? 0 : 1;
      if (wa + wb === 0) continue;
      d.multiplyScalar((l - seg) / l / (wa + wb));
      a.addScaledVector(d, wa);
      b.addScaledVector(d, -wb);
    }
    for (let i = 1; i < n - 1; i++) {
      const fl = floorHeight(P[i].z) + 0.012;
      if (P[i].y < fl) {
        P[i].y = fl;
        // Friction on the floor.
        Q[i].x = T.MathUtils.lerp(Q[i].x, P[i].x, 0.4);
        Q[i].z = T.MathUtils.lerp(Q[i].z, P[i].z, 0.4);
      }
    }
    P[0].copy(start);
    P[n - 1].copy(end);
  }
  for (let i = 0; i < n; i++) {
    const link = C.meshes[i],
      a = P[Math.max(0, i - 1)],
      b = P[Math.min(n - 1, i + 1)],
      d = b.clone().sub(a);
    link.visible = true;
    link.position.copy(P[i]);
    if (d.lengthSq() > 1e-8) link.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    link.rotateY(((i % 2) * Math.PI) / 2);
  }
}
// How far the chain lets the clapper go from the hoop.
const clapperReach = () => CLAPPER.chain * 0.97;
