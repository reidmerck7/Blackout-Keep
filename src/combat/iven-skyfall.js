/* The falling sky (0.24.0): Iven's long-range gap closer. When the officer keeps 7 m or more away he
   crouches, tolls, launches high across the rotunda, hangs under the dome while a dark disc grows on the
   floor where he means to land, and drops onto it. The aim drifts after the officer until the last 0.2 s
   of the hang, when it locks and the disc turns to a hard ring. Landing: the core (46) within 1.6 m of the
   disc's centre, then a shockwave band out to 4.5 m (22) that a roll passes through. The clapper stays in
   the floor for the 1.8 s recovery. References: Radahn's meteor, Margit/Morgott's delayed leaping smash,
   Malenia's Waterfowl and the Crucible Knight's dive (the hang), Godfrey's stomp rings (the band).
   Timing (wind-up excluded): rise 0.5 s, hang SKY.hang (random), drop 0.2 s. No lights (Reid's lighting rule). */
const SKY = {
  far: 4.5, // he only does it from here out (was 7; Reid, 0.41.1: use it from closer)
  wait: 0.35, // (was 0.6) seconds the officer must stay that far before he considers it
  every: [6, 4.5], // 0.41.1, was 8 / 5.5; // at most once per this many seconds (phase one, two); was 10 / 7 (Reid: slightly more often)
  chance: [0.65, 0.8], // was 0.5 / 0.67
  apex: 4.8, // metres above the floor (raised clapper tops out ~8.4 m; the bell's body starts at 9.6 m)
  rise: 0.5,
  drop: 0.2,
  lock: 0.2,
  hang: [[0.45, 0.9], [0.35, 0.7]],
  track: [2.5, 3.2], // how fast the aim drifts after the officer while he hangs, m/s
  reach: 1.7, // he lands this far short of the disc's centre (where the clapper buries itself)
  core: 1.6,
  wave: [1.6, 4.5, 0.35, 0.35], // from, to, seconds, half the band's width
  recover: 1.5, // was 1.8 (0.41.0: he rolls his shoulders out of the crater quicker)
  afterUp: [0.3, 0.22], // after a knockdown: seconds between the officer getting up and the landing (phase one, two)
};
// Metres Iven is above the floor (read by iven-anim.js).
var ivenAir = 0;
const skyState = { far: 0, ready: 0, wave: null, disc: null, ring: null, waveMesh: null, cracks: [] };
// Telegraph and shockwave meshes, and a dust burst (hit-feedback.js's bursts, greyer and slower).
(() => {
  const flat = (geo, color, opacity) => {
    const m = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    );
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    m.renderOrder = 2;
    scene.add(m);
    return m;
  };
  // Soft dark disc: a radial gradient so it reads as a shadow, not a cut-out.
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d"),
    grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(0,0,0,1)");
  grad.addColorStop(0.7, "rgba(0,0,0,0.75)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new T.CanvasTexture(c);
  skyState.disc = flat(new T.PlaneGeometry(2, 2), 0x000000, 0);
  skyState.disc.material.map = tex;
  skyState.disc.material.color.set(0xffffff);
  skyState.ring = flat(new T.RingGeometry(0.94, 1, 64), 0xc9c2b0, 0);
  skyState.waveMesh = flat(new T.RingGeometry(0.9, 1, 96), 0xb8ad98, 0);
  // Crack scorch left where he lands: a dark star, fading over ~6 s.
  const k = document.createElement("canvas");
  k.width = k.height = 128;
  const q = k.getContext("2d");
  q.strokeStyle = "rgba(10,8,6,0.9)";
  q.lineCap = "round";
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 11; i++) {
    let a = (i / 11) * Math.PI * 2 + r() * 0.4,
      x = 64,
      y = 64,
      len = 26 + r() * 34;
    q.lineWidth = 3.2;
    q.beginPath();
    q.moveTo(x, y);
    for (let d = 0; d < len; d += 6) {
      a += (r() - 0.5) * 0.6;
      x += Math.cos(a) * 6;
      y += Math.sin(a) * 6;
      q.lineWidth = Math.max(0.8, 3.2 * (1 - d / len));
      q.lineTo(x, y);
    }
    q.stroke();
  }
  const ctex = new T.CanvasTexture(k);
  for (let i = 0; i < 2; i++) {
    const m = flat(new T.PlaneGeometry(1, 1), 0xffffff, 0);
    m.material.map = ctex;
    skyState.cracks.push({ mesh: m, t: 99 });
  }
})();
const skyDust = makeBurst(60, 0x6e665c, 0.09, 1.1, false);
function skyCrack(at, size) {
  const c = skyState.cracks.reduce((a, b) => (a.t > b.t ? a : b));
  c.t = 0;
  c.mesh.position.set(at.x, floorHeight(at.z, at.x) + 0.012, at.z);
  c.mesh.scale.setScalar(size);
  c.mesh.rotation.z = Math.random() * Math.PI * 2;
  c.mesh.visible = true;
}
function skyDustAt(at, strength, ring) {
  const p = vec(at.x, floorHeight(at.z, at.x) + 0.05, at.z);
  fireBurst(skyDust, p, vec(0, ring ? 0.15 : 0.6, 0), strength, ring ? [2.5, 2.5] : [1.0, 1.6], ring ? 2.2 : 1.2);
  if (ring) {
    // Flatten the spray into a ring along the floor.
    skyDust.vel.forEach((v) => {
      v.y = Math.abs(v.y) * 0.25 + 0.3;
    });
  }
}
// Sounds: a low toll at the crouch, a rising rush on the launch, a hum in the hang, the boom on landing.
function skySound(kind) {
  if (kind === "toll") {
    chime(55);
  } else if (kind === "launch") {
    sfxNoise({ type: "bandpass", f0: 180, f1: 900, q: 0.8, dur: 0.55, gain: 0.32, attack: 0.05 });
    sfxTone({ f0: 60, f1: 38, type: "sine", dur: 0.35, gain: 0.35 });
  } else if (kind === "hang") {
    sfxTone({ f0: 110, f1: 116, type: "triangle", dur: 0.7, gain: 0.08, attack: 0.15 });
  } else if (kind === "land") {
    sfxTone({ f0: 72, f1: 30, type: "sine", dur: 0.9, gain: 0.6 });
    sfxNoise({ type: "lowpass", f0: 900, f1: 160, q: 0.7, dur: 0.7, gain: 0.45 });
    chime(70);
    chime(52);
  }
}
// From keeperAI when he has no move: should he leap? (He walks in otherwise.)
function skyfallWanted(dt, d) {
  const quick = iven2.quick ? 1 : 0,
    inRing = Math.hypot(player.x - RING.x, player.z - RING.z) < RING.floor + 0.3;
  skyState.ready -= dt;
  if (d < SKY.far || !inRing) {
    skyState.far = 0;
    return false;
  }
  skyState.far += dt;
  if (skyState.far < SKY.wait || skyState.ready > 0 || cooldown > 0) return false;
  if (ivenRand() < SKY.chance[quick]) {
    skyState.ready = SKY.every[quick];
    skyState.far = 0;
    return true;
  }
  skyState.far = SKY.wait - 1.0; // ask again a second later
  return false;
}
// Fill in the move when it is chosen (bellkeeper.js chooseMove).
function skyfallSetup(m, opts = {}) {
  const [a, b] = SKY.hang[iven2.quick ? 1 : 0],
    authored = 1.65 - 1.3; // the hang as authored in iven-moves.js
  let hang = a + (b - a) * ivenRand();
  if (opts.knockFollow) {
    // After the yoke check knocks the officer down (0.35.0): land SKY.afterUp seconds after he can act.
    const want = knockRecoverIn() + SKY.afterUp[iven2.quick ? 1 : 0];
    hang = want - m.wind - SKY.rise - SKY.drop;
    if (hang < authored) {
      m.wind = Math.max(0.45, want - SKY.rise - SKY.drop - authored);
      m.windScale = m.wind / m.baseWind;
      hang = Math.max(0.2, want - m.wind - SKY.rise - SKY.drop);
    }
    skyState.ready = SKY.every[iven2.quick ? 1 : 0]; // counts as his Falling sky for the cooldown
    skyState.far = 0;
  }
  m.active = SKY.rise + hang + SKY.drop;
  m.recover = SKY.recover;
  m.airHold = { at: 1.45, len: Math.max(0, hang - authored) };
  m.sky = { hang, from: null, spot: null, locked: false, landed: false, hum: false };
}
function skyClampSpot(x, z) {
  const R = RING.floor - 1.0,
    dx = x - RING.x,
    dz = z - RING.z,
    r = Math.hypot(dx, dz);
  return r > R ? vec(RING.x + (dx / r) * R, 0, RING.z + (dz / r) * R) : vec(x, 0, z);
}
// Every frame of the move, from keeperAI: the flight, the telegraph, the landing.
function skyfallUpdate(m, dt) {
  const S = m.sky,
    u = m.t - m.wind,
    hangEnd = SKY.rise + S.hang,
    land = hangEnd + SKY.drop;
  if (u < 0) {
    ivenAir = 0;
    if (!S.toll && m.t > m.wind * 0.35) {
      S.toll = true;
      skySound("toll");
      skyDustAt(keeper, 0.4, false);
    }
    return;
  }
  if (!S.from) {
    S.from = keeper.clone();
    S.spot = skyClampSpot(player.x, player.z);
    skySound("launch");
    skyDustAt(keeper, 1, true);
    skyCrack(keeper, 1.6);
    event("skyfall launch");
  }
  // The aim drifts after the officer until the lock.
  if (u < hangEnd - SKY.lock) {
    const want = skyClampSpot(player.x, player.z),
      gap = flatDist(want, S.spot),
      step = Math.min(gap, SKY.track[iven2.quick ? 1 : 0] * dt);
    if (gap > 1e-4) S.spot.lerp(want, step / gap);
  } else if (!S.locked) {
    S.locked = true;
    event("skyfall lock");
  }
  // Where he comes down: short of the spot along his line of flight, so the clapper buries itself in it.
  const dir = vec(S.spot.x - S.from.x, 0, S.spot.z - S.from.z),
    len = dir.length();
  dir.multiplyScalar(len > 1e-3 ? 1 / len : 0);
  const end = S.spot.clone().addScaledVector(dir, -Math.min(SKY.reach, len));
  let frac, h;
  if (u < SKY.rise) {
    const x = u / SKY.rise;
    frac = 0.75 * (1 - (1 - x) * (1 - x));
    h = SKY.apex * (1 - (1 - x) * (1 - x));
  } else if (u < hangEnd) {
    const x = (u - SKY.rise) / S.hang;
    frac = 0.75 + 0.17 * x;
    h = SKY.apex + 0.12 * Math.sin(Math.PI * x);
    if (!S.hum) {
      S.hum = true;
      skySound("hang");
    }
  } else if (u < land) {
    const x = (u - hangEnd) / SKY.drop;
    frac = 0.92 + 0.08 * x;
    h = SKY.apex * (1 - x * x);
  } else {
    frac = 1;
    h = 0;
  }
  if (!S.landed) {
    keeper.x = S.from.x + (end.x - S.from.x) * frac;
    keeper.z = S.from.z + (end.z - S.from.z) * frac;
    if (len > 0.3) m.aim = direction(S.from, S.spot);
  }
  ivenAir = Math.max(0, h);
  if (u >= land && !S.landed) {
    S.landed = true;
    ivenAir = 0;
    blockMove(keeper, vec(0, 0, 0), false); // off a column or out of the wall, if the spot was tight
    skyfallLand(m, S.spot);
  }
}
function skyfallLand(m, at) {
  skySound("land");
  skyDustAt(at, 1, true);
  skyCrack(at, 2.6);
  cameraKick(direction(at, player), 0.07);
  event("skyfall land");
  // The core: the disc itself, or right under him.
  if (flatDist(at, player) < SKY.core || flatDist(keeper, player) < 0.75 * IVEN_SIZE) injure(IVEN_DAMAGE.skyfall, "skyfall");
  skyState.wave = { at: at.clone(), t: 0, hit: hp <= 0 || hurt > 0 };
  blastBreaks(at, 0, SKY.core + 0.6); // props under him break (breakables.js)
  // The grate: as with the raised bell, it catches the clapper and holds him.
  if (!broken && Math.abs(at.x - grate.x) < 1.6 && Math.abs(at.z - grate.z) < 1.5) {
    broken = true;
    grateBreaks++;
    m.recover = 2.5;
    m.stuck = true;
    m.queue = null;
    announce("The bell is caught in the grate. His guard is open.", 3);
    event("grate");
  }
}
// Every frame (keeperAI): the shockwave's hit, whatever move he has gone on to.
function skyWaveHit(dt) {
  const W = skyState.wave;
  if (!W) return;
  W.t += dt;
  const [r0, r1, dur, half] = SKY.wave;
  if (W.t > dur) {
    skyState.wave = null;
    return;
  }
  const r = r0 + (r1 - r0) * (W.t / dur),
    d = flatDist(W.at, player);
  blastBreaks(W.at, r - half, r + half); // the wave breaks props as it passes
  if (!W.hit && d > r0 && Math.abs(d - r) < half) {
    W.hit = true;
    injure(IVEN_DAMAGE.skywave, "skywave");
  }
}
// From pose (pose dt): the telegraph, the wave and the cracks.
function skyFxUpdate(dt) {
  stepBurst(skyDust, dt);
  const m = move && move.type === "skyfall" && phase === "duel" ? move : null,
    S = m && m.sky,
    disc = skyState.disc,
    ring = skyState.ring;
  if (S && S.spot && !S.landed) {
    const u = m.t - m.wind,
      grow = clamp((u - 0.15) / (SKY.rise + S.hang - SKY.lock - 0.15), 0, 1),
      y = floorHeight(S.spot.z, S.spot.x) + 0.02;
    disc.visible = true;
    disc.position.set(S.spot.x, y, S.spot.z);
    disc.scale.setScalar(SKY.core * (0.45 + 0.55 * grow));
    disc.material.opacity = 0.7 * grow;
    ring.visible = S.locked;
    if (S.locked) {
      ring.position.set(S.spot.x, y + 0.002, S.spot.z);
      ring.scale.setScalar(SKY.core);
      ring.material.opacity = 0.55;
    }
  } else {
    disc.visible = ring.visible = false;
  }
  const W = skyState.wave,
    wm = skyState.waveMesh;
  if (W) {
    const [r0, r1, dur] = SKY.wave,
      x = clamp(W.t / dur, 0, 1);
    wm.visible = true;
    wm.position.set(W.at.x, floorHeight(W.at.z, W.at.x) + 0.03, W.at.z);
    wm.scale.setScalar(r0 + (r1 - r0) * x);
    wm.material.opacity = 0.45 * (1 - x);
  } else wm.visible = false;
  for (const c of skyState.cracks) {
    if (!c.mesh.visible) continue;
    c.t += dt;
    c.mesh.material.opacity = c.t < 4 ? 0.85 : Math.max(0, 0.85 * (1 - (c.t - 4) / 2));
    if (c.t > 6) c.mesh.visible = false;
  }
}
function skyfallReset() {
  ivenAir = 0;
  skyState.far = 0;
  skyState.ready = 0;
  skyState.wave = null;
  for (const c of skyState.cracks) {
    c.t = 99;
    c.mesh.visible = false;
  }
}
