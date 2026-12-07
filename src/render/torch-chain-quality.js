const torch = group(scene),
  torchModel = group(torch);
cyl(torchModel, leather, 0, -0.215, 0, 0.047, 0.035, 0.53);
profile(torchModel, iron, 0, 0.043, 0, [
  [0.042, -0.05],
  [0.088, 0.07],
  [0.08, 0.15],
  [0.055, 0.18],
]);
for (let i = 0; i < 3; i++)
  band(torchModel, brass, 0, 0.04 + i * 0.045, 0, 0.071 + i * 0.004, 0.01);
bake(torchModel);
flame(torch, 0, 0.19, 0, 1.05);
const fireLight = new T.PointLight(0xffab57, 35, 14, 1.85);
fireLight.castShadow = true;
fireLight.shadow.mapSize.set(512, 512);
fireLight.shadow.camera.near = 0.12;
fireLight.shadow.camera.far = 15;
fireLight.shadow.bias = -0.003;
fireLight.shadow.normalBias = 0.035;
scene.add(fireLight);
const handBell = group(scene);
bell(handBell, 0, 0, 0, 0.23, brass);
bake(handBell);
const chainLinks = [];
for (let i = 0; i < 16; i++) {
  let link = tor(scene, iron, 0, 0, 0, 0.042, 0.011);
  link.scale.y = 1.5;
  chainLinks.push(link);
}
function drawChain(start, end) {
  let d = end.clone().sub(start),
    l = d.length(),
    count = Math.min(16, Math.max(3, Math.round(l / 0.12)));
  for (let i = 0; i < 16; i++) {
    let link = chainLinks[i];
    link.visible = i < count;
    if (!link.visible) continue;
    let t = (i + 0.5) / count;
    link.position.copy(start).lerp(end, t);
    link.position.y -= Math.sin(t * Math.PI) * Math.min(0.18, l * 0.15);
    link.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      d.clone().normalize(),
    );
    link.rotateY(((i % 2) * Math.PI) / 2);
    link.scale.y = Math.max(1.4, l / count / 0.071);
  }
}
function torchQuality(q) {
  if (typeof atmosphereQuality === "function") atmosphereQuality(q);
  const high = q === "high",
    low = q === "low";
  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, high ? 1.65 : low ? 0.75 : 1),
  );
  renderer.setSize(innerWidth, innerHeight);
  fireLight.castShadow = !low;
  let size = high ? 1024 : 512;
  if (fireLight.shadow.mapSize.x !== size) {
    fireLight.shadow.mapSize.set(size, size);
    if (fireLight.shadow.map) {
      fireLight.shadow.map.dispose();
      fireLight.shadow.map = null;
    }
  }
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
torchQuality("balanced");
