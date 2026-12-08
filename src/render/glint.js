/* Glint pass: what makes armour read as steel in the chapel.
   1. A reflection probe: once the chapel has loaded, a cube map of the nave is rendered from the
      middle of the room (characters hidden) and becomes the scene's environment, so plates reflect
      the candles, sconces and the moonlit window instead of a painted gradient.
   2. Bloom on highlights only (UnrealBloomPass on the finished frame, high threshold): a torch catching a pauldron spills
      a little light. On for High and Balanced quality, off for Low.
   3. Wear on the officer's steel: a small-scale noise breaks up roughness on metal only, so
      highlights travel across the plates as he moves instead of sliding over a uniform surface. */
const glint = { bloom: null, frame: null, probe: null, on: true };

// Bloom works on the finished frame: the scene renders to the screen exactly as before (the
// chapel's fog and light shafts are tuned for that; through an HDR target they add up and wash the
// room out), the frame is copied to a texture, and the bright parts are blurred and added back.
function glintBloomPass() {
  if (glint.bloom || typeof PP === "undefined" || !PP.UnrealBloomPass) return glint.bloom;
  const bloom = new PP.UnrealBloomPass(new T.Vector2(256, 256), 0.5, 0.5, 0.8);
  bloom.renderToScreen = true;
  bloom.basic.visible = false; // the frame is already on screen; only add the glow
  glint.bloom = bloom;
  return bloom;
}
function renderFrame() {
  renderer.render(scene, camera);
  if (typeof shaftsRender === "function") shaftsRender();
  if (!glint.on || !glintBloomPass()) return;
  const size = renderer.getDrawingBufferSize(new T.Vector2());
  if (!glint.frame || glint.frame.image.width !== size.x || glint.frame.image.height !== size.y) {
    if (glint.frame) glint.frame.dispose();
    glint.frame = new T.FramebufferTexture(size.x, size.y);
    glint.bloom.setSize(size.x, size.y);
  }
  renderer.copyFramebufferToTexture(new T.Vector2(0, 0), glint.frame);
  // The pass clears the screen before drawing its input; keep the frame instead.
  const clear = renderer.clear;
  renderer.clear = function (...args) {
    if (renderer.getRenderTarget() !== null) clear.apply(renderer, args);
  };
  try {
    glint.bloom.render(renderer, null, { texture: glint.frame }, 0, false);
  } finally {
    renderer.clear = clear;
  }
}

// Bloom follows the quality setting.
const glintBaseQuality = torchQuality;
torchQuality = function (q) {
  glintBaseQuality(q);
  glint.on = q !== "low";
};

// The probe: render the room once, from about head height in the middle of the nave.
function glintProbe(at = new T.Vector3(0, 1.7, 0)) {
  const rt = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, generateMipmaps: true });
  const cube = new T.CubeCamera(0.1, 60, rt);
  cube.position.copy(at);
  cube.children.forEach((c) => c.layers.enable(7)); // the shafts (drawn on their own layer since 0.31.0) stay in the probe
  const hidden = [];
  const hide = (o) => {
    if (o && o.visible) {
      o.visible = false;
      hidden.push(o);
    }
  };
  if (typeof knight !== "undefined") hide(knight.rig);
  if (typeof iven !== "undefined") hide(iven.rig);
  if (typeof torch !== "undefined") hide(torch);
  const fog = scene.fog;
  scene.fog = null; // fog would be applied twice (once in the probe, once on the reflecting surface)
  cube.update(renderer, scene);
  scene.fog = fog;
  hidden.forEach((o) => (o.visible = true));
  const pmrem = new T.PMREMGenerator(renderer);
  const env = pmrem.fromCubemap(rt.texture).texture;
  pmrem.dispose();
  rt.dispose();
  if (!window.__oldEnv) window.__oldEnv = scene.environment;
  if (glint.probe) glint.probe.dispose();
  glint.probe = env;
  scene.environment = env;
}
{
  const before = loadManager.onLoad;
  loadManager.onLoad = (...args) => {
    if (before) before(...args);
    // Give the chapel's own load handlers a moment to swap in the built shell and lightmap.
    let frames = 0;
    const wait = () => (++frames < 4 ? setTimeout(wait, 50) : glintProbe());
    wait();
  };
}

// Wear: roughness on metal varies at a few centimetres' scale (scratches, polish, grime).
function glintWear(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWearPos;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWearPos = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vWearPos;
float wearHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float wearNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(wearHash(i), wearHash(i + vec3(1,0,0)), f.x), mix(wearHash(i + vec3(0,1,0)), wearHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(wearHash(i + vec3(0,0,1)), wearHash(i + vec3(1,0,1)), f.x), mix(wearHash(i + vec3(0,1,1)), wearHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}`,
      )
      .replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
float wear = 0.55 * wearNoise(vWearPos * 38.0) + 0.3 * wearNoise(vWearPos * 110.0) + 0.15 * wearNoise(vWearPos * 9.0);
roughnessFactor = clamp(roughnessFactor * mix(1.0, 0.55 + 0.9 * wear, metalnessFactor), 0.06, 1.0);`,
      );
  };
  material.needsUpdate = true;
}
