/* Chapel hero props: Rodin models from Astra's turnarounds (assets/props/chapel, built by
   production/props/chapel/chapel_props_build.py). Each glb has its origin at the bottom centre
   and its front toward +z. heroProp() loads one into a parent at a place and a turn (radians about y).
   The Blender-built furniture (furniture_build.py) shares one glb, chapel_furniture.glb, one node per prop:
   pass the node's name. Its kit textures are tinted here like the chapel's own wood and iron. */
const heroTint = { wood: 0x7d6a58, rust: 0x5a524c, block: 0x8c8580 };
const heroPropFiles = {};
function heroProp(name, parent, x, y, z, turn = 0, node = null) {
  const g = group(parent, x, y, z);
  g.rotation.y = turn;
  const file = `${name}.glb`;
  const loaded = heroPropFiles[file] || (heroPropFiles[file] = new Promise((done) =>
    new GLTFLoader(loadManager).load(
      (window.EMBED || {})[file] || window.assetPaths[file],
      (gltf) => {
        gltf.scene.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = o.receiveShadow = true;
          const m = o.material;
          m.envMapIntensity = 1.0;
          if (heroTint[m.name]) m.color.set(heroTint[m.name]);
          for (const t of [m.map, m.normalMap, m.metalnessMap]) if (t) t.anisotropy = 8;
        });
        done(gltf.scene);
      },
      undefined,
      (e) => console.error(`${file} failed to load`, e),
    )));
  loaded.then((model) => g.add((node ? model.getObjectByName(node) : model).clone())); // clones share geometry and materials
  return g;
}
// Placed from Astra's rotunda plan (see chapel-architecture.js: ringAt(X, Y) turns plan metres into game space).
const facingRing = (x, z) => Math.atan2(RING.x - x, RING.z - z); // a prop's front (+z) toward the ring centre
// The altar in the north apse (its back to the apse wall), so the baked block and candles sit under it.
{
  const [x, z] = ringAt(0, 12.0);
  heroProp("altar", scene, x, 0, z);
  obstacles.push([x, z + 0.3, 0.5]);
}
// The bell-keeper statue in the east niche, facing into the ring; the flood pipe runs behind it.
{
  const [x, z] = ringAt(12.95, 0);
  heroProp("statue", scene, x, 0, z, -Math.PI / 2);
  obstacles.push([x, z, 0.42]);
}
// The sealed double door in the west wall: the reusable dungeon door, shut for now (the future way on).
{
  const [x, z] = ringAt(-13.55, 0);
  heroProp("double_door", scene, x, 0, z, Math.PI / 2);
}

// Blender furniture. Four pews in the ambulatory bays, facing the ring; the bench where Iven listens.
// The pews, the broken pew, the candle stands and the debris break (breakables.js, 0.29.0); the bench
// stays whole because the cutscenes seat Iven on it.
const furniture = (x, z, turn, node, circles, kind) =>
  breakable(heroProp("chapel_furniture", scene, x, 0, z, turn, node), "chapel_furniture.glb", node, circles, kind);
for (const [X, Y] of [[8.8, 8.8], [-8.8, 8.8], [-8.8, -8.8], [8.8, -8.8]]) {
  const [x, z] = ringAt(X, Y), turn = facingRing(x, z);
  furniture(x, z, turn, "pew", [-0.55, 0.55].map((d) => [x + Math.cos(turn) * d, z - Math.sin(turn) * d, 0.5]));
}
heroProp("chapel_furniture", scene, -3, 0, -8.65, 0, "bench");
{
  const [x, z] = ringAt(-11.24, -5.24), turn = facingRing(x, z) + 0.35;
  furniture(x, z, turn, "pew_broken", [[x, z, 0.6]]);
}
// Snuffed candle stands either side of the apse, and debris at the edge of the floor (fallen bell, chain,
// hymn book, urn in one piece).
for (const s of [-1, 1]) {
  const [x, z] = ringAt(s * 5.8, 8.3);
  furniture(x, z, s * 0.4, "candle_stand", [[x, z, 0.22]], "iron");
}
furniture(-7.6, -0.1, 0.3, "debris", [[-8.3, 0.1, 0.32]], "iron");
