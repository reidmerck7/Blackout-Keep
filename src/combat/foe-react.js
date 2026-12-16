/* Gatefront hit reactions, commitment and collapse deaths (0.51.0; plan: project files enemy-revamp/gatefront-plan.md B,
   beats from Astra's Gatefront frame study, review: project files enemy-revamp/astra-gatefront-review.md).

   Until now every hit played the same 0.6 s flinch. Now the reaction depends on the blow and where it came from:
   - flinch (a light cut): ~0.35 s, the head and chest knocked away from the blow (front, back, left or right);
   - stumble (the second cut inside 1.2 s, or a running light): two real steps back, ~0.5 m, then the guard comes back;
   - heavy (the two-handed heavy): Astra's three beats, recoil at the flash, opened up at a crest ~0.5 s, folded at
     ~0.85-1.1 s, rising from ~1.3 s, upright ~1.7 s (scaled a little under the soldier's 2.0 s);
   - guard break (a heavy into the shield, or the shield's stamina spent): the shield arm swings out first, then the
     chest folds; lowest ~1.3-1.6 s, upright ~2.2 s;
   - parry reel (for the parry thread: foeReact(e, "parry")): the arms fly apart in 0.05 s, folded by 0.5 s, held low;
   - knockdown (the sprint heavy): over away from the blow, a beat on the floor, a ~1.5 s get-up you can punish.
   Everything but the flinch leaves the foe open (opening damage, foeExposed). A bigger reaction is never cut short by
   a smaller one. Keys are built per blow direction at the start, then run through foe-anim.js's spring layer.

   Commitment (FOE_COMMIT): a soldier tracks you through the first ~40% of its wind-up only. After that it turns at
   most 90 deg/s, and the step-in carries on the way it was aimed. The Gaoler keeps his measured tracking.

   Deaths: the shared ragdoll (collapse.js, script "foeDeath") folds the body under its weight away from the killing
   blow, legs first; ~0.6-0.75 s to the ground (Astra S4). The weapon stays in the hand. Tune FOE_REACT here. */
const FOE_COMMIT = { at: 0.4, cap: Math.PI / 2, on: !/[?&]commit=off\b/.test(location.search) };
// rec: recoil away from the blow (rad on the spine; chest half, neck 0.8); fold: bent forward whatever the side;
// arms: thrown out; by: hips down (m). bx: the whole body tipped over (knockdown, rad, away from the blow).
const FOE_REACT = {
  flinch: { dur: 0.35, rank: 1, open: false, steps: [[0.02, 0.2, 0.08]],
    keys: [[0, {}], [0.06, { rec: 0.34, arms: 0.22, by: -0.03 }], [0.35, {}]] },
  stumble: { dur: 0.95, rank: 2, open: true, steps: [[0.04, 0.42, 0.3], [0.4, 0.78, 0.2]],
    keys: [[0, {}], [0.07, { rec: 0.42, arms: 0.35, by: -0.05 }], [0.35, { rec: 0.25, fold: 0.1, arms: 0.2, by: -0.08 }], [0.7, { rec: 0.08, fold: 0.12, by: -0.05 }], [0.95, {}]] },
  heavy: { dur: 1.7, rank: 3, open: true, steps: [[0.04, 0.55, 0.5]],
    keys: [[0, {}], [0.07, { rec: 0.5, arms: 0.4, by: -0.04 }], [0.5, { rec: 0.4, arms: 0.6, by: -0.06 }], [0.85, { fold: 0.55, arms: 0.15, by: -0.22 }], [1.1, { fold: 0.5, by: -0.24 }], [1.3, { fold: 0.38, by: -0.17 }], [1.7, {}]] },
  guardbreak: { dur: 2.2, rank: 3, open: true, steps: [[0.05, 0.7, 0.6]],
    keys: [[0, {}], [0.12, { rec: 0.25, shield: 1, by: -0.03 }], [0.45, { rec: 0.15, fold: 0.25, shield: 0.8, arms: 0.3, by: -0.1 }], [1.3, { fold: 0.55, shield: 0.3, hang: 1, by: -0.25 }], [1.6, { fold: 0.52, shield: 0.25, hang: 1, by: -0.24 }], [2.2, {}]] },
  parry: { dur: 1.5, rank: 3, open: true, steps: [[0.03, 0.4, 0.3]],
    keys: [[0, {}], [0.05, { rec: 0.35, apart: 1, by: -0.02 }], [0.5, { fold: 0.5, apart: 0.5, hang: 0.6, by: -0.2 }], [0.9, { fold: 0.48, hang: 0.8, by: -0.2 }], [1.5, {}]] },
  knockdown: { dur: 2.8, rank: 4, open: true, steps: [[0.03, 0.5, 0.7]], down: true,
    keys: [[0, {}], [0.08, { rec: 0.5, arms: 0.4 }], [0.55, { bx: 1.45, by: -0.72, neckUp: 0.4, arms: 0.7 }], [1.25, { bx: 1.45, by: -0.74, neckUp: 0.3, arms: 0.6 }],
      [1.75, { bx: 0.6, by: -0.55, fold: 0.6, knees: 1 }], [2.25, { bx: 0.15, by: -0.38, fold: 0.45, knees: 0.6 }], [2.8, {}]] },
};
// Light cuts inside this window stack into a stumble (the second) — once per string.
const FOE_STUMBLE = { within: 1.2 };
// The Watchman's shield has stamina: each blocked cut costs, it comes back after a short rest, and empty it breaks.
const FOE_SHIELD_STA = { max: 100, light: 34, rest: 0.8, regen: 25 };

// Turn the symbolic key channels into joint rotations for a blow from local angle a (0 = in front, + = his left).
function foeReactKeys(R, a, crawl) {
  const fb = Math.cos(a),
    lr = Math.sin(a),
    away = fb >= -0.3 ? 1 : -1; // knocked over backward unless the blow came from behind
  return R.keys.map(([t, k]) => {
    const P = {};
    const add = (j, x, y, z) => {
      const o = P[j] || (P[j] = [0, 0, 0]);
      o[0] += x;
      o[1] += y;
      o[2] += z;
    };
    const rec = k.rec || 0,
      fold = k.fold || 0;
    if (rec) {
      // Away from the blow: back (front blow), forward (rear blow), leaning and twisting off a side blow.
      add("spine", -rec * fb, rec * lr * 0.5, rec * lr * 0.8);
      add("chest", -rec * fb * 0.5, rec * lr * 0.3, rec * lr * 0.4);
      add("neck", -rec * fb * 0.8, -rec * lr * 0.4, rec * lr * 0.3);
    }
    if (fold) add("spine", fold, 0, 0), add("chest", fold * 0.45, 0, 0), add("neck", fold * 0.3, 0, 0);
    if (k.arms) add("upperArmL", -k.arms * 0.5, 0, k.arms), add("upperArmR", -k.arms * 0.5, 0, -k.arms);
    if (k.shield) add("upperArmL", -0.35 * k.shield, -0.5 * k.shield, 1.15 * k.shield), add("forearmL", 0.6 * k.shield, 0, 0), add("chest", 0, 0.25 * k.shield, 0);
    if (k.apart) add("upperArmR", -0.9 * k.apart, 0, -1.0 * k.apart), add("forearmR", 0.3 * k.apart, 0, 0), add("upperArmL", -0.6 * k.apart, 0, 1.0 * k.apart);
    if (k.hang) add("upperArmL", 0.35 * k.hang, 0, 0.1 * k.hang), add("upperArmR", 0.35 * k.hang, 0, -0.1 * k.hang), add("forearmL", 0.4 * k.hang, 0, 0), add("forearmR", 0.4 * k.hang, 0, 0);
    if (k.neckUp) add("neck", -k.neckUp * away, 0, 0);
    if (k.knees && !crawl) add("thighL", -1.3 * k.knees, 0, 0.1), add("thighR", -1.3 * k.knees, 0, -0.1), add("shinL", 1.9 * k.knees, 0, 0), add("shinR", 1.9 * k.knees, 0, 0);
    if (k.by) P.by = k.by * (crawl ? 0.4 : 1);
    if (k.bx) P.bx = k.bx * away;
    return [t, P];
  });
}

// Start a reaction. from: world yaw from the foe toward the attacker.
function foeReact(e, kind, from) {
  const R = FOE_REACT[kind];
  if (!R || e.state === "dead") return;
  const cur = e.state === "stagger" && e.react;
  // A bigger reaction is never cut short by a smaller one (a cut into a guard-broken soldier lands as an opening).
  if (cur && FOE_REACT[cur.kind].rank > R.rank && cur.t < FOE_REACT[cur.kind].dur * 0.8) return;
  if (e.move) e.token = false;
  if (e.move && e.move.M.hook && typeof gaolerHookHome === "function" && e.f) gaolerHookHome(e.f);
  e.move = null;
  e.state = "stagger";
  e.t = 0;
  const a = (from ?? e.yaw) - e.yaw;
  e.react = { kind, R, t: 0, a, from: from ?? e.yaw, K: foeReactKeys(R, a, e.type === "C") };
  e.flinch = R.dur; // older readers (the parry thread, checks)
  e.flinchFrom = from;
  e.spr && delete e.spr.bx; // a knockdown's tip starts fresh
  event("foe " + e.id + " react " + kind);
  if (typeof foeSfxHurt === "function") foeSfxHurt(e, kind);
}
// Each update while staggered: the steps back along the blow, then back to the fight.
function foeReactUpdate(e, dt) {
  const r = e.react;
  if (!r) {
    // A stagger someone else started without a reaction (older code): the plain countdown.
    e.flinch -= dt;
    if (e.flinch <= 0) (e.state = "fight"), (e.cool = Math.min(e.cool, 0.25));
    return;
  }
  const t0 = r.t;
  r.t += dt;
  for (const [a, b, dist] of r.R.steps) {
    const u0 = clamp((t0 - a) / (b - a), 0, 1),
      u1 = clamp((r.t - a) / (b - a), 0, 1);
    if (u1 > u0) {
      const s = dist * (ease(u1) - ease(u0));
      foeStep(e, -Math.sin(r.from) * s, -Math.cos(r.from) * s);
    }
  }
  e.flinch = Math.max(0, r.R.dur - r.t);
  if (r.t >= r.R.dur) {
    e.state = "fight";
    e.react = null;
    e.cool = Math.min(e.cool, r.R.rank >= 3 ? 0.4 : 0.25);
    e.guardUp = 0;
  }
}
const foeReactOpen = (e) => e.state === "stagger" && (!e.react || e.react.R.open);
// The reaction's pose (foe-anim.js calls this in place of the old flinch keys). Returns the body tip (rad).
function foeReactPose(e, dt, acc) {
  const r = e.react;
  if (!r) return foeKeyLayer(e, FOE_KEYS.stagger, e.t, dt, acc), 0;
  foeKeyLayer(e, r.K, r.t, dt, acc);
  const P = foeKeyPose(r.K, r.t);
  return T.MathUtils.lerp(P.a.bx || 0, P.b.bx || 0, P.u);
}
// Which reaction a landed cut causes (foes.js foeStruck).
function foeReactKind(e, opts) {
  const { heavy, sprint, guardBroke, recent } = opts;
  if (guardBroke) return "guardbreak";
  if (heavy && sprint && !e.D.boss) return "knockdown";
  if (heavy) return e.D.boss ? "stumble" : "heavy";
  if (sprint || recent === 2) return "stumble";
  return "flinch";
}

// ---- the Watchman's shield stamina ----
function foeGuardUpdate(e, dt) {
  if (!e.D.shield) return;
  if (e.gsta === undefined) e.gsta = FOE_SHIELD_STA.max;
  e.gRest = (e.gRest || 0) + dt;
  if (e.gRest > FOE_SHIELD_STA.rest) e.gsta = Math.min(FOE_SHIELD_STA.max, e.gsta + FOE_SHIELD_STA.regen * dt);
}
// A blocked cut: true when it broke the guard.
function foeGuardSpend(e, cost) {
  if (e.gsta === undefined) e.gsta = FOE_SHIELD_STA.max;
  e.gRest = 0;
  e.gsta -= cost;
  if (e.gsta > 0) return false;
  e.gsta = FOE_SHIELD_STA.max * 0.6;
  return true;
}

// ---- collapse deaths ----
COLLAPSE_SCRIPTS.foeDeath = {
  // Astra S4: breakaway to ground 0.6-0.76 s; a rear finish pitches the upper body away first, the arms spread late.
  tone: {
    legs: (t) => pw(t, [[0, 0.85], [0.18, 0.45], [0.55, 0.0]]),
    torso: (t) => pw(t, [[0, 0.85], [0.4, 0.5], [0.85, 0.0]]),
    head: (t) => pw(t, [[0, 0.6], [0.35, 0.3], [0.9, 0.0]]),
    arms: (t) => pw(t, [[0, 0.6], [0.4, 0.3], [0.8, 0.0]]),
  },
  support: (t) => (t < 0.6 ? [pw(t, [[0, 1], [0.2, 0.9], [0.6, 0.3]]), pw(t, [[0, 0.4], [0.3, 0.2], [0.6, 0]])] : null),
  shove: [
    [0, "upperChest", 1.25, 0.05, 0],
    [0, "hips", 0.35, 0, 0],
    [0.45, "upperChest", 0.0, 0, 0.4],
  ],
  release: {},
  settle: 1.5,
  sleep: 2.4,
};
// Within this range the shown fighting foes keep a pose record for the ragdoll to start from.
const FOE_COLLAPSE = { track: 14, on: !/[?&]foedeath=old\b/.test(location.search) };
function foeCollapseTrack(e, dt) {
  if (!FOE_COLLAPSE.on || !e.f) return;
  const fighting = e.state === "fight" || e.state === "attack" || e.state === "stagger" || e.state === "burst" || e.state === "drop";
  if (!fighting || flatDist(e.p, player) > FOE_COLLAPSE.track) return (e.tracked = false);
  e.f.collapseZoneY = e.p.y;
  collapseUpdate(e.f, dt);
  e.tracked = true;
}
// At death: start the ragdoll (true) or let the keyed fall run (no pose record yet).
function foeCollapseStart(e) {
  if (!FOE_COLLAPSE.on || !e.f || !e.tracked) return false;
  e.f.collapseZoneY = e.p.y;
  collapseStart(e.f, "foeDeath", { from: player.clone() });
  return collapseActive(e.f);
}
