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
  plantOut: 14,
};
const _ff = [new T.Vector3(), new T.Vector3(), new T.Vector3()],
  _fq3 = new T.Quaternion(),
  _fyaw = new T.Vector3(0, 1, 0);
const angleDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const footPole = (l) => new T.Vector3(l.s * 0.15, 0.05, 1);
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
  if (e.plantW < 0.01) return;
  f.rig.updateMatrixWorld(true);
  const want = legs.map((l) => l.ankle.getWorldPosition(new T.Vector3()));
  if (!e.feet) {
    e.ankleH = e.ankleH || clamp(Math.min(want[0].y, want[1].y) - f.rig.position.y, 0.05, 0.16);
    e.feet = want.map((w) => ({ p: new T.Vector3(w.x, e.p.y + e.ankleH, w.z), yaw: e.yaw, sw: null }));
  }
  const F = e.feet,
    m = e.move;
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
      F[lead].sw = { from: F[lead].p.clone(), to: F[lead].p.clone().add(D).add(reach), k, a, b: a + 0.8 * (b - a), yaw: e.yaw };
      if (Math.abs(dist) > 0.32) F[rear].sw = { from: F[rear].p.clone(), to: F[rear].p.clone().addScaledVector(D, 0.85), k, a: a + 0.55 * (b - a), b: b + 0.12, yaw: e.yaw };
    });
  }
  // Corrective steps: the foot that lags its pose (or the facing) most, when the other is down.
  if (ok && !F[0].sw && !F[1].sw) {
    let worst = -1,
      wv = 1;
    F.forEach((ft, i) => {
      // A foot the hips have left out of the leg's reach steps first.
      const l = legs[i],
        hip = l.thigh.getWorldPosition(_ff[1]),
        len = l.shin.position.length() + l.ankle.position.length(),
        over = Math.hypot(ft.p.x - hip.x, ft.p.z - hip.z) / (0.82 * len);
      const lag = Math.max(over, Math.hypot(ft.p.x - want[i].x, ft.p.z - want[i].z) / FEET.drift),
        tw = Math.abs(angleDiff(ft.yaw, e.yaw)) / FEET.turn,
        v = Math.max(lag, tw);
      if (v > wv) (wv = v), (worst = i);
    });
    if (worst >= 0) {
      const dur = e.D.footStep || FEET.stepDur * (e.D.heavy || 1); // Astra G9: a brute steps every ~0.28 s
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
      len = 0.985 * (l.shin.position.length() + l.ankle.position.length()),
      flat = Math.hypot(tgt[i].x - hip.x, tgt[i].z - hip.z);
    if (flat >= len) return;
    const reachY = tgt[i].y + Math.sqrt(len * len - flat * flat),
      over = hip.y - reachY;
    if (over > 0) {
      heel[i] = Math.min(FEET.heel, over);
      drop = Math.max(drop, (over - heel[i]) * wts[i]);
    }
  });
  e.ikDrop = T.MathUtils.lerp(e.ikDrop || 0, drop, 1 - Math.exp(-dt * 25));
  c.body.position.y -= e.ikDrop;
  f.rig.updateMatrixWorld(true);
  // Solve each leg to its foot, then lay the foot flat at its own yaw (heel up when the leg ran out).
  legs.forEach((l, i) => {
    if (wts[i] < 0.01) return;
    const t = tgt[i];
    t.y += heel[i];
    const goal = wts[i] >= 0.999 ? t : want[i].clone().lerp(t, wts[i]);
    limb(l.thigh, l.shin, l.ankle.position, goal, footPole(l));
    l.thigh.updateMatrixWorld(true);
    const flatQ = _fq3.setFromAxisAngle(_fyaw, T.MathUtils.lerp(e.yaw, e.yaw + angleDiff(e.yaw, F[i].curYaw), 1));
    if (heel[i] > 0.005) flatQ.multiply(new T.Quaternion().setFromAxisAngle(_ff[2].set(1, 0, 0), (-heel[i] / FEET.heel) * 0.45));
    const parentQ = l.shin.getWorldQuaternion(new T.Quaternion());
    l.ankle.quaternion.slerp(parentQ.invert().multiply(flatQ), wts[i]);
  });
}
// A heavy foot coming down (the Gaoler): a thud and a puff of dust.
function foeFootfall(e, p) {
  if (flatDist(p, player) < 14) sound(55, 0.18, "sine", 0.06, 32);
}
