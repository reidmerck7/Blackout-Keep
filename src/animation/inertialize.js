/* Inertialization: the transition method many action games now use instead of crossfading.
   When a character switches what it is doing, the new pose takes over at once, and the difference
   between where each joint WAS heading and the new pose is kept as an offset that dies away like a
   critically damped spring, starting with the joint's own speed. A swinging arm finishes its swing
   into the new move instead of slowing to a stop halfway (which is what a crossfade does).
   Usage, per figure, each frame after the new pose is set:
     inert.apply(dt)     adds the decaying offsets on top of the pose
     inert.record(dt)    remembers the final pose and its velocity for the next switch
   and inert.begin(halflife) at the moment of a switch. */
class Inertializer {
  constructor(joints, body) {
    this.joints = joints;
    this.body = body;
    this.prev = null; // last final pose
    this.vel = null; // per-joint angular velocity (scaled axis, rad/s) of the final pose
    this.bodyVel = new T.Vector3();
    this.off = null; // active offsets: [{x: Vector3 (scaled axis), v: Vector3}]
    this.bodyOff = null;
    this.halflife = 0.12;
    this.t = 0;
    this.pending = false;
  }
  // Mark a switch; the offsets are measured against the first frame of the new pose in apply().
  begin(halflife = 0.12) {
    if (!this.prev) return;
    this.pending = true;
    this.halflife = halflife;
  }
  apply(dt) {
    const J = this.joints;
    if (this.pending) {
      this.pending = false;
      this.t = 0;
      // Offset = previous pose relative to the new one, as a scaled axis; velocity carries over.
      this.off = J.map((j, i) => {
        const q = this.prev.q[i].clone().multiply(j.quaternion.clone().invert());
        if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        const x = quatLog(q),
          v = this.vel ? this.vel[i].clone() : new T.Vector3();
        if (v.length() > 14) v.setLength(14);
        return { x, v };
      });
      this.bodyOff = {
        x: this.prev.body.clone().sub(this.body.position),
        v: this.bodyVel.clone().clampLength(0, 3),
      };
    }
    if (!this.off) return;
    this.t += dt;
    const y = (4 * Math.LN2) / this.halflife,
      t = this.t,
      e = Math.exp((-y * t) / 2);
    // Critically damped decay: x(t) = (x0 + (v0 + y/2 x0) t) e^(-y t / 2)
    const decay = (x, v) => x.clone().add(v.clone().addScaledVector(x, y / 2).multiplyScalar(t)).multiplyScalar(e);
    let live = false;
    J.forEach((j, i) => {
      const o = this.off[i],
        x = decay(o.x, o.v);
      if (x.lengthSq() > 1e-7) live = true;
      j.quaternion.premultiply(quatExp(x));
    });
    const b = decay(this.bodyOff.x, this.bodyOff.v);
    this.body.position.add(b);
    if (!live && b.lengthSq() < 1e-8) this.off = null;
  }
  record(dt) {
    const J = this.joints,
      q = J.map((j) => j.quaternion.clone()),
      body = this.body.position.clone();
    if (this.prev && dt > 1e-4) {
      this.vel = q.map((qq, i) => {
        const d = qq.clone().multiply(this.prev.q[i].clone().invert());
        if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
        return quatLog(d).multiplyScalar(1 / dt);
      });
      this.bodyVel.copy(body).sub(this.prev.body).multiplyScalar(1 / dt);
    }
    this.prev = { q, body };
  }
}
// Quaternion <-> scaled axis (rotation vector).
function quatLog(q) {
  const s = Math.sqrt(q.x * q.x + q.y * q.y + q.z * q.z);
  if (s < 1e-8) return new T.Vector3(q.x * 2, q.y * 2, q.z * 2);
  const a = 2 * Math.atan2(s, q.w);
  return new T.Vector3(q.x, q.y, q.z).multiplyScalar(a / s);
}
function quatExp(v) {
  const a = v.length();
  if (a < 1e-8) return new T.Quaternion(v.x / 2, v.y / 2, v.z / 2, 1).normalize();
  const s = Math.sin(a / 2) / a;
  return new T.Quaternion(v.x * s, v.y * s, v.z * s, Math.cos(a / 2));
}

// Secondary motion: a joint that trails its animated orientation on a slightly underdamped spring
// (a head on a long neck, a helmet, a hanging lantern). freq ~ stiffness (rad/s), ratio < 1 overshoots.
function lagJoint(state, joint, dt, freq = 16, ratio = 0.7, maxAngle = 0.35) {
  dt = Math.min(dt, 1 / 30);
  const target = joint.getWorldQuaternion(new T.Quaternion());
  if (!state.q) {
    state.q = target.clone();
    state.w = new T.Vector3();
    return;
  }
  const d = target.clone().multiply(state.q.clone().invert());
  if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
  const x = quatLog(d);
  // Spring: angular acceleration toward the target, damped.
  state.w.addScaledVector(x, freq * freq * dt).multiplyScalar(Math.exp(-2 * ratio * freq * dt));
  state.q.premultiply(quatExp(state.w.clone().multiplyScalar(dt))).normalize();
  // Never trail too far (a hard cut or a teleport snaps it back).
  const back = target.clone().multiply(state.q.clone().invert());
  if (back.w < 0) back.set(-back.x, -back.y, -back.z, -back.w);
  const off = quatLog(back);
  if (off.length() > maxAngle) state.q.copy(quatExp(off.setLength(off.length() - maxAngle)).multiply(state.q));
  const parent = joint.parent.getWorldQuaternion(new T.Quaternion());
  joint.quaternion.copy(parent.invert().multiply(state.q));
}
