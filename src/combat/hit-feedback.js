// Hit feedback (0.19.0), after Dark Souls 3, Sekiro and Elden Ring:
// - hitstop: a short true freeze of both fighters on contact, longer for heavier blows (main.js);
//   the knockout keeps its slow motion (hitSlow).
// - the officer's flinch replaces the old whole-body wobble: an authored reaction away from the
//   blow, sized by the attack like Elden Ring's damage levels (medium: a flinch and a half step back;
//   large: a stagger with a full step), and it cancels the attack he was in.
// - a small camera kick along the blow, only for blows that matter (none on guarded light cuts).
// - sparks where iron meets iron (guarded cuts, blocks).
let hitSlow = false; // true: hitStop runs the game slowly (knockout) instead of freezing it
const HURT = {
  // duration (s), push back (m), torso lean (rad), input locked until hurt falls below `free`
  medium: { time: 0.5, push: 0.28, lean: 0.26, free: 0.16, stop: 0.075, kick: 0.07 },
  large: { time: 0.82, push: 0.62, lean: 0.42, free: 0.24, stop: 0.11, kick: 0.12 },
};
const LARGE_BLOWS = { slam: 1, leap: 1, shoulder: 1, whirl: 1, upswing: 1 };
const hurtState = { size: "medium", from: 0, push: vec() };
function freezeHit(seconds) {
  hitSlow = false;
  hitStop = Math.max(hitStop, seconds);
}
// Called by injure() once the blow lands on the officer.
function officerFlinch(type) {
  const size = LARGE_BLOWS[type] ? "large" : "medium",
    H = HURT[size],
    from = direction(player, keeper);
  hurtState.size = size;
  hurtState.from = from;
  hurt = H.time;
  // Knocked back along the blow (spent over the first part of the flinch, see updateFlinch).
  hurtState.push.set(-Math.sin(from) * H.push, 0, -Math.cos(from) * H.push);
  // Getting hit interrupts an attack (and anything queued behind it).
  if (attack) {
    attack = null;
    queuedAttack = false;
  }
  freezeHit(H.stop);
  cameraKick(from, H.kick);
  sfxHurt(size === "large");
}
// From update(): spend the knockback.
function updateFlinch(dt) {
  if (hurtState.push.lengthSq() < 1e-6) return;
  const k = 1 - Math.exp(-dt * (hurtState.size === "large" ? 9 : 14)),
    d = hurtState.push.clone().multiplyScalar(k);
  blockMove(player, d);
  hurtState.push.sub(d);
}
// While locked by the flinch the officer can't move or act.
const flinchLocked = () => hurt > HURT[hurtState.size].free;
// The pose, layered over whatever officerBase made (rig-pose.js). Modelled on Iven's stagger.
function officerFlinchPose(f) {
  if (hurt <= 0 || mode !== "play") return;
  const H = HURT[hurtState.size],
    u = H.time - hurt,
    large = hurtState.size === "large",
    snap = large ? 0.08 : 0.06,
    env = u < snap ? ease(u / snap) : Math.exp(-(u - snap) * (large ? 3.6 : 6));
  // Where the blow came from in his own frame: +1 from his left, -1 from his right.
  const rel = hurtState.from - f.rig.rotation.y,
    side = Math.sin(rel),
    front = Math.cos(rel);
  const lean = H.lean * env;
  f.body.position.y -= (large ? 0.07 : 0.035) * env;
  // Knocked back from the front (or forward from behind), twisted away from the struck side.
  f.ctrl.spine.rotateX(-lean * 0.55 * front);
  f.ctrl.chest.rotateX(-lean * 0.45 * front);
  f.ctrl.spine.rotateY(-side * lean * 0.7);
  f.ctrl.upperChest.rotateZ(side * lean * 0.45);
  const clav = side > 0 ? f.ctrl.clavicleL : f.ctrl.clavicleR;
  if (clav) clav.rotateZ(side * lean * 0.6);
  // The head whips a little further and later than the chest, then tucks.
  const late = u < snap * 1.6 ? ease(u / (snap * 1.6)) : Math.exp(-(u - snap * 1.6) * (large ? 3.2 : 5.5));
  f.ctrl.head.rotateX(-0.22 * H.lean * late * front + 0.12 * lean);
  f.ctrl.head.rotateY(-side * 0.5 * H.lean * late);
}
// Camera kick: pushed along the blow, settling back over ~150 ms (follow.js adds it to the eye).
const camKick = { t: 1, dir: vec(), amp: 0, applied: vec() };
function cameraKick(from, amp) {
  if (!amp) return;
  camKick.t = 0;
  camKick.amp = amp;
  camKick.dir.set(-Math.sin(from), -0.35, -Math.cos(from)).normalize();
}
function cameraKickOffset(dt) {
  camKick.t += dt;
  const t = camKick.t;
  if (t > 0.3 || mode !== "play") return camKick.applied.set(0, 0, 0);
  const env = t < 0.025 ? t / 0.025 : Math.exp(-(t - 0.025) * 22) * Math.cos((t - 0.025) * 38);
  return camKick.applied.copy(camKick.dir).multiplyScalar(camKick.amp * env);
}
// Sparks: a short burst of hot points flung out from the contact, falling and fading.
const SPARK_COUNT = 28;
const sparkFx = (() => {
  const g = new T.BufferGeometry(),
    pos = new Float32Array(SPARK_COUNT * 3);
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  const m = new T.PointsMaterial({
    color: 0xffc070, size: 0.05, transparent: true, opacity: 0,
    blending: T.AdditiveBlending, depthWrite: false,
  });
  const p = new T.Points(g, m);
  p.frustumCulled = false;
  p.visible = false;
  scene.add(p);
  return { points: p, vel: Array.from({ length: SPARK_COUNT }, () => vec()), t: 1, life: 0.32 };
})();
function sparks(at, toward, strength = 1) {
  const S = sparkFx,
    arr = S.points.geometry.attributes.position.array,
    n = Math.round(SPARK_COUNT * clamp(0.5 + 0.5 * strength, 0.5, 1));
  for (let i = 0; i < SPARK_COUNT; i++) {
    arr[i * 3] = at.x;
    arr[i * 3 + 1] = i < n ? at.y : -100;
    arr[i * 3 + 2] = at.z;
    const v = S.vel[i].set(Math.random() - 0.5, Math.random() * 0.9 - 0.2, Math.random() - 0.5).normalize();
    v.addScaledVector(toward, 0.9).normalize().multiplyScalar((2.2 + Math.random() * 3.2) * (0.7 + 0.3 * strength));
  }
  S.points.geometry.attributes.position.needsUpdate = true;
  S.t = 0;
  S.points.visible = true;
}
// From pose(): advance the sparks (pose dt, so they freeze with the hitstop).
function updateSparks(dt) {
  const S = sparkFx;
  if (!S.points.visible) return;
  S.t += dt;
  if (S.t > S.life) {
    S.points.visible = false;
    return;
  }
  const arr = S.points.geometry.attributes.position.array;
  for (let i = 0; i < SPARK_COUNT; i++) {
    const v = S.vel[i];
    v.y -= 9.8 * dt;
    v.multiplyScalar(Math.exp(-dt * 3));
    arr[i * 3] += v.x * dt;
    arr[i * 3 + 1] += v.y * dt;
    arr[i * 3 + 2] += v.z * dt;
  }
  S.points.geometry.attributes.position.needsUpdate = true;
  const f = S.t / S.life;
  S.points.material.opacity = f < 0.1 ? 1 : 1 - (f - 0.1) / 0.9;
  S.points.material.size = 0.05 * (1 - 0.5 * f);
}
// Where the officer's cut meets Iven: on his near side at about the height of the sword hand.
function cutContact() {
  const toward = vec(player.x - keeper.x, 0, player.z - keeper.z).normalize(),
    hand = knight.arms[1].hand.getWorldPosition(vec()),
    at = keeper.clone().addScaledVector(toward, 0.42 * IVEN_SIZE);
  at.y = clamp(hand.y, 0.9, 1.9);
  return { at, toward };
}
