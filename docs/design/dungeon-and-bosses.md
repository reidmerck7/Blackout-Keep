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
About 8-10 minutes of crawling between arenas, shorter where it helps.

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

## 2. Pacing target

- **First-time player, no skips: 8-10 minutes from the first step to the fog door.** That includes about 4 minutes of
  fighting, 2 of travel, 2-4 of looking around, learning and one or two deaths.
- **Practised run: about 3 minutes** (shortcuts open, enemies avoided; sprint is 3.9 m/s, so roughly 450-500 m of path).
- **Run-back rule:** from the last campfire to the boss door is 45-60 s at sprint with at most 2 enemies, and a
  shortcut after the first death or two. A boss death must cost about a minute, not five.
- **Max 3 enemies awake near the player, usually 1.** The combat is built as duels (duel camera, lock-on, arena
  fill light), so rooms hand the player one enemy at a time; two at once is a spike, three is a trap room, once per zone.
- Fight length: fodder 12-20 s, elites 45-70 s.

## 3. Room-by-room sketch (zone 1, "The Gatehouse Descent")

Times are the first-time target at arrival. Rooms are 2 m kit modules; each is its own streamed unit (section 8).

| # | Room | Time | Enemies (runes) | Teaches / notes |
|---|------|------|-----------------|-----------------|
| 1 | Gatehouse landing | 0:00 | none | Start, torch lit. Walk, sprint, lock-on-free look. One lootable corpse gives the first flask charge. Breakables. |
| 2 | Guardroom | 0:45 | 1 Watchman (30) | The first duel: light vs heavy, dodge. Door ahead is locked, opens from this side later. **Campfire A** at the far end (~1:45). |
| 3 | Descent stair | 2:00 | 1 Crawler ambush (20), 1 Cinder Thrower at the bottom (45) | Long dark spiral: the torch matters. Crawler drops from the ceiling; thrower teaches closing distance and the roll. |
| 4 | Cistern hall | 3:00 | 3 Watchmen on a patrol loop (90), 1 Thrower on the gallery (45); optional Gaoler in a side vault (250 + cache 150) | Biggest room, two levels, water and pillars. Reads wide so the player chooses: sneak, pull one at a time, or fight. Lever opens a shortcut back to room 3. **Campfire B** across the hall (~5:00). |
| 5 | Ossuary galleries | 5:00 | 3 Crawlers in alcoves (60), 1 Watchman (30) | Narrow corridors, a door loop. A lever opens a short route from B straight to room 6. A sealed sluice gate here is the hook to zone 2. |
| 6 | Gaoler's gate | 6:30 | **Gaoler** (250), mandatory | Mid-boss. He guards the portcullis to the chapel annex; beating him opens it for good. **Campfire C** right behind (~7:30). |
| 7 | Chapel approach | 7:30 | 2 Watchmen, 1 Thrower (105) | Climb through the undercroft toward the bell rotunda. Last drink, last chance to level. Torch-lit lane to the south arch, then the fog door. |
| 8 | Bell rotunda | 8:30+ | **Iven** (about 1,200) | Existing arena. Beaten at level 1 by skill; recommended level 6. |

Total on the path: about 15 fodder + 2 Gaolers = roughly 800 runes before the optional vault, plus Iven.
Campfire spacing: A at about 1:45, B at about 5:00, C at about 7:30, so no more than about 3 minutes of walking
between rest points and a full flask supply at each.

## 4. Levelling

- **Rune cost** to go from level L to L+1: `100 * 1.2^(L-1)`. So 100, 120, 144, 173, 207, 249 and so on.
  Cumulative to level 6 is 744, to level 8 about 1,300. A clean first pass reaches Iven at level 5-6, and his
  reward carries the player to about level 8. (Later zones raise rune yields faster than the curve climbs, so levels
  keep arriving every few fights.)
- **Starting level is 1 with 4 stats**, each point of a level goes in one stat: **Vigor** (health), **Endurance**
  (stamina), **Might** (sword damage), **Guard** (damage reduction and poise, the old armour job). Roughly +5-6%
  effective survivability or damage per level, so level 6 is about +30%. Skill still beats levels: Iven at level 1
  must stay winnable.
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
- Needs one new animation (drink, with the torch hand), a flask model (one Rodin job or a Blender build), and a charge readout.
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
bake of about 10 minutes. About 8 rooms is realistic for zone 1, with kit reuse. **Rodin (about 60 jobs, Low tier only):**
zone 1 uses about 10: 4 enemy bodies (Watchman, Crawler, Thrower, Gaoler), campfire, flask, Gaoler's weapon,
2 hero props. That leaves about 50 for bosses and arenas. Reid finds Rodin by hand tedious, and the cloud could not
reach Hyper3D, so Blender builds are preferred for anything architectural.

**Length risk:** 5-6 hours of game from six areas at about 10 minutes each is about 1 hour of first-pass crawl.
It only reaches the target if later zones are bigger and non-linear (20-30 minutes each) and deaths, farming and
exploration fill the rest. Zone 1 is intentionally the shortest. With 8 bosses at about 8-10 minutes between arenas, a first pass is roughly 65-80 minutes of crawl plus fights and deaths; Reid says gaps can shrink but the hours still have to come from bigger zones, optional vaults and the death loop. This is the biggest open scope question.

**Dependencies:** a parallel thread is building Iven's 3-hit punish and shockwave, then the damage rebalance, agility
pass and move-choice AI. Rune rewards and the "recommended level" should be re-checked after that rebalance.

## 9. Open questions (defaults chosen; the card asks the biggest)

1. ~~Boss deaths, falls and traps~~ decided: recoverable by touch (section 6).
2. Do the four stats feel right, or should Guard be folded into Vigor?
3. Is zone 1 allowed to be the shortest zone, with later zones 20-30 minutes?
4. Is the first campfire given at 1:45 or right at the start?
5. Do campfires repair the torch/fuel? (Not decided; light is a strategic resource but fuel is not a mechanic yet.)
