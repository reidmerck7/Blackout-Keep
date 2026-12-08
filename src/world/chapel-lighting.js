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
for (let s of [-1, 1])
  for (let z of [-7.9, 0.4, 6.9]) {
    let x = s * 5.65;
    heroProp("chapel_furniture", root, s * 5.97, 1.9, z, -s * Math.PI / 2, "sconce"); // Blender sconce, its cage under the flame
    flame(root, x, 2.62, z, 1.2);
    const l = new T.PointLight(0xff943c, 17, 8, 2);
    l.position.set(x - s * 0.15, 2.8, z);
    scene.add(l);
    sconceLights.push(l);
  }
const hemi = new T.HemisphereLight(0xa6bdcf, 0x4d3930, 0.84);
scene.add(hemi);
let moon = new T.DirectionalLight(0xc7daed, 2.3);
moon.position.set(-3, 9, -10);
moon.target.position.set(1, 0, 3);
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
    -6.7,
  );
  o.rotation.set(-0.65, 0.12, -0.14);
  o.castShadow = false;
}
const motePos = [];
for (let i = 0; i < 260; i++)
  motePos.push((rand() - 0.5) * 11, rand() * 7, -10 + rand() * 29);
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
