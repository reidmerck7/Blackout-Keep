"""Contact sheets of the officer's attacks from the side, front and above, plus numbers.
Serve the repo on :8000 first (tools: /home/claude/serve.sh or `python3 -m http.server 8000`).
usage: python3 tools/review/attack_sheet.py OUTPREFIX [combo|heavy|cut1|duel]
  combo  three light presses, chained
  heavy  torch planted, one heavy
  cut1   one light, through recovery back to standing
  duel   locked on to Iven, full combo
Prints per frame: hand height, blade-tip height above the floor, how far each planted foot
slid, and the largest joint jump between frames (pops)."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
OUT = sys.argv[1]; SC = sys.argv[2] if len(sys.argv) > 2 else "combo"
SETUP = """
(sc) => {
  window.requestAnimationFrame = () => 0;
  try { begin(); } catch (e) {}
  el('hud').hidden = true; el('hint').style.display = 'none';
  mode = 'play'; player.set(0, 0, 3.5); knight.rig.rotation.set(0, Math.PI, 0); cameraYaw = 0; stamina = 100;
  if (sc === 'duel') { phase = 'duel'; locked = true; player.set(-0.6, 0, -2.6); }
  if (sc === 'heavy') plantTorch();
  window.__cam = null;
  window.view = function () { if (__cam) { setLens(30); camera.position.set(...__cam.p); camera.lookAt(...__cam.t); } };
  window.__step = (dt) => { clock += dt; let left = dt; while (left > 1e-6) { const c = Math.min(1/120, left); update(c); pose(c); left -= c; } view(dt); renderer.render(scene, camera); };
  for (let i = 0; i < 60; i++) __step(1/60);
  window.__probe = () => {
    knight.rig.updateMatrixWorld(true);
    const w = (o) => o.getWorldPosition(new T.Vector3());
    const tip = knight.weapon.localToWorld(new T.Vector3(0, -0.84, 0));
    const fl = w(knight.ctrl.footL), fr = w(knight.ctrl.footR), h = w(knight.arms[1].hand);
    const joints = Object.values(knight.ctrl).map((o) => w(o).toArray());
    return { t: attack ? attack.time : -1, move: attack ? attack.move : 'none', tip: tip.y - floorHeight(tip.z),
      hand: h.toArray(), fl: fl.toArray(), fr: fr.toArray(), joints, hits: bossHits, stamina, sword: tip.toArray() };
  };
}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 520, "height": 600}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html")); await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=60000); await pg.wait_for_timeout(1500)
        await pg.evaluate(SETUP, SC)
        presses = {"combo": [0.0, 0.3, 0.9], "duel": [0.0, 0.3, 0.9], "cut1": [0.0], "heavy": [0.0]}[SC]
        heavy = SC == "heavy"
        total = {"combo": 2.7, "duel": 2.7, "cut1": 1.3, "heavy": 1.8}[SC]
        dt = 1 / 15 if total > 2 else 1 / 20
        frames, data, t = [], [], 0.0
        prev = None
        while t < total:
            for at in presses:
                if t <= at < t + dt:
                    await pg.evaluate(f"swing({str(heavy).lower()})")
            await pg.evaluate(f"__step({dt})")
            t += dt
            d = await pg.evaluate("__probe()")
            pop = 0
            if prev:
                pop = max(sum((a - b) ** 2 for a, b in zip(j, k)) ** 0.5 for j, k in zip(d["joints"], prev["joints"]))
            prev = d
            data.append((round(t, 3), d["move"], round(d["t"], 3), round(d["hand"][1], 2), round(d["tip"], 2), round(pop, 3), d["fl"], d["fr"], d["hits"]))
            for k, cam in (("side", "__cam={p:[player.x+Math.cos(knight.rig.rotation.y)*4.6,1.2,player.z-Math.sin(knight.rig.rotation.y)*4.6],t:[player.x,1.0,player.z]}"),
                           ("front", "__cam={p:[player.x+Math.sin(knight.rig.rotation.y)*4.4,1.4,player.z+Math.cos(knight.rig.rotation.y)*4.4],t:[player.x,1.0,player.z]}"),
                           ("top", "__cam={p:[player.x+0.01,6.2,player.z+0.01],t:[player.x,0.9,player.z]}")):
                await pg.evaluate(cam + "; view(0); renderer.render(scene, camera);")
                await pg.locator("canvas").first.screenshot(path=f"/tmp/_at_{k}.png")
                frames.append((k, Image.open(f"/tmp/_at_{k}.png").copy(), d["move"], d["t"]))
        for k in ("side", "front", "top"):
            ims = [(im, m, tt) for kk, im, m, tt in frames if kk == k]
            per = 14
            rows = (len(ims) + per - 1) // per
            sheet = Image.new("RGB", (120 * per, 300 * rows), (20, 20, 20))
            for i, (im, m, tt) in enumerate(ims):
                c = im.crop((110, 0, 410, 600)).resize((120, 240 if k != "top" else 240))
                cell = Image.new("RGB", (120, 300), (20, 20, 20)); cell.paste(c, (0, 0))
                ImageDraw.Draw(cell).text((4, 246), f"{m} {tt:.2f}", fill=(230, 230, 230))
                sheet.paste(cell, ((i % per) * 120, (i // per) * 300))
            sheet.save(f"{OUT}_{k}.png")
        print("t      move   mt    hand  tip   pop    slideL slideR hits")
        pf = None
        for row in data:
            t, m, mt, hand, tip, pop, fl, fr, hits = row
            sl = sr = 0
            if pf:
                sl = ((fl[0] - pf[0][0]) ** 2 + (fl[2] - pf[0][2]) ** 2) ** 0.5 if abs(fl[1] - pf[0][1]) < 0.01 else 0
                sr = ((fr[0] - pf[1][0]) ** 2 + (fr[2] - pf[1][2]) ** 2) ** 0.5 if abs(fr[1] - pf[1][1]) < 0.01 else 0
            pf = (fl, fr)
            print(f"{t:5.2f}  {m:6s} {mt:5.2f}  {hand:4.2f}  {tip:5.2f}  {pop:5.3f}  {sl:5.3f}  {sr:5.3f}  {hits}")
        print("errors:", errs[:4])
        await b.close()
asyncio.run(main())
