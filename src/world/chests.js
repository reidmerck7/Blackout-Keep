/* Chests and the two throwables (0.52.0; plan: project files lore/zone1-draft-plan.md).
   The greybox glints (rune caches, relic shards, keys) became the watch's iron-bound strongboxes. Reid: "they need
   to be up against something. I don't want to see a chest just sitting in the open". So each one is snapped at
   load to the nearest spot with a wall (or a heavy prop) right behind it, flat floor under all four feet, a metre
   clear in front, and nothing it would block: doorways, enemy posts, crew lamps, written pieces, controls, fires.
   E opens it (the lid swings back, the find is announced) and that's saved with the zone (PROG.zone.taken, the
   same ids as the old glints, so the sleeper by F1 still wakes when it's opened).
   The finds: runes (the greybox amounts x0.55, with the fodder's yields, so a first pass reaches Iven near level 7),
   the shards and keys as before, and two consumables, kept in PROG.zone.items:
     1  Ember jar (max 5): thrown in an arc at the locked target, or 7 m ahead. Bursts into flame (22 x Might to
        everything within 1.8 m) and leaves a burning patch for 3.5 s (7 a second inside it).
     2  Ward resin (max 5): rubbed into the coat. 20 s of 25% less damage taken (sword.js injure). */
const CHEST = {
  reach: 1.5, back: 0.58, propBack: 0.31, w: 0.9, d: 0.56, h: 0.44, clear: 1.1, search: 7,
  jar: { max: 5, dmg: 22, r: 1.8, patch: 3.5, patchR: 1.3, burn: 7, iven: 10, ivenBurn: 2 },
  ward: { max: 5, time: 20, mul: 0.75 },
};
// What each holds. Runes are the old cache x0.55 (rounded to 5). L5 is new: the lower cistern (Reid: "that room
// should have more in it").
const CHEST_LOOT = {
  F1: { runes: 30, jar: 1 }, R1b: { runes: 15 }, R2c: { runes: 15, ward: 1 }, R3: { runes: 45, jar: 2 },
  S4: { ward: 1 }, R4s: { runes: 15 }, K1: { jar: 1 }, S5: { jar: 1 }, R5: { runes: 80, ward: 1, cup: 1 },
  L5: { runes: 35, jar: 2, ward: 1 }, K2: {}, S6: { jar: 1 }, R7: { runes: 65, jar: 2 }, R7b: { runes: 35 },
  R9: { runes: 55, ward: 1 }, R9b: { runes: 20, jar: 1 },
};
// Fodder yields with the chests' (0.52.0 rune tuning): about 0.5x, see docs/STATUS.md for the route tally.
for (const [k, v] of Object.entries({ W: 15, C: 10, T: 22, G: 125 })) if (typeof FOE_TYPES !== "undefined" && FOE_TYPES[k]) FOE_TYPES[k].runes = v;
if (typeof RUNE_FINDS !== "undefined") for (const f of RUNE_FINDS) if (f.id === "stair-purse") f.runes = 150;

// ---- placement ----
function chestFloorZ(X, Y, Zref) {
  const s = zonePick(X, Y, Zref + 0.5);
  return s && !s.stair ? s.Z : null;
}
function chestSegs(Z) {
  return zoneSegs.filter((s) => !s.well && !s.outer && s.z0 <= Z + 0.3 && s.z1 >= Z + 0.9);
}
function chestAvoid(X, Y, Z) {
  const near = (x, y, z, r) => Math.hypot(X - x, Y - y) < r && Math.abs(Z - z) < 2;
  for (const o of ZONE1.openings) if (near(o[3], o[4], o[5], o[6] / 2 + 1.3)) return true;
  for (const e of ZONE1.enemies) if (near(e[3], e[4], e[5], 1.4)) return true;
  for (const s of ZONE1.staging) if (near(s[3], s[4], s[5], 1.4)) return true;
  for (const c of ZONE1.controls) if (near(c[2], c[3], c[4], 1.6)) return true;
  for (const f of ZONE1.fires) if (near(f[2], f[3], f[4], 2.6)) return true;
  for (const v of ZONE1.breakables) if (near(v[2], v[3], v[4], 1.0)) return true;
  if (typeof LORE_PIECES !== "undefined") for (const p of LORE_PIECES) if (near(p.X, p.Y, p.Z, 1.4)) return true;
  if (typeof LORE_LAMPS !== "undefined") for (const p of LORE_LAMPS) if (near(p.X, p.Y, p.Z, 2.0)) return true;
  for (const c of CHESTS) if (near(c.X, c.Y, c.Z, 2.0)) return true;
  return false;
}
// The chest's footprint corners (and a point a metre out in front), for a back on wall line s facing n.
function chestFoot(X, Y, nx, ny) {
  const tx = -ny, ty = nx, hw = CHEST.w / 2 + 0.04, hd = CHEST.d / 2 + 0.04;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [X + tx * hw * a + nx * hd * b, Y + ty * hw * a + ny * hd * b]);
}
function chestSpot(X0, Y0, Z0, room, reach = CHEST.search) {
  let best = null;
  const tryAt = (px, py, nx, ny, off, Zf, segs) => {
    const X = px + nx * off, Y = py + ny * off;
    const Z = chestFloorZ(X, Y, Zf), here = zonePick(X, Y, Zf + 0.5);
    if (Z === null || Math.abs(Z - Zf) > 0.05 || here.room !== room) return; // its own room, never through a wall
    const foot = chestFoot(X, Y, nx, ny), front = [X + nx * (CHEST.d / 2 + CHEST.clear), Y + ny * (CHEST.d / 2 + CHEST.clear)];
    for (const [x, y] of foot.concat([front])) if (chestFloorZ(x, y, Z) !== Z) return;
    for (let i = 0; i < 4; i++) {
      const [a, b] = foot[i], [c, d] = foot[(i + 1) % 4];
      if (zoneCrosses(a, b, c, d, segs)) return;
    }
    if (zoneCrosses(X, Y, front[0], front[1], segs)) return;
    for (const [x, y] of foot) if (zoneCrosses(X, Y, x, y, segs)) return;
    if (chestAvoid(X, Y, Z)) return;
    // reachable from where the glint was: same floor, and no wall between
    if (Math.abs(Z - Z0) < 0.2 && zoneCrosses(X0, Y0, X, Y, segs)) return;
    const score = Math.hypot(X - X0, Y - Y0) + 3 * Math.abs(Z - Z0);
    if (!best || score < best.score) best = { X, Y, Z, yaw: Math.atan2(nx, ny), nx, ny, score };
  };
  // Floors to try: the glint's own, or (on a stair) its room's floors within a storey and a half.
  const floors = new Set([Z0]);
  for (const p of ZONE1.plates) if (p[0] === room && Math.abs(p[1] - Z0) < 10.5) floors.add(p[1]);
  for (const Zf of floors) {
    const segs = chestSegs(Zf);
    for (const s of segs) {
      const ex = s.c - s.a, ey = s.d - s.b, L = Math.hypot(ex, ey);
      if (L < CHEST.w + 0.3) continue;
      const ux = ex / L, uy = ey / L;
      // distance from the glint to the segment
      const t0 = clamp(((X0 - s.a) * ux + (Y0 - s.b) * uy), 0, L);
      if (Math.hypot(s.a + ux * t0 - X0, s.b + uy * t0 - Y0) > reach) continue;
      const off = s.prop ? CHEST.propBack : CHEST.back;
      for (let t = CHEST.w / 2 + 0.15; t <= L - CHEST.w / 2 - 0.15; t += 0.25)
        for (const sg of [1, -1]) tryAt(s.a + ux * t, s.b + uy * t, -uy * sg, ux * sg, off, Zf, segs);
    }
  }
  return best;
}

// ---- build ----
const CHESTS = [];
const chestRoot = new T.Group();
zoneRoot.add(chestRoot);
{
  const rows = ZONE1.pickups.filter((r) => ["runes", "shard", "key"].includes(r[1])).map((r) => r.slice(0, 7));
  rows.push(["L5", "runes", 5, 10, 47, -13.68, 0]); // the lower cistern (0.52.0)
  for (const [id, kind, room, X0, Y0, Z0] of rows) {
    const s = chestSpot(X0, Y0, Z0, room) || chestSpot(X0, Y0, Z0, room, 14); // a glint mid-stair looks further
    if (!s) {
      console.warn("chest: no wall spot near", id);
      continue;
    }
    const g = new T.Group(), lidPivot = new T.Group();
    g.position.set(s.X, zgy(s.Z), zgz(s.Y));
    g.rotation.y = s.yaw;
    lidPivot.position.set(0, CHEST.h, -CHEST.d / 2);
    g.add(lidPivot);
    (ZONE.rooms[room] || chestRoot).add(g);
    const C = { id, kind, room, X: s.X, Y: s.Y, Z: s.Z, nx: s.nx, ny: s.ny, g, lidPivot, open: 0, built: false, loot: CHEST_LOOT[id] || {} };
    CHESTS.push(C);
    // Solid: four short walls, knee high, like the art pass's prop blocks.
    const foot = chestFoot(s.X, s.Y, s.nx, s.ny);
    for (let i = 0; i < 4; i++) {
      const [a, b] = foot[i], [c, d] = foot[(i + 1) % 4];
      zoneSegs.push({ a, b, c, d, z0: s.Z - 0.2, z1: s.Z + CHEST.h + 0.1, prop: true, chest: id });
    }
  }
  // The old glints go (zone-interact.js): chests carry their finds now.
  for (let i = zonePickups.length - 1; i >= 0; i--) {
    const p = zonePickups[i];
    if (CHESTS.some((c) => c.id === p.id)) p.m.parent && p.m.parent.remove(p.m), zonePickups.splice(i, 1);
  }
}
function chestBuildModels() {
  if (!ZONE_MECH.ready || !ZONE_MECH.src || !ZONE_MECH.src.chest_base) return;
  for (const C of CHESTS) {
    if (C.built) continue;
    C.built = true;
    const base = ZONE_MECH.src.chest_base.clone(), lid = ZONE_MECH.src.chest_lid.clone();
    base.position.set(0, 0, 0);
    lid.position.set(0, 0, 0);
    C.g.add(base);
    C.lidPivot.add(lid);
  }
}

// ---- open ----
const chestTaken = (C) => !!(PROG.zone && PROG.zone.taken.includes(C.id));
function chestNearest() {
  if (!ZONE.inside || !PROG.zone) return null;
  let best = null, bd = CHEST.reach;
  for (const C of CHESTS) {
    if (chestTaken(C)) continue;
    const fx = C.X + C.nx * 0.75, fy = C.Y + C.ny * 0.75;
    const d = Math.hypot(player.x - fx, player.z - zgz(fy)) + 2 * Math.max(0, Math.abs(player.y - zgy(C.Z)) - 0.6);
    if (d < bd) (bd = d), (best = C);
  }
  return best;
}
function chestPrompt() {
  return chestNearest() ? "E   ·   Open" : "";
}
function chestOpen(C) {
  PROG.zone.taken.push(C.id);
  const L = C.loot, said = [];
  PROG.zone.items = PROG.zone.items || { jar: 0, ward: 0 };
  if (C.kind === "shard") {
    PROG.zone.shards++;
    said.push(`Relic shard ${PROG.zone.shards} of 3`);
  } else if (C.kind === "key") {
    PROG.zone.keys.push(C.id);
    said.push(C.id === "K1" ? "A bronze valve handle" : "An iron gate key, the bow shaped like a bell");
  }
  if (L.jar) {
    const n = Math.min(L.jar, CHEST.jar.max - PROG.zone.items.jar);
    PROG.zone.items.jar += n;
    said.push(n > 0 ? `Ember jar${L.jar > 1 ? " x" + L.jar : ""} (1 to throw)` : "Ember jars (you can't carry more)");
  }
  if (L.ward) {
    const n = Math.min(L.ward, CHEST.ward.max - PROG.zone.items.ward);
    PROG.zone.items.ward += n;
    said.push(n > 0 ? "Ward resin (2 to rub in)" : "Ward resin (you can't carry more)");
  }
  if (L.cup && typeof elianState === "function") {
    const E = elianState();
    E.cup = Math.max(E.cup, 1);
    said.push("A tin cup, a second wire loop by the handle");
  }
  if (L.runes) gainRunes(L.runes, "A watch strongbox");
  if (said.length) announce(said.join("  ·  ") + ".", 4);
  sound(140, 0.5, "triangle", 0.05, 90);
  sfxNoise({ type: "bandpass", f0: 700, f1: 300, q: 3, dur: 0.5, gain: 0.08 });
  saveProgress();
  event("zone take " + C.id);
}

// ---- the throwables ----
const ITEMS = { jars: [], patches: [], ward: 0 };
const wardActive = () => ITEMS.ward > 0;
const jarMat = new T.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.8, emissive: 0xff6020, emissiveIntensity: 0.25 });
const jarGeo = new T.SphereGeometry(0.09, 10, 8);
function itemBlocked() {
  return mode !== "play" || roll > 0 || attack || torchAct || shieldAct || drinkAct || hurt > 0 || knockActive() || restActive() || phase === "ending";
}
function throwJar() {
  const I = PROG.zone && PROG.zone.items;
  if (!I || I.jar <= 0) return announce("No ember jars.", 1.5);
  if (itemBlocked()) return;
  I.jar--;
  saveProgress();
  const yaw = knight.rig.rotation.y, start = player.clone().add(vec(Math.sin(yaw) * 0.4, 1.55, Math.cos(yaw) * 0.4));
  let target = null;
  if (typeof foeLock !== "undefined" && foeLock && foeLock.state !== "dead") target = foeLock.p.clone().add(vec(0, 0.6, 0));
  else if (phase === "duel" && typeof locked !== "undefined" && locked) target = keeper.clone().add(vec(0, 1, 0));
  else target = player.clone().add(vec(Math.sin(yaw) * 7, 0.2, Math.cos(yaw) * 7));
  const T_ = clamp(start.distanceTo(target) / 10, 0.35, 0.9), g = 9.8;
  const v = target.clone().sub(start).divideScalar(T_);
  v.y += (g * T_) / 2;
  const m = new T.Mesh(jarGeo, jarMat);
  m.position.copy(start);
  scene.add(m);
  ITEMS.jars.push({ m, v, t: 0 });
  sound(300, 0.2, "triangle", 0.03, 180);
  event("ember jar");
}
function rubWard() {
  const I = PROG.zone && PROG.zone.items;
  if (!I || I.ward <= 0) return announce("No ward resin.", 1.5);
  if (itemBlocked()) return;
  I.ward--;
  saveProgress();
  ITEMS.ward = CHEST.ward.time;
  announce("Ward resin, rubbed into the coat. Blows land softer.", 2.5);
  sfxNoise({ type: "lowpass", f0: 1200, f1: 400, dur: 0.6, gain: 0.07 });
  event("ward resin");
}
function jarHurt(pos, r, dmg, ivenDmg) {
  if (typeof FOES !== "undefined")
    for (const e of FOES) {
      if (e.state === "dead" || e.state === "perched" || e.state === "hidden" || e.p.distanceTo(pos) > r + 0.4) continue;
      e.hp -= dmg;
      if (e.hp <= 0) foeDie(e);
      else if (e.state !== "fight" && e.state !== "attack" && e.state !== "stagger") foeWake(e);
      e.lastSeen = elapsed;
    }
  if (phase === "duel" && typeof keeper !== "undefined" && flatDist(keeper, pos) < r + 0.6 && guard > 0) {
    guard = Math.max(0, guard - ivenDmg);
    if (guard <= 0) knockOutIven();
  }
}
function jarBurst(pos) {
  flameBurst(pos, 1.3);
  sfxNoise({ type: "lowpass", f0: 2400, f1: 200, dur: 0.9, gain: 0.22 });
  sound(90, 0.5, "sawtooth", 0.04, 50);
  jarHurt(pos, CHEST.jar.r, CHEST.jar.dmg * mightMul(), CHEST.jar.iven);
  const floor = pos.clone();
  floor.y = floorHeight(pos.z, pos.x, pos.y + 0.3);
  ITEMS.patches.push({ p: floor, t: CHEST.jar.patch, tick: 0 });
}
function itemsUpdate(dt) {
  if (ITEMS.ward > 0) ITEMS.ward = Math.max(0, ITEMS.ward - dt);
  for (let i = ITEMS.jars.length - 1; i >= 0; i--) {
    const J = ITEMS.jars[i], prev = J.m.position.clone();
    J.t += dt;
    J.v.y -= 9.8 * dt;
    J.m.position.addScaledVector(J.v, dt);
    J.m.rotation.x += dt * 9;
    const p = J.m.position;
    let hit = J.t > 3 || p.y < floorHeight(p.z, p.x, prev.y + 0.3) + 0.05;
    if (!hit && ZONE.inside) hit = zoneCrosses(prev.x, prev.z - ZONE.oy, p.x, p.z - ZONE.oy, zoneSegsFor(p.y - ZONE.oz - 1));
    if (!hit && typeof FOES !== "undefined")
      hit = FOES.some((e) => e.state !== "dead" && flatDist(e.p, p) < e.D.r + 0.15 && p.y > e.p.y && p.y < e.p.y + (e.D.low ? 1.0 : 1.9));
    if (!hit && phase === "duel" && typeof keeper !== "undefined") hit = flatDist(keeper, p) < 0.9 && p.y < keeper.y + 2.6;
    if (hit) {
      scene.remove(J.m);
      ITEMS.jars.splice(i, 1);
      jarBurst(prev);
    }
  }
  for (let i = ITEMS.patches.length - 1; i >= 0; i--) {
    const P = ITEMS.patches[i];
    P.t -= dt;
    flamePatch(P.p, CHEST.jar.patchR, dt, 26);
    if ((P.tick -= dt) <= 0) {
      P.tick = 0.5;
      jarHurt(P.p, CHEST.jar.patchR, CHEST.jar.burn * 0.5, CHEST.jar.ivenBurn * 0.5);
    }
    if (P.t <= 0) ITEMS.patches.splice(i, 1);
  }
  // HUD
  const I = PROG.zone && PROG.zone.items, hud = itemHud();
  const jar = I ? I.jar : 0, ward = I ? I.ward : 0;
  hud.style.display = jar || ward || ITEMS.ward > 0 ? "flex" : "none";
  hud.children[0].style.display = jar ? "" : "none";
  hud.children[0].lastChild.textContent = jar;
  hud.children[1].style.display = ward || ITEMS.ward > 0 ? "" : "none";
  hud.children[1].lastChild.textContent = ITEMS.ward > 0 ? ward + "  ·  " + Math.ceil(ITEMS.ward) + "s" : ward;
}
let itemHudEl = null;
function itemHud() {
  if (itemHudEl) return itemHudEl;
  const d = (itemHudEl = document.createElement("div"));
  d.id = "itemHud";
  d.style.cssText = "position:absolute;left:3.5vw;bottom:calc(5vh + 42px);display:none;gap:16px;font:16px Georgia;color:#f1dfb8;pointer-events:none";
  d.innerHTML =
    '<span title="Ember jar · 1 to throw"><i style="display:inline-block;width:12px;height:12px;border-radius:50%;background:#c05a20;box-shadow:0 0 8px #ff7020;margin-right:6px"></i>1 · <b></b></span>' +
    '<span title="Ward resin · 2 to rub in"><i style="display:inline-block;width:12px;height:12px;border-radius:3px;background:#b08a40;box-shadow:0 0 6px #e0b050;margin-right:6px"></i>2 · <b></b></span>';
  (el("flaskHud").parentNode || document.body).appendChild(d);
  return d;
}
addEventListener("keydown", (e) => {
  if (e.repeat || mode !== "play" || e.target.matches?.("select,input")) return;
  if (e.code === "Digit1") throwJar();
  else if (e.code === "Digit2") rubWard();
});

// ---- hooks: the E prompt, the save, each frame ----
{
  const basePrompt = zonePrompt,
    baseInteract = zoneInteract,
    baseLoad = zoneLoadState,
    baseUpdate = zoneUpdate;
  zonePrompt = function () {
    return chestPrompt() || basePrompt();
  };
  zoneInteract = function () {
    const C = chestNearest();
    if (C) return chestOpen(C), true;
    return baseInteract();
  };
  zoneLoadState = function () {
    baseLoad();
    PROG.zone.items = PROG.zone.items || { jar: 0, ward: 0 };
    ITEMS.ward = 0;
  };
  zoneUpdate = function (dt) {
    baseUpdate(dt);
    chestBuildModels();
    for (const C of CHESTS) {
      const want = chestTaken(C) ? 1 : 0;
      C.open += (want - C.open) * Math.min(1, dt * 5);
      C.lidPivot.rotation.x = -1.9 * C.open;
    }
  };
}
