"""Frame-cost probe: where a frame's time goes, per quality setting, as numbers.
Headless Chrome runs on SwiftShader (a CPU rasterizer), so absolute ms are not an M2's; the split between
parts (shafts, bloom, shadows, lights, resolution) is what to compare between builds.
usage: python3 tools/review/perf_probe.py [frames]   (serve the repo on :8000 first)"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
N = int(sys.argv[1]) if len(sys.argv) > 1 else 20
PROBE = r"""
async (N) => {
  window.requestAnimationFrame = () => 0;
  try { begin(); } catch (e) {}
  reset(true); mode = 'play'; phase = 'walk';
  const [ox, oz] = typeof RING === 'undefined' ? [0, 0] : [-1.25, -2.4];
  player.set(0.6 + ox, 0, -2.8 + oz); keeper.set(-1.75 + ox, 0, -6.05 + oz);
  startDuel();
  const gl = renderer.getContext(), px = new Uint8Array(4);
  const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const dt = 1 / 60;
  const step = () => { update(dt); conduct(); pose(dt); view(dt); };
  const run = (n) => {
    let js = 0, gpu = 0;
    for (let i = 0; i < n; i++) {
      sync(); let t = performance.now(); step(); js += performance.now() - t;
      t = performance.now(); renderFrame(); sync(); gpu += performance.now() - t;
    }
    return { js: +(js / n).toFixed(2), render: +(gpu / n).toFixed(1) };
  };
  const counts = () => {
    renderer.info.autoReset = false; renderer.info.reset(); renderFrame(); sync();
    const r = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
    renderer.info.autoReset = true; return r;
  };
  const out = {};
  const buf = renderer.getDrawingBufferSize(new THREE.Vector2());
  for (const q of ['low', 'balanced', 'high']) {
    torchQuality(q); run(4);
    const b = renderer.getDrawingBufferSize(new THREE.Vector2());
    out[q] = { px: (b.x * b.y / 1e6).toFixed(2) + 'MP', ...counts(), ...run(N) };
  }
  // Ablations on High: turn one thing off, measure, turn it back on.
  torchQuality('high'); run(4);
  const base = run(N).render;
  const abl = {};
  const tryOff = (name, off, on) => { off(); run(3); abl[name] = +(base - run(N).render).toFixed(1); on(); };
  tryOff('shafts', () => ATMOS.shafts.visible = false, () => ATMOS.shafts.visible = true);
  tryOff('bloom', () => glint.on = false, () => glint.on = true);
  tryOff('torchShadow', () => { fireLight.castShadow = false; }, () => { fireLight.castShadow = true; });
  tryOff('moonShadow', () => { moon.castShadow = false; }, () => { moon.castShadow = true; });
  const pls = []; scene.traverse(o => { if (o.isPointLight && o.visible && o !== fireLight) pls.push(o); });
  tryOff('pointLightsExceptTorch(' + pls.length + ')', () => pls.forEach(l => l.visible = false), () => pls.forEach(l => l.visible = true));
  const dust = ATMOS.dust && (ATMOS.dust.mesh || ATMOS.dust.points);
  const pr = renderer.getPixelRatio();
  tryOff('pixelRatio1.0', () => { renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight); }, () => { renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); });
  // Inventory.
  let meshes = 0, shadowCasters = 0, skinned = 0, mats = new Set(), lights = {};
  scene.traverse(o => {
    if (o.isMesh && o.visible) { meshes++; if (o.castShadow) shadowCasters++; if (o.isSkinnedMesh) skinned++; (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => mats.add(m)); }
    if (o.isLight && o.visible) lights[o.type] = (lights[o.type] || 0) + 1;
  });
  return { base, ...out, ablationHigh_msSaved: abl, meshes, shadowCasters, skinned, materials: mats.size,
    programs: renderer.info.programs.length, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, lights };
}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 1470, "height": 956}, device_scale_factor=2)
        pg = await ctx.new_page()
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html"))
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=90000)
        await pg.wait_for_timeout(3000)
        print(json.dumps(await pg.evaluate(PROBE, N), indent=1))
        await b.close()
asyncio.run(main())
