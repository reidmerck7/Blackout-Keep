# Relief officer: model pipeline

1. Concept turnaround (ChatGPT image generation, Reid's pick) → `Officer_front/left/back.png`; `Officer_right.png` is the left view mirrored.
2. Shape: Tencent Hunyuan3D-2mv (Hugging Face demo), front + left + back views → `officer_raw_hunyuan.glb` (untextured).
3. `officer_texture.py` — scale to 1.9 m, decimate to 26k faces, unwrap, project the four views by surface normal, bake `officer_color.png` (Cycles).
4. `officer_rig.py` — fit the shared 22-bone skeleton (joint positions measured from the mesh), heat-weight skinning.
5. `officer_fixweights.py` — fill unweighted vertices from neighbours, cap at 4 influences.
6. `officer_export.py` — write `assets/characters/officer.glb` (JPEG texture).

Run each with Blender's Python (`pip install bpy`, then `python3 -I script.py`). Paths at the top of each script point at the
working folder used when the model was made; adjust them before re-running.

In the game, `src/characters/officer-model.js` builds the control joints the animation code drives and hangs
the skin bones from them (arms lowered from the A-pose to hanging).
