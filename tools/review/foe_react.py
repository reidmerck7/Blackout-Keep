"""Gatefront reactions, commitment and deaths (0.51.0, foe-react.js). Serve the repo (python3 -m http.server 8000), then:
    python3 tools/review/foe_react.py
1. Reactions: a Watchman struck by a light cut (front, side, rear), a second quick cut, a heavy, a sprint heavy, a
   heavy into his raised shield, and lights into the shield until it breaks: which reaction, how long, how far he
   steps back, and whether he is open.
2. Commitment: the officer circles at 90 deg/s round a Watchman winding up a combo: degrees the foe turns between
   the commit point and the first hit (should stay near the 90 deg/s cap, not follow him).
3. Deaths: a killing cut starts the ragdoll; time until the hips are down (Astra 0.6-0.76 s), and nothing NaN.
4. Recovery windows: time from each Watchman attack's last hit to the end of the move (Astra ~1.0 s).
Prints a summary and the failures only."""
import asyncio, os, json
from playwright.async_api import async_playwright

URL = os.environ.get("URL", "http://localhost:8000/index.html")
JS = r"""
() => {
  window.requestAnimationFrame = () => 0;
  localStorage.clear(); begin();
  const out = { fails: [], react: {}, commit: {}, death: {}, recovery: {} };
  let seed = 7;
  Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const step = (n) => { for (let i = 0; i < n; i++) { hitStop = 0; update(1 / 60); foesPose(1 / 60); } }; // main.js runs the hit-stop
  const fresh = () => { reset(); mode = 'play'; hp = maxHp(); };
  const W = () => FOES.find((x) => x.id === 'W5d');
  const setup = (angle) => {
    fresh();
    const e = W(); if (e.door) zoneOpenSaved(e.door);
    e.state = 'fight'; e.cool = 99; e.guardUp = 0; e.active = true; e.lastSeen = elapsed + 999;
    const a = e.yaw + angle;
    player.set(e.p.x + Math.sin(a) * 1.6, e.p.y, e.p.z + Math.cos(a) * 1.6); ZONE.fallV = 0;
    knight.rig.rotation.y = direction(player, e.p);
    step(2); e.yaw = e.homeYaw; e.cool = 99;
    return e;
  };
  const strike = (e, move, opts = {}) => {
    attack = { time: 0.3, duration: 1, heavy: !!opts.heavy, hit: false, combo: 1, move, origin: player.clone(), yaw: 0, step: 1 };
    e.cool = 99;
    foeStruck(e, OFFICER_MOVES[move === 'sprint' || move === 'sprintHeavy' ? move : opts.heavy ? 'heavy' : 'cut1']);
    attack = null;
  };
  const watch = (e) => {
    const p0 = e.p.clone(), k = e.react && e.react.kind, open = foeExposed(e);
    let t = 0; e.cool = 99;
    while (e.state === 'stagger' && t < 5) { step(1); e.cool = 99; t += 1 / 60; }
    return { kind: k, dur: +t.toFixed(2), back: +flatDist(p0, e.p).toFixed(2), open };
  };
  const R = out.react;
  for (const [name, ang] of [['front', 0], ['left', Math.PI / 2], ['rear', Math.PI]]) {
    const e = setup(ang); e.hp = 999; strike(e, 'cut1'); R['light ' + name] = watch(e);
  }
  { const e = setup(0); e.hp = 999; strike(e, 'cut1'); step(20); strike(e, 'cut2'); R['second cut'] = watch(e); }
  { const e = setup(0); e.hp = 999; strike(e, 'heavy', { heavy: true }); R.heavy = watch(e); }
  { const e = setup(0); e.hp = 999; strike(e, 'sprintHeavy', { heavy: true }); R.knockdown = watch(e); }
  { const e = setup(0); e.hp = 999; e.D.shield, (e.guardUp = 1); const was = e.D.shield; e.D.shield = 1;
    strike(e, 'heavy', { heavy: true }); R['heavy into shield'] = watch(e); e.D.shield = was; }
  { const e = setup(0); e.hp = 999; const was = e.D.shield; e.D.shield = 1; let n = 0;
    for (; n < 8; n++) { e.guardUp = 1; e.state = 'fight'; e.move = null; e.pending = null; e.token = false; strike(e, 'cut1'); if (e.state === 'stagger') break; step(6); }
    R['lights to break the shield'] = { cuts: n + 1, kind: e.react && e.react.kind }; e.D.shield = was; }
  // 2. commitment
  { const e = setup(0); e.hp = 999; e.cool = 0; foeStartMove(e, 'combo'); const M = FOE_MOVES.combo;
    const commitAt = Math.min(M.track, M.hit * FOE_COMMIT.at); let yawC = null, yawH = null; const c = e.p.clone();
    let a = direction(e.p, player) + Math.PI;
    for (let t = 0; t < M.hit + 0.02; t += 1 / 60) {
      a += (Math.PI / 2) / 60; player.set(c.x + Math.sin(a) * 1.8, player.y, c.z + Math.cos(a) * 1.8);
      step(1);
      if (yawC === null && e.move && e.move.t >= commitAt) yawC = e.yaw;
    }
    yawH = e.yaw;
    const turned = Math.abs(Math.atan2(Math.sin(yawH - yawC), Math.cos(yawH - yawC))) * 180 / Math.PI;
    out.commit = { commitAt: +commitAt.toFixed(2), hit: +M.hit.toFixed(2), turnedDeg: +turned.toFixed(0), capDeg: +((M.hit - commitAt) * 90).toFixed(0) };
  }
  // 3. death
  { const e = setup(0); step(30); e.hp = 1; strike(e, 'cut1');
    const rag = !!e.ragdoll; let t = 0, down = null, nan = false;
    for (; t < 3; t += 1 / 60) {
      step(1);
      const h = e.f.ctrl.hips.getWorldPosition(new THREE.Vector3());
      if (!isFinite(h.y)) nan = true;
      if (down === null && h.y - e.p.y < 0.32) down = t;
      if (Math.round(t * 60) % 15 === 0) (out.death.trace = out.death.trace || []).push(+(h.y - e.p.y).toFixed(2));
    }
    out.death = { ragdoll: rag, down: down === null ? null : +down.toFixed(2), nan, trace: out.death.trace, st: e.state };
  }
  // 5. the shield (officer's own model) never in his body: every Watchman move, the reactions and 3 s of guard
  { const e = setup(0); e.hp = 999; let frames = 0, bad = 0, worst = 0;
    const sh = e.f.foeShield, k = e.f.rig.scale.x;
    const meas = () => { const c = e.f.ctrl; e.f.rig.updateMatrixWorld(true);
      const caps = [[c.hips.getWorldPosition(new THREE.Vector3()), c.neck.getWorldPosition(new THREE.Vector3()), 0.16 * k],
                    [c.thighL.getWorldPosition(new THREE.Vector3()), c.shinL.getWorldPosition(new THREE.Vector3()), 0.085 * k]];
      const pen = foeShieldPen(sh, foeShieldRim(sh), caps) - SHIELD_CLEAR.pad; frames++; worst = Math.max(worst, pen); if (pen > 0.015) bad++; };
    for (const k2 of e.D.moves) { e.state = 'fight'; e.react = null; e.cool = 99; foeStartMove(e, k2); for (let i = 0; i < 200 && e.state === 'attack'; i++) { step(1); meas(); } }
    for (const [mv, hv] of [['cut1', false], ['heavy', true], ['sprintHeavy', true]]) { e.state = 'fight'; e.guardUp = 0; strike(e, mv, { heavy: hv }); for (let i = 0; i < 180 && e.state === 'stagger'; i++) { step(1); meas(); } }
    e.state = 'fight'; e.cool = 99; for (let i = 0; i < 180; i++) { e.cool = 99; step(1); meas(); }
    out.shield = { own: !!e.f.foeShieldOwn, frames, over15mm: bad, worstCm: +(worst * 100).toFixed(1) }; }
  // 4. recovery windows
  for (const k of FOE_TYPES.W.moves) {
    const M = FOE_MOVES[k]; if (!M.hits.length) continue;
    out.recovery[k] = +(M.dur - M.hits[M.hits.length - 1][1]).toFixed(2);
  }
  return out;
}
"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL)
        await pg.wait_for_function("() => typeof begin === 'function' && !document.getElementById('begin').disabled", timeout=90000)
        r = await pg.evaluate(JS)
        await b.close()
    fails = list(errs)
    print("reactions:")
    for k, v in r["react"].items():
        print("  %s: %s" % (k, json.dumps(v)))
    want = {"light front": "flinch", "light left": "flinch", "light rear": "flinch", "second cut": "stumble", "heavy": "heavy",
            "knockdown": "knockdown", "heavy into shield": "guardbreak"}
    for k, kind in want.items():
        if r["react"][k]["kind"] != kind:
            fails.append("%s: %s, want %s" % (k, r["react"][k]["kind"], kind))
    if r["react"]["lights to break the shield"]["kind"] != "guardbreak":
        fails.append("the shield never breaks under light cuts")
    if r["react"]["second cut"]["back"] < 0.3:
        fails.append("a stumble moves him only %.2f m" % r["react"]["second cut"]["back"])
    print("commitment:", json.dumps(r["commit"]))
    if r["commit"]["turnedDeg"] > r["commit"]["capDeg"] + 5:
        fails.append("a committed swing still tracks (%d deg)" % r["commit"]["turnedDeg"])
    print("death:", json.dumps(r["death"]))
    if not r["death"]["ragdoll"] or r["death"]["nan"] or r["death"]["down"] is None or r["death"]["down"] > 1.1:
        fails.append("death: %s" % r["death"])
    print("recovery after the last hit (s):", json.dumps(r["recovery"]))
    print("shield in body:", json.dumps(r["shield"]))
    if not r["shield"]["own"]:
        fails.append("the Watchman isn't carrying the officer's shield")
    if r["shield"]["over15mm"] > r["shield"]["frames"] * 0.01:
        fails.append("shield inside the body in %d of %d frames" % (r["shield"]["over15mm"], r["shield"]["frames"]))
    print("FAILURES: %d" % len(fails))
    for f in fails:
        print("  " + f)

asyncio.run(main())
