/* Poses for the zone's enemies (0.47.0). Each frame, per shown foe:
   1. locomotion: the officer's motion-capture walk / jog / run (officerClips, read only) blended by speed, or the
      Crawler's own four-legged gait;
   2. the type's carriage (the hollows' hunch, the Watchman's shield and sword, the Thrower's pot, the crawl);
   3. the state: an attack's keyed poses (FOE_KEYS), a flinch, waking, dropping in, dying.
   Keys are extra rotations [x, y, z] (radians, the control's local axes, applied after the base) per joint, and
   body offsets (by: down / up, bz: forward). Officer animation files are not changed. */
const FOE_CLIP_W = (v) => {
  const w = { stand: 0, walk: 0, jog: 0, run: 0 };
  v = Math.abs(v);
  if (v < 0.9) (w.stand = 1 - ease(v / 0.9)), (w.walk = 1 - w.stand);
  else if (v < 2.2) w.walk = 1;
  else if (v < 2.8) (w.jog = ease((v - 2.2) / 0.6)), (w.walk = 1 - w.jog);
  else w.run = 1;
  return w;
};
const _fq = new T.Quaternion(),
  _fq2 = new T.Quaternion(),
  _fe = new T.Euler(),
  _fv = new T.Vector3();
function foeSample(clip, phase, k, out) {
  const rows = clip.frames,
    n = rows.length,
    x = (((phase % 1) + 1) % 1) * n,
    i = Math.floor(x) % n,
    j = clip.loop ? (i + 1) % n : Math.min(i + 1, n - 1),
    u = x - Math.floor(x),
    o = k * 4;
  _fq.set(rows[i][o], rows[i][o + 1], rows[i][o + 2], rows[i][o + 3]);
  _fq2.set(rows[j][o], rows[j][o + 1], rows[j][o + 2], rows[j][o + 3]);
  return out.slerpQuaternions(_fq, _fq2, u);
}
function foeSampleOff(clip, phase, out) {
  const rows = clip.frames,
    n = rows.length,
    x = (((phase % 1) + 1) % 1) * n,
    i = Math.floor(x) % n,
    j = clip.loop ? (i + 1) % n : Math.min(i + 1, n - 1),
    u = x - Math.floor(x),
    o = officerClips.controls.length * 4;
  return out.set(
    T.MathUtils.lerp(rows[i][o], rows[j][o], u),
    T.MathUtils.lerp(rows[i][o + 1], rows[j][o + 1], u),
    T.MathUtils.lerp(rows[i][o + 2], rows[j][o + 2], u),
  );
}
// Carriage per type (always on), and the Crawler's crawl base.
const FOE_CARRY = {
  W: { spine: [0.14, 0, 0], neck: [0.12, 0, 0], upperArmR: [-0.3, 0, -0.12], forearmR: [-0.75, 0, 0], upperArmL: [-0.3, 0, 0.32], forearmL: [-0.55, 0, 0] }, // shield arm held off the hip (0.50.0)
  T: { spine: [0.2, 0, 0], chest: [0.08, 0, 0], neck: [0.15, 0, 0], upperArmR: [-0.35, 0, -0.1], forearmR: [-1.0, 0, 0], upperArmL: [-0.1, 0, 0.12], forearmL: [-0.3, 0, 0] },
  // The Gaoler: a heavy forward hunch, the hook hanging low in the right fist, the chain coil held at the left hip.
  G: { spine: [0.18, 0, 0], chest: [0.1, 0, 0], neck: [-0.05, 0, 0], upperArmR: [-0.15, 0, -0.15], forearmR: [-0.5, 0, 0], upperArmL: [-0.2, 0, 0.18], forearmL: [-0.9, 0, 0] },
  C: { hips: [0.75, 0, 0], spine: [0.35, 0, 0], chest: [0.3, 0, 0], neck: [-0.55, 0, 0], head: [-0.45, 0, 0],
    thighL: [-1.95, 0, 0.12], thighR: [-1.95, 0, -0.12], shinL: [2.25, 0, 0], shinR: [2.25, 0, 0], footL: [-0.5, 0, 0], footR: [-0.5, 0, 0],
    upperArmL: [-1.75, 0, 0.18], upperArmR: [-1.75, 0, -0.18], forearmL: [-0.35, 0, 0], forearmR: [-0.35, 0, 0], by: -0.52 },
};
const FOE_GUARD = { upperArmL: [-0.75, 0.25, 0.3], forearmL: [-1.05, 0, 0] }; // the Watchman's shield raised
// Attack keys: [time, pose]. Poses add to the carriage.
// The stance-broken kneel (parry.js): right knee down, left foot planted ahead, head over the lead thigh.
const KNEEL = { spine: [0.6, 0.1, 0], chest: [0.25, 0, 0], neck: [0.35, 0, 0], upperArmR: [0.35, 0, -0.25], forearmR: [0.2, 0, 0], upperArmL: [0.2, 0, 0.3], thighL: [-1.45, 0, 0], shinL: [1.5, 0, 0], thighR: [0.05, 0, 0], shinR: [1.75, 0, 0], by: -0.45, bz: -0.12 };
const FOE_KEYS = {
  combo: [
    [0, {}],
    [0.5, { spine: [0.05, -0.6, 0], chest: [0, -0.3, 0], upperArmR: [0.0, -0.55, -1.35], forearmR: [0.35, 0, 0] }],
    [0.62, { spine: [0.1, -0.45, 0], chest: [0, -0.2, 0], upperArmR: [0.05, -0.3, -1.35], forearmR: [0.45, 0, 0] }],
    [0.8, { spine: [0.2, 0.55, 0], chest: [0, 0.3, 0], upperArmR: [0.1, 1.55, -1.3], forearmR: [0.6, 0, 0], bz: 0.05 }],
    [1.05, { spine: [0.15, 0.5, 0], chest: [0, 0.35, 0], upperArmR: [-0.1, 1.7, -1.5], forearmR: [0.4, 0, 0] }],
    [1.38, { spine: [0.2, -0.55, 0], chest: [0, -0.3, 0], upperArmR: [0.1, -0.5, -1.3], forearmR: [0.6, 0, 0], bz: 0.05 }],
    [2.05, {}],
  ],
  overhead: [
    [0, {}],
    [0.75, { spine: [-0.2, -0.15, 0], upperArmR: [-2.55, 0, 0.1], forearmR: [-0.4, 0, 0], upperArmL: [-0.6, 0, 0.3], by: -0.04 }],
    [0.92, { spine: [-0.22, -0.15, 0], upperArmR: [-2.7, 0, 0.1], forearmR: [-0.5, 0, 0], by: -0.04 }],
    [1.08, { spine: [0.45, 0.1, 0], chest: [0.15, 0, 0], upperArmR: [-0.6, 0, 0.05], forearmR: [0.5, 0, 0], by: -0.12, bz: 0.1 }],
    [1.95, {}],
  ],
  bash: [
    [0, {}],
    [0.3, { spine: [0.05, -0.55, 0], upperArmL: [-1.0, 0.4, 0.35], forearmL: [-1.2, 0, 0], by: -0.05 }],
    [0.48, { spine: [0.2, 0.35, 0], upperArmL: [-1.45, -0.25, 0.2], forearmL: [-0.5, 0, 0], bz: 0.12 }],
    [1.2, {}],
  ],
  lob: [
    [0, {}],
    [0.7, { spine: [-0.15, -0.35, 0], upperArmR: [-2.5, 0, -0.35], forearmR: [-0.3, 0, 0], upperArmL: [-1.2, 0, 0.3] }],
    [0.92, { spine: [0.3, 0.2, 0], upperArmR: [-1.6, 0, -0.1], forearmR: [0.8, 0, 0], upperArmL: [-0.2, 0, 0.2] }],
    [1.6, {}],
  ],
  flick: [
    [0, {}],
    [0.35, { spine: [0, -0.5, 0], upperArmR: [-0.4, -0.7, -1.0], forearmR: [-0.4, 0, 0] }],
    [0.48, { spine: [0.15, 0.35, 0], upperArmR: [-1.3, 0.6, -0.5], forearmR: [0.9, 0, 0] }],
    [1.0, {}],
  ],
  panic: [
    [0, {}],
    [0.36, { spine: [0, -0.55, 0], upperArmR: [-0.2, -0.5, -1.3], forearmR: [0.3, 0, 0] }],
    [0.56, { spine: [0.2, 0.5, 0], upperArmR: [-0.1, 1.5, -1.2], forearmR: [0.6, 0, 0], bz: 0.05 }],
    [1.25, {}],
  ],
  pounce: [
    [0, {}],
    [0.42, { hips: [0.1, 0, 0], thighL: [-0.3, 0, 0], thighR: [-0.3, 0, 0], shinL: [0.2, 0, 0], shinR: [0.2, 0, 0], by: -0.12 }],
    [0.6, { hips: [-0.35, 0, 0], thighL: [1.3, 0, 0], thighR: [1.3, 0, 0], shinL: [-1.5, 0, 0], shinR: [-1.5, 0, 0], upperArmL: [-0.9, 0, 0], upperArmR: [-0.9, 0, 0] }],
    [0.86, { upperArmL: [-0.4, 0, 0], upperArmR: [-0.4, 0, 0], by: -0.05 }],
    [1.9, {}],
  ],
  flurry: [
    [0, {}],
    [0.32, { chest: [0, -0.35, 0], upperArmR: [-1.0, -0.3, -0.4], by: 0.04 }],
    [0.5, { chest: [0, 0.3, 0], upperArmR: [0.45, 0.6, -0.1] }],
    [0.62, { chest: [0, 0.35, 0], upperArmL: [-1.0, 0.3, 0.4] }],
    [0.74, { chest: [0, -0.3, 0], upperArmL: [0.45, -0.6, 0.1] }],
    [0.82, { chest: [0, -0.3, 0], upperArmR: [-1.0, -0.2, -0.3] }],
    [0.92, { chest: [0, 0.3, 0], upperArmR: [0.45, 0.5, -0.1] }],
    [1.55, {}],
  ],
  bite: [ // 0.51.3: a hound's bite and shake (the head worries side to side after the snap)
    [0, {}],
    [0.18, { neck: [0.35, 0, 0], head: [0.3, 0, 0], chest: [-0.1, 0, 0], by: 0.05 }],
    [0.28, { neck: [-0.5, 0, 0], head: [-0.4, 0, 0], chest: [0.25, 0, 0], bz: 0.15 }],
    [0.36, { neck: [-0.45, 0.35, 0], head: [-0.4, 0.2, 0], chest: [0.2, -0.15, 0], bz: 0.12 }],
    [0.44, { neck: [-0.45, -0.35, 0], head: [-0.4, -0.2, 0], chest: [0.2, 0.15, 0], bz: 0.1 }],
    [0.52, { neck: [-0.4, 0.25, 0], head: [-0.35, 0.15, 0], chest: [0.15, -0.1, 0], bz: 0.08 }],
    [0.85, {}],
  ],
  skitter: [[0, {}], [0.15, { by: 0.06, hips: [-0.15, 0, 0.25], chest: [0, 0, -0.2] }], [0.45, {}]],
  hop: [[0, {}], [0.12, { hips: [-0.3, 0, 0], thighL: [0.6, 0, 0], thighR: [0.6, 0, 0] }], [0.5, {}]],
  // Watchman: thrust, kick, guard counter, running lunge, steps.
  thrust: [
    [0, {}],
    [0.38, { spine: [-0.05, -0.45, 0], upperArmR: [-0.9, -0.6, -0.5], forearmR: [-1.2, 0, 0], upperArmL: [-1.0, 0.2, 0.3], forearmL: [-1.1, 0, 0] }],
    [0.58, { spine: [0.25, 0.3, 0], upperArmR: [-1.45, 0.1, -0.1], forearmR: [0.1, 0, 0], upperArmL: [-0.4, 0, 0.3], bz: 0.12, by: -0.08 }],
    [1.35, {}],
  ],
  kick: [
    [0, {}],
    [0.2, { thighR: [-1.3, 0, 0], shinR: [1.5, 0, 0], spine: [-0.15, 0, 0], by: 0.02 }],
    [0.36, { thighR: [-1.35, 0, 0], shinR: [0.1, 0, 0], spine: [-0.3, 0, 0], upperArmL: [-0.6, 0, 0.5] }],
    [0.6, { thighR: [-0.3, 0, 0], shinR: [0.6, 0, 0] }],
    [1.0, {}],
  ],
  counter: [
    [0, {}],
    [0.2, { spine: [0.05, -0.5, 0], upperArmR: [-0.1, -0.4, -1.35], forearmR: [0.3, 0, 0], upperArmL: [-0.75, 0.25, 0.3], forearmL: [-1.05, 0, 0] }],
    [0.4, { spine: [0.2, 0.5, 0], upperArmR: [0.1, 1.55, -1.3], forearmR: [0.6, 0, 0], upperArmL: [-0.75, 0.25, 0.3], forearmL: [-1.05, 0, 0], bz: 0.05 }],
    [1.05, {}],
  ],
  lunge: [
    [0, {}],
    [0.15, { spine: [0.35, 0, 0], upperArmR: [-0.4, -0.3, -0.8], forearmR: [0.2, 0, 0], upperArmL: [-0.9, 0.2, 0.3], forearmL: [-1.1, 0, 0], by: -0.08 }],
    [0.62, { spine: [0.38, -0.5, 0], upperArmR: [0.0, -0.55, -1.35], forearmR: [0.35, 0, 0], upperArmL: [-0.9, 0.2, 0.3], by: -0.17 }], // the low arrival, held (Astra)
    [0.86, { spine: [0.3, 0.55, 0], upperArmR: [0.1, 1.55, -1.3], forearmR: [0.6, 0, 0], by: -0.12, bz: 0.1 }],
    [1.7, {}],
  ],
  backstep: [[0, {}], [0.15, { spine: [-0.2, 0, 0], by: 0.04, thighL: [0.3, 0, 0], upperArmL: [-0.75, 0.25, 0.3], forearmL: [-1.05, 0, 0] }], [0.62, {}]],
  sidestep: [[0, {}], [0.15, { spine: [0, 0, 0.15], hips: [0, 0, -0.15], by: 0.03, upperArmL: [-0.75, 0.25, 0.3], forearmL: [-1.05, 0, 0] }], [0.55, {}]],
  // Thrower
  scatter: [
    [0, {}],
    [0.95, { spine: [-0.2, -0.5, 0], upperArmR: [-2.6, 0, -0.4], forearmR: [-0.3, 0, 0], upperArmL: [-1.3, 0, 0.3] }],
    [1.12, { spine: [0.2, -0.1, 0], upperArmR: [-1.8, 0.2, -0.2], forearmR: [0.6, 0, 0] }],
    [1.2, { spine: [0.3, 0.4, 0], upperArmR: [-1.5, 0.7, -0.1], forearmR: [0.8, 0, 0] }],
    [1.9, {}],
  ],
  // Astra T2 (Fort Haight defender, close range), final times: turns 0.1, ignites 0.17 at the chest, draws 0.33,
  // the hand goes high 0.53-0.63 and stays there as you rush in, leans 0.70, crest 0.73, the blast leaves at 0.77.
  flare: [
    [0, {}],
    [0.17, { spine: [0, -0.25, 0], upperArmR: [-0.7, -0.5, -0.5], forearmR: [-1.6, 0, 0], upperArmL: [-0.6, 0, 0.2], forearmL: [-1.2, 0, 0] }],
    [0.33, { spine: [-0.08, -0.35, 0], upperArmR: [-1.2, -0.3, -0.4], forearmR: [-1.4, 0, 0], upperArmL: [-0.4, 0, 0.25] }],
    [0.58, { spine: [-0.2, -0.4, 0], chest: [-0.1, -0.1, 0], upperArmR: [-2.5, 0, -0.3], forearmR: [-0.6, 0, 0], upperArmL: [-0.5, 0, 0.35], by: 0.02 }],
    [0.7, { spine: [-0.22, -0.42, 0], chest: [-0.12, -0.12, 0], upperArmR: [-2.6, 0, -0.3], forearmR: [-0.5, 0, 0], upperArmL: [-0.5, 0, 0.35], by: 0.02 }],
    [0.8, { spine: [0.3, 0.25, 0], chest: [0.1, 0.1, 0], upperArmR: [-1.5, 0.2, -0.2], forearmR: [0.0, 0, 0], bz: 0.1, by: -0.05 }],
    [1.75, {}],
  ],
  // Wake entrances.
  alertW: [[0, {}], [0.25, { spine: [-0.15, 0, 0], neck: [-0.25, 0, 0], upperArmR: [-1.2, 0.6, -0.3], forearmR: [-0.9, 0, 0], upperArmL: [-0.9, 0.2, 0.3], forearmL: [-1.0, 0, 0] }],
    [0.4, { spine: [0.1, 0, 0], upperArmR: [-1.0, 0.9, -0.2], forearmR: [-1.2, 0, 0], upperArmL: [-0.9, 0.2, 0.3], forearmL: [-1.0, 0, 0] }], [0.6, {}]],
  // The first to see you (0.51.1): sword arm out at you as he shouts.
  alertPoint: [[0, {}], [0.22, { spine: [-0.1, 0.3, 0], chest: [0, 0.15, 0], upperArmR: [-1.45, 0.15, -0.2], forearmR: [-0.15, 0, 0], neck: [-0.12, -0.25, 0], upperArmL: [-0.4, 0, 0.3] }],
    [0.7, { spine: [-0.08, 0.28, 0], chest: [0, 0.12, 0], upperArmR: [-1.4, 0.1, -0.2], forearmR: [-0.2, 0, 0], neck: [-0.1, -0.2, 0], upperArmL: [-0.4, 0, 0.3] }], [0.95, {}]],
  alertT: [[0, {}], [0.3, { upperArmR: [-1.3, 0.4, -0.2], forearmR: [-1.5, 0, 0], upperArmL: [-1.2, -0.3, 0.2], forearmL: [-1.2, 0, 0], neck: [0.2, 0, 0] }], [0.6, {}]],
  alertC: [[0, {}], [0.2, { neck: [-0.6, 0, 0], head: [-0.4, 0, 0], chest: [-0.3, 0, 0], by: 0.1 }], [0.45, {}]],
  // Parry reactions (parry.js, 0.49.3; Astra parry sheets 2A-2C and 3). Times from the parry (or the riposte).
  // parried: weapon arm thrown up and out, chest arched, then a short fold and back to guard by 1 s.
  reel_parried: [
    [0, {}],
    [0.12, { upperArmR: [-1.1, 0, -0.6], forearmR: [-0.3, 0, 0], spine: [-0.3, 0.25, 0], chest: [-0.15, 0.1, 0], neck: [-0.25, 0, 0], by: -0.03, bz: -0.1 }],
    [0.25, { upperArmR: [-1.15, 0, -0.65], forearmR: [-0.25, 0, 0], spine: [-0.28, 0.2, 0], chest: [-0.12, 0.1, 0], neck: [-0.22, 0, 0], by: -0.04, bz: -0.12 }],
    [0.5, { upperArmR: [-0.45, 0, -0.4], spine: [0.25, 0.1, 0], chest: [0.1, 0, 0], neck: [0.2, 0, 0], thighL: [-0.3, 0, 0], shinL: [0.4, 0, 0], by: -0.12, bz: -0.12 }],
    [1.0, {}],
  ],
  // broken (third parry): arched open to 0.45 s, folding from 0.67 s, on the right knee by 0.85 s, head over
  // the lead thigh, held; up from 3.2 s (PARRY.open), standing by 4.3 s.
  reel_broken: [
    [0, {}],
    [0.15, { upperArmR: [-1.2, 0, -0.7], forearmR: [-0.3, 0, 0], upperArmL: [-0.6, 0, 0.5], spine: [-0.35, 0, 0], chest: [-0.2, 0, 0], neck: [-0.3, 0, 0], by: -0.02, bz: -0.1 }],
    [0.45, { upperArmR: [-0.9, 0, -0.6], upperArmL: [-0.4, 0, 0.4], spine: [-0.25, 0, 0], chest: [-0.1, 0, 0], neck: [-0.2, 0, 0], by: -0.06, bz: -0.14 }],
    [0.67, { spine: [0.35, 0, 0], chest: [0.15, 0, 0], neck: [0.25, 0, 0], upperArmR: [0.1, 0, -0.2], upperArmL: [0.1, 0, 0.2], thighL: [-0.8, 0, 0], shinL: [0.9, 0, 0], thighR: [-0.2, 0, 0], shinR: [0.9, 0, 0], by: -0.25, bz: -0.14 }],
    [0.85, KNEEL],
    [3.2, { ...KNEEL, spine: [0.55, 0.1, 0], neck: [0.25, 0, 0] }],
    [3.8, { spine: [0.3, 0, 0], neck: [0.1, 0, 0], thighL: [-0.9, 0, 0], shinL: [1.0, 0, 0], thighR: [-0.5, 0, 0], shinR: [0.8, 0, 0], by: -0.25 }],
    [4.3, {}],
  ],
  // impaled (riposte clock): kneeling, jerked up and back on the stab at 1.05 s, hunched on the blade, pulled
  // toward the officer at 2.6-2.9 s; the pull at 3.0 s hands over to reel_shoved.
  reel_impaled: [
    [0, KNEEL],
    [1.0, KNEEL],
    [1.12, { spine: [-0.2, 0, 0], chest: [-0.2, 0, 0], neck: [-0.4, 0, 0], upperArmR: [-0.5, 0, -0.4], upperArmL: [-0.5, 0, 0.4], thighL: [-1.0, 0, 0], shinL: [1.1, 0, 0], thighR: [-0.4, 0, 0], shinR: [1.3, 0, 0], by: -0.28, bz: 0.04 }],
    [1.6, { spine: [0.45, 0, 0], chest: [0.2, 0, 0], neck: [0.2, 0, 0], upperArmR: [0.5, 0, -0.1], upperArmL: [0.5, 0, 0.1], forearmR: [0.4, 0, 0], forearmL: [0.4, 0, 0], thighL: [-1.0, 0, 0], shinL: [1.1, 0, 0], thighR: [-0.4, 0, 0], shinR: [1.3, 0, 0], by: -0.3, bz: 0.05 }],
    [2.6, { spine: [0.5, 0, 0], chest: [0.22, 0, 0], neck: [0.25, 0, 0], upperArmR: [0.55, 0, -0.1], upperArmL: [0.55, 0, 0.1], forearmR: [0.45, 0, 0], forearmL: [0.45, 0, 0], thighL: [-1.05, 0, 0], shinL: [1.15, 0, 0], thighR: [-0.4, 0, 0], shinR: [1.35, 0, 0], by: -0.32, bz: 0.06 }],
    [2.95, { spine: [0.62, 0, 0], chest: [0.25, 0, 0], neck: [0.3, 0, 0], upperArmR: [0.6, 0, -0.1], upperArmL: [0.6, 0, 0.1], thighL: [-1.1, 0, 0], shinL: [1.2, 0, 0], thighR: [-0.4, 0, 0], shinR: [1.4, 0, 0], by: -0.33, bz: 0.1 }],
    [4.0, { spine: [0.62, 0, 0], by: -0.33 }],
  ],
  // shoved (from the pull): thrown back off the blade onto his haunches, then up by 2 s.
  reel_shoved: [
    [0, { spine: [0.62, 0, 0], chest: [0.25, 0, 0], neck: [0.3, 0, 0], thighL: [-1.1, 0, 0], shinL: [1.2, 0, 0], thighR: [-0.4, 0, 0], shinR: [1.4, 0, 0], by: -0.33 }],
    [0.2, { spine: [-0.4, 0, 0], chest: [-0.25, 0, 0], neck: [-0.35, 0, 0], upperArmR: [-0.6, 0, -0.6], upperArmL: [-0.6, 0, 0.6], thighL: [-1.4, 0, 0], shinL: [1.6, 0, 0], thighR: [-1.3, 0, 0], shinR: [1.6, 0, 0], by: -0.55, bz: -0.15 }],
    [0.9, { spine: [0.2, 0, 0], neck: [0.2, 0, 0], upperArmR: [0.3, 0, -0.2], upperArmL: [0.3, 0, 0.2], thighL: [-1.4, 0, 0], shinL: [1.6, 0, 0], thighR: [-1.3, 0, 0], shinR: [1.6, 0, 0], by: -0.55, bz: -0.15 }],
    [1.5, { spine: [0.35, 0, 0], thighL: [-0.9, 0, 0], shinL: [1.0, 0, 0], thighR: [-0.5, 0, 0], shinR: [0.8, 0, 0], by: -0.25 }],
    [2.0, {}],
  ],
  stagger: [[0, {}], [0.08, { spine: [-0.32, 0.15, 0], chest: [-0.15, 0, 0], neck: [-0.3, 0, 0], upperArmL: [-0.5, 0, 0.5], upperArmR: [-0.5, 0, -0.5], by: -0.05, bz: -0.05 }], [0.6, {}]],
  // 0.48.2 variety (first-pass keys; the full animation revamp follows Astra's walk)
  sweep: [
    [0, {}],
    [0.6, { spine: [0.35, -0.75, 0], chest: [0, -0.35, 0], upperArmR: [0.2, -0.6, -1.0], forearmR: [0.2, 0, 0], thighL: [-0.6, 0, 0], shinL: [0.8, 0, 0], by: -0.28 }],
    [0.9, { spine: [0.4, 0.75, 0], chest: [0, 0.4, 0], upperArmR: [0.35, 1.5, -0.9], forearmR: [0.3, 0, 0], thighL: [-0.6, 0, 0], shinL: [0.8, 0, 0], by: -0.32, bz: 0.08 }],
    [1.2, { spine: [0.3, 0.6, 0], upperArmR: [0.2, 1.6, -1.0], by: -0.25 }],
    [1.75, {}],
  ],
  charge: [
    [0, {}],
    [0.25, { spine: [0.4, -0.25, 0], upperArmL: [-1.3, 0.35, 0.3], forearmL: [-1.25, 0, 0], neck: [-0.3, 0, 0], by: -0.1 }],
    [0.85, { spine: [0.5, -0.2, 0], upperArmL: [-1.5, 0.2, 0.2], forearmL: [-0.8, 0, 0], neck: [-0.4, 0, 0], by: -0.14, bz: 0.15 }],
    [1.1, { spine: [0.25, 0, 0], upperArmL: [-1.2, 0.2, 0.3], forearmL: [-1.0, 0, 0] }],
    [1.8, {}],
  ],
  feint: [
    [0, {}],
    [0.7, { spine: [-0.2, -0.15, 0], upperArmR: [-2.55, 0, 0.1], forearmR: [-0.4, 0, 0], upperArmL: [-0.6, 0, 0.3], by: -0.04 }],
    [0.85, { spine: [0.05, -0.4, 0], upperArmR: [-0.9, -0.6, -0.5], forearmR: [-1.2, 0, 0], upperArmL: [-1.0, 0.2, 0.3], forearmL: [-1.1, 0, 0] }],
    [1.05, { spine: [0.28, 0.3, 0], upperArmR: [-1.45, 0.1, -0.1], forearmR: [0.1, 0, 0], upperArmL: [-0.4, 0, 0.3], bz: 0.14, by: -0.1 }],
    [1.75, {}],
  ],
  rising: [
    [0, {}],
    [0.22, { spine: [0.25, 0.45, 0], upperArmR: [0.4, 0.9, -0.6], forearmR: [0.3, 0, 0], by: -0.12 }],
    [0.42, { spine: [-0.2, -0.4, 0], upperArmR: [-2.2, -0.4, -0.5], forearmR: [-0.2, 0, 0], by: 0.02 }],
    [1.1, {}],
  ],
  leap: [
    [0, {}],
    [0.35, { hips: [0.2, 0, 0], thighL: [-0.4, 0, 0], thighR: [-0.4, 0, 0], shinL: [0.35, 0, 0], shinR: [0.35, 0, 0], by: -0.18 }],
    [0.6, { hips: [-0.5, 0, 0], thighL: [1.4, 0, 0], thighR: [1.4, 0, 0], shinL: [-1.6, 0, 0], shinR: [-1.6, 0, 0], upperArmL: [-2.2, 0, 0.3], upperArmR: [-2.2, 0, -0.3] }],
    [0.95, { upperArmL: [-0.2, 0, 0.5], upperArmR: [-0.2, 0, -0.5], by: -0.12 }],
    [2.1, {}],
  ],
  rake: [
    [0, {}],
    [0.3, { chest: [0, -0.5, 0], upperArmR: [-1.2, -0.5, -0.3], upperArmL: [-1.2, -0.5, 0.3], by: 0.03 }],
    [0.6, { chest: [0, 0.55, 0], upperArmR: [0.2, 0.7, -0.2], upperArmL: [0.2, 0.7, 0.2] }],
    [1.2, {}],
  ],
  snap: [
    [0, {}],
    [0.12, { neck: [0.4, 0, 0], head: [0.3, 0, 0], by: -0.06 }],
    [0.2, { neck: [-0.55, 0, 0], head: [-0.4, 0, 0], chest: [0.3, 0, 0], bz: 0.2, by: -0.1 }],
    [0.7, {}],
  ],
  fan: [
    [0, {}],
    [0.38, { spine: [0, -0.55, 0], upperArmR: [-0.4, -0.7, -1.0], forearmR: [-0.4, 0, 0] }],
    [0.48, { spine: [0.1, -0.2, 0], upperArmR: [-1.2, 0.2, -0.6], forearmR: [0.8, 0, 0] }],
    [0.64, { spine: [0.12, 0.1, 0], upperArmR: [-1.25, 0.45, -0.5], forearmR: [0.85, 0, 0] }],
    [0.82, { spine: [0.15, 0.4, 0], upperArmR: [-1.3, 0.7, -0.4], forearmR: [0.9, 0, 0] }],
    [1.35, {}],
  ],
  fireline: [
    [0, {}],
    [0.85, { spine: [0.35, -0.3, 0], upperArmR: [0.5, -0.2, -0.3], forearmR: [-0.6, 0, 0], thighL: [-0.7, 0, 0], shinL: [0.9, 0, 0], by: -0.25 }],
    [1.05, { spine: [0.3, 0.3, 0], upperArmR: [-1.2, 0.3, -0.2], forearmR: [0.4, 0, 0], thighL: [-0.7, 0, 0], shinL: [0.9, 0, 0], by: -0.25 }],
    [1.8, {}],
  ],
  knife: [
    [0, {}],
    [0.16, { spine: [0, -0.4, 0], upperArmL: [-0.5, -0.4, 0.4], forearmL: [-1.4, 0, 0] }],
    [0.32, { spine: [0.25, 0.35, 0], upperArmL: [-1.45, 0.2, 0.1], forearmL: [0, 0, 0], bz: 0.12 }],
    [0.9, {}],
  ],
  sit: [[0, { by: -0.7, thighL: [-1.4, 0, 0.1], thighR: [-1.4, 0, -0.1], shinL: [0.05, 0, 0], shinR: [0.15, 0, 0], spine: [0.35, 0, 0], chest: [0.2, 0, 0],
    neck: [0.6, 0, 0], upperArmL: [-0.35, 0, 0.15], upperArmR: [-0.4, 0, -0.15], forearmL: [-0.2, 0, 0], forearmR: [-0.2, 0, 0], bz: -0.35 }]],
  huddle: [[0, { by: -0.2, hips: [0.3, 0, 0], chest: [0.2, 0, 0], neck: [0.5, 0, 0], upperArmL: [0.4, 0, 0], upperArmR: [0.4, 0, 0] }]],
};
// Busy at a staged prop (foes.js staging): a held pose plus a small working loop (c = clock, w = per-foe phase).
const FOE_BUSY = {
  table: (c, w) => ({ spine: [0.45, 0, 0.04 * Math.sin(c * 0.4 + w)], chest: [0.12, 0, 0], neck: [-0.15, 0, 0], upperArmL: [-0.95, 0, 0.18], forearmL: [-0.25, 0, 0],
    upperArmR: [-0.95, 0, -0.18], forearmR: [-0.25, 0, 0], hips: [0, 0, 0.05 * Math.sin(c * 0.4 + w)], by: -0.03 }),
  brazier: (c, w) => ({ spine: [0.18, 0, 0], neck: [0.25, 0, 0], upperArmL: [-1.0, -0.35, 0.1], forearmL: [-0.95 + 0.1 * Math.sin(c * 3.1 + w), 0, 0],
    upperArmR: [-1.0, 0.35, -0.1], forearmR: [-0.95 + 0.1 * Math.sin(c * 3.1 + w + 1.6), 0, 0] }),
  grindstone: (c, w) => ({ spine: [0.42, 0.1, 0], neck: [0.2, 0, 0], upperArmR: [-0.85 + 0.28 * Math.sin(c * 4.2 + w), 0, -0.15], forearmR: [-0.55, 0, 0],
    upperArmL: [-0.75 + 0.2 * Math.sin(c * 4.2 + w), 0, 0.2], forearmL: [-0.7, 0, 0], bz: 0.03 * Math.sin(c * 4.2 + w) }),
  altar_kneel: (c, w) => ({ by: -0.5, thighL: [-1.45, 0, 0.12], shinL: [1.45, 0, 0], thighR: [-0.1, 0, -0.08], shinR: [1.65, 0, 0], footR: [0.6, 0, 0],
    spine: [0.3 + 0.03 * Math.sin(c * 0.9 + w), 0, 0], neck: [0.55, 0, 0], upperArmL: [-0.6, 0, 0.35], forearmL: [-1.35, 0, 0], upperArmR: [-0.6, 0, -0.35], forearmR: [-1.35, 0, 0] }),
  seat: (c, w) => ({ by: -0.46, thighL: [-1.5, 0, 0.12], thighR: [-1.5, 0, -0.12], shinL: [1.45, 0, 0], shinR: [1.35, 0, 0], spine: [0.3, 0, 0], chest: [0.1, 0, 0],
    neck: [0.3 + 0.1 * Math.sin(c * 0.3 + w), 0, 0], upperArmL: [-0.55, 0, 0.1], forearmL: [-0.7, 0, 0], upperArmR: [-0.55, 0, -0.1], forearmR: [-0.75, 0, 0], bz: -0.1 }),
  niche: (c, w) => ({ spine: [0.15, 0, 0], neck: [-0.15, 0.1 * Math.sin(c * 0.7 + w), 0], upperArmR: [-1.65 + 0.22 * Math.sin(c * 1.7 + w), 0, -0.1], forearmR: [-0.35 - 0.2 * Math.max(0, Math.sin(c * 1.7 + w)), 0, 0],
    upperArmL: [-0.5, 0, 0.2], forearmL: [-1.1, 0, 0] }),
  door: (c, w) => ({ spine: [0.12, 0, 0], neck: [0.1, 0.45, 0], upperArmL: [-0.95, 0, 0.3], forearmL: [-0.5, 0, 0] }),
};
// Keyed poses with a wave and weight (0.49.1): each joint reads the keys a little later the farther it is from the
// hips (hips -> chest -> arm -> hand, 2-5 frames), and rides a slightly underdamped spring, so a strike overshoots
// and settles and a stop carries on through the arms instead of freezing on the key.
const FOE_LAG = { chest: 0.02, upperChest: 0.025, neck: 0.035, head: 0.045, clavicleL: 0.03, clavicleR: 0.03, upperArmL: 0.045, upperArmR: 0.045, forearmL: 0.065, forearmR: 0.065, handL: 0.08, handR: 0.08 };
const FOE_SPRING = { w: 2 * Math.PI * 5, z: 0.55 };
// Per type (0.53.1): the Gaoler is stiffer (he snaps into a pose) with a longer hips-to-hand wave (FOE_LAG_T),
// so the hips fire first and the arm is thrown after them (foe-gaoler-motion.js fills these).
const FOE_SPRING_T = {},
  FOE_LAG_T = {};
function foeKeyLayer(e, K, t, dt, acc) {
  const S = e.spr || (e.spr = {}),
    c = e.f.ctrl,
    names = new Set(Object.keys(S)),
    SP = FOE_SPRING_T[e.type] || FOE_SPRING,
    LAG = FOE_LAG_T[e.type] || FOE_LAG;
  if (K) for (const k of K) for (const j in k[1]) if (j !== "bx") names.add(j); // bx: a body tip (foe-react.js)
  const kk = SP.w * SP.w,
    cc = 2 * SP.z * SP.w,
    n = Math.max(1, Math.ceil(dt / 0.02)),
    h = dt / n;
  for (const j of names) {
    const scalar = j === "by" || j === "bz";
    let tgt = scalar ? [0] : [0, 0, 0];
    if (K) {
      const P = foeKeyPose(K, Math.max(0, t - (LAG[j] || 0))),
        a = P.a[j],
        b = P.b[j];
      tgt = scalar ? [T.MathUtils.lerp(a || 0, b || 0, P.u)] : [0, 1, 2].map((i) => T.MathUtils.lerp(a ? a[i] : 0, b ? b[i] : 0, P.u));
    }
    const st = S[j] || (S[j] = { x: tgt.map(() => 0), v: tgt.map(() => 0) });
    for (let s = 0; s < n; s++)
      for (let i = 0; i < tgt.length; i++) {
        st.v[i] += (kk * (tgt[i] - st.x[i]) - cc * st.v[i]) * h;
        st.x[i] += st.v[i] * h;
      }
    if (!K && st.x.every((x, i) => Math.abs(x) < 1e-3 && Math.abs(st.v[i]) < 1e-2)) {
      delete S[j];
      continue;
    }
    if (scalar) acc[j] = (acc[j] || 0) + st.x[0];
    else if (c[j]) c[j].quaternion.multiply(_fq.setFromEuler(_fe.set(st.x[0], st.x[1], st.x[2])));
  }
}
// A key's way in (0.53.1; the key's 3rd entry, FOE_HAND's 4th): none = ease in and out; "in" = from rest and
// speeding up into it (a strike: fastest at contact); "out" = fast off the last key, settling into this one (loading
// a wind-up, a follow-through).
function foeCurve(c, u) {
  if (c === "in") return u ** 2.4;
  if (c === "out") return 1 - (1 - u) ** 2.4;
  if (c === "lin") return u; // carried straight through at speed (mid-swing keys)
  return ease(u);
}
function foeKeyPose(keys, t) {
  let a = keys[0],
    b = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++)
    if (t >= keys[i][0] && t <= keys[i + 1][0]) {
      a = keys[i];
      b = keys[i + 1];
      break;
    }
  const u = b[0] > a[0] ? foeCurve(b[2], clamp((t - a[0]) / (b[0] - a[0]), 0, 1)) : 1;
  return { a: a[1], b: b[1], u };
}
// Apply extra rotations (pose layer) to the controls, weight w; mix of two key poses at u.
function foeLayer(f, A, B, u, w, acc) {
  const names = new Set([...Object.keys(A), ...Object.keys(B)]);
  for (const k of names) {
    if (k === "by" || k === "bz") {
      acc[k] = (acc[k] || 0) + w * T.MathUtils.lerp(A[k] || 0, B[k] || 0, u);
      continue;
    }
    const c = f.ctrl[k];
    if (!c) continue;
    const ra = A[k] || [0, 0, 0],
      rb = B[k] || [0, 0, 0];
    _fe.set(w * T.MathUtils.lerp(ra[0], rb[0], u), w * T.MathUtils.lerp(ra[1], rb[1], u), w * T.MathUtils.lerp(ra[2], rb[2], u));
    c.quaternion.multiply(_fq.setFromEuler(_fe));
  }
}
const FOE_BASE_JOINTS = ["body", "hips", "spine", "chest", "upperChest", "neck", "head", "clavicleL", "upperArmL", "forearmL", "handL", "clavicleR", "upperArmR", "forearmR", "handR", "thighL", "shinL", "footL", "toeL", "thighR", "shinR", "footR", "toeR"];
function foePose(e, dt) {
  const f = e.f,
    c = f.ctrl;
  for (const k of FOE_BASE_JOINTS) c[k] && c[k].quaternion.identity();
  c.body.position.set(0, 0, 0);
  const acc = { by: 0, bz: 0 };
  const crawl = e.type === "C";
  // 1. locomotion
  // Travel inside a move: a running lunge or a charge runs (clip), a fast step back or aside is a low hop.
  const moved = e.posePrev ? _fv.set(e.p.x - e.posePrev.x, 0, e.p.z - e.posePrev.z) : _fv.set(0, 0, 0),
    rootV = dt > 1e-3 ? moved.length() / dt : 0;
  e.posePrev = (e.posePrev || new T.Vector3()).copy(e.p);
  let travelV = 0,
    hop = 0;
  // 0.55.1: not while inside a step the feet take as footwork (average under 2.2 m/s, foe-feet.js): its eased peak
  // passed 2.2 and flipped the legs to the run clip mid-step (a knee pop each way).
  const footwork = e.state === "attack" && e.move && (e.move.M.step || []).some(([a, b, d]) => e.move.t > a && e.move.t < b + 0.05 && Math.abs(d) / (b - a) <= 2.2);
  if (e.state === "attack" && e.move && ((rootV > 2.2 && !footwork) || (e.move.M.walkIn && rootV > 0.5))) { // walkIn: he walks through it (the chain spin)
    if (moved.x * Math.sin(e.yaw) + moved.z * Math.cos(e.yaw) > 0.6 * moved.length()) travelV = Math.min(rootV, 5.5);
    else
      for (const [a, b, dist] of e.move.M.step || [])
        if (e.move.t > a && e.move.t < b && Math.abs(dist) / (b - a) > 2.2) hop = Math.sin((Math.PI * (e.move.t - a)) / (b - a));
  }
  // Off-move travel reads the real root motion (0.51.0), so strafes, backpedals and stumbles move the legs the way
  // the body actually goes. The officer's ER strafe: hips opened up to ~90 deg into the travel with the chest kept
  // on him; past ~105 deg the cycle runs in reverse (a backpedal) with the hips turned the other way.
  const offMove = e.state !== "dead" && e.state !== "attack" && !(e.state === "stagger" && e.react && e.react.R.down);
  const v = e.state === "dead" ? 0 : e.state === "attack" ? travelV : offMove ? Math.min(rootV, 6) : 0;
  e.v = T.MathUtils.lerp(e.v || 0, v, 1 - Math.exp(-dt * 8));
  let hipYaw = 0;
  if (offMove && !crawl) {
    const ang = rootV > 0.15 ? Math.atan2(moved.x * Math.cos(e.yaw) - moved.z * Math.sin(e.yaw), moved.x * Math.sin(e.yaw) + moved.z * Math.cos(e.yaw)) : 0;
    e.backW = T.MathUtils.lerp(e.backW || 0, rootV > 0.15 ? clamp((Math.abs(ang) - 1.85) / 0.35, 0, 1) : 0, 1 - Math.exp(-dt * 10));
    const back = clamp(Math.atan2(Math.sin(ang - Math.PI), Math.cos(ang - Math.PI)), -1, 1);
    const want = rootV > 0.15 ? T.MathUtils.lerp(clamp(ang, -1.6, 1.6), back, e.backW) * clamp(rootV / 0.6, 0, 1) : 0;
    e.hipYaw = T.MathUtils.lerp(e.hipYaw || 0, want, 1 - Math.exp(-dt * 12));
    hipYaw = e.hipYaw;
  } else e.hipYaw = T.MathUtils.lerp(e.hipYaw || 0, 0, 1 - Math.exp(-dt * 12));
  if (crawl) {
    e.leg += (Math.abs(e.v) * dt) / 1.3;
    const ph = e.leg * Math.PI * 2,
      amp = clamp(Math.abs(e.v) / 2, 0, 1) * 0.55;
    const swing = (k, s) => c[k].quaternion.multiply(_fq.setFromEuler(_fe.set(s, 0, 0)));
    swing("thighL", amp * Math.sin(ph));
    swing("thighR", amp * Math.sin(ph + Math.PI));
    swing("upperArmL", amp * Math.sin(ph + Math.PI));
    swing("upperArmR", amp * Math.sin(ph));
    acc.by += 0.03 * Math.abs(Math.sin(ph)) * (amp > 0.05 ? 1 : 0);
  } else {
    const W = FOE_CLIP_W(e.v),
      clips = officerClips.clips,
      walkClip = clips.erwalk || clips.walk; // the officer's ER walk (officer-walk.js) once it is baked
    let stride = walkClip.stride;
    if (W.run) stride = clips.run.stride;
    else if (W.jog) stride = T.MathUtils.lerp(walkClip.stride, clips.jog.stride, W.jog);
    stride *= f.rig.scale.x; // a 2.1 m Gaoler takes longer steps than the 1.91 m clip (it slid before)
    if (offMove) {
      // The cycle advances by the travel along the way the legs point: backwards in a backpedal.
      const ly = e.yaw + e.hipYaw;
      e.leg += rootV > 0.05 ? (moved.x * Math.sin(ly) + moved.z * Math.cos(ly)) / stride : 0;
    } else e.leg += (e.v * dt) / stride;
    // A heel strike every half cycle: footfall sound (foe-sound.js).
    const half = Math.floor(e.leg * 2);
    if (e.legHalf !== undefined && half !== e.legHalf && Math.abs(e.v) > 0.4) foeSfxStep(e, Math.abs(e.v));
    e.legHalf = half;
    const ctrls = officerClips.controls;
    _fv.set(0, 0, 0);
    const off = new T.Vector3();
    let first = true,
      total = 0;
    for (const k in W) {
      if (!W[k]) continue;
      const clip = k === "walk" ? walkClip : clips[k],
        ph = k === "stand" ? 0 : e.leg;
      total += W[k];
      const s = W[k] / total;
      ctrls.forEach((name, i) => {
        const q = foeSample(clip, ph, i, _fq2.clone());
        if (first) c[name].quaternion.copy(q);
        else c[name].quaternion.slerp(q, s);
      });
      _fv.lerp(foeSampleOff(clip, ph, off), first ? 1 : s);
      first = false;
    }
    c.body.position.copy(_fv);
    if (Math.abs(hipYaw) > 1e-3) {
      // Hips into the travel, the chest twisted back to him (split over spine and chest like the officer's).
      c.hips.quaternion.premultiply(_fq.setFromAxisAngle(_fv.set(0, 1, 0), hipYaw));
      c.spine.quaternion.premultiply(_fq.setFromAxisAngle(_fv.set(0, 1, 0), -hipYaw * 0.55));
      c.chest.quaternion.premultiply(_fq.setFromAxisAngle(_fv.set(0, 1, 0), -hipYaw * 0.4));
    }
  }
  // 2. carriage
  foeLayer(f, FOE_CARRY[e.type], FOE_CARRY[e.type], 0, 1, acc);
  if (e.D.shield) {
    e.guardW = T.MathUtils.lerp(e.guardW || 0, e.state === "fight" ? e.guardUp : 0, 1 - Math.exp(-dt * 10));
    if (e.guardW > 0.01) foeLayer(f, FOE_GUARD, FOE_GUARD, 0, e.guardW, acc);
    if (e.guardJolt > 0) {
      e.guardJolt = Math.max(0, e.guardJolt - dt);
      foeLayer(f, { spine: [-0.15, 0, 0], upperArmL: [0.3, 0, 0] }, {}, 0, e.guardJolt / 0.35, acc);
    }
  }
  // Life: breathing, a slow weight shift, the head looking round (idle) or at him (fight).
  const calm = clamp(1 - Math.abs(e.v) / 0.8, 0, 1);
  if (calm > 0 && e.state !== "dead" && e.state !== "asleep" && e.state !== "hidden") {
    const ph = clock * 0.9 + e.leg * 7;
    foeLayer(f, { spine: [0.025 * Math.sin(ph * 2.1), 0, 0.03 * Math.sin(ph)], hips: [0, 0, -0.025 * Math.sin(ph)], neck: [0, e.look || 0, 0] }, {}, 0, calm, acc);
  }
  // In a fight between attacks (0.51.1, Reid: "static unless they're in the middle of an attack"): the head stays on
  // him, the sword tip keeps moving, the shield settles and lifts, the breath is heavier.
  if (e.state === "fight" && !crawl) {
    const ph = clock + e.leg * 3 + (e.id.charCodeAt(1) || 0),
      look = clamp(Math.atan2(Math.sin(direction(e.p, player) - e.yaw), Math.cos(direction(e.p, player) - e.yaw)), -0.7, 0.7);
    foeLayer(f, {
      neck: [0.03 * Math.sin(ph * 2.6), look * 0.6, 0], head: [0, look * 0.3, 0],
      chest: [0.035 * Math.sin(ph * 2.6), 0, 0],
      upperArmR: [0.07 * Math.sin(ph * 1.7), 0.06 * Math.sin(ph * 1.13), 0.03 * Math.sin(ph * 0.9)], forearmR: [0.08 * Math.sin(ph * 1.7 + 1), 0, 0],
      handR: [0.12 * Math.sin(ph * 1.3 + 2), 0, 0.08 * Math.sin(ph * 0.8)],
      upperArmL: [0.04 * Math.sin(ph * 0.7), 0, 0.02 * Math.sin(ph * 1.9)],
    }, {}, 0, 1, acc);
  }
  if (e.type !== "G" && typeof FOE_MOTION !== "undefined" && FOE_MOTION[e.type]) foeOffArm(e, f, dt); // the shield / free arm swings with him (foe-motion.js, 0.55.2)
  if (e.type === "G") gaolerGait(e, f, acc), gaolerOffArm(e, f, dt); // his heavy gait (foe-gaoler-moves.js); the free arm swings (foe-gaoler-motion.js)
  // Busy at its prop until woken; lets go over ~0.35 s as he turns on you.
  if (e.busy) {
    const want = e.state === "idle" && e.speed === 0 && flatDist(e.p, e.home) < 0.35 ? 1 : 0;
    e.busyW = T.MathUtils.lerp(e.busyW || 0, want, 1 - Math.exp(-dt * (want ? 2.5 : 8)));
    if (e.busyW > 0.01) {
      const P = FOE_BUSY[e.busy](clock, e.leg * 7);
      foeLayer(f, P, P, 0, e.busyW, acc);
    }
  }
  // 3. state
  let rigY = 0,
    bodyTip = 0;
  if (e.state === "attack" && e.move) {
    const K = FOE_KEYS[e.move.k];
    if (K) foeKeyLayer(e, K, e.move.t, dt, acc);
    if (e.type === "G") gaolerBodyLead(e, f); // the body throws the arm (foe-gaoler-motion.js)
    else if (typeof FOE_MOTION !== "undefined" && FOE_MOTION[e.type]) foeBodyLead(e, f); // same for the fodder (foe-motion.js)
    if (e.type === "G") gaolerFinishPose(e, f, acc); // the grab and pull's ending (foe-gaoler-moves.js)
    // A held tell trembles a little.
    if (e.move.M.hold && e.move.held > 0 && e.move.held < e.move.hold) foeLayer(f, { upperArmR: [0.02 * Math.sin(clock * 37), 0, 0] }, {}, 0, 1, acc);
    const air = e.move.M.air;
    if (air && e.move.t > air[0] && e.move.t < air[1]) rigY = air[2] * Math.sin((Math.PI * (e.move.t - air[0])) / (air[1] - air[0]));
  } else if (e.state === "stagger") {
    if (e.reel && FOE_KEYS["reel_" + e.reel]) foeKeyLayer(e, FOE_KEYS["reel_" + e.reel], e.t, dt, acc); // a parry's reel (parry.js)
    else bodyTip = foeReactPose(e, dt, acc); // directional reactions (foe-react.js)
  } else if (e.state === "asleep" || e.state === "rise") {
    const w = e.state === "asleep" ? 1 : 1 - ease(clamp(e.t / 1.2, 0, 1));
    foeLayer(f, FOE_KEYS.sit[0][1], FOE_KEYS.sit[0][1], 0, w, acc);
    if (e.state === "asleep") acc.by += 0.01 * Math.sin(clock * 1.3); // breathing
  } else if (e.state === "burst") {
    // Out of hiding (foes.js staging): breaches crawl out flat, water rises, coffins sit up and climb out.
    const bk = foeBurstKind(e), u = ease(clamp(e.t / FOE_BURST[bk], 0, 1));
    if (bk === "water") rigY = -e.burstDepth * (1 - u);
    else if (bk === "coffin") {
      rigY = -0.55 * (1 - ease(clamp(e.t / 0.35, 0, 1))); // up out of the box, then over the side (foes.js)
    } else if (bk === "plain") rigY = -0.75 * (1 - u);
    if (bk !== "breach") foeLayer(f, FOE_KEYS.huddle[0][1], FOE_KEYS.huddle[0][1], 0, 1 - u, acc);
    else acc.by -= 0.12 * (1 - u); // low through the gap
  } else if (e.state === "hidden" && e.coffinYaw !== undefined) {
    // Flat in the box below its rim (the coffin walls hide it), breathing.
    rigY = -0.55 + 0.01 * Math.sin(clock * 1.2 + e.leg * 7);
    foeLayer(f, FOE_KEYS.huddle[0][1], FOE_KEYS.huddle[0][1], 0, 1, acc);
  } else if (e.state === "perched") {
    // Crouched on the beam above the path, watching (breathing, head tracking from the life layer).
    rigY = e.perchY || 3.6;
    foeLayer(f, FOE_KEYS.huddle[0][1], FOE_KEYS.huddle[0][1], 0, 0.6, acc);
  } else if (e.state === "alert") {
    const K = FOE_KEYS[e.shouter ? "alertPoint" : "alert" + e.type];
    if (K) {
      const P = foeKeyPose(K, e.t);
      foeLayer(f, P.a, P.b, P.u, 1, acc);
    }
  } else if (e.state === "drop") {
    // Falls from the beams (3.6 m) and lands in a crouch.
    const h = e.perchY || 3.6, ft = 0.29 * Math.sqrt(h), fall = clamp(e.t / ft, 0, 1);
    rigY = h * (1 - fall * fall);
    const land = clamp((e.t - ft) / 0.4, 0, 1);
    if (e.t > ft - 0.05) acc.by -= 0.25 * Math.sin(Math.PI * land);
  }
  if (!(e.state === "attack" && FOE_KEYS[e.move && e.move.k]) && e.state !== "stagger") foeKeyLayer(e, null, 0, dt, acc); // settle
  if (hop && !crawl) {
    rigY += 0.1 * hop;
    foeLayer(f, { thighL: [-0.35, 0, 0], thighR: [-0.35, 0, 0], shinL: [0.6, 0, 0], shinR: [0.6, 0, 0] }, {}, 0, hop, acc);
  }
  c.body.position.y += acc.by;
  c.body.position.z += acc.bz;
  if (crawl) c.body.position.y = Math.max(c.body.position.y, -0.6);
  if (bodyTip) {
    // Knocked over (foe-react.js knockdown): the body tips about the hips away from the blow.
    // The body's origin is at the feet: tip about the hips instead, so "by" lowers the hips onto the floor.
    const a = e.react ? e.react.a : 0,
      q = _fq.setFromAxisAngle(_fv.set(Math.cos(a), 0, -Math.sin(a)), -bodyTip),
      pivot = new T.Vector3(0, crawl ? 0.45 : 0.92, 0);
    c.body.position.add(pivot.clone().sub(pivot.clone().applyQuaternion(q)));
    c.body.quaternion.premultiply(q);
  }
  // Dead: over backward, still, then sink away.
  let sink = 0;
  if (e.state === "dead" && e.ragdoll) {
    // The ragdoll (foe-react.js, collapse.js) drives the body; it sinks away after FOE.fade like the rest.
    sink = clamp((e.dead - FOE.fade) / 1.2, 0, 1);
    f.rig.position.set(e.p.x, e.p.y, e.p.z);
    f.collapseZoneY = e.p.y;
    collapseUpdate(f, dt);
    c.body.position.y -= (sink * 0.6) / (f.rig.scale.y || 1);
    if (e.type === "G") gaolerPose(e);
    if (f.foeSprings) springChains(f, f.foeSprings, dt);
    f.rig.visible = sink < 1;
    return;
  }
  if (e.state === "dead") {
    const u = clamp(e.dead / 0.75, 0, 1),
      fallA = (crawl ? 1.3 : 1.5) * u * u;
    c.body.quaternion.premultiply(_fq.setFromAxisAngle(_fv.set(1, 0, 0), -fallA));
    c.body.position.y += crawl ? 0 : -0.05 * u;
    foeLayer(f, { thighL: [-0.25, 0, 0], shinL: [0.3, 0, 0], neck: [-0.4, 0.3, 0], upperArmL: [-0.4, 0, 0.6], upperArmR: [-0.3, 0, -0.7] }, {}, 0, u, acc);
    if (e.dead > 0.75 && e.dead < 0.9) e.f.rig.position.y += 0; // the thud is in foes.js
    sink = clamp((e.dead - FOE.fade) / 1.2, 0, 1);
  }
  f.rig.position.set(e.p.x, e.p.y + rigY - sink * 0.6, e.p.z);
  f.rig.rotation.y = e.state === "dead" ? f.rig.rotation.y : e.yaw;
  foeXfade(e, f, dt); // ease out of the last pose when a move or state starts (0.55.0)
  if (e.type === "G" || (typeof FOE_MOTION !== "undefined" && FOE_MOTION[e.type])) gaolerLimits(f, dt, "body"); // trunk + leg joint ranges BEFORE the feet (foe-gaoler-motion.js, 0.55.0)
  foeFeet(e, dt, Math.abs(e.v) > 0.6 || rigY > 0.02 || hop > 0 || Math.abs(bodyTip) > 0.05); // planted feet (foe-feet.js)
  if (e.type === "C") foeCrawlFeet(e, dt); // hands and feet planted in a trot (foe-feet.js, 0.55.3)
  foeLegCap(e, f, dt); // no knee pops at hand-offs (foe-feet.js, 0.55.0)
  foeHands(e, dt); // weapon arm along the move's path (foe-hands.js)
  if (e.type === "G" || (typeof FOE_MOTION !== "undefined" && FOE_MOTION[e.type])) gaolerLimits(f, dt, "arms"); // arm joint ranges after the arm IK
  foeArmTwist(f); // no wrung arms: twist shared down the arm, capped (foe-feet.js, 0.55.0)
  if (e.type === "G") gaolerPose(e, dt); // the chain-hook (foe-gaoler.js)
  if (f.foeSprings) springChains(f, f.foeSprings, dt); // the Gaoler's apron, keys and shackles swing
  if (e.type === "W") foeShieldClear(e, dt); // the shield stays out of his body (foe-hands.js)
  f.rig.visible = (e.state !== "perched" || e.stage === "beam") && (e.state !== "hidden" || e.coffinYaw !== undefined) && sink < 1;
  foeCollapseTrack(e, dt); // the pose record a death ragdoll starts from (foe-react.js)
  foeXfadeKeep(e, f);
}
// Hand-offs (0.55.0): a move starting, ending or chaining, or a state change, used to switch the whole pose in one
// frame (the knees popped at every move start). The last shown pose is kept and faded out over FOE_XFADE s,
// before the feet and hands solve, so planted feet and the weapon path still hold.
const FOE_XFADE = 0.14;
function foeXfadeKeep(e, f) {
  const K = f.xKeep || (f.xKeep = { q: {}, body: new T.Vector3() });
  for (const j of FOE_BASE_JOINTS) if (f.ctrl[j]) (K.q[j] || (K.q[j] = new T.Quaternion())).copy(f.ctrl[j].quaternion);
  K.body.copy(f.ctrl.body.position);
  K.ok = true;
}
function foeXfade(e, f, dt) {
  const key = e.state === "attack" || e.state === "evade" ? e.move : e.state;
  const K = f.xKeep;
  if (key !== e.xKey) {
    if (K && K.ok && e.xKey !== undefined && e.state !== "dead") {
      e.xFrom = e.xFrom || { q: {}, body: new T.Vector3() };
      for (const j in K.q) (e.xFrom.q[j] || (e.xFrom.q[j] = new T.Quaternion())).copy(K.q[j]);
      e.xFrom.body.copy(K.body);
      e.xT = 0;
    }
    e.xKey = key;
  }
  if (!e.xFrom || e.xT === undefined || e.xT >= FOE_XFADE) return;
  e.xT += dt;
  const u = clamp(e.xT / FOE_XFADE, 0, 1),
    w = 1 - u * u * (3 - 2 * u);
  for (const j in e.xFrom.q) f.ctrl[j] && f.ctrl[j].quaternion.slerp(e.xFrom.q[j], w);
  f.ctrl.body.position.lerp(e.xFrom.body, w);
}
// Health bars over hurt or held foes, and the lock marker.
const foeBar = (() => {
  const g = new T.Group(),
    bg = new T.Mesh(new T.PlaneGeometry(0.7, 0.06), new T.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.7, depthTest: false })),
    fill = new T.Mesh(new T.PlaneGeometry(0.68, 0.04).translate(0.34, 0, 0), new T.MeshBasicMaterial({ color: 0xb0281c, depthTest: false }));
  fill.position.x = -0.34;
  fill.position.z = 0.001;
  bg.renderOrder = fill.renderOrder = 999;
  g.add(bg, fill);
  g.visible = false;
  scene.add(g);
  return { g, fill };
})();
const foeMarker = (() => {
  const m = new T.Mesh(new T.CircleGeometry(0.045, 12), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthTest: false }));
  m.renderOrder = 999;
  m.visible = false;
  scene.add(m);
  return m;
})();
function foesPose(dt) {
  for (const e of FOES) {
    if (!e.f) continue;
    // Drawn only in the shown rooms and within FOE.draw m (the rooms behind doors and bends stay empty).
    const show = e.active && (e.state !== "perched" || e.stage === "beam") && (e.state !== "hidden" || e.coffinYaw !== undefined) && e.artShow !== false && e.p.distanceTo(player) < FOE.draw;
    if (!show) {
      e.f.rig.visible = false;
      e.f.rig.matrixWorldAutoUpdate = false;
      continue;
    }
    e.f.rig.matrixWorldAutoUpdate = true;
    foePose(e, dt);
    foeStrikeCapture(e); // weapon volumes for the hit test (foe-strike.js)
    if (e.type === "T") foePotFlame(e, dt); // the lit pot (foes.js, flames.js)
    e.f.skin.castShadow = flatDist(e.p, player) < 12;
  }
  // The bar shows over the held foe, or the nearest hurt one in a fight.
  let barFoe = foeLock;
  if (!barFoe) {
    let best = 9;
    for (const e of FOES) if (e.active && e.state !== "dead" && e.hp < e.D.hp && flatDist(e.p, player) < best) (best = flatDist(e.p, player)), (barFoe = e);
  }
  foeBar.g.visible = !!barFoe && barFoe.state !== "dead";
  if (foeBar.g.visible) {
    const h = barFoe.D.low ? 1.15 : 2.15;
    foeBar.g.position.set(barFoe.p.x, barFoe.p.y + h, barFoe.p.z);
    foeBar.g.quaternion.copy(camera.quaternion);
    foeBar.fill.scale.x = Math.max(0.001, barFoe.hp / barFoe.D.hp);
  }
  foeMarker.visible = !!foeLock;
  if (foeLock) {
    foeMarker.position.set(foeLock.p.x, foeLock.p.y + (foeLock.D.low ? 0.55 : 1.25), foeLock.p.z);
    foeMarker.quaternion.copy(camera.quaternion);
  }
}
