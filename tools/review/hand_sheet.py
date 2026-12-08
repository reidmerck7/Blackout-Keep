"""Close-ups of the officer's hands (finger bones, 0.19.0): sword hand idle and mid-cut, both hands on the
heavy's grip, the torch hand, the shield hand, and limp hands after a death. Two views each.
Run `python3 -m http.server 8000` first. usage: python3 tools/review/hand_sheet.py OUT.png [URL]"""
import asyncio, io, os, sys
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
URL = sys.argv[2] if len(sys.argv) > 2 else "http://localhost:8000/index.html"
# label, setup JS, hand (0 left, 1 right)
SHOTS = [
    ("sword idle", "__go(false, 0)", 1),
    ("torch carried", "__go(false, 0)", 0),
    ("cut1 0.50", "__go(false, 0.5)", 1),
    ("heavy 0.95 (2H)", "__go(true, 0.95)", 0),
    ("shield out", "__go(true, 0); toggleShield(); __st(1.2)", 0),
    ("dead (limp)", "__go(false, 0); injure(1e12); __st(3)", 1),
]
D = float(os.environ.get("DIST", "0.42"))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 300, "height": 300})
        await pg.goto(URL)
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=90000)
        await pg.wait_for_timeout(1500)
        await pg.evaluate("""() => { window.requestAnimationFrame = () => 0; try { begin(); } catch (e) {} el('hud').hidden = true; el('hint').style.display = 'none';
          mode = 'play'; window.keeperAI = () => {}; phase = 'duel'; locked = true; keeper.set(-1, 0, -14.5);
          window.__st = (dt) => { let l = dt; while (l > 1e-6) { const c = Math.min(1/120, l); clock += c; stamina = 100; if (!(hp <= 0)) hp = 1e9; update(c); pose(c); l -= c; } };
          window.__go = (heavy, t) => { if (typeof collapseStop === 'function') collapseStop(knight); hp = 1e9; attack = null; roll = 0; player.set(-1, 0, -1.2); knight.rig.rotation.y = Math.PI; travelVelocity.set(0,0,0);
            if (typeof shieldOut !== 'undefined' && shieldOut) toggleShield();
            if (heavy && !planted) plantTorch(); if (!heavy && planted) plantTorch(); for (let i = 0; i < 90; i++) __st(1/60); if (t > 0) { swing(heavy); __st(t); } };
          window.__cam = (side, k, d) => { knight.rig.updateMatrixWorld(true); const h = knight.arms[side].hand.localToWorld(new T.Vector3(0, -0.06, 0));
            const c = knight.ctrl.chest.getWorldPosition(new T.Vector3()), out = h.clone().sub(c).setY(0).normalize();
            const fwd = new T.Vector3(Math.sin(knight.rig.rotation.y), 0, Math.cos(knight.rig.rotation.y));
            const dir = [out, out.clone().add(fwd).normalize()][k];
            setLens(30); camera.near = 0.03; camera.updateProjectionMatrix();
            camera.position.set(h.x + dir.x * d, h.y + 0.08, h.z + dir.z * d); camera.lookAt(h.x, h.y, h.z); renderer.render(scene, camera); }; }""")
        tiles = []
        for lab, js, side in SHOTS:
            try:
                await pg.evaluate(f"() => {{ {js}; }}")
            except Exception as e:
                print("setup failed", lab, str(e)[:200])
            info = await pg.evaluate(f"() => knight.hands ? knight.hands[{side}].mode : 'n/a'")
            for k in range(2):
                await pg.evaluate(f"__cam({side}, {k}, {D})"); tiles.append((Image.open(io.BytesIO(await pg.screenshot())), f"{lab} [{info}] v{k}"))
        cols = 4; rows = (len(tiles) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * 300, rows * 314), (16, 16, 16)); dr = ImageDraw.Draw(sheet)
        for i, (im, lab) in enumerate(tiles):
            x, y = (i % cols) * 300, (i // cols) * 314; sheet.paste(im, (x, y)); dr.text((x + 4, y + 300), lab, fill=(230, 230, 230))
        sheet.save(sys.argv[1]); await b.close()
asyncio.run(main())
