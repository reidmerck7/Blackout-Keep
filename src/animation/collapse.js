/* Collapse: bodies that go limp and fall (0.15.0).

   A small ragdoll on the shared skeleton, for the officer's death and Iven being knocked out.
   Points sit at the joints (hips, spine, chest, neck, head, shoulders, elbows, wrists, hips, knees,
   ankles, toes), joined by fixed bone lengths, with the pelvis and chest held as near-rigid blocks
   and the spine between them allowed to bend a little. Joint limits: knees and elbows bend one way,
   hips, shoulders, neck and spine have range caps. The points land on the real floor (floorHeight,
   stairs included), stop at the walls and columns, and drag on the stone.

   It starts from the exact pose and motion of the last frame before the blow, so momentum carries.
   What makes it read as a person rather than a dropped puppet is the muscle tone: each part of the
   body keeps its shape against gravity with a strength that fades on its own schedule (legs first,
   then the torso, the head last), and a support under the hips lowers the body instead of letting it
   free-fall. A script per kind ("death", "knockout") sets those curves, the shoves, and when the hands
   let go of what they hold (the sword, the torch, the clapper), which then fall as rigid sticks.

   Each frame the joint rotations are solved from the points (two-vector frames: bone direction plus
   a side axis; knees and elbows use their hinge) and written to the control joints after the
   animation code has run, so the cloth springs and the clapper chain still act on top.

   API (globals, used by the scenes):
     collapseStart(f, kind, opts)   begin from the current pose. opts.from: world point the blow came from.
     collapseActive(f)              true while the ragdoll drives f (also while it lies still).
     collapseRest(f)                { hips, yaw, prone, pose } where the body lies (see below).
     collapseRelease(f, seconds)    hand f back to the animation, blending out of the floor pose.
     collapseStop(f)                drop it at once (checkpoint reset).
     collapseUpdate(f, dt)          the per-frame hook (officerSettle / ivenPose call it). */

const COLLAPSE_POINTS = [
  // name, control, offset from the control in rig units (null: the joint itself), radius, mass
  ["hips", "hips", null, 0.17, 4],
  ["spine", "spine", null, 0.13, 3],
  ["chest", "chest", null, 0.19, 3],
  ["upperChest", "upperChest", null, 0.19, 3],
  ["neck", "neck", null, 0.07, 1],
  ["head", "head", null, 0.13, 1.5],
  ["headTop", "head", [0, 0.2, 0.0], 0.09, 0.6],
  ["headFront", "head", [0, 0.08, 0.12], 0.08, 0.6],
  ["upperArmL", "upperArmL", null, 0.09, 1.2],
  ["forearmL", "forearmL", null, 0.055, 0.8],
  ["handL", "handL", null, 0.045, 0.4],
  ["handTipL", "fingersL", [0, -0.07, 0], 0.03, 0.2],
  ["upperArmR", "upperArmR", null, 0.09, 1.2],
  ["forearmR", "forearmR", null, 0.055, 0.8],
  ["handR", "handR", null, 0.045, 0.4],
  ["handTipR", "fingersR", [0, -0.07, 0], 0.03, 0.2],
  ["thighL", "thighL", null, 0.1, 2.5],
  ["shinL", "shinL", null, 0.07, 1.6],
  ["footL", "footL", null, 0.06, 0.6],
  ["toeL", "toeL", null, 0.035, 0.3],
  ["thighR", "thighR", null, 0.1, 2.5],
  ["shinR", "shinR", null, 0.07, 1.6],
  ["footR", "footR", null, 0.06, 0.6],
  ["toeR", "toeR", null, 0.035, 0.3],
];
const CP = {};
COLLAPSE_POINTS.forEach((p, i) => (CP[p[0]] = i));
// Bones: fixed lengths.
const COLLAPSE_BONES = [
  ["hips", "spine"], ["spine", "chest"], ["chest", "upperChest"], ["upperChest", "neck"], ["neck", "head"],
  ["head", "headTop"], ["head", "headFront"], ["headTop", "headFront"],
  ["upperArmL", "forearmL"], ["forearmL", "handL"], ["handL", "handTipL"],
  ["upperArmR", "forearmR"], ["forearmR", "handR"], ["handR", "handTipR"],
  ["thighL", "shinL"], ["shinL", "footL"], ["footL", "toeL"],
  ["thighR", "shinR"], ["shinR", "footR"], ["footR", "toeR"],
];
// Near-rigid blocks: every pair keeps its rest distance.
const COLLAPSE_BLOCKS = [
  ["hips", "spine", "thighL", "thighR"],
  ["chest", "upperChest", "neck", "upperArmL", "upperArmR"],
];
// Ranges [min, max] as fractions of the rest distance: the spine's bend and twist, the wrists,
// the ankles, how far the head turns, and how tightly the knees and elbows can fold.
const COLLAPSE_RANGES = [
  // (0.16.2: the torso no longer compresses, so a body on the floor doesn't look deflated)
  ["thighL", "upperArmL", 0.8, 1.04], ["thighR", "upperArmR", 0.8, 1.04],
  ["thighL", "upperArmR", 0.84, 1.04], ["thighR", "upperArmL", 0.84, 1.04],
  ["hips", "neck", 0.95, 1.02], ["spine", "upperChest", 0.9, 1.0],
  ["forearmL", "handTipL", 0.75, 1.0], ["forearmR", "handTipR", 0.75, 1.0],
  ["shinL", "toeL", 0.85, 1.08], ["shinR", "toeR", 0.85, 1.08],
  ["headFront", "upperArmL", 0.8, 1.2], ["headFront", "upperArmR", 0.8, 1.2],
  ["upperChest", "headTop", 0.8, 1.02],
  ["thighL", "footL", 0.22, 1.0], ["thighR", "footR", 0.22, 1.0],
  ["upperArmL", "handL", 0.3, 1.0], ["upperArmR", "handR", 0.3, 1.0],
  // the chest never folds down through the thighs
  ["upperChest", "shinL", 0.3, 3], ["upperChest", "shinR", 0.3, 3],
];
// Parts kept apart (min distance in metres before scaling): knees, ankles, hands from the body.
const COLLAPSE_APART = [
  ["shinL", "shinR", 0.17], ["footL", "footR", 0.15], ["toeL", "toeR", 0.13], ["thighL", "footR", 0.16], ["thighR", "footL", 0.16],
];
// Joint rotations from the points: control, origin, aim, side ("pelvis" | "chest" | "both" |
// "head" | "armL" | "armR" | "legL" | "legR"). In hierarchy order.
const COLLAPSE_SOLVE = [
  ["body", "hips", "spine", "pelvis"],
  ["spine", "spine", "chest", "both"],
  ["chest", "chest", "upperChest", "chest"],
  ["upperChest", "upperChest", "neck", "chest"],
  ["neck", "neck", "head", "head"],
  ["head", "head", "headTop", "head"],
  ["upperArmL", "upperArmL", "forearmL", "armL"],
  ["forearmL", "forearmL", "handL", "armL"],
  ["handL", "handL", "handTipL", "armL"],
  ["upperArmR", "upperArmR", "forearmR", "armR"],
  ["forearmR", "forearmR", "handR", "armR"],
  ["handR", "handR", "handTipR", "armR"],
  ["thighL", "thighL", "shinL", "legL"],
  ["shinL", "shinL", "footL", "legL"],
  ["footL", "footL", "toeL", "legL"],
  ["thighR", "thighR", "shinR", "legR"],
  ["shinR", "shinR", "footR", "legR"],
  ["footR", "footR", "toeR", "legR"],
];
// Which tone group each point belongs to.
const COLLAPSE_GROUP = (name) =>
  /^(thigh|shin|foot|toe)/.test(name) ? "legs" : /^(upperArm|forearm|hand)/.test(name) ? "arms" : /^(neck|head)/.test(name) ? "head" : "torso";

// Scripts. Times in seconds from the blow. tone(t): how firmly each part holds its shape;
// support(t): [height as a fraction of standing hip height, strength] or null; shove: impulses.
const pw = (t, keys) => {
  // piecewise linear through [time, value] keys
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++)
    if (t <= keys[i][0]) {
      const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
      return v0 + (v1 - v0) * ease((t - t0) / (t1 - t0));
    }
  return keys[keys.length - 1][1];
};
const COLLAPSE_SCRIPTS = {
  // The officer: the blow knocks him back a half step, the knees go and he sinks, the torso pitches
  // over and the head goes last. The torch falls early, the sword slips when the arm gives.
  death: {
    tone: {
      legs: (t) => pw(t, [[0, 0.9], [0.3, 0.6], [0.95, 0.0]]),
      torso: (t) => pw(t, [[0, 0.9], [0.9, 0.55], [1.55, 0.0]]),
      head: (t) => pw(t, [[0, 0.7], [0.6, 0.35], [1.7, 0.0]]),
      arms: (t) => pw(t, [[0, 0.5], [0.45, 0.12], [1.0, 0.0]]),
    },
    support: (t) => (t < 1.45 ? [pw(t, [[0, 1], [0.35, 0.97], [1.2, 0.6], [1.45, 0.5]]), pw(t, [[0, 0.5], [0.4, 0.35], [1.2, 0.25], [1.45, 0]])] : null),
    shove: [
      // [at, point, speed along the blow (m/s), up, sideways]
      [0, "upperChest", 1.15, 0.1, 0],
      [0, "hips", 0.45, 0, 0],
      [1.15, "upperChest", 0.0, 0, 0.55],
    ],
    release: { handL: 0.5, handR: 1.05 },
    settle: 2.2,
    sleep: 3.2,
  },
  // The officer's death from 0.18.0 (Reid: the same every time). The stagger, the look down and the
  // slow fall backward are authored (chapel-scenes.js, film-walk.js officerStruck/officerFallBack);
  // this only takes over as his back meets the stone: everything goes slack, the arms and head
  // drop, the hands let go, and he lies still.
  deathBack: {
    tone: {
      legs: (t) => pw(t, [[0, 0.5], [0.3, 0.0]]),
      torso: (t) => pw(t, [[0, 0.6], [0.35, 0.0]]),
      head: (t) => pw(t, [[0, 0.3], [0.3, 0.0]]),
      arms: (t) => pw(t, [[0, 0.15], [0.2, 0.0]]),
    },
    support: () => null,
    shove: [],
    release: { handL: 0.02, handR: 0.08 },
    settle: 0.9,
    sleep: 2.0,
  },
  // Unused since 0.28.0 (Iven now goes over backward like the officer: iven-knockout.js, then "deathBack").
  // Iven: the last blow staggers him, his head lolls, the clapper slips from his fingers, he drops
  // to his knees, sways there for a beat, and pitches forward onto the floor.
  knockout: {
    tone: {
      legs: (t) => pw(t, [[0, 0.9], [0.45, 0.75], [0.95, 0.0]]),
      torso: (t) => pw(t, [[0, 0.95], [1.0, 0.75], [2.05, 0.55], [2.5, 0.0]]),
      head: (t) => pw(t, [[0, 0.6], [0.35, 0.12], [2.2, 0.06], [2.5, 0.0]]),
      arms: (t) => pw(t, [[0, 0.5], [0.4, 0.06], [0.8, 0.0]]),
    },
    // [0]: 1 standing .. 0 kneeling (knees on the floor)
    support: (t) => (t < 2.35 ? [pw(t, [[0, 1], [0.45, 0.97], [1.2, 0]]), "kneel", pw(t, [[0, 0.8], [0.5, 1.0], [2.1, 1.0], [2.35, 0]])] : null),
    shove: [
      [0, "upperChest", 0.75, 0, 0],
      [0, "hips", 0.25, 0, 0],
      // the sway on his knees, then he goes over forward
      [1.55, "upperChest", 0.0, 0, 0.3],
      [2.15, "upperChest", -0.85, 0, 0],
      [2.2, "hips", -0.7, 0.15, 0],
    ],
    release: { handL: 0.38, handR: 0.42 },
    settle: 3.0,
    sleep: 4.0,
  },
};

// The floor under a ragdoll point: the chapel's, or in the zone (a foe, 0.51.0) the walk surface at the level the
// body fell on (f.collapseZoneY), so stacked floors pick the right one.
let collapseZoneY = null;
function collapseFloorAt(z, x) {
  if (collapseZoneY !== null && typeof zoneFloor === "function") return zoneFloor(x, z, collapseZoneY + 0.4, false);
  return floorHeight(z, x);
}
const collapseState = new Map();
const COLLAPSE_DEBUG = {}; // review switches (tools/review): noTone, noSupport, noLimits, noRanges, ...
// The camera's hold on Iven as he goes down (follow.js): { t }.
let knockoutView = null;
const _cv = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  _q = () => new T.Quaternion();

// Rest geometry (rig units, all controls unrotated; body at the rig origin).
function collapseRig(f) {
  if (f.collapseRig) return f.collapseRig;
  const restOf = (o) => {
    const p = _cv();
    for (; o && o !== f.rig; o = o.parent) if (o !== f.ctrl.body) p.add(o.position);
    return p;
  };
  const pts = COLLAPSE_POINTS.map(([name, c, off]) => {
    const ctrl = f.ctrl[c],
      at = restOf(ctrl),
      offset = off ? new T.Vector3(...off) : null;
    if (offset) at.add(offset);
    return { name, ctrl, offset, rest: at };
  });
  const rest = (n) => pts[CP[n]].rest;
  const pair = (a, b) => [CP[a], CP[b], rest(a).distanceTo(rest(b))];
  const links = [];
  for (const [a, b] of COLLAPSE_BONES) links.push(pair(a, b).concat([1, 1]));
  for (const block of COLLAPSE_BLOCKS)
    for (let i = 0; i < block.length; i++)
      for (let j = i + 1; j < block.length; j++) links.push(pair(block[i], block[j]).concat([1, 1]));
  for (const [a, b, lo, hi] of COLLAPSE_RANGES) links.push(pair(a, b).concat([lo, hi]));
  const s = f.rig.scale.x;
  const R = {
    pts,
    links,
    s,
    hipH: rest("hips").y,
    kneelH: rest("hips").y - rest("shinL").y + 0.075,
    restDirs: {},
  };
  // Rest frames for the solve (rig units).
  const lat = _cv(1, 0, 0);
  for (const [c, o, a, side] of COLLAPSE_SOLVE) {
    const prim = rest(a).clone().sub(rest(o));
    let sec;
    if (side === "head") sec = rest("headFront").clone().sub(rest("head"));
    else if (side === "armL" || side === "armR") sec = _cv(-1, 0, 0);
    else if (side === "legL" || side === "legR") sec = _cv(1, 0, 0);
    else sec = lat.clone();
    R.restDirs[c] = collapseBasis(prim, sec).invert();
  }
  R.hipsOffset = f.ctrl.hips.position.clone();
  return (f.collapseRig = R);
}
// Orthonormal frame from an aim and a side vector, as a rotation matrix (columns aim, side, cross).
function collapseBasis(aim, side) {
  const e1 = aim.clone().normalize(),
    e2 = side.clone().addScaledVector(e1, -side.dot(e1));
  if (e2.lengthSq() < 1e-10) e2.set(e1.y, -e1.x, 0.3).addScaledVector(e1, -0.3 * e1.z);
  e2.normalize();
  const e3 = _cv().crossVectors(e1, e2);
  return new T.Matrix4().makeBasis(e1, e2, e3);
}

// Every frame while standing: remember the pose so a collapse can start from it with its motion.
function collapseTrack(f, dt) {
  const S = collapseState.get(f) || {};
  collapseState.set(f, S);
  const R = collapseRig(f);
  f.rig.updateMatrixWorld(true);
  const now = R.pts.map((p) => (p.offset ? p.ctrl.localToWorld(p.offset.clone()) : p.ctrl.getWorldPosition(_cv())));
  S.prevPts = S.pts || now;
  S.prevDt = Math.max(dt, 1e-3);
  S.pts = now;
  S.handM = [f.ctrl.handL.matrixWorld.clone(), f.ctrl.handR.matrixWorld.clone()];
  S.quats = {};
  for (const [c] of COLLAPSE_SOLVE) S.quats[c] = f.ctrl[c].quaternion.clone();
  S.bodyPos = f.ctrl.body.position.clone();
}

function collapseStart(f, kind, opts = {}) {
  if (!f.ctrl || !COLLAPSE_SCRIPTS[kind]) return;
  const S = collapseState.get(f);
  if (!S || !S.pts) return;
  const R = collapseRig(f),
    script = COLLAPSE_SCRIPTS[kind],
    s = R.s;
  const vel = S.pts.map((p, i) => p.clone().sub(S.prevPts[i]).divideScalar(S.prevDt).clampLength(0, 4));
  // The blow: away from where it came from, flat.
  const from = opts.from || f.rig.localToWorld(_cv(0, 1, 1));
  const away = S.pts[CP.hips].clone().sub(from);
  away.y = 0;
  if (away.lengthSq() < 1e-6) away.set(0, 0, -1).applyQuaternion(f.rig.quaternion);
  away.normalize();
  // Pose targets: each point's place relative to the hips at the blow, held upright.
  const hips0 = S.pts[CP.hips];
  const yawQ = _q().setFromAxisAngle(_cv(0, 1, 0), f.rig.rotation.y),
    unyaw = yawQ.clone().invert();
  const shape = S.pts.map((p) => p.clone().sub(hips0).applyQuaternion(unyaw));
  const sideSign = opts.side || (Math.random() < 0.5 ? -1 : 1);
  Object.assign(S, {
    kind,
    script,
    active: true,
    t: 0,
    acc: 0,
    still: 0,
    asleep: false,
    release: null,
    away,
    side: _cv(-away.z, 0, away.x).multiplyScalar(sideSign),
    yawQ,
    shape,
    p: S.pts.map((p) => p.clone()),
    q: S.pts.map((p, i) => p.clone().addScaledVector(vel[i], -1 / 120)),
    mass: COLLAPSE_POINTS.map((d) => d[4]),
    rad: COLLAPSE_POINTS.map((d) => d[3] * s),
    group: COLLAPSE_POINTS.map((d) => COLLAPSE_GROUP(d[0])),
    shoved: new Set(),
    hinge: {},
    from: { quats: S.quats, bodyPos: S.bodyPos.clone() },
    contact: COLLAPSE_POINTS.map(() => 0),
    sounds: {},
    props: [],
  });
  S.zoneY = f.collapseZoneY ?? null;
  S.zoneSegs = S.zoneY !== null && typeof zoneSegsFor === "function" ? zoneSegsFor(S.zoneY - ZONE.oz).filter((g) => !g.prop || g.z1 - g.z0 > 0.6) : null;
  collapseProps(f, S);
  if (typeof event === "function") event("collapse " + kind);
}
function collapseActive(f) {
  const S = collapseState.get(f);
  return !!(S && S.active);
}
function collapseStop(f) {
  const S = collapseState.get(f);
  if (S) {
    S.active = false;
    S.release = null;
    S.pts = null;
    f.clothDrape = 0;
    if (S.props) S.props.forEach((p) => p.restore && p.restore());
    S.props = [];
  }
}
// opts.roll (0.28.0): seconds spent first rolling over from the back onto the front, about the line
// from the hips toward the head (opts.yaw, as collapseRest gives it); the limbs start to gather meanwhile.
function collapseRelease(f, seconds = 0.6, opts = {}) {
  const S = collapseState.get(f);
  if (!S || !S.active) return;
  S.release = { t: 0, dur: Math.max(0.05, seconds), pose: collapseSnapshot(f) };
  if (opts.roll > 0) {
    const yaw = opts.yaw || 0;
    S.release.roll = {
      dur: Math.min(opts.roll, seconds * 0.8),
      axis: _cv(Math.sin(yaw), 0, Math.cos(yaw)),
      pivot: S.p[CP.hips].clone(),
      sign: opts.side || 1,
    };
  }
}
function collapseSnapshot(f) {
  const q = {};
  for (const [c] of COLLAPSE_SOLVE) q[c] = f.ctrl[c].quaternion.clone();
  f.rig.updateMatrixWorld(true);
  return {
    q,
    bodyWorld: f.ctrl.body.getWorldPosition(_cv()),
    bodyWorldQ: f.ctrl.body.getWorldQuaternion(_q()),
  };
}
// Where the body lies: hips (world), the way the pelvis faces (yaw, as rig.rotation.y), face down
// or up, and the pose (control quaternions plus the body's world placement) to start a scene from.
function collapseRest(f) {
  const S = collapseState.get(f);
  if (!S || !S.active) return null;
  const P = S.p,
    up = P[CP.spine].clone().sub(P[CP.hips]),
    lat = P[CP.thighL].clone().sub(P[CP.thighR]),
    fwd = _cv().crossVectors(lat, up).normalize(),
    flat = up.clone().setY(0);
  return {
    hips: P[CP.hips].clone(),
    head: P[CP.head].clone(),
    yaw: Math.atan2(flat.x, flat.z), // the way his head points along the floor
    prone: fwd.y < 0,
    pose: collapseSnapshot(f),
  };
}

// ---- Simulation ----
const COLLAPSE_H = 1 / 120;
function collapseStep(f, S) {
  const R = collapseRig(f),
    P = S.p,
    Q = S.q,
    n = P.length,
    h = COLLAPSE_H,
    sc = S.script,
    t = S.t;
  // Shoves (velocity changes) at their times.
  for (let k = 0; k < sc.shove.length; k++) {
    const [at, name, along, up, sideways] = sc.shove[k];
    if (t < at || S.shoved.has(k)) continue;
    S.shoved.add(k);
    const dv = S.away.clone().multiplyScalar(along).add(_cv(0, up, 0)).addScaledVector(S.side, sideways);
    // Spread over the block the point belongs to.
    const g = COLLAPSE_GROUP(name);
    for (let i = 0; i < n; i++) {
      const w = i === CP[name] ? 1 : S.group[i] === g ? 0.6 : 0.15;
      Q[i].addScaledVector(dv, -w * h);
    }
  }
  // Once down, the body settles: heavy damping (flesh on stone), and the limits keep their full strength
  // so the body doesn't sag flat ("deflate"). It then goes still (asleep, collapseUpdate). 0.16.2.
  // Down: hips and chest both on the floor (not sitting or kneeling on it).
  const hp = P[CP.hips],
    cp = P[CP.upperChest],
    down = hp.y - collapseFloorAt(hp.z, hp.x) < 2.2 * S.rad[CP.hips] && cp.y - collapseFloorAt(cp.z, cp.x) < 2.5 * S.rad[CP.upperChest];
  S.downT = down && t > sc.settle - 0.7 ? (S.downT || 0) + h : 0;
  const settle = clamp(S.downT / 0.25, 0, 1);
  S.limitK = 1;
  // Integrate.
  const g = 9.8 * h * h;
  for (let i = 0; i < n; i++) {
    const v = P[i].clone().sub(Q[i]).multiplyScalar((S.contact[i] ? 0.95 : 0.993) * (1 - 0.65 * settle));
    Q[i].copy(P[i]);
    P[i].add(v);
    if (!COLLAPSE_DEBUG.noGravity) P[i].y -= g;
  }
  // Joint damping: connected points lose some of their speed relative to each other (flesh, not
  // springs), which keeps the limits from buzzing against the floor.
  if (!COLLAPSE_DEBUG.noDamp) for (const [a, b, , lo, hi] of R.links) {
    if (lo !== 1 || hi !== 1) continue;
    const va = P[a].clone().sub(Q[a]),
      vb = P[b].clone().sub(Q[b]),
      wa = 1 / S.mass[a],
      wb = 1 / S.mass[b],
      rel = vb.sub(va).multiplyScalar(0.12 / (wa + wb));
    Q[a].addScaledVector(rel, -wa);
    Q[b].addScaledVector(rel, wb);
  }
  // Muscle tone: each point drawn toward its place in the shape held at the blow, around the hips.
  const tone = {};
  for (const k in sc.tone) tone[k] = sc.tone[k](t);
  const hips = P[CP.hips];
  // The held shape turns with the pelvis' heading so a twist in the fall is not undone.
  const lat = P[CP.thighL].clone().sub(P[CP.thighR]);
  const yaw = Math.atan2(-lat.z, lat.x);
  const held = _q().setFromAxisAngle(_cv(0, 1, 0), yaw);
  for (let i = 0; i < n; i++) {
    if (i === CP.hips) continue;
    const k = tone[S.group[i]] || 0;
    if (k <= 0 || COLLAPSE_DEBUG.noTone) continue;
    const target = S.shape[i].clone().applyQuaternion(held).add(hips);
    // Legs: only hold up (feet stay where they are on the floor).
    const d = target.sub(P[i]).multiplyScalar((S.group[i] === "torso" || S.group[i] === "head" ? 0.12 : 0.06) * k);
    if (S.group[i] === "legs" && S.contact[i]) d.x = d.z = 0;
    // Muscles pull both ways: the point toward its place, the hips the other way (so the body can
    // only hold itself up against the floor). A drive, not a shove: Q moves with P, little speed is made.
    const mi = S.mass[i],
      mh = S.mass[CP.hips],
      di = d.clone().multiplyScalar(mh / (mi + mh)),
      dh = d.clone().multiplyScalar(-mi / (mi + mh));
    P[i].add(di);
    Q[i].addScaledVector(di, 0.85);
    hips.add(dh);
    Q[CP.hips].addScaledVector(dh, 0.85);
  }
  // Support under the hips.
  const sup = sc.support(t);
  if (sup && !COLLAPSE_DEBUG.noSupport) {
    const frac = sup[1] === "kneel" ? R.kneelH / R.hipH + sup[0] * (1 - R.kneelH / R.hipH) : sup[0];
    if (sup[1] === "kneel") sup.splice(1, 1);
    const want = collapseFloorAt(hips.z, hips.x) + frac * R.hipH * R.s;
    const dy = want - hips.y;
    // A damped spring that only pushes up (a body held up, never pulled down).
    const ks = 260 * sup[1],
      cs = 2 * Math.sqrt(ks),
      vy = (hips.y - Q[CP.hips].y) / h,
      acc = Math.max(0, ks * dy - cs * vy + 9.8 * clamp(dy * 8, 0, 1) * sup[1]);
    if (acc > 0) for (const name of ["hips", "spine", "thighL", "thighR"]) P[CP[name]].y += acc * h * h;
  }
  // Constraints.
  const mass = S.mass,
    lim = R.links;
  for (let it = 0; it < 10; it++) {
    for (const [a, b, rest, lo, hi] of lim) {
      const pa = P[a],
        pb = P[b],
        d = pb.clone().sub(pa),
        l = d.length() || 1e-6,
        min = rest * lo * R.s,
        max = rest * hi * R.s;
      let goal = l < min ? min : l > max ? max : l;
      if (COLLAPSE_DEBUG.noRanges && (lo !== 1 || hi !== 1)) continue;
      if (goal === l) continue;
      const wa = 1 / mass[a],
        wb = 1 / mass[b],
        c = (l - goal) / l / (wa + wb);
      pa.addScaledVector(d, c * wa);
      pb.addScaledVector(d, -c * wb);
    }
    if (!COLLAPSE_DEBUG.noApart) for (const [a, b, m] of COLLAPSE_APART) {
      const pa = P[CP[a]],
        pb = P[CP[b]],
        d = pb.clone().sub(pa),
        l = d.length(),
        min = m * R.s;
      if (l >= min || l < 1e-6) continue;
      d.multiplyScalar((l - min) / l / 2);
      pa.add(d);
      pb.sub(d);
    }
    if (!COLLAPSE_DEBUG.noLimits) collapseLimits(S, R);
    collapseWorld(S);
  }
  // Contact: friction on the floor, no bounce. And no part moves faster than a body can fall.
  for (let i = 0; i < n; i++) {
    const v = P[i].clone().sub(Q[i]);
    if (v.lengthSq() > (5 * h) ** 2) Q[i].copy(P[i]).addScaledVector(v.setLength(5 * h), -1);
    const fl = collapseFloorAt(P[i].z, P[i].x) + S.rad[i];
    const touching = P[i].y <= fl + 0.004;
    if (touching) {
      const speed = (Q[i].y - P[i].y) / h;
      if (!S.contact[i] && speed > 1.1) collapseImpact(S, i, speed);
      Q[i].x += (P[i].x - Q[i].x) * 0.35;
      Q[i].z += (P[i].z - Q[i].z) * 0.35;
      Q[i].y = P[i].y; // the floor stops a fall and never throws anything up
    }
    S.contact[i] = touching ? 1 : 0;
  }
  S.t += h;
}
// Pelvis and chest frames from the points: x to the body's left, y up the spine, z forward.
function collapseFrame(P, l, r, lo, hi) {
  const x = P[l].clone().sub(P[r]).normalize(),
    y = P[hi].clone().sub(lo === null ? P[l].clone().add(P[r]).multiplyScalar(0.5) : P[lo]);
  y.addScaledVector(x, -y.dot(x)).normalize();
  return { x, y, z: _cv().crossVectors(x, y) };
}
function collapseLimits(S, R) {
  const P = S.p;
  const pelvis = collapseFrame(P, CP.thighL, CP.thighR, null, CP.spine),
    chest = collapseFrame(P, CP.upperArmL, CP.upperArmR, CP.chest, CP.neck);
  // Swing limits: a bone's direction in a frame, as flexion (toward z, from "down" or "up") and
  // abduction (toward the side), each clamped.
  const swing = (F, from, to, s, down, flex, abd) => {
    const a = P[from],
      b = P[to],
      v = b.clone().sub(a),
      len = v.length();
    if (len < 1e-6) return;
    const x = v.dot(F.x) * s,
      y = v.dot(F.y) * (down ? -1 : 1),
      z = v.dot(F.z);
    const fl = Math.atan2(z, y),
      ab = Math.atan2(x, Math.hypot(y, z));
    const fl2 = clamp(fl, flex[0], flex[1]),
      ab2 = clamp(ab, abd[0], abd[1]);
    if (fl2 === fl && ab2 === ab) return;
    // Far outside (or read across the back of the range): leave it rather than snap it through the body.
    if (Math.abs(fl2 - fl) > 1.0 || Math.abs(ab2 - ab) > 1.0) return;
    const r = Math.cos(ab2);
    const dir = F.x.clone().multiplyScalar(Math.sin(ab2) * s)
      .addScaledVector(F.y, r * Math.cos(fl2) * (down ? -1 : 1))
      .addScaledVector(F.z, r * Math.sin(fl2));
    const goal = a.clone().addScaledVector(dir, len),
      corr = goal.sub(b).multiplyScalar(0.15 * S.limitK);
    // Only the child moves: pushing the parent would turn the very frame the limit is measured in.
    // A limit stops motion; it doesn't make any (the previous position moves too).
    b.add(corr);
    S.q[to].add(corr);
  };
  // Hips: forward 2.3 rad, back 0.4; out 0.9, across 0.3.
  if (!COLLAPSE_DEBUG.noHip) swing(pelvis, CP.thighL, CP.shinL, 1, true, [-0.6, 2.5], [-0.3, 0.9]);
  if (!COLLAPSE_DEBUG.noHip) swing(pelvis, CP.thighR, CP.shinR, -1, true, [-0.6, 2.5], [-0.3, 0.9]);
  // Shoulders: forward/up 3.0, back 0.9; out 2.6, across 0.5.
  if (!COLLAPSE_DEBUG.noShoulder) swing(chest, CP.upperArmL, CP.forearmL, 1, true, [-0.9, 3.0], [-0.5, 2.6]);
  if (!COLLAPSE_DEBUG.noShoulder) swing(chest, CP.upperArmR, CP.forearmR, -1, true, [-0.9, 3.0], [-0.5, 2.6]);
  // Neck and head: forward 0.95, back 0.55, side 0.55. The head turns as one piece about the neck.
  if (!COLLAPSE_DEBUG.noHead) {
    const top = P[CP.headTop].clone();
    swing(chest, CP.neck, CP.headTop, 1, false, [-0.55, 0.95], [-0.55, 0.55]);
    const neck = P[CP.neck],
      was = top.sub(neck),
      now = P[CP.headTop].clone().sub(neck);
    if (was.lengthSq() > 1e-8 && now.lengthSq() > 1e-8) {
      const q = _q().setFromUnitVectors(was.normalize(), now.normalize());
      for (const k of [CP.head, CP.headFront]) {
        const was = P[k].clone();
        P[k].sub(neck).applyQuaternion(q).add(neck);
        S.q[k].add(P[k].clone().sub(was));
      }
    }
  }
  // Hinges: the knee bends forward of the hip-ankle line, the elbow behind the shoulder-wrist line.
  // prefer: the side axis of the frame; the knee bends toward (line x side), the elbow the other way.
  const hinge = (a, k, e, axis, sign, maxA) => {
    const A = P[a],
      K = P[k],
      E = P[e],
      u = E.clone().sub(A);
    const ul = u.length();
    if (ul < 1e-6) return;
    u.divideScalar(ul);
    const c = A.clone().addScaledVector(u, K.clone().sub(A).dot(u)),
      d = K.clone().sub(c),
      dl = d.length();
    const pref = _cv().crossVectors(u, axis).multiplyScalar(sign);
    if (dl < 1e-5 || pref.lengthSq() < 1e-8) return;
    pref.normalize();
    const cosA = d.dot(pref) / dl;
    if (cosA >= Math.cos(maxA) || cosA < -0.6) return;
    const perp = d.clone().addScaledVector(pref, -d.dot(pref));
    if (perp.lengthSq() < 1e-10) perp.crossVectors(u, pref);
    perp.normalize();
    // Turn it back to the edge of the allowed cone (bent the wrong way: also straighten a little).
    const keep = cosA < 0 ? 1 + 0.5 * cosA : 1;
    const goal = c.addScaledVector(pref, Math.cos(maxA) * dl * keep).addScaledVector(perp, Math.sin(maxA) * dl * keep);
    const corr = goal.sub(K).multiplyScalar(0.12 * S.limitK);
    K.add(corr);
    S.q[k].add(corr);
  };
  if (!COLLAPSE_DEBUG.noHinge) hinge(CP.thighL, CP.shinL, CP.footL, pelvis.x, 1, 0.55);
  if (!COLLAPSE_DEBUG.noHinge) hinge(CP.thighR, CP.shinR, CP.footR, pelvis.x, 1, 0.55);
  if (!COLLAPSE_DEBUG.noHinge) hinge(CP.upperArmL, CP.forearmL, CP.handL, chest.x, -1, 1.2);
  if (!COLLAPSE_DEBUG.noHinge) hinge(CP.upperArmR, CP.forearmR, CP.handR, chest.x, -1, 1.2);
  // Hands and elbows stay outside the trunk (a capsule from the hips to the neck).
  const a = P[CP.hips],
    b = P[CP.neck],
    ab = b.clone().sub(a),
    abl = ab.lengthSq(),
    r = 0.15 * R.s;
  for (const name of ["forearmL", "handL", "handTipL", "forearmR", "handR", "handTipR"]) {
    const p = P[CP[name]],
      t = clamp(p.clone().sub(a).dot(ab) / abl, 0, 1),
      near = a.clone().addScaledVector(ab, t),
      off = p.clone().sub(near),
      l = off.length();
    if (l < r && l > 1e-6) p.copy(near).addScaledVector(off, r / l);
  }
}
// The floor, walls and columns of the chapel.
const COLLAPSE_WALLED = [CP.hips, CP.upperChest, CP.head, CP.handR, CP.handL];
function collapseWorld(S) {
  const P = S.p;
  if (S.zoneSegs) {
    // A foe in the zone: the floor at its level, and the walls stop the trunk and head (the limbs follow them).
    for (let i = 0; i < P.length; i++) {
      const p = P[i],
        fl = collapseFloorAt(p.z, p.x) + S.rad[i];
      if (p.y < fl) p.y = fl;
    }
    for (const i of COLLAPSE_WALLED) {
      const p = P[i],
        q = S.q[i];
      if (zoneCrosses(q.x, q.z - ZONE.oy, p.x, p.z - ZONE.oy, S.zoneSegs)) (p.x = q.x), (p.z = q.z);
    }
    return;
  }
  for (let i = 0; i < P.length; i++) {
    const p = P[i],
      r = S.rad[i];
    p.x = clamp(p.x, -5.7 + r, 5.7 - r);
    p.z = clamp(p.z, -9.45 + r, 17.75 - r);
    for (const [ox, oz, or] of obstacles) {
      const dx = p.x - ox,
        dz = p.z - oz,
        l = Math.hypot(dx, dz),
        m = or + r;
      if (l < m && l > 1e-4) {
        p.x = ox + (dx / l) * m;
        p.z = oz + (dz / l) * m;
      }
    }
    const fl = collapseFloorAt(p.z, p.x) + r;
    if (p.y < fl) p.y = fl;
  }
}
// Sound when a part lands: knees and hips thud, the head knocks, armour rings.
function collapseImpact(S, i, speed) {
  if (typeof sound !== "function") return;
  const name = COLLAPSE_POINTS[i][0],
    key = /shin/.test(name) ? "knee" : /hips|spine/.test(name) ? "hips" : /chest|upperArm/i.test(name) ? "chest" : /head/.test(name) ? "head" : null;
  if (!key || S.sounds[key]) return;
  S.sounds[key] = true;
  const v = clamp(speed / 3, 0.35, 1);
  if (key === "knee") sound(92, 0.16, "sine", 0.16 * v, 46);
  if (key === "hips") sound(64, 0.26, "sine", 0.2 * v, 34);
  if (key === "chest") {
    sound(58, 0.3, "sine", 0.22 * v, 30);
    if (S.kind === "death") sound(420, 0.22, "triangle", 0.035 * v, 260);
  }
  if (key === "head") sound(120, 0.1, "triangle", 0.08 * v, 70);
}

// ---- Writing the pose ----
function collapseWrite(f, S, blendIn) {
  const R = collapseRig(f),
    P = S.p;
  f.rig.updateMatrixWorld(true);
  const rigQ = f.rig.getWorldQuaternion(_q());
  const lat = (l, r) => P[CP[l]].clone().sub(P[CP[r]]);
  const pelvisLat = lat("thighL", "thighR").normalize(),
    chestLat = lat("upperArmL", "upperArmR").normalize();
  const hingeOf = (key, a, b, c, rest) => {
    const u = P[CP[b]].clone().sub(P[CP[a]]),
      w = P[CP[c]].clone().sub(P[CP[b]]),
      n = _cv().crossVectors(u, w),
      strength = clamp(n.length() / (u.length() * w.length() * 0.25), 0, 1);
    let prev = S.hinge[key];
    if (!prev) {
      // From the animated pose: the joint's hinge axis in the world.
      const ctrl = f.ctrl[a];
      prev = rest.clone().applyQuaternion(ctrl.getWorldQuaternion(_q()));
    }
    const out = prev.clone().multiplyScalar(1 - strength);
    if (n.lengthSq() > 1e-12) out.addScaledVector(n.normalize(), strength);
    out.addScaledVector(u, -out.dot(u) / u.lengthSq());
    if (out.lengthSq() < 1e-10) out.copy(prev);
    return (S.hinge[key] = out.normalize());
  };
  const sides = {
    pelvis: pelvisLat,
    chest: chestLat,
    both: pelvisLat.clone().add(chestLat).normalize(),
    head: P[CP.headFront].clone().sub(P[CP.head]),
    armL: hingeOf("armL", "upperArmL", "forearmL", "handL", _cv(-1, 0, 0)),
    armR: hingeOf("armR", "upperArmR", "forearmR", "handR", _cv(-1, 0, 0)),
    legL: hingeOf("legL", "thighL", "shinL", "footL", _cv(1, 0, 0)),
    legR: hingeOf("legR", "thighR", "shinR", "footR", _cv(1, 0, 0)),
  };
  const world = new Map();
  world.set(f.rig, rigQ);
  const worldOf = (o) => {
    if (world.has(o)) return world.get(o);
    const q = worldOf(o.parent).clone().multiply(o.quaternion);
    world.set(o, q);
    return q;
  };
  const m = new T.Matrix4();
  // Unsolved joints in the chain (hips, clavicles) rest unrotated.
  f.ctrl.hips.quaternion.identity();
  f.ctrl.clavicleL.quaternion.identity();
  f.ctrl.clavicleR.quaternion.identity();
  for (const [c, o, a, side] of COLLAPSE_SOLVE) {
    const ctrl = f.ctrl[c];
    m.copy(collapseBasis(P[CP[a]].clone().sub(P[CP[o]]), sides[side])).multiply(R.restDirs[c]);
    const wq = _q().setFromRotationMatrix(m);
    const parentQ = worldOf(ctrl.parent);
    let local = parentQ.clone().invert().multiply(wq);
    if (blendIn < 1 && S.from.quats[c]) local = S.from.quats[c].clone().slerp(local, blendIn);
    ctrl.quaternion.copy(local);
    world.set(ctrl, parentQ.clone().multiply(local));
  }
  // Place the body so the hips land on their point.
  const bodyQ = world.get(f.ctrl.body);
  const hipsW = R.hipsOffset.clone().multiplyScalar(R.s).applyQuaternion(bodyQ);
  const bodyW = P[CP.hips].clone().sub(hipsW);
  const local = f.rig.worldToLocal(bodyW);
  f.ctrl.body.position.copy(blendIn < 1 ? S.from.bodyPos.clone().lerp(local, blendIn) : local);
  // Limp hands: fingers half open.
  if (f.grips)
    f.grips.forEach((g, i) => {
      const held = S.props.some((p) => p.hand === i && !p.free);
      if (held) return;
      g.fingers.rotation.set(0, 0, -g.s * 0.55);
      g.thumb.rotation.set(-0.1, 0, -g.s * 0.25);
    });
  f.rig.updateMatrixWorld(true);
}

// ---- Held things fall: rigid sticks (two end points) ----
// hand: 0 = the left control hand (handL), 1 = handR.
function collapseProps(f, S) {
  const s = S.script.release || {};
  if (f === knight) {
    // The sword in the right fist.
    const box = new T.Box3();
    f.weapon.updateMatrixWorld(true);
    const inv = f.weapon.matrixWorld.clone().invert();
    f.weapon.traverse((o) => {
      if (o.isMesh && o.visible !== false && o.geometry) {
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        const b = o.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld));
        box.union(b);
      }
    });
    if (box.isEmpty()) box.set(_cv(-0.1, -1.05, -0.02), _cv(0.1, 0.2, 0.02));
    const size = box.getSize(_cv());
    const flatAxis = size.x < size.z ? _cv(1, 0, 0) : _cv(0, 0, 1);
    const top = box.max.y,
      bottom = box.min.y,
      restPos = f.weapon.position.clone();
    S.props.push(
      collapseStick({
        name: "sword",
        hand: 1,
        at: s.handR,
        ends: () => [f.weapon.localToWorld(_cv(0, top, 0)), f.weapon.localToWorld(_cv(0, bottom, 0))],
        normal: () => flatAxis.clone().transformDirection(f.weapon.matrixWorld),
        radius: [0.04, 0.025],
        clank: [880, 0.09],
        write: (a, b, nrm) => {
          const y = a.clone().sub(b).normalize(),
            z = nrm.clone().addScaledVector(y, -nrm.dot(y)).normalize(),
            x = _cv().crossVectors(y, z);
          const basis = new T.Matrix4().makeBasis(x, y, z);
          // flatAxis may be x: swap so that axis carries the normal.
          if (flatAxis.x) basis.makeBasis(z, y, x.negate());
          basis.setPosition(a.clone().addScaledVector(y, -top));
          const local = f.weapon.parent.matrixWorld.clone().invert().multiply(basis);
          local.decompose(f.weapon.position, f.weapon.quaternion, f.weapon.scale);
        },
        restore: () => {
          f.weapon.position.copy(restPos);
          f.weapon.scale.set(1, 1, 1);
        },
      }),
    );
    // The shield, if it is on his arm (0.18.5, Reid: it clipped into him as he died): the straps give as
    // he goes down and it drops off the forearm, falls as a flat disc and settles flat on the stone beside
    // him. It goes back on his back at the next checkpoint (officerShieldMount re-mounts it).
    if (typeof shieldOut !== "undefined" && shieldOut && f.shield && f.shield.parent) {
      const R = 0.31, mid = 0.03; // radius, and the face's centre in front of the strap side (shield.glb frame)
      S.props.push(
        collapseStick({
          name: "shield",
          hand: 0,
          at: s.handL,
          ends: () => [f.shield.localToWorld(_cv(0, R, mid)), f.shield.localToWorld(_cv(0, -R, mid))],
          normal: () => _cv(0, 0, 1).transformDirection(f.shield.matrixWorld),
          radius: [0.03, 0.03],
          mass: [1.5, 1.5],
          clank: [180, 0.1],
          write: (a, b, nrm) => {
            const y = a.clone().sub(b).normalize(),
              z = nrm.clone().addScaledVector(y, -nrm.dot(y)).normalize(),
              x = _cv().crossVectors(y, z),
              m = new T.Matrix4().makeBasis(x, y, z);
            m.setPosition(a.clone().lerp(b, 0.5).addScaledVector(z, -mid));
            f.shield.parent.updateMatrixWorld(true);
            f.shield.parent.matrixWorld.clone().invert().multiply(m).decompose(f.shield.position, f.shield.quaternion, f.shield.scale);
          },
          restore: () => {
            f.shield.scale.set(1, 1, 1);
            f.shieldOn = null;
          },
        }),
      );
    }
    // The torch, if he carries it (a planted torch stays where it stands).
    if (!planted)
      S.props.push(
        collapseStick({
          name: "torch",
          hand: 0,
          at: s.handL,
          late: true, // placed after the animation code places the carried torch
          ends: () => {
            const up = _cv(0, 1, 0).applyQuaternion(torch.quaternion);
            return [torch.position.clone().addScaledVector(up, 0.18), torch.position.clone().addScaledVector(up, -0.48)];
          },
          normal: () => _cv(1, 0, 0).applyQuaternion(torch.quaternion),
          radius: [0.06, 0.03],
          clank: [300, 0.06],
          write: (a, b) => {
            const up = a.clone().sub(b).normalize();
            torch.quaternion.setFromUnitVectors(_cv(0, 1, 0), up);
            torch.position.copy(b).addScaledVector(up, 0.48);
            fireLight.position.copy(a).add(_cv(0, 0.22, 0));
          },
        }),
      );
  } else if (f === iven && typeof clapper !== "undefined") {
    // The clapper leaves his lead hand; the chain follows on its own.
    const k = CLAPPER.k;
    S.props.push(
      collapseStick({
        name: "clapper",
        swing: true,
        hand: 0, // his lead hand is arms[1] = the left control hand
        at: s.handL,
        ends: () => [clapper.localToWorld(_cv(0, CLAPPER.eye, 0)), clapper.localToWorld(_cv(0, CLAPPER.flight, 0))],
        normal: () => _cv(1, 0, 0).applyQuaternion(clapper.quaternion),
        radius: [0.05 * k, 0.12 * k],
        mass: [1, 3],
        clank: [210, 0.12],
        write: (a, b, nrm) => {
          const y = a.clone().sub(b).normalize();
          const grip = a.clone().addScaledVector(y, -CLAPPER.eye * k);
          const side = _cv().crossVectors(nrm, y);
          placeClapper(grip, y.clone().negate(), side.lengthSq() > 1e-6 ? side.normalize() : _cv(0, 0, 1));
        },
      }),
    );
  }
  // While held, each stick rides its hand: remember where it sits in the hand.
  f.rig.updateMatrixWorld(true);
  for (const p of S.props) {
    const handM = (p.hand === 0 ? f.ctrl.handL : f.ctrl.handR).matrixWorld,
      inv = handM.clone().invert(),
      [a, b] = p.ends();
    p.local = [a.applyMatrix4(inv), b.applyMatrix4(inv)];
    p.localN = p.normal().transformDirection(inv);
    p.a = p.ends()[0];
    p.b = p.ends()[1];
    p.pa = p.a.clone();
    p.pb = p.b.clone();
    p.n = p.normal();
    p.len = p.a.distanceTo(p.b);
  }
}
function collapseStick(o) {
  return Object.assign({ free: false, contact: [0, 0], mass: [1, 1], rang: false }, o);
}
function collapsePropStep(f, S, p, dt) {
  if (!p.free) {
    if (S.t >= (p.at ?? 1)) p.free = true;
    const handM = (p.hand === 0 ? f.ctrl.handL : f.ctrl.handR).matrixWorld;
    const a = p.local[0].clone().applyMatrix4(handM),
      b = p.local[1].clone().applyMatrix4(handM);
    // The hand moves once a frame: measure its speed per frame (sub-steps in between see no motion).
    if (a.distanceToSquared(p.a) > 1e-12) {
      const span = Math.max(S.t - (p.heldAt ?? S.t - COLLAPSE_H), COLLAPSE_H);
      p.va = a.clone().sub(p.a).divideScalar(span).clampLength(0, 2.5);
      p.heldAt = S.t;
    }
    // The grip end rides the hand; the far end swings from it (a limp hand doesn't steer the weight).
    p.a.copy(a);
    p.n = p.localN.clone().transformDirection(handM);
    if (!p.swing) p.b.copy(b);
    if (!p.held) {
      p.held = true;
      p.pb.copy(p.b);
    }
    if (!p.free && !p.swing) {
      p.pb.copy(p.b);
      return;
    }
    if (!p.free) {
      const v = p.b.clone().sub(p.pb).multiplyScalar(0.995);
      p.pb.copy(p.b);
      p.b.add(v);
      p.b.y -= 9.8 * COLLAPSE_H * COLLAPSE_H;
      p.b.sub(p.a).setLength(p.len).add(p.a);
      const fl = collapseFloorAt(p.b.z, p.b.x) + p.radius[1];
      if (p.b.y < fl) p.b.y = fl;
      return;
    }
    // Velocity carries into the drop.
    p.pa.copy(p.a).addScaledVector(p.va || _cv(), -COLLAPSE_H);
    if (!p.swing) p.pb.copy(p.b).addScaledVector(p.va || _cv(), -COLLAPSE_H);
    // Slipping from the fingers: the top tips away a little (nothing lands balanced on its end).
    const tip = S.away.clone().multiplyScalar(0.6).addScaledVector(S.side, 0.5);
    p.pa.addScaledVector(tip, -COLLAPSE_H);
  }
  const h = COLLAPSE_H,
    g = 9.8 * h * h;
  const ends = [p.a, p.b],
    prev = [p.pa, p.pb];
  for (let i = 0; i < 2; i++) {
    const v = ends[i].clone().sub(prev[i]).multiplyScalar(0.998);
    prev[i].copy(ends[i]);
    ends[i].add(v);
    ends[i].y -= g;
  }
  for (let it = 0; it < 4; it++) {
    const d = p.b.clone().sub(p.a),
      l = d.length() || 1e-6,
      wa = 1 / p.mass[0],
      wb = 1 / p.mass[1],
      c = (l - p.len) / l / (wa + wb);
    p.a.addScaledVector(d, c * wa);
    p.b.addScaledVector(d, -c * wb);
    for (let i = 0; i < 2; i++) {
      const e = ends[i],
        r = p.radius[i];
      e.x = clamp(e.x, -5.7 + r, 5.7 - r);
      e.z = clamp(e.z, -9.45 + r, 17.75 - r);
      const fl = collapseFloorAt(e.z, e.x) + r;
      if (e.y < fl) e.y = fl;
    }
  }
  for (let i = 0; i < 2; i++) {
    const e = ends[i],
      q = prev[i],
      fl = collapseFloorAt(e.z, e.x) + p.radius[i] + 0.003;
    if (e.y <= fl) {
      const speed = (q.y - e.y) / h;
      if (!p.contact[i] && speed > 0.8 && typeof sound === "function") {
        const v = clamp(speed / 4, 0.3, 1);
        sound(p.clank[0] * (i ? 0.8 : 1), 0.28, "triangle", p.clank[1] * v, p.clank[0] * 0.6);
        sound(p.clank[0] * 2.7, 0.12, "sine", p.clank[1] * 0.4 * v, p.clank[0] * 2.2);
      }
      q.x += (e.x - q.x) * 0.3;
      q.z += (e.z - q.z) * 0.3;
      if (q.y > e.y) q.y = e.y - (q.y - e.y) * 0.25; // a little bounce
      p.contact[i] = 1;
    } else p.contact[i] = 0;
  }
  // Standing on one end it topples: the upper end is pushed over, away from upright.
  if (p.contact[0] !== p.contact[1]) {
    const up = p.contact[1] ? 0 : 1,
      axis = ends[up].clone().sub(ends[1 - up]).normalize();
    if (axis.y > 0.5) {
      const over = _cv(axis.x, 0, axis.z);
      if (over.lengthSq() < 1e-6) over.copy(S.side);
      over.normalize();
      ends[up].addScaledVector(over, 2.5 * axis.y * h * h);
    }
  }
  // Lying on the floor, a flat thing settles flat.
  if (p.contact[0] || p.contact[1]) {
    const axis = p.a.clone().sub(p.b).normalize();
    const flat = _cv(0, 1, 0).addScaledVector(axis, -axis.y);
    if (flat.lengthSq() > 1e-6) {
      flat.normalize();
      if (flat.dot(p.n) < 0) flat.negate();
      p.n.lerp(flat, 0.05).normalize();
    }
  }
}

// ---- Per-frame hook ----
function collapseUpdate(f, dt) {
  if (!f.ctrl) return;
  collapseZoneY = f.collapseZoneY ?? null;
  try {
    return collapseUpdateIn(f, dt);
  } finally {
    collapseZoneY = null;
  }
}
function collapseUpdateIn(f, dt) {
  const S = collapseState.get(f);
  if (!S || !S.active) return collapseTrack(f, dt);
  if (S.release) return collapseBlendOut(f, S, dt);
  if (document.hidden) dt = 0;
  if (mode === "play" && hitStop > 0) dt *= 0.15; // the blow lands in slow motion
  // Hit-stop and slow motion reach the body too: dt is the frame's game time.
  S.acc += Math.min(dt, 0.05);
  let steps = 0;
  while (S.acc >= COLLAPSE_H && !S.asleep) {
    S.acc -= COLLAPSE_H;
    collapseStep(f, S);
    for (const p of S.props) if (!p.late) collapsePropStep(f, S, p, dt);
    steps++;
  }
  // Settled: stop stepping (no creeping or twitching on the floor). Once down and nearly still he
  // goes still for good; by the script's sleep time he is still regardless (Reid: "once they finish
  // falling I want them to be still").
  const hipsP = S.p[CP.hips],
    chestP = S.p[CP.upperChest],
    landed = hipsP.y - collapseFloorAt(hipsP.z, hipsP.x) < 2.2 * S.rad[CP.hips] && chestP.y - collapseFloorAt(chestP.z, chestP.x) < 2.5 * S.rad[CP.upperChest];
  if (!S.asleep && landed && S.t > S.script.settle - 0.7) {
    let e = 0;
    for (let i = 0; i < S.p.length; i++) e = Math.max(e, S.p[i].distanceTo(S.q[i]) / COLLAPSE_H);
    S.still = e < 0.35 ? S.still + dt : 0;
    S.landedFor = (S.landedFor || 0) + dt;
    if (S.still > 0.15 || S.landedFor > 1.2) S.asleep = true;
  }
  S.frameDt = dt;
  S.steps = (S.steps || 0) + steps;
  collapseWrite(f, S, ease(clamp(S.t / 0.12, 0, 1)));
  // The officer's skirt and capelet keep half their shape on the floor (plate and heavy cloth).
  f.clothDrape = clamp((S.t - 0.6) / 1.5, 0, 1) * (f === knight ? 0.5 : 1);
  for (const p of S.props) if (!p.late && (p.free || p.name !== "torch")) p.write(p.a, p.b, p.n);
}
// The torch is placed by pose() after the body hooks; this runs there (rig-pose.js).
function collapseLate(f) {
  const S = collapseState.get(f);
  if (!S || !S.active) return;
  f.rig.updateMatrixWorld(true);
  for (const p of S.props) {
    if (!p.late) continue;
    // Its hand frame is known now; step it by the same number of sub-steps as the body did.
    const n = Math.max(0, (S.steps || 0) - (p.steps || 0));
    p.steps = S.steps || 0;
    for (let i = 0; i < n; i++) collapsePropStep(f, S, p, S.frameDt || 1 / 60);
    if (p.free) p.write(p.a, p.b, p.n);
  }
}
// Back to the animation: from the floor pose to whatever the animation set this frame.
function collapseBlendOut(f, S, dt) {
  const B = S.release;
  B.t += dt;
  let w = ease(clamp(B.t / B.dur, 0, 1)),
    wLimb = w,
    bodyWorldQ = B.pose.bodyWorldQ,
    bodyWorld = B.pose.bodyWorld;
  const Rl = B.roll;
  if (Rl) {
    // Over onto his front first (rolling about his length, lifted a little), then into the pose.
    const k = clamp(B.t / Rl.dur, 0, 1),
      k2 = clamp((B.t - Rl.dur) / (B.dur - Rl.dur), 0, 1),
      rq = _q().setFromAxisAngle(Rl.axis, Rl.sign * Math.PI * ease(k));
    bodyWorldQ = rq.clone().multiply(B.pose.bodyWorldQ);
    bodyWorld = B.pose.bodyWorld.clone().sub(Rl.pivot).applyQuaternion(rq).add(Rl.pivot);
    bodyWorld.y += 0.2 * Math.sin(Math.PI * k);
    w = ease(k2);
    wLimb = 0.35 * ease(k) + 0.65 * ease(k2);
  }
  f.rig.updateMatrixWorld(true);
  for (const [c] of COLLAPSE_SOLVE) {
    if (c === "body") continue;
    f.ctrl[c].quaternion.copy(B.pose.q[c].clone().slerp(f.ctrl[c].quaternion, wLimb));
  }
  // The body: the floor placement in the world, re-expressed under the rig as it is now.
  const rigQ = f.rig.getWorldQuaternion(_q());
  const fromQ = rigQ.clone().invert().multiply(bodyWorldQ),
    fromP = f.rig.worldToLocal(bodyWorld.clone());
  f.ctrl.body.quaternion.copy(fromQ.slerp(f.ctrl.body.quaternion, w));
  f.ctrl.body.position.copy(fromP.lerp(f.ctrl.body.position, w));
  f.rig.updateMatrixWorld(true);
  f.clothDrape = 1 - w;
  if (B.t >= B.dur) {
    S.active = false;
    S.release = null;
    S.props.forEach((p) => p.restore && p.restore());
    S.props = [];
  }
}
