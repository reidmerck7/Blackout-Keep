"""Iven's duel locomotion (0.17.0): walk-in, jog-in, circling/backing off, and turning while you circle him.
Serve the repo on :8000 first.
usage: python3 tools/review/iven_loco.py OUTPREFIX [approach|far|pace|orbit] [camera yaw]
Writes OUTPREFIX.png (game-ish camera contact sheet) and prints planted-foot slide (m/s, mean and p90 over
frames where a foot is on the floor) and the largest foot acceleration spike (m/s^2)."""
import asyncio, os, sys, json
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
OUT = sys.argv[1]; SC = sys.argv[2] if len(sys.argv) > 2 else "pace"
ANG = float(sys.argv[3]) if len(sys.argv) > 3 else 1.4
SETUP = """
(sc) => {
  window.requestAnimationFrame = () => 0;
  try { begin(); } catch (e) {}
  el('hud').hidden = true; el('hint').style.display = 'none';
  mode = 'play'; phase = 'duel'; locked = true; hp = 1e9;
  keeper.set(-1.0, 0, -4.6);
  const far = { approach: 4.2, far: 9.5, pace: 2.6, orbit: 3.0, turn: 1.8 }[sc];
  player.set(-1.0, 0, -4.6 + far);
  window.__orbit = sc === 'orbit' || sc === 'turn' ? { r: far, a: 0 } : null;
  window.__cam = null;
  window.view = function () { if (__cam) { setLens(30); camera.position.set(...__cam.p); camera.lookAt(...__cam.t); } };
  window.__step = (dt) => { clock += dt; let left = dt; while (left > 1e-6) { const c = Math.min(1/60, left);
      cooldown = 99; hurt = 0;
      if (__orbit) { __orbit.a += c * 3.05 / __orbit.r; player.set(keeper.x + Math.sin(__orbit.a) * __orbit.r, 0, keeper.z + Math.cos(__orbit.a) * __orbit.r); }
      update(c); pose(c); left -= c; } };
  for (let i = 0; i < 30; i++) __step(1/60);
  if (sc === 'pace') iven2.pace = { back: 0.7, t: 3.2, dir: 1 };
  window.__feet = () => [iven.ctrl.footL, iven.ctrl.footR].map((b) => { const v = b.getWorldPosition(new THREE.Vector3()); return [v.x, v.y - floorHeight(v.z), v.z]; });
}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 560, "height": 600}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html")); await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=60000); await pg.wait_for_timeout(1500)
        await pg.evaluate(SETUP.replace("THREE.Vector3", "T.Vector3"), SC)
        total = {"approach": 2.4, "far": 3.0, "pace": 3.2, "orbit": 3.0, "turn": 3.0}[SC]
        dt = 1 / 60; frames = int(total / dt); shots = []; feet = []; every = frames // 16
        for i in range(frames):
            d = await pg.evaluate(f"(() => {{ __step({dt}); return {{ f: __feet(), k: [keeper.x, keeper.z], w: ivenAnim.weights.walk, j: ivenAnim.jog || 0, mv: move ? move.type : '-', st: (ivenAnim.lock ? 'S' + ivenAnim.lock.map(k => k.step ? 's' : '-').join('') : '') + (ivenAnim.walkFeet && ivenAnim.walkFeet.lock ? 'W' + ivenAnim.walkFeet.lock.map(k => !k ? '0' : k.out ? 'o' : 'L').join('') : '') }}; }})()")
            feet.append(d)
            if i % every == 0 and len(shots) < 16:
                await pg.evaluate(f"""(() => {{ const k = keeper, y = iven.rig.rotation.y + {ANG};
                  __cam = {{p:[k.x + Math.sin(y)*6.2, 1.8, k.z + Math.cos(y)*6.2], t:[k.x, 1.0, k.z]}}; view(0); renderer.render(scene, camera); }})()""")
                await pg.locator("canvas").first.screenshot(path="/tmp/_ivl.png")
                im = Image.open("/tmp/_ivl.png").copy().crop((60, 0, 500, 600)).resize((220, 300))
                ImageDraw.Draw(im).text((4, 4), f"{SC} {i*dt:.2f} w{d['w']:.2f} j{d['j']:.2f}", fill=(255, 255, 0))
                shots.append(im)
        # planted slide: foot height under 6 cm above its rest height, horizontal speed
        import statistics
        slides = []; acc = []
        for s in range(2):
            ys = [f["f"][s][1] for f in feet]; rest = min(ys); print("rest", s, round(rest,3), "max", round(max(ys),3))
            for i in range(2, len(feet)):
                a, b2, c = feet[i-2]["f"][s], feet[i-1]["f"][s], feet[i]["f"][s]
                v = ((c[0]-b2[0])**2 + (c[2]-b2[2])**2) ** 0.5 / dt
                if c[1] - rest < 0.03 and b2[1] - rest < 0.03: slides.append(v)
                acc.append((sum((c[k] - 2*b2[k] + a[k])**2 for k in range(3)) ** 0.5) / dt / dt)
                if os.environ.get("SPIKES") and acc[-1] > float(os.environ["SPIKES"]): print("spike", s, round(i*dt,3), round(acc[-1]), feet[i]["st"], round(feet[i]["w"],2))
        slides.sort(); acc.sort()
        trav = ((feet[-1]["k"][0]-feet[0]["k"][0])**2 + (feet[-1]["k"][1]-feet[0]["k"][1])**2) ** 0.5
        print(json.dumps({"case": SC, "travel_m": round(trav, 2), "slide_mean": round(statistics.mean(slides), 3) if slides else None,
            "slide_p90": round(slides[int(0.9*len(slides))], 3) if slides else None, "planted_frac": round(len(slides)/(2*len(feet)), 2),
            "foot_acc_peak": round(acc[-1], 1), "foot_acc_p99": round(acc[int(0.99*len(acc))], 1), "errors": errs[:3]}))
        per = 8; rows = (len(shots) + per - 1) // per
        sheet = Image.new("RGB", (220 * per, 300 * rows))
        for i, im in enumerate(shots): sheet.paste(im, ((i % per) * 220, (i // per) * 300))
        sheet.save(OUT + ".png")
        await b.close()
asyncio.run(main())
