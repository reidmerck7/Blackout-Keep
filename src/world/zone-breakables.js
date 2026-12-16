/* Zone 1 breakables (0.54.0; plan: project files zone1-loot/plan.md). Reid: "items should be destroyable just like
   Iven's arena". About 250 crates, barrels, casks, benches, racks, shelves, pots, urns and skull piles stand in
   themed clusters along the walls of all nine rooms (zone1_break_place.py -> zone1-breakables-layout.js; models:
   zone1_breakables.py -> assets/zone1/breakables.glb). They use the arena's system (breakables.js): the officer's
   swings, rolls and bumps break them, so do foes' weapons (and a foe knocked back into one), ember jars and the
   Gaoler's chain; the pieces fly with the same cheap physics and merge once they settle. Rest or death puts them
   back. Whole props are drawn instanced, one draw per prop type and material per room and 10 m square, inside the room's group so
   the art pass's room culling hides them; they take the kit materials the zone's moving pieces use (not baked).
   Pots, jars and urns: about 40% hold a few runes, three hold a consumable; that drops once (PROG.zone.taken). */
const ZBREAK = { ready: false, list: [], mats: {}, inst: {} };
const ZBREAK_KIT = { clay: ["plaster", 0x9a6a4c], bone: ["plaster", 0xb3a68c] }; // kits with no texture set of their own
function zbreakMat(kit) {
  if (ZBREAK.mats[kit]) return ZBREAK.mats[kit];
  const [base, tint] = ZBREAK_KIT[kit] || [kit, null];
  const m = zoneArtMaterial(base, null);
  if (tint !== null) m.color.setHex(tint);
  return (ZBREAK.mats[kit] = m);
}
// Rows the runtime keeps out: anything within a metre of a chest, a written piece or a lamp the lore thread placed.
function zbreakClear(X, Y, Z) {
  const near = (x, y, z, r) => Math.hypot(X - x, Y - y) < r && Math.abs(Z - z) < 2;
  if (typeof CHESTS !== "undefined") for (const c of CHESTS) if (near(c.X, c.Y, c.Z, 1.25)) return false;
  if (typeof LORE_PIECES !== "undefined") for (const p of LORE_PIECES) if (near(p.X, p.Y, p.Z, 1.0)) return false;
  if (typeof LORE_LAMPS !== "undefined") for (const p of LORE_LAMPS) if (near(p.X, p.Y, p.Z, 1.2)) return false;
  return true;
}
function zbreakReady(gltf) {
  const types = {};
  gltf.scene.updateMatrixWorld(true);
  for (const node of gltf.scene.children) {
    if (!ZONE1_BREAK_TYPES[node.name]) continue;
    const parts = [];
    node.traverse((o) => {
      if (!o.isMesh) return;
      const kit = (o.name || o.parent.name).split("_").pop().replace(/\d+$/, "");
      o.material = zbreakMat(kit);
      // the instanced copy: geometry in the node's own space
      const g = o.geometry.clone().applyMatrix4(new T.Matrix4().copy(node.matrixWorld).invert().multiply(o.matrixWorld));
      parts.push({ geo: g, mat: o.material });
    });
    types[node.name] = { node, parts };
  }
  // count per room and type, then one InstancedMesh per part
  const rows = ZONE1_BREAK.filter((r) => types[r[2]] && zbreakClear(r[3], r[4], r[5]));
  const groups = {};
  // one batch per room, prop type and ZBREAK_CELL square, so the camera's frustum culls the batches out of view
  for (const r of rows) (groups[[r[1], r[2], Math.floor(r[3] / ZBREAK_CELL), Math.floor(r[4] / ZBREAK_CELL), Math.round(r[5])].join(":")] ||= []).push(r);
  const m4 = new T.Matrix4(), q = new T.Quaternion(), one = new T.Vector3(1, 1, 1), up = new T.Vector3(0, 1, 0);
  for (const key in groups) {
    const [room, type] = key.split(":"), list = groups[key], room_g = ZONE.rooms[room] || zoneRoot;
    const ims = types[type].parts.map(({ geo, mat }) => {
      const im = new T.InstancedMesh(geo, mat, list.length);
      im.castShadow = false;
      im.receiveShadow = true;
      room_g.add(im);
      return im;
    });
    list.forEach((r, i) => {
      const [id, , , X, Y, Z, yaw, loot] = r, a = (yaw * Math.PI) / 180;
      const pos = new T.Vector3(X, zgy(Z), zgz(Y));
      q.setFromAxisAngle(up, a);
      m4.compose(pos, q, one);
      for (const im of ims) im.setMatrixAt(i, m4);
      const g = new T.Object3D();
      g.position.copy(pos);
      g.quaternion.copy(q);
      g.updateMatrixWorld(true);
      // collision circles along the prop's length (long benches and casks get several)
      const T_ = ZONE1_BREAK_TYPES[type], along = ZBREAK_ALONG[type] || 0, n = along ? Math.max(1, Math.round(along / (T_.r * 2))) : 1;
      const circles = [];
      for (let k = 0; k < n; k++) {
        const t = n === 1 ? 0 : -along / 2 + T_.r + ((along - 2 * T_.r) * k) / (n - 1);
        circles.push([pos.x + Math.cos(a) * t, pos.z - Math.sin(a) * t, T_.r, pos.y]);
      }
      const b = {
        g, node: type, circles, kind: T_.kind, broken: false, pieces: [], merged: [], parent: room_g,
        template: types[type].template || (types[type].template = buildBreakTemplate(types[type].node)),
        zone: { id, room: Number(room), loot }, ims, i, home: m4.clone(),
      };
      b.onHide = () => zbreakSet(b, ZBREAK_ZERO);
      b.onShow = () => zbreakSet(b, b.home);
      b.onBreak = () => zbreakLoot(b);
      for (const c of circles) {
        c.brk = b;
        obstacles.push(c);
      }
      breakables.push(b);
      ZBREAK.list.push(b);
    });
    for (const im of ims) {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
    }
  }
  ZBREAK.ready = true;
  event(`zone breakables: ${ZBREAK.list.length}`);
}
const ZBREAK_CELL = 10; // m
const ZBREAK_ALONG = { bench: 1.5, barricade: 2.3, cask: 1.05, table_s: 1.1, rack_w: 1.3, shelf: 1.2, crate: 0.72 };
const ZBREAK_ZERO = new T.Matrix4().makeScale(0, 0, 0);
function zbreakSet(b, m) {
  for (const im of b.ims) {
    im.setMatrixAt(b.i, m);
    im.instanceMatrix.needsUpdate = true;
  }
}
// What a pot held: once only.
function zbreakLoot(b) {
  const L = b.zone.loot;
  if (!L || !PROG.zone) return;
  const key = "pot:" + b.zone.id;
  if (PROG.zone.taken.includes(key)) return;
  PROG.zone.taken.push(key);
  if (L.runes) gainRunes(L.runes, b.node === "urn" ? "An urn's hoard" : "A cracked pot");
  if (L.jar || L.ward) {
    PROG.zone.items = PROG.zone.items || { jar: 0, ward: 0 };
    const k = L.jar ? "jar" : "ward", max = CHEST[k].max;
    if (PROG.zone.items[k] < max) {
      PROG.zone.items[k]++;
      announce(k === "jar" ? "Ember jar, in the shards (1 to throw)." : "Ward resin, in the shards (2 to rub in).", 3);
    }
    saveProgress();
  }
}
{
  const k = "zone1-breakables.glb", f = (window.EMBED || {})[k] || (window.assetPaths || {})[k];
  if (f) new GLTFLoader().load(f, zbreakReady, undefined, (e) => console.error(k, e));
}
// Foes' weapons break what they swing through, from just before the hit to a little after (foe-strike.js volumes).
if (typeof foeStrikeCapture === "function") {
  const base = foeStrikeCapture;
  foeStrikeCapture = function (e) {
    base(e);
    if (!e.strike || !e.move || !ZBREAK.ready) return;
    const M = e.move.M, t = e.move.t, at = M.hit || 0;
    if (!at || t < at - 0.06 || t > at + 0.24) return;
    for (const v of e.strike.v) {
      if (v.name === "body" || v.name === "shield") continue;
      for (const p of [v.a, v.b])
        breakablesNear(p, v.r + 0.08, (b) => b.zone && breakProp(b, e.p, vec(Math.sin(e.yaw), 0, Math.cos(e.yaw)), 0.8));
    }
  };
}
// Ember jars burst what's in the flames.
if (typeof jarBurst === "function") {
  const base = jarBurst;
  jarBurst = function (pos) {
    base(pos);
    blastBreaks(pos, 0, CHEST.jar.r);
  };
}
