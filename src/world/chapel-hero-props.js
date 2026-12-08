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
// The altar sits over the baked block (its back against the window wall), so the baked candles stay on top.
heroProp("altar", scene, 0, 0, -9.32);
obstacles.push([0, -9.0, 0.5]);
// The bell-keeper statue against the right wall, facing into the nave (the flood pipe runs along the left).
heroProp("statue", scene, 5.05, 0, -6.0, -Math.PI / 2);
obstacles.push([5.05, -6.0, 0.42]);
// A sealed side door in the right wall: the reusable dungeon door, shut for now.
heroProp("double_door", scene, 5.7, 0, -1.7, -Math.PI / 2); // between the columns, clear of the sconce

// Blender furniture. The pews and the plain bench stand where the baked ones were (the stone-kit rebake drops those).
for (const s of [-1, 1]) for (const z of [2, 5]) heroProp("chapel_furniture", scene, s * 3.9, 0, z, 0, "pew");
heroProp("chapel_furniture", scene, -1.75, 0, -6.25, 0, "bench");
heroProp("chapel_furniture", scene, 3.7, 0, -1.2, 0.35, "pew_broken");
obstacles.push([3.7, -1.2, 0.6], [3.0, -1.45, 0.5]);
// Snuffed candle stands flanking the altar, and debris by the left wall: fallen bell, chain, hymn book, urn.
for (const s of [-1, 1]) heroProp("chapel_furniture", scene, s * 2.2, 0, -9.55, s * 0.4, "candle_stand");
heroProp("chapel_furniture", scene, -4.4, 0, -3.0, 0.3, "debris");
obstacles.push([-5.1, -2.8, 0.32]);
