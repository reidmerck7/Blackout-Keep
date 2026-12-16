/* Zone 1 art (0.48.0): the baked room shells replace the greybox room by room.
   Built by production/environments/zone1/zone1_build.py (closed Blender shells: displaced stone panels, vaults,
   ribs, pilasters, arched doorways, stairs, the spiral tower) and zone1_bake.py (assets/zone1/r<N>.glb with a
   lightmap r<N>-light.webp: RGB = the room's fixed sconces and braziers, A = grime). Rooms stream in: the room
   you're in, every room it opens onto and the rooms beyond those are loaded; a room without its art yet keeps
   the greybox. One material per kit set per room (they share shader programs, so a new room never compiles a
   shader); lightmaps are uploaded to the GPU when they arrive, not when first seen.
   Live light: the torch, the campfire light and ZONE_ART.pool point lights that follow the nearest sconces
   (moved and dimmed, never toggled: a light count change recompiles every shader). */
const ZONE_ART = { rooms: {}, loading: {}, tex: {}, pool: [], fixtures: [], ready: 0 };
const ZONE_ART_TINT = { brick: 0x8c8a86, block: 0x8a8d90, floor: 0x8c8782, rubble: 0x8e8a86, plaster: 0x7d776f, wood: 0x8a7e72, planks: 0x857a6e, rust: 0x6e6c6a };
const ZONE_ART_TUNE = { lightScale: 4.0 * 1.3, hemi: 0.16, pool: 4, poolIntensity: 9, poolRange: 7.5, flameScale: 1.1 };
function zoneArtTex(name, kind, color) {
  const k = name + "-" + kind;
  if (!ZONE_ART.tex[k]) {
    const t = mapFile(`${name}-${kind}.jpg`, color);
    t.channel = 0;
    t.flipY = false; // glTF convention, matching the exported UVs
    ZONE_ART.tex[k] = t;
  }
  return ZONE_ART.tex[k];
}
// The chapel's surface pass without its column/silt terms: tiling breakup, algae, floor pools. Damp on the
// walls is baked into the lightmap's alpha (height above each floor), so it needs no world height here.
function zoneArtSurface(shader, name) {
  shader.uniforms.chNoiseTex = { value: (chapelNoiseTex ||= chapelNoiseTexture()) };
  const stone = !["wood", "planks", "rust"].includes(name);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vChW; varying vec3 vChN;")
    .replace("#include <project_vertex>", "#include <project_vertex>\n vChW = (modelMatrix * vec4(transformed, 1.0)).xyz;\n vChN = normalize(mat3(modelMatrix) * objectNormal);");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vChW; varying vec3 vChN; uniform sampler2D chNoiseTex;")
    .replace(
      "#include <map_fragment>",
      `#include <map_fragment>
#ifdef USE_LIGHTMAP
  float zGrime = texture2D( lightMap, vLightMapUv ).a;
  diffuseColor.rgb *= zGrime;
#else
  float zGrime = 1.0;
#endif
  float chUp = smoothstep(0.6, 0.9, vChN.y);
  vec3 chAN = abs(vChN);
  vec2 chP = chAN.y > 0.5 ? vChW.xz : (chAN.x > chAN.z ? vChW.zy : vChW.xy);
  vec4 chN1 = texture2D(chNoiseTex, chP * 0.08);
  vec4 chN2 = texture2D(chNoiseTex, chP * 0.29 + 0.37);
  diffuseColor.rgb *= 1.0 + 0.32 * (chN1.r - 0.5) * 1.6;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(1.04, 1.0, 0.93), smoothstep(0.45, 0.75, chN1.a) * 0.6);
  float chPool = chUp * smoothstep(0.52, 0.7, chN1.g);
  float chWet = ${stone ? "max(chPool, (1.0 - chUp) * smoothstep(0.85, 0.55, zGrime))" : "0.0"};
  diffuseColor.rgb *= 1.0 - 0.35 * chPool;
  float chAlgae = ${stone ? "1.0" : "0.0"} * (1.0 - chUp) * smoothstep(0.85, 0.6, zGrime) * smoothstep(0.5, 0.75, chN2.r);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.92, 0.74), 0.35 * chAlgae);`,
    )
    .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor *= 1.0 - 0.5 * chWet;");
}
function zoneArtMaterial(name, lightMap) {
  const kit = ZONE_ART_TINT[name] ? name : "block";
  const orm = zoneArtTex(kit, "orm");
  const m = new T.MeshStandardMaterial({
    map: zoneArtTex(kit, "color", true),
    normalMap: zoneArtTex(kit, "normal"),
    roughnessMap: orm,
    metalnessMap: orm,
    aoMap: orm,
    aoMapIntensity: 0.6,
    lightMap,
    lightMapIntensity: ZONE_ART_TUNE.lightScale,
    color: ZONE_ART_TINT[kit],
    envMapIntensity: 0.3,
  });
  m.onBeforeCompile = (shader) => zoneArtSurface(shader, kit);
  m.customProgramCacheKey = () => "zone-surface-" + kit;
  return m;
}
function zoneArtReady(room, gltf, lightMap) {
  lightMap.flipY = false;
  lightMap.channel = 1;
  lightMap.colorSpace = T.SRGBColorSpace;
  if (renderer.initTexture) renderer.initTexture(lightMap);
  const shell = gltf.scene,
    mats = {};
  shell.traverse((o) => {
    if (!o.isMesh) return;
    const own = /^z\d+_/.test(o.name || "") ? o.name : (o.parent && o.parent.name) || ""; // gltfpack nests the mesh under its named node
    const name = own.replace(/^z\d+_/, "").replace(/[_.]\d+$/, "");
    o.material = mats[name] ||= zoneArtMaterial(name, lightMap);
    o.receiveShadow = true;
    o.castShadow = false; // shells never shadow themselves: the torch cube would redraw them six times
    o.matrixAutoUpdate = false; // static; quantized meshes carry their dequantize scale in the node transform
    o.updateMatrix();
  });
  const g = ZONE.rooms[room];
  if (!g) return;
  for (const c of g.children) if (c.userData.greybox) c.visible = false;
  g.add(shell);
  ZONE_ART.rooms[room] = { shell, mats, lightMap };
  ZONE_ART.ready++;
}
function zoneArtLoad(room) {
  if (ZONE_ART.loading[room]) return;
  ZONE_ART.loading[room] = true;
  const files = window.EMBED || {},
    gk = `zone1-r${room}.glb`,
    lk = `zone1-r${room}-light.webp`;
  if (!files[gk] && !(window.assetPaths || {})[gk]) return;
  let gltf = null,
    light = null;
  const done = () => gltf && light && zoneArtReady(room, gltf, light);
  new GLTFLoader().load(files[gk] || window.assetPaths[gk], (g) => ((gltf = g), done()), undefined, (e) => console.error(gk, e));
  new T.TextureLoader().load(files[lk] || window.assetPaths[lk], (t) => ((light = t), done()));
}
// Streaming: the room you're in, its neighbours and theirs (doorways and bends hide the arrival).
function zoneArtStream() {
  const here = ZONE.inside ? ZONE.room : 9;
  const want = new Set([here]);
  for (const r of zoneLinks[here] || []) {
    want.add(r);
    for (const q of zoneLinks[r] || []) want.add(q);
  }
  for (const r of want) if (r >= 1 && r <= 9) zoneArtLoad(r);
}
// Sconce flames and the live pool.
{
  const F = (typeof ZONE1_FIXTURES !== "undefined" ? ZONE1_FIXTURES : ZONE1.fixtures) || [];
  for (const [kind, X, Y, Z, nx, ny, room] of F) {
    const g = ZONE.rooms[room];
    if (!g) continue;
    const f = flame(g, X, zgy(Z), zgz(Y), kind === "sconce" ? ZONE_ART_TUNE.flameScale : 0.01);
    ZONE_ART.fixtures.push({ kind, X, Y, Z, room, f });
  }
  for (let i = 0; i < ZONE_ART_TUNE.pool; i++) {
    const l = new T.PointLight(0xff943c, 0, ZONE_ART_TUNE.poolRange, 2);
    l.position.set(0, -50, 0);
    scene.add(l);
    ZONE_ART.pool.push(l);
  }
}
function zoneArtLights() {
  const near = [];
  if (ZONE.inside)
    for (const fx of ZONE_ART.fixtures) {
      if (fx.kind !== "sconce") continue;
      const d = Math.hypot(fx.X - player.x, zgz(fx.Y) - player.z) + Math.abs(zgy(fx.Z) - player.y) * 2;
      if (d < 22) near.push([d, fx]);
    }
  near.sort((a, b) => a[0] - b[0]);
  ZONE_ART.pool.forEach((l, i) => {
    const fx = near[i] && near[i][1];
    if (!fx) {
      l.intensity = 0;
      return;
    }
    l.position.set(fx.X, zgy(fx.Z) + 0.1, zgz(fx.Y));
    const fade = Math.min(1, Math.max(0, (22 - near[i][0]) / 6));
    l.intensity = ZONE_ART_TUNE.poolIntensity * fade * (0.86 + 0.09 * Math.sin(clock * 13 + i * 1.7) + 0.05 * Math.sin(clock * 31 + i * 3.1));
  });
}
// Perf (0.48.0): a neighbouring room is drawn only while you're within ZONE_ART_TUNE.peek of a doorway into it
// (the greybox drew every neighbour: from the guardroom that was the whole cellars and ossuary, ~600k triangles),
// and foes outside the drawn rooms or past ZONE_ART_TUNE.foeFar are hidden; only foes within foeShadow cast
// the torch's shadow (each caster is drawn into all six faces of its cube).
ZONE_ART_TUNE.peek = 26;
ZONE_ART_TUNE.foeFar = 38;
ZONE_ART_TUNE.foeShadow = 9;
const zoneDoorsTo = {};
for (const [, a, b, X, Y, Z] of ZONE1.openings) {
  (zoneDoorsTo[a + ":" + b] = zoneDoorsTo[a + ":" + b] || []).push([X, Y, Z]);
  (zoneDoorsTo[b + ":" + a] = zoneDoorsTo[b + ":" + a] || []).push([X, Y, Z]);
}
function zoneArtCull() {
  if (!ZONE.inside) return;
  const here = ZONE.room, px = player.x, py = player.z - ZONE.oy, pz = player.y - ZONE.oz;
  for (const r in ZONE.rooms) {
    const n = Number(r);
    if (n === here || !ZONE.rooms[r].visible) continue;
    const doors = zoneDoorsTo[here + ":" + n] || [];
    ZONE.rooms[r].visible = doors.some(([X, Y, Z]) => Math.hypot(X - px, Y - py) < ZONE_ART_TUNE.peek && Math.abs(Z - pz) < 9);
  }
  if (typeof FOES === "undefined") return;
  for (const e of FOES) {
    if (!e.f) continue;
    const g = ZONE.rooms[e.room], d = Math.hypot(e.p.x - player.x, e.p.y - player.y, e.p.z - player.z);
    // foesPose (foe-anim.js) owns rig.visible (hidden / perched / draw distance / posing); this only says
    // whether the foe's room is drawn.
    e.artShow = d < 14 || (g && g.visible && d < ZONE_ART_TUNE.foeFar);
    const cast = d < ZONE_ART_TUNE.foeShadow;
    if (e._cast !== cast) {
      e._cast = cast;
      e.f.rig.traverse((o) => o.isMesh && (o.castShadow = cast));
    }
  }
}
{
  const base = zoneUpdate;
  zoneUpdate = function (dt) {
    base(dt);
    zoneArtCull();
    zoneArtStream();
    zoneArtLights();
    if (ZONE.inside && ZONE_ART.rooms[ZONE.room]) zoneHemi.intensity = ZONE_ART_TUNE.hemi; // baked rooms are dark: the torch matters
  };
}

/* Moving pieces (0.48.3, Reid's playtest gaps): plank doors that swing open (away from you), portcullises for
   the lever / torch / rope gates, water in the flooded sluices (it drains when the valves turn) and the crawler's
   pool, the hidden wall in brick, rails at the cistern gap, and coffin lids pushed ajar. Models from
   production/environments/zone1/zone1_mech.py (assets/zone1/mech.glb); kit materials without a lightmap. The
   blockers' own state (b.t, zone.js) drives them; b.mesh becomes an empty so zone.js's lift moves nothing. */
const ZONE_MECH = { doors: [], gates: [], water: [], ready: false };
function zoneWaterMaterial(opacity, falling) {
  const n = zoneArtTex("floor", "normal").clone();
  n.repeat.set(falling ? 0.5 : 0.6, falling ? 0.12 : 0.6); // a falling sheet: long streaks
  n.needsUpdate = true;
  const m = new T.MeshStandardMaterial({ color: falling ? 0x2a3a38 : 0x0c1412, roughness: 0.08, metalness: 0.2, normalMap: n, normalScale: new T.Vector2(0.5, 0.5), transparent: opacity < 1, opacity, depthWrite: !falling, side: falling ? T.DoubleSide : T.FrontSide, envMapIntensity: 0.6 });
  ZONE_MECH.water.push({ n, falling });
  return m;
}
function zonePuddleAlpha() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = "#000";
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 26; i++) { // overlapping soft blobs
    const a = rnd() * Math.PI * 2, r = 12 + rnd() * 34, x = 64 + Math.cos(a) * r * 0.9, y = 64 + Math.sin(a) * r * 0.9, R = 14 + rnd() * 18;
    const gr = g.createRadialGradient(x, y, 0, x, y, R);
    gr.addColorStop(0, "rgba(255,255,255,0.9)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  }
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 40);
  gr.addColorStop(0, "#fff");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
function zoneMechReady(gltf) {
  const src = {}, mats = {};
  gltf.scene.traverse((o) => {
    if (o.isMesh) {
      const kit = (o.name || o.parent.name).split("_").pop().replace(/\d+$/, "");
      o.material = mats[kit] ||= zoneArtMaterial(kit, null);
      o.castShadow = false;
      o.receiveShadow = true;
    }
  });
  for (const name of ["door_leaf", "portcullis", "coffin_lid", "rail", "chest_base", "chest_lid", "column"]) src[name] = gltf.scene.getObjectByName(name);
  ZONE_MECH.src = src; // chests (chests.js) clone the base and lid
  // P5's chipped column: the chapel ring column's recipe at 6.6 m (0.52.0) replaces the greybox cylinder.
  if (src.column && typeof zoneColumn !== "undefined") {
    zoneColumn.children.forEach((c) => (c.visible = false));
    const c = src.column.clone();
    c.traverse((o) => o.isMesh && (o.castShadow = true));
    zoneColumn.add(c);
  }
  const brick = zoneArtMaterial("brick", null);
  brick.color.setHex(0x55524e);
  const ghost = () => Object.assign(new T.Object3D(), { visible: false });
  for (const b of ZONE.blockers) {
    const cx = (b.a + b.c) / 2, cy = (b.b + b.d) / 2;
    const g = new T.Group();
    g.position.set(cx, zgy(b.Z), zgz(cy));
    g.rotation.y = b.along === "y" ? -Math.PI / 2 : 0;
    const old = b.mesh;
    if (b.type === "door" || b.type === "locked" || b.type === "oneway") {
      const leaves = [-1, 1].map((side) => {
        const l = src.door_leaf.clone();
        l.position.x = side * b.w / 2;
        l.scale.set(-side * (b.w / 2 - 0.04) / 1.8, b.h / 4, 1);
        g.add(l);
        return l;
      });
      ZONE_MECH.doors.push({ b, g, leaves, dir: 0 });
    } else if (b.type === "water") {
      // the sluice pours across the doorway until both valves are turned
      const m = new T.Mesh(new T.PlaneGeometry(b.w + 0.2, b.h), zoneWaterMaterial(0.72, true));
      m.position.y = b.h / 2;
      g.add(m);
      ZONE_MECH.gates.push({ b, g, water: m });
    } else if (b.type === "illusory") {
      old.material = brick; // stays the blocker's own box: zone.js fades it out when found
      continue;
    } else if (b.type === "guard") {
      const r = src.rail.clone();
      r.scale.x = b.w / 4;
      g.add(r);
      ZONE_MECH.gates.push({ b, g, rail: true });
    } else {
      const p = src.portcullis.clone();
      p.scale.set(b.w / 4, b.h / 4, 1);
      g.add(p);
      ZONE_MECH.gates.push({ b, g, lift: b.h - 0.25 });
    }
    zoneRoot.add(g);
    old.visible = false;
    b.mesh = ghost(); // zone.js keeps lifting / hiding this one
    b.home = new T.Vector3();
  }
  // Coffin lids, ajar (the crawler inside shoved them): staging rows of kind "coffin" carry the prop's yaw.
  for (const st of ZONE1.staging || []) {
    if (st[2] !== "coffin") continue;
    const [, , , X, Y, Zs, yaw] = st, r = (yaw * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
    const lid = src.coffin_lid.clone();
    // leant against the coffin's side, its foot on the floor
    lid.position.set(X - 0.76 * s + 0.1 * c, zgy(Zs - 0.35 + 0.5), zgz(Y + 0.76 * c + 0.1 * s));
    lid.rotation.order = "YXZ";
    lid.rotation.set(1.22, -r - 0.06, 0);
    zoneRoot.add(lid);
  }
  // The crawler's pool in the cistern (C5): still black water over a sunk floor.
  for (const st of ZONE1.staging || []) {
    if (st[2] !== "water") continue;
    const mat = zoneWaterMaterial(0.94);
    mat.alphaMap = zonePuddleAlpha(); // ragged, soft-edged: standing water, not a hole
    mat.color.setHex(0x121c1a);
    const m = new T.Mesh(new T.CircleGeometry(2.4, 28), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(st[3], zgy(st[5] + 0.025), zgz(st[4]));
    m.scale.set(1.25, 0.85, 1);
    zoneRoot.add(m);
  }
  ZONE_MECH.ready = true;
}
{
  const k = "zone1-mech.glb", f = (window.EMBED || {})[k] || (window.assetPaths || {})[k];
  if (f) new GLTFLoader().load(f, zoneMechReady, undefined, (e) => console.error(k, e));
}
function zoneMechUpdate(dt) {
  if (!ZONE_MECH.ready) return;
  const v = new T.Vector3();
  for (const d of ZONE_MECH.doors) {
    const t = d.b.t;
    if (t <= 0.001) { d.dir = 0; d.leaves[0].rotation.y = d.leaves[1].rotation.y = 0; continue; }
    if (!d.dir) d.dir = d.g.worldToLocal(v.set(player.x, player.y, player.z)).z < 0 ? -1 : 1; // swing away from you
    const a = 1.7 * (1 - Math.pow(1 - t, 2.2)) * d.dir;
    d.leaves[0].rotation.y = a;
    d.leaves[1].rotation.y = -a;
  }
  for (const q of ZONE_MECH.gates) {
    const t = q.b.t;
    if (q.water) (q.water.scale.y = Math.max(0.01, 1 - t)), (q.water.position.y = (q.b.h * (1 - t)) / 2), (q.water.visible = t < 0.98);
    else if (q.rail) q.g.visible = t < 0.99;
    else q.g.position.y = zgy(q.b.Z) + t * q.lift;
  }
  for (const w of ZONE_MECH.water) w.falling ? w.n.offset.set(0, clock * 0.9) : w.n.offset.set(Math.sin(clock * 0.21) * 0.05, clock * 0.012);
}
{
  const base = zoneUpdate;
  zoneUpdate = function (dt) {
    base(dt);
    zoneMechUpdate(dt);
  };
}
