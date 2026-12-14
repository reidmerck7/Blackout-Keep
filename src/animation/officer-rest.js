/* The officer at rest and drinking (0.40.0), layered at the end of officerBase like the torch plant.
   Seated at the campfire (0.40.3, Reid: "while resting the officer should be seated on the log and readjust
   himself every now and then"): the transition screen covers getting there (rest.js), so he is simply on the
   log while the rest menu is open. 0.40.4 (Reid: "knees spread wider and feet on the floor, leaning forward on
   his knees. the readjust should just be a small stretch"): knees wide, boots flat on the stone, leaning
   forward with his forearms across his knees and his hands between them, the sword point-down in front of
   him, a carried torch stood against the log at his side, a slow breath. Every 6-10 s a small stretch: he
   sits up, rolls his shoulders back and lifts his head, then settles forward again.
   Joint ranges checked by tools/review/rest_joints.py.
   Drinking: the torch hand lifts the flask to the visor and tips it while the head goes back; a carried torch
   is held out and down, away from his face, for the drink. */
const SIT = {
  hipsUp: 0.09, // hips joint over the log's top (the seat of the armour)
  hipsBack: 0.27, // hips behind the stand spot: over the log's front half
  feet: 0.14, // the boots sit this far forward of the stand spot (m)
  footWide: 0.27, // each boot this far out from his centre line: knees spread
  ankle: 0.1, // ankle joint over the stone with the boot flat
  lean: 0.8, // spine forward: weight on the forearms across his knees (rad)
  chest: 0.2,
  head: -0.22, // the head comes up a little against the lean, eyes on the fire
};
function officerRestPose(f, dt) {
  const v0 = typeof restSitAmount === "function" ? restSitAmount() : 0;
  if (v0 > 0) officerSitLog(f, v0, fidgetUpdate(dt));
  else officerAnim.fidget = officerAnim.restElbow = null;
  if (typeof drinkAct !== "undefined" && drinkAct) officerDrink(f, drinkAct.t);
}
// The only readjustment (Reid): a small stretch, a smooth rise and settle (k: 0 -> 1 -> 0).
const FIDGETS = { stretch: 2.8 };
const FIDGET_WAIT = [6, 10]; // seconds between stretches
function fidgetUpdate(dt) {
  const A = officerAnim;
  let F = A.fidget;
  if (!F) F = A.fidget = { kind: null, t: 0, wait: 3 + Math.random() * 2, last: null, side: 1 };
  if (!F.kind) {
    F.wait -= dt;
    if (F.wait <= 0) {
      F.kind = "stretch";
      F.t = 0;
      F.side = Math.random() < 0.5 ? -1 : 1;
    }
    return null;
  }
  F.t += dt;
  const dur = FIDGETS[F.kind];
  if (F.t >= dur) {
    F.last = F.kind;
    F.kind = null;
    F.wait = FIDGET_WAIT[0] + Math.random() * (FIDGET_WAIT[1] - FIDGET_WAIT[0]);
    return null;
  }
  const u = F.t / dur;
  return { kind: F.kind, side: F.side, k: Math.sin(Math.PI * ease(u)) ** 2 };
}
// The way a limb bends right now, as a pole in its first bone's parent frame: blending from it to the
// sitting pole means the IK takes over without the elbow or knee flipping round.
function livePole(first, second, end) {
  const s = first.getWorldPosition(vec()), m = second.getWorldPosition(vec()), e = end.getWorldPosition(vec()),
    t = m.clone().sub(s).dot(e.clone().sub(s)) / Math.max(1e-6, e.clone().sub(s).lengthSq()),
    off = m.sub(s.lerp(e, t)),
    q = first.parent.getWorldQuaternion(new T.Quaternion()).invert();
  return off.applyQuaternion(q).normalize();
}
const blendPole = (live, want, w) => live.clone().lerp(want.clone().normalize(), w).normalize();
function officerSitLog(f, v0, fid) {
  const v = ease(v0),
    sw = f.arms[1].s,
    up = vec(0, 1, 0),
    yaw = f.rig.rotation.y,
    fwd = vec(Math.sin(yaw), 0, Math.cos(yaw)),
    left = vec(Math.cos(yaw), 0, -Math.sin(yaw)), // +x of the rig
    floorY = floorHeight(f.rig.position.z, f.rig.position.x),
    K = (kind) => (fid && fid.kind === kind ? fid.k : 0),
    side = fid ? fid.side : 1;
  f.rig.updateMatrixWorld(true);
  const feet0 = f.legs.map((l) => l.ankle.getWorldPosition(vec())),
    footQ0 = f.legs.map((l) => l.ankle.getWorldQuaternion(new T.Quaternion()));
  // Hips on the log.
  const hipsW = f.rig.position.clone().addScaledVector(fwd, -SIT.hipsBack * v);
  hipsW.y = floorY + CAMPFIRE.log.top + SIT.hipsUp;
  const seat = f.rig.worldToLocal(hipsW),
    sitAt = seat.sub(f.ctrl.hips.position);
  f.body.position.lerp(sitAt, v);
  // Leaning forward onto his knees; the stretch sits him up, shoulders back, head up.
  const breath = Math.sin(clock * 1.55) * v,
    st = K("stretch");
  f.ctrl.spine.rotateX(SIT.lean * v * (1 - 0.75 * st));
  f.ctrl.chest.rotateX(SIT.chest * v * (1 - st) + 0.012 * breath - 0.08 * st);
  f.ctrl.upperChest && f.ctrl.upperChest.rotateX(-0.05 * st);
  f.ctrl.neck.rotateX(-0.06 * st);
  f.ctrl.head.rotateX(SIT.head * v - 0.12 * st);
  f.rig.updateMatrixWorld(true);
  // Boots flat on the stone, wide apart, a little in front of him: the knees open over them.
  f.legs.forEach((l, i) => {
    const goal = f.rig.position.clone().addScaledVector(fwd, SIT.feet).addScaledVector(left, l.s * SIT.footWide);
    goal.y = floorY + SIT.ankle;
    limb(l.thigh, l.shin, l.ankle.position, feet0[i].clone().lerp(goal, v), blendPole(livePole(l.thigh, l.shin, l.ankle), vec(l.s * 0.55, 0.15, 1), v));
    f.rig.updateMatrixWorld(true);
    const flat = new T.Quaternion().setFromAxisAngle(up, yaw + l.s * 0.3); // toes turned out with the knees
    l.ankle.quaternion.copy(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(footQ0[i].slerp(flat, v)));
    f.rig.updateMatrixWorld(true);
  });
  // Forearms across the knees, hands hanging between them; in the stretch they lift off a little.
  f.rig.updateMatrixWorld(true);
  const hands0 = f.arms.map((a) => a.hand.getWorldPosition(vec())),
    knees = f.legs.map((l) => l.shin.getWorldPosition(vec())),
    mid = knees[0].clone().lerp(knees[1], 0.5),
    swordLeg = f.legs.find((l) => l.s === sw),
    torchLeg = f.legs.find((l) => l.s !== sw),
    // elbow on the knee, the forearm forward and in across it: the hand ahead of the knee, toward the middle
    between = (leg) => leg.shin.getWorldPosition(vec()).lerp(mid, 0.55).addScaledVector(fwd, 0.24).add(vec(0, 0.03 + 0.06 * st, 0)),
    w = segment(v0, 0.45, 1),
    armPole = (i) => blendPole(livePole(f.arms[i].upper, f.arms[i].lower, f.arms[i].hand), vec(f.arms[i].s * 0.6, -1, -0.15), w);
  if (w > 0) handTo(f, 1, hands0[1].clone().lerp(between(swordLeg), w), armPole(1));
  f.rig.updateMatrixWorld(true);
  // The sword stood point-down on the stone in front of him, between his boots.
  if (f.swordMount && w > 0) {
    const blade = vec(0, -1, 0).applyQuaternion(f.swordMount.getWorldQuaternion(new T.Quaternion())).normalize(),
      want = fwd.clone().multiplyScalar(0.22).add(vec(0, -1, 0)).normalize(),
      turnTo = new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(blade, want), w),
      hand = f.arms[1].hand,
      world = hand.getWorldQuaternion(new T.Quaternion()).premultiply(turnTo);
    hand.quaternion.copy(hand.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));
    f.rig.updateMatrixWorld(true);
  }
  if (w > 0) handTo(f, 0, hands0[0].clone().lerp(between(torchLeg), w), armPole(0));
  f.rig.updateMatrixWorld(true);
  // Elbows clear of the body, eased frame to frame.
  const E = (officerAnim.restElbow = officerAnim.restElbow || [{}, {}]);
  clearElbow(f, 0, 0.21, E[0], 1 / 120);
  clearElbow(f, 1, 0.21, E[1], 1 / 120);
}

// ---- drinking ----
const DRINK = { lift: [0.0, 0.42], tip: [0.5, 0.95], lower: [1.0, 1.4], head: 0.32 };
function drinkWeights(t) {
  const lift = segment(t, DRINK.lift[0], DRINK.lift[1]) * (1 - segment(t, DRINK.lower[0], DRINK.lower[1])),
    tip = segment(t, DRINK.tip[0] - 0.1, DRINK.tip[0] + 0.15) * (1 - segment(t, DRINK.tip[1], DRINK.lower[0] + 0.1));
  return { lift, tip };
}
function officerDrink(f, t) {
  const { lift, tip } = drinkWeights(t);
  if (lift < 1e-3) return;
  f.ctrl.neck.rotateX(-0.12 * tip);
  f.ctrl.head.rotateX(-DRINK.head * tip);
  f.ctrl.chest.rotateX(-0.05 * tip);
  f.rig.updateMatrixWorld(true);
  const side = f.arms[0].s,
    head = f.ctrl.head.getWorldPosition(vec()),
    fwd = vec(Math.sin(f.rig.rotation.y), 0, Math.cos(f.rig.rotation.y)),
    out = vec(Math.cos(f.rig.rotation.y), 0, -Math.sin(f.rig.rotation.y)).multiplyScalar(side),
    mouth = head.clone().addScaledVector(fwd, 0.2).addScaledVector(out, 0.04).add(vec(0, 0.02 + 0.05 * tip, 0)),
    hand0 = f.arms[0].hand.getWorldPosition(vec());
  handTo(f, 0, hand0.lerp(mouth, lift), vec(side * 0.9, -0.6, 0.1));
  f.rig.updateMatrixWorld(true);
}

// The flask (campfire.glb node "flask"), in the torch hand while he drinks.
const flaskModel = new T.Group();
flaskModel.visible = false;
scene.add(flaskModel);
heroProp("campfire", flaskModel, 0, 0, 0, 0, "flask");
// Called from pose() after the torch is placed: the flask in the hand, and a carried torch held out of the way.
function officerRestProps() {
  const f = knight,
    d = typeof drinkAct !== "undefined" && drinkAct ? drinkWeights(drinkAct.t) : null,
    w = d ? d.lift : 0;
  flaskModel.visible = w > 0.02;
  const hand = f.arms[0].hand,
    fist = hand.getWorldPosition(vec());
  if (flaskModel.visible) {
    // Upright in the fist, the neck above the thumb; tipped toward the visor for the swallow.
    const fwd = vec(Math.sin(f.rig.rotation.y), 0, Math.cos(f.rig.rotation.y)),
      axis = vec(0, 1, 0).lerp(fwd.clone().negate().add(vec(0, 0.25, 0)), d.tip * 0.8).normalize();
    flaskModel.quaternion.setFromUnitVectors(vec(0, 1, 0), axis);
    flaskModel.position.copy(fist).addScaledVector(fwd, 0.03).addScaledVector(axis, -0.06);
    flaskModel.scale.setScalar(Math.min(1, w * 3));
  }
  // A carried torch: out and down, away from his face, while he drinks; stood on the stone against the log at
  // his side while he sits (held upright on his knee it put the flame in front of his face).
  if (typeof planted === "undefined" || planted || typeof torch === "undefined") return;
  if (typeof restSitAmount === "function" && restSitAmount() > 0) {
    const y = f.rig.rotation.y, side = f.arms[0].s,
      out = vec(Math.cos(y), 0, -Math.sin(y)).multiplyScalar(side),
      fwd = vec(Math.sin(y), 0, Math.cos(y)),
      foot = f.rig.position.clone().addScaledVector(out, 0.55).addScaledVector(fwd, -0.18),
      lean = out.clone().multiplyScalar(0.12).addScaledVector(fwd, -0.22).add(vec(0, 1, 0)).normalize(); // its head back against the log
    foot.y = floorHeight(foot.z, foot.x);
    torch.position.copy(foot.addScaledVector(lean, 0.41));
    torch.quaternion.setFromUnitVectors(vec(0, 1, 0), lean);
  }
  if (w > 1e-3) {
    const side = f.arms[0].s,
      out = vec(Math.cos(f.rig.rotation.y), 0, -Math.sin(f.rig.rotation.y)).multiplyScalar(side),
      fwd = vec(Math.sin(f.rig.rotation.y), 0, Math.cos(f.rig.rotation.y)),
      away = out.multiplyScalar(0.55).addScaledVector(fwd, 0.15).add(vec(0, -1, 0)).normalize(); // flame below and outside the fist
    tiltTorch(fist, vec(0, 1, 0).lerp(away, w).normalize());
  }
}
function tiltTorch(fist, axis) {
  const was = vec(0, 1, 0).applyQuaternion(torch.quaternion),
    along = torch.position.clone().sub(fist).dot(was);
  torch.quaternion.setFromUnitVectors(vec(0, 1, 0), axis);
  torch.position.copy(fist).addScaledVector(axis, along);
}
