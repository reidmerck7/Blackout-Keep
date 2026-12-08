# Iven's chapel: environment pipeline (layers)

1. **Layout** — the game's own: dimensions come from `src/world/chapel-architecture.js` and
   `chapel-furnishings.js`, so collision (`obstacles`, `floorHeight`) and every cutscene stay unchanged.
2. **Kit** — `chapel_build.py` builds the shell with real depth and bevelled edges: walls with a rubble plinth
   and cap course that follow the stair line, a string course, plaster above; flagstone floor; stair treads cut
   into uneven slabs; the landing; columns (plinth, base, shaft with six colonnettes, capital, stepped impost
   blocks); transverse arches of seventeen voussoirs with a keystone; diagonal vault ribs and bosses; the window
   wall with a chamfered surround, stone mullions and transoms, and the rose.
3. **Materials** — eight CC0 texture sets from Poly Haven (polyhaven.com, CC0), downscaled to 1k in
   `assets/chapel/kit/` (`<name>-color/normal/orm.jpg`): castle_wall_slates (brick, 2k since 0.20.0), medieval_blocks_02 (block, 2k),
   medieval_blocks_05 (floor, 2k), rustic_stone_wall (rubble), medieval_wall_01 (plaster), medieval_wood (wood),
   dark_wooden_planks (planks), rusty_metal_02 (rust). UVs are projected in world space per face.
4. **Props** — `chapel_props.py` (run after chapel_build.py, before chapel_bake.py): pews, altar and candles,
   rubble, chains, rope coil, the bell frame and wheel. Writes `assets/chapel/chapel-props.json` (candle flame
   positions, cluster light positions). The candles' light is baked as its own pass.
5. **Light** — `chapel_bake.py` (Cycles) bakes into one 2048 lightmap (1024 before 0.30.0) (`assets/chapel/chapel-light.png`):
   RGB = bounce light from the six sconces and the moon plus night sky through the openings (sRGB-encoded,
   divided by 4); A = grime: crevice occlusion, damp rising from the floor line, runs under the window and soot
   above the sconces. In the game (`src/world/chapel-model.js`) RGB feeds `lightMap` and A darkens the albedo,
   so the grime shows under the torches as well. Live sconces, torch and moon still give direct light and
   shadows; the flat hemisphere fill drops from 0.84 to 0.3.
6. **Atmosphere** — in the game, `src/world/chapel-atmosphere.js`: ray-marched moonlight shafts patterned by
   the window, the pattern on the floor, drifting dust, drips and puddles, low fog, the swaying bell rope.

Run with Blender's Python (`pip install bpy`): `chapel_build.py`, then `chapel_props.py`, then `chapel_bake.py`
(about five minutes on two cores). Output: `assets/chapel/chapel.glb` (one mesh per material, UV0 tiling,
UV1 lightmap) and `chapel-light.png`.

Since 0.20.0: `kit_textures.py` converts Poly Haven 2k downloads (diff/nor_gl exr/rough/disp) into the kit
format; `chapel_decals.py` writes `assets/chapel/decals.png`. The glb was not rebuilt (same UVs and lightmap).

Since 0.30.0 (stone kit part 2): `kit/stone_kit.py` has cut stones: `cut_stone` (chipped block on an edge-dense grid,
noise chips, spalls, pillowed faces, optional worn top), `cut_drum` (column drums, optional damage bite),
`voussoir_arch`, `coursed_jamb`, `fragments`, placed with `rigid` / `_frame_place` / `arch_place`. Each cut stone
carries planar lightmap islands (six face groups, `_lm_tag`) like the displaced panels, and drops faces bedded
on or under other stones (`hide`). `chapel_build.py` uses them for the columns, entrance and apse arches, the
door and niche surrounds, the stair treads and the wall-foot fragments.
