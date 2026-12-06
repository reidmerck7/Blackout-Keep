# Art and motion review

## One stretch of chapel, one knight, one keeper

The stair, the level aisle and Iven’s bench are the review space. Each exposes a different problem. The stair reveals whether feet contact the treads independently of the camera. The aisle shows the knight’s stride in profile. The bench puts Iven’s face, hand and listening posture close enough to read. Capture the same views before and after each change.

## Building the chapel

1. Choose a reference for the room’s construction, one for the materials, and one for the intended light. Annotate what each contributes. For the chapel, decide where the smoke can vent, where floodwater once stood and what repeated use polished.
2. Block the space in real units. Check the walkable tread, arch depth, door width and sightline to the bell using a human figure and one flat color per material.
3. Under neutral light, check worn stone edges, mortar depth, the grain in the bench and the silhouette of the iron fittings. Make the damp band visible through a roughness change. Put soot above the torch and polished metal where the keeper touches it.
4. Restore the gameplay torch. Walk past a fixed object and watch how the armor catches and loses a highlight. Check that wet stone catches the grazing light and dry stone stays coarse. Add fog at the end and recheck the readability of Iven’s hands.
5. Record a fixed route and the chosen resolution, quality setting and frame rate on the target Mac. Make renderer changes against a named visual goal and compare the same shot.

## Building a movement

1. Make front, side and rear sheets for proportions, armor overlap and the resting silhouettes. Pair these with a moving reference filmed at intended speed. The knight carries a torch and sword, so decide what stays guarded when the hips rotate.
2. In Blender, bend the knee, roll the ankle, raise the torch and twist the shoulder. Inspect heel, knee and elbow from both sides. Adjust weights where greaves crease, the sole shears, or armor parts separate.
3. Author contact, weight acceptance, passing and push-off first. Review a full-speed side loop at constant camera height. The supporting foot should hold its place on a recognizable floor mark while the pelvis passes over it. Lock the continuous stride before tuning starts, stops and changes of direction.
4. Add the pelvis and shoulder counter-rotation, breathing, grip changes and a single purposeful idle gesture. Check silhouette from the ordinary gameplay camera. In Iven’s listening idle, the pause after the knock matters more than how far his head turns.
5. Review the move in context. Walk, release W, turn, walk again, then descend the stairs. For an attack, record anticipation, contact and recovery against the actual damage window. Check the first readable cue and the first frame the player regains control.

The revised forward walk uses a derived stride from CMU 07_01. To resample it, obtain the BVH linked in CREDITS.txt and run `blender -b -P production/motion/bake_walk.py -- /path/to/07_01.bvh` from the project root. Rebuild the game afterward. The baked data is included.

## Next review

Approve the forward walk and stop in profile first. Follow with a turn in place and a guarded backward step. Give each of Iven’s moves its own filmed or keyed performance, beginning with his seated rise and one chain sweep. Watch the sweep with sound muted once to see whether its timing is readable from his body alone.

## Later encounters

Iven remains the tutorial boss. Later bosses can tower over the player, with large silhouettes, legible windups and readable recovery windows inspired by the scale of Elden Ring encounters. The dungeon and its inhabitants have had 112 years to change, giving the setting room for strange, transformed architecture and creatures. Preserve room for the camera and the player's movement around large enemies.
