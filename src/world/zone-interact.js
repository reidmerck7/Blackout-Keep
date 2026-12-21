/* Zone 1 interactions and markers (0.46.0 greybox): doors, levers, the shortcuts (X1-X3), the five puzzles
   (P1 torch bracket, P2 cistern valves, P3 hidden wall, P4 bell rope, P5 toppled column), pickups (rune caches,
   relic shards, keys, notes), the spawn and campfire starts, enemy markers (placed only; enemies come in their
   own build), the bell views and a stand-in bell tower. State is saved with the progress (PROG.zone). */
const ZONE_REACH = 1.7;
function newZoneProgress() {
  return { open: [], keys: [], shards: 0, taken: [], gaoler: false, p2: 0, column: false, lore: { lamps: [], read: [] }, items: { jar: 0, ward: 0 } };
}
function zoneLoadState() {
  const Z = PROG.zone || (PROG.zone = newZoneProgress());
  ZONE.open = new Set(Z.open);
  ZONE.dyn = new Set(Z.column ? ["P5"] : []);
  zoneColumnT = Z.column ? 1 : 0;
}
// Opening something that stays open (all but the torch-held gate) is saved.
function zoneOpenSaved(id) {
  zoneOpen(id);
  if (!PROG.zone.open.includes(id)) PROG.zone.open.push(id);
  saveProgress();
}
const zP = (X, Y, Z) => new T.Vector3(X, zgy(Z), zgz(Y));
function zoneDist(X, Y, Z) {
  return Math.hypot(player.x - X, player.z - zgz(Y)) + 2 * Math.max(0, Math.abs(player.y - zgy(Z)) - 0.6);
}
// Where a game starts: ?at=A|B|B2|C|landing|gaoler for reviews, else the last fire rested at, else the gatehouse.
function zonePlaceAtFire(F) {
  player.set(F.spawn.x, F.y, F.spawn.z);
  player.y = floorHeight(player.z, player.x, F.y + 0.3);
  knight.rig.rotation.set(0, Math.atan2(F.x - player.x, F.z - player.z), 0);
  cameraYaw = knight.rig.rotation.y + Math.PI;
  cameraSnap = true;
}
function zoneStart() {
  const at = new URLSearchParams(location.search).get("at");
  if (at === "landing") {
    player.set(0, 3.42, 15.5);
    player.y = floorHeight(player.z, player.x, 3.42);
    return;
  }
  // 0.53.0: ?at=gaoler starts 6 m in front of the Gaoler, for testing his fight.
  const G = at === "gaoler" && FOES.find((e) => e.type === "G" && e.room === 8) || (at === "gaoler" && FOES.find((e) => e.type === "G"));
  if (G) {
    player.set(G.home.x + Math.sin(G.homeYaw) * 6, G.home.y, G.home.z + Math.cos(G.homeYaw) * 6);
    player.y = floorHeight(player.z, player.x, G.home.y + 0.3);
    knight.rig.rotation.set(0, Math.atan2(G.home.x - player.x, G.home.z - player.z), 0);
    cameraYaw = knight.rig.rotation.y + Math.PI;
    cameraSnap = true;
    return;
  }
  const F = campfireById(at || PROG.fire);
  if (F) return zonePlaceAtFire(F);
  const [X, Y, Z, look] = ZONE1.spawn, d = ZONE_DIRS[look];
  player.set(X, zgy(Z), zgz(Y));
  knight.rig.rotation.set(0, Math.atan2(d[0], d[1]), 0);
  cameraYaw = knight.rig.rotation.y + Math.PI;
  cameraSnap = true;
}

// ---- markers ----
const zoneMarkRoot = new T.Group();
zoneRoot.add(zoneMarkRoot);
function zoneLabel(text, color = "#ffd9a0", scale = 0.9) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d");
  g.font = "bold 34px Georgia, serif";
  g.textAlign = "center";
  g.fillStyle = "rgba(0,0,0,0.55)";
  g.fillRect(0, 8, 256, 48);
  g.fillStyle = color;
  g.fillText(text, 128, 44);
  const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: true, transparent: true }));
  s.scale.set(scale * 2, scale * 0.5, 1);
  return s;
}
const ZONE_ENEMY = {
  W: { color: 0xb04030, h: 1.9, r: 0.36, name: "Watchman" },
  C: { color: 0xc08020, h: 1.2, r: 0.42, name: "Crawler" },
  T: { color: 0xd0b030, h: 1.8, r: 0.34, name: "Thrower" },
  G: { color: 0x7a3a9a, h: 2.1, r: 0.62, name: "Gaoler" },
};
// Enemy markers: a ghost body at the spawn, facing its way, a label, and its patrol loop.
for (const [id, type, room, X, Y, Z, look, patrol] of ZONE1.enemies) {
  continue; // every type is real now (foes.js; the Gaoler 0.50.0, foe-gaoler.js)
  const E = ZONE_ENEMY[type], g = new T.Group();
  const mat = new T.MeshStandardMaterial({ color: E.color, transparent: true, opacity: 0.55, roughness: 0.7, emissive: E.color, emissiveIntensity: 0.15 });
  const body = new T.Mesh(new T.CylinderGeometry(E.r * 0.8, E.r, E.h, 12), mat);
  body.position.y = E.h / 2;
  g.add(body);
  const dirs = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0], SE: [1, 1], SW: [-1, 1], NE: [1, -1], NW: [-1, -1] }[look] || [0, 1];
  const nose = new T.Mesh(new T.ConeGeometry(0.14, 0.4, 8), mat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, E.h * 0.8, E.r + 0.15);
  g.add(nose);
  g.rotation.y = Math.atan2(dirs[0], dirs[1]);
  const lab = zoneLabel(id + " · " + E.name, "#ff9a80");
  lab.position.set(0, E.h + 0.45, 0);
  g.add(lab);
  g.position.copy(zP(X, Y, Z));
  zoneMarkRoot.add(g);
  (ZONE.rooms[room] || zoneMarkRoot).add(g);
  if (patrol) {
    const pts = patrol.concat([patrol[0]]).map(([x, y]) => zP(x, y, Z + 0.06));
    const line = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: E.color }));
    (ZONE.rooms[room] || zoneMarkRoot).add(line);
  }
}
// Pickups: a glint you search with E.
const ZONE_PICK = { runes: 0xffd27a, shard: 0x7fe0ff, key: 0xd8d8e0, note: 0xf0ead8 };
// The two greybox notes (n2, n5) gave way to the lore pieces in lore.js (0.49.0).
const zonePickups = ZONE1.pickups.filter((r) => r[1] !== "note").map(([id, kind, room, X, Y, Z, detail]) => {
  const m = new T.Mesh(new T.OctahedronGeometry(kind === "shard" ? 0.2 : 0.14), new T.MeshBasicMaterial({ color: ZONE_PICK[kind] }));
  m.position.copy(zP(X, Y, Z + 0.5));
  (ZONE.rooms[room] || zoneMarkRoot).add(m);
  return { id, kind, X, Y, Z, detail, m }; // no id label since 0.55.7
});
const ZONE_LEVER_FACE = { X1: "N", X2: "W" }, ZONE_LEVER_ROOM = { X1: 4, X2: 8 };
// Controls: levers, valves, the bracket, the panel, the rope, the column, the Gaoler stand-in, the brazier.
const zoneControls = ZONE1.controls.map(([id, kind, X, Y, Z, target]) => {
  const g = new T.Group();
  g.position.copy(zP(X, Y, Z));
  if (kind === "lever") {
    // 0.52.0: a wall lever (an iron plate, a pivot and a handle that drops when pulled), off to the side of its
    // gate on the far side (Reid: it sat right in front of the gate).
    const d = ZONE_DIRS[ZONE_LEVER_FACE[id] || "S"], iron = new T.MeshStandardMaterial({ color: 0x3a3632, metalness: 0.7, roughness: 0.55 });
    g.rotation.y = Math.atan2(d[0], d[1]);
    const plate = new T.Mesh(new T.BoxGeometry(0.34, 0.6, 0.05), iron);
    plate.position.set(0, 1.15, -0.06);
    g.add(plate);
    const arm = new T.Group();
    arm.position.set(0, 1.15, 0.02);
    const rod = new T.Mesh(new T.CylinderGeometry(0.025, 0.03, 0.55, 8), iron);
    rod.position.y = 0.26;
    const grip = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 0.16, 8), new T.MeshStandardMaterial({ color: 0x4a3626, roughness: 0.9 }));
    grip.rotation.z = Math.PI / 2;
    grip.position.y = 0.55;
    arm.add(rod, grip);
    arm.rotation.x = 0.35;
    g.add(arm);
    (ZONE.rooms[ZONE_LEVER_ROOM[id]] || zoneMarkRoot).add(g);
    return { id, kind, X, Y, Z, target, g, arm };
  }
  // 0.55.7: the greybox posts and labels are gone (Reid's playtest: green and purple boxes). Valves, the bracket
  // and the bell rope get a small prop; the kick bar (its door leaf shows), the hollow panel (it must look like
  // wall), the Gaoler stand-in and the unused beacon post show nothing.
  const iron = new T.MeshStandardMaterial({ color: 0x3a3632, metalness: 0.7, roughness: 0.55 });
  const face = { P2a: "S", P2b: "S", P1: "W" }[id], d = face && ZONE_DIRS[face];
  if (d) {
    // against the wall behind the spot you stand at (the control's point stays where it was)
    g.position.copy(zP(X + 0.85 * d[0] * -1, Y + 0.85 * d[1] * -1, Z));
    g.rotation.y = Math.atan2(d[0], d[1]);
  }
  if (kind === "valve") {
    const pipe = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.4, 10), iron);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(0, 1.0, 0.05);
    const wheel = new T.Group();
    wheel.position.set(0, 1.0, 0.27);
    wheel.add(new T.Mesh(new T.TorusGeometry(0.2, 0.025, 6, 20), iron));
    for (let k = 0; k < 3; k++) {
      const spoke = new T.Mesh(new T.BoxGeometry(0.4, 0.025, 0.025), iron);
      spoke.rotation.z = (k * Math.PI) / 3;
      wheel.add(spoke);
    }
    g.add(pipe, wheel);
  } else if (kind === "bracket") {
    const plate = new T.Mesh(new T.BoxGeometry(0.16, 0.34, 0.04), iron);
    plate.position.set(0, 1.35, -0.1);
    const arm = new T.Mesh(new T.BoxGeometry(0.04, 0.04, 0.24), iron);
    arm.position.set(0, 1.3, 0.02);
    const cup = new T.Mesh(new T.CylinderGeometry(0.07, 0.05, 0.12, 10, 1, true), iron);
    cup.position.set(0, 1.36, 0.14);
    g.add(plate, arm, cup);
  } else if (kind === "rope") {
    const rope = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 3.4, 6), new T.MeshStandardMaterial({ color: 0x6a5536, roughness: 1 }));
    rope.position.y = 2.6;
    const knot = new T.Mesh(new T.SphereGeometry(0.07, 8, 6), rope.material);
    knot.position.y = 0.95;
    g.add(rope, knot);
  }
  if (g.children.length) (ZONE.rooms[{ P2a: 5, P2b: 5, P1: 4, P4: 6 }[id]] || zoneMarkRoot).add(g);
  else zoneMarkRoot.add(g);

  return { id, kind, X, Y, Z, target, g };
});
// P5: the chipped column on the west bank, standing until pushed; it falls along +X to bridge 16..22.
let zoneColumnT = 0;
const zoneColumn = (() => {
  const g = new T.Group();
  g.position.copy(zP(16, 50, 0));
  const c = new T.Mesh(new T.CylinderGeometry(1.0, 1.1, 6.6, 14), new T.MeshStandardMaterial({ color: 0xa8a090, roughness: 0.9 }));
  c.position.y = 3.3;
  g.add(c);
  zoneMarkRoot.add(g);
  return g;
})();
// The bell tower stand-in over the rotunda's dome (the landmark; final art in 0.47.0).
const zoneTower = (() => {
  const g = new T.Group(), m = new T.MeshStandardMaterial({ color: 0x8a8478, roughness: 0.9, emissive: 0x302820, emissiveIntensity: 0.3 });
  const shaft = new T.Mesh(new T.CylinderGeometry(3.2, 3.6, 12, 16), m);
  shaft.position.set(0, zgy(15), zgz(-25.3));
  g.add(shaft);
  const bell = new T.Mesh(new T.ConeGeometry(1.6, 2.4, 16, 1, true), new T.MeshStandardMaterial({ color: 0xc09040, metalness: 0.7, roughness: 0.35, emissive: 0x402a10, emissiveIntensity: 0.6, side: T.DoubleSide }));
  bell.position.set(0, zgy(19.2), zgz(-25.3));
  g.add(bell);
  scene.add(g);
  return g;
})();
// Bell views: a frame where the wall opens toward the tower (window or light well).
// Bell views (ZONE1.views): the greybox sight lines and labels came out in 0.55.7 (the white lines in Reid's playtest).
for (const [id, room, X, Y, Z] of ZONE1.breakables) {
  const m = new T.Mesh(new T.BoxGeometry(0.6, 0.7, 0.6), new T.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.9 }));
  m.position.copy(zP(X, Y, Z + 0.35));
  (ZONE.rooms[room] || zoneMarkRoot).add(m);
}

// ---- what E does here ----
function zoneNearest() {
  if (!ZONE.inside) return null;
  let best = null, bd = ZONE_REACH;
  const consider = (d, o) => d < bd && ((bd = d), (best = o));
  for (const p of zonePickups) if (!PROG.zone.taken.includes(p.id)) consider(zoneDist(p.X, p.Y, p.Z), { kind: "pickup", p });
  for (const c of zoneControls) consider(zoneDist(c.X, c.Y, c.Z), { kind: "control", c });
  for (const b of ZONE.blockers) {
    if (!zoneBlocking(b) || !["door", "locked"].includes(b.type)) continue;
    const X = (b.a + b.c) / 2, Y = (b.b + b.d) / 2;
    consider(zoneDist(X, Y, b.Z) - 0.2, { kind: "door", b });
  }
  return best;
}
function zoneControlText(c) {
  const done = (id) => ZONE.open.has(id);
  switch (c.kind) {
    case "lever": return done(c.target) ? "" : "Pull the lever";
    case "kick": return done(c.target) ? "" : "Kick the barrier down";
    case "valve": return PROG.zone.p2 >= 2 ? "" : c.id === "P2a" && !PROG.zone.keys.includes("K1") ? "A valve with no handle" : "Turn the valve";
    case "rope": return done(c.target) ? "" : "Ring the bell rope";
    case "column": return PROG.zone.column ? "" : "Push the chipped column";
    case "gaoler": return ""; // the real Gaoler (0.50.0) replaces the stand-in control
    case "bracket": return planted ? "" : "A torch bracket · F to plant your torch here";
    case "panel": return done("10") ? "" : "The wall sounds hollow · strike it";
    default: return "";
  }
}
function zonePrompt() {
  const n = zoneNearest();
  if (!n) return "";
  if (n.kind === "pickup") return "E   ·   " + (n.p.kind === "note" ? "Read" : "Search");
  if (n.kind === "door") return "E   ·   " + (n.b.type === "locked" ? "Unlock the gate" : "Open");
  const t = zoneControlText(n.c);
  return t ? (n.c.kind === "bracket" || n.c.kind === "panel" ? t : "E   ·   " + t) : "";
}
function zoneTake(p) {
  PROG.zone.taken.push(p.id);
  p.m.visible = false;
  if (p.kind === "runes") gainRunes(p.detail, "A cache of runes");
  else if (p.kind === "shard") {
    PROG.zone.shards++;
    announce(`Relic shard ${PROG.zone.shards} of 3.${PROG.zone.shards >= 3 ? " The flask's draught deepens." : ""}`, 4);
  } else if (p.kind === "key") {
    PROG.zone.keys.push(p.id);
    announce(p.detail === "handle" ? "A valve handle, cast in bronze." : "An iron gate key, the bow shaped like a bell.", 4);
  }   saveProgress();
  event("zone take " + p.id);
}
function zoneInteract() {
  const n = zoneNearest();
  if (!n) return false;
  if (n.kind === "pickup") return zoneTake(n.p), true;
  if (n.kind === "door") {
    if (n.b.type === "locked" && !PROG.zone.keys.includes(n.b.ctl)) return announce("Locked. A gate key would fit.", 3), true;
    zoneOpenSaved(n.b.id);
    if (typeof foeDoorOpened === "function") foeDoorOpened(n.b.id); // door guards (foes.js staging)
    return true;
  }
  const c = n.c;
  if (!zoneControlText(c)) return false;
  switch (c.kind) {
    case "lever":
    case "kick":
    case "rope":
      zoneOpenSaved(c.target);
      if (c.kind === "rope") sound(220, 2.4, "sine", 0.06, 218);
      announce(c.kind === "rope" ? "A bell answers somewhere below. A shutter grinds open." : "Something gives way. A path back opens.", 3);
      break;
    case "valve":
      if (c.id === "P2a") {
        if (!PROG.zone.keys.includes("K1")) return announce("The valve's handle is missing.", 3), true;
        PROG.zone.p2 = 1;
        announce("The west valve turns. Water moves behind the wall.", 3);
      } else if (PROG.zone.p2 === 1) {
        PROG.zone.p2 = 2;
        zoneOpenSaved("15");
        zoneOpenSaved("16");
        announce("The cistern drains. Both stair gates lift.", 4);
      } else {
        PROG.zone.p2 = 0;
        announce("The east valve spins free. Nothing. The order is wrong.", 3);
      }
      saveProgress();
      break;
    case "column":
      PROG.zone.column = true;
      saveProgress();
      announce("The column groans, tips, and falls across the gap.", 3);
      break;
    case "gaoler":
      PROG.zone.gaoler = true;
      zoneOpenSaved("27");
      announce("GAOLER FELLED (stand-in). The portcullis lifts.", 4);
      break;
    default:
      return false;
  }
  event("zone " + c.id);
  return true;
}
// Each frame: the torch bracket, the hidden wall, the column's fall, pickups bobbing.
{
  const base = zoneUpdate;
  zoneUpdate = function (dt) {
    base(dt);
    if (!PROG.zone) return;
    // P1: gate 09 stands open while a planted torch burns in the bracket.
    const br = zoneControls.find((c) => c.id === "P1");
    if (br) {
      const lit = planted && Math.hypot(plant.x - br.X, plant.z - zgz(br.Y)) < 1.6 && Math.abs(plant.y - zgy(br.Z)) < 1;
      if (lit) zoneOpen("09", true);
      else zoneClose("09");
    }
    // P3: a swing near the hollow panel breaks the illusion.
    if (attack && !ZONE.open.has("10") && zoneDist(-33, 52, -6.84) < 2.6) zoneOpenSaved("10");
    // P5: the column topples over about a second, then its top is floor.
    if (PROG.zone.column && zoneColumnT < 1) {
      zoneColumnT = Math.min(1, zoneColumnT + dt / 1.1);
      if (zoneColumnT >= 1) {
        ZONE.dyn.add("P5");
        zoneOpen("P5", true);
      }
    }
    if (PROG.zone.column) ZONE.open.add("P5");
    zoneColumn.rotation.z = -(Math.PI / 2) * zoneColumnT * zoneColumnT;
    zoneColumn.position.y = zgy(0) - 1.0 * zoneColumnT;
    for (const c of zoneControls) if (c.arm) c.arm.rotation.x += ((ZONE.open.has(c.target) ? 2.6 : 0.35) - c.arm.rotation.x) * Math.min(1, dt * 6);
    for (const p of zonePickups) {
      p.m.visible = !PROG.zone.taken.includes(p.id);
      p.m.rotation.y += dt * 1.5;
    }
    zoneTower.visible = ZONE.inside; // meshes only: no light in it, so showing it never recompiles shaders
    zoneChapelCull();
    zoneMarkRoot.visible = ZONE.inside;
  };
}

// Deep in the zone the chapel is not drawn (0.46.2): it was the zone's lag (its ~300k triangles in the main and
// shadow passes, and the half-res moon shafts, every frame). Lights are never hidden (that would recompile every
// shader); the moon's shadow map just stops updating. It shows again from room 9, before the stair.
let zoneChapelSet = null, zoneChapelHidden = false;
function zoneChapelCull() {
  const hide = ZONE.inside && ZONE.room !== 9 && ZONE.room !== 10 && ZONE.room !== 0;
  if (hide === zoneChapelHidden) return;
  if (!zoneChapelSet) {
    zoneChapelSet = [];
    const hasLight = (o) => { let l = false; o.traverse((c) => (l = l || c.isLight)); return l; };
    const take = (o) => {
      if (o.isLight || o.isCamera || o === zoneRoot || o === zoneTower || o === knight.rig || o === torch) return; // the torch travels with him (0.48.2: it was hidden at spawn)
      if (!hasLight(o)) return zoneChapelSet.push(o);
      for (const c of o.children) take(c);
    };
    for (const o of scene.children) {
      const p = o.getWorldPosition(new T.Vector3());
      if (o === knight.rig || o === torch || (p.z > ZONE_EDGE && o !== root)) continue; // zone fires and flames stay
      take(o);
    }
  }
  zoneChapelHidden = hide;
  for (const o of zoneChapelSet) {
    if (hide) (o.userData.zoneWas = o.visible), (o.visible = false);
    else o.visible = o.userData.zoneWas ?? true; // what it was (the rough shell stays hidden, and so on)
  }
  scene.traverse((o) => o.isDirectionalLight && o.castShadow && (o.shadow.autoUpdate = !hide));
}
{
  const shafts = shaftsRender;
  shaftsRender = function () {
    if (!zoneChapelHidden) shafts();
  };
}
