"""Officer motion polish check (0.32.0): planted-foot slip in starts, stops, turns in place and attacks.
Numbers only. For each case: slip = metres a planted ankle (within 2 cm of its resting height) travels across
the floor, peak = its fastest planted frame (m/s), turn = how far the rig yawed during the case.
Run `python3 -m http.server 8000` from the repo root first.
usage: python3 tools/review/officer_motion.py [case ...]   (TUNE='js' runs a snippet after setup, e.g. walkToggle = true)"""
import asyncio, os, sys
from playwright.async_api import async_playwright

# name: (locked, seconds, setup js, per-step js using i = step index at 120/s)
CASES = {
    # starting off from standing, locked on (Iven straight ahead)
    "lock_start_d": (1, 0.9, "", "if(i===0)keys.add('KeyD')"),
    "lock_start_a": (1, 0.9, "", "if(i===0)keys.add('KeyA')"),
    "lock_start_w": (1, 0.9, "", "if(i===0)keys.add('KeyW')"),
    "lock_start_s": (1, 0.9, "", "if(i===0)keys.add('KeyS')"),
    "lock_start_wd": (1, 0.9, "", "if(i===0){keys.add('KeyW');keys.add('KeyD')}"),
    # stopping, locked
    "lock_stop_d": (1, 0.9, "keys.add('KeyD'); for(let k=0;k<120;k++) __step(1/120);", "if(i===0)keys.clear()"),
    "lock_stop_w": (1, 0.9, "keys.add('KeyW'); for(let k=0;k<120;k++) __step(1/120);", "if(i===0)keys.clear()"),
    # exploring: starts that need the body to turn first, and stops
    "exp_start_w": (0, 0.9, "", "if(i===0)keys.add('KeyW')"),
    "exp_start_d90": (0, 0.9, "", "if(i===0)keys.add('KeyD')"),
    "exp_start_s180": (0, 0.9, "", "if(i===0)keys.add('KeyS')"),
    "exp_stop_walk": (0, 0.9, "keys.add('KeyW'); for(let k=0;k<150;k++) __step(1/120);", "if(i===0)keys.clear()"),
    "exp_stop_sprint": (0, 1.0, "keys.add('KeyW'); keys.add('ShiftLeft'); for(let k=0;k<180;k++) __step(1/120);", "if(i===0)keys.clear()"),
    # turning in place, locked: Iven jumps 90 degrees round (the rig turns to him standing)
    "lock_turn90": (1, 0.9, "", "if(i===0)keeper.set(player.x-3.9,0,player.z)"),
    "lock_turn45": (1, 0.9, "", "if(i===0)keeper.set(player.x-2.76,0,player.z-2.76)"),
    # attacks from standing (locked) and from a sprint
    "cut1": (1, 1.0, "", "if(i===0)swing(false)"),
    "chain3": (1, 2.4, "", "if(i===0||i===40||i===110)swing(false)"),
    "heavy": (1, 1.8, "if(!planted){plantTorch(); for(let k=0;k<120;k++) __step(1/120);} stamina=100;", "if(i===0)swing(true)"),
    "sprint_cut": (0, 1.3, "keeper.set(-1,0,-20); keys.add('KeyW'); keys.add('ShiftLeft'); for(let k=0;k<150;k++) __step(1/120);",
                   "if(i===0){swing(false);keys.clear()}"),
}
PICK = sys.argv[1:] or list(CASES)
SETUP = """() => { window.requestAnimationFrame = () => 0; try { begin(); } catch (e) {}
  mode = 'play'; window.keeperAI = () => {};
  window.__step = (dt) => { clock += dt; hp = 1e9; hurt = 0; stamina = Math.max(stamina, 60); update(dt); pose(dt); };
  window.__ankles = () => { knight.rig.updateMatrixWorld(true); return knight.legs.map(l => l.ankle.getWorldPosition(new T.Vector3())); };
  window.__case = (locked_, secs, setup, per) => {
    keys.clear(); attack = null; roll = 0; travelVelocity.set(0,0,0); phase = 'duel'; locked = !!locked_;
    if (!locked_) phase = 'walk';
    keeper.set(-1.0, 0, -6.5); player.set(-1.0, 0, -2.6); knight.rig.rotation.y = Math.PI; stamina = 100;
    for (let k = 0; k < 150; k++) __step(1/120);
    const rest = __ankles().map(a => a.y);
    eval(setup);
    const log = []; let prev = __ankles(), slip = [0, 0], peak = 0, yaw0 = knight.rig.rotation.y, turned = 0, lastYaw = yaw0, maxStep = 0;
    const n = Math.round(secs * 120);
    for (let i = 0; i < n; i++) {
      eval(per); __step(1/120);
      const now = __ankles();
      now.forEach((a, k) => {
        const planted = a.y < rest[k] + 0.012 && prev[k].y < rest[k] + 0.012 && roll === 0;
        const d = Math.hypot(a.x - prev[k].x, a.z - prev[k].z);
        if (planted) { slip[k] += d; peak = Math.max(peak, d * 120); if (window.__verbose && d * 120 > 0.8) log.push(`${(i/120).toFixed(3)} ${k?'R':'L'} ${(d*120).toFixed(2)}m/s h${((a.y-rest[k])*100).toFixed(1)}cm st${officerAnim.weights.stand.toFixed(2)} lock${officerAnim.lock&&officerAnim.lock[k]?(officerAnim.lock[k].out?'out':'in')+officerAnim.lock[k].w.toFixed(2):'-'} fl${officerAnim.filmLock?1:0} pl${officerAnim.plant?1:0} lag${(officerAnim.stepLag||0).toFixed(2)} key${officerAnim.key}`); }
        maxStep = Math.max(maxStep, d);
      });
      const y = knight.rig.rotation.y; turned += Math.abs(Math.atan2(Math.sin(y - lastYaw), Math.cos(y - lastYaw))); lastYaw = y;
      prev = now;
    }
    keys.clear();
    return { slip: slip[0] + slip[1], peak, turned, jump: maxStep * 120, log };
  };
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"),
                                    args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html"))
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=90000)
        await pg.wait_for_timeout(1500)
        await pg.evaluate(SETUP)
        if os.environ.get("TUNE"): await pg.evaluate(os.environ["TUNE"])
        if os.environ.get('V'): await pg.evaluate('window.__verbose = true')
        print(f"{'case':16s} {'slip m':>7s} {'peak m/s':>9s} {'turn deg':>9s} {'foot max m/s':>12s}")
        tot = 0
        for name in PICK:
            lk, secs, setup, per = CASES[name]
            r = await pg.evaluate("([a,b,c,d]) => __case(a,b,c,d)", [lk, secs, setup, per])
            tot += r["slip"]
            if os.environ.get("V"): print("\n".join(r["log"][:60]))
            print(f"{name:16s} {r['slip']:7.2f} {r['peak']:9.2f} {r['turned']*57.3:9.0f} {r['jump']:12.2f}")
        print(f"{'total slip':16s} {tot:7.2f}")
        print("page errors:", errs or "none")
        await b.close()
asyncio.run(main())
