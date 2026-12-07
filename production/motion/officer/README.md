# Officer motion clips

`src/animation/officer-clips.js` is generated here from CMU motion capture (see CREDITS.txt):

| Clip | CMU trial | Native speed |
| --- | --- | --- |
| walk | 16_21 | 1.59 m/s, 1.56 m stride |
| jog | 16_35 | 2.60 m/s, 2.05 m stride |
| run | 09_01 | 3.31 m/s, 2.15 m stride |
| stand | 69_01 frame 20 | standing pose |

1. Download the BVH files from https://github.com/una-dinosauria/cmu-mocap (`data/016/16_21.bvh`, …) into this folder.
2. `officer_rest.json` holds the officer's control joints at rest (arms down), read from the game.
3. `python3 build_clips.py ../../../src/animation/officer-clips.js`

`retarget.py` maps each source bone onto the matching control by world rotation relative to the source's rest
pose, aligns rest bone directions, removes the straight-line travel (clips play in place, synchronised to
distance travelled in the game) and keeps one gait cycle per clip.
