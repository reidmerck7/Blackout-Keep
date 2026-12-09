/* The chapel's built shell (assets/chapel/chapel.glb, made in production/environments/chapel/).
   Walls, floor, stairs, columns, arches, vault ribs and the window wall, with CC0 Poly Haven materials
   (assets/chapel/kit) and a baked lightmap: RGB is the bounce light the browser can't compute, A is the
   grime and damp that darken the stone. When it loads, the old procedural shell is hidden; collision
   (obstacles, floorHeight) never depended on it and is unchanged. */
const CHAPEL_KIT = ["brick", "block", "floor", "rubble", "plaster", "wood", "rust", "wax", "rope"];
const CHAPEL_LIGHT_SCALE = 4.0;
// The photographed textures are daylight-bright; these keep the chapel a dim, cold stone room.
const CHAPEL_TINT = { brick: 0x8a8884, block: 0x9a958e, floor: 0x8c8782, rubble: 0x8e8a86, plaster: 0x7d776f, wood: 0x8a7e72, rust: 0x6e6c6a };
const chapelShell = { group: null, materials: {}, lights: [] };

/* Surface pass (0.20.0). On top of the photo texture and the baked grime:
   - large-scale variation (world-space noise, 1-4 m) so the tiling stops reading as a repeated pattern,
     with patches of cold green-grey algae low on the stone;
   - damp: darker and glossier toward the floor line and in patches on the floor, so torchlight catches wet
     stone (the old flood);
   - silt: grey-brown sediment banked against the walls and in the corners of the floor.
   Average brightness stays about where it was; the light itself is untouched. */
// Noise comes from one small tiling texture (4 independent fbm channels), sampled twice per pixel in the
// plane the surface faces (0.21.0 perf pass: was ~120 hash evaluations per pixel).
const CHAPEL_SURFACE_GLSL = `
varying vec3 vChW; varying vec3 vChN; uniform sampler2D chDirt; uniform sampler2D chNoiseTex;
`;
function chapelNoiseTexture() {
  const N = 256, data = new Uint8Array(N * N * 4);
  for (let c = 0; c < 4; c++) {
    let seed = 1 + c * 7919;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const field = new Float32Array(N * N);
    for (const [cells, amp] of [[4, 0.55], [8, 0.3], [16, 0.15]]) {
      const g = Array.from({ length: cells * cells }, rnd);
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
          const fx = (x / N) * cells, fy = (y / N) * cells, ix = Math.floor(fx), iy = Math.floor(fy);
          let tx = fx - ix, ty = fy - iy;
          tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
          const at = (i, j) => g[((j + cells) % cells) * cells + ((i + cells) % cells)];
          const v = (at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx) * (1 - ty) + (at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx) * ty;
          field[y * N + x] += v * amp;
        }
    }
    for (let i = 0; i < N * N; i++) data[i * 4 + c] = Math.round(Math.min(1, field[i]) * 255);
  }
  const t = new T.DataTexture(data, N, N, T.RGBAFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
let chapelNoiseTex = null;
let chapelDirtTex = null;
const chapelDirt = () => (chapelDirtTex ||= mapFile("dirt-color.jpg", true));
const CHAPEL_SURFACE_TUNE = { variation: 0.32, damp: 0.42, gloss: 0.5, silt: 0.55, algae: 0.35 };
function chapelSurface(shader, name) {
  const k = CHAPEL_SURFACE_TUNE,
    f = (v) => v.toFixed(3),
    _u = ((shader.uniforms.chFade = { value: COLUMN_FADE }), (shader.uniforms.chBreak = { value: COLUMN_BREAK }), (shader.uniforms.chDirt = { value: chapelDirt() }), (shader.uniforms.chNoiseTex = { value: (chapelNoiseTex ||= chapelNoiseTexture()) })),
    stone = !["wood", "rust", "wax", "rope"].includes(name);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vChW; varying vec3 vChN;")
    .replace(
      "#include <project_vertex>",
      "#include <project_vertex>\n vChW = (modelMatrix * vec4(transformed, 1.0)).xyz;\n vChN = normalize(mat3(modelMatrix) * objectNormal);",
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\nuniform vec3 chFade[${COLUMN_FADE.length}];\nuniform vec3 chBreak[${COLUMN_BREAK.length}];\n` + CHAPEL_SURFACE_GLSL)
    .replace(
    "#include <map_fragment>",
    `// A column between the camera and the fighters dithers out, leaving a faint ghost (0.24.1).
  float chIgn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < ${COLUMN_FADE.length}; i++) {
    if (chFade[i].z > 0.01 && vChW.y > 0.03 && length(vChW.xz - chFade[i].xy) < 1.4 && chIgn < chFade[i].z * 0.8) discard;
  }
  // A broken column (0.44.2, column-break.js) is cut away above its stump.
  for (int i = 0; i < ${COLUMN_BREAK.length}; i++) {
    if (vChW.y > chBreak[i].z && vChW.y < ${COLUMN_FALL.top.toFixed(2)} && length(vChW.xz - chBreak[i].xy) < ${COLUMN_FALL.cut.toFixed(2)}) discard;
  }
#include <map_fragment>
#ifdef USE_LIGHTMAP
  diffuseColor.rgb *= texture2D( lightMap, vLightMapUv ).a;
#endif
  float chUp = smoothstep(0.6, 0.9, vChN.y);
  vec3 chAN = abs(vChN);
  vec2 chP = chAN.y > 0.5 ? vChW.xz : (chAN.x > chAN.z ? vChW.zy : vChW.xy);
  vec4 chN1 = texture2D(chNoiseTex, chP * 0.08);        // r big, g floor pools, b silt, a mid
  vec4 chN2 = texture2D(chNoiseTex, chP * 0.29 + 0.37); // r algae, g fine
  float chBig = chN1.r;
  float chMid = chN1.a;
  // tiling breakup: brightness and a slight warm/cold shift over metres
  diffuseColor.rgb *= 1.0 + ${f(k.variation)} * (chBig - 0.5) * 1.6;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(1.04, 1.0, 0.93), smoothstep(0.45, 0.75, chMid) * 0.6);
  // damp: rises from the floor line on walls, lies in patches on the floor
  float chWall = (1.0 - chUp) * smoothstep(1.5, 0.0, vChW.y + (chMid - 0.5) * 0.9);
  float chPool = chUp * smoothstep(0.52, 0.7, chN1.g);
  float chDamp = ${stone ? "max(chWall, chPool)" : "chWall * 0.6"};
  diffuseColor.rgb *= 1.0 - ${f(k.damp)} * chDamp;
  // algae: cold green-grey in the dampest, shaded stone
  float chAlgae = ${stone ? "1.0" : "0.0"} * chWall * smoothstep(0.5, 0.75, chN2.r);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.92, 0.74), ${f(k.algae)} * chAlgae);
  // silt banked against the walls (|x| near the side walls) and in floor hollows
  float chSilt = ${stone ? "chUp" : "0.0"} * (smoothstep(12.3, 13.6, length(vChW.xz - vec2(${RING.x.toFixed(2)}, ${RING.z.toFixed(2)}))) * 0.8 + 0.35 * smoothstep(0.62, 0.8, chMid))
    * smoothstep(0.35, 0.6, mix(chN1.b, chN2.g, 0.5)) * smoothstep(0.4, 0.0, vChW.y);
  vec3 chSiltCol = texture2D(chDirt, vChW.xz * 0.45).rgb * vec3(0.55, 0.52, 0.46);
  diffuseColor.rgb = mix(diffuseColor.rgb, chSiltCol, ${f(k.silt)} * chSilt);`,
  ).replace(
    "#include <roughnessmap_fragment>",
    `#include <roughnessmap_fragment>
  roughnessFactor *= 1.0 - ${f(k.gloss)} * chDamp * (1.0 - chSilt);`,
  );
}

function chapelKitMaterial(name, lightMap) {
  if (name === "wax" || name === "rope") return chapelPlainMaterial(name, lightMap);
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
  m.onBeforeCompile = (shader) => chapelSurface(shader, name);
  m.customProgramCacheKey = () => "chapel-surface-" + name;
  chapelShell.materials[name] = m;
  return m;
}

// Wax and rope have no photo texture: a flat colour, still lightmapped and grimed.
function chapelPlainMaterial(name, lightMap) {
  const m = new T.MeshStandardMaterial({
    color: name === "wax" ? 0xcfc4ab : 0x4a3a2a,
    roughness: name === "wax" ? 0.55 : 0.95,
    lightMap,
    lightMapIntensity: CHAPEL_LIGHT_SCALE * 1.3,
    envMapIntensity: 0.3,
  });
  if (name === "wax") m.emissive.set(0x2a1606); // candle wax glows a little near the flame
  m.onBeforeCompile = (shader) => chapelSurface(shader, name);
  m.customProgramCacheKey = () => "chapel-surface-" + name;
  chapelShell.materials[name] = m;
  return m;
}
// Candle flames (animated with the sconces), a little live flicker, and the altar as an obstacle.
function chapelProps(props) {
  for (const [x, y, z] of props.flames) flame(scene, x, y - 0.03, z, 0.26);
  for (const i of [0, 2]) {
    const [x, y, z] = props.clusters[i],
      l = new T.PointLight(0xffa04a, 2.2, 3.2, 2);
    l.position.set(x, y + 0.15, z);
    l.userData.base = l.intensity;
    l.userData.phase = i * 1.7;
    scene.add(l);
    chapelShell.lights.push(l);
  }
  // The altar block in the apse and the floor candles in its corners (chapel_props.py, 0.23.0).
  const [ax, az] = [props.altar[0], props.altar[1]];
  obstacles.push([ax - 0.5, az, 0.55], [ax + 0.5, az, 0.55], [...ringAt(-3.4, 12.6), 0.35], [...ringAt(3.4, 12.6), 0.33]);
}
function chapelFlicker() {
  for (const l of chapelShell.lights)
    l.intensity = l.userData.base * (0.86 + 0.09 * Math.sin(clock * 13 + l.userData.phase) + 0.05 * Math.sin(clock * 31 + 2 * l.userData.phase));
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
    o.receiveShadow = true;
    // The room's own walls, floor and plaster never shadow anything inside it: keep them out of every shadow
    // pass (the torch's cube shadow would draw ~200k triangles six times). Columns, arches and props still cast.
    o.castShadow = !["brick", "floor", "plaster", "rubble"].includes(kit);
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
    light = null,
    props = null;
  const done = () => {
    if (!gltf || !light || !props) return;
    chapelModelReady(gltf, light);
    chapelProps(props);
  };
  if (files["chapel-props.json"]) props = JSON.parse(atob(files["chapel-props.json"].split(",")[1]));
  else
    fetch(window.assetPaths["chapel-props.json"])
      .then((r) => r.json())
      .then((p) => ((props = p), done()));
  new GLTFLoader(loadManager).load(
    files["chapel.glb"] || window.assetPaths["chapel.glb"],
    (g) => ((gltf = g), done()),
    undefined,
    (e) => console.error("chapel.glb failed to load", e),
  );
  loader.load(files["chapel-light.png"] || window.assetPaths["chapel-light.png"], (t) => ((light = t), done()));
})();

// The furnishings that stay procedural for now (the bell beam, posts, rails, grate bars,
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
  kit(iron, "rust", 1.2, 0x55504c, true);
  iron.metalness = 0.55; // old wrought iron, scaled and dull, not polished copper (0.20.0)
})();
