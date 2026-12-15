// The officer's shield (0.14.0). The left hand holds the torch, nothing (torch planted) or the shield.
// The shield rides on his back; X draws it, only while the torch stands on the ground, and X stows
// it again at any time. F at the planted torch with the shield out stows it, then takes the torch.
// With the shield out, right click / K held is a block instead of the two-handed heavy.
// State: shieldOut (on the arm), shieldAct {draw, t, flipped, queued} while drawing or stowing,
// guarding (0..1, how far the shield is raised), shieldJolt (impact reaction clock) and
// guardBroken (stagger clock). The pose itself is officerShield (officer-anim.js).
const SHIELD = {
  drawTime: 0.7, // reach over the shoulder, swing it round, forearm into the straps
  swap: 0.55, // share of the act where it changes from back to arm (or arm to back)
  raise: 0.18, // seconds to bring it up: a reflex
  lower: 0.25,
  arc: Math.cos((70 * Math.PI) / 180), // blocks blows within 70 degrees of straight ahead
  chip: 0.25, // share of the damage that still gets through
  // Stamina a blocked blow costs, by Iven's move type (heaviest first).
  cost: { slam: 42, sweep: 36, shoulder: 30, hook: 28, cast: 24, upswing: 32, whirl: 34, leap: 44, skyfall: 48, skywave: 30, default: 30 },
  regen: 1 / 3, // stamina refill while the shield is raised
  jolt: 0.35, // impact reaction length
  breakTime: 1.0, // guard break stagger
  walk: 1.9, // m/s while guarding (shuffling, no sprint)
};
let shieldOut = false,
  shieldAct = null,
  guarding = 0,
  guardHeld = false,
  shieldJolt = 0,
  shieldJoltSize = 0,
  guardBroken = 0;
const shieldPush = vec();
// Block pressed during a swing is buffered (sword.js INPUT.buffer): the swing keeps its commitment (wind-up
// and hit play out) and the shield comes up at the move's recovery cancel point (dodgeAt) if block is still
// held then, or was tapped within the buffer; that tap raises it briefly (GUARD_TAP s).
let guardQueued = false,
  guardWasDown = false,
  guardTap = 0;
const GUARD_TAP = 0.3; // slide left to give from a blocked blow (spread over ~0.12 s)
const guardInput = () => guardHeld || keys.has("KeyK");
const canGuard = () =>
  shieldOut && !shieldAct && !roll && !attack && !torchAct && guardBroken <= 0 && hurt <= 0.18 && !knockActive() && !parryLocked() && !riposte;
function toggleShield() {
  if (mode !== "play" || roll || knockActive() || attack || torchAct || shieldAct || drinkAct || restActive()) return;
  if (!shieldOut && !planted) {
    announce("Plant your torch with F to take up the shield.", 2.2);
    return;
  }
  shieldAct = { draw: !shieldOut, t: 0, flipped: false, queued: null };
}
function advanceShieldAct(dt) {
  const a = shieldAct;
  a.t += dt;
  const cut = roll > 0 || hurt > 0.18 || mode !== "play";
  if (!a.flipped && (cut || a.t >= SHIELD.drawTime * SHIELD.swap)) {
    a.flipped = true;
    // Cut short: a draw that hadn't reached the arm goes back on the back; a stow finishes.
    shieldOut = cut ? false : a.draw;
    sound(a.draw ? 210 : 150, 0.12, "square", 0.05, 50);
  }
  if (cut || a.t >= SHIELD.drawTime) {
    shieldAct = null;
    if (!cut && a.queued === "torch") plantTorch();
  }
}
// Every frame, from update(): raise or lower the shield, run down the reaction clocks.
function updateGuard(dt) {
  if (shieldAct) advanceShieldAct(dt);
  shieldJolt = Math.max(0, shieldJolt - dt);
  guardBroken = Math.max(0, guardBroken - dt);
  if (shieldPush.lengthSq() > 1e-6) {
    const k = 1 - Math.exp(-dt * 25),
      d = shieldPush.clone().multiplyScalar(k);
    blockMove(player, d);
    shieldPush.sub(d);
  }
  const down = guardInput() && shieldOut;
  if (down && !guardWasDown && (attack || roll)) {
    bufferPress("guard");
    guardQueued = true;
  }
  guardWasDown = down;
  if (attack && guardQueued && attack.time >= attackMove().dodgeAt) {
    attack = null;
    queuedAttack = false;
  }
  if (guardQueued && canGuard()) {
    guardQueued = false;
    if (!down) guardTap = GUARD_TAP;
  }
  guardTap = Math.max(0, guardTap - dt);
  const up = canGuard() && (down || guardTap > 0) && stamina > 0;
  guarding = up ? Math.min(1, guarding + dt / SHIELD.raise) : Math.max(0, guarding - dt / SHIELD.lower);
}
// Where a blow meets the raised shield: its face, or in front of his chest if the model isn't there.
function shieldContact() {
  if (typeof shieldModel !== "undefined" && shieldModel.parent) return shieldModel.getWorldPosition(vec());
  const t = direction(player, blowFrom || keeper);
  return player.clone().add(vec(Math.sin(t) * 0.45, 1.3, Math.cos(t) * 0.45));
}
// Called by injure(). Returns null if the block missed, else the damage that still lands.
function blockHit(amount, type) {
  if (guarding < 0.6) return null;
  const yaw = knight.rig.rotation.y,
    toIven = direction(player, blowFrom || keeper);
  if (Math.cos(toIven - yaw) < SHIELD.arc) return null;
  const cost = SHIELD.cost[type] || SHIELD.cost.default;
  shieldJoltSize = clamp(cost / SHIELD.cost.slam, 0.4, 1);
  if (stamina < cost) {
    // Guard break: the shield arm is knocked wide and he staggers.
    stamina = 0;
    guardBroken = SHIELD.breakTime;
    guarding = 0;
    shieldJolt = 0;
    sfxGuardBreak();
    freezeHit(0.1);
    cameraKick(toIven, 0.09);
    sparks(shieldContact(), vec(-Math.sin(toIven), 0, -Math.cos(toIven)).negate(), 1);
    event("guard break");
    return null;
  }
  stamina -= cost;
  shieldJolt = SHIELD.jolt;
  // Pushed back along the blow; heavier hits drive the back foot further.
  const push = 0.1 + 0.1 * shieldJoltSize;
  shieldPush.set(-Math.sin(toIven) * push, 0, -Math.cos(toIven) * push);
  sfxBlock(shieldJoltSize);
  freezeHit(0.04 + 0.03 * shieldJoltSize);
  if (shieldJoltSize > 0.7) cameraKick(toIven, 0.04);
  sparks(shieldContact(), vec(Math.sin(toIven), 0, Math.cos(toIven)), shieldJoltSize);
  event("blocked " + type);
  return amount * SHIELD.chip;
}
