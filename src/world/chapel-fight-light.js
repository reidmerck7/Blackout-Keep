/* Fight lighting for the chapel. The torch is for finding your way; in the duel the room lights itself so
   the officer and Iven read wherever the fight goes:
   1. When the duel starts the room wakes over ~3 s: the wall sconces flare and reach further, and two
      braziers by the altar steps catch.
   2. The moon through the window is the key light and casts shadows (Balanced and High quality).
   3. A rim on the officer and Iven (and the clapper): a thin edge of cool moonlight on one side and warm
      fire on the other, so their silhouettes separate from the dark stone without brightening the room.
   Outside the duel only the moon's shadows are new. */
const arena = { k: 0, last: null, braziers: [], rims: [], patched: new Set(), base: null };

// Two iron braziers either side of the altar steps, cold until the fight.
{
  const coalMat = new T.MeshStandardMaterial({ color: 0x1b1612, roughness: 0.95, emissive: 0xff5a14, emissiveIntensity: 0 });
  for (const s of [-1, 1]) {
    const x = s * 3.5,
      z = -8.1,
      b = group(scene, x, 0, z);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      rod(b, iron, [Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], [Math.cos(a) * 0.12, 0.72, Math.sin(a) * 0.12], 0.022);
    }
    band(b, iron, 0, 0.36, 0, 0.17, 0.014);
    profile(b, iron, 0, 0.7, 0, [
      [0.05, 0],
      [0.22, 0.06],
      [0.3, 0.17],
      [0.32, 0.2],
    ]);
    band(b, iron, 0, 0.89, 0, 0.315, 0.018);
    const coals = cyl(b, coalMat, 0, 0.86, 0, 0.27, 0.2, 0.06, 18);
    coals.castShadow = false;
    const f = flame(b, 0, 0.84, 0, 1.5);
    f.scale.setScalar(0.001);
    const l = new T.PointLight(0xff8a3c, 0, 10, 2);
    l.position.set(x, 1.45, z + 0.2);
    scene.add(l);
    obstacles.push([x, z, 0.36]);
    arena.braziers.push({ light: l, flame: f, phase: s > 0 ? 2.1 : 0 });
  }
  arena.coalMat = coalMat;
}

// The moon as a shadowing key. The light sits inside the nave on the same direction, so the window wall
// does not shadow the whole room; only what stands in the nave (the fighters, pews) casts.
{
  const dir = moon.position.clone().sub(moon.target.position).normalize();
  moon.target.position.set(0.5, 0, -1);
  moon.position.copy(moon.target.position).addScaledVector(dir, 7.5);
  moon.castShadow = true;
  moon.shadow.mapSize.set(768, 768); // a little softer at the edges
  // Soft shadows: part of the moonlight comes from an unshadowed twin, so shade under a pew or a fighter
  // keeps some of it (r160 has no shadow intensity).
  arena.moonFill = new T.DirectionalLight(moon.color, 0);
  arena.moonFill.position.copy(moon.position);
  arena.moonFill.target = moon.target;
  scene.add(arena.moonFill);
  Object.assign(moon.shadow.camera, { left: -7.5, right: 7.5, top: 8.5, bottom: -8.5, near: 0.1, far: 22 });
  moon.shadow.camera.updateProjectionMatrix();
  moon.shadow.bias = -0.0008;
  moon.shadow.normalBias = 0.03;
  arena.moonDir = dir;
}
{
  const before = torchQuality;
  torchQuality = function (q) {
    before(q);
    moon.castShadow = q !== "low";
  };
}

// Rim on the characters' own materials. Shared materials (also used by the room) are cloned first.
function arenaRimUniforms() {
  return {
    rimStrength: { value: 0 },
    rimCoolDir: { value: new T.Vector3(0, 1, 0) },
    rimWarmDir: { value: new T.Vector3(0, 1, 0) },
    rimCool: { value: new T.Color(0.42, 0.55, 0.75) },
    rimWarm: { value: new T.Color(0, 0, 0) },
  };
}
function arenaRimMaterial(m, U) {
  const prev = m.onBeforeCompile,
    prevKey = m.customProgramCacheKey !== T.Material.prototype.customProgramCacheKey ? m.customProgramCacheKey.call(m) : prev ? prev.toString() : "";
  m.onBeforeCompile = function (shader, r) {
    if (prev) prev.call(this, shader, r);
    Object.assign(shader.uniforms, U);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float rimStrength;\nuniform vec3 rimCoolDir, rimWarmDir, rimCool, rimWarm;",
      )
      .replace(
        "#include <opaque_fragment>",
        `{
  vec3 rn = normalize(normal), rv = normalize(vViewPosition);
  float fres = pow(1.0 - saturate(dot(rn, rv)), 3.0);
  vec3 tint = 0.4 + 1.2 * diffuseColor.rgb;
  outgoingLight += rimStrength * fres * tint * (rimCool * saturate(dot(rn, rimCoolDir) * 0.8 + 0.2) + rimWarm * saturate(dot(rn, rimWarmDir) * 0.8 + 0.2));
}
#include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => prevKey + "|arena-rim";
  m.userData.arenaEnv = m.envMapIntensity;
  m.needsUpdate = true;
}
function arenaRimRoot(rootObj, center) {
  if (!rootObj || arena.patched.has(rootObj)) return;
  arena.patched.add(rootObj);
  const inside = new Set();
  rootObj.traverse((o) => o.isMesh && inside.add(o));
  const usedOutside = new Set();
  scene.traverse((o) => {
    if (o.isMesh && !inside.has(o)) for (const m of [].concat(o.material)) usedOutside.add(m);
  });
  const U = arenaRimUniforms(),
    done = new Map();
  for (const o of inside) {
    const mats = [].concat(o.material).map((m) => {
      if (!m || !m.isMeshStandardMaterial) return m;
      if (done.has(m)) return done.get(m);
      let n = m;
      if (usedOutside.has(m)) {
        n = m.clone();
        n.onBeforeCompile = m.onBeforeCompile;
        if (m.customProgramCacheKey !== T.Material.prototype.customProgramCacheKey) n.customProgramCacheKey = m.customProgramCacheKey;
      }
      arenaRimMaterial(n, U);
      done.set(m, n);
      return n;
    });
    o.material = Array.isArray(o.material) ? mats : mats[0];
  }
  arena.rims.push({ U, center, mats: [...done.values()] });
}

// Warm direction for a character: the fire lights weighted by how much of each reaches it.
const arenaTmp = { p: new T.Vector3(), d: new T.Vector3(), w: new T.Vector3() };
function arenaWarm(at, out) {
  out.set(0, 0, 0);
  let total = 0;
  const add = (l) => {
    if (l.intensity <= 0) return;
    arenaTmp.d.copy(l.position).sub(at);
    const r = Math.max(0.6, arenaTmp.d.length());
    const w = (l.intensity / (r * r)) * Math.max(0, 1 - r / (l.distance || 1e9));
    out.addScaledVector(arenaTmp.d.normalize(), w);
    total += w;
  };
  sconceLights.forEach(add);
  arena.braziers.forEach((b) => add(b.light));
  return total;
}

function arenaLight() {
  const now = typeof clock === "number" ? clock : 0,
    dt = arena.last === null ? 0 : T.MathUtils.clamp(now - arena.last, 0, 0.1);
  arena.last = now;
  if (!arena.base) arena.base = { hemi: hemi.intensity, moon: moon.intensity };
  if (typeof chapelShell !== "undefined" && chapelShell.group && !arena.hemiSet) {
    arena.hemiSet = true; // the built shell drops the sky fill once it loads; take that as the base
    arena.base.hemi = hemi.intensity;
  }
  const fight = typeof phase !== "undefined" && phase === "duel";
  arena.k = fight ? Math.min(1, arena.k + dt / 3) : Math.max(0, arena.k - dt / 5);
  const k = arena.k,
    ease = k * k * (3 - 2 * k),
    flare = (a, b) => T.MathUtils.smoothstep(k, a, b);

  // Sconces flare first, then the braziers catch, one after the other.
  for (const l of sconceLights) {
    l.intensity = 17 + 6 * flare(0, 0.5) + 0.8 * Math.sin(now * 9 + l.position.z);
    l.distance = 8 + 2 * flare(0, 0.5);
  }
  arena.braziers.forEach((b, i) => {
    const lit = flare(0.3 + i * 0.15, 0.75 + i * 0.15),
      flick = 0.88 + 0.08 * Math.sin(now * 11 + b.phase) + 0.04 * Math.sin(now * 27 + 2 * b.phase);
    b.light.intensity = 20 * lit * flick;
    b.flame.scale.setScalar(Math.max(0.001, 1.5 * lit * (0.94 + 0.06 * flick)));
  });
  arena.coalMat.emissiveIntensity = 0.12 + 1.6 * flare(0.3, 0.9);
  hemi.intensity = arena.base.hemi * (1 + 0.2 * ease);
  const moonAll = arena.base.moon * (1 + 0.55 * ease),
    shadowShare = moon.castShadow ? 0.6 : 1;
  moon.intensity = moonAll * shadowShare;
  arena.moonFill.intensity = moonAll * (1 - shadowShare);

  // Rims: patch the models once they exist, then aim each rim every frame.
  if (typeof knight !== "undefined" && knight.officerModel) arenaRimRoot(knight.rig, () => knight.rig.getWorldPosition(arenaTmp.p).setY(1.2));
  if (typeof iven !== "undefined" && iven.ivenModel) arenaRimRoot(iven.rig, () => iven.rig.getWorldPosition(arenaTmp.p).setY(1.4));
  if (typeof clapper !== "undefined" && iven.ivenModel) arenaRimRoot(clapper, () => clapper.getWorldPosition(arenaTmp.p));
  const view = camera.matrixWorldInverse;
  for (const r of arena.rims) {
    const at = r.center(),
      warm = arenaWarm(at, arenaTmp.w);
    r.U.rimStrength.value = 0.75 * ease;
    r.U.rimCoolDir.value.copy(arena.moonDir).transformDirection(view);
    r.U.rimWarmDir.value.copy(arenaTmp.w.lengthSq() > 1e-8 ? arenaTmp.w : arena.moonDir).transformDirection(view);
    const w = Math.min(1, warm / 3.5);
    r.U.rimWarm.value.setRGB(1.0 * w, 0.52 * w, 0.24 * w);
    for (const m of r.mats) m.envMapIntensity = m.userData.arenaEnv * (1 + 0.5 * ease);
  }
}
{
  const before = renderFrame;
  renderFrame = function (...args) {
    arenaLight();
    return before.apply(this, args);
  };
}
