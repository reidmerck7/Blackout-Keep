/* Systems slice (0.40.0): runes, levels, the four stats, heal flasks, the rune drop and the save.
   Design bible 1 (docs/design/dungeon-and-bosses.md) sections 4, 6 and 7; plan in project files systems/plan.md.
   The campfire itself (rest, levelling menu, sitting) is in rest.js and world/campfire.js. */
const PROG = {
  level: 1,
  stats: { vigor: 0, endurance: 0, might: 0, guard: 0 },
  runes: 0,
  flasks: 2,
  drop: null, // { runes, x, z }: runes left where the officer fell (boss deaths: at the arena door)
  taken: [], // rune finds already picked up
  deaths: 0,
  ivenPaid: false, // Iven's reward, once per watch (Replay the watch resets it)
};
// What one point in a stat buys (about 5-6% per level, as in the bible).
const STAT = { vigor: 6, endurance: 5, might: 0.05, guard: 0.04 };
const STAT_NAMES = { vigor: "Vigor", endurance: "Endurance", might: "Might", guard: "Guard" };
const RUNES = { iven: 800, doorX: 0, doorZ: 7.4, touch: 0.95 };
// Runes found lying in the world (E to take). The watchman's purse gives the loop stakes before Iven.
const RUNE_FINDS = [{ id: "stair-purse", x: 1.9, z: 11.6, runes: 300, name: "A fallen watchman’s purse" }];
const levelCost = (L) => Math.round(100 * Math.pow(1.2, L - 1));
const maxHp = (s = PROG.stats) => 100 + STAT.vigor * s.vigor;
const maxStamina = (s = PROG.stats) => 100 + STAT.endurance * s.endurance;
const mightMul = (s = PROG.stats) => 1 + STAT.might * s.might;
const guardMul = (s = PROG.stats) => Math.pow(1 - STAT.guard, s.guard);
// Level scaling (0.52.0, design bible 4): Iven is tuned for level 7, the level a first pass through zone 1 reaches.
// His guard grows by a typical level-7 build's Might and his blows by its Guard and Vigor (2 Might, 2 Vigor,
// 1 Guard, 1 Endurance), so he plays the same at level 7 as he did against the fresh officer Reid balanced him on.
// Under level 7 each missing level costs +4% damage taken and -3% dealt (at most 8 levels); over it the stats
// carry you. Elian at the pipe (elian.js) adds 20% to his guard: she buys two openings.
const IVEN_LEVEL = { rec: 7, base: 125, build: { vigor: 2, endurance: 1, might: 2, guard: 1 }, taken: 0.04, dealt: 0.03, cap: 8 };
const ivenUnder = () => Math.min(IVEN_LEVEL.cap, Math.max(0, IVEN_LEVEL.rec - PROG.level));
const ivenMaxGuard = () => IVEN_LEVEL.base * mightMul(IVEN_LEVEL.build) * (typeof elianAtFight === "function" && elianAtFight() ? 1.2 : 1);
const ivenHitMul = () => (maxHp(IVEN_LEVEL.build) / 100 / guardMul(IVEN_LEVEL.build)) * (1 + IVEN_LEVEL.taken * ivenUnder());
const ivenDealtMul = () => 1 - IVEN_LEVEL.dealt * ivenUnder();
// 2 at the start, +1 at level 3, 6, 9, 12, 15 and 18.
const flaskMax = (L = PROG.level) => 2 + Math.min(6, Math.floor(L / 3));

const SAVE_KEY = "blackoutKeep.save";
function saveProgress() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, level: PROG.level, stats: PROG.stats, runes: PROG.runes,
      flasks: PROG.flasks, campfire: PROG.fire || "", drop: PROG.drop, taken: PROG.taken, deaths: PROG.deaths, zone: PROG.zone }));
  } catch (e) {}
}
function hasSave() {
  try {
    return !!localStorage.getItem(SAVE_KEY);
  } catch (e) {
    return false;
  }
}
function loadProgress() {
  let s = null;
  try {
    s = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
  } catch (e) {}
  if (!s || s.v !== 1) return false;
  Object.assign(PROG, { level: s.level || 1, runes: s.runes || 0, flasks: s.flasks ?? 2, drop: s.drop || null,
    taken: s.taken || [], deaths: s.deaths || 0, ivenPaid: false, fire: s.campfire && s.campfire !== "stair" ? s.campfire : "",
    zone: Object.assign(newZoneProgress(), s.zone) });
  zoneLoadState();
  PROG.stats = Object.assign({ vigor: 0, endurance: 0, might: 0, guard: 0 }, s.stats);
  return true;
}
function newProgress() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (e) {}
  Object.assign(PROG, { level: 1, stats: { vigor: 0, endurance: 0, might: 0, guard: 0 }, runes: 0, flasks: 2,
    drop: null, taken: [], deaths: 0, ivenPaid: false, fire: "", zone: newZoneProgress() });
  zoneLoadState();
}
// ?runes=N gives N runes once per page load (testing).
let testRunesGiven = false;
function testRunes() {
  const n = Number(new URLSearchParams(location.search).get("runes"));
  if (!testRunesGiven && n > 0) gainRunes(n, "Test runes");
  testRunesGiven = true;
}

// The HUD counter counts up to the new total and shows what came in.
let runeShown = 0,
  runeGainEnd = 0;
function gainRunes(n, label = "") {
  if (n <= 0) return;
  PROG.runes += n;
  el("runeGain").textContent = `+${n}${label ? "  ·  " + label : ""}`;
  el("runeGain").style.opacity = 1;
  runeGainEnd = clock + 3;
  sfxRunes();
  saveProgress();
}
function sfxRunes() {
  if (!audioCtx) return;
  sound(660, 0.5, "sine", 0.05, 990);
  sound(990, 0.7, "sine", 0.03, 1320);
}

// Death (design bible 6): what he carried drops; a drop still lying there is lost for good.
// Boss deaths drop at the arena door (falls and traps would use the last safe floor).
function progressDeath() {
  const lost = PROG.drop ? PROG.drop.runes : 0;
  // In zone 1 the runes lie where he fell (bible: recoverable by touch); in the chapel, at its door.
  const inZone = typeof ZONE !== "undefined" && ZONE.inside;
  PROG.drop = PROG.runes > 0 ? (inZone ? { runes: PROG.runes, x: player.x, z: player.z, y: player.y } : { runes: PROG.runes, x: RUNES.doorX, z: RUNES.doorZ }) : null;
  PROG.runes = 0;
  runeShown = 0;
  PROG.deaths++;
  PROG.lostLast = lost;
  saveProgress();
  event(lost ? "runes lost " + lost : "runes dropped " + (PROG.drop ? PROG.drop.runes : 0));
}
function recoverDrop() {
  const d = PROG.drop;
  PROG.drop = null;
  gainRunes(d.runes, "Recovered");
  event("runes recovered " + d.runes);
}

// The marker for dropped runes, and the glimmers of rune finds: soft gold sprites, no lights (a light
// added or removed would recompile every lit material).
const runeGlow = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d"),
    r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,236,170,1)");
  r.addColorStop(0.25, "rgba(255,196,90,0.7)");
  r.addColorStop(1, "rgba(255,160,40,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
})();
function runeMarker(scale) {
  const g = new T.Group();
  for (let i = 0; i < 4; i++) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: runeGlow, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    s.scale.setScalar(scale * (i ? 0.2 : 1));
    g.add(s);
  }
  // A faint column of light over it, so it reads from across the room.
  const beam = new T.Sprite(new T.SpriteMaterial({ map: runeGlow, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.35 }));
  beam.scale.set(scale * 0.35, scale * 2.6, 1);
  beam.position.y = scale * 1.1;
  beam.userData.beam = true;
  g.add(beam);
  g.visible = false;
  scene.add(g);
  return g;
}
const dropMarker = runeMarker(1.4),
  findMarkers = RUNE_FINDS.map(() => runeMarker(0.45));
function animateMarker(g, x, z, t) {
  const y = floorHeight(z, x);
  g.position.set(x, y, z);
  g.children.forEach((s, i) => {
    if (s.userData.beam) return (s.material.opacity = 0.28 + 0.08 * Math.sin(t * 1.7));
    if (!i) {
      s.position.y = 0.35 + 0.03 * Math.sin(t * 2.1);
      s.material.opacity = 0.75 + 0.2 * Math.sin(t * 3.3);
      return;
    }
    const a = t * 0.9 + i * 2.1, u = (t * 0.35 + i / 3) % 1;
    s.position.set(0.22 * Math.cos(a), 0.12 + 0.9 * u, 0.22 * Math.sin(a)); // motes drifting up
    s.material.opacity = Math.sin(Math.PI * u);
  });
}
function nearFind() {
  return RUNE_FINDS.find((f) => !PROG.taken.includes(f.id) && Math.hypot(player.x - f.x, player.z - f.z) < 1.4);
}
// Called every frame (update): touch recovery and markers.
function progressUpdate(dt) {
  const d = PROG.drop;
  dropMarker.visible = !!d;
  if (d) {
    animateMarker(dropMarker, d.x, d.z, clock);
    if (d.y !== undefined) dropMarker.position.y = d.y;
    if (hp > 0 && Math.hypot(player.x - d.x, player.z - d.z) < RUNES.touch && (d.y === undefined || Math.abs(player.y - d.y) < 1.5)) recoverDrop();
  }
  RUNE_FINDS.forEach((f, i) => {
    findMarkers[i].visible = !PROG.taken.includes(f.id);
    if (findMarkers[i].visible) animateMarker(findMarkers[i], f.x, f.z, clock + i);
  });
}
// E: returns true when it picked something up.
function progressInteract() {
  const f = nearFind();
  if (!f) return false;
  PROG.taken.push(f.id);
  gainRunes(f.runes, f.name);
  event("find " + f.id);
  return true;
}
function progressPrompt() {
  return nearFind() ? "E   ·   Search" : "";
}
function updateProgressHud() {
  runeShown = runeShown < PROG.runes ? Math.min(PROG.runes, runeShown + Math.max(1, (PROG.runes - runeShown) * 0.08)) : PROG.runes;
  el("runeCount").textContent = Math.round(runeShown);
  if (clock > runeGainEnd) el("runeGain").style.opacity = 0;
  el("flaskCount").textContent = PROG.flasks;
  el("flaskHud").classList.toggle("empty", PROG.flasks <= 0);
}

// Heal flask (design bible 7): R. 40% of max health, about 1.4 s, slow and open. The charge is spent when
// he starts; a hit before the swallow spills it.
const FLASK = { time: 1.4, gulp: 0.78, heal: 0.4, walk: 0.8 };
let drinkAct = null;
function drinkFlask() {
  if (mode !== "play" || drinkAct || roll > 0 || attack || torchAct || shieldAct || knockActive() || hurt > 0 || restActive()) return;
  if (phase === "ending") return;
  if (PROG.flasks <= 0) {
    announce("The flask is empty. Rest at a fire to refill it.", 2);
    return;
  }
  PROG.flasks--;
  drinkAct = { t: 0, healed: false };
  event("flask");
}
function advanceDrink(dt) {
  if (!drinkAct) return;
  drinkAct.t += dt;
  if (!drinkAct.healed && drinkAct.t >= FLASK.gulp) {
    drinkAct.healed = true;
    hp = Math.min(maxHp(), hp + FLASK.heal * maxHp());
    sound(220, 0.25, "sine", 0.05, 160);
  }
  if (drinkAct.t >= FLASK.time) drinkAct = null;
}
function spillDrink() {
  if (drinkAct && !drinkAct.healed) event("flask spilled");
  drinkAct = null;
}
