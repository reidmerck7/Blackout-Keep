// Iven's knockout (0.28.0), the officer's death fall (0.18.0) at Iven's size (Reid, Dec 8: "basically the
// same as the officer's death animation"). The same every time, whatever the blow: the last cut rocks him
// back in slow motion, he staggers back two heavy steps, looks down at himself with his free hand on his
// stomach and the clapper arm hanging heavy (its head comes to rest on the stone), his knees soften, and he
// goes over backward from the heels like a felled tree. As his back meets the stone collapse.js "deathBack"
// takes over: he goes slack, the clapper slips from his hand, and he lies still on his back.
// He is knocked out, not killed: the ending's wake-up rolls him onto his front first (chapel-scenes.js,
// collapseRelease's roll), then gets him up as before (film-walk.js ivenGetUp).
// Times in seconds of game time from the blow; the first moments run slowly with the hitstop.
const IVEN_KO = { back: 0.75, fallAt: 2.4, fall: 1.6, lean: 1.42, gait: { cruise: 0.75, ramp: 0.5, stride: 0.7, turnRate: 1.1 } };
let ivenKO = null; // { t, yaw, W } while he staggers and tips over; null once the ragdoll has him

function ivenKnockoutStart() {
  const yaw = iven.rig.rotation.y,
    to = keeper.clone();
  // Two steps straight back, stopped short by a wall or a pillar.
  blockMove(to, vec(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(IVEN_KO.back), false);
  const W = filmPath([keeper.clone(), to], 0.08, IVEN_KO.gait);
  W.hold = true;
  ivenKO = { t: 0, yaw, W };
  ivenAnim.react = null;
  ivenAnim.last = null;
}
function ivenKnockoutPending() {
  return !!ivenKO;
}
function ivenKnockoutStop() {
  ivenKO = null;
}
// In ivenPose, in place of his combat pose. Returns false once the ragdoll has him.
function ivenKnockoutPose(f, dt) {
  const K = ivenKO;
  if (!K) return false;
  if (mode === "play" && hitStop > 0) dt *= 0.15; // the blow lands in slow motion (as collapse.js does)
  K.t += dt;
  const t = K.t,
    fallAt = IVEN_KO.fallAt;
  if (t >= fallAt + IVEN_KO.fall) {
    // His back meets the stone: the ragdoll takes him from the last frame's pose and speed.
    ivenKO = null;
    const front = keeper.clone().add(vec(Math.sin(K.yaw), 0, Math.cos(K.yaw)));
    collapseStart(f, "deathBack", { from: front, side: 1 });
    return false;
  }
  if (t < fallAt) filmMove(f.rig, keeper, K.W, t);
  f.rig.rotation.y = K.yaw;
  f.rig.updateMatrixWorld(true);
  ivenLoco(f, dt, IVEN_KO.gait);
  f.rig.updateMatrixWorld(true);
  ivenStruckPose(f, Math.min(t, fallAt), fallAt);
  if (t >= fallAt) {
    if (!K.head) {
      // The clapper's head stays on the stone; the haft follows his hand as he goes over.
      const aim = vec(0, -1, 0).applyQuaternion(clapper.quaternion);
      K.head = clapperState.grip.clone().addScaledVector(aim, -CLAPPER.tip * CLAPPER.k);
      K.gripOff = clapperState.grip.clone().sub(f.arms[1].hand.getWorldPosition(vec()));
    }
    ivenFallBack(f, t - fallAt, K);
  }
  return true;
}

// Before he goes over: officerStruck's beats, holding the clapper.
function ivenStruckPose(f, t, fallAt) {
  const recoil = t < 0.12 ? ease(t / 0.12) : Math.exp(-(t - 0.12) * 3.2),
    look = segment(t, 0.75, 1.55),
    weak = segment(t, 1.3, fallAt),
    tip = segment(t, fallAt - 0.45, fallAt),
    sag = segment(t, 0.35, 1.6);
  // Knocked back at the chest, head snapped back, then curling over the wound to look at it.
  f.ctrl.spine.rotateX(-0.22 * recoil + 0.1 * look - 0.12 * tip);
  f.ctrl.chest.rotateX(-0.16 * recoil + 0.14 * look - 0.06 * tip);
  f.ctrl.neck.rotateX(-0.18 * recoil + 0.28 * look);
  f.ctrl.head.rotateX(-0.2 * recoil + 0.42 * look - 0.1 * tip);
  f.ctrl.head.rotateY(-0.08 * look);
  f.body.position.y -= 0.06 * weak; // the knees soften
  f.rig.updateMatrixWorld(true);
  // The clapper: from his guard, it sinks to hang from his left hand at his side, its head on the stone.
  const yaw = f.rig.rotation.y,
    fwd = vec(Math.sin(yaw), 0, Math.cos(yaw)),
    up = vec(0, 1, 0);
  const readyGrip = ivenChestToWorld(f, IVEN_READY.grip, 0, 0),
    readyAim = ivenChestToWorld(f, IVEN_READY.aim, 0, 0, true);
  const shoulder = f.arms[1].upper.getWorldPosition(vec()),
    hangGrip = shoulder.clone().add(vec(0, -0.66 * IVEN_SIZE, 0)).addScaledVector(fwd, 0.1),
    grip = readyGrip.lerp(hangGrip, ease(sag)),
    L = -CLAPPER.tip * CLAPPER.k,
    drop = clamp((grip.y - floorHeight(grip.z, grip.x) - 0.08) / L, 0, 0.98),
    out = vec(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(0.25), // a little out to his left
    rest = fwd.clone().add(out).normalize().multiplyScalar(Math.sqrt(1 - drop * drop)).addScaledVector(up, -drop),
    aim = readyAim.lerp(rest, ease(sag)).normalize();
  placeClapper(grip, aim, up.clone().cross(aim).normalize());
  f.rig.updateMatrixWorld(true);
  handTo(f, 1, clapperState.grip.clone(), vec(0.8, -0.4, -0.5));
  // The right hand leaves the haft for his stomach.
  const onHaft = clapperState.grip.clone().addScaledVector(aim, 0.3 * IVEN_SIZE),
    belly = f.ctrl.spine.localToWorld(vec(-0.02, 0.08, 0.16)),
    press = segment(t, 0.45, 1.25) * (1 - 0.3 * tip);
  handTo(f, 0, onHaft.lerp(belly, press), vec(-0.8, -0.4, -0.5));
  f.rig.updateMatrixWorld(true);
}

// He goes over backward: officerFallBack's tip about the heels, a little longer for his height.
function ivenFallBack(f, u, K) {
  const k = clamp(u / IVEN_KO.fall, 0, 1),
    th = IVEN_KO.lean * Math.pow(k, 2.3); // slow start, accelerating
  const pivotZ = -0.08;
  f.body.rotation.x -= th;
  f.body.position.z += pivotZ - pivotZ * Math.cos(th);
  f.body.position.y += 0.14 * Math.sin(th) + 0.02 * k;
  f.legs.forEach((l) => {
    l.thigh.rotateX(-0.35 * Math.sin(Math.PI * k));
    l.shin.rotateX(0.55 * Math.sin(Math.PI * k));
  });
  f.ctrl.spine.rotateX(0.18 * k);
  f.ctrl.head.rotateX(0.35 * k);
  f.rig.updateMatrixWorld(true);
  // The free arm lifts off his stomach as he goes; the clapper hand keeps its grip, the haft trailing.
  const hand = f.arms[0].hand.getWorldPosition(vec()),
    lift = f.arms[0].upper.getWorldPosition(vec()).add(vec(0, -0.35, 0)).addScaledVector(vec(Math.sin(f.rig.rotation.y), 0, Math.cos(f.rig.rotation.y)), 0.35);
  handTo(f, 0, hand.lerp(lift, 0.6 * k));
  const grip = f.arms[1].hand.getWorldPosition(vec()).add(K.gripOff),
    aim = K.head.clone().sub(grip).normalize();
  placeClapper(grip, aim, vec(0, 1, 0).cross(aim).normalize());
  f.rig.updateMatrixWorld(true);
}
