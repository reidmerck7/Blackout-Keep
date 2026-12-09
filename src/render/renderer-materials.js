/* All geometry, props, characters, and animation rigs are original to the chapel. */
"use strict";
const T = THREE,
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(55, 1, 0.08, 100);
const el = (id) => document.getElementById(id);
let renderer;
try {
  renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
} catch (error) {
  el("error").hidden = false;
  el("error").textContent =
    "3D could not start. Enable graphics acceleration in Chrome settings, relaunch Chrome, and reopen the file.";
  throw error;
}
el("world").appendChild(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;
scene.background = new T.Color(0x283640);
scene.fog = new T.FogExp2(0x26313b, 0.026);
// Depth haze (0.20.0): the same exponential fog, plus a low layer that thickens toward the floor and with
// distance, so far walls and the nave floor fall back into the damp air. Light levels are untouched: within
// 2.5 m of the camera it adds nothing. Tunables (baked into the shaders at load): low = density at floor
// level, height = how fast it thins upward (m), far = an even extra haze with distance.
const hazeTune = { low: 0.05, height: 1.1, far: 0.006 };
{
  const f = (v) => v.toFixed(4);
  T.ShaderChunk.fog_pars_vertex = "#ifdef USE_FOG\n varying float vFogDepth;\n varying float vFogY;\n#endif";
  T.ShaderChunk.fog_vertex = "#ifdef USE_FOG\n vFogDepth = - mvPosition.z;\n vFogY = ( transpose( mat3( viewMatrix ) ) * ( mvPosition.xyz - viewMatrix[3].xyz ) ).y;\n#endif";
  T.ShaderChunk.fog_pars_fragment = [
    "#ifdef USE_FOG",
    " uniform vec3 fogColor; varying float vFogDepth; varying float vFogY;",
    " #ifdef FOG_EXP2\n  uniform float fogDensity;\n #else\n  uniform float fogNear; uniform float fogFar;\n #endif",
    "#endif",
  ].join("\n");
  T.ShaderChunk.fog_fragment = [
    "#ifdef USE_FOG",
    " #ifdef FOG_EXP2",
    "  float fogOD = fogDensity * fogDensity * vFogDepth * vFogDepth;",
    `  fogOD += ( ${f(hazeTune.low)} * exp( - max( vFogY, 0.0 ) / ${f(hazeTune.height)} ) + ${f(hazeTune.far)} ) * max( vFogDepth - 2.5, 0.0 );`,
    "  float fogFactor = 1.0 - exp( - fogOD );",
    " #else",
    "  float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );",
    " #endif",
    " gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );",
    "#endif",
  ].join("\n");
}
const loadManager = new T.LoadingManager(),
  loader = new T.TextureLoader(loadManager);
let assetsReady = false;
// The loading manager can report done before the glTF models are parsed and attached, so "Enter the
// keep" also waits for each model to say it is in place (modelReady). No stand-in is ever shown.
const modelsNeeded = new Set(["officer", "iven", "clapper", "shield"]);
let filesLoaded = false;
function assetsCheck() {
  if (assetsReady || !filesLoaded || modelsNeeded.size) return;
  assetsReady = true;
  el("begin").disabled = false;
  el("begin").textContent = typeof titleSaveButtons === "function" && titleSaveButtons() ? "Continue the watch  →" : "Enter the keep  →";
}
function modelReady(name) {
  modelsNeeded.delete(name);
  assetsCheck();
}
loadManager.onLoad = () => {
  filesLoaded = true;
  assetsCheck();
};
function mapFile(name, color) {
  const tx = loader.load((window.EMBED || {})[name] || window.assetPaths[name]);
  tx.wrapS = tx.wrapT = T.RepeatWrapping;
  tx.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  if (color) tx.colorSpace = T.SRGBColorSpace;
  return tx;
}
function mat(color, metalness = 0, roughness = 0.7, extra = {}) {
  return new T.MeshStandardMaterial({ color, metalness, roughness, ...extra });
}
function masonry(type, color) {
  let m = mat(color, 0, 1, {
    map: mapFile(type + "-color.jpg", true),
    normalMap: mapFile(type + "-normal.jpg"),
    roughnessMap: mapFile(type + "-rough.jpg"),
  });
  m.normalScale.set(0.85, 0.85);
  m.userData.mapping = type === "wall" ? 0.39 : 0.43;
  return m;
}
const stone = masonry("wall", 0xa29b92),
  floorMat = masonry("floor", 0xb5bbc1),
  trim = mat(0x696968, 0.04, 0.79),
  pale = mat(0x868480, 0.03, 0.72),
  dark = mat(0x151c20, 0.48, 0.5),
  brass = mat(0x9a6e38, 0.77, 0.34),
  iron = mat(0x424c53, 0.78, 0.39),
  silver = mat(0x8e9aa2, 0.88, 0.29),
  steel = mat(0x515d65, 0.82, 0.36),
  gold = mat(0xaf8960, 0.74, 0.4),
  leather = mat(0x402820, 0.05, 0.76),
  cloth = mat(0x3e4747, 0, 0.96),
  red = mat(0x472a25, 0.02, 0.88),
  wood = mat(0x3c3028, 0.02, 0.88),
  skin = mat(0xac8972, 0.01, 0.74),
  white = mat(0x969189, 0.08, 0.72);
let seed = 1027;
function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
function canvasMap(w, h, paint) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"), w, h);
  return new T.CanvasTexture(c);
}
const wear = canvasMap(256, 256, (c, w, h) => {
  c.fillStyle = "#a0a0a0";
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 5400; i++) {
    let k = Math.floor(90 + rand() * 130);
    c.strokeStyle = "rgba(" + k + "," + k + "," + k + ",.44)";
    let x = rand() * w,
      y = rand() * h;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + rand() * 13, y + rand() * 2);
    c.stroke();
  }
});
[silver, steel, iron, brass].forEach((m) => (m.roughnessMap = wear));
const env = canvasMap(512, 256, (c, w, h) => {
  let g = c.createLinearGradient(0, 0, 0, h);
  [
    ["#5f7284", 0],
    ["#9baab4", 0.32],
    ["#313840", 0.49],
    ["#282721", 0.7],
    ["#1c1e23", 1],
  ].forEach(([col, n]) => g.addColorStop(n, col));
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  for (const x of [52, 70, 220, 377]) {
    c.fillStyle = "#dae4e8";
    c.fillRect(x, 48, 5, 69);
  }
  c.fillStyle = "#efb77e";
  c.fillRect(328, 105, 20, 14);
});
env.mapping = T.EquirectangularReflectionMapping;
env.colorSpace = T.SRGBColorSpace;
const pmrem = new T.PMREMGenerator(renderer);
scene.environment = pmrem.fromEquirectangular(env).texture;
pmrem.dispose();
env.dispose();
