/* Fire as fire (0.50.0, Reid: "the fire throwers' throw should look like an actual ball of fire"): a pooled
   billboard particle system with soft, additive flame puffs, bright embers and dark smoke. Each puff is born
   white-yellow, cools to orange and deep red as it rises and grows, and fades; smoke drifts up behind.
   Used by the Cinder Thrower's pots in flight (a burning core trailing flame), their burst, the fire they leave
   on the floor, and the lit pot in his hand during the wind-up (Astra T1: "the lit hand is the first clear
   warning"). No lights are added or toggled (zone perf rule). flameEmit(kind, pos, vel, size, life). */
const FLAME = { pool: 220 };
const flameTex = (() => {
  const make = (stops) => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d"),
      gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [o, col] of stops) gr.addColorStop(o, col);
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    // Break the disc up a little so puffs don't read as dots.
    g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2,
        r = 16 + Math.random() * 14;
      g.fillStyle = "rgba(0,0,0,0.35)";
      g.beginPath();
      g.arc(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, 4 + Math.random() * 6, 0, Math.PI * 2);
      g.fill();
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  };
  return {
    flame: make([[0, "rgba(255,255,255,1)"], [0.25, "rgba(255,230,180,0.95)"], [0.55, "rgba(255,255,255,0.45)"], [1, "rgba(255,255,255,0)"]]),
    smoke: make([[0, "rgba(255,255,255,0.55)"], [0.6, "rgba(255,255,255,0.25)"], [1, "rgba(255,255,255,0)"]]),
  };
})();
const flamePool = Array.from({ length: FLAME.pool }, () => {
  const s = new T.Sprite(new T.SpriteMaterial({ map: flameTex.flame, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: true }));
  s.visible = false;
  s.renderOrder = 3;
  scene.add(s);
  return { s, v: new T.Vector3(), life: 0, max: 1, size: 1, kind: "flame", spin: 0 };
});
let flameNext = 0;
function flameEmit(kind, pos, vel, size, life) {
  const P = flamePool[flameNext];
  flameNext = (flameNext + 1) % FLAME.pool;
  P.kind = kind;
  P.s.position.copy(pos);
  P.v.copy(vel || _flv.set(0, 0, 0));
  P.size = size;
  P.life = P.max = life;
  P.spin = (Math.random() - 0.5) * 3;
  P.s.material.rotation = Math.random() * Math.PI * 2;
  const smoke = kind === "smoke";
  P.s.material.map = smoke ? flameTex.smoke : flameTex.flame;
  P.s.material.blending = smoke ? T.NormalBlending : T.AdditiveBlending;
  P.s.visible = true;
  return P;
}
const _flv = new T.Vector3(),
  _flc = [new T.Color(1, 0.95, 0.75), new T.Color(1, 0.5, 0.12), new T.Color(0.55, 0.12, 0.03)];
// A burning ball: a hot core and a few licking flamePool around it, and a trail of puffs (call each frame).
function flameBall(pos, vel, dt, scale = 1) {
  const n = Math.max(1, Math.round(dt * 90));
  for (let i = 0; i < n; i++) {
    const j = _flv.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(0.6).addScaledVector(vel || _flv, 0).clone();
    flameEmit("flame", pos.clone().add(j.clone().multiplyScalar(0.12 * scale)), j.add(vec(0, 0.6, 0)), (0.2 + Math.random() * 0.14) * scale, 0.22 + Math.random() * 0.16);
  }
  flameEmit("core", pos, null, 0.2 * scale, dt * 1.5);
  if (Math.random() < dt * 14) flameEmit("smoke", pos, vec(0, 0.4, 0), 0.25 * scale, 0.7);
  if (Math.random() < dt * 20) flameEmit("ember", pos, vec((Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2), 0.04, 0.5);
}
// A pot bursting: a ball of flame, embers flung out, smoke.
function flameBurst(pos, scale = 1) {
  for (let i = 0; i < 26; i++) {
    const d = vec(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).normalize();
    flameEmit("flame", pos.clone().addScaledVector(d, 0.1), d.multiplyScalar((1.2 + Math.random() * 2.2) * scale), (0.35 + Math.random() * 0.35) * scale, 0.35 + Math.random() * 0.3);
  }
  for (let i = 0; i < 14; i++)
    flameEmit("ember", pos.clone(), vec((Math.random() - 0.5) * 6, 1 + Math.random() * 4, (Math.random() - 0.5) * 6), 0.045, 0.6 + Math.random() * 0.5);
  for (let i = 0; i < 6; i++) flameEmit("smoke", pos.clone().add(vec(0, 0.3, 0)), vec((Math.random() - 0.5) * 0.8, 0.7 + Math.random() * 0.5, (Math.random() - 0.5) * 0.8), 0.6 * scale, 1.3);
}
// Fire on the floor: tongues licking up across the patch (rate per second).
function flamePatch(center, r, dt, rate = 30) {
  const n = Math.floor(rate * dt + Math.random());
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2,
      q = Math.sqrt(Math.random()) * r * 0.9;
    flameEmit("flame", vec(center.x + Math.cos(a) * q, center.y + 0.05, center.z + Math.sin(a) * q), vec(0, 0.9 + Math.random() * 0.7, 0), 0.25 + Math.random() * 0.3, 0.45 + Math.random() * 0.35);
  }
  if (Math.random() < dt * 4) flameEmit("smoke", vec(center.x, center.y + 0.6, center.z), vec(0, 0.6, 0), 0.7 * r, 1.6);
}
function flamesUpdate(dt) {
  for (const P of flamePool) {
    if (!P.s.visible) continue;
    P.life -= dt;
    if (P.life <= 0) {
      P.s.visible = false;
      continue;
    }
    const u = 1 - P.life / P.max,
      m = P.s.material;
    P.s.position.addScaledVector(P.v, dt);
    m.rotation += P.spin * dt;
    if (P.kind === "smoke") {
      P.v.y += 0.3 * dt;
      m.color.setRGB(0.09, 0.08, 0.075);
      m.opacity = 0.55 * Math.sin(Math.PI * u);
      P.s.scale.setScalar(P.size * (1 + 1.6 * u));
    } else if (P.kind === "ember") {
      P.v.y -= 3 * dt;
      m.color.setRGB(1, 0.6 + 0.3 * (1 - u), 0.25);
      m.opacity = 1 - u;
      P.s.scale.setScalar(P.size);
    } else if (P.kind === "core") {
      m.color.setRGB(1, 0.92, 0.7);
      m.opacity = 1;
      P.s.scale.setScalar(P.size * (0.9 + 0.2 * Math.random()));
    } else {
      // Flame: hot and small, then orange and bigger, then a dull red as it dies.
      P.v.y += 1.2 * dt;
      P.v.multiplyScalar(1 - 2.2 * dt);
      const c = u < 0.35 ? _flc[0].clone().lerp(_flc[1], u / 0.35) : _flc[1].clone().lerp(_flc[2], (u - 0.35) / 0.65);
      m.color.copy(c);
      m.opacity = Math.min(1, (1 - u) * 1.4);
      P.s.scale.setScalar(P.size * (0.7 + 0.8 * Math.sin(Math.min(1, u * 1.3) * Math.PI * 0.6)));
    }
  }
}
