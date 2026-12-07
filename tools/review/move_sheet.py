"""Contact sheets of the officer's locomotion from the side and front.
Run `python3 -m http.server 8000` from the repo root first.
usage: python3 tools/review/move_sheet.py OUTPREFIX [walk|sprint|idle|strafe|back|duel]
"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
OUT = sys.argv[1]; SC = sys.argv[2] if len(sys.argv) > 2 else "walk"
SETUP = """
(sc) => {
  window.requestAnimationFrame = () => 0;
  try { begin(); } catch (e) {}
  el('hud').hidden = true; el('hint').style.display = 'none';
  mode = 'play'; player.set(0, 0, 4.5); knight.rig.rotation.set(0, Math.PI, 0); cameraYaw = 0;
  window.__cam = null;
  window.view = function () { if (__cam) { setLens(32); camera.position.set(...__cam.p); camera.lookAt(...__cam.t); } };
  window.__step = (dt) => { clock += dt; let left = dt; while (left > 1e-6) { const c = Math.min(1/60, left); update(c); left -= c; } pose(dt); view(dt); renderer.render(scene, camera); };
  if (sc === 'duel') { phase = 'duel'; locked = true; }
  if (sc === 'strafe' || sc === 'back') { phase = 'duel'; locked = true; player.set(-1.75, 0, -3.2); }
  const k = { walk: ['KeyW'], sprint: ['KeyW', 'ShiftLeft'], idle: [], strafe: ['KeyD'], back: ['KeyS'], duel: ['KeyW'] }[sc];
  k.forEach(x => keys.add(x));
  for (let i = 0; i < 70; i++) __step(1/60);
}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 520, "height": 600}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html")); await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=60000); await pg.wait_for_timeout(1500)
        await pg.evaluate(SETUP, SC)
        frames = []
        for i in range(10):
            await pg.evaluate("__step(1/20)")
            for k, cam in (("side", "__cam={p:[player.x+4.2,1.0,player.z],t:[player.x,0.92,player.z]}"),
                           ("behind", "__cam={p:[player.x-Math.sin(knight.rig.rotation.y)*4.0,1.5,player.z-Math.cos(knight.rig.rotation.y)*4.0],t:[player.x,0.9,player.z]}"), ("front", "__cam={p:[player.x+Math.sin(knight.rig.rotation.y)*4.0,1.2,player.z+Math.cos(knight.rig.rotation.y)*4.0],t:[player.x,0.92,player.z]}")):
                await pg.evaluate(cam + "; view(0); renderer.render(scene, camera);")
                await pg.locator("canvas").first.screenshot(path=f"/tmp/_mv_{k}.png")
                frames.append((k, i, Image.open(f"/tmp/_mv_{k}.png").copy()))
        for k in ("side", "behind", "front"):
            ims = [im.crop((135, 20, 385, 580)).resize((125, 280)) for kk, i, im in frames if kk == k]
            sheet = Image.new("RGB", (125 * len(ims), 280))
            for i, im in enumerate(ims): sheet.paste(im, (i * 125, 0))
            sheet.save(f"{OUT}_{k}.png")
        print("errors:", errs[:3])
        await b.close()
asyncio.run(main())
