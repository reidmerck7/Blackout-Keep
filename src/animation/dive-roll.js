/* Grounded forward dive roll.
   Phases (fraction of ROLL_TIME):
     0.00-0.12  gather   turn toward the destination, sink into the knees, arms swing back
     0.12-0.25  dive     feet drive off the floor, torso pitches forward, arms reach down
     0.25-0.40  contact  hands meet the floor and take weight, elbows fold (chin already tucked)
     0.37-0.76  roll     hands push off to the chest, knees tuck, body rolls across the
                         sword shoulder and down the back
     0.76-0.88  plant    feet come under the hips and take the weight in a crouch
     0.88-1.00  rise     stand, blade lowered, arms settle toward the carry pose
   The pose is authored as pitch + hip path + limb keys, then fitted to the floor so
   whichever part of the body is lowest is the part in contact. Hands and feet use IK
   while they bear weight. */
const ROLL_TIME = 0.59;
// Highest tread within r of z, so a point beside a stair riser counts the step above it.
// In zone 1 stairs also run east-west, so the zone samples across x as well (0.46.0).
const floorUnder = (z, r = 0, x) =>
  z > ZONE_EDGE
    ? Math.max(floorHeight(z - r, x), floorHeight(z, x), floorHeight(z + r, x), floorHeight(z, x - r), floorHeight(z, x + r))
    : Math.max(floorHeight(z - r), floorHeight(z), floorHeight(z + r));

// Cubic Hermite through the keys with finite-difference tangents. Unlike easing each
// segment, velocity carries through a key, so the rotation does not stutter at keys.
function rollCurve(f, frames) {
  const last = frames.length - 1;
  if (f <= frames[0][0]) return frames[0].slice(1);
  if (f >= frames[last][0]) return frames[last].slice(1);
  let k = 1;
  while (k < last && frames[k][0] < f) k++;
  const a = frames[k - 1],
    b = frames[k],
    h = b[0] - a[0],
    u = (f - a[0]) / h,
    u2 = u * u,
    u3 = u2 * u;
  const slope = (i, c) => {
    if (i <= 0 || i >= last) return 0;
    return (frames[i + 1][c] - frames[i - 1][c]) / (frames[i + 1][0] - frames[i - 1][0]);
  };
  return a.slice(1).map((v, j) => {
    const c = j + 1;
    return (
      (2 * u3 - 3 * u2 + 1) * v +
      (u3 - 2 * u2 + u) * h * slope(k - 1, c) +
      (-2 * u3 + 3 * u2) * b[c] +
      (u3 - u2) * h * slope(k, c)
    );
  });
}

// [f, pitch, hip height, hip forward]
const rollBody = [
  [0.0, 0.06, 0.81, 0.0],
  [0.1, 0.42, 0.63, -0.02],
  [0.2, 1.0, 0.76, 0.08],
  [0.29, 1.65, 0.68, 0.12],
  [0.37, 2.35, 0.55, 0.1],
  [0.47, 3.45, 0.47, 0.06],
  [0.57, 4.35, 0.44, 0.03],
  [0.66, 5.05, 0.42, 0.0],
  [0.75, 5.8, 0.42, -0.02],
  // Momentum carries the chest past upright so the weight lands over the feet.
  [0.83, TAU + 0.27, 0.46, 0.02],
  [0.89, TAU + 0.4, 0.5, 0.02],
  [0.95, TAU + 0.2, 0.69, 0.02],
  [1.0, TAU + 0.06, 0.81, 0.0],
];
// [f, thigh, shin] for both legs while they are off the floor
const rollLegs = [
  [0.0, -0.05, 0.1],
  [0.12, -0.7, 1.2],
  [0.2, 0.1, 0.35],
  [0.27, 0.2, 0.6],
  [0.33, -0.9, 1.7],
  [0.4, -2.0, 2.35],
  [0.66, -2.05, 2.4],
  [0.74, -1.6, 2.1],
  [0.86, -1.2, 1.9],
  [1.0, -0.05, 0.1],
];
// [f, head pitch] (+ = chin to chest). The chin drops with the dive and is tucked before the
// hands land, holds through the roll, and the eyes come up only once the feet have the weight
// (0.38.0, keyed from ER's dodge roll, aRRBR4JKEBA ~300.94-301.64 s: chin down from the launch,
// tucked by the time the body is level, still bowed over the knees in the crouch, up at the very end.
// Before it the head stayed thrown back through the dive and tucked only at the floor).
const rollHead = [
  [0.0, -0.05],
  [0.07, 0.25],
  [0.14, 0.65],
  [0.2, 0.9],
  [0.3, 0.98],
  [0.4, 0.95],
  [0.6, 0.8],
  [0.72, 0.72],
  [0.8, 0.62],
  [0.87, 0.3],
  [0.94, 0.03],
  [1.0, -0.05],
];
// [f, upper pitch, upper splay, elbow, head pitch (unused since 0.38.0, see rollHead)]
const rollArms = [
  [0.0, -0.25, 0.1, -0.35, -0.05],
  [0.09, 0.5, 0.14, -0.35, -0.42],
  [0.22, -2.0, 0.12, -0.25, -0.62],
  [0.29, -2.3, 0.18, -0.3, -0.1],
  // Close to the planted pose, so leaving the floor is a short move rather than a whip.
  [0.37, -2.5, 0.22, -0.9, 0.95],
  [0.48, -1.55, 0.12, -1.7, 0.85],
  [0.6, -1.0, 0.0, -2.0, 0.72],
  [0.7, -0.85, -0.05, -2.0, 0.65],
  [0.78, -1.1, 0.12, -1.0, 0.1],
  [0.88, -0.85, 0.15, -0.55, -0.22],
  [1.0, -0.3, 0.1, -0.35, -0.05],
];
// Travel speed (m/s) through the roll: a quick gather, a fast dive, momentum through the
// roll, then the plant bleeds it off. About 2.6 m over the whole action.
const rollSpeed = [
  [0.0, 3.0],
  [0.12, 3.4],
  [0.2, 6.6],
  [0.4, 5.8],
  [0.74, 4.6],
  [0.86, 1.8],
  [1.0, 0.6],
];
function rollTravelSpeed(f) {
  return keysAt(clamp(f, 0, 1), rollSpeed)[0];
}
// Body parts that can touch the floor: [bone, local point, radius]. Measured from the rig.
// A point given in the body's rest frame, re-expressed on the spine joint that carries it,
// so contact follows the back as it curls.
function onSpine(f, joint, p) {
  if (!f.spine) return [f.body, p];
  const bone = f.spine[joint],
    rest = vec();
  for (let o = bone; o && o !== f.body; o = o.parent) rest.add(o.position);
  return [bone, p.clone().sub(rest)];
}
function rollProbes(f) {
  const probes = [
    [f.head, vec(0, 0.2, 0.02), 0.21],
    [...onSpine(f, "upperChest", vec(0, 1.42, -0.2)), 0.07],
    [...onSpine(f, "spine", vec(0, 1.16, -0.21)), 0.07],
    [...onSpine(f, "hips", vec(0, 0.92, -0.23)), 0.07],
    [...onSpine(f, "hips", vec(0, 0.72, -0.12)), 0.1],
    [...onSpine(f, "chest", vec(0, 1.32, 0.24)), 0.06],
  ];
  for (const a of f.arms) {
    probes.push([a.upper, vec(0, 0, -0.04), 0.12], [a.lower, vec(), 0.1]);
    probes.push([a.hand, vec(0, -0.03, 0), 0.07, "hand"]);
  }
  f.legs.forEach((l, i) => {
    probes.push([l.shin, vec(0, 0, 0.06), 0.1]);
    probes.push([l.ankle, vec(0, -0.04, 0.02), 0.06, "foot"]);
    // On the rigged officer the toe is its own joint; elsewhere estimate it from the ankle.
    const toe = f.ctrl && f.ctrl[i === 0 ? "toeR" : "toeL"];
    if (toe) probes.push([toe, vec(0, 0, 0.05), 0.03, "foot"]);
    else probes.push([l.ankle, vec(0, -0.07, 0.17), 0.04, "foot"]);
  });
  return probes;
}
const diveRoll = { count: -1, hands: null, probes: null };
// Lowest point above the floor. A hand or foot that is held by IK counts less the more
// firmly it is held, so handing contact between limbs and body never jumps.
function lowestClearance(f, held = {}) {
  diveRoll.probes = diveRoll.probes || rollProbes(f);
  let low = Infinity;
  for (const [bone, local, r, tag] of diveRoll.probes) {
    const w = bone.localToWorld(local.clone());
    const c = w.y - r - floorUnder(w.z, r, w.x);
    low = Math.min(low, c + (tag ? (held[tag] || 0) * 4 : 0));
  }
  return low;
}
// Bring each foot from wherever the tuck carried it to its place on the floor. The IK
// always solves to a point that is never below the floor, so feet arrive rather than dip.
function plantFeet(f, weight, crouchForward, anchors) {
  if (weight <= 0) return;
  const orient = f.rig.quaternion;
  f.rig.updateMatrixWorld(true);
  for (const l of f.legs) {
    const carried = l.ankle.getWorldPosition(vec());
    const dest = anchors
      ? anchors[f.legs.indexOf(l)].clone()
      : f.rig.position.clone().add(vec(l.s * 0.155, 0.109, 0.03 + crouchForward).applyQuaternion(orient));
    if (!anchors) dest.y = floorUnder(dest.z + 0.05, 0.12, dest.x) + 0.109;
    const target = carried.lerp(dest, weight);
    target.y = Math.max(target.y, floorUnder(target.z + 0.05, 0.12, target.x) + 0.109);
    limb(l.thigh, l.shin, l.ankle.position, target, vec(l.s * 0.12, 0.04, 1));
    f.rig.updateMatrixWorld(true);
    // Level the sole as it reaches the floor, and at least enough that the toe stays on it.
    const legWorld = l.shin.getWorldQuaternion(new T.Quaternion()).invert();
    const flat = legWorld.multiply(orient.clone()),
      free = l.ankle.quaternion.clone(),
      toe = vec(0, -0.07, 0.17);
    let level = Math.min(1, weight * 1.6);
    const toeAt = (k) => {
      l.ankle.quaternion.slerpQuaternions(free, flat, k);
      l.ankle.updateMatrixWorld(true);
      const w = l.ankle.localToWorld(toe.clone());
      return w.y - floorHeight(w.z, w.x) - 0.04;
    };
    if (toeAt(level) < 0) {
      let lo = level,
        hi = 1;
      for (let k = 0; k < 6; k++) {
        const mid = (lo + hi) / 2;
        if (toeAt(mid) < 0) lo = mid;
        else hi = mid;
      }
      level = hi;
    }
    toeAt(level);
  }
  f.rig.updateMatrixWorld(true);
}
// Keep an IK target within 97% of the arm's length: out of reach, the hand lifts away
// instead of the elbow snapping between solutions.
function withinReach(a, target) {
  const shoulder = a.upper.getWorldPosition(vec()),
    reach = 0.97 * (a.lower.position.length() + a.hand.position.length()),
    d = target.clone().sub(shoulder);
  if (d.length() > reach) target.copy(shoulder).addScaledVector(d.normalize(), reach);
  return target;
}
function poseDiveRoll(f) {
  const n = clamp(1 - roll / ROLL_TIME, 0, 1);
  diveRoll.hands = diveRoll.hands || [vec(), vec()];
  if (diveRoll.count !== rollCount) {
    diveRoll.count = rollCount;
    diveRoll.planted = false;
    diveRoll.gatherFeet = null;
  }
  const [pitch, hipH, hipZ] = rollCurve(n, rollBody);
  // Roll slightly across the sword shoulder rather than straight over the head.
  const across = 0.56 * Math.sin(Math.PI * segment(n, 0.26, 0.74));
  const swordSide = f.arms[1].s; // roll across the sword shoulder, whichever side it is
  const q = new T.Quaternion().setFromEuler(new T.Euler(pitch, swordSide * 0.18 * across, -swordSide * across, "XYZ"));
  const hip = vec(0, 0.87, 0);
  f.body.quaternion.copy(q);
  f.body.position.set(0, hipH, hipZ).sub(hip.applyQuaternion(q));

  const [thigh, shin] = rollCurve(n, rollLegs);
  f.legs.forEach((l, i) => {
    const lead = i === 0 ? 1 : 0.86; // one knee leads so the tuck is not mirrored
    l.thigh.rotation.set(thigh * lead, 0, l.s * 0.06);
    l.shin.rotation.set(shin * (i === 0 ? 1 : 0.94), 0, 0);
    l.ankle.quaternion.identity();
    l.ankle.rotation.x = -0.35 * segment(n, 0.14, 0.24) * (1 - segment(n, 0.3, 0.42));
  });
  const headPitch = rollCurve(n, rollHead)[0];
  f.arms.forEach((a, i) => {
    const lag = i === 0 ? 0.04 : 0; // torch hand trails the sword hand slightly
    const k = rollCurve(clamp(n - lag, 0, 1), rollArms);
    a.upper.rotation.set(k[0], 0, a.s * k[1]);
    a.lower.rotation.set(k[2], 0, 0);
  });
  f.head.rotation.set(headPitch, 0, swordSide * 0.4 * across);
  if (f.spine) {
    // A real skeleton can round its back: curl through the tuck, lean over the feet on the plant.
    const curl = segment(n, 0.3, 0.42) * (1 - segment(n, 0.7, 0.82));
    const lean = segment(n, 0.76, 0.84) * (1 - segment(n, 0.9, 1));
    const reach = segment(n, 0.14, 0.22) * (1 - segment(n, 0.28, 0.34));
    f.spine.spine.rotation.set(0.34 * curl + 0.12 * lean - 0.08 * reach, 0, 0);
    f.spine.chest.rotation.set(0.32 * curl + 0.08 * lean - 0.06 * reach, 0, 0);
    f.spine.upperChest.rotation.set(0.26 * curl, 0, 0);
    // The neck curls with the chin, ahead of the back, and stays curled until the rise.
    const nod = segment(n, 0.05, 0.2) * (1 - segment(n, 0.82, 0.94));
    f.spine.neck.rotation.set(0.22 * nod - 0.1 * lean * (1 - nod), 0, 0);
  }
  f.weapon.rotation.set(-0.87 + (typeof SWORD_GRIP !== "undefined" ? SWORD_GRIP.pitch : 0), 0, 0);

  // Feet carry weight during the gather and from the plant onward.
  // In the gather the feet stay where they stood (fixed in the world, not dragged along with the body),
  // so the body loads over them and pushes off; they then peel off over a longer window instead of
  // snapping into the dive in a few frames.
  const gather = 1 - segment(n, 0.1, 0.3),
    land = segment(n, 0.76, 0.84);
  const crouch = 0.12 * segment(n, 0.76, 0.86) * (1 - segment(n, 0.88, 1));
  if (!diveRoll.gatherFeet) {
    const o = f.rig.quaternion;
    diveRoll.gatherFeet = f.legs.map((l) => {
      const d = f.rig.position.clone().add(vec(l.s * 0.155, 0.109, 0.03).applyQuaternion(o));
      d.y = floorUnder(d.z + 0.05, 0.12, d.x) + 0.109;
      return d;
    });
  }
  const feet = Math.max(gather, land),
    plant = () => (gather >= land ? plantFeet(f, gather, 0, diveRoll.gatherFeet) : plantFeet(f, land, crouch));
  plant();

  // Hands meet the floor ahead of the shoulders and stay there while the body passes over.
  const handW = segment(n, 0.23, 0.29) * (1 - segment(n, 0.52, 0.62));
  if (n >= 0.25 && !diveRoll.planted) {
    diveRoll.planted = true;
    f.rig.updateMatrixWorld(true); // this frame's arms, not last frame's
    const forward = vec(0, 0, 1).applyQuaternion(f.rig.quaternion);
    const right = vec(1, 0, 0).applyQuaternion(f.rig.quaternion);
    f.arms.forEach((a, i) => {
      const s = a.upper.getWorldPosition(vec());
      diveRoll.hands[i]
        .copy(s)
        .addScaledVector(forward, 0.32)
        .addScaledVector(right, a.s * -0.06);
      // The tread under each hand, not the rig's; the torch fist lands a little higher.
      diveRoll.hands[i].y = floorUnder(diveRoll.hands[i].z, 0.1, diveRoll.hands[i].x) + (i === 0 ? 0.13 : 0.14);
    });
  }

  // Fit the body to the floor: never through it, and in contact while it rolls.
  f.rig.updateMatrixWorld(true);
  const fit = segment(n, 0.27, 0.38) * (1 - segment(n, 0.72, 0.8));
  // Outside the contact phases, ride the stair ramp the walk uses instead of each tread.
  f.body.position.y += (stairPitch(f.rig.position.z, f.rig.position.x) - f.rig.position.y) * (1 - fit);
  f.rig.updateMatrixWorld(true);
  const low = lowestClearance(f, { hand: handW, foot: feet });
  f.body.position.y -= low < 0 ? low : low * fit;
  if (feet > 0) plant();
  let carryPos = null; // where the animation carries each hand, read once before any IK
  const holdHands = () => {
    if (handW > 0 && diveRoll.planted) {
      // Hands push off and travel to the tucked carry pose, lifting clear of the floor.
      const lift = segment(n, 0.36, 0.58);
      f.rig.updateMatrixWorld(true);
      f.arms.forEach((a, i) => {
        carryPos = carryPos || [];
        const carry = (carryPos[i] = carryPos[i] || a.hand.getWorldPosition(vec())).clone();
        const target = diveRoll.hands[i].clone().lerp(carry, lift);
        target.y = Math.max(target.y, floorUnder(target.z, 0.1, target.x) + (i === 0 ? 0.13 : 0.14)) + 0.12 * Math.sin(Math.PI * lift);
        const before = [a.upper.quaternion.clone(), a.lower.quaternion.clone()];
        // Elbows bend out and back while pushing, then out and forward once on the back.
        handTo(f, i, withinReach(a, target), vec(a.s * 1.0, -0.25, T.MathUtils.lerp(-0.35, 0.35, lift)));
        a.upper.quaternion.slerpQuaternions(before[0], a.upper.quaternion.clone(), handW);
        a.lower.quaternion.slerpQuaternions(before[1], a.lower.quaternion.clone(), handW);
        f.rig.updateMatrixWorld(true);
      });
    }
  };
  holdHands();
  // The arms can carry an elbow or shoulder under the floor once the hands are placed;
  // lift the body clear and place the hands again.
  for (let pass = 0; pass < 3; pass++) {
    f.rig.updateMatrixWorld(true);
    const after = lowestClearance(f, { hand: handW, foot: feet });
    if (after >= -0.002) break;
    f.body.position.y -= after;
    if (feet > 0) plantFeet(f, feet, crouch);
    holdHands();
  }
  // A hand the animation carries below the tread under it is held on that tread instead.
  f.rig.updateMatrixWorld(true);
  f.arms.forEach((a, i) => {
    const h = a.hand.getWorldPosition(vec()),
      floor = floorUnder(h.z, 0.1, h.x) + (i === 0 ? 0.13 : 0.14);
    if (h.y < floor) {
      h.y = floor;
      handTo(f, i, withinReach(a, h), vec(a.s * 1.0, -0.25, T.MathUtils.lerp(-0.35, 0.35, segment(n, 0.36, 0.58))));
      f.rig.updateMatrixWorld(true);
    }
  });
  // Carry the blade flat along the outside of the body while it is folded over,
  // so it neither stabs the floor nor stands up out of the roll; lower it forward on the rise.
  const stow = segment(n, 0.12, 0.24) * (1 - segment(n, 0.86, 0.98));
  if (stow > 0) {
    f.rig.updateMatrixWorld(true);
    const side = f.arms[1].s;
    const along = vec(side, -0.12, -0.3)
      .lerp(vec(side * 0.55, -0.6, 0.55), segment(n, 0.7, 0.84))
      .normalize();
    const want = f.body
      .getWorldQuaternion(new T.Quaternion())
      .multiply(new T.Quaternion().setFromUnitVectors(vec(0, -1, 0), along));
    const local = f.arms[1].hand
      .getWorldQuaternion(new T.Quaternion())
      .invert()
      .multiply(want);
    f.weapon.quaternion.slerp(local, stow);
  }
  keepSwordOffFloor(f);
}

// Rotate a held item about its grip, as little as possible, so both of its ends stay
// above the tread beneath them. axis: world unit vector from grip toward the far end.
function clearAxis(grip, axis, far, near, margin) {
  // Lowest allowed vertical component so every sampled point along that end clears the
  // tread beneath it (sampling catches stair risers between the grip and the tip).
  const need = (dir, length) => {
    let k = -1;
    for (const t of [0.35, 0.7, 1]) {
      const p = grip.clone().addScaledVector(dir, length * t);
      k = Math.max(k, (floorUnder(p.z, margin, p.x) + margin - grip.y) / (length * t));
    }
    return k;
  };
  const settle = (a) => {
    for (let pass = 0; pass < 2; pass++) {
      const up = need(a, far);
      if (a.y < up) setRise(a, Math.min(1, up));
      const down = -need(a.clone().negate(), near); // the near end points the other way
      if (a.y > down) setRise(a, Math.max(-1, down));
    }
    return need(a, far) <= a.y + 1e-3 && -need(a.clone().negate(), near) >= a.y - 1e-3;
  };
  const a = axis.clone();
  if (settle(a)) return a;
  // Both ends can't clear while it points up or down the stairs: lay it along the step.
  const along = vec(Math.sign(a.x) || 1, a.y, 0);
  setRise(along, a.y);
  settle(along);
  return along;
}
function setRise(a, y) {
  const h = vec(a.x, 0, a.z);
  if (h.lengthSq() < 1e-6) h.set(0, 0, 1);
  h.normalize().multiplyScalar(Math.sqrt(Math.max(0, 1 - y * y)));
  a.set(h.x, y, h.z);
}
const heldItems = { sword: null };
function swordReach(f) {
  if (heldItems.sword) return heldItems.sword;
  // Measure the blade tip and pommel along the weapon's own -Y / +Y once.
  let tip = 0,
    pommel = 0;
  f.weapon.updateMatrixWorld(true);
  const inv = f.weapon.matrixWorld.clone().invert();
  f.weapon.traverseVisible((o) => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position,
      m = inv.clone().multiply(o.matrixWorld);
    for (let i = 0; i < p.count; i++) {
      const y = vec(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(m).y;
      tip = Math.min(tip, y);
      pommel = Math.max(pommel, y);
    }
  });
  return (heldItems.sword = { tip: -tip, pommel });
}
function keepSwordOffFloor(f) {
  const reach = swordReach(f);
  f.rig.updateMatrixWorld(true);
  // The sword's own axis runs through the fist, offset from the weapon origin (SWORD_GRIP x/z).
  const m = f.swordMount ? f.swordMount.position : vec(),
    grip = f.weapon.localToWorld(vec(m.x, 0, m.z)),
    world = f.weapon.getWorldQuaternion(new T.Quaternion()),
    blade = vec(0, -1, 0).applyQuaternion(world);
  const fixed = clearAxis(grip, blade, reach.tip, reach.pommel, 0.06);
  const turn = new T.Quaternion().setFromUnitVectors(blade, fixed);
  let q = turn.multiply(world);
  // Near the floor, lay the cross-guard flat so its ends don't dig in.
  const nearFloor = 1 - clamp((grip.y - floorHeight(grip.z, grip.x) - 0.1) / 0.25, 0, 1);
  if (nearFloor > 0) {
    const guard = vec(1, 0, 0).applyQuaternion(q),
      flat = vec(0, 1, 0).cross(fixed);
    if (flat.lengthSq() > 1e-6) {
      flat.normalize();
      if (flat.dot(guard) < 0) flat.negate();
      const along = guard.clone().addScaledVector(fixed, -guard.dot(fixed)).normalize();
      q = new T.Quaternion().setFromUnitVectors(along, flat).slerp(new T.Quaternion(), 1 - nearFloor).multiply(q);
    }
  }
  const parent = f.weapon.parent.getWorldQuaternion(new T.Quaternion()).invert();
  f.weapon.quaternion.copy(parent.multiply(q));
}

// The carried torch. Upright in the hand normally; during the roll it turns with the fist
// (a grip), and never pokes through the floor. Returns the flame's world position.
const torchGrip = { count: -1, axis: null };
function placeCarriedTorch(hand) {
  const handPos = hand.getWorldPosition(vec());
  let axis = vec(0, 1, 0);
  if (roll > 0) {
    const n = clamp(1 - roll / ROLL_TIME, 0, 1),
      handQ = hand.getWorldQuaternion(new T.Quaternion());
    if (torchGrip.count !== rollCount) {
      torchGrip.count = rollCount;
      torchGrip.axis = vec(0, 1, 0).applyQuaternion(handQ.clone().invert());
    }
    const gripped = torchGrip.axis.clone().applyQuaternion(handQ).normalize();
    const g = segment(n, 0.02, 0.14) * (1 - segment(n, 0.84, 0.98));
    axis.lerp(gripped, g).normalize();
    // Handle runs 0.29 m below the fist; the iron head 0.37 m above it.
    axis = clearAxis(handPos, axis, 0.37, 0.29, 0.09);
  } else if (knockActive()) {
    // Knocked down (knockdown.js): the same grip, held from the blow until he is up.
    const handQ = hand.getWorldQuaternion(new T.Quaternion());
    if (torchGrip.count !== -100 - knockCount) {
      torchGrip.count = -100 - knockCount;
      torchGrip.axis = vec(0, 1, 0).applyQuaternion(handQ.clone().invert());
    }
    axis.lerp(torchGrip.axis.clone().applyQuaternion(handQ).normalize(), knockTorchGrip()).normalize();
    axis = clearAxis(handPos, axis, 0.37, 0.29, 0.09);
  }
  torch.quaternion.setFromUnitVectors(vec(0, 1, 0), axis);
  torch.position.copy(handPos).addScaledVector(axis, 0.19).add(vec(0, 0, 0.015).multiplyScalar(axis.y));
  return torch.position;
}
