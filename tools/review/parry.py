"""Parry check (0.49.3): window timing, early half-block, late hit, unparryable blows, E vs interact prompt,
movement lock and the buffered roll, 3 parries = stance break, riposte damage and reactions (Iven + a Watchman).
Run `python3 -m http.server 8000` from the repo root first. usage: python3 tools/review/parry.py"""
import asyncio, os, json
from playwright.async_api import async_playwright

JS = r"""
() => {
  window.requestAnimationFrame = () => 0;
  localStorage.clear(); begin(); mode = 'play';
  IVEN_LEVEL.rec = 1; IVEN_LEVEL.build = { vigor: 0, endurance: 0, might: 0, guard: 0 }; // 0.52.0: the parry numbers without level scaling
  let seed = 7; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); // repeatable foe choices
  const R = {}, H = 1 / 120;
  const step = (s) => { for (let i = 0; i < Math.round(s / H); i++) { clock += H; hitStop = 0; update(H); pose(H); } };
  const duel = () => {
    reset(); mode = 'play'; phase = 'duel'; locked = true; move = null; cooldown = 99; guard = 125;
    window.keeperAI = () => { if (typeof ivenReelUpdate === 'function') ivenReelUpdate(H); };
    keeper.set(-1, 0, -6.5); player.set(-1, 0, -4.6); knight.rig.rotation.y = Math.PI;
    shieldOut = true; guarding = 0; hp = 1e6; stamina = 100; parryReset(); clearBuffer(); step(0.3);
  };
  const tryAt = (t, type) => { duel(); const hp0 = hp; parryOrInteract(); step(t); stamina = 100; const r = injure(10, type); return [r, +(hp0 - hp).toFixed(2)]; };
  R.early = tryAt(0.05, 'sweep');
  R.window = tryAt(0.2, 'sweep');
  R.late = tryAt(0.5, 'sweep');
  R.slamInWindow = tryAt(0.2, 'slam');
  R.castInWindow = tryAt(0.2, 'cast');
  // Lock and buffered roll.
  duel(); parryOrInteract(); step(0.3); const lockedMid = parryLocked(); dodge(); step(0.45); const rolledEarly = roll > 0; step(0.1);
  R.lock = [lockedMid, rolledEarly, roll > 0];
  // E with a prompt on screen interacts instead.
  duel(); const pr = document.getElementById('prompt'); pr.hidden = false; parryOrInteract(); R.promptInteracts = !parryAct; pr.hidden = true;
  // Three parries on Iven, then the riposte.
  duel();
  const out = [];
  for (let k = 0; k < 3; k++) { parryOrInteract(); step(0.2); stamina = 100; out.push(injure(10, 'hook')); step(1.0); }
  R.ivenThree = out; R.ivenReel = ivenReel && ivenReel.kind;
  step(0.2); R.ivenPre = [+flatDist(player, keeper).toFixed(2), ivenReel && +ivenReel.t.toFixed(2)];
  player.set(keeper.x, 0, keeper.z + 2.4); // walked in after the push-backs
  knight.rig.rotation.y = Math.PI; const g0 = guard; swing(false);
  R.ivenRiposte = attack && attack.move;
  const hitsDuring = injure(30, 'sweep');
  step(1.2); const g1 = guard; step(2.0); const g2 = guard; step(1.2);
  R.ivenDamage = [+(g0 - g1).toFixed(1), +(g0 - g2).toFixed(1), +(OFFICER_MOVES.cut1.opening * PARRY.mul * mightMul()).toFixed(1)];
  R.ivenInvulnerable = hitsDuring === null;
  R.ivenAfter = [!attack, ivenReel && ivenReel.kind];
  // A Watchman: parried twice (reels), third breaks, riposte.
  reset(); mode = 'play'; phase = 'walk'; parryReset(); hp = 1e6;
  const e = FOES.find((x) => x.type === 'W' || (x.D && x.D.name === 'Watchman'));
  player.set(e.home.x, e.home.y, e.home.z); ZONE.fallV = 0; knight.rig.rotation.y = 0;
  e.p.set(player.x, player.y, player.z + 1.8); e.state = 'fight'; e.yaw = Math.PI; shieldOut = true;
  const moveName = e.D.moves.find((n) => foeHitParryable(e, FOE_MOVES[n])), bashName = e.D.moves.find((n) => !foeHitParryable(e, FOE_MOVES[n]));
  const strike = (name) => { e.state = 'attack'; e.move = { k: name, M: FOE_MOVES[name], t: 0, hits: new Set(), thrown: new Set() }; };
  const fo = [];
  for (let k = 0; k < 3; k++) { parryOrInteract(); step(0.2); stamina = 100; strike(moveName); fo.push(injure(5, 'medium', e.p, e) + ':' + e.state + '/' + e.reel); step(1.1); e.p.set(player.x, player.y, player.z + 1.8); }
  R.foeThree = fo; R.foeMove = moveName;
  parryOrInteract(); step(0.2); strike(bashName || moveName); R.foeUnparryable = [bashName, injure(5, 'medium', e.p, e)]; e.move = null; e.state = 'fight'; e.reel = null; parryAct = null; step(1.6); hurt = 0;
  // Fresh break for the riposte.
  e.parries = 2; e.hp = e.D.hp; parryOrInteract(); step(0.2); strike(moveName); injure(5, 'medium', e.p, e); step(1.0);
  R.foePre = [e.state, e.reel, +(e.t || 0).toFixed(2), +flatDist(player, e.p).toFixed(2), !!parryAct, hurt.toFixed(2), +(Math.cos(direction(player, e.p) - knight.rig.rotation.y)).toFixed(2)];
  player.set(e.p.x, e.p.y, e.p.z - 2.0); hurt = 0; // walked in (a stray hit from his group would flinch the officer)
  const hp0 = e.hp; swing(false); R.foeRiposte = attack && attack.move; step(1.2); R.foeImpaled = [e.reel, +(hp0 - e.hp).toFixed(1)];
  step(2.2); R.foeAfter = [e.state, e.reel, +(hp0 - e.hp).toFixed(1)];
  R.stats = parryStats;
  return R;
}
"""
def check(r):
    f = []
    want = {"early": ["blocked", 5.0], "window": ["parried", 0], "late": ["hit", 10], "slamInWindow": ["hit", 10], "castInWindow": ["hit", 10],
            "lock": [True, False, True], "promptInteracts": True, "ivenThree": ["parried"] * 3, "ivenReel": "broken", "ivenRiposte": "riposte",
            "ivenInvulnerable": True, "foeRiposte": "riposte"}
    for k, v in want.items():
        if r.get(k) != v: f.append(k)
    d = r.get("ivenDamage") or [0, 0, 1]
    if not (abs(d[1] - d[2]) < 0.2 and 0.2 * d[2] < d[0] < 0.5 * d[2]): f.append("ivenDamage")
    ft = r.get("foeThree") or []
    if not (len(ft) == 3 and ft[0].startswith("parried:stagger/parried") and ft[2].startswith("parried:stagger/broken")): f.append("foeThree")
    if (r.get("foeUnparryable") or [None, None])[1] == "parried": f.append("foeUnparryable")
    if (r.get("foeImpaled") or [None])[0] != "impaled": f.append("foeImpaled")
    return f

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"),
                                    args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(os.environ.get("URL", "http://localhost:8000/index.html"))
        await pg.wait_for_function("() => typeof begin === 'function' && !document.getElementById('begin').disabled", timeout=120000)
        try:
            r = await pg.evaluate(JS)
        except Exception as ex:
            print("JS error:", str(ex)[:600]); await b.close(); return
        await b.close()
    print("parry:", json.dumps(r))
    f = check(r)
    print("PASS" if not f and not errs else f"FAIL {f} errors={errs[:3]}")

asyncio.run(main())
