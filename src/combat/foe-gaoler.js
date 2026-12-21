/* The Gaoler fight (0.50.0, plan: project files enemy-revamp/plan.md section 4, approved by Reid Dec 15).
   He is a FOE_TYPES.G foe (foes.js: moves, poise, answers; foe-brain.js runs him); this file is what only he has:
   - the chain-hook: an iron hook on ~4 m of chain, held as a mace (gslam, gsweep: foe-hands.js paths) or sent out
     on its own path (gcast, gswing, gdrag, gspin); the chain runs from his left fist to the hook's ring;
   - the cast and pull (Astra G3/G4): the hook flies at 0.4 s and catches at 0.53; caught, he can't roll or move
     (he can block); the yank at 1.13 drags him in by 1.47 and the follow-up strikes;
   - the fight: fog seals the room's doors when he engages you near his post, a boss bar, and when he falls the
     fog lifts, the portcullis opens (G8) and he stays dead (PROG.zone.gaoler / gaoler5). */
const GAOLER = {
  seals: { G8: ["12", "26", "13"], G5: ["14"] },
  titles: { G8: "The Gaoler", G5: "The Vault Gaoler" },
  sealAt: 11, // m from his post: he fights you this close and the doors seal
  castReach: 8,
  flight: 27, // m/s, the cast (Astra G3: ~1.7 BH in 0.13 s)
  catchR: 0.75, // m from his chest the hook catches
  pullTo: 1.5, // m in front of him at the end of the pull
  swingR: 3.6,
  spinR: 2.6,
  spinRev: 0.3, // s per turn (Astra G8: 18 frames at 60)
  links: 36,
};
const gaoler = { fight: null, fog: [], hooked: null };
const gaolerHooked = () => !!gaoler.hooked;
const gaolerBar = () => (gaoler.fight && gaoler.fight.e.state !== "dead" ? Math.max(0, gaoler.fight.e.hp / gaoler.fight.e.D.hp) : null);

// ---- the hook and the chain ----
function gaolerHookMesh() {
  const iron = new T.MeshStandardMaterial({ color: 0x3b3733, roughness: 0.5, metalness: 0.75 }),
    g = new T.Group(),
    pts = [new T.Vector3(0, 0, 0), new T.Vector3(0, 0, 0.21), new T.Vector3(0, 0, 0.42)];
  for (let a = 70; a >= -150; a -= 20) {
    const r = (a * Math.PI) / 180;
    pts.push(new T.Vector3(0, -0.13 + 0.13 * Math.sin(r), 0.42 + 0.13 * Math.cos(r)));
  }
  const tube = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 48, 0.022, 7), iron);
  const tip = new T.Mesh(new T.ConeGeometry(0.024, 0.08, 7), iron);
  tip.position.copy(pts[pts.length - 1]);
  tip.lookAt(pts[pts.length - 1].clone().multiplyScalar(2).sub(pts[pts.length - 2]));
  tip.rotateX(Math.PI / 2);
  const ring = new T.Mesh(new T.TorusGeometry(0.035, 0.01, 6, 14), iron);
  ring.rotation.y = Math.PI / 2;
  for (const m of [tube, tip, ring]) (m.castShadow = true), g.add(m);
  return g;
}
const _gv = [new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3()],
  _gm = new T.Matrix4(),
  _gq = new T.Quaternion();
function gaolerGear(e) {
  const f = e.f,
    hook = gaolerHookMesh();
  f.ctrl.handR.add(hook);
  hook.position.set(0, -0.075, 0.02);
  hook.userData.held = true;
  f.foeHook = hook;
  const link = new T.BoxGeometry(0.045, 0.016, 0.085);
  f.chain = new T.InstancedMesh(link, hook.children[0].material, GAOLER.links);
  f.chain.castShadow = true;
  f.chain.frustumCulled = false;
  scene.add(f.chain);
}
// Hold the hook in the right fist again.
function gaolerHookHome(f) {
  const h = f.foeHook;
  if (h.userData.held) return;
  f.ctrl.handR.add(h);
  h.position.set(0, -0.075, 0.02);
  h.quaternion.identity();
  h.scale.setScalar(1);
  h.userData.held = true;
}
// Put the hook in the world at p, its shank (+z) along dir.
function gaolerHookAt(f, p, dir) {
  const h = f.foeHook;
  if (h.userData.held) scene.attach(h), (h.userData.held = false);
  h.position.copy(p);
  const d = _gv[0].copy(dir).normalize();
  h.quaternion.setFromRotationMatrix(_gm.lookAt(_gv[1].set(0, 0, 0), d.negate(), _gv[2].set(0, 1, 0)));
  h.scale.setScalar(FOE_BODY_SCALE.G);
  h.updateMatrixWorld(true);
}
// The chain from the left fist to the hook's ring: taut when out, sagging when held short.
function gaolerChain(e) {
  const f = e.f;
  if (!f.chain) return;
  f.chain.visible = f.rig.visible;
  if (!f.rig.visible) return;
  const a = f.ctrl.handL.getWorldPosition(_gv[0]).clone(),
    b = f.foeHook.localToWorld(_gv[1].set(0, 0, 0)).clone(),
    d = a.distanceTo(b),
    L = Math.max(d * 1.03, 1.1),
    sag = Math.min(1.2, Math.sqrt(Math.max(0, L * L - d * d)) * 0.5),
    floor = e.p.y + 0.03,
    m = new T.Matrix4(),
    q = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0),
    pt = (u) => {
      const p = a.clone().lerp(b, u);
      p.y = Math.max(floor, p.y - sag * 4 * u * (1 - u));
      return p;
    };
  for (let i = 0; i < GAOLER.links; i++) {
    const p0 = pt(i / GAOLER.links),
      p1 = pt((i + 1) / GAOLER.links),
      dir = p1.clone().sub(p0);
    q.setFromUnitVectors(_gv[2].set(0, 0, 1), dir.lengthSq() > 1e-8 ? dir.normalize() : up);
    if (i % 2) q.multiply(_gq.setFromAxisAngle(_gv[3].set(0, 0, 1), Math.PI / 2)); // alternate links turn 90 deg
    m.compose(p0.lerp(p1, 0.5), q, _gv[3].set(1, 1, Math.max(0.5, p0.distanceTo(p1) / 0.085)));
    f.chain.setMatrixAt(i, m);
  }
  f.chain.instanceMatrix.needsUpdate = true;
}

// ---- the hook's own paths (called from foeAttackUpdate, sim time) ----
const gFwd = (e) => _gv[0].set(Math.sin(e.yaw), 0, Math.cos(e.yaw)).clone();
const gAround = (e, a, r, h) => vec(e.p.x + Math.sin(a) * r, e.p.y + h, e.p.z + Math.cos(a) * r);
function gaolerHookMove(e, m, t0, dt) {
  const M = m.M,
    t = m.t,
    f = e.f;
  if (!f || !f.foeHook) return;
  const hand = f.ctrl.handR.getWorldPosition(new T.Vector3());
  let out = null; // [pos, dir]
  if (M.hook === "cast") {
    if (t >= 0.4 && !m.cast) {
      const aim = player.clone().addScaledVector(travelVelocity, 0.12);
      aim.y = player.y + 1.1;
      const off = aim.clone().sub(hand),
        dist = Math.min(GAOLER.castReach, off.length());
      const to = hand.clone().addScaledVector(off.normalize(), dist);
      m.cast = { from: hand.clone(), to, tf: 0.4 + Math.max(0.13, dist / GAOLER.flight), caught: false, done: false };
      sound(240, 0.2, "sawtooth", 0.03, 120);
    }
    const C = m.cast;
    if (C) {
      if (t < C.tf) {
        const u = clamp((t - 0.4) / (C.tf - 0.4), 0, 1),
          p = C.from.clone().lerp(C.to, u);
        p.y += 0.25 * Math.sin(Math.PI * u);
        out = [p, C.to.clone().sub(C.from)];
      } else {
        if (!C.done) {
          C.done = true;
          const chest = vec(player.x, player.y + 1.1, player.z);
          if (chest.distanceTo(C.to) < GAOLER.catchR + 0.3 && roll <= 0 && hp > 0 && !knockActive()) {
            C.caught = true;
            gaoler.hooked = { e, from: null, hold: player.clone() };
            sfxBlock && sfxBlock(0.2);
            sound(90, 0.25, "square", 0.05, 60);
            event("gaoler caught");
          } else C.to.y = e.p.y + 0.05; // it drops to the floor
        }
        if (C.caught) {
          const H = gaoler.hooked;
          // Taut until the yank, then dragged in front of him.
          if (t >= 1.13 && H && !H.from) H.from = player.clone();
          if (H && !H.from) player.set(H.hold.x, player.y, H.hold.z); // taut: held where it caught him
          if (H && H.from) {
            const u = ease(clamp((t - 1.13) / (1.47 - 1.13), 0, 1)),
              to = e.p.clone().addScaledVector(gFwd(e), GAOLER.pullTo);
            const want = H.from.clone().lerp(to, u);
            zoneBlock(player, vec(want.x - player.x, 0, want.z - player.z));
          }
          // The throw (0.55.7): held in both fists in front of him and hoisted, until he hurls him (foes.js).
          const FIN = GAOLER_FINISH[m.finish];
          if (H && FIN && FIN.lift && t >= 1.47 && t < FIN.at) {
            const u = ease(clamp((t - FIN.lift[0]) / (FIN.lift[1] - FIN.lift[0]), 0, 1)),
              to = e.p.clone().addScaledVector(gFwd(e), GAOLER.pullTo * (1 - 0.25 * u));
            zoneBlock(player, vec(to.x - player.x, 0, to.z - player.z));
            player.y = e.p.y + 0.75 * u;
            knight.rig.rotation.y = direction(player, e.p);
          }
          if (t >= (FIN && FIN.at ? FIN.at + 0.02 : 1.62) && gaoler.hooked) gaoler.hooked = null;
          if (t < 1.47) out = [vec(player.x, player.y + 1.0, player.z), vec(player.x - e.p.x, 0, player.z - e.p.z)];
        } else if (t < 1.3) {
          const u = clamp((t - 0.8) / 0.5, 0, 1),
            p = C.to.clone().lerp(hand, ease(u));
          out = [p, C.to.clone().sub(hand).negate()];
        }
      }
    }
  } else if (M.hook === "swing" && typeof gaolerSwingHook === "function") {
    out = gaolerSwingHook(e, m, t, hand, dt); // thrown by his body (foe-gaoler-motion.js, 0.53.1)
  } else if (M.hook === "swing") {
    if (t > 0.55 && t < 2.2) {
      const y = e.yaw;
      let a, r;
      if (t < 1.0) (a = y - 2.4 + 1.0 * ((t - 0.55) / 0.45)), (r = T.MathUtils.lerp(0.8, GAOLER.swingR, ease((t - 0.55) / 0.45)));
      else if (t < 1.6) (a = y - 1.4 + 3.6 * ((t - 1.0) / 0.6)), (r = GAOLER.swingR);
      else (a = y + 2.2 + 0.6 * ((t - 1.6) / 0.6)), (r = T.MathUtils.lerp(GAOLER.swingR, 0.6, ease((t - 1.6) / 0.6)));
      out = [gAround(e, a, r, 1.0), vec(Math.sin(a), 0, Math.cos(a))];
    }
  } else if (M.hook === "drag") {
    if (t >= 0.45 && !m.drag) {
      const dir = vec(player.x - e.p.x, 0, player.z - e.p.z).normalize(),
        to = player.clone().addScaledVector(dir, 1.6);
      to.y = e.p.y + 0.06;
      zoneBlock((m.dragTo = e.p.clone()), to.clone().sub(e.p).setY(0)); // not through a wall
      m.dragTo.y = e.p.y + 0.06;
      m.drag = { from: hand.clone() };
    }
    if (m.drag && t < 2.15) {
      const back = e.p.clone().addScaledVector(gFwd(e), 0.8);
      back.y = e.p.y + 0.06;
      let p;
      if (t < 0.85) {
        const u = clamp((t - 0.45) / 0.33, 0, 1);
        p = m.drag.from.clone().lerp(m.dragTo, u);
        p.y += 1.2 * Math.sin(Math.PI * u);
      } else if (t < 1.3) p = m.dragTo.clone();
      else if (t < 1.85) p = m.dragTo.clone().lerp(back, ease((t - 1.3) / 0.55));
      else p = back.clone().lerp(hand, clamp((t - 1.85) / 0.3, 0, 1));
      out = [p, t < 0.85 ? m.dragTo.clone().sub(m.drag.from) : m.dragTo.clone().sub(e.p)];
    }
  } else if (M.hook === "whirl") {
    // 0.55.1 overhead whirl (foe-gaoler-retime.js): circles round a point over his raised fist, tilted low in front,
    // then the loop opens into one wide arc, goes over the top and the slam lands in front at ~2.32 s.
    const W = GAOLER_WHIRL;
    if (t > W.start && t < 3.45) {
      const y = e.yaw,
        w = (Math.PI * 2) / W.rev,
        s = Math.max(0, Math.min(t, W.brk + 0.2) - W.brk),
        a = y + Math.PI / 2 + w * (Math.min(t, W.brk) - W.start) + w * 0.75 * s,
        r = T.MathUtils.lerp(W.r0, W.r, ease(clamp((t - W.start) / 0.35, 0, 1))) + 0.8 * ease(s / 0.2),
        ctr = vec(e.p.x + Math.sin(y) * 0.15, 0, e.p.z + Math.cos(y) * 0.15),
        h = W.base + W.tilt * Math.cos(a - y - Math.PI) * clamp((t - W.start) / 0.35, 0, 1);
      let p = vec(ctr.x + Math.sin(a) * r, e.p.y + h, ctr.z + Math.cos(a) * r),
        dir = vec(Math.cos(a), 0, -Math.sin(a));
      if (t > W.brk + 0.2) {
        // Over the top and down in front of him; it lies there, then comes back to his fist.
        const slam = e.p.clone().addScaledVector(gFwd(e), 2.3);
        slam.y = e.p.y + 0.06;
        const u = clamp((t - W.brk - 0.2) / 0.17, 0, 1);
        p = (m.spinFrom || (m.spinFrom = p.clone())).clone().lerp(slam, ease(u));
        p.y += 1.6 * Math.sin(Math.PI * u) * (1 - 0.5 * u);
        dir = gFwd(e);
        if (t > 3.0) p = slam.lerp(hand, ease(clamp((t - 3.0) / 0.4, 0, 1)));
        if (u >= 1 && !m.slammed) (m.slammed = true), sound(55, 0.5, "sine", 0.08, 30), sparks(slam.clone(), vec(0, 1, 0), 1);
      }
      out = [p, dir];
    }
  } else if (M.hook === "spin") {
    if (t > 0.4 && t < 5.0) {
      // Tight turns until the break at 2.6, then the loop slows over 0.7 s into one wide arc (turn 0.3 -> 0.9 s).
      const y = e.yaw,
        w0 = (Math.PI * 2) / GAOLER.spinRev,
        w1 = (Math.PI * 2) / 0.9,
        s = Math.max(0, Math.min(t, 3.3) - 2.6),
        a = y - Math.PI / 2 + w0 * (Math.min(t, 2.6) - 0.4) + w0 * s + ((w1 - w0) * s * s) / 1.4;
      let r = t < 0.9 ? T.MathUtils.lerp(0.8, GAOLER.spinR, ease((t - 0.4) / 0.5)) : t < 2.6 ? GAOLER.spinR : T.MathUtils.lerp(GAOLER.spinR, 3.1, ease(s / 0.7)),
        h = 1.15 + 0.7 * Math.cos(a - y - Math.PI) + (t > 2.6 ? 0.6 * ease(s / 0.7) : 0); // tilted: low in front, high behind
      let p = gAround(e, a, r, h),
        dir = vec(Math.sin(a), 0, Math.cos(a));
      if (t > 3.3) {
        // Lifted over the top and down in front of him (lands 3.62); it lies there, then comes back in.
        const slam = e.p.clone().addScaledVector(gFwd(e), 2.3);
        slam.y = e.p.y + 0.06;
        const u = clamp((t - 3.3) / 0.32, 0, 1);
        p = (m.spinFrom || (m.spinFrom = p.clone())).clone().lerp(slam, ease(u));
        p.y += 2.2 * Math.sin(Math.PI * u) * (1 - 0.5 * u);
        dir = gFwd(e);
        if (t > 4.5) p = slam.lerp(hand, ease(clamp((t - 4.5) / 0.5, 0, 1)));
        if (u >= 1 && !m.slammed) (m.slammed = true), sound(55, 0.5, "sine", 0.08, 30), sparks(slam.clone(), vec(0, 1, 0), 1);
      }
      out = [p, dir];
    }
  }
  m.hookOut = out;
}

// ---- after posing (foesPose): place the hook, the chain, the fight ----
function gaolerPose(e, dt = 1 / 60) {
  const f = e.f;
  if (!f || !f.foeHook) return;
  const out = e.state === "attack" && e.move && e.move.hookOut;
  if (out) gaolerHookAt(f, out[0], out[1]);
  else if (!gaolerHang(e, dt)) gaolerHookHome(f); // hanging from his fist when not in use (foe-gaoler-moves.js)
  if (typeof gaolerHookBlend === "function") gaolerHookBlend(e, f, dt); // no pops between hung, held and out
  f.foeHook.visible = f.rig.visible;
  gaolerChain(e);
}

// ---- the fight: fog, bar, death ----
function gaolerFogFor(id) {
  const row = ZONE1.openings.find((o) => String(o[0]) === id);
  if (!row) return null;
  const [, , , X, Y, Z, w, h] = row;
  // Lie along the wall the opening is cut in (the nearest wall segment).
  let best = null,
    bd = 1.0;
  for (const s of ZONE1.walls) {
    const [x1, y1, x2, y2, z] = s;
    if (Math.abs(z - Z) > 1) continue;
    const dx = x2 - x1,
      dy = y2 - y1,
      L2 = dx * dx + dy * dy || 1,
      u = clamp(((X - x1) * dx + (Y - y1) * dy) / L2, 0, 1),
      d = Math.hypot(x1 + u * dx - X, y1 + u * dy - Y);
    if (d < bd) (bd = d), (best = [dx, dy]);
  }
  const along = best ? Math.atan2(best[0], best[1]) : 0,
    c = zP(X, Y, Z),
    mat = new T.MeshBasicMaterial({ color: 0xd8d2c4, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }),
    mesh = new T.Mesh(new T.PlaneGeometry(w, h), mat);
  mesh.position.set(c.x, c.y + h / 2, c.z);
  mesh.rotation.y = along + Math.PI / 2;
  scene.add(mesh);
  // Blocks like a wall: a row of posts across the opening.
  const posts = [];
  const ax = Math.sin(along),
    az = Math.cos(along);
  for (let s = -w / 2; s <= w / 2 + 1e-3; s += 0.45) posts.push([c.x + ax * s, c.z + az * s, 0.3, c.y]);
  obstacles.push(...posts);
  return { mesh, posts, c };
}
function gaolerSeal(e) {
  const ids = GAOLER.seals[e.id] || [];
  // Not while he is standing in a doorway: it seals once he is clear of them all.
  for (const id of ids) {
    const row = ZONE1.openings.find((o) => String(o[0]) === id);
    if (row && zoneDist(row[3], row[4], row[5]) < 1.6) return false;
  }
  gaoler.fog = ids.map(gaolerFogFor).filter(Boolean);
  gaoler.fight = { e, t: 0 };
  const b = el("boss");
  gaoler.bossText = gaoler.bossText || [b.querySelector(".small").textContent, b.querySelector("strong").textContent];
  b.querySelector(".small").textContent = "WARDEN OF THE LOWER CELLS";
  b.querySelector("strong").textContent = GAOLER.titles[e.id] || "The Gaoler";
  b.hidden = false;
  sound(70, 1.2, "sine", 0.06, 45);
  event("gaoler fight " + e.id);
  return true;
}
function gaolerUnseal() {
  for (const F of gaoler.fog) {
    F.fading = true;
    for (const p of F.posts) {
      const i = obstacles.indexOf(p);
      if (i >= 0) obstacles.splice(i, 1);
    }
  }
  if (gaoler.fight) {
    const b = el("boss");
    b.hidden = true;
    if (gaoler.bossText) (b.querySelector(".small").textContent = gaoler.bossText[0]), (b.querySelector("strong").textContent = gaoler.bossText[1]);
  }
  gaoler.fight = null;
  gaoler.hooked = null;
}
const gaolerFlag = (e) => (e.id === "G5" ? "gaoler5" : "gaoler");
function gaolerDied(e) {
  PROG.zone[gaolerFlag(e)] = true;
  if (e.id === "G8") zoneOpenSaved("27");
  else saveProgress();
  gaolerUnseal();
  const span = el("felled").querySelector("span"),
    was = span.textContent;
  span.textContent = "ENEMY FELLED";
  showFelled();
  setTimeout(() => (span.textContent = was), 7000);
}
function gaolerReset() {
  gaolerUnseal();
  for (const e of FOES) {
    if (e.type !== "G") continue;
    if (e.f && e.f.foeHook) gaolerHookHome(e.f);
    if (PROG.zone && PROG.zone[gaolerFlag(e)]) Object.assign(e, { state: "dead", dead: 99, hp: 0 });
  }
}
// Each frame from foesUpdate.
function gaolerUpdate(dt) {
  for (const F of gaoler.fog) {
    F.mesh.material.opacity = F.fading ? Math.max(0, F.mesh.material.opacity - dt * 0.5) : Math.min(0.32, F.mesh.material.opacity + dt * 0.6) * (0.92 + 0.08 * Math.sin(clock * 1.7 + F.c.x));
    if (F.fading && F.mesh.material.opacity <= 0) scene.remove(F.mesh);
  }
  gaoler.fog = gaoler.fog.filter((F) => !(F.fading && F.mesh.material.opacity <= 0));
  for (const e of FOES) {
    if (e.type !== "G") continue;
    if (e.f && e.f.chain && !e.f.rig.visible) (e.f.chain.visible = false), gaolerHookHome(e.f), (e.f.foeHook.visible = false);
    if (PROG.zone && PROG.zone[gaolerFlag(e)] && e.state !== "dead") Object.assign(e, { state: "dead", dead: 99, hp: 0 });
    if (!gaoler.fight && e.state !== "dead" && ["fight", "attack", "stagger"].includes(e.state) && flatDist(player, e.home) < GAOLER.sealAt && Math.abs(player.y - e.p.y) < 3)
      gaolerSeal(e);
  }
  if (gaoler.fight && (hp <= 0 || gaoler.fight.e.state === "return" || gaoler.fight.e.state === "idle")) gaolerUnseal();
  if (gaoler.hooked && (!gaoler.hooked.e.move || gaoler.hooked.e.move.k !== "gcast" || hp <= 0)) gaoler.hooked = null;
}
