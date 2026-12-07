/* Layer 6, atmosphere: what makes the chapel feel alive between the fights.
   - Moonlight shafts through the window, ray-marched through a box, patterned by the window's own
     mullions, transoms and rose, with drifting dust in them; and the same pattern laid on the floor.
   - Dust motes that drift on slow currents and catch the light where they cross a shaft.
   - Water dripping from the vault into three puddles that ripple and reflect the torches.
   - Low fog over the nave floor, warmed where the officer's torch passes.
   - The bell rope swaying a little in the draught.
   Everything here is cheap enough for the M2 at 1080p: one ray-marched box (24 steps), a few thousand
   points, three planes of fog and a handful of small meshes. */
const ATMOS = {
  moon: new T.Vector3(4, -9, 13).normalize(), // matches the moon light in chapel-lighting.js
  windowZ: -10.2,
  t0: performance.now(),
  drips: [],
};
// GLSL shared by the shafts, the floor pattern and the dust: is this point lit through the window?
const WINDOW_GLSL = `
uniform vec3 uMoon;
uniform float uTime;
float paneLightSoft(vec2 w, float soft) {
  if (w.x < -2.88 || w.x > 2.88 || w.y < 2.88 || w.y > 8.93) return 0.0;
  float m = smoothstep(0.075 - soft, 0.1 + soft, abs(fract(w.x / 0.89 + 0.5) - 0.5) * 0.89);
  float t = smoothstep(0.05 - soft, 0.075 + soft, abs(fract((w.y - 3.6) / 1.3 + 0.5) - 0.5) * 1.3);
  float ring = smoothstep(0.1 - soft, 0.14 + soft, abs(length(w - vec2(0.0, 7.75)) - 1.17));
  float edge = smoothstep(0.0, 0.25, w.x + 2.88) * smoothstep(0.0, 0.25, 2.88 - w.x) * smoothstep(0.0, 0.3, 8.93 - w.y);
  return m * t * ring * edge;
}
float paneLight(vec2 w) { return paneLightSoft(w, 0.0); }
// Where the moonlight through point p entered: trace back along the light to the window plane.
vec2 windowPoint(vec3 p, out float along) {
  along = (p.z - (-10.2)) / uMoon.z;
  vec3 q = p - uMoon * along;
  return q.xy;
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
  const min = new T.Vector3(-3.0, 0.03, -10.08), // just inside the walls: back faces on a wall z-fight
    max = new T.Vector3(5.8, 9.0, 3.4);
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
  float view = 0.55 + 0.45 * pow(max(dot(-rd, uMoon), 0.0), 3.0); // brighter looking toward the window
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
  scene.add(shafts);
  ATMOS.shafts = shafts;
  // The window's pattern where the moonlight lands on the floor.
  const floorGeo = new T.PlaneGeometry(9.5, 13.5).rotateX(-Math.PI / 2).translate(1.4, 0.006, -3.6);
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
    pos[i * 3] = (rand() - 0.5) * 11.4;
    pos[i * 3 + 1] = rand() * 8.5;
    pos[i * 3 + 2] = -10 + rand() * 20;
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
  float edge = smoothstep(5.95, 4.6, abs(vWorld.x)) * smoothstep(-10.2, -8.6, vWorld.z) * smoothstep(8.2, 6.4, vWorld.z);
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
    const plane = new T.Mesh(new T.PlaneGeometry(11.9, 18.4, 1, 1).rotateX(-Math.PI / 2), m);
    plane.position.set(0, y, -1.0);
    plane.renderOrder = 4;
    scene.add(plane);
    return m;
  });
})();

// ---- drips and puddles ----
(() => {
  const spots = [
    [2.2, -7.5],
    [-3.3, 0.9],
    [-4.4, 6.2],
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
