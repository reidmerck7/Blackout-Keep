"""Numeric check of the dodge roll in headless Chrome.

Serves nothing itself: run `python3 -m http.server 8000` from the repo root first.
Usage: python3 tools/review/check_roll.py [--chrome PATH] [--url URL]

Scenarios follow the 0.2.1 independent review: flat floor, down the stairs, up the stairs,
and against the far wall, each started through the normal movement + dodge inputs at 60 steps/s.
Clearance is measured against the tread under each point (floorHeight(point.z)), not the rig.
Positive = above the floor, negative = through it. Only frames during the roll are judged.
"""
import argparse, asyncio, json
from playwright.async_api import async_playwright

SCENARIOS = [("flat", 3.0, "KeyW"), ("stairs-down", 12.0, "KeyW"), ("stairs-up", 12.0, "KeyS"), ("wall", -9.25, "KeyW")]

PAGE_SETUP = """
() => {
  window.requestAnimationFrame = () => 0;
  try { begin(); } catch (e) {}
  window.__probe = (() => {
    const vec3 = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
    const verts = (root) => { const out = []; root.updateMatrixWorld(true);
      root.traverse(o => { if (!o.isMesh || !o.visible) return; const p = o.geometry.attributes.position;
        for (let i = 0; i < p.count; i += 3) out.push([o, vec3(p.getX(i), p.getY(i), p.getZ(i))]); });
      return out; };
    const sword = verts(knight.weapon), torchV = verts(torch);
    const low = (list) => { let m = Infinity; for (const [o, v] of list) { const w = o.localToWorld(v.clone()); m = Math.min(m, w.y - floorHeight(w.z)); } return m; };
    const joint = (b) => { const w = b.getWorldPosition(vec3()); return w.y - floorHeight(w.z); };
    const bodyLow = () => { knight.rig.updateMatrixWorld(true); diveRoll.probes = diveRoll.probes || rollProbes(knight);
      let m = Infinity; for (const [bone, local, r] of diveRoll.probes) { const w = bone.localToWorld(local.clone()); m = Math.min(m, w.y - r - floorHeight(w.z)); } return m; };
    return { sword: () => low(sword), torch: () => { torch.updateMatrixWorld(true); return low(torchV); },
             hands: () => knight.arms.map(a => joint(a.hand)), bodyLow };
  })();
  window.__run = (z, key) => {
    reset(true); mode = 'play'; phase = 'walk'; planted = false; cameraYaw = 0; pitch = 0;
    player.set(0, floorHeight(z), z); knight.rig.rotation.set(0, Math.PI, 0);
    const step = (dt) => { clock += dt; update(dt); pose(dt); knight.rig.updateMatrixWorld(true); };
    for (let i = 0; i < 30; i++) step(1/60);
    const start = player.clone();
    keys.add(key); dodge(); keys.clear();
    const frames = []; let prev = null, jump = 0, jumpAt = 0;
    for (let f = 0; f <= 40 && (f < 36 || roll > 0); f++) {
      if (f > 0) step(1/60);
      const joints = [knight.head, ...knight.arms.map(a => a.hand), ...knight.legs.map(l => l.ankle)].map(b => b.getWorldPosition(new T.Vector3()));
      if (prev) joints.forEach((j, i) => { const d = j.distanceTo(prev[i]); if (d > jump) { jump = d; jumpAt = f; } });
      prev = joints;
      frames.push({ f, roll: +roll.toFixed(3), body: __probe.bodyLow(), hands: __probe.hands(), sword: __probe.sword(), torch: __probe.torch() });
    }
    const rolling = frames.filter(r => r.roll > 0 || r.f === 0);
    const worst = (k) => rolling.reduce((a, r) => (Array.isArray(r[k]) ? Math.min(...r[k]) : r[k]) < a.v ? { v: Array.isArray(r[k]) ? Math.min(...r[k]) : r[k], f: r.f } : a, { v: Infinity, f: -1 });
    return { travel: +Math.hypot(player.x - start.x, player.z - start.z).toFixed(3), worst: { body: worst('body'), hands: worst('hands'), sword: worst('sword'), torch: worst('torch') }, jump: { metres: +jump.toFixed(3), frame: jumpAt }, frames };
  };
}
"""

async def main(args):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=args.chrome, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(); errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.goto(args.url); await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && typeof iven !== 'undefined' && !!iven.ivenModel", timeout=60000); await pg.wait_for_timeout(1500)
        await pg.evaluate(PAGE_SETUP)
        report = {}
        for name, z, key in SCENARIOS:
            r = await pg.evaluate("([z, k]) => __run(z, k)", [z, key])
            report[name] = r
            w = r["worst"]
            print(f"{name:12s} travel {r['travel']:5.2f} m | lowest: body {w['body']['v']:+.3f} (f{w['body']['f']}), "
                  f"hands {w['hands']['v']:+.3f} (f{w['hands']['f']}), sword {w['sword']['v']:+.3f} (f{w['sword']['f']}), "
                  f"torch {w['torch']['v']:+.3f} (f{w['torch']['f']}) | biggest joint step {r['jump']['metres']:.3f} m (f{r['jump']['frame']})")
        if args.json:
            json.dump(report, open(args.json, "w"), indent=1)
        print("page errors:", errors or "none")
        await b.close()

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--chrome", default="/usr/bin/google-chrome")
    ap.add_argument("--url", default="http://localhost:8000/index.html")
    ap.add_argument("--json")
    asyncio.run(main(ap.parse_args()))
