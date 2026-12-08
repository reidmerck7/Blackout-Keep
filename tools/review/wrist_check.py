"""Sword-hand wrist check through attacks: per frame, the forearm's twist (pronation/supination, about the
forearm), the wrist's own twist, and the wrist's bend split into its two axes (flexion/extension and radial/ulnar
deviation), against real ranges. Prints the worst frames. Run `python3 -m http.server 8000` first.
usage: python3 tools/review/wrist_check.py [combo heavy sprint]"""
import asyncio, os, sys, math
from playwright.async_api import async_playwright
CASES = {"combo": ([], [(0, False), (0.3, False), (0.9, False)], 2.7, False), "heavy": ([], [(0, True)], 1.6, True),
         "sprint": (["KeyW", "ShiftLeft"], [(0, False), (0.45, False)], 1.9, False)}
PICK = sys.argv[1:] or list(CASES)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 200, "height": 200})
        await pg.goto("http://localhost:8000/index.html")
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=90000)
        await pg.wait_for_timeout(1000)
        await pg.evaluate("""() => { window.requestAnimationFrame = () => 0; try { begin(); } catch (e) {} mode = 'play'; window.keeperAI = () => {};
          window.__st = (dt) => { let l = dt; while (l > 1e-6) { const c = Math.min(1/120, l); clock += c; stamina = 100; hp = 1e9; update(c); pose(c); l -= c; } };
          window.__reset = (plant) => { keys.clear(); attack = null; roll = 0; queuedAttack = false; travelVelocity.set(0,0,0); phase = 'duel'; locked = true;
            player.set(-1, 0, -1.2); keeper.set(-1, 0, -14.5); knight.rig.rotation.y = Math.PI; if (plant && !planted) plantTorch(); for (let i = 0; i < 90; i++) __st(1/60); };
          // twist about local Y, and the rest (swing) as rotation-vector components about X and Z, in degrees
          const split = (q) => { const tw = new T.Quaternion(0, q.y, 0, q.w).normalize(); const sw = q.clone().multiply(tw.clone().invert()); if (sw.w < 0) sw.set(-sw.x, -sw.y, -sw.z, -sw.w);
            const ang = 2 * Math.acos(Math.min(1, sw.w)), s = Math.sin(ang / 2) || 1; let t = 2 * Math.atan2(tw.y, tw.w); if (t > Math.PI) t -= 2 * Math.PI; if (t < -Math.PI) t += 2 * Math.PI;
            return [t * 57.3, sw.x / s * ang * 57.3, sw.z / s * ang * 57.3]; };
          window.__probe = () => { const a = knight.arms[1]; const [fT] = split(a.lower.quaternion); const [wT, wX, wZ] = split(a.hand.quaternion);
            let err = 0; if (attack) { const M = OFFICER_MOVES[attack.move]; const want = new T.Vector3(...moveAt(M.blade, Math.min(attack.time, M.duration))).normalize().applyQuaternion(knight.rig.getWorldQuaternion(new T.Quaternion()));
              const have = new T.Vector3(0, -1, 0).applyQuaternion(knight.weapon.getWorldQuaternion(new T.Quaternion())); err = Math.round(want.angleTo(have) * 57.3); }
            return { err, move: attack ? attack.move : '', t: attack ? +attack.time.toFixed(3) : -1, fore: +fT.toFixed(0), wristTw: +wT.toFixed(0), flexX: +wX.toFixed(0), devZ: +wZ.toFixed(0) }; }; }""")
        for name in PICK:
            held, presses, total, plant = CASES[name]
            await pg.evaluate(f"__reset({str(plant).lower()})")
            for k in held: await pg.evaluate(f"keys.add('{k}')")
            if held:
                for _ in range(60): await pg.evaluate("__st(1/60)")
            rows, t, pend = [], 0.0, list(presses)
            while t < total:
                while pend and pend[0][0] <= t + 1e-6:
                    await pg.evaluate(f"swing({str(pend[0][1]).lower()})"); pend.pop(0)
                    if not pend: await pg.evaluate("keys.clear()")
                await pg.evaluate("__st(1/60)"); t += 1 / 60
                rows.append(await pg.evaluate("__probe()"))
            act = [r for r in rows if r["move"]]
            pron = [r["fore"] + r["wristTw"] for r in act]
            print(f"{name}: pronation (forearm+wrist twist) {min(pron)}..{max(pron)} deg; wrist X {min(r['flexX'] for r in act)}..{max(r['flexX'] for r in act)}, Z {min(r['devZ'] for r in act)}..{max(r['devZ'] for r in act)}")
            for key in ("flexX", "devZ"):
                worst = sorted(act, key=lambda r: -abs(r[key]))[:3]
                print(f"   worst {key}:", [(r["move"], r["t"], r[key]) for r in worst])
            hit = [r for r in act if r["err"] > 30]
            print(f"   blade off its authored line: median {sorted(r['err'] for r in act)[len(act)//2]} deg, >30 deg in {len(hit)} of {len(act)} frames", [(r['move'], r['t'], r['err']) for r in hit[:6]])
            worst = sorted(act, key=lambda r: -abs(r["fore"] + r["wristTw"]))[:3]
            print("   worst twist:", [(r["move"], r["t"], r["fore"] + r["wristTw"]) for r in worst])
            if os.environ.get("ALL"):
                for r in act[::3]: print("    ", r)
        await b.close()
asyncio.run(main())
