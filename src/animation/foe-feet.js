/* Planted feet for the upright enemies (0.49.1). Until now a foe's legs held the standing pose while its body was
   pushed through steps, lunges and turns, so it skated. Now, whenever a foe isn't walking or running:
   - each foot has a world anchor and stays on it (two-bone leg IK, `limb` in pose-layers.js), flat, at its own yaw;
   - an attack's step-in is real footwork: the foot farther along the step leads and plants before the body
     arrives (Elden Ring: front foot down 0.03-0.13 s before impact), the other drags up after it;
   - a foot left behind by turning or tracking takes a corrective step (one foot at a time, heel up, lifted);
   - the hips drop when the stance is long (lunges sit low instead of stretching the legs), the rear heel lifts
     rather than the ankle sliding, and the hips sway over the supporting foot while the other one swings.
   Fast travel inside a move (a running lunge or a charge) uses the run clip (foe-anim.js); hops and air are free. */
const FEET = {
  drift: 0.22, // m a planted foot may lag its pose before it steps
  turn: 0.62, // rad a planted foot may lag the body's facing
  stepDur: 0.3, // s, corrective step
  lift: 0.075,
  heel: 0.08, // m the rear heel may rise
  sway: 0.3, // share of the supporting foot's offset the hips sway over while the other swings
  plantIn: 10, // 1/s blend into planted
  plantOut: 9, // 0.55.0: was 14, the hand-off to the run clip popped the knees
  soft: 0.02, // m the hips sit below locked legs when planted (0.55.0: soft knees, never locked straight)
  pivot: 0.35, // rad: past this a planted foot pivots on its ball toward the facing (0.55.0)
  pivotRate: 5, // rad/s
  armTwist: 2.2, // rad, most twist summed down one arm (upper arm + forearm about their bones)
};
const _ff = [new T.Vector3(), new T.Vector3(), new T.Vector3()],
  _fq3 = new T.Quaternion(),
  _fyaw = new T.Vector3(0, 1, 0);
const angleDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// 0.55.0: the knee aims along its own foot (was the hips' frame, so a twisted pelvis swung both knees off the feet).
const _fpq = new T.Quaternion();
const footPole = (l, yaw) => new T.Vector3(l.s * 0.15, 0.05, 1).applyAxisAngle(_fyaw, yaw).applyQuaternion(l.thigh.parent.getWorldQuaternion(_fpq).invert());
// Two-bone leg IK with a true knee hinge (0.55.0). `limb` (pose-layers.js) turns each bone the shortest way, which
// leaves the thigh's twist arbitrary: the knee then bent sideways in its own frame (Gaoler shin side-swing up to 117
// deg, the kneecap facing out while the leg folded forward). Here the thigh is also twisted so its hinge axis (local
// x) is square to the bend plane, and the shin turns about that hinge only.
const _lhM = [new T.Matrix4(), new T.Matrix4()], _lhQ = new T.Quaternion(), _lhV = [new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3()];
// The knee hinge in the thigh's frame: foe controls are identity at rest in the rig's frame, so the side axis. (The
// first try picked the hinge's sign per frame and, with a nearly straight leg, sometimes took the one that twists the
// thigh half a turn.)
const LEG_HINGE = new T.Vector3(-1, 0, 0);
function legHinge(first, second, endOffset, target, pole) {
  const goal = first.parent.worldToLocal(target.clone()).sub(first.position);
  const l1 = second.position.length(), l2 = endOffset.length(),
    dist = clamp(goal.length(), Math.abs(l1 - l2) + 0.004, l1 + l2 - 0.001),
    axis = goal.normalize(),
    fwd = pole.clone().addScaledVector(axis, -pole.dot(axis)).normalize(),
    along = (l1 * l1 + dist * dist - l2 * l2) / (2 * dist),
    joint = axis.clone().multiplyScalar(along).addScaledVector(fwd, Math.sqrt(Math.max(0, l1 * l1 - along * along))),
    d1 = joint.clone().normalize(),
    lower = axis.clone().multiplyScalar(dist).sub(joint).normalize(),
    h = _lhV[0].crossVectors(axis, fwd);
  h.addScaledVector(d1, -h.dot(d1)).normalize();
  const r1 = second.position.clone().normalize(),
    hx = LEG_HINGE.clone();
  hx.addScaledVector(r1, -hx.dot(r1)).normalize();
  _lhM[0].makeBasis(r1, hx, _lhV[2].crossVectors(r1, hx));
  _lhM[1].makeBasis(d1, h, _lhV[3].crossVectors(d1, h));
  first.quaternion.setFromRotationMatrix(_lhM[1].multiply(_lhM[0].invert()));
  second.quaternion.setFromUnitVectors(endOffset.clone().normalize(), lower.applyQuaternion(_lhQ.copy(first.quaternion).invert()));
}
// Finish a swing in `dur` s from where it is now (the support foot has run out of reach): same path, faster.
function hasten(s, m, dur) {
  if (s.k !== undefined && m) {
    const u0 = clamp((m.t - s.a) / (s.b - s.a), 0, 0.95), D = dur / (1 - u0);
    if (s.b - m.t > dur) (s.a = m.t - u0 * D), (s.b = s.a + D);
  } else if (s.t1 !== undefined) {
    const u0 = clamp((clock - s.t0) / (s.t1 - s.t0), 0, 0.95), D = dur / (1 - u0);
    if (s.t1 - clock > dur) (s.t0 = clock - u0 * D), (s.t1 = s.t0 + D);
  }
}
// Which legs a move's keys pose itself (a kick): free over [t0, t1].
const _legFree = {};
function foeLegFree(k) {
  if (_legFree[k] !== undefined) return _legFree[k];
  const K = FOE_KEYS[k],
    out = {};
  if (K)
    for (const [side, i] of [["R", 0], ["L", 1]]) {
      // Only a leg lifted off the floor (a kick: thigh swung > ~57 degrees); a keyed knee bend in a deep stance stays planted.
      const idx = K.map((key, n) => (key[1]["thigh" + side] && Math.abs(key[1]["thigh" + side][0]) > 1.0 ? n : -1)).filter((n) => n >= 0);
      if (idx.length) out[i] = [K[Math.max(0, idx[0] - 1)][0], K[Math.min(K.length - 1, idx[idx.length - 1] + 1)][0]];
    }
  return (_legFree[k] = out);
}
// Called at the end of foePose, rig placed: `travel` = the clip or the air owns the feet this frame.
function foeFeet(e, dt, travel) {
  const f = e.f,
    c = f.ctrl,
    legs = f.legs;
  if (!legs || e.type === "C") return;
  const ok = !travel && !["dead", "asleep", "hidden", "perched", "burst", "drop"].includes(e.state);
  e.plantW = T.MathUtils.lerp(e.plantW || 0, ok ? 1 : 0, 1 - Math.exp(-dt * (ok ? FEET.plantIn : FEET.plantOut)));
  if (!ok) e.feet = null;
  f.rig.updateMatrixWorld(true);
  const want = legs.map((l) => l.ankle.getWorldPosition(new T.Vector3()));
  if (e.plantW < 0.01) return foeKneeAlign(e, f, want);
  if (!e.feet) {
    e.ankleH = e.ankleH || clamp(Math.min(want[0].y, want[1].y) - f.rig.position.y, 0.05, 0.16);
    e.feet = want.map((w) => ({ p: new T.Vector3(w.x, e.p.y + e.ankleH, w.z), yaw: e.yaw, sw: null }));
    // Coming out of a gait mid-stride (0.55.0): a foot still in the air lands over 0.15 s instead of being snapped
    // to the floor (that snap was the knee pop at every move start). Only one foot can be in the air.
    const hi = want.map((w) => w.y - (e.p.y + e.ankleH)), up = hi[0] > hi[1] ? 0 : 1;
    if (hi[up] > 0.025) e.feet[up].sw = { from: want[up].clone(), to: e.feet[up].p.clone(), t0: clock, t1: clock + 0.15, yaw: e.yaw };
  }
  const F = e.feet,
    m = e.move,
    sc = f.rig.scale.x; // bone lengths are local; the Gaoler's rig is scaled 1.1 (0.55.0)
  // Attack footwork: schedule the step-in's footfalls once per step segment (move time, so held tells hold the feet).
  if (ok && m && m.M.step) {
    m.fs = m.fs || new Set();
    m.M.step.forEach(([a, b, dist, side], n) => {
      if (m.fs.has(n) || m.t < a) return;
      m.fs.add(n);
      if (Math.abs(dist) / (b - a) > 2.2) return; // fast travel: the clip / a hop takes it
      const y = e.yaw + (side ? (m.side * Math.PI) / 2 : 0),
        D = new T.Vector3(Math.sin(y), 0, Math.cos(y)).multiplyScalar(dist),
        dir = D.clone().normalize(),
        proj = F.map((ft) => _ff[0].subVectors(ft.p, e.p).dot(dir)),
        lead = proj[0] >= proj[1] ? 0 : 1,
        rear = 1 - lead,
        k = m.k;
      const reach = !side && dist > 0 ? dir.clone().multiplyScalar(0.06) : new T.Vector3();
      // A foot still finishing the last step starts from where that step puts it (0.55.1: back-to-back steps snapped it home).
      const at = (ft) => (ft.sw ? ft.sw.to.clone() : ft.p.clone());
      F[lead].sw = { from: at(F[lead]), to: at(F[lead]).add(D).add(reach), k, a, b: a + 0.8 * (b - a), yaw: e.yaw };
      if (Math.abs(dist) > 0.32) F[rear].sw = { from: at(F[rear]), to: at(F[rear]).addScaledVector(D, 0.85), k, a: a + 0.8 * (b - a), b: b + 0.16, yaw: e.yaw }; // lifts as the lead lands: never both feet off the floor (0.55.1)
    });
  }
  // A planted foot pivots on its ball as the body turns past FEET.pivot (Elden Ring: the feet turn under a turn).
  if (ok)
    F.forEach((ft) => {
      if (ft.sw) return;
      const d = angleDiff(ft.yaw, e.yaw);
      if (Math.abs(d) > FEET.pivot) ft.yaw += Math.sign(d) * Math.min(Math.abs(d) - FEET.pivot, FEET.pivotRate * dt);
    });
  // Out of reach: a hip carried past what its planted leg can hold. With the other foot in the air, that foot lands now.
  const outOfReach = (i) => {
    const l = legs[i], hip = l.thigh.getWorldPosition(_ff[1]), len = sc * (l.shin.position.length() + l.ankle.position.length());
    return Math.hypot(F[i].p.x - hip.x, F[i].p.z - hip.z) / (0.82 * len);
  };
  if (ok && (F[0].sw ? 1 : 0) + (F[1].sw ? 1 : 0) === 1) {
    const sup = F[0].sw ? 1 : 0;
    if (outOfReach(sup) > 1) hasten(F[1 - sup].sw, m, 0.09);
  }
  // Corrective steps: the foot that lags its pose (or the facing) most, when the other is down.
  if (ok && !F[0].sw && !F[1].sw) {
    let worst = -1,
      wv = 1;
    F.forEach((ft, i) => {
      // A foot the hips have left out of the leg's reach steps first.
      const over = outOfReach(i);
      const lag = Math.max(over, Math.hypot(ft.p.x - want[i].x, ft.p.z - want[i].z) / FEET.drift),
        tw = Math.abs(angleDiff(ft.yaw, e.yaw)) / FEET.turn,
        v = Math.max(lag, tw);
      if (v > wv) (wv = v), (worst = i);
    });
    if (worst >= 0) {
      let dur = e.D.footStep || FEET.stepDur * (e.D.heavy || 1); // Astra G9: a brute steps every ~0.28 s
      if (outOfReach(worst) > 1.08) dur = Math.min(dur, 0.18); // caught out: a quick catch step
      F[worst].sw = { from: F[worst].p.clone(), to: new T.Vector3(want[worst].x, e.p.y + e.ankleH, want[worst].z), t0: clock, t1: clock + dur, yaw: e.yaw };
    }
  }
  // Where each foot is now.
  const tgt = [],
    swingU = [0, 0];
  F.forEach((ft, i) => {
    const s = ft.sw;
    if (s) {
      let u;
      if (s.k !== undefined) {
        if (!m || m.k !== s.k) (s.k = undefined), (s.t0 = clock), (s.t1 = clock + 0.12), (s.a = 0); // the move ended mid-step
        u = s.k !== undefined ? clamp((m.t - s.a) / (s.b - s.a), 0, 1) : 0;
      }
      if (s.k === undefined) u = clamp((clock - s.t0) / (s.t1 - s.t0), 0, 1);
      if (u > 0 && u < 1) swingU[i] = u;
      const eu = ease(u);
      const p = _ff[0].lerpVectors(s.from, s.to, eu).clone();
      p.y = T.MathUtils.lerp(s.from.y, e.p.y + e.ankleH, eu) + FEET.lift * Math.sin(Math.PI * u) * (u > 0 && u < 1 ? 1 : 0);
      ft.curYaw = T.MathUtils.lerp(ft.yaw, ft.yaw + angleDiff(ft.yaw, s.yaw), eu);
      if (u >= 1) {
        ft.p.copy(s.to);
        ft.p.y = e.p.y + e.ankleH;
        ft.yaw = s.yaw;
        ft.sw = null;
        if (e.D.heavy) foeFootfall(e, ft.p);
      }
      tgt[i] = p;
    } else {
      ft.curYaw = ft.yaw;
      tgt[i] = ft.p.clone();
    }
  });
  // Legs a move poses itself (a kick) follow the pose instead.
  const free = m && e.state === "attack" ? foeLegFree(m.k) : {};
  const wts = [0, 1].map((i) => {
    const fr = free[i];
    const fw = fr ? clamp(Math.min((m.t - fr[0]) / 0.12, (fr[1] - m.t) / 0.12), 0, 1) : 0;
    return e.plantW * (1 - fw);
  });
  // Sway the hips over the supporting foot while the other swings.
  const swinging = swingU[0] ? 0 : swingU[1] ? 1 : -1;
  if (swinging >= 0) {
    const sup = 1 - swinging,
      local = f.rig.worldToLocal(tgt[sup].clone());
    c.body.position.x += FEET.sway * local.x * Math.sin(Math.PI * swingU[swinging]) * wts[sup];
  }
  // Drop the hips as far as the longest leg needs (the rear heel may rise first).
  f.rig.updateMatrixWorld(true);
  let drop = 0;
  const heel = [0, 0];
  legs.forEach((l, i) => {
    if (wts[i] < 0.01) return;
    const hip = l.thigh.getWorldPosition(_ff[1]),
      len = 0.985 * sc * (l.shin.position.length() + l.ankle.position.length()),
      flat = Math.hypot(tgt[i].x - hip.x, tgt[i].z - hip.z);
    if (flat >= len) return;
    const reachY = tgt[i].y + Math.sqrt(len * len - flat * flat),
      over = hip.y - reachY;
    if (over > 0) {
      heel[i] = Math.min(FEET.heel, over);
      drop = Math.max(drop, (over - heel[i]) * wts[i]);
    }
  });
  drop = Math.max(drop, (e.D.soft ?? FEET.soft) * sc * Math.min(wts[0], wts[1])); // soft knees
  e.ikDrop = T.MathUtils.lerp(e.ikDrop || 0, drop, 1 - Math.exp(-dt * 25));
  c.body.position.y -= e.ikDrop;
  f.rig.updateMatrixWorld(true);
  // Solve each leg to its foot, then lay the foot flat at its own yaw (heel up when the leg ran out).
  legs.forEach((l, i) => {
    if (wts[i] < 0.01) return;
    const t = tgt[i];
    t.y += heel[i];
    const goal = wts[i] >= 0.999 ? t : want[i].clone().lerp(t, wts[i]);
    const gaitYaw = e.yaw + (e.hipYaw || 0); // while the gait takes over, the knee aims where the gait's foot points
    const footW = wts[i] < 0.999 ? l.ankle.getWorldQuaternion(new T.Quaternion()) : null;
    legHinge(l.thigh, l.shin, l.ankle.position, goal, footPole(l, gaitYaw + angleDiff(gaitYaw, F[i].curYaw) * wts[i]));
    if (footW) l.thigh.updateMatrixWorld(true), l.ankle.quaternion.copy(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(footW));
    l.thigh.updateMatrixWorld(true);
    const flatQ = _fq3.setFromAxisAngle(_fyaw, T.MathUtils.lerp(e.yaw, e.yaw + angleDiff(e.yaw, F[i].curYaw), 1));
    if (heel[i] > 0.005) flatQ.multiply(new T.Quaternion().setFromAxisAngle(_ff[2].set(1, 0, 0), (-heel[i] / FEET.heel) * 0.45));
    const parentQ = l.shin.getWorldQuaternion(new T.Quaternion());
    l.ankle.quaternion.slerp(parentQ.invert().multiply(flatQ), wts[i]);
  });
}
// The gait's legs keep the clip's ankles but bend with the knee over the foot (0.55.0): the clip's flex turned the
// fitted Gaoler's left knee ~80 deg off its foot (his rest legs aren't straight), and a strafe's open hips did the same
// on the fodder. The foot keeps its world orientation.
function foeKneeAlign(e, f, want) {
  const yaw = e.yaw + (e.hipYaw || 0);
  f.legs.forEach((l, i) => {
    const footW = l.ankle.getWorldQuaternion(new T.Quaternion());
    legHinge(l.thigh, l.shin, l.ankle.position, want[i], footPole(l, yaw));
    l.thigh.updateMatrixWorld(true);
    l.ankle.quaternion.copy(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(footW));
  });
}
// A heavy foot coming down (the Gaoler): a thud and a puff of dust.
function foeFootfall(e, p) {
  if (flatDist(p, player) < 14) sound(55, 0.18, "sine", 0.06, 32);
}
// No wrung arms (0.55.0): the twist summed down an arm (upper arm + forearm about their bones) is capped at
// FEET.armTwist; the excess comes off the forearm, which turns about its own bone so the hand stays where the IK put it.
const _atq = new T.Quaternion();
function boneTwist(q, a) {
  let t = 2 * Math.atan2(q.x * a.x + q.y * a.y + q.z * a.z, q.w);
  if (t > Math.PI) t -= 2 * Math.PI;
  if (t < -Math.PI) t += 2 * Math.PI;
  return t;
}
function foeArmTwist(f) {
  const c = f.ctrl;
  for (const s of ["L", "R"]) {
    const up = c["upperArm" + s], fa = c["forearm" + s], hd = c["hand" + s];
    if (!up || !fa || !hd) continue;
    const au = fa.position.clone().normalize(), af = hd.position.clone().normalize(),
      sum = boneTwist(up.quaternion, au) + boneTwist(fa.quaternion, af);
    if (Math.abs(sum) <= FEET.armTwist) continue;
    fa.quaternion.multiply(_atq.setFromAxisAngle(af, -(sum - Math.sign(sum) * FEET.armTwist)));
  }
}
// Leg joints turn no faster than FEET.legRate (0.55.0) whenever the IK isn't fully holding the foot: the hand-offs
// between the walk clip, a hop, a move's keys and planted feet were one-frame knee jumps (gsweep 21, gwhip 24 frames).
// A fully planted leg is left alone (the IK owns it, and a clamp there would drag the foot), but still recorded.
FEET.legRate = 700 / 57.3;
const _lcq = new T.Quaternion();
function foeLegCap(e, f, dt) {
  const P = f.legPrev || (f.legPrev = {}),
    m = e.move,
    free = m && e.state === "attack" ? foeLegFree(m.k) : {},
    lim = FEET.legRate * dt;
  ["L", "R"].forEach((s, i) => {
    const held = e.type === "C" ? (e.crawlW || 0) > 0.98 : e.feet && e.plantW > 0.98 && !free[i === 0 ? 1 : 0] && !free[i];
    for (const j of ["thigh" + s, "shin" + s, "foot" + s]) {
      const c = f.ctrl[j];
      if (!c) continue;
      const o = P[j];
      if (o && !held && dt > 0 && dt < 0.1) {
        const turn = 2 * Math.acos(Math.min(1, Math.abs(o.dot(c.quaternion))));
        if (turn > lim) c.quaternion.copy(_lcq.copy(o).slerp(c.quaternion, lim / turn));
      }
      (P[j] || (P[j] = new T.Quaternion())).copy(c.quaternion);
    }
  });
}
// ---- the Crawler's hands and feet (0.55.3) ----
// Measured: crawling at ~2.5 m/s its hands skated ~2 m per 2.5 s along the floor and its feet never left it (a sine
// swing of the hips and shoulders over fixed limbs). Now a trot: diagonal pairs (left hand + right foot, then the
// other two), each limb planted on a world anchor through its stance half and swung to the next foothold, solved
// with two-bone IK keeping the pose's own elbow / knee bend. Off-move travel and idle only; attacks pose themselves.
const CRAWL = { duty: 0.5, lift: 0.07, stride: 0.8, replant: 0.5, blendIn: 8, blendOut: 12 }; // stride: m per gait cycle (short: its limbs are ~0.45 m)
function foeCrawlFeet(e, dt) {
  const f = e.f, c = f.ctrl;
  const on = !["dead", "asleep", "hidden", "perched", "burst", "drop", "attack", "stagger"].includes(e.state);
  e.crawlW = T.MathUtils.lerp(e.crawlW || 0, on ? 1 : 0, 1 - Math.exp(-dt * (on ? CRAWL.blendIn : CRAWL.blendOut)));
  if (e.crawlW < 0.01) return (e.crawl = null);
  const L = [
    ["upperArmL", "forearmL", "handL", 0],
    ["thighR", "shinR", "footR", 0],
    ["upperArmR", "forearmR", "handR", 0.5],
    ["thighL", "shinL", "footL", 0.5],
  ];
  f.rig.updateMatrixWorld(true);
  const moving = Math.abs(e.v || 0) > 0.15,
    vel = e.crawlV || (e.crawlV = new T.Vector3()),
    prev = e.crawlP || (e.crawlP = e.p.clone());
  if (dt > 0) vel.lerp(_ff[0].subVectors(e.p, prev).divideScalar(dt), 1 - Math.exp(-dt * 10));
  prev.copy(e.p);
  const S = e.crawl || (e.crawl = L.map(([a, b, h]) => {
    const p = c[h].getWorldPosition(new T.Vector3());
    return { p: new T.Vector3(p.x, e.p.y + Math.max(0.05, p.y - e.p.y), p.z), h0: clamp(p.y - e.p.y, 0.05, 0.12), sw: null };
  }));
  e.crawlPh = ((e.crawlPh || 0) + (Math.abs(e.v || 0) * dt) / (CRAWL.stride * f.rig.scale.x)) % 1;
  const cycle = e.crawlPh,
    cyc = (CRAWL.stride * f.rig.scale.x) / Math.max(0.3, Math.abs(e.v || 0)); // s per cycle
  L.forEach(([a, b, h, off], i) => {
    const st = S[i],
      root = c[a], mid = c[b], end = c[h];
    const want = end.getWorldPosition(new T.Vector3());
    want.y = e.p.y + st.h0;
    {
      // The foothold sits within reach: the pose's hands hover ahead of what the arms can reach down to the floor
      // (shoulders 0.54 m up, arms 0.5 m), so a foothold is pulled in toward under its root, centred at ~45% of
      // the flat reach that's left at that depth.
      const r0 = root.getWorldPosition(new T.Vector3()),
        len = mid.getWorldPosition(new T.Vector3()).distanceTo(r0) + end.position.length() * f.rig.scale.x,
        dy = r0.y - want.y,
        slack = Math.sqrt(Math.max(0, len * len - dy * dy)),
        fx = want.x - r0.x, fz = want.z - r0.z, fl = Math.hypot(fx, fz),
        k = fl > 1e-4 ? Math.min(1, (0.45 * slack) / fl) : 1;
      want.x = r0.x + fx * k;
      want.z = r0.z + fz * k;
      st.slack = slack;
      st.len = len;
      st.root = r0;
    }
    const ph = (cycle + off) % 1,
      stance = !moving || ph < CRAWL.duty;
    let tgt;
    if (stance) {
      if (st.sw) (st.p.copy(st.sw.to)), (st.sw = null);
      // a limb left behind past its reach (a turn, a shove) re-plants
      if (Math.hypot(st.p.x - want.x, st.p.z - want.z) > CRAWL.replant * f.rig.scale.x || st.root.distanceTo(st.p) > 0.97 * st.len) st.p.copy(want);
      tgt = st.p.clone();
    } else {
      const u = (ph - CRAWL.duty) / (1 - CRAWL.duty),
        left = (1 - u) * (1 - CRAWL.duty) * cyc; // s of swing left
      if (!st.sw) st.sw = { from: st.p.clone(), to: new T.Vector3() };
      st.sw.to.copy(want).addScaledVector(vel, left + CRAWL.duty * cyc * 0.5); // lands ahead by half its stance travel
      st.sw.to.y = want.y;
      tgt = st.sw.from.clone().lerp(st.sw.to, ease(u));
      tgt.y += CRAWL.lift * Math.sin(Math.PI * u);
    }
    // keep the pose's own bend: the pole is where the middle joint already points
    const r = root.getWorldPosition(new T.Vector3()), m = mid.getWorldPosition(new T.Vector3()),
      bendW = m.clone().sub(r.clone().lerp(want, 0.5));
    if (bendW.lengthSq() < 1e-6) bendW.set(0, -1, 0);
    const pole = bendW.normalize().applyQuaternion(root.parent.getWorldQuaternion(new T.Quaternion()).invert());
    const goal = end.getWorldPosition(new T.Vector3()).lerp(tgt, e.crawlW);
    const keepQ = end.getWorldQuaternion(new T.Quaternion());
    limb(root, mid, end.position, goal, pole);
    root.updateMatrixWorld(true);
    end.quaternion.copy(mid.getWorldQuaternion(new T.Quaternion()).invert().multiply(keepQ));
    st.stance = stance;
    st.err = end.getWorldPosition(new T.Vector3()).distanceTo(tgt); // how far IK fell short (checks)
  });
}
