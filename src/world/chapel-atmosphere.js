/* Layer 6, atmosphere: what makes the chapel feel alive between the fights.
   - Moonlight shafts down through the broken oculus over the bell (0.23.0; before, through the nave's
     window), ray-marched through a box, with the bell's silhouette cut out of them and drifting dust in
     them; and the same pool laid on the floor.
   - Dust motes that drift on slow currents and catch the light where they cross a shaft.
   - Water dripping from the vault into three puddles that ripple and reflect the torches.
   - Low fog over the nave floor, warmed where the officer's torch passes.
   - The bell rope swaying a little in the draught.
   Everything here is cheap enough for the M2 at 1080p: one ray-marched box (24 steps), a few thousand
   points, three planes of fog and a handful of small meshes. */
const ATMOS = {
  moon: new T.Vector3(2.5, -10, 4.5).normalize(), // matches the moon light in chapel-lighting.js
  t0: performance.now(),
  drips: [],
};
// GLSL shared by the shafts, the floor pattern and the dust: is this point lit through the oculus?
// (The names are the window's from before 0.23.0: w is now where the light crossed the oculus, in x/z.)
const WINDOW_GLSL = `
uniform vec3 uMoon;
uniform float uTime;
const vec2 RING_C = vec2(${RING.x.toFixed(2)}, ${RING.z.toFixed(2)});
const float OCULUS_Y = 14.2, BELL_Y = 10.7;
// The oculus is broken: its edge wanders between 1.5 and 2.1 m from the centre.
float paneLightSoft(vec2 w, float soft) {
  vec2 d = w - RING_C;
  float ang = atan(d.y, d.x);
  float rim = 1.6 + 0.22 * sin(ang * 3.0 + 1.3) + 0.12 * sin(ang * 7.0) + 0.08 * sin(ang * 13.0 + 2.0);
  return smoothstep(rim + 0.06 + soft, rim - 0.06 - soft, length(d));
}
float paneLight(vec2 w) { return paneLightSoft(w, 0.0); }
// What the bell (about 1.3 m in radius at mid-height) shades on the light's way down.
float bellShade(vec3 p) {
  if (p.y > BELL_Y) return 1.0;
  vec3 q = p - uMoon * ((p.y - BELL_Y) / uMoon.y);
  return smoothstep(1.1, 1.45, length(q.xz - RING_C));
}
// Where the moonlight through point p entered: trace back up along the light to the oculus.
vec2 windowPoint(vec3 p, out float along) {
  along = (p.y - OCULUS_Y) / uMoon.y;
  vec3 q = p - uMoon * along;
  return bellShade(p) > 0.5 ? q.xz : vec2(1e4);
}
float hash3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
`;
const atmosUniforms = { uMoon: { value: ATMOS.moon }, uTime: { value: 0 }, uTorch: { value: new T.Vector3() } };

// ---- moonlight shafts ----
(() => {
  const min = new T.Vector3(RING.x - 2.4, 0.03, RING.z - 2.4), // from the oculus down to its pool on the floor
    max = new T.Vector3(RING.x + 6.2, 14.2, RING.z + 9.6);
  const geo = new T.BoxGeometry(max.x - min.x, max.y - min.y, max.z - min.z);
  geo.translate((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2);
  const mat = new T.ShaderMaterial({
    uniforms: { ...atmosUniforms, uMin: { value: min }, uMax: { value: max } },
    vertexShader: `varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader:
      WINDOW_GLSL +
      `
uniform vec3 uMin, uMax;
varying vec3 vWorld;
void main() {
  vec3 ro = cameraPosition, rd = normalize(vWorld - cameraPosition);
  vec3 t0 = (uMin - ro) / rd, t1 = (uMax - ro) / rd;
  vec3 tn = min(t0, t1), tf = max(t0, t1);
  float a = max(max(max(tn.x, tn.y), tn.z), 0.0), b = min(min(tf.x, tf.y), tf.z);
  if (b <= a) discard;
  const int N = STEPS;
  float stepLen = (b - a) / float(N), acc = 0.0;
  // Interleaved gradient noise: offsets the samples per pixel without visible grain.
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < N; i++) {
    vec3 p = ro + rd * (a + (float(i) + jitter) * stepLen);
    float along; vec2 w = windowPoint(p, along);
    if (along < 0.0) continue;
    float lit = paneLightSoft(w, 0.02 + along * 0.004); // the edges soften with distance
    if (lit <= 0.0) continue;
    float dust = 0.45 + 0.9 * noise3(p * 1.1 + vec3(0.0, uTime * 0.05, uTime * 0.11));
    acc += lit * dust * exp(-along * 0.09) * stepLen;
  }
  float view = 0.55 + 0.45 * pow(max(dot(-rd, uMoon), 0.0), 3.0); // brighter looking up toward the moon
  gl_FragColor = vec4(vec3(0.5, 0.62, 0.8) * acc * 0.3 * view, 1.0);
}`,
    defines: { STEPS: 36 },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.BackSide,
  });
  const shafts = new T.Mesh(geo, mat);
  shafts.renderOrder = 5;
  shafts.frustumCulled = false;
  shafts.layers.set(7); // drawn at half resolution by shaftsRender (0.31.0), not in the main pass
  scene.add(shafts);
  ATMOS.shafts = shafts;
  // The window's pattern where the moonlight lands on the floor.
  const floorGeo = new T.PlaneGeometry(6, 6).rotateX(-Math.PI / 2).translate(RING.x + 3.55, 0.006, RING.z + 6.4);
  const floorMat = new T.ShaderMaterial({
    uniforms: atmosUniforms,
    vertexShader: `varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader:
      WINDOW_GLSL +
      `varying vec3 vWorld;
void main() {
  float along; vec2 w = windowPoint(vWorld, along);
  float lit = paneLight(w) * exp(-along * 0.06);
  gl_FragColor = vec4(vec3(0.42, 0.52, 0.68) * lit * 0.45, 1.0);
}`,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  scene.add(new T.Mesh(floorGeo, floorMat));
  // The old flat light planes are replaced.
  scene.traverse((o) => {
    if (o.isMesh && o.geometry.parameters && o.geometry.parameters.width === 0.67 && o.geometry.parameters.height === 10) o.visible = false;
  });
})();

// ---- dust ----
(() => {
  const n = 2600,
    pos = new Float32Array(n * 3),
    seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 12.5;
    pos[i * 3] = RING.x + Math.cos(a) * r;
    pos[i * 3 + 1] = rand() * 8.5;
    pos[i * 3 + 2] = RING.z + Math.sin(a) * r;
    seed[i] = rand();
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  g.setAttribute("seed", new T.BufferAttribute(seed, 1));
  const m = new T.ShaderMaterial({
    uniforms: { ...atmosUniforms, uScale: { value: 1 } },
    vertexShader:
      WINDOW_GLSL +
      `attribute float seed;
uniform float uScale;
uniform vec3 uTorch;
varying float vBright;
varying vec3 vTint;
void main() {
  vec3 p = position;
  float s = seed * 6.2831;
  // Slow currents: a lazy circle in x and z, rising and wrapping back to the floor.
  p.x += sin(uTime * 0.11 + s * 3.0) * 0.35;
  p.z += cos(uTime * 0.09 + s * 2.0) * 0.35;
  p.y = mod(position.y + uTime * (0.015 + seed * 0.025), 8.5);
  float along; vec2 w = windowPoint(p, along);
  float shaft = along > 0.0 ? paneLight(w) * exp(-along * 0.08) : 0.0;
  float torch = exp(-distance(p, uTorch) * 1.4);
  vBright = 0.06 + shaft * 1.6 + torch * 0.9;
  vTint = mix(vec3(0.75, 0.82, 0.95), vec3(1.0, 0.72, 0.42), clamp(torch * 2.0 - shaft, 0.0, 1.0));
  vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
  gl_PointSize = uScale * (0.012 + seed * 0.012) * 600.0 / -mv.z;
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `varying float vBright; varying vec3 vTint;
void main() { vec2 c = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.1, length(c)); gl_FragColor = vec4(vTint * vBright * a, 1.0); }`,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const dust = new T.Points(g, m);
  dust.frustumCulled = false;
  scene.add(dust);
  ATMOS.dust = m;
  if (typeof motes !== "undefined") motes.visible = false;
})();

// ---- low fog over the nave floor ----
(() => {
  const layers = [0.1, 0.32, 0.6];
  ATMOS.fog = layers.map((y, i) => {
    const m = new T.ShaderMaterial({
      uniforms: { ...atmosUniforms, uLayer: { value: i } },
      vertexShader: `varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader:
        WINDOW_GLSL +
        `uniform float uLayer; uniform vec3 uTorch; varying vec3 vWorld;
void main() {
  vec3 p = vWorld * vec3(0.45, 1.0, 0.45) + vec3(uTime * 0.035, uLayer * 3.7, uTime * 0.02);
  float n = noise3(p) * 0.6 + noise3(p * 2.3 + 5.0) * 0.4;
  float edge = smoothstep(13.6, 12.0, length(vWorld.xz - vec2(${RING.x.toFixed(2)}, ${RING.z.toFixed(2)})));
  float a = smoothstep(0.3, 0.8, n) * edge * (0.34 - uLayer * 0.08);
  float torch = exp(-distance(vWorld, uTorch) * 0.9);
  float along; vec2 w = windowPoint(vWorld, along);
  float moon = along > 0.0 ? paneLight(w) * exp(-along * 0.08) : 0.0;
  vec3 col = vec3(0.3, 0.34, 0.4) + vec3(0.7, 0.42, 0.18) * torch + vec3(0.3, 0.38, 0.5) * moon;
  gl_FragColor = vec4(col, a);
}`,
      transparent: true,
      depthWrite: false,
    });
    const plane = new T.Mesh(new T.CircleGeometry(RING.wall, 48).rotateX(-Math.PI / 2), m);
    plane.position.set(RING.x, y, RING.z);
    plane.renderOrder = 4;
    scene.add(plane);
    return m;
  });
})();

// ---- drips and puddles ----
(() => {
  const spots = [
    ringAt(6.5, 4.0),
    ringAt(-6.0, -5.5),
    ringAt(-8.5, 6.0),
  ];
  const puddleMat = new T.MeshStandardMaterial({
    color: 0x07090b,
    roughness: 0.06,
    metalness: 0.0,
    transparent: true,
    opacity: 0.62,
    envMapIntensity: 1.4,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const dropMat = new T.MeshBasicMaterial({ color: 0x9fb3c2, transparent: true, opacity: 0.55 });
  const ringMat = new T.MeshBasicMaterial({ color: 0xb8c8d4, transparent: true, opacity: 0.0, blending: T.AdditiveBlending, depthWrite: false });
  for (const [x, z] of spots) {
    // An irregular puddle.
    const shape = new T.Shape();
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2,
        r = 0.42 + 0.16 * Math.sin(a * 3 + x) + 0.08 * Math.sin(a * 7 + z);
      const px = Math.cos(a) * r * 1.3,
        pz = Math.sin(a) * r;
      i ? shape.lineTo(px, pz) : shape.moveTo(px, pz);
    }
    const puddle = new T.Mesh(new T.ShapeGeometry(shape, 6).rotateX(Math.PI / 2), puddleMat);
    puddle.position.set(x, 0.004, z);
    puddle.rotation.y = x;
    puddle.receiveShadow = true;
    scene.add(puddle);
    const drop = new T.Mesh(new T.CylinderGeometry(0.006, 0.008, 0.06, 5), dropMat);
    drop.visible = false;
    scene.add(drop);
    const ring = new T.Mesh(new T.RingGeometry(0.9, 1.0, 32).rotateX(-Math.PI / 2), ringMat.clone());
    ring.position.set(x, 0.01, z);
    scene.add(ring);
    ATMOS.drips.push({ x, z, drop, ring, t: rand() * 2, every: 1.6 + rand() * 1.8, ringAge: 9 });
  }
})();

// ---- the bell rope sways in the draught ----
(() => {
  if (typeof ropeGroup === "undefined") return;
  ATMOS.rope = ropeGroup;
})();
function updateAtmosphere(dt) {
  const t = (performance.now() - ATMOS.t0) / 1000;
  atmosUniforms.uTime.value = t;
  if (typeof torch !== "undefined") atmosUniforms.uTorch.value.copy(torch.position).add(new T.Vector3(0, 0.3, 0));
  ATMOS.dust.uniforms.uScale.value = renderer.getPixelRatio() * (innerHeight / 900);
  for (const d of ATMOS.drips) {
    d.t += dt;
    const fall = 1.35;
    if (d.t > d.every) {
      d.t = 0;
      d.every = 1.6 + rand() * 1.8;
    }
    if (d.t < fall) {
      const u = d.t / fall;
      d.drop.visible = true;
      d.drop.position.set(d.x + 0.05, 9.6 - 9.6 * u * u, d.z);
    } else {
      if (d.drop.visible) {
        d.ringAge = 0;
        if (mode === "play" && flatDist(player, vec(d.x, 0, d.z)) < 6) sound(1500 + rand() * 500, 0.06, "sine", 0.012, 900);
      }
      d.drop.visible = false;
    }
    d.ringAge += dt;
    const k = Math.min(1, d.ringAge / 0.9);
    d.ring.scale.setScalar(0.03 + 0.3 * k);
    d.ring.material.opacity = 0.35 * (1 - k);
  }
  if (ATMOS.rope) {
    const film = mode === "film";
    ATMOS.rope.rotation.z = film ? 0 : 0.012 * Math.sin(t * 0.7) + 0.006 * Math.sin(t * 1.9);
    ATMOS.rope.rotation.x = film ? 0 : 0.008 * Math.sin(t * 0.53 + 1);
  }
  if (typeof dressingSway === "function") dressingSway(t, mode === "film"); // banners and chains (chapel-dressing.js)
}

// Quality setting (Esc menu): fewer ray-march steps on low.
function atmosphereQuality(q) {
  if (!ATMOS.shafts) return;
  const steps = q === "low" ? 16 : q === "high" ? 48 : 36;
  if (ATMOS.shafts.material.defines.STEPS !== steps) {
    ATMOS.shafts.material.defines.STEPS = steps;
    ATMOS.shafts.material.needsUpdate = true;
  }
}

// Half-resolution shafts (0.31.0). The ray march is the costliest effect in the room, and the shafts are
// soft haze, so it runs on a quarter of the pixels and is blended up onto the frame. Same occlusion as
// before: a depth pass of the opaque scene at that size, then the shaft box depth-tested against it, then
// added to the screen (raw values, as the old in-scene pass wrote them). Called by renderFrame (glint.js).
const shaftPass = { rt: null, size: new T.Vector2(), hide: [] };
function shaftsRender() {
  const S = ATMOS.shafts;
  if (!S || !S.visible) return;
  if (!shaftPass.quad) {
    shaftPass.depthMat = new T.MeshBasicMaterial({ colorWrite: false });
    shaftPass.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    shaftPass.scene = new T.Scene();
    shaftPass.quad = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: { tShafts: { value: null } },
        vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: "uniform sampler2D tShafts; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(tShafts, vUv).rgb, 1.0); }",
        blending: T.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false,
      }),
    );
    shaftPass.quad.frustumCulled = false;
    shaftPass.scene.add(shaftPass.quad);
  }
  const full = renderer.getDrawingBufferSize(shaftPass.size),
    w = Math.max(1, Math.ceil(full.x / 2)), h = Math.max(1, Math.ceil(full.y / 2));
  if (!shaftPass.rt || shaftPass.rt.width !== w || shaftPass.rt.height !== h) {
    if (shaftPass.rt) shaftPass.rt.dispose();
    shaftPass.rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: true });
    shaftPass.quad.material.uniforms.tShafts.value = shaftPass.rt.texture;
  }
  // The depth pass keeps what wrote depth before the shafts in the old single pass: meshes that write depth
  // (opaque, and the fading character materials, which are transparent but write depth). No shadow-map
  // redraws in these extra passes.
  const hide = shaftPass.hide;
  hide.length = 0;
  scene.traverseVisible((o) => {
    if (o === S || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
    const m = o.material;
    if (!o.isMesh || (Array.isArray(m) ? m.some((x) => !x.depthWrite) : !m.depthWrite) || o.renderOrder > S.renderOrder) hide.push(o);
  });
  hide.forEach((o) => (o.visible = false));
  const bg = scene.background, autoClear = renderer.autoClear, shadowAuto = renderer.shadowMap.autoUpdate,
    shadowNeeds = renderer.shadowMap.needsUpdate, clearAlpha = renderer.getClearAlpha(),
    clearColor = (shaftPass.cc ||= new T.Color()).copy(renderer.getClearColor(shaftPass.cc2 ||= new T.Color())),
    mask = camera.layers.mask;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = false;
  scene.background = null;
  scene.overrideMaterial = shaftPass.depthMat;
  renderer.setRenderTarget(shaftPass.rt);
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = true;
  renderer.render(scene, camera);
  scene.overrideMaterial = null;
  hide.forEach((o) => (o.visible = true));
  camera.layers.set(7);
  renderer.autoClear = false;
  renderer.render(scene, camera);
  camera.layers.mask = mask;
  renderer.setRenderTarget(null);
  renderer.render(shaftPass.scene, shaftPass.cam);
  scene.background = bg;
  renderer.autoClear = autoClear;
  renderer.setClearColor(clearColor, clearAlpha);
  renderer.shadowMap.autoUpdate = shadowAuto;
  renderer.shadowMap.needsUpdate = shadowNeeds;
}
