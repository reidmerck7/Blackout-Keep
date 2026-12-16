/* Elian Rusk (0.52.0; plan: project files lore/zone1-draft-plan.md, lines: lore/script.md, voices: voice.js).
   A surveyor from the water office, Iven's great-great-granddaughter, and the one living voice in the keep.
   Model: Astra's turnaround -> Rodin Low -> rigged on the officer skeleton (assets/characters/elian.glb), posed
   with the enemies' tools (foeLayer, FOE_BUSY, the officer's mocap walk).
   The questline, saved in PROG.zone.elian:
   - Met at campfire A, ear to an iron pipe on the pillar (a faint three-and-three as you come in): E1, E1b, then
     she sits on her own log across the fire.
   - Sit at the fire with her: the catch-up (C1-C5, E2, E3) plays in order; standing pauses it, talking (E)
     resumes it. After that E repeats E4.
   - Three speaking-pipe junctions (cellars, cistern, ossuary): E clears the silt. At your next rest with her she
     says what she heard (E5, E6, E7), and one reaction to what you did (E8-E12), once each.
   - The tin cup (the strongbox in the Gaoler's vault, R5). Bring it to her: E13, E14, and she goes on to campfire C.
   - At campfire C, the shirt (E15-E17): she joins you for Iven. E repeats E18.
   - In the chapel she stands at the pipe. The fight: E19 on the bell; at about 70% and 35% of his guard (or when
     you're low) she knocks three-and-three: Iven freezes to listen (I4, I5) for 2.5 s, every cut an opening,
     then comes back at once. With her there his guard is 20% deeper (progress.js ivenMaxGuard).
   - The knockout: she walks to him and kneels with the shirt: E23, I6, E24. Without her, I6 alone, to the pipe.
   - Iven also speaks I1 as you come into the chapel, I2 at the wrist catch and I3 when his second wind comes. */
const ELIAN_CFG = { scale: 1.68 / 1.91, talk: 2.3, meet: 4.2, notice: 11, listen: 2.5 };
// Plan spots (X, Y, Z) and facing, from the layout: the pillar by fire A, her logs across fires A and C.
const ELIAN_SPOT = {
  pipeA: { X: -16.46, Y: 93.0, Z: 6.84, yaw: Math.PI },
  A: { fire: "A" },
  C: { fire: "C" },
};
// The speaking-pipe junctions, each on a wall in a guarded hall (look: the way it faces out of the wall).
const ELIAN_JUNCTIONS = [
  { id: "J1", room: 4, X: -49.55, Y: 56, Z: -6.84, look: "E", name: "the cellars" },
  { id: "J2", room: 5, X: 31.55, Y: 56, Z: -6.84, look: "W", name: "the cistern" },
  { id: "J3", room: 6, X: 57.55, Y: 80, Z: -13.68, look: "W", name: "the ossuary" },
];
const ELIAN_CATCHUP = ["C1", "C2", "C3", "C4", "C5", "E2", "E3"];
const ELIAN = { f: null, ready: false, where: null, pose: "listen", w: 1.3, queue: [], playing: null, walk: null, leg: 0,
  fight: { knocks: 0, listen: 0, said: {} }, ko: null, i1: false, i2: false, i3: false, lastRest: false, junctions: [], logs: {} };

const elianState = () => {
  const Z = PROG.zone || (PROG.zone = newZoneProgress());
  return Z.elian || (Z.elian = { met: false, caught: 0, pipes: [], cup: 0, at: "A", joined: false, said: [] });
};
const elianAtFight = () => !!(PROG.zone && PROG.zone.elian && PROG.zone.elian.joined);
const elianListening = () => phase === "duel" && ELIAN.fight.listen > 0;

// ---- where she sits: a log across the fire from the officer's ----
function elianSeat(id) {
  const F = campfireById(id);
  if (!F) return null;
  const d = F.facing;
  // At C the route to the stair passes west of the fire: she sits by the west wall instead, turned to the fire.
  if (id === "C") {
    const x = F.x - 2.8, z = F.z + 0.4, yaw = Math.atan2(F.x - x, F.z - z);
    return { x, y: F.y, z, yaw, log: { x: x - Math.sin(yaw) * 0.3, z: z - Math.cos(yaw) * 0.3 } };
  }
  return { x: F.x + d.x * 1.35, y: F.y, z: F.z + d.z * 1.35, yaw: Math.atan2(-d.x, -d.z), log: { x: F.x + d.x * 1.65, z: F.z + d.z * 1.65 } };
}
for (const id of ["A", "C"]) {
  const S = elianSeat(id);
  if (!S) continue;
  heroProp("campfire", scene, S.log.x, S.y, S.log.z, S.yaw, "log");
  obstacles.push([S.log.x, S.log.z, 0.35, S.y]);
  ELIAN.logs[id] = S;
}
// The listening pipe on the pillar by fire A: a vertical iron run with a flange at ear height.
{
  const P = ELIAN_SPOT.pipeA, iron = new T.MeshStandardMaterial({ color: 0x3e3a35, metalness: 0.75, roughness: 0.5 });
  const g = new T.Group();
  g.position.set(P.X, zgy(P.Z), zgz(P.Y - 0.42));
  const run = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 4.2, 10), iron);
  run.position.y = 2.1;
  const fl = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.06, 12), iron);
  fl.position.y = 1.55;
  g.add(run, fl);
  (ZONE.rooms[2] || zoneRoot).add(g);
}
// Junction props: a short pipe out of the wall, a silt cap and a wheel that turns when cleared.
for (const J of ELIAN_JUNCTIONS) {
  const d = ZONE_DIRS[J.look], iron = new T.MeshStandardMaterial({ color: 0x423c34, metalness: 0.7, roughness: 0.55 });
  const g = new T.Group();
  g.position.set(J.X, zgy(J.Z), zgz(J.Y));
  g.rotation.y = Math.atan2(d[0], d[1]);
  const riser = new T.Mesh(new T.CylinderGeometry(0.075, 0.075, 3.0, 10), iron);
  riser.position.set(0, 1.5, 0.08);
  const stub = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.4, 10), iron);
  stub.rotation.x = Math.PI / 2;
  stub.position.set(0, 1.25, 0.28);
  const cap = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.08, 12), new T.MeshStandardMaterial({ color: 0x4a4434, roughness: 1 }));
  cap.rotation.x = Math.PI / 2;
  cap.position.set(0, 1.25, 0.5);
  const wheel = new T.Mesh(new T.TorusGeometry(0.14, 0.018, 6, 16), iron);
  wheel.position.set(0, 1.0, 0.3);
  for (let k = 0; k < 3; k++) {
    const sp = new T.Mesh(new T.BoxGeometry(0.28, 0.02, 0.02), iron);
    sp.rotation.z = (k * Math.PI) / 3;
    wheel.add(sp);
  }
  g.add(riser, stub, cap, wheel);
  (ZONE.rooms[J.room] || zoneRoot).add(g);
  ELIAN.junctions.push({ ...J, g, cap, wheel, spin: 0 });
}

// ---- the body ----
modelsNeeded.add("elian");
new GLTFLoader(loadManager).load((window.EMBED || {})["elian.glb"] || window.assetPaths["elian.glb"], (gltf) => {
  const f = figure();
  const { skin, ctrl } = bindRiggedModel(f, { scene: foeCloneScene(gltf.scene) }, OFFICER_JOINTS.concat(OFFICER_FINGERS), "elian");
  f.rig.scale.setScalar(ELIAN_CFG.scale);
  skin.geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.7);
  skin.frustumCulled = true;
  skin.castShadow = true;
  skin.material.color.multiplyScalar(0.85);
  f.ctrl = ctrl;
  f.skin = skin;
  f.legs = [
    { thigh: ctrl.thighR, shin: ctrl.shinR, ankle: ctrl.footR },
    { thigh: ctrl.thighL, shin: ctrl.shinL, ankle: ctrl.footL },
  ];
  f.rig.visible = false;
  ELIAN.f = f;
  ELIAN.ready = true;
  modelReady("elian");
}, undefined, (e) => {
  console.error("elian.glb failed to load", e);
  modelReady("elian");
});

// ---- placing her ----
function elianPlace(x, y, z, yaw, pose) {
  const f = ELIAN.f;
  if (!f) return;
  f.rig.position.set(x, y, z);
  f.rig.rotation.y = yaw;
  ELIAN.pose = pose;
  ELIAN.walk = null;
}
function elianHome() {
  const S = elianState();
  if (!ELIAN.f) return;
  if (S.at === "A" && !S.met) {
    const P = ELIAN_SPOT.pipeA;
    elianPlace(P.X, zgy(P.Z), zgz(P.Y), P.yaw, "listen");
  } else if (S.at === "A" || S.at === "C") {
    const L = ELIAN.logs[S.at];
    if (L) elianPlace(L.x, L.y, L.z, L.yaw, "seat");
  }
  ELIAN.where = S.at;
}
function elianWalkTo(x, z, then) {
  const f = ELIAN.f;
  if (!f) return;
  ELIAN.walk = { x, z, then };
  ELIAN.pose = "walk";
}

// ---- lines ----
function elianAt() {
  return ELIAN.f ? ELIAN.f.rig.position.clone().add(new T.Vector3(0, 1.5, 0)) : player.clone();
}
// Queue lines for her (or Iven, "I" ids); each is spoken once it's quiet. onDone(id) after each finishes.
function elianSay(ids, onDone) {
  for (const id of ids) ELIAN.queue.push({ id, onDone });
}
function elianPump() {
  if (!ELIAN.queue.length || voiceBusy()) return;
  const q = ELIAN.queue.shift();
  const who = q.id[0] === "I" ? keeper.clone().add(new T.Vector3(0, 2.2, 0)) : elianAt();
  ELIAN.playing = q;
  voiceSay(q.id, who, () => {
    if (ELIAN.playing === q) ELIAN.playing = null;
    q.onDone && q.onDone(q.id);
  });
}
const elianSpeaking = () => !!(ELIAN.playing && VOICE.cur && VOICE.cur.id === ELIAN.playing.id && ELIAN.playing.id[0] !== "I");
function elianOnce(id) {
  const S = elianState();
  if (S.said.includes(id)) return false;
  S.said.push(id);
  saveProgress();
  return true;
}

// ---- the questline ----
function elianNearPlayer(r) {
  return ELIAN.f && ELIAN.f.rig.visible && Math.hypot(player.x - ELIAN.f.rig.position.x, player.z - ELIAN.f.rig.position.z) < r && Math.abs(player.y - ELIAN.f.rig.position.y) < 2;
}
function elianCatchup() {
  const S = elianState();
  if (S.caught >= ELIAN_CATCHUP.length || ELIAN.queue.length || ELIAN.playing) return;
  elianSay([ELIAN_CATCHUP[S.caught]], () => {
    S.caught++;
    saveProgress();
  });
}
// At a rest with her: the catch-up first, then what the pipes told her, then one reaction.
function elianRestTalk() {
  const S = elianState();
  if (S.caught < ELIAN_CATCHUP.length) return elianCatchup();
  if (ELIAN.queue.length || ELIAN.playing) return;
  const n = S.pipes.length;
  for (const [k, id] of [[1, "E5"], [2, "E6"], [3, "E7"]]) if (n >= k && !S.said.includes(id)) return elianOnce(id) && elianSay([id]);
  const lit = PROG.zone.lore && PROG.zone.lore.lamps.length > 0;
  const shortcut = ["05", "13", "25"].some((g) => ZONE.open.has(g));
  const react = [
    ["E8", PROG.zone.gaoler || PROG.zone.gaoler5],
    ["E9", shortcut],
    ["E10", PROG.deaths >= 3],
    ["E11", lit],
    ["E12", PROG.zone.lore && PROG.zone.lore.read.includes("W1")],
  ].find(([id, ok]) => ok && !S.said.includes(id));
  if (react && !ELIAN.lastRest) elianOnce(react[0]) && elianSay([react[0]]);
}
function elianTalk() {
  const S = elianState();
  if (ELIAN.playing || ELIAN.queue.length) return true;
  if (S.cup === 1 && S.at === "A") {
    S.cup = 2;
    saveProgress();
    elianSay(["E13", "E14"], (id) => {
      if (id !== "E14") return;
      S.at = "C";
      saveProgress();
      // she goes on ahead: down the far side of the hall, out of sight
      const p = ELIAN.f.rig.position, a = ELIAN.f.rig.rotation.y + Math.PI;
      elianWalkTo(p.x + Math.sin(a) * 2.5, p.z + Math.cos(a) * 2.5, () => (ELIAN.f.rig.visible = false));
    });
    return true;
  }
  if (S.at === "A") {
    if (S.caught < ELIAN_CATCHUP.length) elianCatchup();
    else elianSay(["E4"]);
    return true;
  }
  if (S.at === "C") {
    if (!S.joined) elianShirt();
    else elianSay(["E18"]);
    return true;
  }
  return false;
}
function elianShirt() {
  const S = elianState();
  if (S.joined || ELIAN.queue.length || ELIAN.playing) return;
  elianSay(["E15", "E16", "E17"], (id) => {
    if (id === "E17") {
      S.joined = true;
      saveProgress();
      announce("Elian will come with you to the chapel.", 3.5);
    }
  });
}
function elianPrompt() {
  const S = elianState();
  if (!ZONE.inside) return "";
  const J = elianJunctionNear();
  if (J) return "E   ·   Clear the pipe junction";
  if (!S.met || restActive() || !elianNearPlayer(ELIAN_CFG.talk)) return "";
  return S.cup === 1 && S.at === "A" ? "E   ·   Give Elian the tin cup" : "E   ·   Talk to Elian";
}
function elianJunctionNear() {
  const S = elianState();
  for (const J of ELIAN.junctions) {
    if (S.pipes.includes(J.id)) continue;
    const d = ZONE_DIRS[J.look];
    if (Math.hypot(player.x - (J.X + d[0] * 0.8), player.z - zgz(J.Y + d[1] * 0.8)) < 1.4 && Math.abs(player.y - zgy(J.Z)) < 1) return J;
  }
  return null;
}
function elianInteract() {
  if (!ZONE.inside) return false;
  const J = elianJunctionNear();
  if (J) {
    const S = elianState();
    S.pipes.push(J.id);
    saveProgress();
    J.spin = 1;
    sfxNoise({ type: "lowpass", f0: 600, f1: 120, dur: 1.4, gain: 0.16 });
    sound(70, 0.8, "sawtooth", 0.03, 55);
    setTimeout(() => knockSignal(0.55, 0), 1400);
    announce(`The silt in ${J.name}'s junction gives way. Through the iron, far off: three, a pause, three.`, 4.5);
    event("junction " + J.id);
    return true;
  }
  const S = elianState();
  if (S.met && !restActive() && elianNearPlayer(ELIAN_CFG.talk)) return elianTalk();
  return false;
}

// ---- the chapel and the fight ----
const ELIAN_CHAPEL = { x: -5.45, z: -7.55, pipe: new T.Vector3(-5.15, 1.3, -8.4) };
function elianFightUpdate(dt) {
  const F = ELIAN.fight;
  const max = ivenMaxGuard();
  if (ELIAN.ko && (ELIAN.ko.t -= dt) <= 0 && ELIAN.ko.go) {
    const go = ELIAN.ko.go;
    ELIAN.ko.go = null;
    go();
  }
  if (F.listen > 0) {
    F.listen -= dt;
    if (F.listen <= 0) {
      cooldown = 0; // back at once, angrier
      iven2.pace = null;
    }
  }
  if (!elianAtFight() || phase !== "duel") return;
  if (!F.said.E19) (F.said.E19 = true), elianSay(["E19"]);
  if (!F.said.E22 && hp < maxHp() * 0.25 && hp > 0) (F.said.E22 = true), elianSay(["E22"]);
  const due = F.knocks === 0 ? guard < max * 0.7 || hp < maxHp() * 0.3 : F.knocks === 1 ? guard < max * 0.35 || (hp < maxHp() * 0.3 && guard < max * 0.6) : false;
  if (due && !move && !F.pending && F.listen <= 0) {
    F.pending = true;
    const n = ++F.knocks;
    ELIAN.queue.length = 0;
    voiceStop();
    elianSay([n === 1 ? "E20" : "E21"]);
    ELIAN.knockAnim = 1.6;
    F.pendingT = 0.9;
    F.n = n;
  }
  if (F.pending && (F.pendingT -= dt) <= 0) {
    // her knuckles reach the pipe: he hears it
    F.pending = false;
    knockSignal(1, 0);
    F.listen = ELIAN_CFG.listen;
    move = null;
    elianSay([F.n === 1 ? "I4" : "I5"]);
    event("elian knock " + F.n);
  }
}
{
  // While he listens he makes no choices: he turns to the pipe and stands.
  const baseAI = keeperAI;
  keeperAI = function (dt) {
    if (phase === "duel" && ELIAN.fight.listen > 0 && !move) {
      const P = typeof pipeMouth !== "undefined" ? pipeMouth : ELIAN_CHAPEL.pipe;
      iven.rig.rotation.y = turn(iven.rig.rotation.y, direction(keeper, P), dt * 4);
      return;
    }
    return baseAI(dt);
  };
  const baseDuel = startDuel;
  startDuel = function () {
    ELIAN.fight = { knocks: 0, listen: 0, said: {} };
    ELIAN.ko = null;
    baseDuel();
  };
  const baseKO = knockOutIven;
  knockOutIven = function () {
    baseKO();
    ELIAN.fight.listen = 0;
    ELIAN.queue.length = 0;
    const kp = keeper.clone();
    if (elianAtFight() && ELIAN.f) {
      const toward = new T.Vector3(player.x - kp.x, 0, player.z - kp.z).normalize();
      const kneel = kp.clone().addScaledVector(toward, 1.1).add(new T.Vector3(toward.z, 0, -toward.x).multiplyScalar(0.6));
      ELIAN.ko = { t: 2.2, go: () => elianWalkTo(kneel.x, kneel.z, () => {
        ELIAN.pose = "kneel";
        ELIAN.f.rig.rotation.y = direction(ELIAN.f.rig.position, keeper);
        elianSay(["E23", "I6", "E24"]);
      }) };
    } else ELIAN.ko = { t: 4.2, go: () => elianSay(["I6"]) };
  };
}

// ---- each frame ----
const _elQ = new T.Quaternion();
function elianPose(dt) {
  const f = ELIAN.f, c = f.ctrl, t = clock;
  for (const k of FOE_BASE_JOINTS) c[k] && c[k].quaternion.identity();
  c.body.position.set(0, 0, 0);
  const acc = { by: 0, bz: 0 };
  if (ELIAN.pose === "walk") {
    // the officer's mocap walk, at her pace
    const clip = officerClips.clips.walk;
    ELIAN.leg += (1.25 * dt) / 1.56;
    officerClips.controls.forEach((name, i) => c[name] && c[name].quaternion.copy(foeSample(clip, ELIAN.leg, i, _elQ)));
    c.body.position.copy(foeSampleOff(clip, ELIAN.leg, new T.Vector3()));
    return;
  }
  const base = ELIAN.pose === "seat" ? FOE_BUSY.seat(t, ELIAN.w) : ELIAN.pose === "kneel" ? FOE_BUSY.altar_kneel(t, ELIAN.w) : LORE_POSES.listen(t, ELIAN.w);
  foeLayer(f, base, base, 0, 1, acc);
  const breath = Math.sin(t * 1.4);
  const life = { chest: [-0.03 * breath, 0, 0], neck: [0.05 * Math.sin(t * 0.31), 0.14 * Math.sin(t * 0.23 + 1), 0.03 * Math.sin(t * 0.41)], hips: [0, 0, 0.03 * Math.sin(t * 0.37)] };
  foeLayer(f, life, life, 0, 1, acc);
  // talking: head toward the officer, beats with the words, the hands working
  ELIAN.talkW = (ELIAN.talkW || 0) + ((elianSpeaking() ? 1 : 0) - (ELIAN.talkW || 0)) * Math.min(1, dt * 5);
  if (ELIAN.talkW > 0.01) {
    const lv = VOICE.level || 0, ph = Math.floor(t / 1.7), u = (t % 1.7) / 1.7;
    const look = clamp(Math.atan2(player.x - f.rig.position.x, player.z - f.rig.position.z) - f.rig.rotation.y, -1, 1);
    const sp = { neck: [0.1 * lv - 0.05, look * 0.5, 0.04 * lv], chest: [-0.05 * lv, look * 0.2, 0] };
    foeLayer(f, sp, sp, 0, ELIAN.talkW, acc);
    if (ELIAN.pose !== "listen") {
      const A0 = LORE_GESTURES[ph % 3], B0 = LORE_GESTURES[(ph + 1) % 3];
      foeLayer(f, A0, B0, ease(clamp((u - 0.7) / 0.3, 0, 1)), ELIAN.talkW * 0.7, acc);
    }
  }
  // the knock: knuckles to the pipe, three, a pause, three
  if (ELIAN.knockAnim > 0) {
    const k = 1.6 - ELIAN.knockAnim, hit = [0.9, 1.08, 1.26].some((h) => Math.abs(k - h) < 0.05) ? 1 : 0;
    const kn = { upperArmR: [-1.4, 0.2, -0.3], forearmR: [-1.2 + 0.4 * hit, 0, 0] };
    foeLayer(f, kn, kn, 0, 1, acc);
    ELIAN.knockAnim -= dt;
  }
  c.body.position.set(0, acc.by, acc.bz);
}
function elianUpdate(dt) {
  if (!ELIAN.ready || !PROG.zone) return;
  const f = ELIAN.f, S = elianState();
  // where she is shown: in the zone at her fire, in the chapel when she has joined
  if (ELIAN.where !== S.at && !ELIAN.walk) elianHome();
  const inChapel = !ZONE.inside && elianAtFight() && (phase === "walk" || phase === "duel" || phase === "choice" || phase === "ending" || phase === "after");
  if (inChapel) {
    if (ELIAN.where !== "chapel") {
      elianPlace(ELIAN_CHAPEL.x, floorHeight(ELIAN_CHAPEL.z, ELIAN_CHAPEL.x, 0.3), ELIAN_CHAPEL.z, direction(vec(ELIAN_CHAPEL.x, 0, ELIAN_CHAPEL.z), ELIAN_CHAPEL.pipe), "listen");
      ELIAN.where = "chapel";
    }
    f.rig.visible = mode !== "film" || film.kind === "rope";
  } else {
    if (ELIAN.where === "chapel") elianHome();
    const room = ELIAN.walk && ELIAN.where === "A" ? 2 : S.at === "A" ? 2 : 8;
    f.rig.visible = ZONE.inside && ZONE.room === room;
  }
  // walking somewhere
  if (ELIAN.walk && dt > 0) {
    const W = ELIAN.walk, p = f.rig.position, dx = W.x - p.x, dz = W.z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.08) {
      ELIAN.walk = null;
      ELIAN.pose = "listen";
      W.then && W.then();
    } else {
      f.rig.rotation.y = turn(f.rig.rotation.y, Math.atan2(dx, dz), dt * 6);
      const s = Math.min(d, 1.25 * dt);
      p.x += (dx / d) * s;
      p.z += (dz / d) * s;
      p.y = floorHeight(p.z, p.x, p.y + 0.3);
    }
  }
  // the meeting
  if (ZONE.inside && !S.met && S.at === "A" && ZONE.room === 2) {
    if (!ELIAN.heard && elianNearPlayer(ELIAN_CFG.notice)) {
      ELIAN.heard = true;
      knockSignal(0.35, 0.3);
    }
    if (elianNearPlayer(ELIAN_CFG.meet) && !ELIAN.playing && !ELIAN.queue.length) {
      S.met = true;
      saveProgress();
      elianSay(["E1", "E1b"], (id) => {
        if (id !== "E1b") return;
        const L = ELIAN.logs.A;
        elianWalkTo(L.x, L.z, () => {
          ELIAN.pose = "seat";
          f.rig.rotation.y = L.yaw;
        });
      });
      event("elian met");
    }
  }
  // at a fire with her
  const resting = restActive() && CAMPFIRE && CAMPFIRE.id === S.at && S.met && ELIAN.where === S.at;
  if (resting) elianRestTalk();
  else if (S.at === "A" && ELIAN.playing && ELIAN_CATCHUP.includes(ELIAN.playing.id) && !elianNearPlayer(6)) {
    // walked off mid catch-up: it waits for you
    voiceStop();
    ELIAN.queue.length = 0;
    ELIAN.playing = null;
  }
  ELIAN.lastRest = resting;
  // at C: the shirt as you come up to her
  if (ZONE.inside && S.at === "C" && !S.joined && elianNearPlayer(3.2) && !ELIAN.playing && !ELIAN.queue.length && !S.said.includes("shirt")) {
    elianOnce("shirt");
    elianShirt();
  }
  // Iven's lines in the chapel
  if (!ZONE.inside && phase === "walk" && mode === "play" && !ELIAN.i1 && flatDist(player, keeper) < 9) (ELIAN.i1 = true), elianSay(["I1"]);
  if (mode === "film" && film.kind === "rope" && film.S && film.time > film.S.catchAt && !ELIAN.i2) (ELIAN.i2 = true), voiceSay("I2", keeper.clone().add(vec(0, 2.2, 0)));
  if (mode !== "film") ELIAN.i2 = false;
  if (phase === "duel" && iven2.quick && !ELIAN.i3) (ELIAN.i3 = true), elianSay(["I3"]);
  if (phase !== "duel") ELIAN.i3 = false;
  elianFightUpdate(dt);
  elianPump();
  for (const J of ELIAN.junctions) {
    const done = S.pipes.includes(J.id);
    J.cap.visible = !done;
    if (J.spin > 0) (J.spin = Math.max(0, J.spin - dt * 0.6)), (J.wheel.rotation.z += dt * 9 * J.spin);
  }
  if (f.rig.visible) elianPose(dt);
}
// Hooks: the E prompt, the save.
{
  const basePrompt = zonePrompt,
    baseInteract = zoneInteract,
    baseLoad = zoneLoadState;
  zonePrompt = function () {
    return elianPrompt() || basePrompt();
  };
  zoneInteract = function () {
    return elianInteract() || baseInteract();
  };
  zoneLoadState = function () {
    baseLoad();
    elianState();
    ELIAN.queue.length = 0;
    ELIAN.playing = null;
    ELIAN.where = null;
    ELIAN.walk = null;
  };
}
