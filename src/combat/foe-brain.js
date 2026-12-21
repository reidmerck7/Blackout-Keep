/* The zone enemies' fighting brain (0.47.1; plan: project files zone1-enemies/ai-plan.md). Reid on 0.47.0: "behave
   on the same sophisticated level as Iven ... almost pvp ... focused on killing me and staying alive".
   Built the way Iven's AI is (iven-ai.js):
   - READS: each foe sees the officer a reaction time late (FOE_TYPES.react) and answers a swing starting in reach
     (evade, or the Watchman's shield), a whiffed swing (fastest blow that reaches), a flask (its best gap-closer),
     a roll (the Thrower throws at where it ends; everyone learns how early he rolls and the Watchman holds his
     overhead past it), a raised shield held too long (kick / bash: guard breakers), low stamina (strings), his back.
   - SCORING: every attack in range is scored by expected damage given what the officer is doing, minus how long it
     leaves the foe open (FOE_AI.risk), then picked softly (FOE_TYPES.temp) so they stay varied.
   - SELF-PRESERVATION: evades out of swings and counters from the landing; two cuts in quick succession and it
     steps out; low on HP it turns careful (Watchman: turtles and guard-counters; Crawler: flees out of sight and
     hides to ambush again; Thrower: runs to range).
   - GROUP: the foes on him take slots around him (one front, flanks ~120 deg either side, Crawlers his back,
     Throwers behind the screen with a line of sight), with at most FOE.tokens swinging at once.
   - AMBIENT LIFE (foeIdle): nobody waits frozen: patrols pause and look, sentries shift, look round, step about.
   Tune FOE_AI here, per type in FOE_TYPES (foes.js). */
const FOE_AI = {
  window: 0.3, // s after its reaction time that a read is still fresh
  reach: 3.4, // m: swings started this close are answered
  whiffReach: 3.3,
  drinkReach: 8,
  turtle: 0.7, // s of raised shield in front of a Watchman before he goes for a guard breaker
  lowStamina: 25,
  retreat: { hits: 2, within: 2.2, p: 0.65 },
  risk: 5, // damage-points per second a move leaves it open, with the officer close
  rollRead: { min: 3, window: 10, p: 0.65 },
  flank: 2.1, // rad from his facing for flank slots (~120 deg)
  backSpread: 0.5,
  chainLow: 0.85, // chance the combo takes its thrust finisher when he is low on stamina (else chainBase)
  chainBase: 0.35,
};
const foeSeen = { swingAt: -9, heavy: false, attackObj: null, whiffAt: -9, whiffPos: null, drinkAt: -9, rollAt: -9, rollEnd: null, early: [], guardSince: null, wasDrinking: false, wasRoll: 0 };
const foeStats = { evades: 0, counters: 0, flask: 0, whiff: 0, holds: 0, turtle: 0, back: 0, retreats: 0, rollAims: 0, flees: 0, picks: {} };

// ---- reads: what the officer is doing, stamped with the time it started ----
function foeReads() {
  const S = foeSeen;
  if (attack && attack !== S.attackObj) {
    // A new swing (a whiff is judged when it ends).
    if (S.attackObj && !S.attackObj.hit) (S.whiffAt = elapsed), (S.whiffPos = player.clone());
    S.attackObj = attack;
    S.swingAt = elapsed;
    S.heavy = !!attack.heavy;
  } else if (!attack && S.attackObj) {
    if (!S.attackObj.hit) (S.whiffAt = elapsed), (S.whiffPos = player.clone());
    S.attackObj = null;
  }
  if (drinkAct && !S.wasDrinking) S.drinkAt = elapsed;
  S.wasDrinking = !!drinkAct;
  if (roll > 0 && !(S.wasRoll > 0)) {
    S.rollAt = elapsed;
    // Where the roll ends: the Thrower aims there.
    const left = rollDir.lengthSq() > 0 ? rollDir.clone().normalize().multiplyScalar(2.4) : vec(0, 0, 0);
    S.rollEnd = player.clone().add(left);
    // How early he rolls before a blow lands: samples for the roll read.
    for (const e of FOES) {
      const m = e.move;
      if (!m || !e.active || m.M.kind === "evade" || !m.M.hit) continue;
      const u = m.M.hit + Math.max(0, m.hold - m.held) - m.t;
      if (u > 0 && u < 1.2 && flatDist(e.p, player) < 4) S.early.push([elapsed, u]);
    }
    while (S.early.length && elapsed - S.early[0][0] > FOE_AI.rollRead.window) S.early.shift();
  }
  S.wasRoll = roll;
  S.guardSince = guarding > 0.6 ? (S.guardSince === null ? elapsed : S.guardSince) : null;
}
// A read this foe can act on now: started at least its reaction time ago, still fresh, not answered yet.
function foeRead(e, kind) {
  const at = foeSeen[kind + "At"];
  const age = elapsed - at;
  if (age < e.D.react || age > e.D.react + FOE_AI.window) return false;
  e.handled = e.handled || {};
  if (e.handled[kind] === at) return false;
  // Soldiers read you at most twice a second (0.51.1): no frame-perfect answers to everything.
  if (e.D.soldier && elapsed < (e.readNext || 0)) return false;
  e.handled[kind] = at;
  if (e.D.soldier) e.readNext = elapsed + 0.5;
  return true;
}
const foeTokensFree = (e, isThrow) => {
  let melee = 0,
    ranged = 0;
  for (const o of FOES) if (o.token && o !== e) (o.move && o.move.M.throws ? ranged++ : melee++);
  return isThrow ? ranged < FOE.rangedTokens : melee < FOE.tokens;
};
function foeGo(e, k, opts) {
  const M = FOE_MOVES[k];
  if (M.kind !== "evade") e.token = true;
  foeStats.picks[k] = (foeStats.picks[k] || 0) + 1;
  foeStartMove(e, k, opts);
  e.speed = 0;
  return true;
}
const foeFacingOfficer = (e) => Math.cos(direction(player, e.p) - knight.rig.rotation.y);
const foeRollMean = () => {
  const E = foeSeen.early;
  return E.length >= FOE_AI.rollRead.min ? E.reduce((a, b) => a + b[1], 0) / E.length : 0;
};

// ---- scoring: expected damage given what he is doing, minus the time it leaves the foe open ----
function foeScore(e, k, d) {
  const M = FOE_MOVES[k];
  if (M.kind === "evade" || M.kind === "counter" || d < M.range[0] || d > M.range[1]) return null;
  if (M.below && e.hp / e.D.hp >= M.below) return null; // held back until it is hurt (the Gaoler's chain spin)
  const dmg = M.hits.reduce((a, h) => a + h[2], 0) + (M.throws ? M.throws.length * CINDER[M.throws[0].kind].dmg * (M.throws[0].frac ? (travelVelocity.length() > 2 ? 0.5 : 0.25) : 0.6) : 0);
  let p = 1;
  const rollLeft = roll > 0 ? roll : 0;
  if (rollLeft > (M.hit || 0.5) * 0.8) p *= 0.25; // it would land inside his roll
  const shieldUp = guarding > 0.6 && foeFacingOfficer(e) > 0.5;
  if (shieldUp) p *= M.guardBreak ? 1.6 : 0.4;
  if (attack && attack.time < 0.35) p *= 1.25; // he's committed to a swing
  if (stamina < FOE_AI.lowStamina) p *= 1.2;
  if (drinkAct) p *= 1.4;
  if (M.throws && travelVelocity.length() > 2.5) p *= M.throws.length > 1 ? 1.1 : 0.6; // a fan catches a runner
  if (foeFacingOfficer(e) < -0.2) p *= 1.3; // his back
  const close = d < 3 ? 1 : 0.35;
  const open = (M.dur - M.open) * 0.5 + (M.open - (M.hit || 0));
  const careful = e.hp / e.D.hp < e.D.caution ? 1.8 : 1;
  return dmg * p - FOE_AI.risk * open * close * careful;
}
function foePick(e, d, only) {
  const opts = [];
  for (const k of only || e.D.moves) {
    const s = foeScore(e, k, d);
    if (s !== null) opts.push([k, s]);
  }
  if (!opts.length) return null;
  const best = Math.max(...opts.map((o) => o[1])),
    T0 = Math.max(0.05, e.D.temp) * Math.max(10, Math.abs(best));
  let total = 0;
  const w = opts.map(([k, s]) => (total += Math.exp((s - best) / T0)));
  const r = Math.random() * total;
  return opts[w.findIndex((x) => x >= r)][0];
}
// The overhead's held tell: past the end of his habitual early roll, or a short feint.
function foeHold(e) {
  const mean = foeRollMean();
  if (mean > 0.2 && Math.random() < FOE_AI.rollRead.p) {
    foeStats.holds++;
    return clamp(mean + 0.15, 0.2, 0.8);
  }
  return Math.random() < 0.35 ? 0.1 + Math.random() * 0.25 : 0;
}
function foeAttack(e, k) {
  const opts = {};
  if (FOE_MOVES[k].hold) opts.hold = Math.max(foeHold(e), FOE_MOVES[k].holdMin || 0); // a held tell (the Watchman's overhead and running attack, the Gaoler's slam)
  if (FOE_MOVES[k].throws && elapsed - foeSeen.rollAt < 0.45 && foeSeen.rollEnd) {
    opts.aim = foeSeen.rollEnd;
    foeStats.rollAims++;
  }
  return foeGo(e, k, opts);
}

// ---- answers ----
function foeEvadeMove(e) {
  const t = e.type;
  if (e.D.ans) return typeof e.D.ans.evade === "function" ? e.D.ans.evade() : e.D.ans.evade; // types with their own answers (the Gaoler)
  if (t === "C") return Math.random() < 0.6 ? "skitter" : "hop";
  if (t === "W") return foeSeen.heavy || Math.random() < 0.5 ? "sidestep" : "backstep";
  return "backstep";
}
function foeEvade(e) {
  const k = foeEvadeMove(e);
  // Step to the side his blade isn't sweeping toward (the far side of his sword arm).
  const side = Math.sin(direction(player, e.p) - knight.rig.rotation.y) > 0 ? 1 : -1;
  e.counterNext = Math.random() < e.D.counter;
  foeStats.evades++;
  return foeGo(e, k, { side: e.type === "C" ? -side : side });
}
// After a landed block (foes.js foeStruck): the guard counter.
function foeBrainBlocked(e) {
  if (Math.random() < e.D.counter) e.pending = { k: "counter", at: elapsed + 0.1 };
}
function foeBrainLanded(e, r) {
  if (r) e.landedAt = elapsed;
}
// A move's follow-up (FOE_MOVES.chain at chainAt): null to stop.
function foeBrainChain(e, M) {
  const d = flatDist(e.p, player);
  if (M === FOE_MOVES.combo) {
    const p = stamina < FOE_AI.lowStamina || e.move.landed ? FOE_AI.chainLow : FOE_AI.chainBase;
    return d < 3.1 && Math.random() < p ? "thrust" : null;
  }
  if (M === FOE_MOVES.bash || M === FOE_MOVES.kick) {
    // A broken guard is an open door.
    if (guardBroken > 0 || e.move.landed) return d < 2.6 ? "overhead" : d < 3.1 ? "thrust" : null;
    return Math.random() < 0.3 && d < 2.4 ? "combo" : null;
  }
  if (M === FOE_MOVES.bite) return Math.random() < 0.55 ? (Math.random() < 0.5 ? "skitter" : "hop") : null;
  // Types with a chain rate (the Gaoler's strings): any listed follow-up that reaches, chainP of the time.
  if (e.D.chainP && M.chain && Math.random() < e.D.chainP) {
    const ok = M.chain.filter((k) => {
      const N = FOE_MOVES[k];
      return d >= N.range[0] - 0.3 && d <= N.range[1] + 0.3 && (!N.below || e.hp / e.D.hp < N.below);
    });
    if (ok.length) {
      foeStats.chains = (foeStats.chains || 0) + 1;
      return ok[Math.floor(Math.random() * ok.length)];
    }
  }
  return null;
}
function foeBrainMoveEnded(e, M, m) {
  if (e.nextMove) {
    // A follow-up the move earned (the Gaoler's trip into the slam).
    const k = e.nextMove;
    e.nextMove = null;
    if (flatDist(e.p, player) <= FOE_MOVES[k].range[1] + 0.5) return foeGo(e, k);
  }
  if (M.kind === "evade") {
    if (e.counterNext) {
      e.counterNext = false;
      const d = flatDist(e.p, player);
      const k = e.D.ans ? e.D.ans.counter(d) : e.type === "W" ? (d < 2.3 ? "counter" : d < 3.1 ? "thrust" : null) : e.type === "C" ? (d < 1.5 ? "bite" : d < 6 ? "pounce" : null) : d < 10 ? "flick" : null;
      if (k && foeTokensFree(e, !!FOE_MOVES[k].throws)) {
        foeStats.counters++;
        foeGo(e, k);
      }
    }
    e.cool = Math.min(e.cool, 0.3);
    return;
  }
  // Hit and run: the Crawler never stays in front after a blow.
  if (e.type === "C" && Math.random() < 0.55) {
    e.side = Math.random() < 0.5 ? 1 : -1;
    foeGo(e, Math.random() < 0.5 ? "skitter" : "hop", { side: e.side });
  }
  if (e.type === "T") e.side = -e.side; // reposition the other way after a throw
}

// ---- slots round the officer ----
function foeSlotBearing(e) {
  const pf = knight.rig.rotation.y; // where he faces
  const fighters = FOES.filter((o) => o.active && (o.state === "fight" || o.state === "attack") && flatDist(o.p, player) < 9 && !o.D.ranged);
  const here = direction(player, e.p);
  if (e.D.ranged) return here;
  if (e.D.slot === "back") return pf + Math.PI + FOE_AI.backSpread * (e.side || 1);
  // The melee foe nearest his front keeps the front; the others go to his flanks.
  const front = fighters.filter((o) => o.D.slot === "front").sort((a, b) => Math.cos(direction(player, b.p) - pf) - Math.cos(direction(player, a.p) - pf))[0];
  if (!front || front === e) return here;
  const sides = [pf + FOE_AI.flank, pf - FOE_AI.flank];
  const i = fighters.filter((o) => o.D.slot === "front" && o !== front).indexOf(e);
  return sides[(i < 0 ? 0 : i) % 2];
}

// ---- the brain, for a foe in "fight" ----
function foeBrain(e, dt, d) {
  const D = e.D;
  if (hp <= 0 || mode !== "play") {
    e.speed = 0;
    return;
  }
  if ((e.think -= dt) <= 0) {
    e.think = FOE.think;
    if (foeCanSee(e, player) && Math.abs(player.y - e.p.y) < (D.ranged ? 8 : 3)) e.lastSeen = elapsed;
  }
  const hpShare = e.hp / D.hp,
    careful = hpShare < D.caution;
  // The Crawler, hurt and out of his sight for a while, hides to ambush again.
  if (e.type === "C" && e.fleeing) {
    const goal = vec(e.p.x * 2 - player.x, e.p.y, e.p.z * 2 - player.z);
    e.speed = foeWalk(e, goal, D.run, dt);
    if (!foeCanSee(e, player) || d > 12) e.hideT = (e.hideT || 0) + dt;
    if (e.hideT > 1.5) {
      e.state = "hidden";
      e.fleeing = false;
      e.hideT = 0;
      e.alerted = false;
      e.token = false;
      if (foeLock === e) (foeLock = null), (locked = false);
      foeStats.flees++;
    }
    return;
  }
  if (elapsed - e.lastSeen > FOE.lose || e.p.distanceTo(e.home) > FOE.leash) {
    e.state = "return";
    e.token = false;
    if (foeLock === e) (foeLock = null), (locked = false);
    return;
  }
  e.cool -= dt;
  const toP = direction(e.p, player);
  const sees = foeCanSee(e, player) && Math.abs(player.y - e.p.y) < 1.6;
  const facingMe = Math.abs(Math.atan2(Math.sin(toP - e.yaw), Math.cos(toP - e.yaw))) < 0.9;
  // Pending guard counter.
  if (e.pending && elapsed >= e.pending.at) {
    const k = e.pending.k;
    e.pending = null;
    if (d < FOE_MOVES[k].range[1] + 0.3) {
      foeStats.counters++;
      return foeGo(e, k);
    }
  }
  if (sees) {
    // 1. A swing coming: step out of it (the Watchman trusts his shield more, unless it's a heavy).
    if (foeRead(e, "swing") && d < FOE_AI.reach) {
      let p = D.evade + (careful ? 0.15 : 0) + (foeSeen.heavy ? 0.2 : 0);
      if (D.shield && e.guardUp > 0.6 && !foeSeen.heavy) p *= 0.4;
      if (Math.random() < p) return foeEvade(e);
    }
    // 2. Two cuts in quick succession: get out (Iven's retreat).
    const cuts = (e.cuts || []).filter((t) => elapsed - t < FOE_AI.retreat.within);
    if (cuts.length >= FOE_AI.retreat.hits && !e.retreated && Math.random() < (D.retreat ?? FOE_AI.retreat.p)) {
      e.retreated = true;
      e.cuts.length = 0;
      foeStats.retreats++;
      e.counterNext = Math.random() < D.counter * 0.6;
      return foeGo(e, foeEvadeMove(e), { side: e.side });
    }
    if (!cuts.length) e.retreated = false;
    // 3. A flask: his best gap-closer, no cooldown.
    if (foeRead(e, "drink") && d < (D.drinkReach || FOE_AI.drinkReach)) {
      const k = foePick(e, d, e.D.ans ? e.D.ans.flask : e.type === "W" ? ["thrust", "lunge", "charge", "combo", "overhead"] : e.type === "C" ? ["pounce", "leap", "flurry", "bite"] : ["lob", "flick", "fan"]);
      if (k && foeTokensFree(e, !!FOE_MOVES[k].throws)) {
        foeStats.flask++;
        return foeAttack(e, k);
      }
      if (k) e.cool = 0; // close in for it
    }
    // 4. A whiff next to it: the fastest blow that reaches.
    if (foeRead(e, "whiff") && d < FOE_AI.whiffReach) {
      const k = e.D.ans ? e.D.ans.whiff(d) : e.type === "W" ? (d < 2.0 ? (Math.random() < 0.5 ? "counter" : "rising") : "thrust") : e.type === "C" ? (d < 1.3 ? "snap" : d < 1.5 ? "bite" : "pounce") : d < 1.6 ? "knife" : d < 2.2 ? "panic" : Math.random() < 0.5 ? "fan" : "flick";
      if (d >= FOE_MOVES[k].range[0] && d <= FOE_MOVES[k].range[1] + 0.3 && foeTokensFree(e, !!FOE_MOVES[k].throws)) {
        foeStats.whiff++;
        return foeGo(e, k);
      }
    }
    // 4b. A Thrower being run down: the ember flare in his face, or a step back out of reach (no cooldown).
    if (e.type === "T" && d < 4.6) {
      const closing = -travelVelocity.dot(vec(e.p.x - player.x, 0, e.p.z - player.z).normalize());
      // Timed to the charge: a sprinting officer runs into the flare's 0.45 s windup.
      const reach = 2.7 + Math.max(0, -closing) * 0.6; // T2: ~0.77 s to the blast
      if ((closing < -1.5 || d < 2.4) && (!e.flareAt || elapsed - e.flareAt > 2.5)) {
        if (d < reach && facingMe && foeTokensFree(e)) {
          e.flareAt = elapsed;
          return foeGo(e, "flare");
        }
        if (Math.random() < D.evade) return foeEvade(e);
      }
    }
    // 5. A shield held up in his face: guard breakers.
    if ((e.type === "W" || e.D.ans) && foeSeen.guardSince !== null && elapsed - foeSeen.guardSince > FOE_AI.turtle && d < (e.D.ans ? e.D.ans.turtleAt : 1.7) && facingMe && foeTokensFree(e) && e.cool < 0.6) {
      foeStats.turtle++;
      foeSeen.guardSince = elapsed; // one breaker per raise
      if (e.D.ans) return foeGo(e, e.D.ans.turtle(d));
      return foeGo(e, Math.random() < 0.55 ? "kick" : "bash");
    }
    // 6. His back: pounce / lunge / thrust.
    if (foeFacingOfficer(e) < -0.3 && e.cool < 0.5 && foeTokensFree(e)) {
      const k = e.D.ans ? e.D.ans.back(d) : e.type === "C" ? (d > 6.2 && d < 9 ? "leap" : d > 2.2 && d < 6.2 ? "pounce" : d < 1.5 ? "bite" : null) : e.type === "W" ? (d > 3.5 && d < 8 ? (Math.random() < 0.4 ? "charge" : "lunge") : d > 1.6 && d < 3.1 ? "thrust" : d < 2.4 ? "combo" : null) : null;
      if (k) {
        foeStats.back++;
        return foeAttack(e, k);
      }
    }
    // 7. Its own attack when rested and a token is free.
    if (e.cool <= 0 && facingMe) {
      const k = foePick(e, d);
      if (k && foeTokensFree(e, !!FOE_MOVES[k].throws)) return foeAttack(e, k);
    }
  }
  // Hurt Crawler: flee and hide.
  if (e.type === "C" && careful && !e.fled) {
    e.fled = true;
    e.fleeing = true;
    e.hideT = 0;
    e.token = false;
    return;
  }
  // Thrower on another floor (a gallery): hold the perch and throw.
  if (D.ranged && Math.abs(player.y - e.p.y) > 1.6) {
    e.yaw = turn(e.yaw, toP, dt * D.turn);
    e.speed = 0;
    if (e.cool <= 0 && foeCanSee(e, player) && foeTokensFree(e, true) && d < 17) foeAttack(e, Math.random() < 0.3 && d > 4 ? "scatter" : "lob");
    return;
  }
  // ---- moving: take the slot ----
  const goal = foeGoal(e);
  e.guardUp = D.shield ? Math.min(1, e.guardUp + dt * 3) : 0;
  if (!goal) {
    e.speed = 0;
    return;
  }
  if (goal !== player) {
    e.speed = foeWalk(e, goal, D.run, dt);
    e.guardUp = 0;
    return;
  }
  let [near, far] = D.keep;
  if (careful && e.type === "W") (near = 2.6), (far = 3.4); // turtling, waiting to guard-counter
  if (careful && D.ranged) (near = 9), (far = 13);
  const ready = e.cool <= 0 && foeTokensFree(e) && !D.ranged;
  const want = ready ? (D.ans ? D.ans.ready : e.type === "C" ? (d > 4 ? 3.6 : 1.3) : 1.9) : (near + far) / 2;
  const bearing = foeSlotBearing(e);
  const target = vec(player.x + Math.sin(bearing) * want, e.p.y, player.z + Math.cos(bearing) * want);
  const off = flatDist(e.p, target);
  if (d > (D.runPast || far + 3)) {
    // Far: run in.
    e.speed = foeWalk(e, target, D.run, dt);
    e.guardUp = 0;
    return;
  }
  if (D.soldier && !D.ranged && d > far + 0.6 && !ready) {
    // Gatefront: a guarded walk in, shield up, about 1.3 m/s.
    e.speed = foeWalk(e, target, D.walk, dt);
    return;
  }
  if (D.ranged && d < near) {
    // Too close for a thrower: run (it flares or swings if caught: the move table handles that).
    // Back to its perch (staging) if that is away from him, else straight away.
    const perch = e.perchBack && flatDist(e.perchBack, player) > d + 1 && flatDist(e.perchBack, e.p) > 0.4;
    const away = perch ? e.perchBack : vec(e.p.x * 2 - player.x, e.p.y, e.p.z * 2 - player.z);
    const sp = d < 4 ? D.run : D.walk;
    const moved = foeWalk(e, away, sp, dt, false);
    e.yaw = turn(e.yaw, d < 4 ? Math.atan2(e.p.x - player.x, e.p.z - player.z) : toP, dt * D.turn);
    e.speed = moved > 0.2 ? (d < 4 ? sp : -sp) : 0;
    return;
  }
  if (off > 0.35) {
    // Strafe toward the slot, facing him (shield up for a Watchman).
    const sp = off > 2.5 ? D.walk * 1.3 : D.circle;
    const before = e.p.clone();
    foeWalk(e, target, sp, dt, false);
    e.yaw = turn(e.yaw, toP, dt * D.turn);
    const mv = e.p.clone().sub(before);
    const side = Math.sin(Math.atan2(mv.x, mv.z) - e.yaw);
    e.side = side > 0 ? 1 : -1;
    e.speed = mv.length() / dt;
    e.strafe = side;
  } else {
    e.yaw = turn(e.yaw, toP, dt * D.turn);
    e.strafe = 0;
    e.speed = 0;
    // In his slot a soldier never stands frozen (Reid: "static unless they're in the middle of an attack"): a slow
    // guarded shuffle one way, a beat, the other way; now and then a shield clang to menace while he waits a turn.
    if ((D.soldier && !D.ranged) || D.drift) foeGuardDrift(e, dt, d);
  }
}
const FOE_DRIFT = { speed: 0.55, go: [0.9, 1.8], hold: [0.25, 0.7], menace: [4, 8] };
function foeGuardDrift(e, dt, d) {
  e.driftT -= dt;
  if (e.driftT <= 0) {
    // go one way, hold, go (usually) the other way; sometimes half a step in or out
    const moving = e.drift !== 0;
    e.drift = moving ? 0 : Math.random() < 0.7 ? -(e.lastDrift || (Math.random() < 0.5 ? 1 : -1)) : e.lastDrift || 1;
    if (e.drift) e.lastDrift = e.drift;
    e.driftIn = moving ? 0 : (Math.random() - 0.5) * 0.6;
    const DR = e.D.drift || FOE_DRIFT,
      [a, b] = e.drift ? DR.go : DR.hold;
    e.driftT = a + Math.random() * (b - a);
  }
  if (e.drift) {
    const toP = direction(e.p, player),
      side = toP + (e.drift * Math.PI) / 2,
      s = (e.D.drift || FOE_DRIFT).speed * dt;
    foeStep(e, Math.sin(side) * s + Math.sin(toP) * s * e.driftIn, Math.cos(side) * s + Math.cos(toP) * s * e.driftIn);
    e.strafe = e.drift;
  }
  if (!e.token && e.cool <= 0 && !foeTokensFree(e) && elapsed > (e.menaceAt || 0)) {
    e.menaceAt = elapsed + FOE_DRIFT.menace[0] + Math.random() * (FOE_DRIFT.menace[1] - FOE_DRIFT.menace[0]);
    if (e.D.shield && d < 6) e.guardJolt = 0.35, sfxBlock(0.25);
  } else if (!e.menaceAt) e.menaceAt = elapsed + 2 + Math.random() * 4;
}

// ---- ambient life while waiting (idle) ----
function foeIdle(e, dt) {
  e.idleT = (e.idleT ?? 1 + Math.random() * 3) - dt;
  if (e.patrol) {
    if (e.pause > 0) {
      e.pause -= dt;
      e.speed = 0;
      e.look = Math.sin(e.pause * 1.4) * 0.8; // looks along the room at each corner
      return;
    }
    const goal = e.patrol[e.patrolI % e.patrol.length];
    e.speed = foeWalk(e, goal, e.D.walk * 0.7, dt);
    e.look = 0;
    if (flatDist(e.p, goal) < 0.3) {
      e.patrolI++;
      e.pause = 1.2 + Math.random() * 1.6;
    }
    return;
  }
  // Busy at their prop (staging): stay at it, glance round now and then; foe-anim.js holds the activity.
  if (e.busy) {
    if (flatDist(e.p, e.home) > 0.3) {
      e.speed = foeWalk(e, e.home, e.D.walk * 0.6, dt);
      return;
    }
    e.speed = 0;
    e.yaw = turn(e.yaw, e.homeYaw, dt * 2);
    if (e.idleT <= 0) (e.idleT = 3 + Math.random() * 5), (e.idleLook = Math.random() < 0.4 ? (Math.random() - 0.5) * 1.6 : 0);
    e.look = T.MathUtils.lerp(e.look || 0, (e.idleLook || 0) * 0.6, 1 - Math.exp(-dt * 2));
    return;
  }
  // Sentries: look round, shift weight, take a few steps about their post, come back.
  if (!e.idleGoal && e.idleT <= 0) {
    e.idleT = 3 + Math.random() * 4;
    const r = Math.random();
    if (r < 0.45) {
      const a = e.homeYaw + (Math.random() - 0.5) * 2.4,
        dist = 0.6 + Math.random() * 1.0;
      e.idleGoal = e.home.clone().add(vec(Math.sin(a) * dist, 0, Math.cos(a) * dist));
    } else e.idleLook = (Math.random() - 0.5) * 2.0;
  }
  if (e.idleGoal) {
    e.speed = foeWalk(e, e.idleGoal, e.D.walk * 0.5, dt);
    if (flatDist(e.p, e.idleGoal) < 0.25 || e.stuck > 0.6) e.idleGoal = null;
  } else {
    e.speed = 0;
    if (flatDist(e.p, e.home) > 2.2) e.idleGoal = e.home.clone();
    e.yaw = turn(e.yaw, e.homeYaw + (e.idleLook || 0) * 0.5, dt * 1.2);
  }
  e.look = T.MathUtils.lerp(e.look || 0, (e.idleLook || 0) * 0.6, 1 - Math.exp(-dt * 2));
}
