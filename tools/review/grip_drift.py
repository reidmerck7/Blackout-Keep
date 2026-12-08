"""Does the glove stay put on the grip? Skins the officer's sword-hand vertices each frame and measures their
centroid in the sword's own frame (y along the grip) through attacks. Groups: palm (weighted to the hand bone),
fingers, and the cuff (weighted to the forearm near the wrist). Run `python3 -m http.server 8000` first.
usage: python3 tools/review/grip_drift.py [combo heavy idle]"""
import asyncio, os, sys
from playwright.async_api import async_playwright
CASES = {"combo": ([(0, False), (0.3, False), (0.9, False)], 2.7, False), "heavy": ([(0, True)], 1.6, True), "idle": ([], 0.6, False)}
PICK = sys.argv[1:] or list(CASES)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 200, "height": 200})
        await pg.goto("http://localhost:8000/index.html")
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=90000)
        await pg.wait_for_timeout(1000)
        info = await pg.evaluate("""() => { window.requestAnimationFrame = () => 0; try { begin(); } catch (e) {} mode = 'play'; window.keeperAI = () => {};
          window.__st = (dt) => { let l = dt; while (l > 1e-6) { const c = Math.min(1/120, l); clock += c; stamina = 100; hp = 1e9; update(c); pose(c); l -= c; } };
          window.__reset = (plant) => { keys.clear(); attack = null; roll = 0; queuedAttack = false; travelVelocity.set(0,0,0); phase = 'duel'; locked = true;
            player.set(-1, 0, -1.2); keeper.set(-1, 0, -14.5); knight.rig.rotation.y = Math.PI; if (plant && !planted) plantTorch(); for (let i = 0; i < 90; i++) __st(1/60); };
          let mesh = null; knight.rig.traverse(o => { if (o.isSkinnedMesh && (!mesh || o.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = o; });
          const bones = mesh.skeleton.bones, sw = mesh.geometry.attributes.skinWeight, si = mesh.geometry.attributes.skinIndex;
          const names = bones.map(b => b.name); const find = (re) => names.findIndex(n => re.test(n));
          const H = bones.indexOf(knight.ctrl.handR.userData && knight.ctrl.handR.userData.bone || null);
          // which skeleton bones are the right hand / forearm / fingers: closest bone to each control
          const near = (ctrl) => { const p = ctrl.getWorldPosition(new T.Vector3()); let best = -1, d = 1e9; bones.forEach((b, i) => { const q = b.getWorldPosition(new T.Vector3()); const e = q.distanceTo(p); if (e < d) { d = e; best = i; } }); return best; };
          const hb = near(knight.ctrl.handR), fb = near(knight.ctrl.forearmR), gb = near(knight.ctrl.fingersR);
          const groups = { palm: [], fingers: [], cuff: [] };
          for (let i = 0; i < sw.count; i++) for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k), j = si.getComponent(i, k);
            if (w > 0.6 && j === hb) groups.palm.push(i); if (w > 0.6 && j === gb) groups.fingers.push(i); }
          // cuff: forearm-weighted vertices within 6 cm of the wrist
          const wrist = knight.ctrl.handR.getWorldPosition(new T.Vector3()), v = new T.Vector3();
          for (let i = 0; i < sw.count; i++) for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > 0.4 && si.getComponent(i, k) === fb) { mesh.getVertexPosition(i, v); v.applyMatrix4(mesh.matrixWorld); if (v.distanceTo(wrist) < 0.07) groups.cuff.push(i); }
          window.__g = groups; window.__mesh = mesh;
          window.__probe = () => { knight.rig.updateMatrixWorld(true); const inv = knight.weapon.matrixWorld.clone().invert(); const out = { move: attack ? attack.move : '', t: attack ? +attack.time.toFixed(3) : -1 };
            for (const [g, ids] of Object.entries(__g)) { const c = new T.Vector3(); ids.forEach(i => { __mesh.getVertexPosition(i, v); c.add(v.applyMatrix4(__mesh.matrixWorld)); }); c.divideScalar(Math.max(1, ids.length)).applyMatrix4(inv);
              out[g] = c.toArray().map(x => +x.toFixed(4)); }
            return out; };
          return { hb: names[hb], fb: names[fb], gb: names[gb], n: Object.fromEntries(Object.entries(groups).map(([k, a]) => [k, a.length])) }; }""")
        print(info)
        for name in PICK:
            presses, total, plant = CASES[name]
            await pg.evaluate(f"__reset({str(plant).lower()})")
            rows, t, pend = [], 0.0, list(presses)
            while t < total:
                while pend and pend[0][0] <= t + 1e-6:
                    await pg.evaluate(f"swing({str(pend[0][1]).lower()})"); pend.pop(0)
                await pg.evaluate("__st(1/60)"); t += 1 / 60
                rows.append(await pg.evaluate("__probe()"))
            print(name)
            for g in ("palm", "fingers", "cuff"):
                ys = [r[g][1] for r in rows]; rad = [(r[g][0] ** 2 + r[g][2] ** 2) ** 0.5 for r in rows]
                i_lo, i_hi = ys.index(min(ys)), ys.index(max(ys))
                print(f"  {g:8s} along grip {min(ys):+.3f}..{max(ys):+.3f} (range {100*(max(ys)-min(ys)):.1f} cm; low at {rows[i_lo]['move']} {rows[i_lo]['t']}, high at {rows[i_hi]['move']} {rows[i_hi]['t']}), off axis {min(rad):.3f}..{max(rad):.3f}")
        await b.close()
asyncio.run(main())
