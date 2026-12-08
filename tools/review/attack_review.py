"""Attack review (0.15.0 rework): plays attack cases in the chapel duel with Iven frozen far away (so the
moves' own step-in is not cut short), with a side camera that follows the officer. Prints per case: travel,
deepest hip drop, torso pitch, planted-foot slide and jerk peaks; writes OUT/<case>.png (side contact sheet).
Run `python3 -m http.server 8000` from the repo root first.
usage: python3 tools/review/attack_review.py OUTDIR [combo heavy sprint sprintHeavy run_attack strafe_attack ...]"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
# case: (keys held before, seconds held, presses [(t, heavy)], total seconds, plant torch)
CASES = {
    "combo": ([], 0, [(0.0, False), (0.3, False), (0.9, False)], 2.7, False),
    "heavy": ([], 0, [(0.0, True)], 1.8, True),
    "sprint": (["KeyW", "ShiftLeft"], 1.0, [(0.0, False), (0.45, False)], 1.9, False),
    "sprintHeavy": (["KeyW", "ShiftLeft"], 1.0, [(0.0, True)], 1.6, True),
    "run_attack": (["KeyW"], 0.8, [(0.0, False)], 1.2, False),
    "strafe_attack": (["KeyD"], 0.8, [(0.0, False)], 1.2, False),
    # Iven 2.4 m away: the step-in shrinks to the room left (see swing()).
    "close_combo": ([], 0, [(0.0, False), (0.3, False), (0.9, False)], 2.7, False, 2.4),
    # Shield out (drawn after planting the torch): the cuts with the shield arm (0.18.6).
    "shield_combo": ([], 0, [(0.0, False), (0.3, False), (0.9, False)], 2.7, True),
    "shield_sprint": (["KeyW", "ShiftLeft"], 1.0, [(0.0, False), (0.45, False)], 1.9, True),
}
PICK = sys.argv[2:] or list(CASES)
SETUP = """() => { window.requestAnimationFrame = () => 0; try { begin(); } catch (e) {}
  el('hud').hidden = true; el('hint').style.display = 'none'; mode = 'play';
  window.keeperAI = () => {};
  window.__reset = (plant, gap) => { keys.clear(); attack = null; roll = 0; queuedAttack = false; travelVelocity.set(0,0,0); phase = 'duel'; locked = true;
    player.set(-1.0, 0, -1.2); keeper.set(-1.0, 0, -1.2 - (gap || 13.3)); knight.rig.rotation.y = Math.PI; stamina = 100; hp = 1e9;
    if (plant && !planted) plantTorch(); for (let i = 0; i < 90; i++) __step(1/60, true); };
  window.__step = (dt, quiet) => { let left = dt; while (left > 1e-6) { const c = Math.min(1/120, left); clock += c; hp = 1e9; hurt = 0; stamina = Math.max(stamina, 60); update(c); pose(c); left -= c; }
    if (quiet) return;
    setLens(30); camera.near = 2.4; camera.updateProjectionMatrix(); if (window.__front) { camera.position.set(player.x - 0.6, 1.6, player.z - 3.8); camera.lookAt(player.x, 0.6, player.z); } else { camera.position.set(player.x - 3.6, 1.0, player.z - 0.3); camera.lookAt(player.x, 0.8, player.z - 0.3); }
    renderer.render(scene, camera); };
  window.__probe = () => { knight.rig.updateMatrixWorld(true);
    const w = (o) => o.getWorldPosition(new T.Vector3()).toArray();
    const j = {}; for (const k of ['hips','chest','head','footL','footR']) j[k] = w(knight.ctrl[k]);
    j.handR = w(knight.arms[1].hand); j.handL = w(knight.arms[0].hand);
    const up = new T.Vector3(0,1,0).applyQuaternion(knight.ctrl.upperChest.getWorldQuaternion(new T.Quaternion()));
    return { j, x: player.x, z: player.z, pitch: Math.acos(Math.min(1, up.y)), move: attack ? attack.move : '', mt: attack ? attack.time : -1,
      speed: travelVelocity.length(), step: attack ? attack.step : 0 }; };
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 300, "height": 420}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html"))
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=90000)
        await pg.wait_for_timeout(1500); await pg.evaluate(SETUP)
        if os.environ.get('FRONT'): await pg.evaluate('window.__front = true')
        for name in PICK:
            held, hold, presses, total, plant = CASES[name][:5]
            gap = CASES[name][5] if len(CASES[name]) > 5 else 0
            await pg.evaluate(f"__reset({str(plant).lower()}, {gap})")
            if name.startswith("shield"):
                await pg.evaluate("toggleShield()")
                for _ in range(90): await pg.evaluate("__step(1/60, true)")
            await pg.evaluate(f"{json.dumps(held)}.forEach(k => keys.add(k))")
            for _ in range(int(hold * 60)): await pg.evaluate("__step(1/60, true)")
            await pg.evaluate("keys.delete('ShiftLeft')") if False else None
            dt, t, rows, frames, x0 = 1 / 60, 0.0, [], [], None
            pend = list(presses)
            while t < total:
                while pend and pend[0][0] <= t + 1e-6:
                    await pg.evaluate(f"swing({str(pend[0][1]).lower()})"); pend.pop(0)
                    if not pend: await pg.evaluate("keys.clear()")
                await pg.evaluate("__step(1/60, true)"); t += dt
                d = await pg.evaluate("__probe()"); d["t"] = t; rows.append(d)
                if len(rows) % 5 == 0:
                    await pg.evaluate("__step(0, false)")
                    frames.append((await pg.screenshot(), f"{d['move'] or '-'} {d['mt']:.2f}"))
            # numbers
            import math
            hip0 = rows[0]["j"]["hips"][1]; drop = max(hip0 - r["j"]["hips"][1] for r in rows)
            pitch = max(r["pitch"] for r in rows) * 57.3
            trav = math.hypot(rows[-1]["x"] - rows[0]["x"], rows[-1]["z"] - rows[0]["z"])
            slide = {"footL": 0, "footR": 0}
            for a, c in zip(rows, rows[1:]):
                for f in slide:
                    if a["j"][f][1] < 0.135 and c["j"][f][1] < 0.135:
                        slide[f] += math.hypot(c["j"][f][0] - a["j"][f][0], c["j"][f][2] - a["j"][f][2])
            # Same planted-foot test as check_transitions.py: a foot within 7 mm of its rest height, not rising.
            peak = (0, "", "", 0)
            for a, c in zip(rows, rows[1:]):
                for f in ("footL", "footR"):
                    if c["j"][f][1] < 0.107 and abs(c["j"][f][1] - a["j"][f][1]) / dt < 0.15:
                        sp = math.hypot(c["j"][f][0] - a["j"][f][0], c["j"][f][2] - a["j"][f][2]) / dt
                        if sp > peak[0]: peak = (round(sp, 2), f, c["move"], round(c["mt"], 2))
            jerk = []
            for i in range(2, len(rows)):
                for k in rows[i]["j"]:
                    acc = [(rows[i]["j"][k][q] - 2 * rows[i-1]["j"][k][q] + rows[i-2]["j"][k][q]) / dt**2 for q in range(3)]
                    jerk.append((math.sqrt(sum(v * v for v in acc)), k, rows[i]["move"], round(rows[i]["mt"], 2)))
            jerk.sort(reverse=True)
            # PROFILE=handR,head prints speed (m/s) and accel (m/s^2) per frame for those joints.
            for k in filter(None, os.environ.get("PROFILE", "").split(",")):
                line = []
                for i in range(2, len(rows)):
                    if not rows[i]["move"] and i > 10 and rows[i - 1]["move"] == "": continue
                    v = math.dist(rows[i]["j"][k], rows[i-1]["j"][k]) / dt
                    acc = math.sqrt(sum(((rows[i]["j"][k][q] - 2 * rows[i-1]["j"][k][q] + rows[i-2]["j"][k][q]) / dt**2) ** 2 for q in range(3)))
                    line.append(f"{rows[i]['move'][:4] or '-'}{rows[i]['mt']:.2f}:{v:.1f}/{acc:.0f}")
                print(f"  {k}:", " ".join(line[:int(os.environ.get('PN', '40'))]))
            if os.environ.get("XYZ"):
                for r in rows[14:24]: print("   ", r["move"], round(r["mt"], 3), [round(v, 3) for v in r["j"][os.environ["XYZ"]]], round(r["x"], 3), round(r["z"], 3))
            stance = max(abs(r["j"]["footL"][2] - r["j"]["footR"][2]) for r in rows)
            print(f"{name}: steps {sorted(set(r.get('step') for r in rows if r.get('step')))}, travel {trav:.2f} m, hip drop {drop:.2f} m, torso pitch {pitch:.0f} deg, max stance {stance:.2f} m, "
                  f"planted slide L {slide['footL']:.2f} R {slide['footR']:.2f} m, planted-foot peak {peak}, accel peaks {[(round(a), k, m, tt) for a, k, m, tt in jerk[:4]]}")
            ims = [Image.open(__import__('io').BytesIO(f)) for f, _ in frames]
            cols = 10; W, H = ims[0].size; rws = (len(ims) + cols - 1) // cols
            sheet = Image.new("RGB", (cols * W // 2, rws * (H // 2 + 14)), (16, 16, 16)); dr = ImageDraw.Draw(sheet)
            for i, (im, (_, lab)) in enumerate(zip(ims, frames)):
                x, y = (i % cols) * W // 2, (i // cols) * (H // 2 + 14)
                sheet.paste(im.resize((W // 2, H // 2)), (x, y)); dr.text((x + 3, y + H // 2), lab, fill=(230, 230, 230))
            sheet.save(f"{OUT}/{name}.png")
        print("errors:", errs[:3])
        await b.close()
asyncio.run(main())
