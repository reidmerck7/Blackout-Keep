/* Enemy strike volumes (0.49.1). A foe's blow lands only when the part that strikes (the Watchman's sword or shield,
   the Crawler's claws or jaw, the Thrower's knife or arm, a kicking foot, a charging body) actually meets the
   officer. Each volume is a segment with a radius, read from the posed model every drawn frame (foesPose ->
   foeStrikeCapture), and swept from the last frame to this one in sub-steps so a fast swing can't pass through
   him between frames. foeAttackUpdate (foes.js) asks foeStrikeContact during a hit's window; when the foe wasn't
   posed lately (not drawn) it falls back to the old reach/arc cone.
   For other systems (the parry): foeStrikeVolumes(e) -> [{name, a, b, r}] (world, this frame),
   foeStrikeBy(e, M) -> the volume names a move strikes with, foeHitParryable(e, M) -> true / false. */
const STRIKE = {
  bodyLo: 0.15, // the officer's capsule: feet + this ...
  bodyHi: 1.62, // ... to here (m above his feet)
  bodyR: 0.27,
  sub: 5, // sweep sub-steps between two posed frames
  stale: 0.12, // s: volumes older than this aren't trusted (the foe wasn't drawn): use the cone
};
// What each type strikes with, and per-move exceptions. "cone" = keep the reach/arc test (fire, bursts).
const STRIKE_TYPE = { W: ["sword"], C: ["clawL", "clawR"], T: ["armR"], G: ["hook"] };
const STRIKE_MOVE = {
  bash: ["shield"],
  charge: ["shield", "body"],
  kick: ["footR"],
  bite: ["jaw"],
  snap: ["jaw", "clawL", "clawR"],
  pounce: ["clawL", "clawR", "jaw"],
  leap: ["clawL", "clawR", "body"],
  knife: ["knife"],
  panic: ["armR"],
  flare: ["cone"],
};
// Blows a shield parry can turn (Elden Ring rules: blades and claws yes; shields, feet, bodies, fire no).
const STRIKE_PARRY = new Set(["sword", "clawL", "clawR", "jaw", "knife", "armR", "hook", "chain"]);
const foeStrikeBy = (e, M) => M.by || STRIKE_MOVE[M.key] || STRIKE_TYPE[e.type] || ["cone"];
const foeHitParryable = (e, M) => (M.parry !== undefined ? !!M.parry : foeStrikeBy(e, M).every((n) => STRIKE_PARRY.has(n)));

const _sv = [new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3()],
  _sm = new T.Matrix4();
// A carried object's long axis in its own frame (once): its meshes' boxes, gathered in the object's space.
function strikeAxis(obj) {
  if (obj.userData.strikeAxis) return obj.userData.strikeAxis;
  obj.updateWorldMatrix(true, true);
  const inv = _sm.copy(obj.matrixWorld).invert(),
    box = new T.Box3(),
    b = new T.Box3();
  obj.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.boundingBox || o.geometry.computeBoundingBox();
    box.union(b.copy(o.geometry.boundingBox).applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
  });
  const size = box.getSize(new T.Vector3()),
    c = box.getCenter(new T.Vector3()),
    ax = size.x > size.y && size.x > size.z ? "x" : size.y > size.z ? "y" : "z",
    a = c.clone(),
    z = c.clone();
  a[ax] = box.min[ax];
  z[ax] = box.max[ax];
  if (Math.abs(a[ax]) > Math.abs(z[ax])) [a[ax], z[ax]] = [z[ax], a[ax]]; // a = the grip end (nearer the hand), b = the tip
  const minor = [size.x, size.y, size.z].sort((p, q) => p - q);
  return (obj.userData.strikeAxis = { a, b: z, r: Math.max(0.035, minor[1] * 0.5), c, half: Math.max(size.x, size.y, size.z) * 0.5 });
}
// A limb from joint j0 through joint j1, carried on past j1 by `ext` m.
function strikeLimb(c, j0, j1, ext, r) {
  if (!c[j0] || !c[j1]) return null;
  const a = c[j0].getWorldPosition(new T.Vector3()),
    b = c[j1].getWorldPosition(new T.Vector3());
  b.addScaledVector(_sv[0].subVectors(b, a).normalize(), ext);
  return { a, b, r };
}
// This frame's volumes, world space (the rig's world matrices must be current).
function foeStrikeVolumes(e, names) {
  const f = e.f,
    c = f.ctrl,
    out = [];
  for (const n of names || ["sword", "shield", "knife", "hook", "clawL", "clawR", "jaw", "footR", "armR", "body"]) {
    let v = null;
    const obj = n === "sword" ? f.foeSword : n === "shield" ? f.foeShield : n === "knife" ? f.foeKnife : n === "hook" ? f.foeHook : null;
    if (obj) {
      const A = strikeAxis(obj);
      if (n === "shield") {
        const p = obj.localToWorld(A.c.clone());
        v = { a: p, b: p.clone(), r: A.half };
      } else v = { a: obj.localToWorld(A.a.clone()), b: obj.localToWorld(A.b.clone()), r: A.r + 0.02 };
    } else if (n === "clawL") v = strikeLimb(c, "forearmL", "handL", 0.16, 0.09);
    else if (n === "knife") v = strikeLimb(c, "forearmL", "handL", 0.2, 0.06);
    else if (n === "chain" && f.foeHook && !f.foeHook.userData.held && c.handR) {
      // The outer part of a let-out chain (past 1.5 m from his fist) sweeps too.
      const a = c.handR.getWorldPosition(new T.Vector3()),
        b = f.foeHook.localToWorld(new T.Vector3()),
        d = a.distanceTo(b);
      if (d > 1.6) v = { a: a.lerp(b, 1.5 / d), b, r: 0.06 };
    } else if (n === "clawR") v = strikeLimb(c, "forearmR", "handR", 0.16, 0.09);
    else if (n === "armR") v = strikeLimb(c, "forearmR", "handR", 0.12, 0.1);
    else if (n === "footR") v = strikeLimb(c, "shinR", "footR", 0.14, 0.09);
    else if (n === "jaw" && c.head) {
      const p = c.head.getWorldPosition(new T.Vector3());
      p.x += Math.sin(e.yaw) * 0.1;
      p.z += Math.cos(e.yaw) * 0.1;
      v = { a: p, b: p.clone(), r: 0.16 };
    } else if (n === "body" && c.hips && c.head) v = { a: c.hips.getWorldPosition(new T.Vector3()), b: c.head.getWorldPosition(new T.Vector3()), r: e.D.r * 0.85 };
    if (v) out.push(Object.assign(v, { name: n }));
  }
  return out;
}
// Called by foesPose right after a foe is posed: keep this frame's and last frame's volumes while it attacks.
function foeStrikeCapture(e) {
  if (e.state !== "attack" || !e.move) {
    e.strike = e.strikePrev = null;
    return;
  }
  const names = foeStrikeBy(e, e.move.M).filter((n) => n !== "cone");
  if (!names.length) return;
  e.f.rig.updateMatrixWorld(true);
  e.strikePrev = e.strike && e.strike.k === e.move.k ? e.strike : null;
  const v = foeStrikeVolumes(e, names);
  e.strike = v.length ? { t: clock, k: e.move.k, v } : null;
}
// Does the move's striking part touch the officer between the last two posed frames? null = not known (use the cone).
function foeStrikeContact(e) {
  const S = e.strike;
  if (!S || clock - S.t > STRIKE.stale || S.k !== e.move.k) return null;
  const P = e.strikePrev && clock - e.strikePrev.t < STRIKE.stale * 2 ? e.strikePrev : S,
    q0 = _sv[2].set(player.x, player.y + STRIKE.bodyLo, player.z),
    q1 = _sv[3].set(player.x, player.y + STRIKE.bodyHi, player.z);
  for (let i = 0; i < S.v.length; i++) {
    const v = S.v[i],
      w = P.v.find((x) => x.name === v.name) || v;
    for (let s = 0; s <= STRIKE.sub; s++) {
      const u = s / STRIKE.sub,
        a = _sv[0].lerpVectors(w.a, v.a, u),
        b = _sv[1].lerpVectors(w.b, v.b, u);
      if (segSegDistance(a, b, q0, q1) < v.r + STRIKE.bodyR) return v.name;
    }
  }
  return false;
}
