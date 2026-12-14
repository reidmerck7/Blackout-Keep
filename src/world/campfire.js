/* Campfires (0.40.0; one per zone 1 rest point since 0.46.0). Model built in Blender (production/props/campfire/campfire_build.py, campfire.glb node
   "campfire"); the flames are the chapel's flame sprites, the light one warm unshadowed point light
   (off on Low). Rest, levelling and sitting are in gameplay/rest.js. */
// 0.46.0: one fire per rest point of zone 1 (A guardroom, B cistern, B2 armoury stair, C Gaoler's annex; the
// landing fire moved to C, design bible 2). CAMPFIRE is the one he last rested at, or the nearest when resting.
const ZONE_DIRS = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
Object.assign(heroTint, { rock: 0x6e665e, bark: 0x5e4d3e, ash: 0x6a625a, endgrain: 0x8a7764 });
function makeCampfire(id, x, y, z, look) {
  const F = { id, x, y, z, r: 0.62 };
  // The seat log behind the fire: he sits facing the fire and `look` past it (seat -> fire = d).
  const d = new T.Vector3(look[0], 0, look[1]).normalize();
  F.facing = d;
  F.seat = { x: x - d.x * 1.05, z: z - d.z * 1.05, yaw: Math.atan2(d.x, d.z) };
  F.log = { x: F.seat.x - d.x * 0.3, z: F.seat.z - d.z * 0.3, top: 0.5 };
  F.spawn = { x: x + d.z * 1.4 - d.x * 0.3, z: z - d.x * 1.4 - d.z * 0.3 };
  heroProp("campfire", scene, x, y, z, 0.4, "campfire");
  obstacles.push([x, z, F.r, y]);
  const across = [d.z, -d.x];
  heroProp("campfire", scene, F.log.x, y, F.log.z, F.seat.yaw, "log");
  for (const k of [-0.5, 0, 0.5]) obstacles.push([F.log.x - d.x * 0.08 + across[0] * k, F.log.z - d.z * 0.08 + across[1] * k, 0.08, y]);
  F.flames = [flame(scene, x, y + 0.1, z, 1.05), flame(scene, x + 0.1, y + 0.05, z - 0.07, 0.7)];
  return F;
}
// One light for all the fires (0.46.2): it sits at the nearest one. Every extra point light costs every lit
// pixel in the scene, and adding or hiding one recompiles every material (the freeze Reid hit at Iven's door).
const campfireLight = new T.PointLight(0xff8a3a, 3.2, 7, 2);
scene.add(campfireLight);
const CAMPFIRES = ZONE1.fires.map(([id, , X, Y, Z, look]) => makeCampfire(id, X, zgy(Z), zgz(Y), ZONE_DIRS[look]));
let CAMPFIRE = CAMPFIRES.find((f) => f.id === "C") || CAMPFIRES[0];
const campfireById = (id) => CAMPFIRES.find((f) => f.id === id);
heroPropFiles["campfire.glb"].then((model) =>
  model.traverse((o) => {
    if (o.isMesh && [].concat(o.material).some((m) => m.name === "char"))
      [].concat(o.material).forEach((m) => m.name === "char" && (m.emissiveIntensity = 0.5));
    if (o.isMesh && [].concat(o.material).some((m) => m.name === "glass")) o.castShadow = false;
  }),
);
{
  const before = torchQuality; // Low drops it, like the braziers (one fewer light per lit pixel)
  torchQuality = function (q) {
    before(q);
    campfireLight.visible = q !== "low";
  };
}
// The fire breathes: a slow swell plus a quick flicker.
function campfireFlicker() {
  const t = clock;
  let F = CAMPFIRES[0], best = 1e9;
  for (const f of CAMPFIRES) {
    const d = Math.hypot(player.x - f.x, player.z - f.z) + 3 * Math.abs(player.y - f.y);
    if (d < best) (best = d), (F = f);
  }
  campfireLight.position.set(F.x, F.y + 0.95, F.z);
  campfireLight.intensity = 3.2 * (0.85 + 0.1 * Math.sin(t * 2.3) + 0.06 * Math.sin(t * 11.7 + 1.3) + 0.04 * Math.sin(t * 23.1));
}
