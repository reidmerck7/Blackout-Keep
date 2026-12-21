// The shield parry and the riposte (0.49.3). Plan: project files parry/plan.md (Reid approved Dec 15);
// timings from Elden Ring's small-shield Parry (frame data 4 / 6 / 14 f at 30 fps) and Astra's frame-stepped
// sheets (project files parry/astra-output/parry-and-riposte.pdf: active marker 0.183-0.350 s from guard).
// E with the shield on the arm parries, unless an interact prompt is up (E interacts then). A blow that
// lands inside the active window from the front, and can be parried, is turned aside: no damage, the
// attacker reels. Reid's rule: the third parry on the same enemy (the count never decays, as in ER) breaks
// its stance; it drops to a knee, and an attack pressed in front of it is the riposte stab.
const PARRY = {
  active: [0.15, 0.35], // s from the press: the window that turns a blow aside (ER 0.133-0.333, overlay 0.183-0.350)
  actionable: 0.8, // s: recovery ends (ER 24 f); the arm keeps settling to 1.25 s but anything cancels it
  anim: 1.25,
  cost: 14, // stamina (a dodge is 11)
  arc: Math.cos((70 * Math.PI) / 180), // from the front, like the block
  weakChip: 0.5, // hit in the startup: the shield half-blocks it (ER), at the parry's stamina cost again
  count: 3, // parries to break a stance (Reid)
  recoil: 1.0, // s an attacker reels after a parry that doesn't break it (Astra 2A/2B: arm peak ~0.25 s, fold ~0.5 s)
  kneel: 0.8, // s from the third parry to the knee down (Astra 2B: 0.73-0.83 s)
  open: 3.2, // s the riposte can start after the third parry (ER's exact window isn't measurable; holds >= 1.9 s)
  rise: 1.1, // s to stand back up if nobody ripostes
  backReach: 1.8, // m: a backstab starts within this (0.53.4)
  reach: 2.3, // m: riposte starts within this distance (the step-in covers up to 1.15 m, one real stride) ...
  ivenReach: 2.7,
  face: Math.cos((60 * Math.PI) / 180), // ... and this far round the officer's facing
  mul: 3, // riposte damage = 3x an opening light cut (ER ripostes 2.6-4x)
  split: [0.35, 0.65], // the stab and the pull (Astra 3: two damage cues 1.95 s apart)
  contact: 1.15, // m: officer to victim at the stab (hand 0.62 m out + blade through the body)
  ivenContact: 1.55,
};
// Iven's blows that can be turned aside (ER: colossal slams, leaps and body checks can't).
const IVEN_PARRYABLE = new Set(["sweep", "hook", "upswing"]);
let parryAct = null, // { t, hit }
  parryQueued = -1,
  parryNext = null, // "dodge" / "light" / "guard" pressed during the recovery: fires at PARRY.actionable
  ivenParries = 0,
  ivenReel = null, // { kind: "parried" | "broken", t }
  riposte = null; // { foe | iven, t, dealt: [bool, bool], total }
const parryStats = { tries: 0, parried: 0, weak: 0, broken: 0, ripostes: 0 };

const parryLocked = () => !!parryAct && parryAct.t < PARRY.actionable;
const canParry = () =>
  shieldOut && !shieldAct && !roll && !attack && !torchAct && !drinkAct && guardBroken <= 0 && !flinchLocked() && !knockActive() && !parryLocked() && !riposte && !(typeof gaolerHooked === "function" && gaolerHooked());
// E: parry, or interact if a prompt is on screen (doors, levers, the fire, a find).
function parryOrInteract() {
  const prompt = document.getElementById("prompt");
  if (!shieldOut || (prompt && !prompt.hidden) || phase === "choice" || phase === "after") return interact();
  if (mode !== "play") return;
  if (canParry()) return startParry();
  // Pressed mid-swing, mid-roll or in a parry's recovery: kept for the input buffer (sword.js INPUT.buffer).
  parryQueued = elapsed;
}
function startParry() {
  if (stamina <= 0) return announce("Not enough stamina to parry", 1.3);
  stamina = Math.max(0, stamina - PARRY.cost);
  parryAct = { t: 0, hit: false };
  parryQueued = -1;
  parryNext = null;
  guarding = 0;
  travelVelocity.set(0, 0, 0);
  parryStats.tries++;
  sound(260, 0.08, "triangle", 0.03, 120); // the shield leaving the hip
  event("parry");
}
// Every frame from update() (simulation.js).
function updateParry(dt) {
  if (parryAct) {
    parryAct.t += dt;
    if (roll > 0 || hurt > 0.18 || knockActive() || guardBroken > 0) parryAct = null;
    else if (parryAct.t >= PARRY.actionable && parryNext) {
      const n = parryNext;
      parryNext = null;
      parryAct = null;
      if (n === "dodge") dodge();
      else if (n === "parry") startParry();
      else swing(n === "heavy");
    } else if (parryAct.t >= PARRY.anim) parryAct = null;
  }
  // A buffered press: cancel a swing at its recovery cancel point, or start when the hands are free.
  if (parryQueued >= 0) {
    if (elapsed - parryQueued > INPUT.buffer + 0.6) parryQueued = -1;
    else if (attack && !attack.riposte && attack.time >= attackMove().dodgeAt && elapsed - parryQueued <= INPUT.buffer + 0.5) {
      attack = null;
      queuedAttack = false;
    }
    if (parryQueued >= 0 && !attack && canParry() && elapsed - parryQueued <= INPUT.buffer) startParry();
  }
  updateRiposte(dt);
}
// Pressed during the parry's recovery (sword.js swing, movement.js dodge): keep it for the cancel point.
function parryBuffer(kind) {
  if (!parryLocked()) return false;
  parryNext = kind;
  return true;
}
// Called first by injure(). from: where the blow comes from; foe: the zone enemy (foes.js), else Iven.
// Returns "parried" / "blocked" when the parry handled the blow, else null.
function parryCheck(amount, type, from, foe) {
  if (riposte) return "riposte"; // locked in the riposte: nothing lands (ER critical i-frames)
  if (!parryAct || parryAct.t >= PARRY.active[1]) return null;
  const src = foe ? foe.p : from || keeper,
    front = Math.cos(direction(player, src) - knight.rig.rotation.y) > PARRY.arc;
  if (!front) return null;
  const iven = !foe && !from && phase === "duel";
  const parryable = foe ? !!(foe.move && foeHitParryable(foe, foe.move.M)) : iven && IVEN_PARRYABLE.has(type);
  const toSrc = direction(player, src),
    at = shieldContact(),
    out = vec(Math.sin(toSrc), 0.2, Math.cos(toSrc));
  if (parryAct.t < PARRY.active[0] || !parryable) {
    // Too early (or a blow no parry turns): the shield is half across, so it half-blocks (ER).
    if (!parryable && parryAct.t >= PARRY.active[0]) return null; // unparryable inside the window: it lands
    parryStats.weak++;
    stamina = Math.max(0, stamina - PARRY.cost);
    hp = Math.max(1, hp - amount * PARRY.weakChip);
    shieldJolt = SHIELD.jolt;
    shieldJoltSize = 0.7;
    sfxBlock(0.7);
    sparks(at, out, 0.6);
    freezeHit(0.05);
    event("parry weak");
    return "blocked";
  }
  parryAct.hit = true;
  parryStats.parried++;
  sfxParry();
  sparks(at, out, 1.4);
  freezeHit(0.11);
  cameraKick(toSrc, 0.035);
  const n = foe ? (foe.parries = (foe.parries || 0) + 1) : ++ivenParries;
  const broken = n >= PARRY.count;
  if (broken) {
    if (foe) foe.parries = 0;
    else ivenParries = 0;
    parryStats.broken++;
  }
  if (foe) foeParried(foe, broken);
  else ivenParried(broken);
  event((foe ? "foe " + foe.id : "iven") + (broken ? " stance broken" : " parried " + n));
  return "parried";
}
// A bright iron ring over the block's thunk, with a hiss of scraping steel.
function sfxParry() {
  sfxBlock(0.45);
  sfxMetal(rnd(880, 960), 0.9, 0.09, 0);
  sfxMetal(rnd(1320, 1420), 0.6, 0.05, 0.004);
  sfxNoise({ type: "highpass", f0: 3200, q: 0.7, dur: 0.14, gain: 0.12 });
}

// ---- Iven ----
function ivenParried(broken) {
  if (move) move.queue = null; // no follow-up out of a turned blow
  move = null;
  ivenReel = { kind: broken ? "broken" : "parried", t: 0 };
  ivenReact(broken ? "broken" : "parried", 1);
  if (typeof iven2 !== "undefined") iven2.hits.length = 0;
  if (broken) announce("His stance breaks. Strike now.", 2.2);
}
// From keeperAI(): true while he reels (he makes no choices).
function ivenReelUpdate(dt) {
  if (!ivenReel) return false;
  ivenReel.t += dt;
  if (riposte && riposte.iven) return true;
  const end = ivenReel.kind === "broken" ? PARRY.open + PARRY.rise : PARRY.recoil;
  if (ivenReel.t >= end) {
    ivenReel = null;
    cooldown = Math.max(cooldown, 0.35);
    return false;
  }
  return true;
}

// ---- the riposte ----
// The enemy in front that can be riposted right now, or null.
function riposteTarget() {
  const ok = (p, far = PARRY.reach) => flatDist(player, p) < far && Math.cos(direction(player, p) - knight.rig.rotation.y) > PARRY.face;
  if (phase === "duel" && ivenReel && ivenReel.kind === "broken" && ivenReel.t > 0.45 && ivenReel.t < PARRY.open && ok(keeper, PARRY.ivenReach)) return { iven: true, p: keeper };
  if (phase !== "walk" || typeof FOES === "undefined") return null;
  let best = null;
  for (const e of FOES)
    if (e.state === "stagger" && e.reel === "broken" && e.t > 0.45 && e.t < PARRY.open && ok(e.p) && (!best || flatDist(player, e.p) < flatDist(player, best.p))) best = e;
  if (best) return { foe: best, p: best.p };
  // The backstab (0.53.4, foe-aware.js): an unaware (or only suspicious) foe with its back to you, close.
  for (const e of FOES)
    if (e.state === "idle" && e.type !== "G" && ok(e.p, PARRY.backReach) && Math.cos(direction(e.p, player) - e.yaw) < -0.45 && (!best || flatDist(player, e.p) < flatDist(player, best.p))) best = e;
  return best ? { foe: best, p: best.p, back: true } : null;
}
// From swing(): an attack pressed in front of a broken enemy is the riposte. True if it started.
function tryRiposte() {
  const R = riposteTarget();
  if (!R || attack || roll || torchAct || flinchLocked()) return false;
  const M = OFFICER_MOVES.riposte,
    yaw = direction(player, R.p),
    contact = R.iven ? PARRY.ivenContact : PARRY.contact,
    full = M.root[M.root.length - 1][1];
  knight.rig.rotation.y = yaw;
  parryAct = null;
  guarding = 0;
  travelVelocity.set(0, 0, 0);
  attack = {
    time: 0, duration: M.duration, heavy: false, hit: true, combo: 0, move: "riposte", riposte: true,
    origin: player.clone(), yaw, step: clamp((flatDist(player, R.p) - contact) / full, 0, 1.55),
  };
  const base = OFFICER_MOVES.cut1.opening * PARRY.mul * mightMul() * (R.iven ? ivenDealtMul() : 1);
  riposte = { iven: !!R.iven, foe: R.foe || null, t: 0, dealt: [false, false], total: base };
  if (R.foe) {
    if (R.back) (R.foe.state = "stagger"), (R.foe.backstab = true), (R.foe.lastSeen = elapsed), (R.foe.aware = 0), (R.foe.sus = null); // stabbed from behind
    R.foe.reel = "impaled";
    R.foe.t = 0;
    R.foe.flinch = M.duration;
    R.foe.yaw = R.back ? yaw : yaw + Math.PI;
  } else if (ivenReel) {
    ivenReel.t = 0;
    ivenReact("impaled", 1);
    iven.rig.rotation.y = yaw + Math.PI;
  }
  parryStats.ripostes++;
  sfxSwing(true);
  event("riposte");
  return true;
}
function updateRiposte(dt) {
  if (!riposte) return;
  const M = OFFICER_MOVES.riposte,
    R = riposte;
  R.t = attack && attack.riposte ? attack.time : M.duration;
  const hits = M.stabs;
  for (let i = 0; i < 2; i++) {
    if (R.dealt[i] || R.t < hits[i]) continue;
    R.dealt[i] = true;
    const dmg = R.total * PARRY.split[i],
      at = (R.iven ? keeper : R.foe.p).clone(),
      toward = vec(player.x - at.x, 0, player.z - at.z).normalize();
    at.y += R.iven ? 1.25 : 1.05;
    freezeHit(i ? 0.09 : 0.12);
    sfxSlash(true, true);
    bloodSpray(at, i ? toward : toward.clone().negate(), i ? 1.2 : 0.8);
    cameraKick(direction(player, at) + Math.PI, i ? 0.05 : 0.035);
    if (R.iven) {
      guard = Math.max(0, guard - dmg);
      bossHurt = 0.19;
      bossHits++;
      event("riposte hit " + (i + 1) + " iven");
      if (i === 1 && guard <= 0) {
        riposte = null;
        ivenReel = null;
        return knockOutIven();
      }
    } else {
      const e = R.foe;
      e.hp -= dmg;
      if (i === 0) e.hp = Math.max(1, e.hp); // the stab holds him on the blade; the pull decides
      event("riposte hit " + (i + 1) + " foe " + e.id + " hp " + Math.max(0, e.hp).toFixed(0));
      if (i === 1) {
        if (e.hp <= 0) foeDie(e);
        else (e.reel = "shoved"), (e.t = 0), (e.flinch = PARRY.rise + 0.9);
      }
    }
  }
  if (R.dealt[1] && R.iven && ivenReel && ivenReel.kind === "broken" && !R.shoved) {
    R.shoved = true;
    ivenReel = { kind: "parried", t: PARRY.recoil - (PARRY.rise + 0.9) }; // getting up off the floor
    ivenReact("shoved", 1);
  }
  if (!attack || !attack.riposte) riposte = null;
}
function parryReset() {
  parryAct = null;
  parryQueued = -1;
  parryNext = null;
  ivenParries = 0;
  ivenReel = null;
  riposte = null;
}
