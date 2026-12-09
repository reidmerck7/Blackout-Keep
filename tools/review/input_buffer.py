"""Input buffer check (0.34.0): scripted presses during a light cut (cut1) and a roll; prints what fired and when.
Presses earlier than INPUT.buffer before a cancel point must be dropped, later ones (or held buttons) must fire.
Run `python3 -m http.server 8000` from the repo root first.
usage: python3 tools/review/input_buffer.py [case ...]   (V=1 prints every case, not only failures)"""
import asyncio, os, sys
from playwright.async_api import async_playwright

# name: (presses [(t, js)], expected events as "what@t" with t rounded to 0.01 s)
# cut1: chainAt 0.56, dodgeAt 0.50, duration 0.86. Roll: 0.59 s.
J, D = "swing(false)", "dodge()"
CASES = {
    "light_early_dropped": ([(0, J), (0.1, J)], ["cut1@0.00"]),
    "light_late_chains": ([(0, J), (0.4, J)], ["cut1@0.00", "cut2@0.56"]),
    "light_held_chains": ([(0, J), (0.1, "keys.add('KeyJ');" + J), (0.8, "keys.delete('KeyJ')")], ["cut1@0.00", "cut2@0.56"]),
    "light_after_chain": ([(0, J), (0.6, J)], ["cut1@0.00", "cut2@0.60"]),
    "dodge_early_dropped": ([(0, J), (0.15, D)], ["cut1@0.00"]),
    "dodge_late_rolls": ([(0, J), (0.35, D)], ["cut1@0.00", "roll@0.50"]),
    "dodge_after_hit": ([(0, J), (0.52, D)], ["cut1@0.00", "roll@0.52"]),
    "latest_wins": ([(0, J), (0.38, D), (0.45, J)], ["cut1@0.00", "cut2@0.56"]),
    "roll_early_dropped": ([(0, D), (0.2, J)], ["roll@0.00"]),
    "roll_late_attacks": ([(0, D), (0.45, J)], ["roll@0.00", "cut1@0.59"]),
    "roll_late_reroll": ([(0, D), (0.5, D)], ["roll@0.00", "roll@0.59"]),
    "hit_clears": ([(0, J), (0.45, J), (0.5, "injure(5,'medium')")], ["cut1@0.00", "hurt@0.50"]),
    "block_tap_early_dropped": ([(-1, "shieldOut=true"), (0, J), (0.1, "guardHeld=true"), (0.15, "guardHeld=false")], ["cut1@0.00"]),
    "block_held_raises": ([(-1, "shieldOut=true"), (0, J), (0.1, "guardHeld=true"), (1.2, "guardHeld=false")], ["cut1@0.00", "block@0.50"]),
}
PICK = sys.argv[1:] or list(CASES)
SETUP = """() => { window.requestAnimationFrame = () => 0; try { begin(); } catch (e) {}
  mode = 'play'; window.keeperAI = () => {};
  window.__case = (presses) => {
    keys.clear(); attack = null; roll = 0; hurt = 0; travelVelocity.set(0,0,0); phase = 'duel'; locked = true;
    keeper.set(-1.0, 0, -6.5); player.set(-1.0, 0, -2.6); knight.rig.rotation.y = Math.PI; shieldOut = false; guardHeld = false;
    clearBuffer(); combo = 0;
    const step = (dt) => { clock += dt; hp = 1e9; stamina = 100; hitStop = 0; update(dt); pose(dt); };
    for (let k = 0; k < 120; k++) step(1/120);
    presses.filter(p => p[0] < 0).forEach(p => eval(p[1]));
    for (let k = 0; k < 60; k++) step(1/120);
    const ev = []; let pa = null, pr = 0, pg = 0, ph = 0; const t0 = elapsed;
    for (let i = 0; i < 1.4 * 120; i++) {
      const t = i / 120;
      presses.filter(p => p[0] >= 0 && Math.round(p[0] * 120) === i).forEach(p => eval(p[1]));
      const at = (elapsed - t0).toFixed(2);
      if (attack && attack !== pa) ev.push(attack.move + '@' + at);
      if (roll > pr + 0.1) ev.push('roll@' + at);
      if (guarding > 0 && pg === 0) ev.push('block@' + at);
      if (hurt > ph + 0.1) ev.push('hurt@' + at);
      pa = attack; pr = roll; pg = guarding; ph = hurt;
      step(1/120);
    }
    keys.clear(); guardHeld = false; shieldOut = false;
    return ev;
  };
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"),
                                    args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html"))
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel", timeout=90000)
        await pg.wait_for_timeout(1500)
        await pg.evaluate(SETUP)
        fails = 0
        for name in PICK:
            presses, want = CASES[name]
            got = await pg.evaluate("(p) => __case(p)", presses)
            # events are seen on the frame after they start: allow 0.02 s
            ok = len(got) == len(want) and all(g.split("@")[0] == w.split("@")[0] and abs(float(g.split("@")[1]) - float(w.split("@")[1])) <= 0.02 for g, w in zip(got, want))
            fails += not ok
            if not ok or os.environ.get("V"):
                print(f"{'ok  ' if ok else 'FAIL'} {name:24s} got {' '.join(got)}   want {' '.join(want)}")
        print(f"{len(PICK) - fails}/{len(PICK)} cases pass; page errors: {errs or 'none'}")
        await b.close()
asyncio.run(main())
