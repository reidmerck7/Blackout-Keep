/* The officer's walk (0.45.2): an authored cycle built from Elden Ring's light-weapon walk, frame-stepped
   by Astra (project files officer-walk/, ref aRRBR4JKEBA ~0:16). It replaces the old CMU walk for the
   officer only (Iven keeps it; `?walk=old` brings it back for A/B).

   Why: at 1.75 m/s the mocap walk took 0.70 m steps at 2.5 steps/s, a quick shuffle that read as choppy.
   ER's walk is long, unhurried steps: the trailing toes linger while the front knee takes the weight
   (both feet down ~0.1-0.17 s), the pelvis dips just after each heel strike and rises over the planted
   leg, the head rides a smaller arc than the hips, ankles stay ~14 cm apart and never cross, and the
   sword hand eases back on its own timing.

   How: the legs are solved by IK from footprints that never slide (each planted foot rocks heel -> flat
   -> ball), the pelvis height is the highest the planted legs allow (softened), and the upper body is
   the mocap walk's, re-phased so its arm swing still opposes the legs. The result is baked once into an
   ordinary clip (officerClips.clips.erwalk) so the blending, foot lock, phase matching, stairs and
   transitions all work on it unchanged. Tune WALK and reload. */
const WALK = {
  speed: 1.75, // m/s the cycle is built for (simulation.js MOVE.walk)
  step: 0.8, // m per step (2.19 steps/s at 1.75); the leg (0.80 m hip to ankle) can't reach ER's ~0.5 BH at this speed
  stance: 0.55, // share of the cycle each foot is down (double support ~0.045 s per step at this pace)
  front: 0.36, // ankle ahead of the hips at heel strike (m)
  heelFlat: 0.07, // heel strike -> foot flat (s), ER 0.05-0.08
  toeUp: 0.4, // foot pitch at heel strike (rad, toe up)
  heelOff: 0.3, // heel starts to rise at this share of the cycle after its strike
  push: 0.85, // foot pitch at toe-off (rad, heel up), rolling over the ball
  leave: 0.5, // swing foot speed leaving / landing, as a share of the walking speed backwards (1 = still in the world)
  land: 1.0,
  lift: 0.075, // extra ankle lift mid-swing (m) on top of the straight line between toe-off and strike
  gap: 0.07, // ankle half-gap (m): 14 cm apart, ER 0.07-0.09 BH
  toeOut: 0.09, // rad
  sway: 0.022, // pelvis side sway (m), extreme over the planted foot
  hipHigh: 0.885, // pelvis height cap (rest 0.89)
  kneeMin: 0.1, // the planted knee never straighter than this (rad)
  frames: 64,
};
const WALK_KEY = /[?&]walk=old\b/.test(location.search) ? "walk" : "erwalk";

function officerBuildWalk(f) {
  const W = WALK,
    N = W.frames,
    V = W.speed,
    T_ = (2 * W.step) / V,
    joints = officerJoints(f),
    rig = f.rig,
    keep = [rig.position.clone(), rig.rotation.clone(), f.body.position.clone(), joints.map((j) => j.quaternion.clone())],
    qs = [],
    off = new T.Vector3(),
    mocap = officerClips.clips.walk;
  rig.position.set(0, 0, 0);
  rig.rotation.set(0, 0, 0);
  const pose = (ph) => {
    sampleOfficerClip(mocap, ph, qs, off);
    joints.forEach((j, k) => j.quaternion.copy(qs[k]));
    f.body.position.set(0, 0, 0);
    rig.updateMatrixWorld(true);
  };
  // Mocap phase of its right heel strike (right foot furthest ahead), so its arms oppose our legs.
  // (shift is snapped to whole frames so the pelvis height table lines up.)
  let shift = 0,
    best = -1e9;
  for (let i = 0; i < 64; i++) {
    pose(i / 64);
    const d = f.ctrl.footR.getWorldPosition(new T.Vector3()).z - f.ctrl.footL.getWorldPosition(new T.Vector3()).z;
    if (d > best) (best = d), (shift = Math.round((i / 64) * N) / N);
  }
  // Foot state (ankle position in body-local metres, pitch) for a leg at cycle share phi after its own strike.
  const tFlat = W.heelFlat / T_,
    sOff = W.heelOff,
    S = W.stance,
    heelOfs = new T.Vector3(0, -0.1, -0.04), // heel contact from the ankle, in the foot's frame
    ballOfs = new T.Vector3(0, -0.1, 0.14); // ball contact from the ankle
  const rot = (p, v) => v.clone().applyAxisAngle(new T.Vector3(1, 0, 0), p);
  const pinned = (z, p, pivot) => {
    // ankle when the foot pivots by p about a contact point that sits on the floor (y 0)
    const c = pivot === "heel" ? heelOfs : ballOfs,
      contact = new T.Vector3(0, 0, z + c.z);
    return contact.sub(rot(p, c));
  };
  const stanceAt = (phi) => {
    const z = W.front - V * phi * T_; // where the ankle would be with the foot flat
    if (phi < tFlat) {
      const p = -W.toeUp * (1 - ease(phi / tFlat));
      return { a: pinned(z, p, "heel"), p };
    }
    if (phi < sOff) return { a: new T.Vector3(0, 0.1, z), p: 0 };
    const u = (phi - sOff) / (S - sOff),
      p = W.push * u * u * (1.6 - 0.6 * u); // rolls slowly onto the ball, then quickly off it
    return { a: pinned(z, p, "ball"), p };
  };
  const herm = (p0, p1, m0, m1, s) => {
    const s2 = s * s,
      s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * p1 + (s3 - s2) * m1;
  };
  const footAt = (phi) => {
    phi = ((phi % 1) + 1) % 1;
    if (phi < S) return { ...stanceAt(phi), down: 1 };
    const a = stanceAt(S - 1e-4),
      b = stanceAt(0),
      s = (phi - S) / (1 - S),
      dur = (1 - S) * T_;
    // z: leaves still drifting back, arrives slowing (the foot nearly stops in the world before it lands)
    const z = herm(a.a.z, b.a.z, -V * WALK.leave * dur, -V * WALK.land * dur, s),
      y = herm(a.a.y, b.a.y, 0.15 * dur, -0.25 * dur, s) + W.lift * Math.sin(Math.PI * Math.pow(s, 0.8)),
      p = herm(a.p, b.p, 0, 0, ease(s));
    return { a: new T.Vector3(0, y, z), p, down: 0 };
  };
  // Pelvis: as high as the planted legs allow, never past hipHigh; then softened (erode, blur) so it
  // never asks a planted leg to reach further than it can.
  const reach = (l) => {
    const a = l.shin.position.length(),
      b = l.ankle.position.length();
    return Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(W.kneeMin));
  };
  const legs = f.legs, // [0] right (strikes at 0), [1] left (strikes at 0.5)
    hipX = legs.map((l) => l.thigh.position.x),
    limit = [];
  pose(0);
  const hipY0 = legs[0].thigh.getWorldPosition(new T.Vector3()).y,
    bodyRest = f.ctrl.hips.getWorldPosition(new T.Vector3()).y;
  for (let i = 0; i < N; i++) {
    const u = i / N,
      sway = -W.sway * Math.sin(2 * Math.PI * u);
    let h = W.hipHigh;
    legs.forEach((l, k) => {
      const ft = footAt(u - k * 0.5);
      if (!ft.down) return;
      const dx = l.s * W.gap - (sway + l.s * Math.abs(hipX[k])),
        dz = ft.a.z,
        r = reach(l),
        room = Math.sqrt(Math.max(0, r * r - dx * dx - dz * dz));
      h = Math.min(h, ft.a.y + room + (bodyRest - hipY0));
    });
    limit.push(h);
  }
  const ring = (arr, i) => arr[((i % N) + N) % N];
  const eroded = limit.map((_, i) => Math.min(...[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((d) => ring(limit, i + d))));
  const height = eroded.map((_, i) => {
    let s = 0,
      w = 0;
    for (let d = -4; d <= 4; d++) {
      const k = Math.exp(-(d * d) / 8);
      s += k * ring(eroded, i + d);
      w += k;
    }
    return s / w;
  });
  // Bake.
  const frames = [],
    pole = new T.Vector3(0, 0.04, 1);
  // Frames keep the mocap's phase (so the walk lines up with the mocap jog and run it blends into);
  // the legs run `shift` behind it, their right heel strike where the mocap's is.
  for (let i = 0; i < N; i++) {
    const m = i / N,
      u = m - shift,
      hi = ((Math.round(u * N) % N) + N) % N;
    pose(m);
    f.body.position.set(-W.sway * Math.sin(2 * Math.PI * u), height[hi] - bodyRest, 0);
    rig.updateMatrixWorld(true);
    legs.forEach((l, k) => {
      const ft = footAt(u - k * 0.5),
        target = new T.Vector3(l.s * W.gap, ft.a.y, ft.a.z);
      limb(l.thigh, l.shin, l.ankle.position, target, pole);
      rig.updateMatrixWorld(true);
      const want = new T.Quaternion().setFromEuler(new T.Euler(ft.p, l.s * W.toeOut, 0, "YXZ"));
      l.ankle.quaternion.copy(l.shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(want));
      const toe = k === 0 ? f.ctrl.toeR : f.ctrl.toeL;
      // Toes stay flat on the stone while the heel rises; in the air they ease back.
      toe.quaternion.setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.max(0, ft.p) * (ft.down ? 1 : 0.5));
      rig.updateMatrixWorld(true);
    });
    const row = [];
    joints.forEach((j) => row.push(+j.quaternion.x.toFixed(5), +j.quaternion.y.toFixed(5), +j.quaternion.z.toFixed(5), +j.quaternion.w.toFixed(5)));
    row.push(+f.body.position.x.toFixed(5), +f.body.position.y.toFixed(5), +f.body.position.z.toFixed(5));
    frames.push(row);
  }
  rig.position.copy(keep[0]);
  rig.rotation.copy(keep[1]);
  f.body.position.copy(keep[2]);
  joints.forEach((j, k) => j.quaternion.copy(keep[3][k]));
  rig.updateMatrixWorld(true);
  return { stride: 2 * W.step, seconds: T_, loop: true, source: "officer-walk.js", frames, ctrl: f.ctrl };
}
// The officer's walk clip, built on first use and again if the model's joints are replaced.
function officerWalkReady(f) {
  if (WALK_KEY !== "erwalk") return;
  const c = officerClips.clips.erwalk;
  if (c && c.ctrl === f.ctrl) return;
  officerClips.clips.erwalk = officerBuildWalk(f);
  delete officerAnim.ground.erwalk;
  delete officerFootTables.erwalk;
}
