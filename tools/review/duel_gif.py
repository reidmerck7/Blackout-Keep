"""GIF of Iven fighting under his own AI while the officer stands his ground (god mode).
usage: python3 tools/review/duel_gif.py OUT.gif [seconds] [fps]"""
import asyncio, os, sys
from playwright.async_api import async_playwright
from PIL import Image
OUT = sys.argv[1]; SECS = float(sys.argv[2]) if len(sys.argv) > 2 else 10; FPS = int(sys.argv[3]) if len(sys.argv) > 3 else 15
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 560, "height": 360})
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=60000); await pg.wait_for_timeout(1500)
        await pg.evaluate("""() => { window.requestAnimationFrame = () => 0; try { begin(); } catch (e) {}
          el('hud').hidden = true; el('hint').style.display = 'none'; mode = 'play';
          phase = 'duel'; locked = true; keeper.set(-1.0, 0, -4.8); player.set(-0.4, 0, -1.6); cooldown = 0.5;
          window.__step = (dt) => { let left = dt; while (left > 1e-6) { const c = Math.min(1/60, left); clock += c; hp = 1e9; hurt = 0; if (phase !== 'duel') phase = 'duel'; update(c); pose(c); left -= c; }
            const back = new T.Vector3(player.x - keeper.x, 0, player.z - keeper.z).normalize();
            setLens(34); camera.position.set(player.x + back.x * 3.2 + back.z * 1.2, 2.2, player.z + back.z * 3.2 - back.x * 1.2);
            camera.lookAt((player.x + keeper.x) / 2, 1.1, (player.z + keeper.z) / 2); renderer.render(scene, camera); };
          for (let i = 0; i < 30; i++) __step(1/60); }""")
        frames = []
        for i in range(int(SECS * FPS)):
            await pg.evaluate(f"__step({1/FPS})")
            await pg.locator("canvas").first.screenshot(path="/tmp/_d.png")
            frames.append(Image.open("/tmp/_d.png").convert("P", palette=Image.ADAPTIVE, colors=96))
        frames[0].save(OUT, save_all=True, append_images=frames[1:], duration=int(1000 / FPS), loop=0)
        print("moves seen:", await pg.evaluate("moveIndex"))
        await b.close()
asyncio.run(main())
