/* Zone 1, "The Gatehouse Descent" (0.46.0): the greybox crawl from the gatehouse to Iven's stair.
   Layout: Astra's tables (Claude project files zone1/), built by production/environments/zone1/zone1_layout.py
   into ZONE1 (zone1-layout.js) with the review fixes A-D Reid approved. Plan space: X east, Y south (away from
   the chapel), Z up, origin at the south edge of the top landing; game x = X, z = 19.7 + Y, y = 3.42 + Z.
   This file: walk surfaces (plates, straight stairs, the spiral), collision against walls and doors, the camera
   against walls and ceilings, the greybox meshes, room visibility, and the doors' state.
   Interactions, pickups and markers are in zone-interact.js. */
const ZONE = { oy: 19.7, oz: 3.42, open: new Set(), dyn: new Set(), room: 0, fallV: 0, inside: false, rooms: {}, blockers: [] };
const zgz = (Y) => Y + ZONE.oy,
  zgy = (Z) => Z + ZONE.oz;
const ZONE_BREAK_SPEED = 3.2; // m/s: a foe faster than this bursts through a breakable instead of stopping

// ---- walk surfaces ----
function zoneStairZ(s, d, smooth) {
  const [, , , , , , z0, z1, , lead, fl, ris, rest] = s;
  const dz = (z1 - z0) / (fl * ris);
  let d0 = lead,
    k = 0;
  for (let f = 0; f < fl; f++) {
    const d1 = d0 + ris * 0.48;
    if (d <= d0) return z0 + k * dz;
    if (d <= d1) {
      const t = (d - d0) / 0.48;
      return z0 + (k + Math.min(ris, smooth ? t : Math.floor(t) + 1)) * dz;
    }
    k += ris;
    d0 = d1 + rest;
  }
  return z0 + k * dz;
}
for (const s of ZONE1.stairs) {
  const [, , ax, ay, bx, by, , , w] = s;
  s.rect = ax === bx ? [ax - w / 2, ax + w / 2, Math.min(ay, by), Math.max(ay, by)] : [Math.min(ax, bx), Math.max(ax, bx), ay - w / 2, ay + w / 2];
  s.len = Math.hypot(bx - ax, by - ay);
  s.u = [(bx - ax) / s.len, (by - ay) / s.len];
}
const zIn = (r, x, y) => x >= r[0] - 1e-6 && x <= r[1] + 1e-6 && y >= r[2] - 1e-6 && y <= r[3] + 1e-6;
function zoneSpiralZ(s, smooth) {
  const S = ZONE1.spiral;
  if (s <= S.flights[0][0]) return S.top;
  for (const [a, b, top] of S.flights) {
    if (s < a) return top;
    if (s <= b) {
      const t = (s - a) / 0.48;
      return top - 0.19 * (smooth ? t : Math.min(18, Math.floor(t) + 1));
    }
  }
  return S.flights[S.flights.length - 1][3];
}
// Every walk surface at plan (X, Y): [{ Z, room }].
function zoneSurfaces(X, Y, smooth = false) {
  const out = [];
  ZONE1.plates.forEach(([room, Z, x0, x1, y0, y1], i) => {
    if (X >= x0 && X <= x1 && Y >= y0 && Y <= y1) out.push({ Z, room, plate: i });
  });
  for (const k of ZONE.dyn) {
    const [room, Z, ...r] = ZONE1.dyn[k];
    if (zIn(r, X, Y)) out.push({ Z, room });
  }
  for (const s of ZONE1.stairs)
    if (zIn(s.rect, X, Y)) out.push({ Z: zoneStairZ(s, (X - s[2]) * s.u[0] + (Y - s[3]) * s.u[1], smooth), room: s[1], stair: s[0] });
  const S = ZONE1.spiral,
    r = Math.hypot(X - S.c[0], Y - S.c[1]);
  if (r >= S.r0 && r <= S.r1) {
    const th = (Math.atan2(X - S.c[0], Y - S.c[1]) + Math.PI * 2) % (Math.PI * 2);
    for (const t of [th, th + Math.PI * 2, th - Math.PI * 2]) {
      const s = t * S.walk;
      if (s >= -2 && s <= S.end + 2) out.push({ Z: zoneSpiralZ(Math.min(Math.max(s, 0), S.end), smooth), room: S.room, stair: "spiral" });
    }
  }
  return out;
}
// The floor under (X, Y) for a body at Zref: the highest surface at most a step above, else the lowest.
function zonePick(X, Y, Zref, smooth = false) {
  const all = zoneSurfaces(X, Y, smooth);
  if (!all.length) return null;
  let best = null;
  for (const s of all) if (s.Z <= Zref + 0.6 && (!best || s.Z > best.Z)) best = s;
  if (!best) for (const s of all) if (!best || s.Z < best.Z) best = s;
  return best;
}
function zoneFloor(x, z, yRef, smooth) {
  const s = zonePick(x, z - ZONE.oy, yRef - ZONE.oz, smooth);
  return s ? zgy(s.Z) : yRef;
}

// ---- walls, the spiral's well, and doors as blockers ----
// Static walls: [X0, Y0, X1, Y1, Zbase, height, room, fixed].
const zoneSegs = ZONE1.walls.map(([a, b, c, d, z, h]) => ({ a, b, c, d, z0: z, z1: z + h }));
{
  const S = ZONE1.spiral,
    n = 64,
    gap = Math.asin((S.neck[1] - S.neck[0]) / 2 / S.r1) + 0.02;
  for (let i = 0; i < n; i++) {
    const t0 = (i / n) * Math.PI * 2,
      t1 = ((i + 1) / n) * Math.PI * 2,
      P = (r, t) => [S.c[0] + r * Math.sin(t), S.c[1] + r * Math.cos(t)];
    const [a, b] = P(S.r0, t0), [c, d] = P(S.r0, t1);
    zoneSegs.push({ a, b, c, d, z0: -7, z1: 8.2, well: true }); // the parapet round the open core
    const mid = (t0 + t1) / 2;
    if (mid < gap || mid > Math.PI * 2 - gap) continue; // the neck at the south, top and bottom
    const [e, f] = P(S.r1, t0), [g, h] = P(S.r1, t1);
    zoneSegs.push({ a: e, b: f, c: g, d: h, z0: -7, z1: 11.1, outer: true });
  }
}
// Props that block (0.48.0 art pass: tables, columns, barricades, coffins...): four short walls each, their own height.
for (const [x0, x1, y0, y1, Z, h] of ZONE1.blocks || [])
  for (const [a, b, c, d] of [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]]) zoneSegs.push({ a, b, c, d, z0: Z - 0.2, z1: Z + h, prop: true });
// Which way an opening's wall runs: the static walls stop either side of it, so look for wall ends there.
function zoneOpeningAxis(X, Y, Z, w) {
  const onWall = (x, y) =>
    zoneSegs.some((s) => !s.well && !s.outer && s.z0 <= Z + 0.5 && s.z1 >= Z + 0.5 &&
      Math.hypot(x - Math.max(Math.min(x, Math.max(s.a, s.c)), Math.min(s.a, s.c)), y - Math.max(Math.min(y, Math.max(s.b, s.d)), Math.min(s.b, s.d))) < 0.08);
  const e = w / 2 + 0.15;
  const xs = onWall(X - e, Y) + onWall(X + e, Y), ys = onWall(X, Y - e) + onWall(X, Y + e);
  return ys > xs ? "y" : "x";
}
const ZONE_BLOCKS = { door: 1, lever: 1, torch: 1, illusory: 1, water: 1, rope: 1, locked: 1, oneway: 1, portcullis: 1 };
for (const [id, , , X, Y, Z, w, h, type, ctl] of ZONE1.openings) {
  if (!ZONE_BLOCKS[type]) continue;
  const along = zoneOpeningAxis(X, Y, Z, w);
  const seg = along === "y" ? { a: X, b: Y - w / 2, c: X, d: Y + w / 2 } : { a: X - w / 2, b: Y, c: X + w / 2, d: Y };
  ZONE.blockers.push(Object.assign(seg, { id, type, ctl, w, h, Z, along, z0: Z - 0.2, z1: Z + h, t: 0 }));
}
// The cistern gallery's gap (P5): rails across both banks until the column seats.
for (const X of [16, 22]) ZONE.blockers.push({ id: "P5", type: "guard", a: X, b: 48, c: X, d: 52, z0: -0.2, z1: 1.2, Z: 0, w: 4, h: 1.2, along: "y", t: 0 });
const zoneBlocking = (b) => !ZONE.open.has(b.id);

function zoneSegsFor(Zfeet) {
  const lo = Zfeet + 0.3,
    hi = Zfeet + 1.7;
  const out = [];
  for (const s of zoneSegs) if (s.z1 > lo && s.z0 < hi) out.push(s);
  for (const b of ZONE.blockers) if (zoneBlocking(b) && b.z1 > lo && b.z0 < hi) out.push(b);
  return out;
}
function zonePushOut(X, Y, segs, R) {
  for (let it = 0; it < 3; it++) {
    let moved = false;
    for (const s of segs) {
      const dx = s.c - s.a,
        dy = s.d - s.b,
        L2 = dx * dx + dy * dy || 1e-9;
      const t = Math.max(0, Math.min(1, ((X - s.a) * dx + (Y - s.b) * dy) / L2));
      const px = s.a + dx * t,
        py = s.b + dy * t,
        ex = X - px,
        ey = Y - py,
        d = Math.hypot(ex, ey);
      if (d < R) {
        const k = d > 1e-6 ? (R - d) / d : 0;
        X += ex * k;
        Y += ey * k;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return [X, Y];
}
function zoneCrosses(x0, y0, x1, y1, segs) {
  const dx = x1 - x0, dy = y1 - y0;
  for (const s of segs) {
    const ex = s.c - s.a, ey = s.d - s.b, den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-12) continue;
    const t = ((s.a - x0) * ey - (s.b - y0) * ex) / den, u = ((s.a - x0) * dy - (s.b - y0) * dx) / den;
    if (t > 1e-6 && t < 1 - 1e-6 && u > 0 && u < 1) return true;
  }
  return false;
}
// blockMove for a body in the zone (collision.js hands over south of ZONE_EDGE).
function zoneBlock(p, delta) {
  const R = 0.42,
    Zc = p.y - ZONE.oz,
    segs = zoneSegsFor(Zc);
  let hit = null;
  const fast = p !== player && Math.hypot(delta.x, delta.z) / Math.max(ZONE.dt || 1 / 60, 1e-3) > ZONE_BREAK_SPEED;
  const tryAt = (dx, dz) => {
    let [X, Y] = zonePushOut(p.x + dx, p.z - ZONE.oy + dz, segs, R);
    for (const ob of obstacles) {
      if (ob.length > 3 && Math.abs(ob[3] - p.y) > 1.5) continue;
      // 0.54.0: a breakable gives way to the officer (any contact, as in the arena) and to a body moving fast
      // (a foe knocked back or lunging); a walking foe is stopped by it (zone-breakables.js).
      if (ob.brk && !ob.brk.broken && (p === player || fast)) {
        if (Math.hypot(X - ob[0], Y - (ob[1] - ZONE.oy)) < ob[2] + 0.24) hit = ob.brk;
        continue;
      }
      const ox = ob[0], oz = ob[1] - ZONE.oy, r = ob[2] + 0.24;
      const ex = X - ox, ey = Y - oz, d = Math.hypot(ex, ey);
      if (d < r && d > 1e-3) [X, Y] = [ox + (ex / d) * r, oz + (ey / d) * r];
    }
    // 0.52.0: on a stair the body rides the smooth pitch line, as on the chapel stair; the feet find the treads
    // (officer-anim.js officerStairs). Riding the tread tops jumped him 0.19 m a step and the legs shook.
    const s = zonePick(X, Y, Zc, true);
    if (!s || s.Z - Zc > 0.55 || Zc - s.Z > 2.2) return null;
    if (zoneCrosses(p.x, p.z - ZONE.oy, X, Y, segs)) return null; // never through a wall on a long step
    return [X, Y, s.Z];
  };
  const r = tryAt(delta.x, delta.z) || tryAt(delta.x, 0) || tryAt(0, delta.z) || [p.x, p.z - ZONE.oy, Zc];
  let Z = r[2];
  if (p === player && Z < Zc - 0.3) {
    // A drop (the 1.90 m lip in the armoury): fall instead of snapping down.
    ZONE.fallV += 9.8 * ZONE.dt;
    Z = Math.max(Z, Zc - ZONE.fallV * ZONE.dt);
  } else if (p === player) ZONE.fallV = 0;
  p.set(r[0], zgy(Z), zgz(r[1]));
  if (hit && typeof bodyBreaks === "function") bodyBreaks(hit, p, delta);
}
// A breakable's piece in flight kept inside the room: pushed out of the walls at its height (breakables.js).
function zonePieceClamp(pos, R) {
  const segs = zoneSegsFor(pos.y - ZONE.oz - 0.5);
  const [X, Y] = zonePushOut(pos.x, pos.z - ZONE.oy, segs, R);
  return [X, Y + ZONE.oy];
}
// Height of a plate's vault (zone1_layout.py VAULTS: segmental barrel across the short span, or flat) at plan X, Y.
function zoneVaultH(v, X, Y) {
  if (!v || v.rise <= 0) return v ? v.spring : 99;
  const u = (v.axis === "x" ? Y : X) - v.c, hs = v.span / 2, r = v.rise, R = (hs * hs + r * r) / (2 * r);
  return v.spring + Math.sqrt(Math.max(R * R - u * u, 0)) - (R - r);
}
// Camera: pulled in front of walls between it and the officer, and kept under the room's ceiling.
function zoneCamera(focus, desired) {
  const fx = focus.x, fy = focus.z - ZONE.oy, Zf = player.y - ZONE.oz;
  const dx = desired.x - fx, dy = desired.z - ZONE.oy - fy, len = Math.hypot(dx, dy) || 1e-6;
  let tMin = 1;
  const camZ = desired.y - ZONE.oz;
  for (const s of zoneSegs.concat(ZONE.blockers.filter(zoneBlocking))) {
    if (s.well || s.z1 < Math.min(Zf + 0.5, camZ) || s.z0 > Math.max(Zf + 1.8, camZ)) continue;
    const ex = s.c - s.a, ey = s.d - s.b, den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((s.a - fx) * ey - (s.b - fy) * ex) / den,
      u = ((s.a - fx) * dy - (s.b - fy) * dx) / den;
    if (t > 0 && t < tMin && u >= -0.02 && u <= 1.02) tMin = t;
  }
  if (tMin < 1) {
    const k = Math.max(0.1, tMin - 0.35 / len);
    desired.x = fx + dx * k;
    desired.z = fy + ZONE.oy + dy * k;
  }
  // 0.55.7: the ceiling comes from the floor under the camera at the camera's own height. It used to be picked
  // at his feet' height, so going down a stair the flight behind him (above his feet) was skipped, the floor
  // under that flight set the ceiling, and the camera was pushed down under the stair (Reid's playtest).
  const s = zonePick(desired.x, desired.z - ZONE.oy, Math.max(Zf, camZ - 0.3));
  if (s) {
    let top = zgy(s.Z) + (s.stair ? 4.2 : (ZONE1.rooms[s.room] || {}).clear || 5.6);
    if (s.plate !== undefined && ZONE1.vaults) top = Math.min(top, zgy(zoneVaultH(ZONE1.vaults[s.plate], desired.x, desired.z - ZONE.oy))); // the art pass's vaults
    // a ceiling below his own head belongs to a floor under him (the spiral's open well, a lower flight): not ours
    if (top > Zf + ZONE.oz + 2.2) desired.y = Math.min(desired.y, top - 0.35);
  }
  // 0.52.0: never under a stair or a landing (Reid: the camera clipped under stairs at the right angles). The
  // floor at the camera's spot only capped the ceiling; a stair rising beside or behind him could swallow it.
  // A walking surface just over the camera (within 1.6 m) and near his own level lifts it clear; one well above
  // him (a flight overhead) brings it in toward him instead, to the first spot that clears.
  const under = (x, z, y) => {
    let lift = -Infinity;
    for (const f of zoneSurfaces(x, z - ZONE.oy, false)) if (f.Z > y - ZONE.oz - 0.4 && f.Z < y - ZONE.oz + 1.6) lift = Math.max(lift, f.Z);
    return lift;
  };
  const lift = under(desired.x, desired.z, desired.y);
  if (lift === -Infinity) return;
  if (lift < Zf + 1.2) desired.y = Math.max(desired.y, zgy(lift) + 0.4); // a stair or step beside or behind him: over it
  else
    for (let k = 0.9; k >= 0.1; k -= 0.1) {
      // a flight overhead: come in toward him until clear of its underside
      const x = focus.x + (desired.x - focus.x) * k, z = focus.z + (desired.z - focus.z) * k, y = focus.y + (desired.y - focus.y) * k;
      if (under(x, z, y) === -Infinity) return desired.set(x, y, z);
    }
}

// ---- greybox meshes ----
const zoneGrid = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#9a9a9a";
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = "rgba(0,0,0,0.22)";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(64, 0);
  g.lineTo(64, 128);
  g.moveTo(0, 64);
  g.lineTo(128, 64);
  g.stroke();
  g.strokeStyle = "rgba(0,0,0,0.5)";
  g.lineWidth = 3;
  g.strokeRect(0, 0, 128, 128);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  if ("colorSpace" in t) t.colorSpace = T.SRGBColorSpace;
  return t;
})();
const zoneMat = new T.MeshStandardMaterial({ map: zoneGrid, vertexColors: true, roughness: 0.92, metalness: 0 });
function zoneBuilder() {
  return { p: [], n: [], uv: [], c: [] };
}
// A box in game space: centre, size, yaw, colour. UVs are metres / 2, so the texture draws a 2 m grid.
function zoneBox(B, cx, cy, cz, sx, sy, sz, yaw, col) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const P = (x, y, z) => [cx + x * cs + z * sn, cy + y, cz - x * sn + z * cs];
  const N = (x, y, z) => [x * cs + z * sn, y, -x * sn + z * cs];
  const hx = sx / 2, hy = sy / 2, hz = sz / 2;
  const faces = [
    [[1, 0, 0], [hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz], sz, sy],
    [[-1, 0, 0], [-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz], sz, sy],
    [[0, 1, 0], [-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz], sx, sz],
    [[0, -1, 0], [-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz], sx, sz],
    [[0, 0, 1], [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz], sx, sy],
    [[0, 0, -1], [hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz], sx, sy],
  ];
  for (const [n, a, b, c, d, w, h] of faces) {
    const v = [a, b, c, d].map((q) => P(...q)), nn = N(...n);
    const u = [[0, 0], [w / 2, 0], [w / 2, h / 2], [0, h / 2]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      B.p.push(...v[i]);
      B.n.push(...nn);
      B.uv.push(...u[i]);
      B.c.push(...col);
    }
  }
}
// A solid annular sector round centre c (plan X, Y): radii r0..r1, angles a0..a1 (from +Y toward +X), Z lo..hi.
function zoneSector(B, c, r0, r1, a0, a1, lo, hi, col) {
  const n = Math.max(1, Math.ceil((a1 - a0) / 0.08));
  const P = (r, a, Z) => [c[0] + r * Math.sin(a), zgy(Z), zgz(c[1] + r * Math.cos(a))];
  const quad = (v, nn, w, h) => {
    const u = [[0, 0], [w / 2, 0], [w / 2, h / 2], [0, h / 2]];
    for (const i of [0, 2, 1, 0, 3, 2]) {
      B.p.push(...v[i]);
      B.n.push(...nn);
      B.uv.push(...u[i]);
      B.c.push(...col);
    }
  };
  for (let i = 0; i < n; i++) {
    const t0 = a0 + ((a1 - a0) * i) / n, t1 = a0 + ((a1 - a0) * (i + 1)) / n, tm = (t0 + t1) / 2;
    const out = [Math.sin(tm), 0, Math.cos(tm)], w = (r1 - r0), arc = r1 * (t1 - t0);
    quad([P(r0, t1, hi), P(r1, t1, hi), P(r1, t0, hi), P(r0, t0, hi)], [0, 1, 0], w, arc); // top
    quad([P(r0, t0, lo), P(r1, t0, lo), P(r1, t1, lo), P(r0, t1, lo)], [0, -1, 0], w, arc); // bottom
    quad([P(r1, t0, lo), P(r1, t0, hi), P(r1, t1, hi), P(r1, t1, lo)], out, arc, hi - lo); // outer face
    quad([P(r0, t1, lo), P(r0, t1, hi), P(r0, t0, hi), P(r0, t0, lo)], out.map((v) => -v), arc, hi - lo); // inner face
  }
  const end = (t, sgn) => {
    const nn = [-Math.cos(t) * sgn, 0, Math.sin(t) * sgn];
    const v = sgn > 0 ? [P(r0, t, lo), P(r0, t, hi), P(r1, t, hi), P(r1, t, lo)] : [P(r1, t, lo), P(r1, t, hi), P(r0, t, hi), P(r0, t, lo)];
    quad(v, nn, r1 - r0, hi - lo);
  };
  end(a0, 1);
  end(a1, -1);
}
function zoneMesh(B, parent) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(B.p, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(B.n, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(B.uv, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(B.c, 3));
  const m = new T.Mesh(g, zoneMat);
  m.userData.greybox = true; // hidden when the room's baked art arrives (zone-model.js)
  m.receiveShadow = true;
  m.castShadow = false;
  parent.add(m);
  return m;
}
const zoneRoot = new T.Group();
scene.add(zoneRoot);
function zoneTint(room, k) {
  const c = new T.Color((ZONE1.rooms[room] || {}).tint || 0x999999);
  const g = new T.Color(0x8e8a84).lerp(c, 0.35).multiplyScalar(k);
  return [g.r, g.g, g.b];
}
{
  const B = {};
  const of = (room) => (B[room] = B[room] || zoneBuilder());
  const slab = 0.36;
  for (const [room, Z, x0, x1, y0, y1] of ZONE1.plates) {
    if (room === 10) continue; // the existing landing: the chapel draws it
    // The spiral's neck plates sit a hair under the landing sectors they overlap, so the two never fight.
    const under = room === ZONE1.spiral.room && y1 - y0 <= 2.01 ? 0.03 : 0;
    zoneBox(of(room), (x0 + x1) / 2, zgy(Z) - slab / 2 - under, zgz((y0 + y1) / 2), x1 - x0, slab, y1 - y0, 0, zoneTint(room, 1));
    // Roofs (0.46.1, Reid): a ceiling slab at the room's clear height.
    const clear = ZONE1.rooms[room].clear;
    zoneBox(of(room), (x0 + x1) / 2, zgy(Z + clear) + 0.15, zgz((y0 + y1) / 2), x1 - x0, 0.3, y1 - y0, 0, zoneTint(room, 0.55));
  }
  for (const s of ZONE1.stairs) {
    if (s[1] === 10) continue;
    const [, room, ax, ay, , , z0, z1, w] = s;
    const yaw = Math.atan2(s.u[0], s.u[1]);
    for (let d = 0; d < s.len - 1e-6; d += 0.48) {
      const step = Math.min(0.48, s.len - d), Z = zoneStairZ(s, d + step / 2), lo = Math.min(z0, z1) - slab;
      const cx = ax + s.u[0] * (d + step / 2), cy = ay + s.u[1] * (d + step / 2);
      zoneBox(of(room), cx, zgy((Z + Math.max(lo, Z - 1.2)) / 2), zgz(cy), w, Z - Math.max(lo, Z - 1.2), step, yaw, zoneTint(room, 1.05));
      zoneBox(of(room), cx, zgy(Z + 4.2) + 0.15, zgz(cy), w, 0.3, step + 0.01, yaw, zoneTint(room, 0.55)); // the stair's soffit
    }
  }
  {
    // The spiral as true annular sectors (0.46.1): one solid per tread, landings in short pieces, the core's
    // parapet and the outer wall as curved bands, so nothing overlaps (the 0.46.0 boxes overlapped and flickered).
    const S = ZONE1.spiral, room = S.room, Bs = of(room);
    const pieces = [];
    let s0 = 0;
    for (const [a, b, top] of S.flights) {
      for (let x = s0; x < a - 1e-6; x += 0.4) pieces.push([x, Math.min(a, x + 0.4)]);
      for (let k = 0; k < 18; k++) pieces.push([a + k * 0.48, a + (k + 1) * 0.48]);
      s0 = b;
    }
    for (let x = s0; x < S.end - 1e-6; x += 0.4) pieces.push([x, Math.min(S.end, x + 0.4)]);
    // the doubled south landings: past the ends by the landing width (Astra S1)
    pieces.unshift([-1.963, 0]);
    pieces.push([S.end, S.end + 1.963]);
    const gap = Math.asin((S.neck[1] - S.neck[0]) / 2 / S.r1) + 0.02;
    for (const [p0, p1] of pieces) {
      const Z = zoneSpiralZ(Math.min(Math.max((p0 + p1) / 2, 0), S.end)), a0 = p0 / S.walk, a1 = p1 / S.walk;
      zoneSector(Bs, S.c, S.r0, S.r1, a0, a1, Z - 0.45, Z, zoneTint(room, 1.05));
      zoneSector(Bs, S.c, S.r0 - 0.25, S.r0, a0, a1, Z - 0.45, Z + 1.2, zoneTint(room, 0.8)); // parapet
      zoneSector(Bs, S.c, S.r0 - 0.25, S.r1 + 0.6, a0, a1, Z + 4.2, Z + 4.56, zoneTint(room, 0.6)); // soffit
      const mid = ((a0 + a1) / 2 + Math.PI * 4) % (Math.PI * 2);
      if (mid > gap && mid < Math.PI * 2 - gap) zoneSector(Bs, S.c, S.r1, S.r1 + 0.6, a0, a1, Z - 0.45, Z + 4.2, zoneTint(room, 0.72));
    }
    // the neck's walls over the outer gap, above the two landings' doorways
    for (const Z of [S.top, S.flights[S.flights.length - 1][3]])
      zoneSector(Bs, S.c, S.r1, S.r1 + 0.6, -gap, gap, Z + 4.0, Z + 4.56, zoneTint(room, 0.72));
  }
  let wi = 0;
  for (const [x0, y0, x1, y1, Z, h, room, fixed] of ZONE1.walls) {
    if (fixed) continue;
    const th = 0.6 + (wi++ % 4) * 0.012; // overlapping wall ends: slightly different faces, no z-fighting
    const L = Math.hypot(x1 - x0, y1 - y0);
    zoneBox(of(room), (x0 + x1) / 2, zgy(Z + h / 2 - 0.36), zgz((y0 + y1) / 2), L + th, h + 0.36 + (wi % 4) * 0.01, th, Math.atan2(x1 - x0, y1 - y0) + Math.PI / 2, zoneTint(room, 0.72));
  }
  for (const room in B) {
    const g = new T.Group();
    zoneRoot.add(g);
    zoneMesh(B[room], g);
    ZONE.rooms[room] = g;
  }
}
// Doors, gates and rails: their own meshes, opened by zone-interact.js (state in ZONE.open).
const zoneDoorMat = {
  door: new T.MeshStandardMaterial({ color: 0x5a3d26, roughness: 0.8 }),
  gate: new T.MeshStandardMaterial({ color: 0x3a3a40, roughness: 0.5, metalness: 0.6 }),
  illusory: new T.MeshStandardMaterial({ color: 0x8a8478, roughness: 0.95 }),
  guard: new T.MeshStandardMaterial({ color: 0x6b5d4a, roughness: 0.8 }),
};
for (const b of ZONE.blockers) {
  const mat = b.type === "door" || b.type === "locked" ? zoneDoorMat.door : b.type === "illusory" ? zoneDoorMat.illusory : b.type === "guard" ? zoneDoorMat.guard : zoneDoorMat.gate;
  const m = new T.Mesh(new T.BoxGeometry(b.along === "y" ? 0.25 : b.w, b.h, b.along === "y" ? b.w : 0.25), mat);
  m.position.set((b.a + b.c) / 2, zgy(b.Z + b.h / 2), zgz((b.b + b.d) / 2));
  m.castShadow = true;
  zoneRoot.add(m);
  b.mesh = m;
  b.home = m.position.clone();
}
function zoneOpen(id, quiet) {
  if (ZONE.open.has(id)) return;
  ZONE.open.add(id);
  if (!quiet && typeof sound === "function" && audioCtx) sound(110, 0.9, "sawtooth", 0.025, 70);
}
function zoneClose(id) {
  ZONE.open.delete(id);
}
// The room a point stands in (plan), for visibility and the place name.
function zoneRoomAt(x, z, y) {
  const s = zonePick(x, z - ZONE.oy, y - ZONE.oz);
  return s ? s.room : 0;
}
const zoneLinks = {};
for (const [, a, b] of ZONE1.openings) {
  (zoneLinks[a] = zoneLinks[a] || new Set()).add(b);
  (zoneLinks[b] = zoneLinks[b] || new Set()).add(a);
}
// Room 7's alcove fire and the stair links: rooms that share a stair are linked too.
const zoneHemi = new T.HemisphereLight(0xb9c3d4, 0x2b2622, 0);
scene.add(zoneHemi);
function zoneUpdate(dt) {
  ZONE.dt = dt;
  ZONE.inside = player.z > ZONE_EDGE;
  const room = ZONE.inside ? zoneRoomAt(player.x, player.z, player.y) || ZONE.room : 10;
  if (room !== ZONE.room) ZONE.room = room;
  const show = new Set([room, ...(zoneLinks[room] || [])]);
  if (!ZONE.inside) show.add(9);
  for (const r in ZONE.rooms) ZONE.rooms[r].visible = show.has(Number(r));
  zoneHemi.intensity = ZONE.inside ? ZONE_LOOK.ambient : 0;
  for (const b of ZONE.blockers) {
    const want = zoneBlocking(b) ? 0 : 1;
    b.t += Math.sign(want - b.t) * Math.min(Math.abs(want - b.t), dt / (b.type === "illusory" ? 0.25 : 1.1));
    if (b.type === "illusory" || b.type === "guard") b.mesh.visible = b.t < 0.99;
    else b.mesh.position.y = b.home.y + b.t * (b.h - 0.25);
  }
}
const ZONE_LOOK = { ambient: 0.8 }; // greybox readability; real rooms are dark and baked (0.47.0+)
function zonePlace() {
  return ((ZONE1.rooms[ZONE.room] || {}).name || "Gatehouse stair").toUpperCase();
}
