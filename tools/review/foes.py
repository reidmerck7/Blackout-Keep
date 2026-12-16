"""Zone 1 enemies (0.47.0, foes.js). Serve the repo (python3 -m http.server 8000), then:
    python3 tools/review/foes.py [seeds=6]
1. Numbers: light hits to kill each type (plain / openings), hits each type takes to kill the officer at level 1.
2. Duels: a bot officer (rolls the foe's swings ~0.2 s before contact, cuts when the foe is open or resting,
   closes in otherwise) against one of each type, several seeds: kill rate, time, HP lost.
   A passive officer against each type: how long he lasts (pressure).
3. Triggers: a sleeper wakes when you come close, a drop-in falls when you pass under, an ambush wakes at ~4 m,
   a patrol walks its loop, a group wakes together, a foe leashed far from home walks back and heals,
   everything respawns on rest (foesReset), and the token rule (never more than FOE.tokens swinging at once).
Prints a summary and the failures only."""
import asyncio, os, json, sys
from playwright.async_api import async_playwright

URL = os.environ.get("URL", "http://localhost:8000/index.html")
SEEDS = int(sys.argv[1]) if len(sys.argv) > 1 else 6
JS = r"""
(SEEDS) => {
  window.requestAnimationFrame = () => 0;
  localStorage.clear(); begin();
  const out = { fails: [] };
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  Math.random = rnd;
  const step = (n, bot) => { for (let i = 0; i < n; i++) { if (bot) bot(); update(1 / 60); foesPose(1 / 60); } };
  const place = (e, dist) => {
    const yaw = e.homeYaw;
    player.set(e.home.x + Math.sin(yaw) * dist, e.home.y, e.home.z + Math.cos(yaw) * dist);
    ZONE.fallV = 0; knight.rig.rotation.y = direction(player, e.home);
  };
  const fresh = () => { if (PROG.zone) PROG.zone.gaoler = PROG.zone.gaoler5 = false; reset(); mode = 'play'; hp = maxHp(); };
  // 1. numbers
  out.numbers = {};
  for (const k in FOE_TYPES) {
    const D = FOE_TYPES[k];
    const dmg = D.moves.map((n) => FOE_MOVES[n].hits.map((h) => h[2]).concat(FOE_MOVES[n].throw ? [CINDER[FOE_MOVES[n].throw.kind].dmg] : []));
    out.numbers[k] = { hp: D.hp, lights: Math.ceil(D.hp / 5), openings: Math.ceil(D.hp / 7), runes: D.runes,
      blows: D.moves.map((n, i) => n + " " + dmg[i].join("+")).join(", "), hitsToKillOfficer: Math.ceil(maxHp() / Math.max(...dmg.flat())) + "-" + Math.ceil(maxHp() / Math.min(...dmg.flat())) };
  }
  // 2. duels
  const bot = (e) => () => {
    const d = flatDist(player, e.p);
    if (e.state === 'dead' || hp <= 0) return;
    if (e.state !== 'idle' && foeLockable(e)) { foeLock = e; locked = true; }
    let threat = false;
    if (e.move) for (const [a, , , , reach] of e.move.M.hits) { const u = a - e.move.t; if (u > 0 && u < 0.2 && d < reach + 1.2) threat = true; }
    for (const s of foeShots) if (s.mesh.position.distanceTo(player) < 3.2 && s.v.dot(player.clone().sub(s.mesh.position)) > 0) threat = true;
    if (threat && roll <= 0 && !attack && stamina > 11) { dodge(); return; }
    if (!attack && roll <= 0 && stamina > 18 && d < 2.3 && (foeExposed(e) || e.state === 'stagger' || e.D.ranged || (e.state === 'fight' && e.cool > 0.5))) { swing(false); return; }
    // Closing in: runs, sprints when far (a player chasing a Thrower sprints).
    const sp = d > 3.5 && stamina > 30 ? 4.6 : 3.05;
    if (sp > 4) stamina -= 10 / 60;
    if (!attack && roll <= 0 && d > 2.0 && !(e.move && d < 4 && !e.move.M.throws)) blockMove(player, vec(Math.sin(direction(player, e.p)) * sp / 60, 0, Math.cos(direction(player, e.p)) * sp / 60));
  };
  out.duels = {};
  for (const id of ['W5d', 'C5', 'T9', 'G8']) {
    const r = { wins: 0, t: [], hpLost: [], passive: [] };
    for (let s = 1; s <= SEEDS; s++) {
      fresh(); seed = s * 7919;
      const e = FOES.find((x) => x.id === id); e.state = 'idle'; if (e.door) zoneOpenSaved(e.door);
      if (id !== 'G8') for (const g of FOES) if (g.type === 'G') g.state = 'dead', g.dead = 99; // the Gaoler's room is next to W5d's
      place(e, e.D.ranged ? 5.5 : 3.2); // a Thrower is met at range
      const hp0 = hp; let t = 0;
      const B = bot(e);
      for (; t < (e.type === 'G' ? 150 : 60) && e.state !== 'dead' && hp > 0; t += 1 / 60) step(1, B);
      if (e.state === 'dead') r.wins++;
      r.t.push(+t.toFixed(1)); r.hpLost.push(Math.round(hp0 - hp));
      // passive: how long until he dies standing still
      fresh(); seed = s * 104729;
      const e2 = FOES.find((x) => x.id === id); e2.state = 'idle'; place(e2, 3.2);
      let u = 0; for (; u < 60 && hp > 0; u += 1 / 60) step(1);
      r.passive.push(+u.toFixed(1));
    }
    out.duels[id] = r;
  }
  // 2b. group duel (0.51.1, Gatefront): the bot against the armoury group, always fighting the nearest; the group
  // should be the threat (a lone soldier is easier). Reported, not judged.
  { const r = { wins: 0, t: [], hpLost: [], size: 0 };
    for (let s = 1; s <= SEEDS; s++) {
      fresh(); seed = s * 3571;
      const g = FOES.filter((x) => (x.group === 'armoury' || x.room === 7) && x.type !== 'G');
      r.size = g.length; place(g[0], 3.5); for (const x of g) foeWake(x, true);
      const hp0 = hp; let t = 0;
      for (; t < 120 && hp > 0 && g.some((x) => x.state !== 'dead'); t += 1 / 60) {
        const live = g.filter((x) => x.state !== 'dead').sort((a, b) => flatDist(a.p, player) - flatDist(b.p, player));
        step(1, bot(live[0]));
      }
      if (!g.some((x) => x.state !== 'dead')) r.wins++;
      r.t.push(+t.toFixed(1)); r.hpLost.push(Math.round(hp0 - hp));
    }
    out.group = r; }
  // 3. triggers
  const T3 = {};
  fresh();
  { const e = FOES.find((x) => x.role === 'sleeper'); place(e, 6); step(30); const a = e.state; place(e, 2.5); step(20); T3.sleeper = [a, e.state]; }
  fresh();
  { const e = FOES.find((x) => x.role === 'drop'); const before = e.state; player.set(e.home.x + 8, e.home.y, e.home.z); ZONE.fallV = 0;
    step(10); const far = e.state; player.set(e.home.x + 2, e.home.y, e.home.z); step(5); T3.drop = [before, far, e.state]; }
  fresh();
  { const e = FOES.find((x) => x.role === 'ambush'); place(e, 7); step(30); const far = e.state; place(e, 3); step(10); T3.ambush = [far, e.state]; }
  fresh();
  { const e = FOES.find((x) => x.role === 'patrol'); player.set(0, 30, 0); step(1); const p0 = e.p.clone();
    // put the player far away but keep the room shown
    const cull = zoneArtCull; zoneArtCull = () => {}; // the art pass's room cull would hide it
    ZONE.rooms[e.room].visible = true; e.active = true; let moved = 0, last = e.p.clone();
    for (let i = 0; i < 600; i++) { player.set(e.home.x + 30, e.home.y + 50, e.home.z); ZONE.rooms[e.room].visible = true; update(1 / 60); moved += e.p.distanceTo(last); last.copy(e.p); }
    zoneArtCull = cull; T3.patrol = [e.state, +moved.toFixed(1)]; }
  fresh();
  { const g = FOES.filter((x) => x.group === 'door08'); const c = g[0].home.clone().add(g[1].home).multiplyScalar(0.5); player.set(c.x + Math.sin(g[0].homeYaw) * 3, c.y, c.z + Math.cos(g[0].homeYaw) * 3); ZONE.fallV = 0; /* through the middle of their door, which he opens */ zoneOpenSaved('08'); foeDoorOpened('08'); step(40); T3.group = g.map((x) => x.state); }
  fresh();
  { const e = FOES.find((x) => x.id === 'W2'); place(e, 3); step(60); e.hp = 10; const seen = new Set([e.state]);
    for (let i = 0; i < 60 * 20; i++) { player.set(e.home.x, e.home.y + 30, e.home.z + 60); step(1); seen.add(e.state); }
    T3.leash = [seen.has('return') ? 'return' : [...seen].join('/'), 0, e.state, +e.hp.toFixed(0)]; }
  fresh();
  { // tokens: the armoury group all awake around the player
    const g = FOES.filter((x) => x.group === 'armoury' || x.room === 7);
    place(g[0], 2); for (const x of g) foeWake(x, true); let worst = 0;
    for (let i = 0; i < 60 * 15 && hp > 0; i++) { hp = maxHp(); update(1 / 60); worst = Math.max(worst, FOES.filter((x) => x.state === 'attack' && x.move && x.move.M.hits.length).length); }
    T3.tokens = worst; }
  { FOES[0].hp = 1; FOES[0].state = 'dead'; foesReset(); T3.respawn = [FOES[0].state !== 'dead', FOES[0].hp === FOES[0].D.hp]; }
  out.triggers = T3;
  out.stats = foeStats;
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
        r = await pg.evaluate(JS, SEEDS)
        await b.close()
    fails = list(errs)
    print("numbers (officer level 1, %s HP):" % "100")
    for k, v in r["numbers"].items():
        print("  %s: %d HP (%d lights / %d openings), %d runes; blows %s; kills the officer in %s hits" % (k, v["hp"], v["lights"], v["openings"], v["runes"], v["blows"], v["hitsToKillOfficer"]))
    print("duels (bot officer, %d seeds):" % SEEDS)
    for k, v in r["duels"].items():
        mean = lambda a: sum(a) / len(a)
        print("  %s: bot wins %d/%d, %.0f s, HP lost %.0f (max %d); passive officer lasts %.0f s" % (k, v["wins"], SEEDS, mean(v["t"]), mean(v["hpLost"]), max(v["hpLost"]), mean(v["passive"])))
        # 0.47.1 (Reid: "this should be hard ... almost pvp"): a simple bot should win some, not most.
        # 0.51.1 (Gatefront plan): a lone soldier is easier one on one, groups are the threat: a Watchman may lose
        # to the bot as long as he still costs it a real share of its HP.
        if k.startswith("W") and mean(v["hpLost"]) >= 30:
            pass
        elif v["wins"] > SEEDS * 0.84 and not k.startswith("T"):  # a lone Thrower caught is meant to fall
            fails.append("%s: too easy, the bot wins %d/%d" % (k, v["wins"], SEEDS))
        if v["wins"] == 0 and k != "W5d":
            fails.append("%s: the bot never wins" % k)
        if k.startswith("T") and mean(v["hpLost"]) < 5:
            fails.append("%s: a Thrower run down doesn't fight back" % k)
        if mean(v["passive"]) < 6:
            fails.append("%s kills a passive officer in under 6 s" % k)
    g = r["group"]
    print("  group of %d (armoury): bot wins %d/%d, %.0f s, HP lost %.0f" % (g["size"], g["wins"], SEEDS, sum(g["t"]) / len(g["t"]), sum(g["hpLost"]) / len(g["hpLost"])))
    print("reads and answers:", json.dumps(r["stats"]))
    T = r["triggers"]
    print("triggers:", json.dumps(T))
    expect = {"sleeper": lambda v: v[0] == "asleep" and v[1] in ("rise", "fight", "attack"),
              "drop": lambda v: v[0] == "perched" and v[1] == "perched" and v[2] == "drop",
              "ambush": lambda v: v[0] == "hidden" and v[1] in ("burst", "fight", "attack"),
              "patrol": lambda v: v[0] == "idle" and v[1] > 3,
              "group": lambda v: all(s in ("alert", "fight", "attack", "stagger") for s in v),
              "leash": lambda v: v[0] == "return" and v[2] == "idle" and v[3] == 25,
              "tokens": lambda v: v <= 2,
              "respawn": lambda v: all(v)}
    for k, f in expect.items():
        if not f(T[k]):
            fails.append("trigger %s: %s" % (k, T[k]))
    print("FAILURES: %d" % len(fails))
    for f in fails:
        print("  " + f)

asyncio.run(main())
