/* Chapel light (0.13.2: no fight flare-up; softer moon, brighter room, fill and rim on the characters).
   Original notes from 0.11.5, Fight lighting for the chapel. The torch is for finding your way; in the duel the room lights itself so
   the officer and Iven read wherever the fight goes:
   1. When the duel starts the room wakes over ~3 s: the wall sconces flare and reach further, and two
      braziers by the altar steps catch.
   2. The moon through the window is the key light and casts shadows (Balanced and High quality).
   3. A rim on the officer and Iven (and the clapper): a thin edge of cool moonlight on one side and warm
      fire on the other, so their silhouettes separate from the dark stone without brightening the room.
   Outside the duel only the moon's shadows are new. */
const arena = { k: 0, last: null, braziers: [], rims: [], patched: new Map(), base: null };

// Two iron braziers either side of the apse (Astra's plan, 0.23.0), cold until the fight.
{
  const coalMat = new T.MeshStandardMaterial({ color: 0x1b1612, roughness: 0.95, emissive: 0xff5a14, emissiveIntensity: 0 });
  for (const s of [-1, 1]) {
    const [x, z] = ringAt(s * 5.0, 10.2),
      b = heroProp("brazier", scene, x, 0, z, s * 0.4); // Rodin brazier, rim at about 0.9 m
    const coals = cyl(b, coalMat, 0, 0.8, 0, 0.4, 0.3, 0.06, 18);
    coals.castShadow = false;
    const f = flame(b, 0, 0.84, 0, 1.5);
    f.scale.setScalar(0.001);
    const l = new T.PointLight(0xff8a3c, 0, 10, 2);
    l.position.set(x, 1.45, z + 0.2);
    scene.add(l);
    obstacles.push([x, z, 0.5]);
    arena.braziers.push({ light: l, flame: f, phase: s > 0 ? 2.1 : 0 });
  }
  arena.coalMat = coalMat;
}

// The moon as a shadowing key. The light sits inside the nave on the same direction, so the window wall
// does not shadow the whole room; only what stands in the nave (the fighters, pews) casts.
{
  const dir = moon.position.clone().sub(moon.target.position).normalize();
  moon.target.position.set(RING.x, 0, RING.z + 2); // follows the fighters in arenaLight() (0.23.0)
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
  // Perf: the moon's shadow is faint, so only the fighters cast it (layer 5, set in arenaRimRoot). The
  // room's ~70k shadow triangles stay out of its pass.
  moon.shadow.camera.layers.set(5);
  arena.moonDir = dir;
}
// Quality. Low: one unshadowed moon and no brazier lights (the flames and coals still glow), so every
// lit pixel loops over fewer lights. Switching quality recompiles the shaders once; nothing toggles per frame.
arena.quality = "balanced";
{
  const before = torchQuality;
  torchQuality = function (q) {
    before(q);
    arena.quality = q;
    const low = q === "low";
    moon.castShadow = q === "high"; // faint (30% share); worth ~10% of a frame, so High only
    fireLight.shadow.autoUpdate = false; // redrawn by arenaTorchShadow on every setting since 0.31.0
    fireLight.shadow.needsUpdate = true;
    moon.visible = !low;
    arena.braziers.forEach((b) => (b.light.visible = !low));
  };
}
// Torch shadow on Balanced and High (High since 0.31.0): the cube map (six views of the room) is redrawn when the flame has moved more
// than 2.5 cm since the last one, and at least every other frame. A still or slow torch (planted, standing,
// strafing) costs half; the shadow bias (~4 cm) covers what it moves in between.
const arenaTorchAt = new T.Vector3(1e9, 0, 0);
let arenaTorchSkip = 0;
function arenaTorchShadow() {
  if (fireLight.shadow.autoUpdate || !fireLight.castShadow) return;
  if (arenaTorchSkip >= 1 || fireLight.position.distanceToSquared(arenaTorchAt) > 0.025 * 0.025) {
    fireLight.shadow.needsUpdate = true;
    arenaTorchAt.copy(fireLight.position);
    arenaTorchSkip = 0;
  } else arenaTorchSkip++;
}

// Automatic step-down (0.31.0): if the typical frame (the median, so one-off spikes such as a load, a cut or a
// shader compile don't count) runs under ~42 fps for two 5 s windows in a row, drop one step (High ->
// Balanced -> Low) and say so. Not in the first 3 s after play starts or the setting changes. Only steps
// down, and never after the player picks a setting.
const arenaAuto = { ms: [], t: 0, slowWindows: 0, last: 0, grace: 3000, off: false, q: null };
el("quality").addEventListener("change", () => (arenaAuto.off = true));
function arenaAutoQuality() {
  const now = performance.now(),
    ms = now - arenaAuto.last;
  arenaAuto.last = now;
  const playing = !arenaAuto.off && typeof mode !== "undefined" && mode === "play" && !document.hidden;
  if (!playing || arena.quality !== arenaAuto.q) {
    arenaAuto.q = arena.quality;
    arenaAuto.ms.length = arenaAuto.t = arenaAuto.slowWindows = 0;
    arenaAuto.grace = 3000;
    return;
  }
  if (ms > 250) return; // a stall (tab switch, load), not the frame rate
  if (arenaAuto.grace > 0) return void (arenaAuto.grace -= ms);
  arenaAuto.ms.push(ms);
  arenaAuto.t += ms;
  if (arenaAuto.t < 5000) return;
  const sorted = arenaAuto.ms.sort((x, y) => x - y),
    median = sorted[sorted.length >> 1];
  arenaAuto.ms.length = arenaAuto.t = 0;
  arenaAuto.slowWindows = median > 24 ? arenaAuto.slowWindows + 1 : 0;
  if (arenaAuto.slowWindows < 2 || arena.quality === "low") return;
  const next = arena.quality === "high" ? "balanced" : "low";
  el("quality").value = next;
  torchQuality(next);
  if (typeof announce === "function") announce("Graphics set to " + next[0].toUpperCase() + next.slice(1) + " to keep the frame rate up (Settings)", 4);
}

// Rim on the characters' own materials. Shared materials (also used by the room) are cloned first.
function arenaRimUniforms() {
  return {
    rimStrength: { value: 0 },
    rimCoolDir: { value: new T.Vector3(0, 1, 0) },
    rimWarmDir: { value: new T.Vector3(0, 1, 0) },
    rimCool: { value: new T.Color(0.42, 0.55, 0.75) },
    rimWarm: { value: new T.Color(0, 0, 0) },
    rimUpDir: { value: new T.Vector3(0, 1, 0) },
    charFill: { value: new T.Color(0, 0, 0) },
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
        "#include <common>\nuniform float rimStrength;\nuniform vec3 rimCoolDir, rimWarmDir, rimCool, rimWarm, rimUpDir, charFill;",
      )
      .replace(
        "#include <opaque_fragment>",
        `{
  vec3 rn = normalize(normal), rv = normalize(vViewPosition);
  float fres = pow(1.0 - saturate(dot(rn, rv)), 3.0);
  vec3 tint = 0.4 + 1.2 * diffuseColor.rgb;
  outgoingLight += rimStrength * fres * tint * (rimCool * saturate(dot(rn, rimCoolDir) * 0.8 + 0.2) + rimWarm * saturate(dot(rn, rimWarmDir) * 0.8 + 0.2));
  // Soft fill from above so the fighters never sink into the room's shadow.
  outgoingLight += diffuseColor.rgb * charFill * (0.6 + 0.4 * dot(rn, rimUpDir));
}
#include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => prevKey + "|arena-rim";
  m.userData.arenaEnv = m.envMapIntensity;
  m.needsUpdate = true;
}
// Patches each character's meshes once; re-checked every second so gear added later (the shield, a new
// weapon) gets the same fill, rim and moon-shadow layer.
function arenaRimRoot(rootObj, center) {
  if (!rootObj) return;
  let rec = arena.patched.get(rootObj);
  const now = performance.now();
  if (rec && now - rec.scanned < 1000) return;
  if (!rec) {
    rec = { U: arenaRimUniforms(), center, mats: [], seen: new Set(), done: new Map(), scanned: 0 };
    arena.patched.set(rootObj, rec);
    arena.rims.push(rec);
  }
  rec.scanned = now;
  const fresh = [];
  rootObj.traverse((o) => {
    if (!o.isMesh || rec.seen.has(o)) return;
    rec.seen.add(o);
    o.layers.enable(5); // casts the moon's shadow
    fresh.push(o);
  });
  if (!fresh.length) return;
  const usedOutside = new Set();
  scene.traverse((o) => {
    if (o.isMesh && !rec.seen.has(o)) for (const m of [].concat(o.material)) usedOutside.add(m);
  });
  for (const o of fresh) {
    const mats = [].concat(o.material).map((m) => {
      if (!m || !m.isMeshStandardMaterial || m.userData.arenaRim) return m;
      if (rec.done.has(m)) return rec.done.get(m);
      let n = m;
      if (usedOutside.has(m)) {
        n = m.clone();
        n.onBeforeCompile = m.onBeforeCompile;
        if (m.customProgramCacheKey !== T.Material.prototype.customProgramCacheKey) n.customProgramCacheKey = m.customProgramCacheKey;
      }
      arenaRimMaterial(n, rec.U);
      n.userData.arenaRim = true;
      rec.done.set(m, n);
      rec.mats.push(n);
      return n;
    });
    o.material = Array.isArray(o.material) ? mats : mats[0];
  }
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

// Reid (0.13.2): no flare-up in the fight, a softer moon, a brighter room and fighters that are never
// buried in shadow. The light is the same in and out of the duel.
const arenaTune = { hemi: 0.72, moon: 0.8, shadowShare: 0.3, fill: 0.34, rim: 0.5, env: 1.3, brazier: 14, torch: 0.8 };
function arenaLight() {
  const now = typeof clock === "number" ? clock : 0,
    t = arenaTune;
  arena.braziers.forEach((b) => {
    const flick = 0.88 + 0.08 * Math.sin(now * 11 + b.phase) + 0.04 * Math.sin(now * 27 + 2 * b.phase);
    b.light.intensity = t.brazier * flick;
    b.flame.scale.setScalar(1.5 * (0.94 + 0.06 * flick));
  });
  arena.coalMat.emissiveIntensity = 1.2;
  hemi.intensity = t.hemi;
  fireLight.intensity *= t.torch; // the room carries more now; the torch no longer blows out what it's next to
  if (!arena.moonBase) arena.moonBase = moon.intensity;
  const moonAll = arena.moonBase * t.moon,
    shadowShare = moon.castShadow ? t.shadowShare : 0;
  moon.intensity = moonAll * shadowShare;
  arena.moonFill.intensity = moonAll * (1 - shadowShare);
  // The round room is bigger than the moon's shadow frustum: keep it centred between the fighters.
  if (typeof keeper !== "undefined") {
    moon.target.position.set((player.x + keeper.x) / 2, 0, (player.z + keeper.z) / 2);
    moon.position.copy(moon.target.position).addScaledVector(arena.moonDir, 7.5);
    arena.moonFill.position.copy(moon.position);
  }

  // Rims and fill: patch the models once they exist, then aim each rim every frame.
  if (typeof knight !== "undefined" && knight.officerModel) arenaRimRoot(knight.rig, () => knight.rig.getWorldPosition(arenaTmp.p).setY(1.2));
  if (typeof iven !== "undefined" && iven.ivenModel) arenaRimRoot(iven.rig, () => iven.rig.getWorldPosition(arenaTmp.p).setY(1.4));
  if (typeof clapper !== "undefined" && iven.ivenModel) arenaRimRoot(clapper, () => clapper.getWorldPosition(arenaTmp.p));
  const view = camera.matrixWorldInverse;
  for (const r of arena.rims) {
    const at = r.center(),
      warm = arenaWarm(at, arenaTmp.w);
    r.U.rimStrength.value = t.rim;
    r.U.rimCoolDir.value.copy(arena.moonDir).transformDirection(view);
    r.U.rimWarmDir.value.copy(arenaTmp.w.lengthSq() > 1e-8 ? arenaTmp.w : arena.moonDir).transformDirection(view);
    r.U.rimUpDir.value.set(0, 1, 0).transformDirection(view);
    r.U.charFill.value.setRGB(t.fill, t.fill * 0.96, t.fill * 0.9);
    const w = Math.min(1, warm / 3.5);
    r.U.rimWarm.value.setRGB(1.0 * w, 0.52 * w, 0.24 * w);
    for (const m of r.mats) m.envMapIntensity = m.userData.arenaEnv * t.env;
  }
}
{
  const before = renderFrame;
  renderFrame = function (...args) {
    arenaLight();
    arenaTorchShadow();
    arenaAutoQuality();
    return before.apply(this, args);
  };
}
