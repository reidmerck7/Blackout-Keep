// Clip channels: pelvis rise/sway, then fore-aft ankle travel, lift, toe angle, arm swing for each side.
const officerGait = {
  phase: 0,
  blend: 0,
  last: new T.Vector3(),
  active: false,
  direction: new T.Vector3(0, 0, 1),
};
function sampleStride(p) {
  const rows = walkClip.samples,
    n = rows.length,
    x = (((p % 1) + 1) % 1) * n,
    i = Math.floor(x),
    f = x - i;
  return rows[i].map((v, k) => T.MathUtils.lerp(v, rows[(i + 1) % n][k], f));
}
function poseOfficerFeet(dt, enabled) {
  const s = officerGait,
    rig = knight.rig,
    p = rig.position,
    delta = p.clone().sub(s.last);
  s.last.copy(p);
  if (!enabled) {
    s.active = false;
    s.blend = 0;
    return;
  }
  delta.y = 0;
  if (!s.active || delta.length() > 1) delta.set(0, 0, 0);
  s.active = true;
  const travel = delta.length();
  if (travel > 0.001) s.direction.copy(delta).normalize();
  const want = clamp(walkSpeed / 1.42, 0, 1);
  s.blend = T.MathUtils.lerp(
    s.blend,
    want,
    1 - Math.exp(-dt * (want > s.blend ? 14 : 9)),
  );
  s.phase = (s.phase + travel / walkClip.stride) % 1;
  const channels = sampleStride(s.phase),
    w = s.blend,
    b = knight.body,
    idle = 1 - w;
  const air = Math.sin(clock * 1.54),
    shift = Math.sin(clock * 0.71 + 0.2);
  b.position.y =
    stairPitch(p.z, p.x) - p.y - 0.061 - 0.035 * w + w * channels[0] * 0.76 + idle * air * 0.008;
  b.position.x = channels[1] * w * 0.65 + 0.014 * shift * idle;
  b.rotation.z += 0.019 * shift * idle + 0.028 * Math.cos(s.phase * TAU) * w;
  b.rotation.x += 0.016 * air * idle;
  b.rotation.y += 0.034 * Math.sin(s.phase * TAU) * w;
  knight.head.rotation.y += 0.055 * Math.sin(clock * 0.52) * idle;
  knight.head.rotation.x += 0.018 * Math.sin(clock * 0.87 + 0.3) * idle;
  const check =
    phase === "walk" && !planted
      ? segment(clock % 9, 2.2, 3.1) *
        (1 - segment(clock % 9, 4.0, 5.15)) *
        idle
      : 0;
  knight.head.rotation.y -= 0.23 * check;
  knight.head.rotation.x += 0.12 * check;
  knight.arms[0].lower.rotation.x -= 0.18 * check;
  if (!attack) {
    knight.arms[1].upper.rotation.x =
      -0.19 + 0.68 * channels[9] * w + 0.032 * air * idle;
    knight.arms[1].upper.rotation.z += 0.09 * Math.sin(s.phase * TAU) * w;
    knight.arms[1].lower.rotation.x =
      -0.22 + 0.025 * Math.sin(clock * 1.5 - 0.4);
    knight.arms[0].upper.rotation.x += 0.22 * channels[5] * w + 0.018 * air;
    knight.arms[0].upper.rotation.z -= 0.045 * Math.sin(s.phase * TAU) * w;
  }
  const orient = rig.quaternion.clone(),
    forward = vec(0, 0, 1).applyQuaternion(orient);
  // Preserve the leading foot as the player strafes or walks backwards while focused.
  const backwards = s.direction.dot(forward) < 0;
  for (let i = 0; i < 2; i++) {
    const l = knight.legs[i],
      j = i === 0 ? 2 : 6,
      z = channels[j] * 0.86,
      lift = channels[j + 1] * w * 1.35;
    const offset = vec(
      l.s * 0.159,
      0,
      0.015 + l.s * 0.033 * idle,
    ).applyQuaternion(orient);
    const dest = p
      .clone()
      .add(offset)
      .addScaledVector(s.direction, z * w);
    const solePitch =
      clamp(-channels[j + 2], -0.48, 0.91) * w * (backwards ? -1 : 1);
    dest.y = floorHeight(dest.z, dest.x) + 0.109 + lift;
    rig.updateMatrixWorld(true);
    limb(l.thigh, l.shin, l.ankle.position, dest, vec(l.s * 0.12, 0.04, 1));
    rig.updateMatrixWorld(true);
    const legWorld = l.shin.getWorldQuaternion(new T.Quaternion());
    const bootWorld = orient
      .clone()
      .multiply(new T.Quaternion().setFromAxisAngle(vec(1, 0, 0), solePitch));
    l.ankle.quaternion.copy(legWorld.invert().multiply(bootWorld));
  }
}
