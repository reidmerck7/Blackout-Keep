"""Animated GIF of an attack sequence at 30 fps from a fixed camera, for judging motion.
usage: python3 tools/review/attack_gif.py OUT.gif [combo|heavy|cut1|duel] [ANGLE]
ANGLE is the camera's yaw around the officer in radians (0 = in front, 3.14 = behind)."""
import asyncio, os, sys
from playwright.async_api import async_playwright
from PIL import Image
OUT = sys.argv[1]; SC = sys.argv[2] if len(sys.argv) > 2 else "combo"; ANG = float(sys.argv[3]) if len(sys.argv) > 3 else -2.4
SETUP = open(os.path.join(os.path.dirname(__file__), "attack_sheet.py")).read().split('SETUP = """')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 480, "height": 400})
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=60000); await pg.wait_for_timeout(1500)
        await pg.evaluate(SETUP, SC)
        await pg.evaluate(f"window.__yaw0 = knight.rig.rotation.y; window.__c0 = player.clone();")
        presses = {"combo": [0.1, 0.4, 1.0], "duel": [0.1, 0.4, 1.0], "cut1": [0.1], "heavy": [0.1]}[SC]
        total = {"combo": 3.0, "duel": 3.0, "cut1": 1.4, "heavy": 2.0}[SC]
        frames, t, dt = [], 0.0, 1 / 30
        while t < total:
            for at in presses:
                if t <= at < t + dt: await pg.evaluate(f"swing({'true' if SC == 'heavy' else 'false'})")
            await pg.evaluate(f"""__step({dt}); const c = __c0.clone().lerp(player, 0.6);
              __cam = {{p:[c.x+Math.sin(__yaw0+{ANG})*4.2, 1.9, c.z+Math.cos(__yaw0+{ANG})*4.2], t:[c.x, 1.0, c.z]}}; view(0); renderer.render(scene, camera);""")
            await pg.locator("canvas").first.screenshot(path="/tmp/_g.png")
            frames.append(Image.open("/tmp/_g.png").convert("P", palette=Image.ADAPTIVE, colors=128)); t += dt
        frames[0].save(OUT, save_all=True, append_images=frames[1:], duration=33, loop=0)
        await b.close()
asyncio.run(main())
