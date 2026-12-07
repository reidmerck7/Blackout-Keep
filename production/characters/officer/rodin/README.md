# Relief officer from Rodin (Hyper3D), build 0.10.0

Source: Reid's Rodin generation (`base_basic_pbr.glb`: ~1M triangles, 1.906 m, faces -Y, 2K colour,
metal/roughness and normal maps). The source files are not in the repo (49 MB); Reid has them.

1. `rodin_bake.py [res=2048] [tris=45000] [ao_samples=48]`: weld, decimate to 45k triangles, unwrap with
   xatlas (`pip install xatlas`; Blender's Smart UV Project shattered the decimated mesh into thousands
   of slivers, and keeping Rodin's own UVs cracked along its seams), then bake from the high-poly model
   with Cycles selected-to-active: colour and metal/roughness as raw emission, tangent-space normals (Rodin's
   normal map included), and AO on the low-poly. About 90 s on CPU.
2. `rodin_rig.py [out.glb]`: fit the shared skeleton (joints measured from cross-sections of the mesh), plus
   two-bone spring chains: four in the skirt below the belt (`coat1/2.FL/FR/BL/BR`, from the hips) and two
   down the capelet's back (`cape1/2.L/R`, from the upper chest). Heat weights, then rules: the helmet is
   rigid on the head (gorget blends neck to head); the capelet's back goes to the cape chains, rigid at the
   collar; the breastplate and back never follow the arms; the skirt goes to the coat chains with a little
   thigh, blended across the centre seams. Packs ORM (AO, roughness, metal) and multiplies a little AO into
   the colour, then exports `assets/characters/officer.glb` (JPEG textures, ~4.5 MB).
3. `rodin_posetest.py pose`: renders a stride / arm test pose from four sides to `/tmp/rodin_pt_*.png`.

Set `RODIN_WORK` (working folder, default `/home/claude/models/rodin/`) and `RODIN_SRC` (the Rodin glb).
Run with Blender's Python: `python3 -I script.py`.

In the game: `src/characters/officer-model.js` binds it (same control joints as before, plus the cloth
chains) and `springChains` there swings the skirt and capelet (shared with Iven's coat).
