"""Systems slice check (0.40.0): runes, levels, stats, flasks, the campfire rest and sit, the rune drop and
recovery, the second-death loss, and the save. Drives the game by hand (no animation frames) and prints one
line per check. Run `python3 -m http.server 8000` from the repo root first.
usage: python3 tools/review/systems.py      (CHROME=/path/to/chrome, URL=... to override)"""
import asyncio, os
from playwright.async_api import async_playwright

SETUP = """() => { window.requestAnimationFrame = () => 0; localStorage.clear(); begin();
  window.keeperAI = () => {};
  window.__step = (s) => { for (let k = 0; k < Math.round(s * 120); k++) { clock += 1/120; hitStop = 0;
    if (mode === 'play') update(1/120); else if (mode === 'rest') advanceRest(1/120); pose(1/120); view(1/120); } };
}"""
CHECKS = [
    ("level costs 1-10", "() => [...Array(10)].map((_, i) => levelCost(i + 1)).join(' ')",
     lambda r: r == "100 120 144 173 207 249 299 358 430 516"),
    ("cost to level 6 / 8", "() => { let a = 0, b = 0; for (let L = 1; L < 8; L++) { if (L < 6) a += levelCost(L); b += levelCost(L); } return [a, b]; }",
     lambda r: r == [744, 1300] or (r[0] == 744 and abs(r[1] - 1300) < 10)),
    ("flasks by level 1,3,6,9,18,30", "() => [1,3,6,9,18,30].map(L => flaskMax(L)).join(' ')", lambda r: r == "2 3 4 5 8 8"),
    ("one point each: hp, stamina, might, guard", "() => { const s = {vigor:1,endurance:1,might:1,guard:1}; return [maxHp(s), maxStamina(s), mightMul(s), +guardMul(s).toFixed(3)]; }",
     lambda r: r == [106, 105, 1.05, 0.96]),
    ("guard scales damage taken", """() => { phase = 'duel'; hurt = 0; roll = 0; PROG.stats.guard = 5; hp = 100; injure(20, 'medium');
        const a = 100 - hp; PROG.stats.guard = 0; hurt = 0; hp = 100; injure(20, 'medium'); const b = 100 - hp; hurt = 0; phase = 'walk'; reset(); return [+a.toFixed(2), b]; }""",
     lambda r: abs(r[0] - 20 * 0.96 ** 5) < 0.05 and r[1] == 20),
    ("flask heals 40% and spends a charge", """() => { reset(); hp = 30; PROG.flasks = 2; drinkFlask(); __step(1.5); return [Math.round(hp), PROG.flasks, !!drinkAct]; }""",
     lambda r: r == [70, 1, False]),
    ("flask walk speed while drinking (m/s)", """() => { reset(); PROG.flasks = 2; drinkFlask(); keys.add('KeyW'); __step(0.6); const v = travelVelocity.length(); keys.clear(); __step(1); return +v.toFixed(2); }""",
     lambda r: r <= 0.81),
    ("a hit before the swallow spills it", """() => { reset(); phase = 'duel'; hp = 50; PROG.flasks = 2; drinkFlask(); __step(0.3); injure(10, 'medium'); __step(1.5); phase = 'walk'; return [Math.round(hp), PROG.flasks]; }""",
     lambda r: r == [40, 1]),
    ("empty flask does nothing", "() => { reset(); PROG.flasks = 0; hp = 40; drinkFlask(); __step(1.5); return [Math.round(hp), !!drinkAct]; }", lambda r: r == [40, False]),
    ("death drops runes at the door, wakes at the fire", """() => { reset(true); PROG.runes = 500; PROG.drop = null; phase = 'duel'; hurt = 0; roll = 0; hp = 5; injure(50, 'heavy');
        const d = PROG.drop && [PROG.drop.runes, PROG.drop.z]; finishFilm(); return [d, PROG.runes, +player.z.toFixed(2), PROG.flasks === flaskMax(), hp === maxHp()]; }""",
     lambda r: r[0] == [500, 7.4] and r[1] == 0 and r[2] == 135.2 and r[3] and r[4]),  # 0.46.0: never rested -> the gatehouse start
    ("touching the drop recovers it", """() => { player.set(0.3, 0, 9.0); __step(0.1); const far = !!PROG.drop; player.set(0.2, 0, 7.5); __step(0.1); return [far, PROG.drop, PROG.runes]; }""",
     lambda r: r == [True, None, 500]),
    ("dying again before recovery loses them", """() => { PROG.runes = 300; const die = () => { phase = 'duel'; hurt = 0; roll = 0; hp = 1; injure(50, 'heavy'); finishFilm(); };
        die(); const a = PROG.drop.runes; die(); return [a, PROG.drop, PROG.lostLast, PROG.runes]; }""",
     lambda r: r == [300, None, 300, 0]),
    ("rune find on the stair (E)", """() => { reset(); PROG.taken = []; const f = RUNE_FINDS[0]; player.set(f.x + 0.5, 0, f.z); const p = progressPrompt(); const r0 = PROG.runes; interact(); return [p, PROG.runes - r0, PROG.taken.length, progressPrompt()]; }""",
     lambda r: r[0] and r[1] == 300 and r[2] == 1 and r[3] == ""),
    ("rest: screen, refills, seated on the log, menu", """() => { reset(); hp = 20; PROG.flasks = 0; resetBreakables(); player.set(CAMPFIRE.x + 1.3, 0, CAMPFIRE.z - 0.6); player.y = floorHeight(player.z); knight.rig.rotation.y = 0.7;
        window.__from = [player.x, player.z]; const p = restPrompt(); interact(); const veil = !el('restVeil').hidden, early = Math.round(hp);
        __step(1.7); return [p, veil, early, Math.round(hp), PROG.flasks, mode, restAct.stage, !el('rest').hidden, restSitAmount() === 1 && Math.hypot(player.x - CAMPFIRE.seat.x, player.z - CAMPFIRE.seat.z) < 1e-3]; }""",
     lambda r: r[0] and r[1] and r[2] == 20 and r[3] == 100 and r[4] == 2 and r[5] == "rest" and r[6] == "menu" and r[7] and r[8] is True),
    ("level up 2 levels in the menu", """() => { PROG.runes = 300; PROG.level = 1; PROG.stats = {vigor:0,endurance:0,might:0,guard:0}; openLevelView();
        const plus = (k) => el('lvStats').querySelector(`button[data-k=${k}][data-d="1"]`); plus('vigor').click(); plus('might').click();
        const third = plus('guard').disabled; el('lvConfirm').click();
        return [PROG.level, PROG.runes, PROG.stats.vigor, PROG.stats.might, third, maxHp(), Math.round(hp)]; }""",
     lambda r: r == [3, 80, 1, 1, True, 106, 106]),
    ("level 3 grants a full third flask", "() => [flaskMax(), PROG.flasks]", lambda r: r == [3, 3]),
    ("leave: screen, back where he rested, play resumes", """() => { leaveRest(); const veil = mode === 'rest'; __step(0.5); window.__mid = [player.x - __from[0], player.z - __from[1], mode, travelVelocity.length(), [...keys]]; __step(0.9);
        return [veil, mode, !!restAct, el('rest').hidden, knight.rig.visible, +(player.x - __from[0]).toFixed(3), +(player.z - __from[1]).toFixed(3), +knight.rig.rotation.y.toFixed(2), __mid]; }""",
     lambda r: r[:8] == [True, "play", False, True, True, 0, 0, 0.7]),
    ("no rest during the duel", "() => { phase = 'duel'; player.set(CAMPFIRE.x + 1.2, 0, CAMPFIRE.z - 0.5); interact(); const r = !!restAct; phase = 'walk'; return r; }", lambda r: r is False),
    ("save written", "() => JSON.parse(localStorage.getItem('blackoutKeep.save'))", lambda r: r and r["v"] == 1 and r["level"] == 3),
]

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"),
                                    args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        url = os.environ.get("URL", "http://localhost:8000/index.html")
        await pg.goto(url)
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && assetsReady", timeout=120000)
        await pg.evaluate(SETUP)
        fails = 0
        for name, js, ok in CHECKS:
            try:
                r = await pg.evaluate(js); good = bool(ok(r))
            except Exception as e:
                r, good = str(e).splitlines()[0], False
            fails += not good
            print(f"{'ok  ' if good else 'FAIL'} {name:44s} {r}")
        # The save survives a reload: the title offers Continue, and begin() restores the level.
        await pg.goto(url)
        await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && assetsReady", timeout=120000)
        r = await pg.evaluate("() => { const t = el('begin').textContent, n = !el('newWatch').hidden; window.requestAnimationFrame = () => 0; begin(); return [t, n, PROG.level, PROG.stats.vigor]; }")
        good = r[0].startswith("Continue") and r[1] and r[2] == 3 and r[3] == 1
        fails += not good
        print(f"{'ok  ' if good else 'FAIL'} {'reload: Continue restores the save':44s} {r}")
        r = await pg.evaluate("() => { el('newWatch').onclick(); return [PROG.level, PROG.runes, !!localStorage.getItem('blackoutKeep.save')]; }")
        good = r[0] == 1 and r[1] == 0
        fails += not good
        print(f"{'ok  ' if good else 'FAIL'} {'New watch starts over':44s} {r}")
        print(f"{len(CHECKS) + 2 - fails}/{len(CHECKS) + 2} checks pass; page errors: {errs or 'none'}")
        await b.close()
asyncio.run(main())
