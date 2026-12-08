# Blackout Keep · Handoff for a new chat

Everything a fresh Claude chat needs to continue the project without the old conversation.
Read this, then `docs/STATUS.md`, then `docs/CHANGELOG.md` (newest first). Written Dec 7, 2026, at build 0.9.0; updated for 0.10.0 (Rodin officer).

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
- **GPT-6.2 Astra** (contractor, through Reid, free on his school account): concept art and outside reviews.
  Its playtest notes are suggestions, not instructions.
- Reid asked Claude to POST a short message to his Discord webhook when a turn is done or needs his input.
  The URL is in the old chat; ask Reid for it again rather than storing it in the repo.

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
   `/home/claude/blackout-keep`.
2. `pip install --break-system-packages bpy playwright pillow numpy opencv-python-headless trimesh xatlas`
   (Blender 5.x as a Python module; run Blender scripts as `python3 -I script.py`).
3. Chrome for headless checks: `/usr/bin/google-chrome` with `--use-angle=swiftshader --enable-unsafe-swiftshader`.
4. Serve the repo: `cd /home/claude/blackout-keep && nohup python3 -m http.server 8000 &` (servers die between
   turns; restart before each check). Pages need ~9-12 s to load all assets in headless Chrome.
5. Files that live only in the old workspace are gone: anything under `/home/claude/models`, `/home/claude/tex`,
   uploads. Everything needed to rebuild is in the repo (see Pipelines), except the Rodin officer files (below).

## Architecture (where things are)

- `src/core/` session state, `simulation.js` (update loop: movement, roll, attacks, stamina, lock-on).
- `src/combat/` `sword.js` (swing, resolveHit), `officer-moves.js` (authored attacks with hit / chain / dodge /
  move-cancel markers), `bellkeeper.js` (Iven's AI: eight moves since 0.18.0, circling/giving ground since 0.17.0, move choice by distance, variable wind-ups, chains, flurry
  punish, grate catch, phase two), `iven-moves.js` (Iven's authored moves), `iven-clapper.js` (clapper + verlet chain).
- `src/animation/` `officer-anim.js` (mocap locomotion blending, phase matching, lean/turn, stairs, carry),
  `officer-attack.js` (attack pose solver: hand path IK, blade/edge orientation, planted feet, root motion),
  `dive-roll.js` (phased dive roll with floor fitting), `iven-anim.js` (Iven walk/ready/moves/turn steps/coat),
  `inertialize.js` (inertialized transitions + `lagJoint` secondary motion), `rig-pose.js` and `pose-layers.js`
  (shared/older pose code still used for cutscenes and the seated Iven).
- `src/characters/` `officer-model.js` (`bindRiggedModel`: control joints `officer-<name>` with identity rest,
  arms converted from A-pose to down), `iven-model.js` (Iven model, coat spring chains, yoke hoop anchor).
- `src/world/` chapel layout (`chapel-architecture.js`, collision in `obstacles`/`floorHeight`), `chapel-model.js`
  (Blender-built shell + kit materials + lightmap/grime shader), `chapel-atmosphere.js` (moon shafts, dust,
  drips, fog, rope sway), `chapel-fight-light.js` (duel lighting: sconce flare, braziers, moon key + shadows,
  rim on the fighters; the torch is for exploration, arenas light themselves).
- `src/animation/collapse.js` deaths and knockouts: a point ragdoll on the shared skeleton with staged muscle
  tone, joint limits, floor contact and dropped props; scripts `death` (officer) and `knockout` (Iven).
  Scenes use `collapseStart / collapseRest / collapseRelease`. Check with `tools/review/collapse_sheet.py`.
  drips, fog, rope sway), `chapel-fight-light.js` (room light, tunables in `arenaTune`: ambient fill, soft
  moon with faint shadows, braziers, fill + rim on the fighters, no flare-up in fights; Balanced
  torch-shadow throttling and automatic quality step-down).
- `src/cinematics/chapel-scenes.js` cutscenes (review, rope, fall, ending).
- `tools/review/` headless checks: `check_roll.py`, `check_transitions.py`, `attack_sheet.py`, `attack_gif.py`,
  `attack_frames.py`, `iven_sheet.py`, `duel_gif.py`, `playtest_bot.py` (bot plays Iven; numbers compare builds).

Conventions: model faces +Z, x is the character's left, y up. Officer: `arms[0]` torch (left, s=+1),
`arms[1]` sword (right, s=-1), `legs[0]` right. Iven: `arms[0]` right, `arms[1]` left (lead hand on the clapper).

## Environment direction (Dec 8)

Reid: characters and combat are at souls quality, the environment looked like a Roblox set. Plan approved: quick
win (textures, surface pass, decals, haze; 0.20.0) → reusable modular stone kit for the whole dungeon → hero
props (Astra sheets; Blender-built where possible, Rodin only for sculpted pieces) → set dressing. Lighting is
not to be changed. Cloud sessions may not reach Poly Haven or Hyper3D; Reid can upload downloads to the thread.

## Pipelines (all in `production/`)

- **Characters** (`characters/officer/rodin`, `characters/iven/rodin`): concept turnaround (Astra) → Rodin
  (paid; source zips live in the Claude project files) → `*_bake.py` → `*_rig.py` (fit the shared skeleton,
  heat weights + rules, export glb) → `*_posetest.py`. The old Hunyuan models and scripts were removed in 0.14.2.
  Until its glb loads a character is an invisible joint frame (`figure-rig.js`); there is no stand-in model.
- **Motion** (`motion/officer`): CMU mocap BVH → `retarget.py` / `build_clips.py` → `src/animation/officer-clips.js`.
- **Environments** (`environments/chapel`, README there): layers 1 layout (from the game's code), 2 kit
  (`chapel_build.py`), 3 materials (8 CC0 Poly Haven sets in `assets/chapel/kit`), 4 props (`chapel_props.py`),
  5 baked light (`chapel_bake.py`, Cycles, ~5 min, writes `chapel-light.png`: RGB bounce, A grime),
  6 atmosphere (in game code). Run build → props → bake.

## Where things stand (0.9.0, on main)

Done and approved: officer model, mocap locomotion, dive roll, sword, Elden-Ring-paced attacks (3-hit combo +
torch-planted heavy), Iven model + clapper + five moves + new AI and phase two, the chapel rebuilt in Blender
with props, baked light and atmosphere, faster combat movement (3.05 m/s locked on), inertialized transitions,
planted feet, walking out of swings, Iven's turn steps, head lag. Reid: "motion feels great".

## The Rodin officer (0.10.0, review branch `review/rodin-officer-0100`)

Reid bought Rodin (Hyper3D) Creator ($1 first month, then $30; he may switch to the $15 Education plan with
his Clemson email) and generated the officer (~1M triangles, one connected mesh, 1.906 m, faces -Y). Source
files stay with Reid (`base_basic_pbr.glb` is the one used; also `base_basic_shaded.glb`, `base.glb`, `base.obj`).
Done in 0.10.0: decimated to 45k, xatlas UVs, colour / metal-rough / normal / AO baked at 2K, shared skeleton
re-fitted, heat weights plus rules, skirt and capelet spring chains (`springChains`, shared with Iven),
full PBR in game. Pipeline and notes: `production/characters/officer/rodin/README.md`.
Done in 0.11.0: glint pass (`src/render/glint.js`: chapel reflection probe as the environment, bloom on the
finished frame via `vendor/postprocessing.js`, steel wear on roughness; bloom off on Low quality). Motion:
foot lock (`officerFootLock`), clean loop seams in the clip builder, continuous blade edge and forearm twist,
whole-body commit (`officerCommit`), locked-on footwork (`officerStrafe`), torch plant action
(`torchAct` / `officerTorchAct`), Iven's hit reactions (`ivenReact`) and rising (`ivenRise`).
Later: an unarmored base body and removable armor slots (head, chest, arms, legs, cloak), per that doc.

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

## Next priorities after the Rodin officer (1, 3, 4, 5 done in 0.11-0.12)

From Astra's 0.9.0 playtest (good notes; Claude agrees). 1-4 done in 0.11.0 (attacks that start from the
boot carrying the weight still slide the planted foot; next pass):
1. **Hit reactions**: line the blade pass up with the reaction; guarded hit → Iven braces, the officer's blade
   kicks aside; hit during recovery → his near shoulder buckles, the yoke tips, a boot catches him.
2. **Combat sidesteps and backstep** for the officer (dedicated strafe/back motion instead of the forward
   cycle turned sideways), and attacks that start from the boot carrying the weight.
3. **Iven rising from the bench** (review cutscene): stillness at the knock, hand lingers on the pipe, boot
   drawn under, weight shift, push up, first step begins while straightening.
4. **Torch plant as a contact**: lower, touch stone, release; the freed hand goes straight to the grip.
5. Frame and hold the **wrist catch** in the rope confrontation so both hands read.
6. Getting hit interrupts an attack. Then the next area and boss.
Reference exchange to polish end to end: circle Iven, plant the torch, two-handed hit in his recovery, step away.

## Decisions log (keep honouring these)

See STATUS "Decisions". Additions: environments in Blender layers with CC0 textures; combat move speed 3.05 /
sprint 3.9; grate catch 2.5 s; Iven phase two below half guard; paid 3D tool for hero assets (Rodin), Tripo or
Meshy later for volume work, no annual plans yet.

## Keeping costs down (Reid's request)

- Start a new chat per task inside the Claude project; this file and STATUS are the memory.
- Headless renders and GIFs are expensive to look at; prefer the numeric checks, and view one image per
  question. Don't re-read large files; read the part needed.
- Long Blender bakes run in the background; check back with a short sleep instead of polling.
- Update STATUS and this file at the end of every session.

- **Animation method:** `docs/design/animation-method.md` — how the strafe was built (frame-stepped ER reference, layers over mocap, jitter numbers, `tools/review/strafe_dirs.py`). Use it for attacks and the shield.
