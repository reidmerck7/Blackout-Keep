/* The chapel's built shell (assets/chapel/chapel.glb, made in production/environments/chapel/).
   Walls, floor, stairs, columns, arches, vault ribs and the window wall, with CC0 Poly Haven materials
   (assets/chapel/kit) and a baked lightmap: RGB is the bounce light the browser can't compute, A is the
   grime and damp that darken the stone. When it loads, the old procedural shell is hidden; collision
   (obstacles, floorHeight) never depended on it and is unchanged. */
const CHAPEL_KIT = ["brick", "block", "floor", "rubble", "plaster", "wood"];
const CHAPEL_LIGHT_SCALE = 4.0;
// The photographed textures are daylight-bright; these keep the chapel a dim, cold stone room.
const CHAPEL_TINT = { brick: 0x8a7d78, block: 0x9a958e, floor: 0x8c8782, rubble: 0x8e8a86, plaster: 0x7d776f, wood: 0x9c8f82 };
const chapelShell = { group: null, materials: {} };

function chapelKitMaterial(name, lightMap) {
  const tex = (kind, color) => {
    const t = mapFile(`${name}-${kind}.jpg`, color);
    t.channel = 0;
    t.flipY = false; // glTF texture convention, matching the exported UVs
    return t;
  };
  const orm = tex("orm");
  const m = new T.MeshStandardMaterial({
    map: tex("color", true),
    normalMap: tex("normal"),
    roughnessMap: orm,
    metalnessMap: orm,
    aoMap: orm,
    aoMapIntensity: 0.6,
    lightMap,
    lightMapIntensity: CHAPEL_LIGHT_SCALE * 1.3,
    color: CHAPEL_TINT[name] || 0xffffff,
    envMapIntensity: 0.35,
  });
  // Grime and damp: darken the stone itself, so it shows under the torches too (the lightmap's alpha).
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      "#include <map_fragment>\n#ifdef USE_LIGHTMAP\n  diffuseColor.rgb *= texture2D( lightMap, vLightMapUv ).a;\n#endif",
    );
  };
  m.customProgramCacheKey = () => "chapel-grime";
  chapelShell.materials[name] = m;
  return m;
}

function chapelModelReady(gltf, lightMap) {
  lightMap.flipY = false;
  lightMap.channel = 1;
  lightMap.colorSpace = T.SRGBColorSpace;
  const shell = gltf.scene;
  shell.traverse((o) => {
    if (!o.isMesh) return;
    const name = (o.name || "").replace(/^chapel_/, "").replace(/[_.]\d+$/, "");
    const kit = CHAPEL_KIT.includes(name) ? name : "block";
    o.material = chapelShell.materials[kit] || chapelKitMaterial(kit, lightMap);
    o.castShadow = o.receiveShadow = true;
  });
  scene.add(shell);
  chapelShell.group = shell;
  // Hide the procedural shell it replaces (merged per material by bake(root)).
  const replaced = new Set([stone, floorMat, trim, pale]);
  root.traverse((o) => {
    if (o.isMesh && replaced.has(o.material)) o.visible = false;
  });
  // The bake now carries the ambient light in the room; the flat sky fill can drop.
  hemi.intensity = 0.3;
}

(() => {
  const files = window.EMBED || {};
  let gltf = null,
    light = null;
  const done = () => gltf && light && chapelModelReady(gltf, light);
  new GLTFLoader(loadManager).load(
    files["chapel.glb"] || window.assetPaths["chapel.glb"],
    (g) => ((gltf = g), done()),
    undefined,
    (e) => console.error("chapel.glb failed to load", e),
  );
  loader.load(files["chapel-light.png"] || window.assetPaths["chapel-light.png"], (t) => ((light = t), done()));
})();

// The furnishings that stay procedural for now (benches, the bell beam, posts, rails, grate bars,
// sconce arms) take the kit's old wood and rusted iron. bake(root) maps them in world space.
(() => {
  const kit = (m, name, tile, tint, metal) => {
    const orm = mapFile(`${name}-orm.jpg`);
    m.map = mapFile(`${name}-color.jpg`, true);
    m.normalMap = mapFile(`${name}-normal.jpg`);
    m.roughnessMap = orm;
    if (metal) {
      m.metalnessMap = orm;
      m.metalness = 1;
    }
    m.roughness = 1;
    m.color.set(tint);
    m.userData.mapping = 1 / tile;
    m.needsUpdate = true;
  };
  kit(wood, "wood", 1.6, 0x9c8f82, false);
  kit(iron, "rust", 1.2, 0x6e6c6a, true);
})();
