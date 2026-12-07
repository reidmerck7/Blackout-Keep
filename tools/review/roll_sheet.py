"""Capture the knight's dodge at fixed phases from the side and from behind.
Run `python3 -m http.server 8000` from the repo root first.
usage: python3 tools/review/roll_sheet.py OUTPREFIX [forward|blocked|left|stand|stairs]
Writes OUTPREFIX_side.png and OUTPREFIX_rear.png contact sheets (FR=0.1,0.2,... picks phases)."""
import asyncio, sys, json
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
OUT = sys.argv[1]; SC = sys.argv[2] if len(sys.argv) > 2 else "forward"
import os
FR = [float(x) for x in os.environ["FR"].split(",")] if os.environ.get("FR") else [0, .06, .14, .22, .30, .38, .46, .54, .62, .70, .80, .90, 1.0]
SETUP = """
(sc) => {
  window.requestAnimationFrame = () => 0;
  try { begin(); } catch (e) {}
  el('hud').hidden = true; el('hint').style.display='none';
  mode = 'play';
  window.__cam = null;
  window.view = function(dt){ if (__cam) { setLens(__cam.lens); camera.position.set(...__cam.p); camera.lookAt(...__cam.t);} };
  player.set(0, 0, 2.2); knight.rig.rotation.set(0, Math.PI, 0); cameraYaw = 0;
  if (sc === 'blocked') { player.set(0, 0, -9.1); }
  if (sc === 'stairs') { player.set(0, floorHeight(12), 12); }
  window.__step = (dt) => { clock += dt; let left = dt; while (left > 1e-6) { const c = Math.min(1/60, left); update(c); left -= c; } pose(dt); view(dt); renderer.render(scene, camera); };
  for (let i = 0; i < 40; i++) __step(1/60);   // settle idle
  if (sc === 'left') keys.add('KeyA'); else if (sc !== 'stand') keys.add('KeyW');
  const start = player.clone(); dodge(); keys.clear();
  window.__start = start; window.__dur = roll;
  return { start: start.toArray(), dir: rollDir.toArray(), dur: roll };
}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width":800,"height":600})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=60000); await pg.wait_for_timeout(1500)
        info = await pg.evaluate(SETUP, SC)
        dur = info["dur"]; sx, sy, sz = info["start"]; dx, _, dz = info["dir"]
        if abs(dx) + abs(dz) < 0.01: dx, dz = 0, -1
        mid = [sx + dx * 1.3, sy + 0.6 - (0.45 if SC == "stairs" else 0), sz + dz * 1.3]
        px, pz = -dz, dx   # perpendicular
        side = {"lens": 40, "p": [mid[0] + px * 5.6, mid[1] + 0.25, mid[2] + pz * 5.6], "t": mid}
        rear = {"lens": 40, "p": [sx - dx * 3.6, sy + 1.7, sz - dz * 3.6], "t": [sx + dx * 1.5, sy + 0.55 - (0.5 if SC == "stairs" else 0), sz + dz * 1.5]}
        frames = {"side": [], "rear": []}; t = 0.0; stats = []
        for f in FR:
            target = f * dur
            while t < target - 1e-6:
                d = min(1/60, target - t); await pg.evaluate(f"__step({d})"); t += d
            st = await pg.evaluate("({roll, x: player.x, z: player.z, hurtable: !(roll>0)})")
            stats.append({"f": f, **st})
            for k, cam in (("side", side), ("rear", rear)):
                await pg.evaluate(f"__cam = {json.dumps(cam)}; view(0); renderer.render(scene, camera);")
                path = f"/tmp/_roll_{k}.png"
                await pg.locator("canvas").first.screenshot(path=path)
                frames[k].append(Image.open(path).copy()); (Image.open(path).save(f"{OUT}_{k}_{f:.2f}.png") if os.environ.get("KEEP") else None)
        for k in frames:
            ims = frames[k]; cw, ch = (700, 380) if k=="side" else (420, 440)
            crops = []
            for im in ims:
                W, H = im.size; l = (W - cw)//2; tp = (H - ch)//2 + 40
                c = im.crop((l, tp, l + cw, tp + ch)).resize((cw//2, ch//2)); crops.append(c)
            cols = 5 if k=="side" else 7; rows = (len(crops)+cols-1)//cols
            sheet = Image.new("RGB", (cols*crops[0].width, rows*crops[0].height), "black")
            for i, c in enumerate(crops):
                d = ImageDraw.Draw(c); d.text((6,4), f"{FR[i]:.2f}", fill=(255,230,120))
                sheet.paste(c, ((i%cols)*c.width, (i//cols)*c.height))
            sheet.save(f"{OUT}_{k}.png")
        print(json.dumps(info)); print(json.dumps(stats)); print("errors:", errs[:5])
        await b.close()
asyncio.run(main())
