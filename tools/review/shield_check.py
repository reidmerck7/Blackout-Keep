"""Shield checks (0.14.0): numbers for the brace and a contact sheet of the shield states.
Usage: python3 tools/review/shield_check.py OUT.png [--solve]
Serve the repo on :8000 first. --solve prints the forearm mount that puts the shield face square to the
target (top tilted back) in the brace, for SHIELD_MOUNT.arm in officer-shield.js."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/shield.png"
SETUP = """() => { window.requestAnimationFrame = () => 0; try { begin(); } catch (e) {}
  el('hud').hidden = true; el('hint').style.display = 'none'; mode = 'play';
  window.keeperAI = () => {};
  keys.clear(); phase = 'duel'; locked = true; keeper.set(-1.0, 0, -6.5); player.set(-1.0, 0, -2.6); hp = 1e9;
  window.__cam = 'front';
  window.__step = (dt) => { let left = dt; while (left > 1e-6) { const c = Math.min(1/60, left); clock += c; hp = 1e9; hurt = 0; stamina = Math.max(stamina, 60); update(c); pose(c); left -= c; }
    const f = new T.Vector3(keeper.x - player.x, 0, keeper.z - player.z).normalize(), s = new T.Vector3(-f.z, 0, f.x);
    setLens(34);
    const at = { front: [f, 3.0, 1.2], side: [s, 3.0, 1.0], back: [f.clone().negate(), 3.2, 1.7], q: [f.clone().add(s).normalize(), 3.0, 1.3] }[__cam];
    camera.position.set(player.x + at[0].x * at[1], at[2], player.z + at[0].z * at[1]); camera.lookAt(player.x, 1.0, player.z);
    renderer.render(scene, camera); };
  window.__probe = () => { const k = knight; k.rig.updateMatrixWorld(true);
    const L = (o) => k.rig.worldToLocal(o.getWorldPosition(new T.Vector3())), r = (v) => [v.x, v.y, v.z].map(n => +n.toFixed(3));
    const sh = k.shield, sq = sh.getWorldQuaternion(new T.Quaternion()), rq = k.rig.getWorldQuaternion(new T.Quaternion()).invert();
    const n = new T.Vector3(0, 0, 1).applyQuaternion(sq).applyQuaternion(rq), up = new T.Vector3(0, 1, 0).applyQuaternion(sq).applyQuaternion(rq);
    const c = L(sh), top = k.rig.worldToLocal(sh.localToWorld(new T.Vector3(0, 0.31, 0.06)));
    const fl = L(k.ctrl.footL), fr = L(k.ctrl.footR);
    return { hips: +L(k.ctrl.hips).y.toFixed(3), head: r(L(k.ctrl.head)), shield: r(c), top: +top.y.toFixed(3), normal: r(n), up: r(up),
      footL: r(fl), footR: r(fr), stance: +Math.hypot(fl.x - fr.x, fl.z - fr.z).toFixed(3), handL: r(L(k.arms[0].hand)), handR: r(L(k.arms[1].hand)),
      guarding: +guarding.toFixed(2), on: k.shieldOn, forearm: r(L(k.arms[0].hand).sub(L(k.arms[0].lower))), elbow: r(L(k.arms[0].lower)) };
  };
  window.__solve = () => { const k = knight; k.rig.updateMatrixWorld(true);
    const fa = k.arms[0].lower, hand = k.arms[0].hand, rigQ = k.rig.getWorldQuaternion(new T.Quaternion());
    const want = rigQ.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(-0.17, 0, 0)));
    const local = fa.getWorldQuaternion(new T.Quaternion()).invert().multiply(want);
    const mid = fa.getWorldPosition(new T.Vector3()).lerp(hand.getWorldPosition(new T.Vector3()), 0.45).add(new T.Vector3(0, 0, 0.045).applyQuaternion(want));
    return { p: fa.worldToLocal(mid).toArray().map(n => +n.toFixed(3)), q: local.toArray().map(n => +n.toFixed(4)) }; };
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 640, "height": 640}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html"))
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel", timeout=60000); await pg.wait_for_timeout(1500)
        await pg.evaluate(SETUP)
        await pg.evaluate("__step(1/60)"); await pg.wait_for_function("() => knight.shield && knight.shield.children.length > 1", timeout=60000)
        st = lambda t: pg.evaluate(f"__step({t})")
        shots = []
        async def snap(label, cams=("front", "side")):
            for c in cams:
                await pg.evaluate(f"__cam='{c}'; __step(0)")
                await pg.locator("canvas").first.screenshot(path="/tmp/_sh.png"); shots.append((f"{label} {c}", Image.open("/tmp/_sh.png").copy()))
        await st(0.5)
        print("stand ", json.dumps(await pg.evaluate("__probe()")))
        await pg.evaluate("planted = true; plant.copy(player).add(new T.Vector3(0.6, 0, 0.3))")
        await snap("on back", ("back",))
        await pg.evaluate("toggleShield()")
        for t in (0.2, 0.17, 0.13): await st(t); await snap(f"draw", ("back",))
        await st(0.5); print("carry ", json.dumps(await pg.evaluate("__probe()"))); await snap("carry", ("front",))
        await pg.evaluate("guardHeld = true"); await st(0.6)
        print("brace ", json.dumps(await pg.evaluate("__probe()")))
        if "--solve" in sys.argv: print("SOLVE", json.dumps(await pg.evaluate("__solve()")))
        await snap("brace", ("front", "side", "q"))
        await pg.evaluate("stamina = 100; injure(20, 'slam')"); await st(0.05)
        print("jolt  ", json.dumps(await pg.evaluate("__probe()"))); await snap("jolt", ("side",))
        await st(0.6); await pg.evaluate("stamina = 5; window.__keepSt = true"); 
        await pg.evaluate("const s=__step; __step=(t)=>{ const m=stamina; s(t); }; stamina = 5; blockHit(20, 'slam')"); await st(0.12)
        print("break ", json.dumps(await pg.evaluate("[__probe(), guardBroken]"))); await snap("break", ("front",))
        await st(1.2); await pg.evaluate("keys.add('KeyD')"); await st(0.7)
        print("walk  ", json.dumps(await pg.evaluate("__probe()"))); await snap("guard walk", ("front",))
        await pg.evaluate("keys.clear(); guardHeld = false"); await st(0.6)
        await pg.evaluate("swing(false)"); await st(0.3); await snap("attack", ("q",)); await st(1.0)
        await pg.evaluate("keys.add('KeyA'); dodge()"); await st(0.25); await snap("roll", ("front",)); await pg.evaluate("keys.clear()"); await st(1.0)
        await pg.evaluate("guardHeld = false; toggleShield()"); await st(0.3); await snap("stow", ("back",)); await st(0.6); await snap("stowed", ("q",))
        print("errors", errs[:3]); await b.close()
        W, H = shots[0][1].size; tw, th = W // 2, H // 2; cols = 5; rows = (len(shots) + cols - 1) // cols
        sheet = Image.new("RGB", (tw * cols, th * rows)); d = ImageDraw.Draw(sheet)
        for i, (lab, im) in enumerate(shots):
            x, y = (i % cols) * tw, (i // cols) * th; sheet.paste(im.resize((tw, th)), (x, y)); d.text((x + 4, y + 4), lab, fill=(255, 255, 0))
        sheet.save(OUT); print("sheet", OUT)
asyncio.run(main())
