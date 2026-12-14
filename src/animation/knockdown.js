/* Knocked down (0.35.0, Luke's playtest): the officer is thrown onto his back and gets up again.
   Reusable: Iven's yoke check uses it now, the no-damage shockwave of a later build will too.

     knockPlayer(from, opts)   start it. from: world point the blow came from. opts.push (m, default
                               KNOCK.push). Damage is the caller's (injure); this is only the fall.
     knockActive()             true from the blow until he is up (input locked, he can't be hurt).
     knockRecoverIn()          seconds until he can act again (0 when not down).
     playerDown()              true while enemies should leave him alone (the same span).
     knockDodge()              a roll pressed while down: kept and fired the moment he is up.
     updateKnock(dt)           from update(): the slide back, the timer, the roll out.
     poseKnockdown(f)          from performancePose, in place of the locomotion pose.
     knockStop()               checkpoint reset.

   Phases (seconds, KNOCK): launch (thrown back off his feet, lands on his back and slides),
   down (on his back, the head comes up), rise (sits up with the hands behind him, draws the feet in,
   rocks forward over them into a crouch and stands into his guard). Like the dive roll the pose is
   authored as pitch + hip path + limb keys and fitted to the floor (dive-roll.js lowestClearance), so
   whichever part of him is lowest is the part on the stone. Sword, torch and shield stay in hand.
   Elden Ring lets a roll come straight out of the get-up; a roll pressed during the rise fires as
   soon as he can act. */
const KNOCK = {
  launch: 0.42,
  down: 0.78,
  rise: 0.9,
  push: 1.8, // metres along the blow, mostly in the launch, a little slide on landing
  rollFrom: 0.45, // a roll pressed in the last this-many seconds of the rise is kept for the roll out
};
const KNOCK_TIME = KNOCK.launch + KNOCK.down + KNOCK.rise;
let knock = null; // { t, dir, yaw, count, rollOut }
let knockCount = 0;
// [t, pitch (back is negative), hip height, hip forward] in seconds from the blow.
const knockBody = [
  [0.0, 0.0, 0.87, 0.0],
  [0.08, -0.18, 0.9, -0.04],
  [0.2, -0.6, 0.8, -0.08],
  [0.32, -1.1, 0.5, -0.1],
  [0.42, -1.5, 0.2, -0.1],
  [0.5, -1.6, 0.17, -0.1],
  [0.62, -1.53, 0.16, -0.1],
  [1.05, -1.5, 0.16, -0.1],
  [1.2, -1.4, 0.17, -0.1],
  [1.45, -0.62, 0.2, -0.06],
  [1.62, -0.2, 0.26, 0.04],
  [1.78, 0.3, 0.38, 0.14],
  [1.92, 0.32, 0.58, 0.1],
  [2.1, 0.06, 0.81, 0.0],
];
// [t, thigh R, shin R, thigh L, shin L] (thigh negative: the knee comes up)
const knockLegs = [
  [0.0, -0.05, 0.1, -0.05, 0.1],
  [0.15, -0.35, 0.45, 0.12, 0.2],
  [0.42, -0.7, 0.55, -0.45, 0.3],
  [0.56, -0.38, 0.35, -0.2, 0.22],
  [0.8, -0.3, 0.7, -0.06, 0.15],
  [1.12, -0.45, 0.95, -0.12, 0.22],
  [1.42, -1.6, 2.2, -1.25, 1.7],
  [1.62, -1.95, 2.4, -1.75, 2.2],
  [1.8, -2.0, 2.35, -1.85, 2.3],
  [1.95, -1.2, 1.5, -1.1, 1.4],
  [2.1, -0.05, 0.1, -0.05, 0.1],
];
// [t, upper pitch (forward is negative), splay, elbow, head pitch (chin down is positive), spine curl]
const knockArms = [
  [0.0, -0.3, 0.1, -0.35, -0.05, 0.0],
  [0.1, -0.95, 0.4, -0.5, -0.42, -0.12],
  [0.3, -0.85, 0.75, -0.45, 0.1, 0.05],
  [0.42, -0.55, 0.95, -0.35, 0.55, 0.2],
  [0.6, -0.2, 0.75, -0.3, 0.22, 0.0],
  [1.0, -0.25, 0.6, -0.45, 0.45, 0.1],
  [1.18, 0.15, 0.45, -0.3, 0.5, 0.25],
  [1.42, 0.62, 0.3, -0.12, 0.25, 0.3],
  [1.6, 0.2, 0.25, -0.3, 0.1, 0.32],
  [1.78, -0.75, 0.2, -0.7, -0.05, 0.25],
  [1.95, -0.6, 0.15, -0.5, -0.05, 0.1],
  [2.1, -0.3, 0.1, -0.35, -0.05, 0.0],
];
// Travel along the blow (m/s, scaled so the whole is KNOCK.push).
const knockSpeed = [
  [0.0, 5.6],
  [0.2, 5.0],
  [0.42, 2.4],
  [0.62, 0.0],
  [KNOCK_TIME, 0.0],
];
let knockSpeedScale = 0; // 1 / the curve's whole distance, on first use
function knockSpeedNorm() {
  if (!knockSpeedScale) {
    let s = 0;
    for (let t = 0; t < KNOCK_TIME; t += 0.001) s += keysAt(t, knockSpeed)[0] * 0.001;
    knockSpeedScale = 1 / s;
  }
  return knockSpeedScale;
}

function knockActive() {
  return !!knock;
}
function playerDown() {
  return !!knock;
}
function knockRecoverIn() {
  return knock ? Math.max(0, KNOCK_TIME - knock.t) : 0;
}
function knockPlayer(from, opts = {}) {
  const dir = vec(player.x - from.x, 0, player.z - from.z);
  if (dir.lengthSq() < 1e-6) dir.set(-Math.sin(knight.rig.rotation.y), 0, -Math.cos(knight.rig.rotation.y));
  dir.normalize();
  knockCount++;
  knock = { t: 0, dir, push: opts.push ?? KNOCK.push, yaw: Math.atan2(-dir.x, -dir.z), count: knockCount, rollOut: false };
  // Whatever he was doing stops: the swing, anything buffered, the raised shield, a roll in its last frames.
  attack = null;
  queuedAttack = false;
  rollQueued = null;
  roll = 0;
  if (typeof clearBuffer !== "undefined") clearBuffer(); // the input-buffer build's (0.34.0)
  guarding = 0;
  guardTap = 0;
  guardQueued = false;
  hurt = 0;
  hurtState.push.set(0, 0, 0);
  travelVelocity.set(0, 0, 0);
  sound(70, 0.22, "triangle", 0.14, 32); // the back meets the stone a moment later (updateKnock)
  event("knockdown");
}
function knockDodge() {
  if (knock && KNOCK_TIME - knock.t <= KNOCK.rollFrom) knock.rollOut = true;
}
function knockStop() {
  knock = null;
}
function updateKnock(dt) {
  const K = knock;
  if (!K) return;
  const t0 = K.t;
  K.t += dt;
  // Thrown back facing the blow; the slide stops at walls and columns.
  knight.rig.rotation.y = turn(knight.rig.rotation.y, K.yaw, Math.min(1, dt * 18));
  const v = keysAt(Math.min(K.t, KNOCK_TIME), knockSpeed)[0] * knockSpeedNorm() * K.push;
  if (v > 0) blockMove(player, K.dir.clone().multiplyScalar(v * dt));
  if (t0 < KNOCK.launch && K.t >= KNOCK.launch) {
    sound(55, 0.3, "triangle", 0.2, 28);
    cameraKick(Math.atan2(-K.dir.x, -K.dir.z), 0.05);
  }
  if (K.t >= KNOCK_TIME) {
    knock = null;
    event("knockdown up");
    if (K.rollOut) dodge();
  }
}
// The pose, in place of the locomotion pose (officerBase returns early while he is down).
function poseKnockdown(f) {
  const K = knock;
  if (!K) return;
  const t = clamp(K.t, 0, KNOCK_TIME);
  const [pitch, hipH, hipZ] = rollCurve(t, knockBody);
  // A little twist toward the sword side as he lands, and back as he rises.
  const swordSide = f.arms[1].s,
    twist = 0.22 * segment(t, 0.2, 0.45) * (1 - segment(t, 1.1, 1.6));
  const q = new T.Quaternion().setFromEuler(new T.Euler(pitch, swordSide * 0.15 * twist, swordSide * twist, "XYZ"));
  const hip = vec(0, 0.87, 0);
  f.body.quaternion.copy(q);
  f.body.position.set(0, hipH, hipZ).sub(hip.applyQuaternion(q));
  const L = rollCurve(t, knockLegs);
  f.legs.forEach((l, i) => {
    // legs[0] is the right leg
    l.thigh.rotation.set(L[i === 0 ? 0 : 2], 0, l.s * (0.06 + 0.12 * segment(t, 0.3, 0.5) * (1 - segment(t, 1.1, 1.4))));
    l.shin.rotation.set(L[i === 0 ? 1 : 3], 0, 0);
    l.ankle.quaternion.identity();
    l.ankle.rotation.x = 0.3 * segment(t, 0.1, 0.4) * (1 - segment(t, 1.1, 1.35));
  });
  const A = rollCurve(t, knockArms);
  f.arms.forEach((a, i) => {
    const k = i === 0 ? rollCurve(clamp(t - 0.04, 0, KNOCK_TIME), knockArms) : A; // torch hand trails
    a.upper.rotation.set(k[0], 0, a.s * k[1]);
    a.lower.rotation.set(k[2], 0, 0);
  });
  f.head.rotation.set(A[3], 0, -swordSide * 0.5 * twist);
  if (f.spine) {
    const curl = A[4];
    f.spine.spine.rotation.set(0.4 * curl, 0, 0);
    f.spine.chest.rotation.set(0.35 * curl, 0, 0);
    f.spine.upperChest.rotation.set(0.25 * curl, 0, 0);
    f.spine.neck.rotation.set(0.3 * curl, 0, 0);
  }
  f.weapon.rotation.set(-0.87 + (typeof SWORD_GRIP !== "undefined" ? SWORD_GRIP.pitch : 0), 0, 0);
  // Feet: on the floor where he stood as the blow lands, then from the sit-up on.
  const stand = 1 - segment(t, 0.05, 0.2),
    tuck = segment(t, 1.35, 1.55);
  const crouch = 0.1 * segment(t, 1.55, 1.75) * (1 - segment(t, 1.9, 2.1));
  if (K.feet === undefined || K.feetCount !== K.count) {
    const o = f.rig.quaternion;
    K.feetCount = K.count;
    K.feet = f.legs.map((l) => {
      const d = f.rig.position.clone().add(vec(l.s * 0.155, 0.109, 0.03).applyQuaternion(o));
      d.y = floorUnder(d.z + 0.05, 0.12, d.x) + 0.109;
      return d;
    });
  }
  const feet = Math.max(stand, tuck);
  const plant = () => (stand >= tuck ? plantFeet(f, stand, 0, K.feet) : plantFeet(f, tuck, crouch));
  plant();
  // Fit to the floor: in contact while he is down, never through it.
  f.rig.updateMatrixWorld(true);
  const fit = segment(t, 0.34, 0.44) * (1 - segment(t, 1.6, 1.8));
  f.body.position.y += (stairPitch(f.rig.position.z, f.rig.position.x) - f.rig.position.y) * (1 - fit);
  f.rig.updateMatrixWorld(true);
  const low = lowestClearance(f, { foot: feet });
  f.body.position.y -= low < 0 ? low : low * fit;
  if (feet > 0) plant();
  for (let pass = 0; pass < 3; pass++) {
    f.rig.updateMatrixWorld(true);
    const after = lowestClearance(f, { foot: feet });
    if (after >= -0.002) break;
    f.body.position.y -= after;
    if (feet > 0) plant();
  }
  // Hands the animation carries below the stone rest on it (the push-up behind him while sitting).
  f.rig.updateMatrixWorld(true);
  f.arms.forEach((a, i) => {
    const h = a.hand.getWorldPosition(vec()),
      floor = floorUnder(h.z, 0.1, h.x) + (i === 0 ? 0.13 : 0.14);
    if (h.y < floor) {
      h.y = floor;
      handTo(f, i, withinReach(a, h), vec(a.s * 1.0, -0.25, -0.35));
      f.rig.updateMatrixWorld(true);
    }
  });
  keepSwordOffFloor(f);
}
// The carried torch turns with the fist while he is down (placeCarriedTorch, dive-roll.js).
function knockTorchGrip() {
  if (!knock) return 0;
  return segment(knock.t, 0.02, 0.2) * (1 - segment(knock.t, KNOCK_TIME - 0.3, KNOCK_TIME - 0.05));
}
