"""Cutscene walking check. Serve the repo on :8000 first.
usage: python3 tools/review/film_sheet.py OUTPREFIX SCENE [film|side] [frames]
  SCENE: review | rope | bench   CAM: film | side | k | i (close side view of the officer / Iven)
  optional T0 T1: only take frames between these scene times
Steps the scene at 60 fps and prints, per actor, the worst foot slip while a foot is down
(m/s of a planted foot) and the share of moving frames whose cadence matches the travel.
Writes OUTPREFIX.png: frames across the scene from the film camera ('film') or a wide side view."""
import asyncio, os, sys
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
OUT, SC = sys.argv[1], sys.argv[2]
CAM = sys.argv[3] if len(sys.argv) > 3 else "film"
N = int(sys.argv[4]) if len(sys.argv) > 4 else 16
T0 = float(sys.argv[5]) if len(sys.argv) > 5 else 0
T1 = float(sys.argv[6]) if len(sys.argv) > 6 else 1e9
SETUP = """
(sc) => {
  window.requestAnimationFrame = () => 0;
  try { begin(); } catch (e) {}
  el('hint').style.display = 'none';
  mode = 'play'; hp = 1e9;
  if (sc === 'review') { phase = 'walk'; startFilm('review'); }
  if (sc === 'rope') { phase = 'walk'; player.set(1.0, 0, -2.6); knight.rig.rotation.y = Math.PI; startFilm('rope'); }
  if (sc === 'bench') { phase = 'duel'; locked = true; keeper.set(-0.2, 0, -3.4); iven.rig.rotation.y = 2.6; player.set(1.05, 0, -3.9);
    knight.rig.rotation.y = Math.PI; for (let i = 0; i < 20; i++) { clock += 1/60; pose(1/60); }
    guard = 0; if (typeof knockOutIven === 'function' && !window.NO_KO) knockOutIven(); else phase = 'choice';
    hitStop = 0; for (let i = 0; i < 480; i++) { clock += 1/60; pose(1/60); } knockoutView = null;
    player.set(1.05, 0, -3.9); phase = 'ending'; startFilm('bench'); }
  window.__side = null;
  const v0 = window.view;
  window.view = function (dt) { if (__side) { setLens(36); camera.position.set(...__side.p); camera.lookAt(...__side.t); } else v0(dt); };
  window.__feet = (f, A) => [f.ctrl.footL, f.ctrl.footR].map(b => b.getWorldPosition(vec()));
  window.__step = (dt) => { clock += dt; filmAdvance(dt); pose(dt); };
}
"""
SAMPLE = """() => { const r = (f) => { const p = __feet(f); return p.map(q => [q.x, q.y, q.z]); };
  return { t: film.time, kind: mode === 'film' ? film.kind : '-', k: r(knight), i: r(iven), kp: [player.x, player.z], ip: [keeper.x, keeper.z], w: [officerAnim.weights.walk.toFixed(2), ivenAnim.weights.walk.toFixed(2), officerAnim.key, ivenAnim.key, iven.ctrl.hips.getWorldPosition(vec()).y.toFixed(2), iven.ctrl.head.getWorldPosition(vec()).y.toFixed(2), iven.legs[1].shin.getWorldPosition(vec()).y.toFixed(2)].join(' ') }; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 640, "height": 400}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html")); await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=90000); await pg.wait_for_timeout(1500)
        await pg.evaluate(SETUP, SC)
        length = await pg.evaluate("film.length || lengthOf[film.kind]")
        print("script:", await pg.evaluate("""JSON.stringify(Object.fromEntries(Object.entries(film.S).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(2) : Array.isArray(v) ? v.map(x => +x.toFixed(2)) : v && v.start !== undefined ? [+v.start.toFixed(2), +v.go.toFixed(2), +v.arrive.toFixed(2), +v.end.toFixed(2)] : '?'])))"""))
        dt = 1 / 60
        frames = int(length / dt)
        f0, f1 = int(max(0, T0) / dt), min(frames, int(T1 / dt))
        shots_at = set(f0 + int(i * (f1 - f0) / N) for i in range(N))
        prev = None; slip = {"k": [], "i": []}; shots = []; travel = {"k": 0, "i": 0}
        for n in range(frames):
            await pg.evaluate(f"__step({dt})")
            s = await pg.evaluate(SAMPLE)
            if s["kind"] == "-": break
            if prev:
                for a, floorAnk in (("k", 0.1), ("i", 0.095)):
                    for j in range(2):
                        q, o = s[a][j], prev[a][j]
                        v = ((q[0] - o[0]) ** 2 + (q[2] - o[2]) ** 2) ** 0.5 / dt
                        if q[1] < floorAnk + 0.03 and o[1] < floorAnk + 0.03:
                            slip[a].append((v, s["t"]))
                    pp = "kp" if a == "k" else "ip"
                    travel[a] += ((s[pp][0] - prev[pp][0]) ** 2 + (s[pp][1] - prev[pp][1]) ** 2) ** 0.5
            if os.environ.get("TRACE") and prev:
                a0, a1 = map(float, os.environ["TRACE"].split(","))
                if a0 <= s["t"] <= a1:
                    w = os.environ.get("WHO", "k")
                    print(f"t={s['t']:.2f} " + " | ".join(f"y={q[1]:.3f} v={((q[0]-o[0])**2+(q[2]-o[2])**2)**0.5/dt:.2f}" for q, o in zip(s[w], prev[w])) + f" wk={s.get('w', '')}")
            prev = s
            if n in shots_at:
                if CAM in ("k", "i"):
                    who = "player" if CAM == "k" else "keeper"
                    await pg.evaluate(f"""(() => {{ const m = {who}.clone(); const h = {"0.9" if CAM == "k" else "1.05"}; const CAMX = {os.environ.get("CAMX", "2.2")};
                      __side = {{p:[clamp(m.x + (CAMX), -4.6, 4.6), 1.2, m.z + 2.6], t:[m.x, h, m.z]}}; view(0); renderFrame(); }})()""")
                elif CAM == "side":
                    await pg.evaluate("""(() => { const m = player.clone().add(keeper).multiplyScalar(0.5);
                      __side = {p:[clamp(m.x + 3.2, -4.6, 4.6), 1.5, m.z + 5.2], t:[m.x, 0.85, m.z]}; view(0); renderFrame(); })()""")
                else:
                    await pg.evaluate("(() => { __side = null; view(0); renderFrame(); })()")
                await pg.locator("canvas").first.screenshot(path="/tmp/_fs.png")
                im = Image.open("/tmp/_fs.png").copy().resize((320, 200))
                ImageDraw.Draw(im).text((4, 4), f"{SC} {s['t']:.2f}", fill=(255, 255, 0))
                shots.append(im)
        for a in ("k", "i"):
            fast = [x for x in slip[a] if x[0] > 0.15]
            worst = max(slip[a], default=(0, 0))
            top = sorted(fast, reverse=True)[:6]
            print("   worst:", " ".join(f"{v:.2f}@{t:.2f}" for v, t in top))
            print(f"{'officer' if a == 'k' else 'iven':8s} travel {travel[a]:.2f} m  planted-foot frames {len(slip[a])}  slipping>0.15 m/s {len(fast)}  worst {worst[0]:.2f} m/s at {worst[1]:.2f}s")
        per = 4
        rows = (len(shots) + per - 1) // per
        sheet = Image.new("RGB", (320 * per, 200 * rows))
        for i, im in enumerate(shots): sheet.paste(im, ((i % per) * 320, (i // per) * 200))
        sheet.save(OUT + ".png")
        print("errors:", errs[:4])
        await b.close()
asyncio.run(main())
