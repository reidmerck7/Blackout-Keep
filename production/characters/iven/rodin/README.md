# Iven from Rodin (Hyper3D), build 0.12.0

Source: Reid's Rodin generation (`base_basic_pbr.glb`: 500k triangles, 1.895 m with his head tipped back
looking up, A-pose, 2K colour / metal-roughness / normal maps). Not in the repo; it is in the project files.

1. `iven_bake.py [res=2048] [tris=50000] [ao_samples=48]`: the officer's bake (weld, decimate, xatlas UVs,
   Cycles selected-to-active bakes of colour, metal/roughness, normals, plus AO). About 100 s on CPU.
2. `iven_rig.py [out.glb]`: scale by 1.05 (body proportions of the old 2.05 m Iven, so his authored moves
   still fit), fit the shared skeleton (joints from cross-sections of the mesh), four coat chains from the
   hips, heat weights, then his rules: yoke, hoops and the collar behind the neck rigid on the upper chest;
   head and hair rigid on the head (throat blends neck to head); the lantern rigid on the hips; chest,
   strap and back never follow the arms (sleeves hand over across the side seam); nothing above the waist
   follows the thighs; hands and cuffs keep their arm weights; the coat skirt goes to the coat chains with a
   little thigh, handed to the shins at the boot tops. Then the neck (10 deg) and head (26 deg) are posed
   forward and applied as the rest pose, so he looks ahead; cutscenes tip his head back up. Exports
   `assets/characters/iven.glb`.
3. `iven_posetest.py pose`: stride / arm test pose from four sides to `/tmp/iven_pt_*.png`.

Set `RODIN_WORK` (working folder) and `RODIN_SRC` (the Rodin glb). Run with `python3 -I script.py`.
In the game he is scaled again to 2.25 m (`IVEN_SIZE` in `src/characters/iven-model.js`).
The clapper is built separately: `production/props/clapper/clapper_build.py`.
