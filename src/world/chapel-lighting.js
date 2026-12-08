const flames = [];
const sconceLights = []; // brightened for the duel by chapel-fight-light.js
function flame(p, x, y, z, scale = 1) {
  let f = group(p, x, y, z);
  f.scale.setScalar(scale);
  const spr = new T.Sprite(
    new T.SpriteMaterial({
      map: fireSprite,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  spr.scale.set(0.38, 0.77, 1);
  spr.position.y = 0.15;
  f.add(spr);
  flames.push(f);
  return f;
}
// Six sconces on the ring wall, clear of the arch, the apse, the door and the statue (angles from east, CCW).
for (const deg of [30, 65, 115, 150, 210, 330]) {
  const a = (deg * Math.PI) / 180,
    out = [Math.cos(a), -Math.sin(a)], // toward the wall in game x, z
    at = (r) => [RING.x + out[0] * r, RING.z + out[1] * r];
  const [wx, wz] = at(RING.wall - 0.03), [fx, fz] = at(RING.wall - 0.35), [lx, lz] = at(RING.wall - 0.5);
  heroProp("chapel_furniture", root, wx, 1.9, wz, Math.atan2(-out[0], -out[1]), "sconce"); // Blender sconce, its cage under the flame
  flame(root, fx, 2.62, fz, 1.2);
  const l = new T.PointLight(0xff943c, 17, 8, 2);
  l.position.set(lx, 2.8, lz);
  scene.add(l);
  sconceLights.push(l);
}
const hemi = new T.HemisphereLight(0xa6bdcf, 0x4d3930, 0.84);
scene.add(hemi);
let moon = new T.DirectionalLight(0xc7daed, 2.3);
// Through the oculus (0.23.0): the same moon, steeper, so its pool lands on the fight floor south of the bell.
moon.position.set(RING.x - 2.5, 10, RING.z - 4.5);
moon.target.position.set(RING.x, 0, RING.z);
scene.add(moon, moon.target);
for (let i = 0; i < 3; i++) {
  const m = new T.MeshBasicMaterial({
    color: 0xb3c8cc,
    transparent: true,
    opacity: 0.023,
    depthWrite: false,
    side: T.DoubleSide,
  });
  let o = mesh(
    scene,
    new T.PlaneGeometry(0.67, 10),
    m,
    -1.5 + i * 1.45,
    4.2,
    -6.7, // hidden by chapel-atmosphere.js (ray-marched shafts replace them)
  );
  o.rotation.set(-0.65, 0.12, -0.14);
  o.castShadow = false;
}
const motePos = [];
for (let i = 0; i < 260; i++)
  {
  const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 13;
  motePos.push(RING.x + Math.cos(a) * r, rand() * 9, RING.z + Math.sin(a) * r);
}
const mg = new T.BufferGeometry();
mg.setAttribute("position", new T.Float32BufferAttribute(motePos, 3));
const motes = new T.Points(
  mg,
  new T.PointsMaterial({
    color: 0xb6ae9c,
    size: 0.019,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  }),
);
scene.add(motes);
/* The signal banners, shaft labels, and flood line belong to the gate crew. */
