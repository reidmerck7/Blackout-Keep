# Blackout Keep · Handoff for a new chat

Everything a fresh Claude chat needs to continue the project without the old conversation.
Start a thread with `tools/start.sh` (main build, unmerged review branches, newest changelog entry), then read
`docs/STATUS.md`. Read the rest of this file only for the sections the task needs. Updated Dec 8, 2026 (0.21.1).

## The project in one paragraph

Blackout Keep is a third-person souls-like dungeon crawler in Three.js (r160) that runs in desktop Chrome.
Combat should feel like Elden Ring: committed swings, a dodge roll with invulnerability, stamina, lock-on, big
bosses learned by watching them. The player is a watch officer carrying a torch; light is a strategic resource
(plant the torch to free the sword hand for two-handed heavies). The lore gives the world texture but is not a
plot to follow. Target: 5-6 hours, 6 areas, 8 bosses of rising difficulty; Iven, the 2.25 m bell-keeper of
the chapel (a head over the officer), is the tutorial boss. Current sprint (winter break): the first hour, built to a high bar.

## People and roles

- **Reid** (director): approves plans and merges. On a Mac with Chrome. Prefers preview links over downloads.
  Says "merge it" to approve. Wants plans before big implementations ("plan, get approval, then implement").
- **Claude** (lead): designs and builds everything, pushes review branches, posts preview links.
- **GPT-6.2 Astra** (contractor, free on Reid's school account): references, concept/layout art, critiques.
  Reid never talks to Astra himself: Claude writes the brief, Reid pastes it and uploads the result (see
  "Token budget and Astra"). Astra's notes are suggestions, not instructions.
- Claude POSTs a short note to Reid's Discord webhook when a turn is done or needs him. The URL is in the
  Claude project instructions; never store it in the repo.

## Workflow rules

- Repo: `github.com/reidmerck7/Blackout-Keep` (public). GitHub Pages serves `main`:
  https://reidmerck7.github.io/Blackout-Keep/
- Work on a review branch (`review/<topic>-<version>`), bump the version on the title screen
  (`src/ui/shell.html`, "Build x.y.z") for every build, add a CHANGELOG entry, update STATUS, commit, push,
  and give Reid `https://raw.githack.com/reidmerck7/Blackout-Keep/<commit>/index.html`.
- Reid approves; then fast-forward `main` to the branch and push.
- `python3 build.py` regenerates `index.html` (script tags from `src/load-order.json`) and a standalone
  `../Blackout-Keep-Motion.html` with assets embedded. Assets must be listed in `assets/catalog.json`.
- Code style: classic scripts sharing globals (`T = THREE`), no modules. New script → add to load-order.json.
- Commit messages end with the Co-Authored-By / Claude-Session lines the harness gives.

## Setting up a fresh workspace

1. Attach the repo (add_repo reidmerck7/Blackout-Keep with push access) and clone it to
   `/home/claude/blackout-keep` (`git clone --depth 1`; add `--filter=blob:none --sparse` and
   `git sparse-checkout set docs src tools` when the task doesn't touch assets or production).
2. `pip install --break-system-packages bpy playwright pillow numpy opencv-python-headless trimesh xatlas`
   (Blender 5.x as a Python module; run Blender scripts as `python3 -I script.py`).
3. Chrome for headless checks: `/usr/bin/google-chrome` with `--use-angle=swiftshader --enable-unsafe-swiftshader`.
4. Serve the repo: `cd /home/claude/blackout-keep && nohup python3 -m http.server 8000 &` (servers die between
   turns; restart before each check). Pages need ~9-12 s to load all assets in headless Chrome.
5. Files that live only in the old workspace are gone: anything under `/home/claude/models`, `/home/claude/tex`,
   uploads. Everything needed to rebuild is in the repo (see Pipelines), except the Rodin officer files (below).

## Architecture (where things are)

- `src/core/` session state, `simulation.js` (update loop: movement, roll, attacks, stamina, lock-on).
- Systems (0.40.0): `src/gameplay/progress.js` (runes, levels, stats, flasks, rune drop, save),
  `src/gameplay/rest.js` (campfire transition screen, level-up menu, respawn), `src/world/campfire.js`,
  `src/animation/officer-rest.js` (seated on the log with readjustments, drinking a flask).
- Zone 1 enemies (0.47.0): `src/combat/foes.js` (brain, hits both ways, lock-on via `lockTarget()`, pots), `src/characters/foe-bodies.js`
  (hollow.glb clones on the shared skeleton, gear), `src/animation/foe-anim.js` (poses). `injure(amount, type, from)`.
- `src/combat/` `sword.js` (swing, resolveHit), `officer-moves.js` (authored attacks with hit / chain / dodge /
  move-cancel markers), `bellkeeper.js` (Iven's AI: eight moves since 0.18.0, circling/giving ground since 0.17.0, move choice by distance, variable wind-ups, chains, flurry
  punish, grate catch, phase two), `iven-moves.js` (Iven's authored moves), `iven-clapper.js` (clapper + verlet chain). `iven-skyfall.js` (Falling sky leap), `iven-punish.js` (3-hit answer: shockwave knockdown, 0.37.0).
- `src/animation/` `officer-anim.js` (mocap locomotion blending, phase matching, lean/turn, stairs, carry),
  `officer-attack.js` (attack pose solver: hand path IK, blade/edge orientation, planted feet, root motion),
  `dive-roll.js` (phased dive roll with floor fitting), `iven-anim.js` (Iven walk/ready/moves/turn steps/coat),
  `inertialize.js` (inertialized transitions + `lagJoint` secondary motion), `rig-pose.js` and `pose-layers.js`
  (shared/older pose code still used for cutscenes and the seated Iven).
- `src/characters/` `officer-model.js` (`bindRiggedModel`: control joints `officer-<name>` with identity rest,
  arms converted from A-pose to down), `iven-model.js` (Iven model, coat spring chains, yoke hoop anchor).
- `src/world/` chapel layout (`chapel-architecture.js`, collision in `obstacles`/`floorHeight`), `chapel-model.js`
  (Blender-built shell + kit materials + lightmap/grime shader), `chapel-atmosphere.js` (moon shafts, dust,
  drips, fog, rope sway), `chapel-hero-props.js` (Rodin/Blender prop loader), `chapel-dressing.js` (set dressing from
  `dressing_build.py`: static node + generated `chapel-dressing-layout.js` for banners, chains, breakables), `chapel-fight-light.js` (duel
  lighting; the torch is for exploration, arenas light themselves).
- `src/audio/score.js` music director (rest = chapel theme on title/pause, explore "Undercroft", boss "The
  Bellkeeper" + phase-two stem). Scores are code: `production/score.py` (theme) and `production/score_tracks.py`.
- `src/animation/collapse.js` deaths and knockouts: a point ragdoll on the shared skeleton with staged muscle
  tone, joint limits, floor contact and dropped props; scripts `death` (officer) and `knockout` (Iven).
  Scenes use `collapseStart / collapseRest / collapseRelease`. Check with `tools/review/collapse_sheet.py`.
- `chapel-fight-light.js` tunables live in `arenaTune` (ambient fill, soft moon, braziers, fighter fill + rim;
  Balanced torch-shadow throttling and automatic quality step-down). Lighting is approved: don't change it.
- `src/cinematics/chapel-scenes.js` cutscenes (review, rope, fall, ending).
- `src/render/perf.js` (0.31.0): shader warm-up after the probe, tiny props out of shadow passes, F3 / `?perf`
  readout (fps, frame ms, draws and tris of the whole frame; `renderer.info.autoReset` is off and reset per frame).
  The moonlight shafts draw at half resolution in `shaftsRender` (chapel-atmosphere.js, layer 7, called from
  `renderFrame`). `tools/review/perf_probe.py` prints each setting's draws/tris/timing and what each part costs.
- `tools/review/` headless checks: `check_roll.py`, `check_transitions.py`, `attack_sheet.py`, `attack_gif.py`,
  `attack_frames.py`, `iven_sheet.py`, `duel_gif.py`, `playtest_bot.py` (bot plays Iven; numbers compare builds).

Conventions: model faces +Z, x is the character's left, y up. Officer: `arms[0]` torch (left, s=+1),
`arms[1]` sword (right, s=-1), `legs[0]` right. Iven: `arms[0]` right, `arms[1]` left (lead hand on the clapper).

## Environment direction (Dec 8)

Reid: characters and combat are at souls quality, the environment looked like a Roblox set. Plan approved: quick
win (textures, surface pass, decals, haze; 0.20.0) → reusable modular stone kit for the whole dungeon → hero
props (Astra sheets; Blender-built where possible, Rodin only for sculpted pieces) → set dressing. Lighting is
not to be changed. Cloud sessions may not reach Poly Haven or Hyper3D; Reid can upload downloads to the thread.
Since 0.23.0 the chapel is the bell rotunda (Astra's layout, project files arena/): ring centre at game (0, -5.6),
`ringAt(X, Y)` turns plan metres into game space and `arenaClamp()` keeps bodies and cameras inside the ring or
the entrance lane (both in `chapel-architecture.js`). The Blender shell (`chapel_build.py`) builds the ring from
40 stone-kit panels with `local_uv`; the moon falls through the oculus.

## Pipelines (all in `production/`)

- **Characters** (`characters/officer/rodin`, `characters/iven/rodin`): concept turnaround (Astra) → Rodin
  (paid; source zips live in the Claude project files) → `*_bake.py` → `*_rig.py` (fit the shared skeleton,
  heat weights + rules, export glb) → `*_posetest.py`. The old Hunyuan models and scripts were removed in 0.14.2.
  Until its glb loads a character is an invisible joint frame (`figure-rig.js`); there is no stand-in model.
- **Motion** (`motion/officer`): CMU mocap BVH → `retarget.py` / `build_clips.py` → `src/animation/officer-clips.js`.
- **Environments** (`environments/chapel`, README there): layers 1 layout (from the game's code), 2 kit
  (`chapel_build.py`), 3 materials (8 CC0 Poly Haven sets in `assets/chapel/kit`), 4 props (`chapel_props.py`; set dressing in `production/props/chapel/dressing_build.py`),
  5 baked light (`chapel_bake.py`, Cycles, ~5 min, writes `chapel-light.png`: RGB bounce, A grime),
  6 atmosphere (in game code). Run build → props → bake.
- **Zone 1 rooms** (`environments/zone1`): `zone1_layout.py` (Astra tables → greybox + art tables: vaults, wall
  runs, openings, fixtures, props, `ZONE1.staging` entrance rows; rerun after layout edits) → `zone1_build.py`
  (one Blender process per room; stone-kit walls/vaults/stairs/spiral tower + `zone1_props.py`) → `zone1_bake.py`
  (Cycles light/AO/grime per room → `assets/zone1/r<N>.glb` + `r<N>-light.webp`, gltfpack-quantized);
  `zone1_mech.py` → `mech.glb` (doors, portcullis, coffin lid, rail; moved at runtime, not baked). Runtime:
  `src/world/zone-model.js` (streaming, shared shader, sconce light pool, room/foe culling; tune `ZONE_ART_TUNE`).
  Checks: `tools/review/zone_route.py`, `zone_art.py` (draws/tris per spot), `zone_leak.py` (ray leak check).
  Breakables (0.54.0): `zone1_breakables.py` (kit -> breakables.glb) and `zone1_break_place.py` (after
  zone1_layout.py; writes `src/world/zone1-breakables-layout.js`); runtime `src/world/zone-breakables.js`.

## The Rodin officer

Officer model from Reid's Rodin generation (source files stay with Reid / Claude project files): decimated to
45k, xatlas UVs, 2K PBR bake, shared skeleton, heat weights, skirt/capelet spring chains (`springChains`).
Pipeline: `production/characters/officer/rodin/README.md`. Glint/bloom in `src/render/glint.js` (off on Low).
Finger bones and grips: `officer-hands.js`. Planned later: unarmored base body + removable armor slots
(`docs/design/armor-and-equipment.md`).

## Rodin Iven (0.12.x)

Iven is rebuilt from Reid's Rodin model (source zip in the Claude project files; pipeline in
`production/characters/iven/rodin`, README there). The model is 2.05 m in its own frame (old proportions, so
authored moves fit) and the game scales his rig by `IVEN_SIZE` (2.25 / 1.9): anything authored in his frame
scales with it, world-space numbers about him multiply by `IVEN_SIZE` (iven-anim, bellkeeper, collision,
sword reach). The clapper is `assets/props/clapper.glb` from `production/props/clapper/clapper_build.py`,
scaled the same (`CLAPPER.k`). Seated Iven uses `ivenSit` (chapel-scenes.js: hips on the bench by IK).

## The shield (0.14.0)

`src/combat/shield.js` (state: shieldOut, shieldAct, guarding, blockHit from injure) and
`src/animation/officer-shield.js` (proxy model, mounts on back/forearm, brace/carry/hit/break/draw layers).
Check with `tools/review/shield_check.py`. Reid's Rodin shield replaces the proxy (brief: project files shield/).

## Enemy animation method (Reid, Dec 16: "it worked super well", use it for every enemy)
How the Gaoler went from "sliding, buttery, glued arms, like a dance" to "looks great" (0.53.0-0.53.4). Do these, in order, for any enemy or boss animation work:
1. Measure before changing numbers. `tools/review/gaoler_motion.py` gives twist, peak fist and weapon speed, snap, body-before-weapon lead, arms-off-body distance and one-frame pops. `tools/review/foe_sheet.py` with `MOVES=`, `AT=`, `CAM=front|back|threeq` and `UP=` frame-steps a move. Look at the frames yourself.
2. Strikes speed up into contact. Keys take a curve (`foeCurve`: "in" speeds up into the key, "out" snaps off and settles, "lin" carries through at speed). A wind-up loads ("out"), holds, then the blow is "in" to contact, "lin" across it, and "out" into a hard follow-through. A long reach back and a short swipe (about 0.2-0.3 s) is what reads as weight.
3. The body throws the weapon. Hips fire first, then the trunk, then the arm (per-type spring and lag: `FOE_SPRING_T`, `FOE_LAG_T`, `FOE_HAND_LAG`). The trunk turns toward where the fist is going (`gaolerBodyLead`). Legs drive low-to-high blows (`by` rises).
4. Chained or flung weapons follow the hand. They don't run on their own script: use an angular spring off the fist's bearing that trails while the body drives, whips past when it stops, and sags when slow (`gaolerSwingHook`), with a speed cap.
5. The free hand hangs at the side and swings with momentum. Use a pendulum at the shoulder driven by surges, stops, turns and spins (`gaolerOffArm`). Never park it on the belly.
6. Human joint limits are applied last: swing and twist per joint (`GAOLER_ROM`), kept continuous with the last frame, plus a joint speed cap (arms 1300, legs 1000, trunk 700 deg/s) so an IK flip is a quick turn, not a pop. Check with `tools/review/gaoler_joints.py` (0 frames out of range).
7. No pops between moves. A chained move's fist starts where the last one ended (foe-hands.js `arm.last`), and a weapon changing between hung, held and thrown eases over about 0.16 s.
8. Recheck everything after each pass: a frame sheet of every move, foe_hits reach (set AI ranges to the measured reach), foe_feet (no slide over 3 cm), and foes.py duels.
The Gaoler code is src/combat/foe-gaoler-motion.js (moves retimed in foe-gaoler-retime.js). The fodder uses the same functions through `FOE_MOTION` per type in src/combat/foe-motion.js (0.55.2-0.55.3). Feet: joint limits run BEFORE the leg IK and arms after the arm IK (`gaolerLimits(f, dt, "body"|"arms")`), knees use `legHinge` aimed along the foot, and the Crawler plants hands and feet in `foeCrawlFeet`. Check legs and arms with `tools/review/foe_limbs.py` (TYPE=G|W|T) and strike motion with `tools/review/foe_motion.py`.

## Decisions log (keep honouring these)

See STATUS "Decisions". Additions: environments in Blender layers with CC0 textures; combat move speed 3.05 /
sprint 3.9; grate catch 2.5 s; Iven phase two below half guard; paid 3D tool for hero assets (Rodin), Tripo or
Meshy later for volume work, no annual plans yet.

## Token budget and Astra (Reid approved Dec 8)

Reid's limits: at most 2 threads at once, one thread per feature. What costs the most is context carried
step after step, so:
- **Threads**: one feature per thread, ended at merge. After about two revision rounds, write a short handoff
  note in STATUS and continue in a fresh thread. Big jobs (design, animation, new systems) on Opus; merges,
  doc updates and number tweaks can run on Sonnet.
- **Images**: Claude views at most one image itself per build (the final check). Multi-frame sheets,
  before/afters and iteration loops go to a small helper subagent (Haiku/Sonnet) that views them and returns
  a few lines of verdict and numbers. Reid's preview link is the visual sign-off. No GIFs for Claude's eyes.
- **Numbers over pictures**: use the `tools/review` checks; print a summary plus failures only. Blender
  builds/bakes log to a file in the background; read the tail, check back with one short sleep.
- **Reading**: `tools/start.sh` at startup; read the part of a file you need (grep/sed), never the whole
  CHANGELOG; don't paste big outputs into chat.
- **Frame-stepping goes to Astra** (Reid, Dec 9; trial passed on the agility pass): every thread sends reference
  frame-stepping to Astra instead of doing it itself, unrationed. YouTube is blocked in cloud containers. Brief
  format: project files agility/astra-agility-brief.md (clips + timecodes, times from t = 0, distances in body
  heights, one labelled contact sheet per clip, say what can't be measured). Ask for front/top views or ER rig
  tracks for twist, crops >= 60% of frame height. Grade: times in order, jump height vs airtime, sheet labels
  match tables, numbers fit earlier measurements; view one sheet yourself.
- **Astra relay** (Reid never talks to Astra directly): Astra does research and design inputs (Elden Ring
  references written up as text, concept/layout art, turnarounds, critiques). Claude writes the brief to
  project files `<topic>/astra-<name>-brief.md` and gives Reid one paste-ready block (and says what to
  upload with it). Reid pastes it and uploads Astra's answer to the thread. Claude checks the result against
  the brief and either confirms it or writes the exact re-render request to paste. Briefs carry the hard
  numbers (sizes, reach, camera, entrances, lighting rules) so the output can be built without guessing.
- **Not outsourced**: code and repo edits (Astra has no repo access), per-iteration render checks (too slow
  through Reid), small lookups (a grep is cheaper than a cold helper). Possible later: a ChatGPT agent
  (Reid has access) playtesting a preview link in its own browser and returning a written bug report.

- **Animation method:** `docs/design/animation-method.md` — how the strafe was built (frame-stepped ER reference, layers over mocap, jitter numbers, `tools/review/strafe_dirs.py`). Use it for attacks and the shield.
