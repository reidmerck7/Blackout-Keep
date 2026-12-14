/* Stage actions from a silhouette, add contacts, then let weight and props settle. */
const TAU = Math.PI * 2;
const ease = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const segment = (t, a, b) => ease((t - a) / (b - a));
function keysAt(f, frames) {
  let k = 1;
  while (k < frames.length - 1 && frames[k][0] < f) k++;
  const a = frames[k - 1],
    b = frames[k],
    u = segment(f, a[0], b[0]);
  return a.slice(1).map((v, i) => T.MathUtils.lerp(v, b[i + 1], u));
}
// Consecutive strokes share their ending and starting poses for a continuous combo.
const quickCuts = [
  [[0, 0.05, -0.19, 0.12, -0.22], [0.25, -0.38, -2.05, 0.72, -1.0], [0.48, 0.36, -0.8, -0.48, -0.35], [1, 0.42, -0.45, -0.56, -0.32]],
  [[0, 0.42, -0.45, -0.56, -0.32], [0.24, 0.48, -0.38, -0.64, -0.45], [0.5, -0.36, -1.62, 0.4, -0.6], [1, -0.42, -1.85, 0.5, -0.55]],
  [[0, -0.42, -1.85, 0.5, -0.55], [0.24, -0.48, -1.1, 0.85, -0.75], [0.5, 0.43, -0.9, -0.65, -0.35], [1, 0.05, -0.19, 0.12, -0.22]],
];
const heavyCut = [
  [0, 0.02, -0.56, 0.22, -0.62],
  [0.25, -0.42, -2.65, 0.23, -0.83],
  [0.36, -0.51, -2.83, 0.24, -0.65],
  [0.49, 0.27, -0.94, -0.16, -0.3],
  [0.65, 0.52, -0.45, -0.2, -0.15],
  [1, 0.02, -0.43, 0.21, -0.56],
];
// Two-bone IK in the parent's frame. The pole specifies which way the joint bends.
function limb(first, second, endOffset, target, pole) {
  const parent = first.parent,
    goal = parent.worldToLocal(target.clone()).sub(first.position);
  const l1 = second.position.length(),
    l2 = endOffset.length(),
    distance = clamp(goal.length(), Math.abs(l1 - l2) + 0.004, l1 + l2 - 0.001);
  const axis = goal.normalize(),
    forward = pole.clone().addScaledVector(axis, -pole.dot(axis)).normalize();
  const along = (l1 * l1 + distance * distance - l2 * l2) / (2 * distance),
    joint = axis
      .clone()
      .multiplyScalar(along)
      .addScaledVector(
        forward,
        Math.sqrt(Math.max(0, l1 * l1 - along * along)),
      );
  first.quaternion.setFromUnitVectors(
    second.position.clone().normalize(),
    joint.clone().normalize(),
  );
  const lower = axis
    .multiplyScalar(distance)
    .sub(joint)
    .normalize()
    .applyQuaternion(first.quaternion.clone().invert());
  second.quaternion.setFromUnitVectors(endOffset.clone().normalize(), lower);
}
const track = new WeakMap();
function walkCycle(f, dt, allow) {
  let s = track.get(f);
  if (!s) {
    s = {
      last: f.rig.position.clone(),
      feet: [null, null],
      swing: -1,
      progress: 0,
    };
    track.set(f, s);
  }
  const p = f.rig.position,
    delta = p.clone().sub(s.last);
  s.last.copy(p);
  if (!allow || delta.length() > 1) {
    s.feet = [null, null];
    s.swing = -1;
    return;
  }
  const speed = Math.min(3.8, delta.length() / Math.max(dt, 0.007)),
    unit = delta.clone().normalize(),
    scale = f.rig.scale.x,
    homes = [];
  for (let i = 0; i < 2; i++) {
    const l = f.legs[i],
      home = vec(l.s * 0.159 * scale, 0, 0.035)
        .applyAxisAngle(vec(0, 1, 0), f.rig.rotation.y)
        .add(p);
    home.y = floorHeight(home.z, home.x) + 0.095 * scale;
    homes.push(home);
    if (!s.feet[i]) s.feet[i] = home.clone();
  }
  if (s.swing < 0) {
    const d = homes.map((v, i) => flatDist(v, s.feet[i]));
    const i = d[0] > d[1] ? 0 : 1;
    if (d[i] > (speed > 0.1 ? 0.23 : 0.32) * scale) {
      s.swing = i;
      s.from = s.feet[i].clone();
      s.to = homes[i]
        .clone()
        .addScaledVector(unit, Math.min(0.31, speed * 0.11));
      s.to.y = floorHeight(s.to.z, s.to.x) + 0.095 * scale;
      s.progress = 0;
    }
  }
  if (s.swing >= 0) {
    s.progress = Math.min(1, s.progress + dt * (speed > 2 ? 6.6 : 4.7));
    let n = s.progress;
    const foot = s.feet[s.swing];
    foot.lerpVectors(s.from, s.to, ease(n));
    foot.y += Math.sin(Math.PI * n) * (0.105 + Math.min(0.085, speed * 0.025));
    if (n >= 1) s.swing = -1;
  }
  f.body.position.y -= 0.072;
  f.body.position.x +=
    s.swing >= 0
      ? -f.legs[s.swing].s * 0.022 * Math.sin(Math.PI * s.progress)
      : 0;
  for (let i = 0; i < 2; i++) {
    let l = f.legs[i];
    limb(l.thigh, l.shin, vec(0, -0.35, 0.04), s.feet[i], vec(0, 0.08, 1));
  }
}
function handTo(f, side, target, pole) {
  let a = f.arms[side];
  limb(
    a.upper,
    a.lower,
    a.hand.position,
    target,
    pole || vec(a.s * 0.8, -0.4, -0.6),
  );
}
// Keep an arm out of the torso: swing the elbow around the shoulder-to-hand line (the hand stays put,
// and keeps its world orientation) to the nearest angle where the arm clears the body by `clear`.
// The torso is a capsule from the hips to the neck. Officer only (needs f.ctrl).
// With a state object the turn is eased from frame to frame (the search steps 15 degrees, so on its own it
// could toggle a whole step between frames: the 13-degree elbow jumps in the heavy's recovery).
function clearElbow(f, side, clear = 0.21, state = null, dt = 1 / 60) {
  const a = f.arms[side];
  if (!f.ctrl || !f.ctrl.hips) return;
  f.rig.updateMatrixWorld(true);
  const w = (o) => o.getWorldPosition(new T.Vector3()),
    A = w(f.ctrl.hips),
    B = w(f.ctrl.neck || f.ctrl.upperChest),
    AB = B.clone().sub(A),
    gap = (p) => {
      const t = clamp(p.clone().sub(A).dot(AB) / AB.lengthSq(), 0, 1);
      return p.distanceTo(A.clone().addScaledVector(AB, t));
    };
  const s = w(a.upper),
    e = w(a.lower),
    h = w(a.hand),
    axis = h.clone().sub(s);
  if (axis.lengthSq() < 1e-6) return;
  axis.normalize();
  // The helmet: a ball over the head joint, a little smaller than the chest.
  const head = f.ctrl.head ? w(f.ctrl.head).add(new T.Vector3(0, 0.1, 0)) : null,
    room = (p) => Math.min(gap(p), head ? p.distanceTo(head) + clear - 0.17 : 9);
  const worst = (el) => {
    let m = 9;
    for (let k = 1; k <= 4; k++) m = Math.min(m, room(s.clone().lerp(el, k / 4)), room(el.clone().lerp(h, k / 4)));
    return m;
  };
  if (worst(e) >= clear && !(state && Math.abs(state.ang || 0) > 1e-3)) {
    if (state) state.ang = 0;
    return;
  }
  let best = 0,
    bestScore = -Infinity;
  for (let i = -12; i <= 12; i++) {
    const ang = (i / 12) * Math.PI,
      el = e.clone().sub(s).applyAxisAngle(axis, ang).add(s),
      score = Math.min(worst(el), clear) * 10 - Math.abs(ang) * 0.05;
    if (score > bestScore) {
      bestScore = score;
      best = ang;
    }
  }
  if (worst(e) >= clear) best = 0;
  if (state) best = state.ang = T.MathUtils.lerp(state.ang || 0, best, 1 - Math.exp(-dt * 14));
  if (!best) return;
  const handQ = a.hand.getWorldQuaternion(new T.Quaternion()),
    upperQ = a.upper.getWorldQuaternion(new T.Quaternion()),
    parentQ = a.upper.parent.getWorldQuaternion(new T.Quaternion());
  a.upper.quaternion.copy(parentQ.invert().multiply(new T.Quaternion().setFromAxisAngle(axis, best).multiply(upperQ)));
  f.rig.updateMatrixWorld(true);
  a.hand.quaternion.copy(a.lower.getWorldQuaternion(new T.Quaternion()).invert().multiply(handQ));
  f.rig.updateMatrixWorld(true);
}
function performancePose(dt) {
  const acting = mode === "film",
    f = knight;
  knight.head.rotation.y = 0;
  const officer = !!f.officerModel;
  const side = f.arms[1].s;
  if (!roll && !acting) {
    if (!officer) {
      f.body.rotation.x = 0.055 + Math.min(1, walkSpeed / 3) * 0.065;
      const breath = 0.012 * Math.sin(clock * 2.4);
      f.arms[1].lower.rotation.x = -0.22 - breath;
      f.head.rotation.x -= 0.05;
    }
    if (attack && !officer) {
      let n = attack.time / attack.duration,
        pose = keysAt(n, attack.heavy ? heavyCut : quickCuts[attack.combo - 1]);
      if (!attack.heavy && !queuedAttack) {
        const rest = [0.05, -0.19, 0.12, -0.22];
        const settle = segment(n, 0.7, 1);
        pose = pose.map((value, i) => T.MathUtils.lerp(value, rest[i], settle));
      }
      const [twist0, raise, out0, elbow] = pose;
      const twist = side * twist0,
        out = side * out0;
      const arm = f.arms[1];
      f.body.rotation.y = twist;
      arm.upper.rotation.set(raise, 0.18 * twist, out);
      arm.lower.rotation.x = elbow;
      f.weapon.rotation.set(-0.87 + SWORD_GRIP.pitch + 0.22 * Math.sin(n * Math.PI), 0, 0.16 * twist);
      f.body.rotation.x +=
        0.18 * segment(n, 0.3, 0.48) * (1 - segment(n, 0.63, 1));
      f.body.position.x += side * 0.035 * Math.sin(Math.PI * n);
      f.head.rotation.y = -0.18 * twist;
      f.legs[0].thigh.rotation.x -= 0.16 * Math.sin(Math.PI * n);
      f.legs[1].thigh.rotation.x += 0.10 * Math.sin(Math.PI * n);
      if (attack.heavy)
        handTo(
          f,
          0,
          arm.hand.localToWorld(vec(0, -0.015, 0.025)),
          vec(-1, -0.3, -0.3),
        );
    }
  }
  if (roll && !acting) poseDiveRoll(f);
  else if (knockActive() && !acting && officer) poseKnockdown(f);
  const breath = 0.023 * Math.sin(clock * 1.35);
  if (!acting && !move) {
    const listen = segment(Math.sin(clock * 0.57), 0.3, 0.89);
    iven.body.position.y += 0.009 * Math.sin(clock * 1.22);
    iven.body.rotation.z += 0.035 * listen;
    iven.arms[1].lower.rotation.x -= 0.1 + 0.055 * Math.sin(clock * 1.22 - 0.4);
    iven.head.rotation.x += 0.055 * listen;
  }
  iven.body.rotation.x += 0.12 + breath;
  iven.head.rotation.x += 0.1 - breath;
  if (!acting && (phase === "walk" || phase === "after")) {
    iven.head.rotation.y = -0.29 + 0.025 * Math.sin(clock * 0.8);
    iven.head.rotation.z = -0.15;
    handTo(iven, 0, pipeMouth.clone().add(vec(0.04, 0.105, 0.018)));
  } else iven.head.rotation.y = 0;
  if (move) {
    const n = move.t / move.wind,
      p = clamp((move.t - move.wind) / move.active, 0, 1),
      release =
        1 -
        segment(
          move.t,
          move.wind + move.active,
          move.wind + move.active + move.recover,
        );
    const wind = ease(n);
    const action = segment(move.t, move.wind, move.wind + move.active * 0.35);
    const follow = segment(move.t, move.wind + move.active * 0.35, move.wind + move.active + move.recover);
    iven.body.position.y -= 0.11 * wind * release;
    iven.head.rotation.x += 0.13 * wind * release;
    if (move.type === "sweep" || move.type === "hook") {
      const arc = (0.62 * wind - 1.25 * action) * (1 - follow);
      iven.body.rotation.y = arc;
      iven.body.rotation.z = -0.08 * wind + 0.12 * action * (1 - follow);
      iven.head.rotation.y = -0.28 * arc;
      iven.arms[1].upper.rotation.y = 0.8 * arc;
      iven.arms[1].upper.rotation.x = -0.4 - 0.35 * wind + 0.22 * action;
      iven.arms[1].upper.rotation.z = 0.2 + 0.65 * wind * release;
      iven.arms[1].lower.rotation.x = -0.5 - 0.5 * wind + 0.42 * action;
      iven.arms[0].upper.rotation.z -= 0.45 * wind * release;
      iven.legs[0].thigh.rotation.x = -0.12 * wind + 0.2 * action * (1 - follow);
      iven.legs[1].thigh.rotation.x = 0.1 * wind - 0.12 * action * (1 - follow);
    }
    if (move.type === "cast") {
      iven.body.rotation.x += 0.32 * Math.sin(Math.PI * p);
      iven.arms[1].lower.rotation.x = -1.38 + 1.22 * Math.sin(Math.PI * p);
    }
    if (move.type === "slam") {
      iven.body.rotation.x += 0.27 * segment(p, 0, 0.37) * release;
      iven.arms[1].lower.rotation.x = -0.82 + 0.65 * segment(p, 0, 0.39);
    }
  }
  if (acting) filmPose(dt);
  const seated = phase === "walk" || phase === "after" || phase === "ending";
  if (!officer)
    poseOfficerFeet(dt, (!acting && !roll && mode === "play") || (acting && film.kind === "review"));
  if (officer) officerSettle(dt);
  else easeActionChange(
    knight,
    acting
      ? "film"
      : roll
        ? "roll"
        : attack
          ? (attack.heavy ? "heavy" : "cut") + combo
          : "rest",
    dt,
    acting,
  );
  easeActionChange(
    iven,
    acting ? "film" : move ? move.type : "rest",
    dt,
    acting,
  );
  walkCycle(iven, dt, !acting && !seated && phase === "duel");
}
