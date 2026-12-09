# Design bible 1 · Dungeon and bosses (zone 1 first)

Draft for Reid, Dec 9. Nothing here is final until Reid approves it. Numbers are starting values to tune in play.
The lore document is not in the repo and I did not re-read it for this draft: names below are placeholders, and
the lore is used only where it helps (the Keep has had 112 years to change; the fodder are the old watch).

## 1. What I'd planned before, and what changes now

**Before this prompt** (HANDOFF + the Dec 7 vision):
- One massive, non-linear dungeon of interconnected zones, nearby zones streamed in, each boss in its own arena,
  harder the deeper you go. 5-6 hours, 6 areas, 8 bosses.
- Connector rooms as detailed as arenas. Fodder enemies "much later", after bosses, because bosses and
  the officer/Iven animation were the quality bar.
- No stat system beyond the planned armour slots (`armor-and-equipment.md`), no rest points, no economy.
  Death meant a checkpoint reset (`checkpoint.js`) with nothing at stake.
- The first hour: gatehouse descent, Iven's chapel, plus one more area and boss.

**What changes now:**
1. **Zone 1 becomes a designed 8-10 minute crawl to Iven**, not "a few rooms and a door". It is the vertical slice that
   proves the whole loop: fight, earn, rest, die, recover. Everything later is this loop at larger scale.
2. **Fodder enemies move forward.** The loop only works with respawning enemies that are worth runes. Four types, all on
   the shared humanoid skeleton (section 5).
3. **Levelling replaces armour.** The armour/equipment doc is shelved: no new gear, so stats come from levels.
4. **Campfires are the spine of layout.** Rooms are placed around rest points and shortcut loops, not the other way round.
5. **Systems come before rooms.** Runes, levels, flasks, campfires and respawn get built first on the existing chapel
   so every later room is tested against the real loop.
6. **Non-linear still holds**, but zone 1 is deliberately close to a line with two loops and one locked door
   (the hook to zone 2). Width grows from zone 2 on.

## 1b. Boss ladder (Reid, Dec 9)

Reid's rules: 7-8 bosses in total, each crazier, more dramatic, more eye-catching and harder than the last. A few
humanoids are fine, creatures and monsters are welcome. **Iven is the tutorial: the easiest and least impressive.**
About 8-10 minutes between arenas was the first ask; Reid then opened this up (see section 2): equal segments, length chosen for the player, about 15 minutes.

Proposed ladder (placeholders, to be developed in `boss-roster.md`; zone numbers are not final):

| # | Boss | Type | Scale | Hook |
|---|------|------|-------|------|
| 1 | Iven, the bell-keeper | Humanoid | 2.25 m | Tutorial. Readable, fair, plain bell-and-clapper. Already built. |
| 2 | Gaoler (zone 1 elite) is not counted; zone 2 boss: a creature of the flooded cistern | Creature | 3-4 m | First non-human. Two clear phases, water as arena terrain. |
| 3 | A fallen watch captain | Humanoid | 2.5 m | Duelist with a torch-hunting mechanic; the dark-vs-light lesson. |
| 4 | Ossuary swarm-mass | Monster | 5 m | Bones that reassemble. First big silhouette. |
| 5 | A rival keeper with a second body | Humanoid | 3 m | Two bodies, one health bar, spatial puzzle. |
| 6 | Bell-wyrm in the tower shaft | Creature | 8 m | Vertical arena, arena changes mid-fight. |
| 7 | The drowned engine | Monster | 10 m+ | Environment is the boss; set-piece. |
| 8 | Final: the thing the Keep was built to hold | Monster | 12 m+ | Multi-phase, longest cutscene, hardest. |

Rules: each boss adds one new thing (a verb for the player or a trick for the arena), arena size and spectacle
climb with the ladder, and **only Iven is allowed to be plain**. Humanoids at 1, 3 and 5 only; the rest are creatures
and monsters. Mid-bosses (Gaoler and similar elites) are not on this ladder and can be re-used.
Cost note: bosses 6-8 are the expensive ones (new rigs, new animation sets, Rodin and Blender per boss), so the
ladder sets the Rodin budget order: spend about 3-4 jobs per boss and the rest on arenas and props.

## 2. Pacing target (revised Dec 9: equal segments, Reid open to a proper dungeon)

- **Every boss segment is the same length: about 15 minutes of first-pass crawl from the previous arena (or start) to the
  next fog door, about 20-25 with deaths and looking around.** Iven's segment is no shorter than the others; he is plain,
  the road to him is not. Eight segments is about 2 hours clean and 3-4 hours with deaths, so reaching 5-6 hours
  takes optional vaults, farming, and zones that branch (section 8).
- **Practised run of a segment: about 5 minutes** with shortcuts open.
- **Campfires about every 4-5 minutes of first-pass play**, so three per segment: the first early but not immediately
  (about 2:30 in), then about 7:00, then the last one right before the final stretch (about 11:30).
- **Run-back rule:** last campfire to the boss door is 45-60 s at sprint with at most 2 enemies, and a shortcut after
  one or two deaths. A boss death costs about a minute.
- **Max 3 enemies awake near the player, usually 1** (duel camera, lock-on, arena fill). Two at once is a spike, three is
  a trap room, once per zone.
- Fight length: fodder 12-20 s, elites 45-70 s.

## 3. Room-by-room sketch (zone 1, "The Gatehouse Descent", about 15 min)

Times are the first-time target at arrival. Rooms are 2 m kit modules; each is its own streamed unit (section 8).

| # | Room | Time | Enemies (runes) | Teaches / notes |
|---|------|------|-----------------|-----------------|
| 1 | Gatehouse landing | 0:00 | none | Start, torch lit. Walk, sprint. One corpse gives the first flask charge. Breakables. |
| 2 | Guardroom | 1:00 | 1 Watchman (30) | First duel: light vs heavy, dodge. **Campfire A** past it (~2:30). |
| 3 | Descent stair | 3:00 | 1 Crawler ambush (20), 1 Cinder Thrower at the bottom (45) | Long dark spiral: the torch matters. Teaches roll and closing distance. |
| 4 | Servants' cellars | 4:30 | 2 Watchmen separated by a door (60), 1 Crawler (20) | Pantries and a loop. First lever: shortcut back to room 3. |
| 5 | Cistern hall | 6:00 | 3 Watchmen on a patrol loop (90), 1 Thrower on the gallery (45); optional Gaoler in a side vault (250 + cache 150) | Biggest room, two levels, water and pillars. Sneak, pull one at a time or fight. **Campfire B** across the hall (~7:00). |
| 6 | Ossuary galleries | 8:00 | 3 Crawlers in alcoves (60), 2 Watchmen (60) | Narrow corridors and a door loop. Lever from B straight to room 8. Sealed sluice gate: hook to zone 2. |
| 7 | Armoury stair | 10:00 | 1 Thrower (45), 2 Watchmen with a Crawler dropping in (80) | Vertical room, spike moment (two at once). Torch tradeoff on the stairs. |
| 8 | Gaoler's gate | 11:00 | **Gaoler** (250), mandatory | Mid-boss guarding the portcullis to the chapel annex; permanent once beaten. **Campfire C** right behind (~11:30). |
| 9 | Chapel approach | 12:00 | 2 Watchmen, 1 Thrower (105) | Undercroft climb toward the rotunda. Last drink, last level. Torch-lit lane to the south arch and the fog door. |
| 10 | Bell rotunda | 15:00 | **Iven** (about 1,600) | Existing arena. Beaten at level 1 by skill; recommended level 7. |

Total on the path: about 22 fodder + 2 Gaolers, roughly 1,300 runes before the optional vault, plus Iven.
Campfires at about 2:30, 7:00 and 11:30. A new player never walks more than about 5 minutes between rest points.

## 3b. Exploration, rewards and puzzles (Reid, Dec 9 night)

Reid: it should feel like exploring deeper, finding things, fighting, and think about navigation and puzzles. Not just a
corridor with enemies. Since there is no new gear, **yes, we add chests and pickups, but none of them is armour or a weapon.**

**Zone 1 is a hub-and-loops map, not a line.** Critical path stays about 15 minutes (rooms 1-10 above), but it is now the
shortest way through a map with three branches, so a full explore is about 25-30 minutes:
- **Hub:** the guardroom (room 2) and campfire A. Three exits: west cellars (room 4 and a wine vault), centre stair and
  cistern (rooms 3, 5), east ossuary and armoury (rooms 6, 7). They all rejoin at the Gaoler's gate (room 8).
- **Landmark navigation:** the bell tower shows through windows and gaps from everywhere, so "up and toward the bell" is
  the goal and the player always knows roughly where they are. Each branch has a different light colour and sound.
- **Shortcuts:** levers and one-way doors link each branch back to a campfire (rooms 4->3, B->8). Opening the first
  shortcut should happen about 5 minutes in.
- **Verticality:** the cistern has two floors and a lower sluice, the armoury stair climbs, the ossuary is below.

**What goes in chests and pickups (in order of how often):**
1. **Rune caches** (small 50-150): a corpse with a glint, a sealed urn. The most common thing, since levels are the
   progression.
2. **Throwables and consumables** (a few per branch): ember jars (fire damage, light a dark room), ward resin (about 20
   s of Guard), a rope-cutter dart for chandeliers. All capped at about 5 carried.
3. **Relic shards** (about 3 per zone, hidden or guarded): collect 3 to raise flask potency one step (40% -> 45% -> 50%).
   This is a permanent reward, a reason to look in corners, and not a stat or gear.
4. **Keys and tools** (one or two per zone): a gate key, a lever handle, a pry bar. They open the shortcuts and vault.
5. **Notes and murals** (a few per zone, no plot required): one or two lines about the Keep and the old watch. This is the
   only place the lore gets used.

**Puzzles (small, 1-2 minutes each, none required to beat a boss):**
- **Torch and dark:** plant the torch on a bracket to open a light-gated door or reveal an illusory wall; the player must
  choose between leaving it for the puzzle or carrying it for the next room.
- **Cistern levers:** raise and lower the water to reach the gallery and the lower sluice (order matters).
- **Breakable shortcuts:** use the destructible system. An illusory wall that breaks when struck, a rope that drops a
  chandelier onto a patrol.
- **Bell rope:** ring it to wake the Gaoler or to open the ossuary shutter.
- **Pressure plates and columns:** topple a chipped column across a gap (reuses 0.32.1 column damage).

**Fights with variety:** patrols you can pull one at a time, ambushes from the ceiling, a trap room once per zone,
an optional elite with the big cache, and an enemy carrying a key. Rewards should be mostly runes, plus one clear
"worth the risk" item per branch.

**Cost note:** chests, urns, levers and plates are cheap Blender props and short code (interactables, a key/inventory
list in the save). The relic shard count and flask potency are the only new stat-adjacent systems.

## 4. Levelling

- **Rune cost** to go from level L to L+1: `100 * 1.2^(L-1)`. So 100, 120, 144, 173, 207, 249 and so on.
  Cumulative to level 6 is 744, to level 8 about 1,300. A clean first pass reaches Iven at level 6-7, and his
  reward carries the player to about level 9. (Later zones raise rune yields faster than the curve climbs, so levels
  keep arriving every few fights.)
- **Starting level is 1 with 4 stats**, each point of a level goes in one stat: **Vigor** (health), **Endurance**
  (stamina), **Might** (sword damage), **Guard** (damage reduction and poise, the old armour job). Roughly +5-6%
  effective survivability or damage per level, so level 6 is about +30%. Skill still beats levels: Iven at level 1
  must stay winnable.
- **Boss tuning holds at the recommended level (Reid, Dec 9, planned, not built).** 0.43.0's numbers (Iven 125 guard,
  officer cuts 5 / opening 7, heavies 10 / 14, Iven's blows 12-52 of 100 HP) were tuned and play-tested at level 1,
  and that is the difficulty Reid wants *at each boss's recommended level*. So each boss is authored against a
  typical build at its recommended level R: his health is scaled up by that build's Might multiplier and his damage
  by the inverse of its Guard and Vigor, so at R the fight feels exactly like 0.43.0 at level 1. Below R the
  officer takes more and deals less, about 5-6% per level from the stats he hasn't bought, plus an extra
  under-level factor (starting point: +4% damage taken and -3% damage dealt per level under R, capped at 8 levels);
  above R the stats make it easier with no extra bonus. Decided (Reid, Dec 9): Iven's recommended level is 7,
  reached about 15 minutes in, as in the room sketch; so his health and damage scale up from 0.43.0 to hold that
  feel at level 7. Build this with the zone-1 rune
  tuning, after the rooms exist, and check it with the bot at R-3, R and R+3.
- Levelling happens only at a campfire. The screen shows current runes, cost, and the stat preview.
- No respec at first. Respec and extra stats are a zone 2+ question.
- **Farming** a campfire loop (zone 1, about 800 runes in 4 minutes) is allowed but pays about one level at the start
  and less later because costs rise 20% a level. That is the intended brake, with no diminishing-returns hack.

## 5. Fodder roster (4 types, all on the shared humanoid skeleton)

All reuse the officer skeleton, mocap locomotion and `collapse.js` deaths, so each type is one body model, one weapon
and about 3 authored attacks (about 20-35 animation-hours total, the same method as `animation-method.md`).

| Type | Role | Size | Attacks | HP (hits) | Runes |
|------|------|------|---------|-----------|-------|
| Watchman (hollowed old watch) | Baseline duel. Sword and shield, readable 2-hit combo | 1.9 m | Slash, overhead, shield bash | 5 light | 30 |
| Crawler | Ambush, fast, low. Teaches the roll | 1.2 m | Lunge, double claw | 3 light | 20 |
| Cinder Thrower | Ranged pressure, lights flare toward the torch | 1.8 m | Lob, point-blank panic swing | 3 light | 45 |
| Gaoler (elite) | Slow brute with a chain-hook; guards the chokepoints | 2.1 m | Heavy overhead, sweep, hook pull | 25 light | 250 |

- Elites and Iven are tuned by the same "hits to kill vs hits to be killed" table. Fodder die in 3-5 light hits and
  deal about 15-25% of the player's level-1 health per hit.
- **Aggro and leash:** hear the sprint, see the torch (the torch increases sight range; a planted torch is a lure).
  Leash about 20 m, then they return and reset.
- **Respawn:** every enemy respawns on rest or on death. Killing a Gaoler is permanent until a new game cycle.
- This pulls "fodder enemies" forward from "much later". Bosses for zones 2+ come after the loop works.

## 6. Death and recovery loop

1. The player dies. All carried runes drop where they fell, in a glowing marker on the **enemy that killed them**.
2. The player respawns at the last campfire. All enemies respawn except the marked one, who keeps the runes and stays
   where it stood (it does not reset and gets no stat bump, only the glow).
3. Killing the marked enemy returns every rune.
4. **Die again before recovery and the runes are gone for good**; the mark clears and the enemy resets.
5. Resting without dying changes nothing. Level-ups spend runes safely, so the habit is: rest, level, then push.
6. **Decided (Reid, Dec 9):** boss deaths drop runes at the arena door, falls and traps at the last safe floor; they are recovered by touch. A second death before recovery still loses them.

## 7. Flasks

- One flask type. Heals a fixed 40% of max health, takes about 1.4 s to drink and the player is slow and open.
- **2 charges at the start, +1 at level 3, 6, 9, 12, 15 and 18** (so 4 at Iven, up to 8). They refill at any campfire.
- Charges cannot be found in the world. Levels are the only source, so levelling is how the player stays alive too.
- Needs one new animation (drink, with the torch hand), a flask model (Blender), and a charge readout.
- No flask refill from kills. An enemy room with no campfire shortly after is a pressure test, not a waste.

## 8. Risks and scope

**Engine today:** one chapel world, one fight at a time, `checkpoint.js` reset only, no save, no generic enemy AI
(`bellkeeper.js` is bespoke), no UI beyond the HUD.

**New systems, in build order:**
1. Runes, levelling screen, campfire rest, flask, respawn, drop-on-death and recovery marker, save to
   `localStorage`. Built on the existing chapel plus one test Watchman. This is the first thread.
2. Generic enemy framework: states (idle, patrol, aggro, attack, stagger, leash), health bar, poise, rune drop, respawn.
3. Room streaming: rooms as units, keep the current and two neighbours resident, drop the rest.
4. Rooms 1-3 greybox, then kit and bake for each.

**Perf budget (Reid's M2, Balanced):** the chapel alone is about 140 draws and 370k tris a frame, with the two
characters already about 95k tris. So:
- Fodder 12-15k tris each, max 3 awake, shared skeleton and one material set per type.
- One torch shadow caster (6 faces) only; everything else is baked light and unshadowed emissives.
- Lightmaps are 2048 per room (about 16 MB on the GPU), so cap 3 resident rooms at about 50 MB.
- Sleeping enemies are not animated or drawn when out of the resident rooms.

**Art budget:** the stone kit and `dressing_build.py` carry the rooms; each room is about 1-2 build hours plus a
bake of about 10 minutes. About 10 rooms is realistic for zone 1, with kit reuse. **Rodin (about 60 jobs, Low tier only):**
zone 1 uses about 8: 4 enemy bodies (Watchman, Crawler, Thrower, Gaoler), campfire if it needs sculpting, 2-3 hero props.
Reid: Rodin is only for complex pieces needing exceptional detail; the flask and similar simple props are built in Blender.
The Hyper3D cloud block may need a new access request. That leaves about 50 for bosses and arenas. Reid finds Rodin by hand tedious, and the cloud could not
reach Hyper3D, so Blender builds are preferred for anything architectural.

**Length plan:** 8 equal segments of about 15 minutes first pass (20-25 with deaths) is about 3-4 hours. The rest of
5-6 hours comes from: (1) optional branches and vaults in every zone, about 20% extra; (2) non-linear zones from
zone 2 on, with loops and shortcuts so the player revisits; (3) bosses that kill people several times. Rooms cost
the same per minute whether they are zone 1 or 6, so the cost is about 80 rooms in total at 10 rooms a segment.
That is the real scope risk: it is a lot of Blender room-building, and kit reuse and a room template are what
keep it affordable. If time runs short, shrink segments equally rather than dropping the later ones.

**Dependencies:** a parallel thread is building Iven's 3-hit punish and shockwave, then the damage rebalance, agility
pass and move-choice AI. Rune rewards and the "recommended level" should be re-checked after that rebalance.

## 9. Decided and open

Decided (Reid, Dec 9): four stats are right; runes recoverable by touch after boss, fall or trap deaths; first campfire early but not
immediately; no fuel mechanic; equal-length boss segments; Rodin only for exceptional pieces, Blender for the rest.
Open: none blocking. Next is approval of this doc, then the systems vertical slice.
