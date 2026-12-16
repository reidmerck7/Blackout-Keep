"""Music swaps (0.52.2). Serve the repo first:  python3 tools/review/music.py
Steps the game headless through zone 1 and the chapel and reads which score track conduct() wants up:
explore in the rooms, ember while resting at a zone campfire, explore again after, boss when a Gaoler seals his
room, explore after he falls (after the hush), boss in Iven's duel, explore after the knockout, rest (vigil) in
the pause menu. Prints the track per step and failures only."""
import asyncio, os, json
from playwright.async_api import async_playwright
URL = os.environ.get("URL", "http://localhost:8000/index.html")
JS = r"""
async () => {
  window.requestAnimationFrame = () => 0; localStorage.clear(); begin(); mode = 'play';
  await audioCtx.resume();
  for (let i = 0; i < 300 && !(music.ready && Object.keys(SCORE).every((n) => music.tracks[n] && music.tracks[n].buffers)); i++) await new Promise((r) => setTimeout(r, 100));
  const out = { ready: music.ready, steps: [] };
  const up = () => Object.keys(SCORE).filter((n) => music.tracks[n] && music.tracks[n].target > 0.05);
  const run = async (sec) => { for (let i = 0; i < sec * 30; i++) { clock += 1 / 30; music.calm -= 0; conduct(); } await new Promise((r) => setTimeout(r, 30)); };
  const skip = (s) => (music.calm = Math.min(music.calm, audioCtx.currentTime)); // the hush is real time: skip it
  const step = async (name, sec = 1, hush = false) => { await run(sec); if (hush) { skip(); await run(0.2); } out.steps.push([name, up().join('+') || '-']); };
  player.set(-20, zgy(6.84), zgz(97)); update(1 / 60);
  await step('zone room');
  CAMPFIRE = campfireById('A'); restAct = { stage: 'menu', t: 0, from: {} };
  await step('resting at A');
  restAct = null;
  await step('after rest');
  const g = FOES.find((e) => e.id === 'G8');
  gaoler.fight = { e: g, t: 0 }; g.state = 'fight';
  await step('Gaoler fight');
  foeDie(g);
  await step('Gaoler felled', 1, true);
  ZONE.inside = false; phase = 'walk'; startDuel();
  await step('Iven duel');
  phase = 'choice';
  await step('Iven knocked out', 1, true);
  mode = 'pause';
  await step('pause menu');
  mode = 'play';
  return out;
}
"""
WANT = {"zone room": "explore", "resting at A": "ember", "after rest": "explore", "Gaoler fight": "boss",
        "Gaoler felled": "explore", "Iven duel": "boss", "Iven knocked out": "explore", "pause menu": "rest"}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL)
        await pg.wait_for_function("() => typeof begin === 'function' && !document.getElementById('begin').disabled", timeout=90000)
        r = await pg.evaluate(JS)
        await b.close()
    f = [] if r["ready"] else ["score never loaded"]
    for name, got in r["steps"]:
        print("%-18s %s" % (name, got))
        if got != WANT[name]: f.append("%s: %s (want %s)" % (name, got, WANT[name]))
    f += ["page error: " + e for e in errs]
    print("FAILURES:\n  " + "\n  ".join(f) if f else "all pass")
asyncio.run(main())
