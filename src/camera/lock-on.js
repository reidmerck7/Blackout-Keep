// Lock-on (0.49.2): Tab toggles it (Q still works). Iven in the duel, else the zone foe nearest the middle of
// the view (foeToggleLock, foes.js). Settings live in the Controls & settings panel and persist in localStorage:
//   mode   "toggle" (press Tab on/off) or "hold" (held while Tab is down)
//   flick  a quick mouse flick sideways switches to the next foe on that side (ER's stick flick)
//   relock when the held foe dies, the next foe in view is taken at once (ER does this)
//   dist   lock-on camera distance: close / standard / far
const LOCK = Object.assign(
  { mode: "toggle", flick: true, relock: true, dist: "standard" },
  (() => {
    try {
      return JSON.parse(localStorage.getItem("bk.lock") || "{}");
    } catch (e) {
      return {};
    }
  })(),
);
const LOCK_DIST = { close: 3.5, standard: 4.15, far: 5.0 }; // camera arm while locked (free camera is 3.2)
const LOCK_FLICK = { px: 140, window: 0.18, cooldown: 0.35 }; // mouse px within the window to switch target
const LOCK_BREAK = 20; // m: a held foe further than this is let go, out of sight too (foesUpdate; acquiring needs 14 m)
let lockFlickX = 0,
  lockFlickT = 0,
  lockFlickCool = 0;
function lockSave() {
  try {
    localStorage.setItem("bk.lock", JSON.stringify(LOCK));
  } catch (e) {}
}
const lockCamDist = () => LOCK_DIST[LOCK.dist] || LOCK_DIST.standard;
// Tab / Q pressed (down = true) or released (hold mode only).
function lockKey(down) {
  if (LOCK.mode === "hold") {
    if (down === locked) return;
  } else if (!down) return;
  if (phase === "duel") {
    locked = !locked;
    announce(locked ? "Focus held on Iven" : "Free look", 1.15);
  } else if (phase === "walk" && typeof foeToggleLock === "function") foeToggleLock();
}
// The next lockable foe to one side (dir +1 = screen right) of the one held, nearest by angle.
function lockSwitch(dir) {
  if (phase !== "walk" || !foeLock) return;
  const base = direction(player, foeLock.p);
  let best = null,
    bestOff = 1e9;
  for (const e of FOES) {
    if (e === foeLock || !foeLockable(e)) continue;
    const off = Math.atan2(Math.sin(direction(player, e.p) - base), Math.cos(direction(player, e.p) - base));
    // yaw grows to the left (cameraYaw -= movementX), so screen right is a negative offset
    const side = -off * dir;
    if (side > 0.05 && side < bestOff) (bestOff = side), (best = e);
  }
  if (best) {
    foeLock = best;
    lockFlickCool = LOCK_FLICK.cooldown;
  }
}
function lockMouse(dx) {
  if (!LOCK.flick || !locked || lockFlickCool > 0) return;
  if (lockFlickT <= 0 || Math.sign(dx) !== Math.sign(lockFlickX)) lockFlickX = 0;
  lockFlickX += dx;
  lockFlickT = LOCK_FLICK.window;
  if (Math.abs(lockFlickX) > LOCK_FLICK.px) {
    lockSwitch(Math.sign(lockFlickX));
    lockFlickX = 0;
  }
}
// Each frame, after foesUpdate (simulation.js).
function lockUpdate(dt) {
  lockFlickT -= dt;
  lockFlickCool -= dt;
}
// A held foe died: take the next one in view, or let go.
function lockFoeDied() {
  if (phase !== "walk") return;
  locked = false;
  if (LOCK.relock && typeof foeToggleLock === "function") foeToggleLock(true); // quiet when the room is clear
}
// Settings panel (shell.html #lockMode/#lockFlick/#lockRelock/#lockDist).
for (const [id, key, bool] of [
  ["lockMode", "mode"],
  ["lockFlick", "flick", true],
  ["lockRelock", "relock", true],
  ["lockDist", "dist"],
]) {
  const s = document.getElementById(id);
  if (!s) continue;
  s.value = bool ? (LOCK[key] ? "on" : "off") : LOCK[key];
  s.onchange = () => {
    LOCK[key] = bool ? s.value === "on" : s.value;
    lockSave();
    if (key === "mode" && LOCK.mode === "hold" && !keys.has("Tab") && locked && phase === "walk") lockKey(false);
  };
}
