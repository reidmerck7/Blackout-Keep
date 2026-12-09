/* The campfire on the gatehouse stair's top landing (0.40.0): the first rest point, passed on the way down
   to the chapel. Model built in Blender (production/props/campfire/campfire_build.py, campfire.glb node
   "campfire"); the flames are the chapel's flame sprites, the light one warm unshadowed point light
   (off on Low). Rest, levelling and sitting are in gameplay/rest.js. */
const CAMPFIRE = { x: -2.9, z: 16.95, r: 0.62 };
CAMPFIRE.y = floorHeight(CAMPFIRE.z);
// The seat log on the wall side of the fire (Reid, Dec 9: sit on a log): he sits on it facing the fire and,
// past it, the stair down to the chapel. seat: where he stands before he sits (log 0.3 m behind his heels).
// The log's top is 0.5 m up (campfire_build.py: r 0.22 on chocks).
{
  const d = new T.Vector3(1, 0, 0.12).normalize(); // seat -> fire
  CAMPFIRE.facing = d;
  CAMPFIRE.seat = { x: CAMPFIRE.x - d.x * 1.05, z: CAMPFIRE.z - d.z * 1.05, yaw: Math.atan2(d.x, d.z) };
  CAMPFIRE.log = { x: CAMPFIRE.seat.x - d.x * 0.3, z: CAMPFIRE.seat.z - d.z * 0.3, top: 0.5 };
}
CAMPFIRE.spawn = { x: -1.5, z: 16.3 };
// The Poly Haven scans are daylight-bright: tinted down to the chapel's stone and wood (heroTint, by
// material name), and the ember glow in the charred bark kept low so the flame leads.
Object.assign(heroTint, { rock: 0x6e665e, bark: 0x5e4d3e, ash: 0x6a625a, endgrain: 0x8a7764 });
{
  heroProp("campfire", scene, CAMPFIRE.x, CAMPFIRE.y, CAMPFIRE.z, 0.4, "campfire");
  heroPropFiles["campfire.glb"].then((model) =>
    model.traverse((o) => {
      if (o.isMesh && [].concat(o.material).some((m) => m.name === "char"))
        [].concat(o.material).forEach((m) => m.name === "char" && (m.emissiveIntensity = 0.5));
      if (o.isMesh && [].concat(o.material).some((m) => m.name === "glass")) o.castShadow = false;
    }),
  );
  obstacles.push([CAMPFIRE.x, CAMPFIRE.z, CAMPFIRE.r]);
  const L = CAMPFIRE.log, d = CAMPFIRE.facing, across = [d.z, -d.x];
  heroProp("campfire", scene, L.x, CAMPFIRE.y, L.z, CAMPFIRE.seat.yaw, "log");
  // Small circles a little behind its axis, so he can stand with his heels against it.
  for (const k of [-0.5, 0, 0.5]) obstacles.push([L.x - d.x * 0.08 + across[0] * k, L.z - d.z * 0.08 + across[1] * k, 0.08]);
  CAMPFIRE.flames = [
    flame(scene, CAMPFIRE.x, CAMPFIRE.y + 0.1, CAMPFIRE.z, 1.05),
    flame(scene, CAMPFIRE.x + 0.1, CAMPFIRE.y + 0.05, CAMPFIRE.z - 0.07, 0.7),
  ];
  const l = new T.PointLight(0xff8a3a, 3.2, 7, 2);
  l.position.set(CAMPFIRE.x, CAMPFIRE.y + 0.95, CAMPFIRE.z);
  scene.add(l);
  CAMPFIRE.light = l;
}
{
  const before = torchQuality; // Low drops it, like the braziers (one fewer light per lit pixel)
  torchQuality = function (q) {
    before(q);
    CAMPFIRE.light.visible = q !== "low";
  };
}
// The fire breathes: a slow swell plus a quick flicker.
function campfireFlicker() {
  const t = clock;
  CAMPFIRE.light.intensity = 3.2 * (0.85 + 0.1 * Math.sin(t * 2.3) + 0.06 * Math.sin(t * 11.7 + 1.3) + 0.04 * Math.sin(t * 23.1));
}
