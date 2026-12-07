"use strict";
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  clamp = T.MathUtils.clamp;
const flatDist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  direction = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const turn = (a, b, t) =>
  a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, t);
const player = knight.rig.position,
  keeper = iven.rig.position,
  keys = new Set(),
  rope = vec(ropeX, 0, ropeZ);
let mode = "cover",
  phase = "walk",
  hp = 100,
  stamina = 100,
  guard = 125,
  clock = 0,
  elapsed = 0,
  cameraYaw = 0,
  pitch = 0,
  locked = false,
  planted = false,
  torchAct = null,
  plant = vec(),
  step = 0,
  keeperStep = 0;
let roll = 0,
  rollDir = vec(),
  rollStartYaw = 0,
  rollAimYaw = 0,
  dodgeBuffer = 0,
  attack = null,
  hurt = 0,
  bossHurt = 0,
  combo = 0,
  queuedAttack = false,
  retry = 0,
  moveIndex = 0,
  move = null,
  cooldown = 0.8,
  broken = false,
  heldRope = false,
  ropeWait = 0,
  noticeEnd = 0;
let lastStepSound = -1;
let accepted = () => {},
  secondaryAction = () => {},
  audioCtx,
  volume = 0.45,
  drag = false,
  previous = performance.now(),
  cameraSnap = true,
  headBob = 0,
  walkSpeed = 0,
  pausedFrom = "play",
  specialHint = false;
let totalDeaths = 0,
  grateBreaks = 0,
  rollCount = 0,
  bossHits = 0;
const runLog = [];
function event(name) {
  runLog.push({ name, t: +elapsed.toFixed(2) });
  if (runLog.length > 160) runLog.shift();
}
