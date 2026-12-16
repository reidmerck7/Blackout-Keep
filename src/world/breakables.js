/* Breakable props (0.29.0, Reid: "break on collision with me or Iven, or our attacks").
   A breakable is a placed hero prop (chapel-hero-props.js) plus its collision circles in `obstacles`.
   It breaks when blockMove pushes the officer or Iven into it (collision.js), when an officer swing's hit
   window reaches it (simulation.js), and when Iven's clapper, landings or the Falling sky wave reach it
   (bellkeeper.js, iven-skyfall.js). Broken, the prop hides, its circles leave `obstacles`, and its pieces
   fly with a cheap hand-rolled physics step: gravity, floor bounce and friction, and on the floor each piece
   eases onto its flattest face. Once all of a prop's pieces rest they are merged into one static mesh per
   material, so a broken prop draws no more than a whole one. reset() (checkpoint.js) puts everything back.

   Pieces come from the model itself, once per prop type: the Blender furniture is built from separate
   boards and bars, so each connected part (vertices welded by position) is a piece; long parts are cut
   into lengths of at most BREAK.maxLen, crumbs merge into their nearest piece, and at most BREAK.maxPieces. */
const BREAK = {
  maxLen: 0.72, // m: longer boards are cut
  minSize: 0.1, // m: parts smaller than this join their nearest piece (chain links, nails)
  minSizeOf: { skull: 0.03, pot_a: 0.04, pot_b: 0.04, stubs: 0.015 }, // small set dressing (0.33.0) keeps its shards
  maxPieces: 16,
  gravity: 9.8,
  bounce: 0.28,
  friction: 7, // 1/s on the floor (horizontal speed)
  spinDrag: 6, // 1/s on the floor
  flatten: 9, // 1/s: how fast a piece on the floor turns onto its flattest face
  restSpeed: 0.12,
  maxFlight: 5, // s: pieces are put to rest after this whatever they are doing
};
const breakables = [];
const breakTemplates = {};
const breakFx = { dust: null, splinters: null };

// Register a placed prop. circles: [x, z, r] entries (pushed into obstacles here).
// kind: "wood" | "iron" | "bone" | "clay" | "wax" (dust, splinters and sound).
function breakable(g, file, node, circles, kind = "wood") {
  const b = { g, node, circles, kind, broken: false, pieces: [], merged: [], template: null };
  for (const c of circles) {
    c.brk = b;
    obstacles.push(c);
  }
  heroPropFiles[file].then((model) => {
    b.template = breakTemplates[node] || (breakTemplates[node] = buildBreakTemplate(model.getObjectByName(node)));
  });
  breakables.push(b);
  return b;
}

// ---- cutting a model into pieces (once per prop type) ----
function buildBreakTemplate(root) {
  root.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(root.matrixWorld).invert();
  const meshes = [];
  root.traverse((o) => o.isMesh && meshes.push(o));
  // Every triangle with its node-space corners; vertices welded by position (1 mm) across materials.
  const tris = [],
    keyId = new Map(),
    parent = [];
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  const P = [];
  meshes.forEach((m, mi) => {
    const mat = new T.Matrix4().multiplyMatrices(inv, m.matrixWorld),
      geo = m.geometry,
      pos = geo.attributes.position,
      idx = geo.index,
      ids = [];
    for (let i = 0; i < pos.count; i++) {
      const v = new T.Vector3().fromBufferAttribute(pos, i).applyMatrix4(mat);
      const k = `${Math.round(v.x * 1000)},${Math.round(v.y * 1000)},${Math.round(v.z * 1000)}`;
      let id = keyId.get(k);
      if (id === undefined) {
        id = P.length;
        keyId.set(k, id);
        P.push(v);
        parent.push(id);
      }
      ids.push(id);
    }
    const n = idx ? idx.count : pos.count;
    for (let t = 0; t < n; t += 3) {
      const a = idx ? idx.getX(t) : t,
        b = idx ? idx.getX(t + 1) : t + 1,
        c = idx ? idx.getX(t + 2) : t + 2;
      const A = find(ids[a]), B = find(ids[b]), C = find(ids[c]);
      parent[B] = A;
      parent[find(C)] = A;
      tris.push({ mi, a, b, c, w: ids[a], w2: ids[b], w3: ids[c] });
    }
  });
  // Connected parts.
  const parts = new Map();
  for (const t of tris) {
    const r = find(t.w);
    if (!parts.has(r)) parts.set(r, []);
    parts.get(r).push(t);
  }
  const centroid = (t) => P[t.w].clone().add(P[t.w2]).add(P[t.w3]).multiplyScalar(1 / 3);
  const boxOf = (list) => {
    const bb = new T.Box3();
    for (const t of list) bb.expandByPoint(centroid(t));
    return bb;
  };
  // Cut long parts along their longest axis.
  let pieces = [];
  for (const list of parts.values()) {
    const bb = boxOf(list),
      size = bb.getSize(new T.Vector3()),
      axis = size.x >= size.y && size.x >= size.z ? "x" : size.y >= size.z ? "y" : "z",
      len = size[axis],
      n = Math.ceil(len / BREAK.maxLen);
    if (n <= 1) {
      pieces.push(list);
      continue;
    }
    const bins = Array.from({ length: n }, () => []);
    for (const t of list) {
      const c = centroid(t)[axis];
      bins[Math.min(n - 1, Math.floor(((c - bb.min[axis]) / (len + 1e-6)) * n))].push(t);
    }
    for (const b of bins) if (b.length) pieces.push(b);
  }
  // Crumbs join their nearest piece; then the smallest join theirs until there are few enough.
  const info = (list) => {
    const bb = boxOf(list);
    return { list, bb, c: bb.getCenter(new T.Vector3()), s: bb.getSize(new T.Vector3()).length() };
  };
  pieces = pieces.map(info);
  const absorb = (i) => {
    const p = pieces[i];
    let best = -1,
      bd = Infinity;
    pieces.forEach((q, j) => {
      if (j === i) return;
      const d = q.c.distanceTo(p.c);
      if (d < bd) (bd = d), (best = j);
    });
    if (best < 0) return false;
    pieces[best] = info(pieces[best].list.concat(p.list));
    pieces.splice(i, 1);
    return true;
  };
  for (let i = pieces.length - 1; i >= 0; i--) if (pieces.length > 1 && pieces[i].s < (BREAK.minSizeOf[root.name] ?? BREAK.minSize)) absorb(i);
  while (pieces.length > BREAK.maxPieces) {
    let si = 0;
    pieces.forEach((p, i) => p.s < pieces[si].s && (si = i));
    absorb(si);
  }
  // Each piece: per-material non-indexed geometry around its own centre, and its half size.
  return pieces.map(({ list }) => {
    const bb = new T.Box3(),
      byMat = new Map();
    for (const t of list) {
      if (!byMat.has(t.mi)) byMat.set(t.mi, []);
      byMat.get(t.mi).push(t);
    }
    const raw = [];
    for (const [mi, ts] of byMat) {
      const m = meshes[mi],
        mat = new T.Matrix4().multiplyMatrices(inv, m.matrixWorld),
        nmat = new T.Matrix3().getNormalMatrix(mat),
        src = m.geometry.attributes,
        pos = new Float32Array(ts.length * 9),
        nor = new Float32Array(ts.length * 9),
        uv = src.uv ? new Float32Array(ts.length * 6) : null,
        v = new T.Vector3();
      ts.forEach((t, k) =>
        [t.a, t.b, t.c].forEach((vi, j) => {
          const o = k * 3 + j;
          v.fromBufferAttribute(src.position, vi).applyMatrix4(mat).toArray(pos, o * 3);
          bb.expandByPoint(v);
          if (src.normal) v.fromBufferAttribute(src.normal, vi).applyMatrix3(nmat).normalize().toArray(nor, o * 3);
          if (uv) uv.set([src.uv.getX(vi), src.uv.getY(vi)], o * 2);
        }),
      );
      raw.push({ pos, nor, uv, material: m.material });
    }
    const center = bb.getCenter(new T.Vector3()),
      half = bb.getSize(new T.Vector3()).multiplyScalar(0.5).max(new T.Vector3(0.015, 0.015, 0.015));
    const parts = raw.map(({ pos, nor, uv, material }) => {
      for (let i = 0; i < pos.length; i += 3) {
        pos[i] -= center.x;
        pos[i + 1] -= center.y;
        pos[i + 2] -= center.z;
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(pos, 3));
      geo.setAttribute("normal", new T.BufferAttribute(nor, 3));
      if (uv) geo.setAttribute("uv", new T.BufferAttribute(uv, 2));
      geo.computeBoundingSphere();
      return { geo, material };
    });
    return { parts, center, half, mass: half.x * half.y * half.z };
  });
}

// ---- breaking ----
// from: where the blow or the body came from (world), push: its direction (flat), power 0..1.
function breakProp(b, from, push, power = 0.6) {
  if (b.broken || !b.template) return false;
  b.broken = true;
  for (const c of b.circles) {
    const i = obstacles.indexOf(c);
    if (i >= 0) obstacles.splice(i, 1);
  }
  b.g.updateMatrixWorld(true);
  b.g.visible = false;
  if (b.onHide) b.onHide(); // zone 1's instanced props (zone-breakables.js)
  const dir = vec(push.x, 0, push.z);
  if (dir.lengthSq() < 1e-6) dir.set(b.g.position.x - from.x, 0, b.g.position.z - from.z);
  dir.normalize();
  const speed = 1.0 + 2.6 * power;
  b.flight = 0;
  for (const t of b.template) {
    const o = new T.Group();
    for (const { geo, material } of t.parts) {
      const m = new T.Mesh(geo, material);
      m.castShadow = m.receiveShadow = true;
      o.add(m);
    }
    o.position.copy(t.center).applyMatrix4(b.g.matrixWorld);
    o.quaternion.copy(b.g.quaternion);
    scene.add(o);
    // Away from the blow, more for pieces near it and for light ones; a little lift and scatter.
    const away = vec(o.position.x - from.x, 0, o.position.z - from.z),
      near = clamp(1.4 - away.length() / 1.6, 0.3, 1),
      light = clamp(0.012 / (t.mass + 0.004), 0.5, 1.3);
    away.normalize();
    const v = dir.clone().multiplyScalar(0.7).add(away.multiplyScalar(0.5)).normalize()
      .multiplyScalar(speed * near * light * (0.6 + 0.5 * Math.random()));
    v.x += (Math.random() - 0.5) * 1.2;
    v.z += (Math.random() - 0.5) * 1.2;
    v.y = (0.8 + Math.random() * 1.6) * (0.5 + power) * light;
    const w = vec(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14 * (0.4 + power) * light);
    b.pieces.push({ o, t, v, w, still: 0, rest: false });
  }
  const at = b.g.position.clone();
  at.y += 0.5;
  breakDust(at, dir, power, b.kind);
  breakSound(b.kind, power);
  event(`prop broken: ${b.node}`);
  if (b.onBreak) b.onBreak(power);
  return true;
}
// Every intact breakable whose circle comes within `reach` of a point (flat), optionally only inside a cone.
function breakablesNear(at, reach, fn) {
  for (const b of breakables) {
    if (b.broken) continue;
    for (const c of b.circles)
      if (Math.hypot(c[0] - at.x, c[1] - at.z) < reach + c[2] && (c.length < 4 || Math.abs(c[3] - at.y) < 1.6)) {
        fn(b, c);
        break;
      }
  }
}
// collision.js: a body pressed into a breakable's circle. who: the moving point, delta: its move this frame.
function bodyBreaks(b, who, delta) {
  const iven = who === keeper,
    // Walking (1.75 m/s) knocks it over, a sprint or roll (3.9+) bursts it.
    power = iven ? 0.7 : clamp(0.1 + Math.hypot(delta.x, delta.z) * 60 * 0.1, 0.15, 0.6);
  breakProp(b, who, delta, power);
}
// simulation.js: each frame of the officer's hit window.
function swingBreaks(M) {
  const yaw = knight.rig.rotation.y;
  let any = false;
  breakablesNear(player, M.reach, (b, c) => {
    if (Math.cos(Math.atan2(c[0] - player.x, c[1] - player.z) - yaw) < 0.2) return;
    if (breakProp(b, player, vec(Math.sin(yaw), 0, Math.cos(yaw)), attack && attack.heavy ? 0.9 : 0.6)) any = true;
  });
  if (any) freezeHit(0.035);
}
// bellkeeper.js: the clapper's head while it strikes (also his slam and leap landings).
function clapperBreaks(tip) {
  if (tip.y > 1.7) return;
  breakablesNear(tip, 0.55, (b) => breakProp(b, keeper, vec(tip.x - keeper.x, 0, tip.z - keeper.z), 1));
}
// iven-skyfall.js: the landing, and the shockwave's ring as it passes.
function blastBreaks(at, r0, r1) {
  for (const b of breakables) {
    if (b.broken) continue;
    if (b.zone && Math.abs(b.g.position.y - at.y) > 1.8) continue; // zone 1: another floor
    const d = Math.hypot(b.g.position.x - at.x, b.g.position.z - at.z);
    if (d >= r0 && d < r1) breakProp(b, at, vec(b.g.position.x - at.x, 0, b.g.position.z - at.z), 1);
  }
}

// ---- the pieces in flight (rig-pose.js, pose dt: they freeze with the hitstop) ----
const _bq = new T.Quaternion(),
  _bup = new T.Vector3(0, 1, 0),
  _bax = new T.Vector3(),
  _bm = new T.Matrix4();
function updateBreakables(dt) {
  updateColumnBreaks(dt); // ring columns broken by the chain spin (column-break.js)
  stepBreakFx(dt);
  for (const b of breakables) {
    if (!b.pieces.length || !b.broken) continue;
    b.flight += dt;
    let left = Math.min(dt, 0.1),
      moving = 0;
    while (left > 1e-6) {
      const h = Math.min(left, 1 / 60);
      left -= h;
      moving = 0;
      for (const p of b.pieces) if (!p.rest && stepPiece(p, h, b.flight > BREAK.maxFlight, b)) moving++;
    }
    if (!moving) mergePieces(b);
  }
}
function stepPiece(p, h, force, b) {
  const o = p.o,
    v = p.v,
    w = p.w,
    half = p.t.half;
  v.y -= BREAK.gravity * h;
  o.position.addScaledVector(v, h);
  // Spin: q += 0.5 * (0, w) * q * h
  const q = o.quaternion;
  _bq.set(w.x * h * 0.5, w.y * h * 0.5, w.z * h * 0.5, 0).multiply(q);
  q.set(q.x + _bq.x, q.y + _bq.y, q.z + _bq.z, q.w + _bq.w).normalize();
  // The ring wall and the columns, kept clear by the piece's own reach across the floor.
  _bm.makeRotationFromQuaternion(q);
  const e = _bm.elements, // column-major: row 1 (up) is e[1], e[5], e[9]
    across = Math.max(
      Math.abs(e[0]) * half.x + Math.abs(e[4]) * half.y + Math.abs(e[8]) * half.z,
      Math.abs(e[2]) * half.x + Math.abs(e[6]) * half.y + Math.abs(e[10]) * half.z,
    );
  const [cx, cz] = b && b.zone ? zonePieceClamp(o.position, Math.max(0.12, across)) : arenaClamp(o.position.x, o.position.z, Math.max(0.12, across), 17.6);
  if (cx !== o.position.x || cz !== o.position.z) {
    o.position.x = cx;
    o.position.z = cz;
    v.x *= -0.3;
    v.z *= -0.3;
  }
  for (const ob of obstacles) {
    const [ox, oz, r] = ob;
    if (ob.length > 3 && Math.abs(ob[3] - o.position.y) > 1.5) continue; // zone 1: another floor
    const dx = o.position.x - ox,
      dz = o.position.z - oz,
      l = Math.hypot(dx, dz);
    if (l < r && l > 1e-3) {
      o.position.x = ox + (dx / l) * r;
      o.position.z = oz + (dz / l) * r;
      const vn = (v.x * dx + v.z * dz) / l;
      if (vn < 0) {
        v.x -= (1.3 * vn * dx) / l;
        v.z -= (1.3 * vn * dz) / l;
      }
    }
  }
  // The floor: the lowest corner of the piece's box.
  const reachDown = Math.abs(e[1]) * half.x + Math.abs(e[5]) * half.y + Math.abs(e[9]) * half.z,
    floor = floorHeight(o.position.z, o.position.x, b && b.zone ? o.position.y + 0.25 : undefined);
  let ground = false;
  if (o.position.y - reachDown <= floor + 0.002) {
    ground = true;
    o.position.y = floor + reachDown;
    if (v.y < 0) v.y = v.y < -0.8 ? -v.y * BREAK.bounce : 0;
    const f = Math.exp(-h * BREAK.friction),
      s = Math.exp(-h * BREAK.spinDrag);
    v.x *= f;
    v.z *= f;
    w.multiplyScalar(s);
    // Onto its flattest face: the local axis nearest vertical turns to vertical. A thin board's flat
    // side wins over its edge because the axis is weighted by how little it sticks up.
    let best = 0,
      bs = -1;
    for (let i = 0; i < 3; i++) {
      const up = Math.abs(e[i * 4 + 1]),
        score = (up + 0.35) / (half.getComponent(i) + 0.02); // thin sides win: boards end up lying flat
      if (score > bs) (bs = score), (best = i);
    }
    _bax.set(e[best * 4], e[best * 4 + 1], e[best * 4 + 2]);
    if (_bax.y < 0) _bax.negate();
    _bq.setFromUnitVectors(_bax, _bup).multiply(q);
    q.slerp(_bq, force ? 1 : 1 - Math.exp(-h * BREAK.flatten));
  }
  const slow = v.lengthSq() < BREAK.restSpeed * BREAK.restSpeed && w.lengthSq() < 0.09;
  p.still = ground && slow ? p.still + h : 0;
  if (p.still > 0.25 || force) {
    if (force) {
      _bm.makeRotationFromQuaternion(q);
      const r = Math.abs(_bm.elements[1]) * half.x + Math.abs(_bm.elements[5]) * half.y + Math.abs(_bm.elements[9]) * half.z;
      o.position.y = floorHeight(o.position.z, o.position.x, b && b.zone ? o.position.y + 0.25 : undefined) + r;
    }
    p.rest = true;
    return false;
  }
  return true;
}
// All of a prop's pieces at rest: one static mesh per material.
function mergePieces(b) {
  const byMat = new Map();
  for (const p of b.pieces) {
    p.o.updateMatrixWorld(true);
    for (const m of p.o.children) {
      if (!byMat.has(m.material)) byMat.set(m.material, []);
      byMat.get(m.material).push(m);
    }
  }
  for (const [material, list] of byMat) {
    let n = 0;
    for (const m of list) n += m.geometry.attributes.position.count;
    const pos = new Float32Array(n * 3),
      nor = new Float32Array(n * 3),
      hasUv = list.every((m) => m.geometry.attributes.uv),
      uv = hasUv ? new Float32Array(n * 2) : null,
      v = new T.Vector3(),
      nm = new T.Matrix3();
    let o = 0;
    for (const m of list) {
      const a = m.geometry.attributes;
      nm.getNormalMatrix(m.matrixWorld);
      for (let i = 0; i < a.position.count; i++, o++) {
        v.fromBufferAttribute(a.position, i).applyMatrix4(m.matrixWorld).toArray(pos, o * 3);
        v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize().toArray(nor, o * 3);
        if (uv) uv.set([a.uv.getX(i), a.uv.getY(i)], o * 2);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    geo.setAttribute("normal", new T.BufferAttribute(nor, 3));
    if (uv) geo.setAttribute("uv", new T.BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    const mesh = new T.Mesh(geo, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    (b.parent || scene).add(mesh); // zone 1: the room's group, so it's culled with the room
    b.merged.push(mesh);
  }
  for (const p of b.pieces) scene.remove(p.o);
  b.pieces = [];
}
// checkpoint.js reset(): every prop whole again.
function resetBreakables() {
  resetColumnBreaks();
  for (const b of breakables) {
    if (!b.broken) continue;
    for (const p of b.pieces) scene.remove(p.o);
    for (const m of b.merged) {
      if (m.parent) m.parent.remove(m);
      m.geometry.dispose();
    }
    b.pieces = [];
    b.merged = [];
    b.broken = false;
    b.g.visible = true;
    if (b.onShow) b.onShow();
    for (const c of b.circles) if (!obstacles.includes(c)) obstacles.push(c);
  }
}

// ---- dust, splinters and sound ----
function makeBreakBurst(count, color, size, life) {
  const S = makeBurst(count, color, size, life, false);
  S.points.material.depthWrite = false;
  return S;
}
// The dust and splinter bursts, made on first use (or ahead of time by columnPrewarm, 0.44.3).
function breakFxInit() {
  if (!breakFx.dust) {
    breakFx.dust = [0, 1, 2].map(() => Object.assign(makeBreakBurst(70, 0x5e564d, 0.11, 1.5), { drift: true }));
    breakFx.splinters = [0, 1, 2].map(() => makeBreakBurst(40, 0x6a5236, 0.035, 0.9));
    breakFx.next = 0;
  }
}
function breakDust(at, dir, power, kind) {
  breakFxInit();
  const i = breakFx.next++ % 3;
  fireBurst(breakFx.dust[i], at, dir.clone().multiplyScalar(0.4), power, [0.4, 1.2], 1.4);
  breakFx.dust[i].floor = at.y - 0.48; // zone 1's floors aren't at 0
  if (kind === "wood") fireBurst(breakFx.splinters[i], at, dir.clone().add(vec(0, 0.6, 0)), power, [2.0, 3.0], 1.1);
  else if (kind === "wax") return;
  else fireBurst(breakFx.splinters[i], at, dir.clone().add(vec(0, 0.4, 0)), power * 0.5, [1.2, 2.0], 1.0);
}
function stepBreakFx(dt) {
  if (!breakFx.dust) return;
  for (const S of breakFx.splinters) stepBurst(S, dt);
  // Dust hangs: little gravity, more drag (stepBurst is for sparks and blood).
  for (const S of breakFx.dust) {
    if (!S.points.visible) continue;
    S.t += dt;
    if (S.t > S.life) {
      S.points.visible = false;
      continue;
    }
    const arr = S.points.geometry.attributes.position.array;
    for (let i = 0; i < S.count; i++) {
      const v = S.vel[i];
      v.y -= 0.35 * dt;
      v.multiplyScalar(Math.exp(-dt * 2.6));
      arr[i * 3] += v.x * dt;
      arr[i * 3 + 1] = Math.max(S.floor ?? 0.02, arr[i * 3 + 1] + v.y * dt);
      arr[i * 3 + 2] += v.z * dt;
    }
    S.points.geometry.attributes.position.needsUpdate = true;
    const f = S.t / S.life;
    S.points.material.opacity = 0.55 * (f < 0.08 ? f / 0.08 : 1 - (f - 0.08) / 0.92);
    S.points.material.size = S.size * (1 + 1.2 * f);
  }
}
function breakSound(kind, power) {
  if (typeof sfxNoise === "undefined") return;
  const g = 0.5 + 0.5 * power;
  if (kind === "wood") {
    // The crack, the splintering, and the boards landing.
    sfxNoise({ type: "bandpass", f0: 2400, f1: 900, q: 1.4, dur: 0.07, gain: 0.5 * g });
    sfxNoise({ type: "bandpass", f0: 1300, f1: 500, q: 0.9, dur: 0.22, gain: 0.32 * g, delay: 0.02 });
    sfxTone({ f0: 140, f1: 70, type: "triangle", dur: 0.16, gain: 0.35 * g });
    for (let i = 0; i < 4; i++)
      sfxNoise({ type: "bandpass", f0: rnd(500, 900), f1: rnd(250, 400), q: 1.2, dur: 0.06, gain: 0.16 * g, delay: rnd(0.25, 0.9) });
  } else if (kind === "clay" || kind === "bone") {
    // A dry crack, then shards clicking on the stone (pottery rings higher than bone).
    const f = kind === "clay" ? 3400 : 2100;
    sfxNoise({ type: "bandpass", f0: f, f1: f * 0.55, q: 2.2, dur: 0.05, gain: 0.45 * g });
    if (kind === "clay") sfxTone({ f0: 1250, f1: 1100, type: "sine", dur: 0.09, gain: 0.08 * g });
    for (let i = 0; i < 5; i++)
      sfxNoise({ type: "bandpass", f0: rnd(f * 0.8, f * 1.3), f1: rnd(f * 0.5, f * 0.7), q: 3, dur: 0.025, gain: 0.12 * g, delay: rnd(0.12, 0.7) });
  } else if (kind === "wax") {
    sfxNoise({ type: "lowpass", f0: 700, f1: 300, q: 0.7, dur: 0.08, gain: 0.25 * g });
    for (let i = 0; i < 3; i++) sfxNoise({ type: "bandpass", f0: rnd(900, 1300), f1: 500, q: 1.5, dur: 0.03, gain: 0.07 * g, delay: rnd(0.15, 0.5) });
  } else {
    sfxMetal(rnd(190, 240), 0.5, 0.22 * g);
    sfxMetal(rnd(300, 380), 0.3, 0.12 * g, rnd(0.2, 0.5));
    sfxNoise({ type: "highpass", f0: 2500, q: 0.7, dur: 0.12, gain: 0.18 * g });
  }
}
