// The shield layers on the officer (0.14.0). Gameplay state is in shield.js.
// Method (docs/design/animation-method.md): intent layered over the mocap cycle, every part blended by
// its own weight, small corrective rotations, then the limbs re-reached by IK. The brace is built from a
// real person bracing behind a raised shield: a wide staggered stance with the shield-side foot forward,
// knees bent and hips dropped, the pelvis turned so the left shoulder leads into the back of the shield,
// the torso pitched forward into it, the chin tucked with the eyes just over the rim, the sword drawn back
// by the hip with its point forward, ready to answer.
const SHIELD_POSE = {
  drop: 0.09, // hips lower when braced (m)
  hipYaw: -0.3, // pelvis turns so the left shoulder leads
  spineYaw: 0.1, chestYaw: 0.08, headYaw: 0.26, // counter-twist back toward the target, head on it
  spinePitch: 0.17, chestPitch: 0.07, headPitch: -0.2, // into the shield; chin tucked, eyes level
  // Feet (rig frame, m): shield foot forward and out, back foot back, out and turned out.
  front: [0.03, 0.08], back: [-0.03, -0.08], backTurn: -0.75, frontTurn: -0.12,
  // Hand targets in the upper chest's frame (it carries the lean and twist).
  brace: [0.03, 0.1, 0.36], bracePole: [1, -0.8, 0.0],
  // At rest (Reid): down at his left side, the arm hanging with the forearm forward through the straps, the
  // shield upright alongside his hip and thigh with its face out to the side.
  carry: [0.3, -0.19, 0.25], carryPole: [0.2, -1, -0.4],
  sword: [-0.24, -0.36, 0.17], swordPole: [-0.7, -0.5, -0.8], point: [0.12, 0.22, 1],
  reach: [0.13, 0.2, -0.17], reachPole: [1, 0.8, 0.1], // over the left shoulder, to the back
  flung: [0.5, 0.12, 0.05], flungPole: [0.6, -0.8, -0.4], // guard break
};
// The shield: Reid's Rodin model (production/props/officer-shield, 0.62 m round with a boss), origin on
// the back where the forearm lies, +z out of the face, the forearm along x. It loads with the rest of the
// game (the menu waits for it), so it is in place before he first appears; nothing stands in for it.
const shieldModel = new T.Group();
shieldModel.name = "officer-shield";
new GLTFLoader(loadManager).load(
  (window.EMBED || {})["officer-shield.glb"] || window.assetPaths["officer-shield.glb"],
  (gltf) => {
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      const m = o.material;
      m.color.setScalar(1);
      m.metalness = m.roughness = 1;
      m.envMapIntensity = 1.0;
      for (const t of [m.map, m.normalMap, m.metalnessMap]) if (t) t.anisotropy = 8;
      if (typeof glintWear === "function") glintWear(m);
    });
    shieldModel.add(gltf.scene);
    modelReady("shield");
  },
  undefined,
  (e) => console.error("officer-shield.glb failed to load", e),
);
function makeShield() {
  return shieldModel;
}
// Where it sits: strapped on the left forearm (enarmes), or slung on his back.
const SHIELD_MOUNT = {
  arm: { p: [0.029, -0.138, 0.018], q: [0.5351, 0.1957, 0.4063, 0.7144] }, // solved by shield_check.py --solve
  back: { p: [0.02, -0.06, -0.2], r: [0.12, Math.PI, 0.08] },
};
function officerShieldMount(f) {
  if (!f.shield) {
    f.shield = makeShield();
    f.shieldOn = null;
  }
  const on = shieldOut ? "arm" : "back";
  if (f.shieldOn === on) return;
  // Changing hands: glide from the old mount to the new one over SHIELD_GLIDE s (officerShieldGlide).
  f.shieldGlide = f.shieldOn ? { from: f.shieldOn, t: 0 } : null;
  f.shieldOn = on;
  const M = SHIELD_MOUNT[on];
  (on === "arm" ? f.arms[0].lower : f.ctrl.upperChest).add(f.shield);
  f.shield.position.fromArray(M.p);
  if (M.q) f.shield.quaternion.fromArray(M.q);
  else f.shield.rotation.set(...M.r);
}
const SHIELD_GLIDE = 0.16;
function shieldMountWorld(f, on) {
  const M = SHIELD_MOUNT[on],
    bone = on === "arm" ? f.arms[0].lower : f.ctrl.upperChest,
    q = M.q ? new T.Quaternion().fromArray(M.q) : new T.Quaternion().setFromEuler(new T.Euler(...M.r));
  return { p: bone.localToWorld(new T.Vector3().fromArray(M.p)), q: bone.getWorldQuaternion(new T.Quaternion()).multiply(q) };
}
function officerShieldGlide(f, dt) {
  const G = f.shieldGlide;
  if (!G) return;
  const M = SHIELD_MOUNT[f.shieldOn],
    mq = M.q ? new T.Quaternion().fromArray(M.q) : new T.Quaternion().setFromEuler(new T.Euler(...M.r)),
    mp = new T.Vector3().fromArray(M.p);
  // The glide starts from where the old mount held it, expressed in the new parent's frame, and eases
  // to the new mount there: one fixed turn, so it can't flip the way two moving ends can.
  if (!G.q) {
    f.rig.updateMatrixWorld(true);
    const a = shieldMountWorld(f, G.from),
      parent = f.shield.parent;
    G.p = parent.worldToLocal(a.p.clone());
    G.q = parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(a.q);
  }
  G.t += dt;
  const w = ease(Math.min(1, G.t / SHIELD_GLIDE));
  f.shield.position.copy(G.p).lerp(mp, w);
  f.shield.quaternion.copy(G.q).slerp(mq, w);
  if (G.t >= SHIELD_GLIDE) f.shieldGlide = null;
}
// The arm IK turns the forearm by the shortest swing from its rest direction, so when the hand goes over
// the shoulder (forearm pointing up, against the hanging rest) the twist can flip half a turn in a frame
// and the strapped shield with it. While drawing or stowing, the forearm is carried from its last frame
// instead (only swung to the new direction); afterwards that extra twist unwinds to the IK's own over
// ~0.25 s, the nearest whole turn away, so nothing flips.
function shieldForearmTwist(f, dt) {
  const fa = f.arms[0].lower,
    hand = f.arms[0].hand;
  f.rig.updateMatrixWorld(true);
  const dir = hand.getWorldPosition(new T.Vector3()).sub(fa.getWorldPosition(new T.Vector3())).normalize(),
    qIK = fa.getWorldQuaternion(new T.Quaternion()),
    S = (f.faTwist = f.faTwist || { ang: 0 });
  if (shieldAct && S.dir) {
    const qPT = new T.Quaternion().setFromUnitVectors(S.dir, dir).multiply(S.q),
      d = qIK.clone().invert().multiply(qPT), // twist of qPT relative to qIK, about the bone's own axis
      axisLocal = dir.clone().applyQuaternion(qIK.clone().invert()),
      raw = 2 * Math.atan2(new T.Vector3(d.x, d.y, d.z).dot(axisLocal), d.w);
    S.ang = raw + 2 * Math.PI * Math.round((S.ang - raw) / (2 * Math.PI));
  } else {
    const home = 2 * Math.PI * Math.round(S.ang / (2 * Math.PI));
    S.ang = home + (S.ang - home) * Math.exp(-dt * 12);
  }
  if (Math.abs(S.ang) > 1e-4) {
    const handWas = hand.getWorldQuaternion(new T.Quaternion()),
      wq = new T.Quaternion().setFromAxisAngle(dir, S.ang).multiply(qIK);
    fa.quaternion.copy(fa.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(wq));
    f.rig.updateMatrixWorld(true);
    hand.quaternion.copy(wq.clone().invert().multiply(handWas));
    f.rig.updateMatrixWorld(true);
  }
  S.dir = dir;
  S.q = fa.getWorldQuaternion(new T.Quaternion());
}
const _v = (a) => new T.Vector3().fromArray(a);
function blendQ(bone, euler, w) {
  if (Math.abs(w) < 1e-4) return;
  bone.quaternion.premultiply(new T.Quaternion().setFromEuler(new T.Euler(euler[0] * w, euler[1] * w, euler[2] * w)));
}
// Hand to a point in the upper chest's frame, blended from where the hand is now by w; the hand keeps
// its world orientation (the shield's angle comes from the forearm).
function handToward(f, side, local, pole, w) {
  if (w < 1e-3) return;
  f.rig.updateMatrixWorld(true);
  const a = f.arms[side],
    now = a.hand.getWorldPosition(new T.Vector3()),
    want = f.ctrl.upperChest.localToWorld(_v(local)),
    rigQ = f.rig.getWorldQuaternion(new T.Quaternion()),
    parentQ = a.upper.parent.getWorldQuaternion(new T.Quaternion()),
    poleLocal = _v(pole).applyQuaternion(rigQ).applyQuaternion(parentQ.invert());
  const handWas = a.hand.getWorldQuaternion(new T.Quaternion());
  limb(a.upper, a.lower, a.hand.position, now.lerp(want, w), poleLocal);
  f.rig.updateMatrixWorld(true);
  a.hand.quaternion.copy(a.lower.getWorldQuaternion(new T.Quaternion()).invert().multiply(handWas));
}
// Turn the forearm in its straps so the shield's rim top points straight up, by weight `rest`.
function shieldRestTwist(f, rest) {
  shieldAlign(f, new T.Vector3(0, 1, 0), new T.Vector3(0, 1, 0), rest);
}
// Turn the forearm about its own length (the strapped shield with it, the hand kept as it was) so the
// shield's own axis `local` points as near `want` (world) as that turn allows, by weight k.
function shieldAlign(f, local, want, k) {
  if (!(k > 1e-3 && f.shield.parent === f.arms[0].lower)) return;
  f.rig.updateMatrixWorld(true);
  const fa = f.arms[0].lower,
    axis = f.arms[0].hand.getWorldPosition(new T.Vector3()).sub(fa.getWorldPosition(new T.Vector3())).normalize(),
    up = local.clone().applyQuaternion(f.shield.getWorldQuaternion(new T.Quaternion())),
    flat = (v) => v.addScaledVector(axis, -v.dot(axis)).normalize(),
    have = flat(up.clone()),
    to = flat(want.clone()),
    ang = Math.atan2(have.clone().cross(to).dot(axis), have.dot(to)),
    // Fades out toward a half turn, so the shortest turn can't flip sides between frames while the arm
    // sweeps round from the draw.
    w = k * clamp((Math.PI - Math.abs(ang)) / 1.2, 0, 1);
  const twist = new T.Quaternion().setFromAxisAngle(axis, ang * w),
    wq = fa.getWorldQuaternion(new T.Quaternion()).premultiply(twist),
    handWas = f.arms[0].hand.getWorldQuaternion(new T.Quaternion());
  fa.quaternion.copy(fa.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(wq));
  f.rig.updateMatrixWorld(true);
  f.arms[0].hand.quaternion.copy(fa.getWorldQuaternion(new T.Quaternion()).invert().multiply(handWas.premultiply(twist)));
}
function officerShield(f, A, dt) {
  officerShieldMount(f);
  const P = SHIELD_POSE,
    g = ease(guarding),
    // Impact: driven back over the first 15% of the jolt, recovering over the rest.
    jp = shieldJolt > 0 ? 1 - shieldJolt / SHIELD.jolt : 1,
    jolt = shieldJolt > 0 ? shieldJoltSize * (jp < 0.15 ? ease(jp / 0.15) : 1 - ease((jp - 0.15) / 0.85)) : 0,
    bp = guardBroken > 0 ? 1 - guardBroken / SHIELD.breakTime : 1,
    broke = guardBroken > 0 ? (bp < 0.12 ? ease(bp / 0.12) : 1 - ease((bp - 0.12) / 0.88)) : 0;
  let reach = 0;
  if (shieldAct) {
    const n = clamp(shieldAct.t / SHIELD.drawTime, 0, 1), c = SHIELD.swap;
    reach = n < c ? ease(n / c) : 1 - ease((n - c) / (1 - c));
  }
  // How much the arm holds the shield in front: out on the arm, or coming round from the back.
  const carried = shieldOut ? 1 : 0;
  if (!carried && reach < 1e-3 && broke < 1e-3) {
    officerShieldGlide(f, dt);
    return;
  }
  const moving = clamp((A.movingWeight || 0) / 0.6, 0, 1),
    brace = g * (1 - broke);
  // Raising the guard from a stand: let the locked feet go with a small lift so they step out into
  // the stance and lock again there (officerFootLock).
  if (guarding > 0 && !A.wasGuard && A.lock) A.lock.forEach((L) => L && ((L.out = true), (L.step = true)));
  A.wasGuard = guarding > 0.5 ? true : guarding > 0 ? A.wasGuard : false;
  // Feet before the body moves: where the clip (and foot lock) put them.
  f.rig.updateMatrixWorld(true);
  const feet = f.legs.map((l) => l.ankle.getWorldPosition(new T.Vector3()));
  // Lower body: drop, turn the pelvis, then twist back up the spine.
  // Standing, the idle stance (officerIdleStance, 0.13.3) has already sunk, bladed and leaned him part of
  // the way; the brace adds only the rest.
  const idle = (1 - moving) * (typeof IDLE !== "undefined" ? 1 : 0),
    drop = P.drop - (idle ? IDLE.sink * idle : 0),
    hipYaw = P.hipYaw + (idle ? IDLE.blade * idle : 0),
    chestPitch = Math.max(0, P.chestPitch - (idle ? IDLE.lean * idle : 0));
  f.body.position.y -= drop * brace + 0.045 * jolt + 0.06 * broke;
  blendQ(f.ctrl.hips, [0, hipYaw, 0], brace);
  blendQ(f.ctrl.spine, [P.spinePitch * brace - 0.07 * jolt - 0.2 * broke, P.spineYaw * brace, 0], 1);
  blendQ(f.ctrl.chest, [chestPitch, P.chestYaw, 0], brace);
  blendQ(f.ctrl.chest, [0, 0.35, 0], broke + 0.2 * reach);
  blendQ(f.ctrl.head, [P.headPitch, P.headYaw, 0], brace);
  blendQ(f.ctrl.head, [-0.08, 0, 0], jolt);
  // Feet: re-reach the floor, widened and staggered when standing braced (less while stepping, so the
  // cycle keeps its stride); the back foot turns out. Feet never cross: both offsets point outward.
  f.rig.updateMatrixWorld(true);
  const rigQ = f.rig.getWorldQuaternion(new T.Quaternion()),
    stance = brace * (1 - 0.65 * moving);
  f.legs.forEach((l, i) => {
    const off = l.s > 0 ? P.front : P.back,
      target = feet[i].clone().add(new T.Vector3(off[0] * stance, 0, off[1] * stance).applyQuaternion(rigQ));
    if (l.s < 0) target.add(new T.Vector3(0, 0, -0.08 * jolt).applyQuaternion(rigQ));
    const footWas = l.ankle.getWorldQuaternion(new T.Quaternion()),
      turnY = (l.s > 0 ? P.frontTurn : P.backTurn) * stance,
      pole = new T.Vector3(l.s * 0.15, 0.05, 1);
    limb(l.thigh, l.shin, l.ankle.position, target, pole);
    f.rig.updateMatrixWorld(true);
    const want = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), turnY).premultiply(rigQ.clone().invert().multiply(footWas)).premultiply(rigQ);
    l.ankle.quaternion.copy(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(want));
    f.rig.updateMatrixWorld(true);
  });
  // Shield arm: lowered carry, braced, knocked back by a hit, flung wide by a guard break, or reaching
  // over the shoulder to draw or stow.
  const lean = (a, b, t) => a.map((x, k) => x + (b[k] - x) * t);
  let hand = lean(P.carry, P.brace, brace),
    pole = lean(P.carryPole, P.bracePole, brace);
  hand = [hand[0], hand[1] + 0.02 * jolt, hand[2] - 0.08 * jolt];
  hand = lean(hand, P.flung, broke);
  pole = lean(pole, P.flungPole, broke);
  hand = lean(hand, P.reach, reach);
  pole = lean(pole, P.reachPole, reach);
  handToward(f, 0, hand, pole, Math.max(carried, reach));
  shieldForearmTwist(f, dt);
  // At rest the forearm is turned in its straps so the shield hangs upright (its rim's top straight up);
  // fades out as it rises into the brace, the guard break or the draw.
  shieldRestTwist(f, carried * (1 - brace) * (1 - broke) * (1 - reach));
  // Sword arm: drawn back by the hip, point forward, while braced.
  handToward(f, 1, P.sword, P.swordPole, brace * 0.9);
  // ...and the point turned forward and a little up beside the shield (the blade runs down the
  // weapon's -y), by turning the wrist.
  if (brace > 1e-3) {
    f.rig.updateMatrixWorld(true);
    const hand = f.arms[1].hand,
      wq = f.weapon.getWorldQuaternion(new T.Quaternion()),
      blade = new T.Vector3(0, -1, 0).applyQuaternion(wq),
      want = _v(P.point).applyQuaternion(rigQ).normalize(),
      turnQ = new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(blade, want), brace * 0.9),
      hq = hand.getWorldQuaternion(new T.Quaternion()).premultiply(turnQ);
    hand.quaternion.copy(hand.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(hq));
  }
  officerShieldGlide(f, dt);
}
