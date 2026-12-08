"""Close-ups of the sword hand on the grip from three angles: idle, mid cut1, the heavy's two-handed grip.
Run `python3 -m http.server 8000` first. usage: python3 tools/review/grip_sheet.py OUT.png"""
import asyncio, io, os, sys
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
SHOTS = [(l, h, t) for l, h, t in [x.split("|") and (x.split("|")[0], x.split("|")[1] == "1", float(x.split("|")[2])) for x in os.environ.get("SHOTS", "idle|0|0,cut1 0.50|0|0.5,heavy 0.95|1|0.95").split(",")]]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 320, "height": 320})
        await pg.goto("http://localhost:8000/index.html")
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=90000)
        await pg.wait_for_timeout(1500)
        await pg.evaluate("""() => { window.requestAnimationFrame = () => 0; try { begin(); } catch (e) {} el('hud').hidden = true; el('hint').style.display = 'none';
          mode = 'play'; window.keeperAI = () => {}; phase = 'duel'; locked = true; keeper.set(-1, 0, -14.5);
          window.__st = (dt) => { let l = dt; while (l > 1e-6) { const c = Math.min(1/120, l); clock += c; stamina = 100; hp = 1e9; update(c); pose(c); l -= c; } };
          window.__go = (heavy, t) => { attack = null; roll = 0; player.set(-1, 0, -1.2); knight.rig.rotation.y = Math.PI; travelVelocity.set(0,0,0);
            if (heavy && !planted) plantTorch(); for (let i = 0; i < 90; i++) __st(1/60); if (t > 0) { swing(heavy); __st(t); } };
          window.__cam = (k) => { knight.rig.updateMatrixWorld(true); const h = knight.arms[1].hand.getWorldPosition(new T.Vector3());
            const c = knight.ctrl.chest.getWorldPosition(new T.Vector3()), out = h.clone().sub(c).setY(0).normalize();
            const fwd = new T.Vector3(Math.sin(knight.rig.rotation.y), 0, Math.cos(knight.rig.rotation.y));
            const dir = [out, out.clone().add(fwd).normalize(), out.clone().sub(fwd.clone().multiplyScalar(0.8)).normalize()][k];
            setLens(30); camera.near = 0.05; camera.updateProjectionMatrix();
            camera.position.set(h.x + dir.x * 0.7, h.y + 0.1, h.z + dir.z * 0.7); camera.lookAt(h.x, h.y - 0.03, h.z); renderer.render(scene, camera); }; }""")
        tiles = []
        for lab, heavy, t in SHOTS:
            await pg.evaluate(f"__go({str(heavy).lower()}, {t})")
            for k in range(3):
                await pg.evaluate(f"__cam({k})"); tiles.append((Image.open(io.BytesIO(await pg.screenshot())), f"{lab} view {k}"))
        sheet = Image.new("RGB", (3 * 320, len(SHOTS) * 334), (16, 16, 16)); dr = ImageDraw.Draw(sheet)
        for i, (im, lab) in enumerate(tiles):
            x, y = (i % 3) * 320, (i // 3) * 334; sheet.paste(im, (x, y)); dr.text((x + 4, y + 320), lab, fill=(230, 230, 230))
        sheet.save(sys.argv[1]); await b.close()
asyncio.run(main())
