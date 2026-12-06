# Blackout Keep · The Chapel Watch

Open **Blackout-Keep-Motion.html** in desktop Chrome to play offline. The editable project in this folder produces that file.

## Try the walk

Enter the keep, walk down the stairs with W, and watch a fixed point on the far wall. At the bottom, press V and hold W to watch the knight in profile. Release W and wait six seconds to see the knight settle and check the torch. Press V again to restore the follow camera.

Approach the hanging loop near the chapel bench and press E. Listen for the length of chain that Iven pays out. His guard is vulnerable during recovery. A loss returns you to the chapel checkpoint.

| Input | Action |
| --- | --- |
| W A S D | Move |
| Mouse or left/right arrows | Look around during free exploration |
| V | Toggle the walking profile during exploration |
| Q | Toggle focus on Iven in the duel |
| Left click or J | Quick cut |
| Right click or K | Two-handed blow with torch planted |
| Space with a movement key | Dodge in that direction |
| Space while standing | Dodge backward |
| F | Plant the torch or retrieve it within reach |
| E | Interact |
| R | Call when holding the rope at the end |
| Space during a story scene | Skip the scene |
| P or Esc | Pause and adjust graphics, sound, or music |

## Edit and run

Increment the visible build version on the title screen for each published update; update `src/ui/shell.html` and regenerate `index.html` with `python3 build.py` when changing it.

From this folder, run `python3 -m http.server 8000` and open `http://localhost:8000`. Edit a source file and refresh Chrome. No JavaScript package installation is required. After adding a script to the load order, changing the asset catalog, or editing the HTML shell, run `python3 build.py` to regenerate the local entry. This command also writes the complete offline game one folder above this project.

| To change | Start here |
| --- | --- |
| Walk, foot placement, idle | `src/animation/knight-locomotion.js` |
| Dodge (dive roll) phases, floor contact, travel speed | `src/animation/dive-roll.js` |
| Captured stride and its Blender bake | `src/animation/walk-clip.js` and `production/motion/bake_walk.py` |
| Pose transitions, authored action beats | `src/animation/transitions.js`, `pose-layers.js`, and `rig-pose.js` in that folder |
| Character proportions, weights, clothes | `src/characters/` |
| Camera travel, aim height, profile view | `src/camera/follow.js` |
| Controls, player movement, simulation loop | `src/input/`, `src/gameplay/`, and `src/core/` |
| Sword and Iven attack timing, windows and damage | `src/combat/` |
| Architecture, furniture, lighting and stair collision | `src/world/` |
| Shared materials, renderer and torch quality | `src/render/` |
| Story shots, staging, subtitles | `src/cinematics/chapel-scenes.js` |
| Score and sound cues | `src/audio/` |
| Menus, controls text, HUD | `src/ui/` |
| Textures, meshes, audio and their paths | `assets/` and `assets/catalog.json` |

The scripts share game state and load in the order listed in `src/load-order.json`. `src/core/session.js` owns the session state. Edit the source files directly. The generated HTML is the delivery format.

See [Art and motion review](docs/ART-AND-MOTION.md) for the proposed production workflow and the criteria for the next pass. Asset origins and notices are in `CREDITS.txt` and `licenses/`.
