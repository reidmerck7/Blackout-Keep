"""Officer idle from four sides (front, 3/4, side, back) in the duel with Iven frozen.
usage: python3 tools/review/idle_sheet.py OUT.png [locked 1|0]   (serve the repo on :8000 first)"""
import asyncio, os, re, sys
from playwright.async_api import async_playwright
from PIL import Image
OUT = sys.argv[1]; LOCKED = (sys.argv[2] if len(sys.argv) > 2 else "1") == "1"
SETUP = re.search(r'SETUP = """(.*?)"""', open(os.path.join(os.path.dirname(__file__), "strafe_dirs.py")).read(), re.S).group(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 300, "height": 420}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("http://localhost:8000/index.html")
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=60000)
        await pg.wait_for_timeout(1000); await pg.evaluate(SETUP)
        await pg.evaluate(f"__reset(); locked = {str(LOCKED).lower()}; for (let i = 0; i < 120; i++) __step(1/60);")
        ims = []
        for a in (0, 0.7, 1.5708, 3.1416):
            await pg.evaluate(f"""(() => {{ const y = knight.rig.rotation.y + {a}; setLens(30);
              camera.position.set(player.x + Math.sin(y) * 3.4, 1.05, player.z + Math.cos(y) * 3.4);
              camera.lookAt(player.x, 0.9, player.z); renderer.render(scene, camera); }})()""")
            await pg.locator("canvas").first.screenshot(path="/tmp/_idle.png"); ims.append(Image.open("/tmp/_idle.png").copy())
        W, H = ims[0].size; sheet = Image.new("RGB", (W * 4, H))
        for i, im in enumerate(ims): sheet.paste(im, (i * W, 0))
        sheet.save(OUT); print("errors:", errs); await b.close()
asyncio.run(main())
