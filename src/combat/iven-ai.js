/* Iven's move-choice AI (0.42.0, Reid: "much too easy"; Luke's playtest: "picks moves for damage and for
   self-preservation"; plan: project files iven-ai/plan.md). Before this he chose by distance and dice and
   never looked at the officer. Now:
   - READS: he sees the officer a reaction time late (Isshin leans away 0.17-0.33 s after a swing starts;
     Godfrey and Hoarah Loux answer a flask in 0.05-0.15 s, Margit in ~0.9 s; Astra's reaction-timing PDF,
     uploads 1be3c715) and answers flasks, whiffed blows, early rolls, a raised shield and backing off.
   - SCORING: every move is scored by expected damage (will it reach in time, given what the officer is
     doing) against how long it leaves him open, then picked softly so he stays varied.
   - SELF-PRESERVATION: he hops or skips out of the officer's swings (and counters 0-0.23 s after he lands,
     as Isshin does), leaves instead of trading after two quick cuts, and gets desperate when low.
   - STRINGS: longer strings in phase two (Margit phase two: 60% of strings 3+ attacks), steps inside them.
   Tune IVEN_AI. ?iven=easy|hard scales it for testing; ?iven=old turns all of it off (the 0.41.1 AI). */
const IVEN_AI = {
  on: true,
  react: [0.18, 0.14], // seconds late he sees the officer (phase one, two)
  // Answering a swing that starts inside his reach while he is free (or late in his own recovery).
  evade: {
    p: [0.45, 0.55], // per swing, before adapting (0.43.0, Reid: "dodge more of our attacks"; was 0.35 / 0.5)
    chained: [0.8, 0.9], // a swing that follows another within `string` s, or a 2nd/3rd cut: pecks only
    string: 1.0,
    heavy: 0.25, // extra chance against a heavy (long wind, easy to read)
    adapt: 0.05, // extra chance per cut that landed on him in the last 12 s
    adaptCap: 0.25,
    late: 0.7, // share of the chance left when he is in the last part of his own recovery
    lateFrom: 0.25, // ... from this share of the recovery on (Gehrman, Malenia: a hop out of the follow-through)
    reach: 3.4, // metres: he only evades swings started this close
    maxRun: 3, // never more than this many evasions back to back (was 2)
    counter: 0.75, // chance he counters straight out of the landing (else he circles)
  },
  flask: { p: [0.75, 0.9], near: 2.6 }, // answer a flask; near: metres where he strikes outright, else he closes
  whiff: { p: [0.65, 0.85], reach: 3.3 }, // a swing that missed next to him: fastest blow that reaches, no cooldown
  // Rolling early on reflex: he learns how far ahead of contact the officer rolls and, once he has a few
  // samples, holds the tell so contact comes just after the roll ends (Astra: delayed blows landed
  // 0.43-0.65 s after the roll started; our roll is invulnerable for all of its 0.59 s).
  rollRead: { min: 3, p: [0.45, 0.6], after: 0.68, cap: 0.55, window: 8 },
  // Two cuts land within this many seconds and the 3-hit punish isn't ready: he hops out.
  retreat: { hits: 2, within: 2.2, p: [0.55, 0.65] },
  // The officer playing passive (far off, drinking, standing still): meter fills, then he closes hard.
  passive: { far: 4.2, full: 2.2 },
  temperature: [0.25, 0.18], // softness of the pick (lower = always the best move)
  risk: 7, // damage-points per second he stays open after a miss with the officer close
  third: [0.15, 0.4], // chance a chained move adds a third
  stepString: [0.2, 0.3], // chance a chain goes through a step (sweep, skip, cast; hook, hop, slam)
};
// Reach (metres, Iven's centre to the officer, officer standing) and time to contact at unit wind, measured
// with tools/review/iven_ai.py reach (officer standing still, no hold).
const AI_MOVES = {
  hook: { min: 0, max: 2.25, hit: 0.86, wide: 0.6 },
  upswing: { min: 0, max: 1.6, hit: 0.7, wide: 0.5, behind: 1 },
  shoulder: { min: 0, max: 3.25, hit: 1.1, wide: 0.3, guardBreak: 1 },
  sweep: { min: 0, max: 3.0, hit: 1.15, wide: 1, behind: 0.7 },
  whirl: { min: 0, max: 2.3, hit: 1.12, wide: 1, behind: 1 },
  slam: { min: 0, max: 4.5, hit: 1.26, wide: 0.35, guardBreak: 0.8 },
  cast: { min: 1.6, max: 6, hit: 1.2, wide: 0.4, poke: 1 },
  leap: { min: 2.1, max: 5.75, hit: 1.12, wide: 0.7 },
  chainspin: { min: 1.3, max: 3.7, hit: 1.65, wide: 1, behind: 1 }, // 0.44.1: back to the 0.43.1 rate (Reid: "waaay too much" at favour 2.2)
};
const ivenAI = {
  seen: { attack: null, attackAt: 0, attackD: 0, heavy: false, missed: false, drink: null, drinkAt: 0, roll: 0, rollAt: 0 },
  pending: null, // {kind, at}: a read waiting for its reaction time
  run: 0, // evasions in a row
  cuts: [], // times cuts landed on him
  early: [], // [time, seconds the roll came before contact]
  passive: 0,
  stats: { evades: 0, flask: 0, whiff: 0, rollReads: 0, retreats: 0, strings: 0, thirds: 0, picks: {} },
};
(() => {
  const q = (location.search.match(/[?&]iven=(\w+)/) || [])[1];
  if (q === "old") IVEN_AI.on = false;
  const scale = q === "easy" ? 0.5 : q === "hard" ? 1.3 : 1;
  if (scale !== 1) {
    IVEN_AI.react = IVEN_AI.react.map((r) => r + (scale < 1 ? 0.12 : -0.04));
    for (const k of ["evade", "flask", "whiff", "rollRead", "retreat"]) IVEN_AI[k].p = IVEN_AI[k].p.map((p) => Math.min(0.95, p * scale));
  }
})();
function ivenAIReset() {
  Object.assign(ivenAI.seen, { attack: null, drink: null, roll: 0, lastEnd: -9 });
  ivenAI.pending = null;
  ivenAI.run = 0;
  ivenAI.cuts.length = 0;
  ivenAI.passive = 0;
}
const aiPhase = () => (iven2.quick ? 1 : 0);
const aiLow = () => guard < ivenMaxGuard() * 0.3;
// Is he free to answer (no move, or a step, or late enough in his recovery)?
// The big openings stay open (0.43.0): the grate catch, the crater, the shockwave, the dizzy spins.
const AI_OPEN = { punish: 1, skyfall: 1, whirl: 1, chainspin: 1 };
function aiFree(late) {
  if (!move) return true;
  if (AI_OPEN[move.type] || move.stuck) return false;
  // A flask is worth dropping a wind-up he has only just begun (before the tell shows).
  if (late === "flask" && !move.step && move.t < 0.3) return true;
  if (move.step) return !!(late === "flask" && !move.evade);
  const r = move.t - move.wind - move.active;
  // A chained cut: he hops out from the end of his hit window on.
  if (late === "chained") return r > 0 && !(move.queue && move.queue.length);
  return late && r > move.recover * IVEN_AI.evade.lateFrom && !(move.queue && move.queue.length);
}
// Watch the officer every frame; act on what was seen once the reaction time has passed.
function ivenAIWatch(dt) {
  if (!IVEN_AI.on || phase !== "duel") return;
  const S = ivenAI.seen,
    d = flatDist(keeper, player),
    now = clock;
  // A new swing.
  if (attack && attack !== S.attack) {
    // Part of a string: a 2nd/3rd cut of a combo, or close on the heels of the last swing.
    S.chained = attack.combo > 1 || now - (S.lastEnd || -9) < IVEN_AI.evade.string;
    S.attack = attack;
    S.attackAt = now;
    S.missed = false;
    S.heavy = !!attack.heavy;
    const front = Math.cos(direction(player, keeper) - knight.rig.rotation.y) > 0.3;
    if (front && d < IVEN_AI.evade.reach) ivenAI.pending = { kind: "swing", at: now, heavy: S.heavy, chained: S.chained };
  }
  if (!attack && S.attack) S.lastEnd = now;
  if (!attack) S.attack = null;
  // Its hit window closed without landing: a whiff next to him; he answers into the recovery.
  const M = attack && attackMove();
  if (M && !S.missed && !attack.hit && attack.time > M.hit[1]) {
    S.missed = true;
    if (d < IVEN_AI.whiff.reach && (!ivenAI.pending || ivenAI.pending.kind === "swing")) ivenAI.pending = { kind: "whiff", at: now };
  }
  // A flask.
  if (drinkAct && drinkAct !== S.drink) {
    S.drink = drinkAct;
    ivenAI.pending = { kind: "flask", at: now };
  }
  if (!drinkAct) S.drink = null;
  // A roll during his wind-up: how far ahead of contact it came.
  if (roll > 0 && !S.roll) {
    S.rollAt = now;
    const m = move;
    if (m && !m.step && m.type !== "skyfall" && m.type !== "punish" && m.t < m.wind) {
      const contact = m.wind + (AI_MOVES[m.type] ? Math.max(0, AI_MOVES[m.type].hit - m.baseWind) : 0.1);
      ivenAI.early.push([now, contact - m.t]);
      if (ivenAI.early.length > IVEN_AI.rollRead.window) ivenAI.early.shift();
    }
  }
  S.roll = roll;
  // The passive meter.
  const still = !attack && !roll && walkSpeed < 0.3;
  if (drinkAct || (d > IVEN_AI.passive.far && !move) || (still && d > 2.6)) ivenAI.passive += dt;
  else ivenAI.passive = Math.max(0, ivenAI.passive - dt * 2);
  const P = ivenAI.pending;
  if (!P || now - P.at < IVEN_AI.react[aiPhase()]) return;
  ivenAI.pending = null;
  if (playerDown()) return;
  if (P.kind === "swing") aiEvade(P, d);
  else if (P.kind === "whiff") aiWhiff(d);
  else if (P.kind === "flask") aiFlask(d);
}
function aiEvade(P, d) {
  const E = IVEN_AI.evade,
    ph = aiPhase();
  if (!attack || ivenAI.run >= E.maxRun) return;
  const late = !!move;
  if (!aiFree(P.chained ? "chained" : true)) return;
  const recent = ivenAI.cuts.filter((t) => clock - t < 12).length;
  let p = (P.chained ? E.chained[ph] : E.p[ph]) + (P.heavy ? E.heavy : 0) + Math.min(E.adaptCap, recent * E.adapt);
  if (aiLow()) p += 0.15;
  if (late && !P.chained) p *= E.late;
  if (ivenRand() >= p) {
    ivenAI.run = 0;
    return;
  }
  // Back from a heavy or when crowded; otherwise to the side away from his last circle.
  const back = P.heavy || d < 1.6 || ivenRand() < 0.4;
  const type = back ? (aiLow() && ivenRand() < 0.5 ? "hopBackHigh" : "hopBack") : ivenRand() < 0.5 ? "skipL" : "skipR";
  move = null;
  startStep(type, ivenRand() < E.counter ? "*" : null, { counter: true });
  move.evade = true;
  ivenAI.run++;
  ivenAI.stats.evades++;
  event("evade");
}
function aiWhiff(d) {
  if (ivenRand() >= IVEN_AI.whiff.p[aiPhase()] || !aiFree(true)) return;
  const type = aiBest(d, { fast: true });
  if (!type) return;
  move = null;
  cooldown = 0;
  ivenAI.stats.whiff++;
  chooseMove(type, { scale: 0.8 });
}
function aiFlask(d) {
  if (ivenRand() >= IVEN_AI.flask.p[aiPhase()] || !aiFree("flask")) return;
  move = null;
  cooldown = 0;
  ivenAI.stats.flask++;
  event("flask punish");
  if (d < IVEN_AI.flask.near) return chooseMove(aiBest(d, { fast: true }) || "hook", { scale: 0.8 });
  if (d < AGILITY.glide.to * IVEN_SIZE && d < SKY.far + 1.5) return startStep("glide", aiBest(1.8, { fast: true }) || "sweep", { carry: AGILITY.glide.carry, scale: 0.8 });
  chooseMove("skyfall");
}
// Called from ivenStruck for every cut that lands on him.
function ivenAIStruck() {
  if (!IVEN_AI.on) return;
  ivenAI.cuts.push(clock);
  if (ivenAI.cuts.length > 8) ivenAI.cuts.shift();
}
// After a cut lands and the punish didn't fire: two quick cuts, he leaves instead of trading.
function ivenAIRetreat() {
  if (!IVEN_AI.on || playerDown()) return false;
  const R = IVEN_AI.retreat,
    n = ivenAI.cuts.filter((t) => clock - t < R.within).length;
  // The 3-hit punish is the stronger answer when it's ready: let the third cut come.
  if (n < R.hits || punishReady() || !aiFree(true) || ivenRand() >= R.p[aiPhase()] + (aiLow() ? 0.15 : 0)) return false;
  ivenAI.cuts.length = 0;
  move = null;
  startStep(aiLow() ? "hopBackHigh" : "hopBack", ivenRand() < 0.6 ? "*" : null);
  move.evade = true;
  ivenAI.stats.retreats++;
  event("retreat");
  return true;
}
// Expected-damage score of a move right now. opts.fast: only the quickest answers.
function aiScore(type, d, behind, opts = {}) {
  const A = AI_MOVES[type];
  if (!A) return -1;
  if (d > A.max + 0.15 || d < A.min) return -1;
  if (behind && !A.behind) return -1;
  const ph = aiPhase();
  const windScale = ph ? 0.82 : 0.92;
  const tHit = A.hit * windScale;
  if (opts.fast && tHit > 1.1) return -1; // the quick answers: hook, upswing, yoke, sweep
  let p = 0.55; // an alert officer rolls most blows
  // The edge of the reach is less sure.
  p *= 1 - 0.4 * clamp((d - (A.max - 0.6)) / 0.6, 0, 1);
  if (behind) p *= A.behind;
  // What is the officer doing?
  if (attack) {
    const M = attackMove(),
      canRollAt = (M ? M.dodgeAt : 0.6) - attack.time;
    p *= tHit < canRollAt + 0.15 ? 1.6 : 0.85; // he can't roll out of his own swing in time
  }
  if (roll > 0) p *= 0.6 + 0.6 * A.wide; // wide blows catch the roll's end
  if (drinkAct) p *= 1.6;
  if (stamina < 22) p *= 1.5; // can't roll twice
  if (typeof guarding !== "undefined" && guarding > 0.5) {
    if (A.guardBreak) p *= 1 + A.guardBreak;
    else if (A.poke) p *= 0.35;
    else p *= 0.6;
  }
  const dmg = IVEN_DAMAGE[type] || 20;
  // Risk: how long he stands open after it if it misses, weighed by how close the officer is.
  const base = moves[type],
    open = base.active * 0.5 + base.recover,
    close = clamp((3.2 - d) / 2, 0, 1);
  let risk = open * IVEN_AI.risk * close * (attack ? 0.6 : 1);
  if (aiLow()) risk *= 1.6; // careful when hurt
  // A slow wind-up point-blank while he's being cut is the worst choice there is.
  if (attack && d < 2.2 && tHit > 0.95) risk += 15;
  return Math.max(0.5, (p * dmg - risk + 18) * (A.favour || 1));
}
function aiBest(d, opts = {}) {
  const behind = Math.cos(direction(keeper, player) - iven.rig.rotation.y) < -0.15;
  let best = null,
    bv = 0;
  for (const k in AI_MOVES) {
    const v = aiScore(k, d, behind, opts);
    if (v > bv) (bv = v), (best = k);
  }
  return best;
}
// The weights chooseMove picks from (pickWeighted keeps the no-three-in-a-row rule).
function ivenAIWeights(d, behind) {
  const T = IVEN_AI.temperature[aiPhase()],
    sc = {};
  let top = 0;
  for (const k in AI_MOVES) {
    const v = aiScore(k, d, behind);
    if (v > 0) (sc[k] = v), (top = Math.max(top, v));
  }
  const w = {};
  for (const k in sc) w[k] = Math.exp((sc[k] / top - 1) / T);
  return Object.keys(w).length ? w : null;
}
// The rolled-early habit: extra hold for a holdable move, or 0.
function ivenAIRollHold(type) {
  const R = IVEN_AI.rollRead,
    A = AI_MOVES[type];
  if (!IVEN_AI.on || !A || !AGILITY.holds[type]) return 0;
  const recent = ivenAI.early.filter((e) => clock - e[0] < 60);
  if (recent.length < R.min) return 0;
  const lead = recent.reduce((s, e) => s + e[1], 0) / recent.length; // seconds before contact he rolls
  // Contact should come R.after s after his usual roll; it would come `lead` s after it.
  const extra = R.after - lead;
  if (extra < 0.12 || ivenRand() >= R.p[aiPhase()]) return 0;
  ivenAI.stats.rollReads++;
  return Math.min(R.cap, extra);
}
// What follows a move in a chain: scored among the moves that flow out of it, sometimes through a step.
const AI_FLOWS = {
  sweep: ["slam", "hook", "upswing", "cast"],
  hook: ["sweep", "upswing", "slam"],
  shoulder: ["sweep", "hook"],
  upswing: ["slam", "sweep"],
  slam: ["sweep", "hook"],
  whirl: ["slam", "upswing"],
  leap: ["sweep", "hook", "whirl"],
  cast: ["sweep", "leap"],
  skyfall: ["sweep", "hook"],
  chainspin: [],
};
function ivenAIFollow(type, depth) {
  if (!IVEN_AI.on) return null;
  const ph = aiPhase();
  if (depth > 0 && ivenRand() >= IVEN_AI.third[ph]) return null;
  const flows = AI_FLOWS[type];
  if (!flows) return null;
  // Where the officer will roughly be after this blow: about the same distance, or further if he rolled.
  const d = flatDist(keeper, player) + (roll > 0 ? 1.5 : 0);
  let w = {};
  for (const k of flows) {
    const v = aiScore(k, d, false);
    if (v > 0) w[k] = v;
  }
  const keys = Object.keys(w);
  if (!keys.length) return null;
  let r = ivenRand() * keys.reduce((s, k) => s + w[k], 0),
    next = keys[0];
  for (const k of keys) if ((r -= w[k]) <= 0) { next = k; break; }
  if (depth > 0) ivenAI.stats.thirds++;
  ivenAI.stats.strings++;
  // Through a step: a side-skip before a reach blow, a back-hop before the slam.
  if (ivenRand() < IVEN_AI.stepString[ph] && (next === "cast" || next === "slam" || next === "leap"))
    return [next === "slam" ? "hopBack" : ivenRand() < 0.5 ? "skipL" : "skipR", next];
  return [next];
}
