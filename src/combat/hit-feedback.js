// Hit feedback (0.19.0), after Dark Souls 3, Sekiro and Elden Ring:
// - hitstop: a short true freeze of both fighters on contact, longer for heavier blows (main.js);
//   the knockout keeps its slow motion (hitSlow).
// - the officer's flinch replaces the old whole-body wobble: an authored reaction away from the
//   blow, sized by the attack like Elden Ring's damage levels (medium: a flinch and a half step back;
//   large: a stagger with a full step), and it cancels the attack he was in.
// - a small camera kick along the blow, only for blows that matter (none on guarded light cuts).
// - sparks where iron meets iron (blocks); blood where the blade cuts Iven (0.19.1).
// - 0.19.1 (Reid): no sound when the officer is struck; a brief red tinge on the screen instead.
let hitSlow = false; // true: hitStop runs the game slowly (knockout) instead of freezing it
const HURT = {
  // duration (s), push back (m), torso lean (rad), input locked until hurt falls below `free`
  medium: { time: 0.5, push: 0.28, lean: 0.26, free: 0.16, stop: 0.075, kick: 0.07 },
  large: { time: 0.82, push: 0.62, lean: 0.42, free: 0.24, stop: 0.11, kick: 0.12 },
};
const LARGE_BLOWS = { slam: 1, leap: 1, skyfall: 1, shoulder: 1, whirl: 1, upswing: 1 };
const hurtState = { size: "medium", from: 0, push: vec() };
function freezeHit(seconds) {
  hitSlow = false;
  hitStop = Math.max(hitStop, seconds);
}
// Called by injure() once the blow lands on the officer.
function officerFlinch(type) {
  const size = LARGE_BLOWS[type] ? "large" : "medium",
    H = HURT[size],
    from = direction(player, blowFrom || keeper);
  hurtState.size = size;
  hurtState.from = from;
  hurt = H.time;
  // Knocked back along the blow (spent over the first part of the flinch, see updateFlinch).
  hurtState.push.set(-Math.sin(from) * H.push, 0, -Math.cos(from) * H.push);
  // Getting hit interrupts an attack and drops everything buffered (sword.js clearBuffer).
  clearBuffer();
  attack = null;
  freezeHit(H.stop);
  cameraKick(from, H.kick);
  hurtTint.v = size === "large" ? 1 : 0.75;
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
// Knocked down (knockdown.js) locks him the same way.
const flinchLocked = () => hurt > HURT[hurtState.size].free || knockActive();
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
// The red tinge when struck (#hurtTint, style.css): full at once, gone in about half a second.
const hurtTint = { v: 0, el: null };
function updateHurtTint(dt) {
  if (!hurtTint.el) hurtTint.el = document.getElementById("hurtTint");
  if (!hurtTint.el) return;
  if (mode !== "play" && mode !== "film") hurtTint.v = 0;
  hurtTint.v = Math.max(0, hurtTint.v - dt * 2.1);
  const o = hurtTint.v * hurtTint.v * (3 - 2 * hurtTint.v) * 0.85;
  if (o !== hurtTint.last) hurtTint.el.style.opacity = (hurtTint.last = o).toFixed(3);
}
// Particle bursts flung out from a contact, falling and fading: sparks (blocks) and blood (cuts).
function makeBurst(count, color, size, life, additive) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(new Float32Array(count * 3), 3));
  const m = new T.PointsMaterial({
    color, size, transparent: true, opacity: 0, depthWrite: false,
    blending: additive ? T.AdditiveBlending : T.NormalBlending,
  });
  const p = new T.Points(g, m);
  p.frustumCulled = false;
  p.visible = false;
  scene.add(p);
  return { points: p, vel: Array.from({ length: count }, () => vec()), t: 1, life, size, count };
}
const sparkFx = makeBurst(28, 0xffc070, 0.05, 0.32, true),
  bloodFx = makeBurst(44, 0x5a0505, 0.045, 0.55, false);
function fireBurst(S, at, toward, strength, speed, spread) {
  const arr = S.points.geometry.attributes.position.array,
    n = Math.round(S.count * clamp(0.35 + 0.65 * strength, 0.35, 1));
  for (let i = 0; i < S.count; i++) {
    arr[i * 3] = at.x;
    arr[i * 3 + 1] = i < n ? at.y : -100;
    arr[i * 3 + 2] = at.z;
    const v = S.vel[i].set(Math.random() - 0.5, Math.random() * 0.9 - 0.2, Math.random() - 0.5).normalize();
    v.multiplyScalar(spread).addScaledVector(toward, 0.9).normalize().multiplyScalar((speed[0] + Math.random() * speed[1]) * (0.7 + 0.3 * strength));
  }
  S.points.geometry.attributes.position.needsUpdate = true;
  S.t = 0;
  S.points.visible = true;
}
const sparks = (at, toward, strength = 1) => fireBurst(sparkFx, at, toward, strength, [2.2, 3.2], 1);
const bloodSpray = (at, toward, strength = 1) => fireBurst(bloodFx, at, toward, strength, [1.2, 2.4], 0.8);
function stepBurst(S, dt) {
  if (!S.points.visible) return;
  S.t += dt;
  if (S.t > S.life) {
    S.points.visible = false;
    return;
  }
  const arr = S.points.geometry.attributes.position.array;
  for (let i = 0; i < S.count; i++) {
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
  S.points.material.size = S.size * (1 - 0.4 * f);
}
// From pose(): advance the bursts (pose dt, so they freeze with the hitstop).
function updateSparks(dt) {
  stepBurst(sparkFx, dt);
  stepBurst(bloodFx, dt);
  if (typeof SPIN_SPARKS !== "undefined") for (const S of SPIN_SPARKS) stepBurst(S, dt); // the chain spin's grind (0.44.3)
}
// Where the officer's cut meets Iven: on his near side at about the height of the sword hand.
function cutContact() {
  const toward = vec(player.x - keeper.x, 0, player.z - keeper.z).normalize(),
    hand = knight.arms[1].hand.getWorldPosition(vec()),
    at = keeper.clone().addScaledVector(toward, 0.42 * IVEN_SIZE);
  at.y = clamp(hand.y, 0.9, 1.9);
  return { at, toward };
}
