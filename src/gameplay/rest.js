/* Resting at the campfire (0.40.0; 0.40.2 after Reid: "scrap the walk ... and the sit and stand animation ...
   a quick transition screen that covers it", Elden Ring style). E at the fire: the transition screen fades
   up over the game, everything is restored behind it (health, flasks, breakables, the respawn point), and
   it fades away onto a still view of him seated on the log by the fire (0.40.3), with the rest menu. Leaving shows the same
   screen, and he is back exactly where he stood when he rested, facing the same way.
   Levelling happens only here (design bible 4). Music: the rest track (the chapel theme) is the placeholder. */
const REST = { fadeIn: 0.35, hold: 1.25, fadeOut: 0.45, leaveHold: 0.8, reach: 1.9 };
let restAct = null; // { stage: "in" | "menu" | "out", t, from: { x, z, yaw, cameraYaw, pitch } }
const restActive = () => !!restAct;
// The nearest fire in reach (same floor) becomes CAMPFIRE, the one rested at and respawned at (0.46.0).
function nearCampfire() {
  const F = CAMPFIRES.find((f) => Math.hypot(player.x - f.x, player.z - f.z) < REST.reach && Math.abs(player.y - f.y) < 1.2);
  if (F && !restAct) CAMPFIRE = F;
  return !!F;
}
function restPrompt() {
  return nearCampfire() && !restAct ? "E   ·   Rest at the fire" : "";
}
// Lines for the transition screen, like Elden Ring's loading tips: how the systems work, in the keep's voice.
const REST_TIPS = [
  "Runes left where you fell wait at the chapel door. Fall again before you reach them, and they are gone.",
  "Levels are bought with runes, and only at a fire. Each costs more than the last.",
  "A flask mends four tenths of you. Drink where the blow cannot reach: a hit before the swallow spills it.",
  "Every third level, the fire teaches the flask to hold one draught more.",
  "Vigor to endure, Endurance to keep moving, Might to cut deeper, Guard to turn the blow.",
  "Resting rekindles the keep: what you broke stands again.",
  "A planted torch frees the sword hand. The light stays where you leave it.",
];
let restTip = Math.floor(Math.random() * REST_TIPS.length);
function showVeil(title) {
  restTip = (restTip + 1) % REST_TIPS.length;
  el("veilTitle").textContent = title;
  el("veilTip").textContent = REST_TIPS[restTip];
  el("restVeil").hidden = false;
  el("restVeil").style.transitionDuration = REST.fadeIn + "s";
  requestAnimationFrame(() => el("restVeil").classList.add("shown"));
}
function hideVeil() {
  el("restVeil").style.transitionDuration = REST.fadeOut + "s";
  el("restVeil").classList.remove("shown");
}
function startRest() {
  if (mode !== "play" || restAct || roll > 0 || attack || torchAct || shieldAct || drinkAct || knockActive()) return false;
  if (phase === "duel") {
    announce("You cannot rest while Iven hunts you.", 2);
    return true;
  }
  if (typeof foeFighting !== "undefined" && FOES.some((e) => e.active && (e.state === "fight" || e.state === "attack") && flatDist(e.p, player) < 20)) {
    announce("You cannot rest with enemies near.", 2);
    return true;
  }
  PROG.fire = CAMPFIRE.id;
  restAct = { stage: "in", t: 0, restored: false,
    from: { x: player.x, z: player.z, yaw: knight.rig.rotation.y, cameraYaw, pitch } };
  locked = false;
  travelVelocity.set(0, 0, 0);
  mode = "rest";
  keys.clear();
  noticeEnd = 0; // clear any hint off the rest view
  el("hint").style.opacity = 0;
  showVeil("Campfire");
  if (!scoreSting("ember-kindle")) sound(196, 1.6, "sine", 0.05, 294);
  event("rest");
  return true;
}
// How seated he is (officer-rest.js): on the log from the moment the screen covers until it covers again.
function restSitAmount() {
  const R = restAct;
  if (!R) return 0;
  return (R.stage === "in" && R.restored) || R.stage === "menu" || (R.stage === "out" && !R.back) ? 1 : 0;
}
// Called from frame() while mode is "rest" (main.js).
function advanceRest(dt) {
  const R = restAct;
  if (!R) return;
  R.t += dt;
  if (R.stage === "in") {
    if (!R.restored && R.t >= REST.fadeIn) {
      // Behind the screen: everything comes back (design bible 6: enemies respawn; here the breakables).
      R.restored = true;
      hp = maxHp();
      stamina = maxStamina();
      PROG.flasks = flaskMax();
      if (typeof resetBreakables !== "undefined") resetBreakables();
      if (typeof foesReset !== "undefined") foesReset(); // the zone's enemies stand again (foes.js)
      saveProgress();
      // He is seated on the log when the screen lifts (officer-rest.js), facing the fire.
      player.set(CAMPFIRE.seat.x, 0, CAMPFIRE.seat.z);
      player.y = floorHeight(player.z, player.x);
      knight.rig.rotation.y = CAMPFIRE.seat.yaw;
    }
    if (R.t >= REST.fadeIn + REST.hold) {
      hideVeil();
      Object.assign(R, { stage: "menu", t: 0 });
      openRestMenu();
    }
  } else if (R.stage === "out") {
    if (!R.back && R.t >= REST.fadeIn) {
      // Behind the screen: back where he stood when he rested.
      R.back = true;
      const f = R.from;
      player.set(f.x, 0, f.z);
      player.y = floorHeight(f.z, f.x);
      knight.rig.rotation.y = f.yaw;
      cameraYaw = f.cameraYaw;
      pitch = f.pitch;
      cameraSnap = true;
    }
    if (R.t >= REST.fadeIn + REST.leaveHold) {
      hideVeil();
      restAct = null;
      mode = "play";
      previous = performance.now();
      capture();
    }
  }
}

// ---- the rest menu ----
let pendingStats = null;
function openRestMenu() {
  if (document.pointerLockElement) document.exitPointerLock();
  keys.clear();
  pendingStats = null;
  el("rest").hidden = false;
  el("restMain").hidden = false;
  el("levelView").hidden = true;
  el("restInfo").textContent = `Level ${PROG.level}   ·   ${PROG.runes} runes   ·   Flasks ${PROG.flasks}/${flaskMax()}`;
  el("hud").hidden = false;
}
function leaveRest() {
  if (!restAct || restAct.stage !== "menu") return;
  el("rest").hidden = true;
  Object.assign(restAct, { stage: "out", t: 0 });
  scoreSting("ember-rise", 0.75);
  showVeil("The watch resumes");
}
function openLevelView() {
  pendingStats = { vigor: 0, endurance: 0, might: 0, guard: 0 };
  el("restMain").hidden = true;
  el("levelView").hidden = false;
  drawLevelView();
}
const pendingCount = () => Object.values(pendingStats).reduce((a, b) => a + b, 0);
function pendingCost(extra = 0) {
  let c = 0;
  for (let i = 0; i < pendingCount() + extra; i++) c += levelCost(PROG.level + i);
  return c;
}
function drawLevelView() {
  const n = pendingCount(),
    L = PROG.level + n,
    after = {};
  for (const k in PROG.stats) after[k] = PROG.stats[k] + pendingStats[k];
  const canAdd = pendingCost(1) <= PROG.runes;
  el("lvHead").innerHTML =
    `<b>Level ${PROG.level}${n ? ` → ${L}` : ""}</b><span>Runes held ${PROG.runes}${n ? ` → ${PROG.runes - pendingCost()}` : ""}</span>` +
    `<span>Next level costs ${levelCost(L)}</span>`;
  el("lvStats").innerHTML = Object.keys(STAT_NAMES)
    .map((k) => `<div class="lvRow"><span>${STAT_NAMES[k]}</span><button data-k="${k}" data-d="-1" ${pendingStats[k] ? "" : "disabled"}>−</button>` +
      `<b class="${pendingStats[k] ? "up" : ""}">${1 + after[k]}</b><button data-k="${k}" data-d="1" ${canAdd ? "" : "disabled"}>+</button></div>`)
    .join("");
  const row = (name, a, b, f = (x) => x) => `<div class="lvRow"><span>${name}</span><i>${f(a)}</i><b class="${a !== b ? "up" : ""}">${f(b)}</b></div>`,
    pct = (x) => Math.round(x * 100) + "%";
  el("lvPreview").innerHTML =
    row("Health", maxHp(), maxHp(after)) +
    row("Stamina", maxStamina(), maxStamina(after)) +
    row("Sword damage", mightMul(), mightMul(after), pct) +
    row("Damage taken", guardMul(), guardMul(after), pct) +
    row("Flasks", flaskMax(), flaskMax(L));
  el("lvConfirm").disabled = !n;
  el("lvStats").querySelectorAll("button").forEach((b) => {
    b.onclick = () => {
      pendingStats[b.dataset.k] = Math.max(0, pendingStats[b.dataset.k] + Number(b.dataset.d));
      sound(440, 0.08, "triangle", 0.03, 520);
      drawLevelView();
    };
  });
}
function confirmLevels() {
  const n = pendingCount();
  if (!n) return;
  PROG.runes -= pendingCost();
  runeShown = PROG.runes;
  const flasksBefore = flaskMax();
  for (const k in PROG.stats) PROG.stats[k] += pendingStats[k];
  PROG.level += n;
  PROG.flasks += flaskMax() - flasksBefore; // a new charge comes full
  hp = maxHp();
  stamina = maxStamina();
  saveProgress();
  sfxRunes();
  event("level " + PROG.level);
  openRestMenu();
  announce(`Level ${PROG.level}`, 2);
}
el("restLevel").onclick = openLevelView;
el("restLeave").onclick = leaveRest;
el("lvConfirm").onclick = confirmLevels;
el("lvBack").onclick = () => openRestMenu();
addEventListener("keydown", (e) => {
  if (mode !== "rest" || e.repeat) return;
  if (e.code === "Escape" || e.code === "KeyE" || e.code === "KeyQ") {
    if (!el("levelView").hidden) openRestMenu();
    else leaveRest();
  }
});

// Respawn at the fire after a death: he wakes there with full health and flasks (the torch and shield
// keep what he had, as before: keepKit).
function respawnAtCampfire() {
  reset(false, true);
  const F = campfireById(PROG.fire); // the last fire rested at; never rested: the gatehouse (zoneStart in reset)
  if (F) zonePlaceAtFire((CAMPFIRE = F));
  cameraSnap = true;
  PROG.flasks = flaskMax();
  saveProgress();
}

// Camera while the menu is up: a still, low view across the fire to him on the log.
function restView() {
  const fire = vec(CAMPFIRE.x, CAMPFIRE.y, CAMPFIRE.z),
    facing = CAMPFIRE.facing,
    open = vec(facing.z, 0, -facing.x); // toward the stair (-z), not the gatehouse wall
  if (open.z > 0) open.negate();
  return {
    eye: fire.clone().addScaledVector(facing, 1.6).addScaledVector(open, 0.9).add(vec(0, 1.15, 0)),
    aim: fire.clone().addScaledVector(facing, -0.6).add(vec(0, 0.55, 0)),
  };
}
{
  const followView = view;
  view = function (dt) {
    followView(dt);
    if (!restAct || mode === "film" || mode === "cover") return;
    if (!(restAct.stage === "menu" || (restAct.stage === "in" && restAct.restored) || (restAct.stage === "out" && !restAct.back))) return;
    const { eye, aim } = restView();
    camera.position.copy(eye);
    camera.lookAt(aim);
  };
}
