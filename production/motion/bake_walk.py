"""Bake a stride from CMU 07_01 with Blender's BVH importer.

Run blender -b -P production/motion/bake_walk.py -- /path/to/07_01.bvh.
The game covers horizontal travel. The clip provides body-relative landmarks.
"""
import json
import math
from pathlib import Path
import sys

import bpy

SOURCE_END_FRAME = 317
SOURCE_FPS = 120
FIRST_CONTACT = 59  # Zero-based sample index.
CLIP_SAMPLES = 64
MODEL_SCALE = 0.755 / 14.1  # Rig leg length / measured source leg length.


def capture_frame(rig, frame):
    bpy.context.scene.frame_set(frame)

    def point(name):
        return rig.matrix_world @ rig.pose.bones[name].head

    hips = point('Hips')
    values = [-hips.y, hips.z, hips.x]
    for side in ['Left', 'Right']:
        hip = point(side + 'UpLeg')
        ankle = point(side + 'Foot')
        toe = point(side + 'ToeBase')
        shoulder = point(side + 'Arm')
        elbow = point(side + 'ForeArm')
        foot_pitch = math.atan2(toe.z - ankle.z, ankle.y - toe.y)
        arm_swing = math.atan2(shoulder.y - elbow.y, shoulder.z - elbow.z)
        values.extend([hip.y - ankle.y, ankle.z, foot_pitch, arm_swing])
    return values


def extract_stride(rows):
    # The next left heel strike falls inside this interval in trial 07_01.
    # Use the limb pose nearest the first contact to minimize the loop seam.
    def seam_error(index):
        return sum((rows[index][j] - rows[FIRST_CONTACT][j]) ** 2 for j in range(3, 11))

    end = min(range(177, 194), key=seam_error)
    cycle = rows[FIRST_CONTACT:end]
    pelvis_height = sum(row[1] for row in cycle) / len(cycle)
    pelvis_side = sum(row[2] for row in cycle) / len(cycle)
    ankle_floors = [min(row[j] for row in cycle) for j in [4, 8]]
    samples = []
    for index in range(CLIP_SAMPLES):
        row = cycle[round(index * len(cycle) / CLIP_SAMPLES) % len(cycle)]
        values = [(row[1] - pelvis_height) * MODEL_SCALE, (row[2] - pelvis_side) * MODEL_SCALE]
        for offset, floor in zip([3, 7], ankle_floors):
            travel, lift, pitch, arm = row[offset:offset + 4]
            values.extend([travel * MODEL_SCALE, (lift - floor) * MODEL_SCALE, pitch, arm])
        samples.append([round(v, 5) for v in values])
    distance = (rows[end][0] - rows[FIRST_CONTACT][0]) * MODEL_SCALE
    return {'stride': round(distance, 5), 'seconds': len(cycle) / SOURCE_FPS, 'samples': samples}


def bake(source):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_anim.bvh(filepath=source, axis_forward='-Z', axis_up='Y', use_fps_scale=False)
    rig = bpy.context.object
    frames = [capture_frame(rig, frame) for frame in range(1, SOURCE_END_FRAME + 1)]
    clip = extract_stride(frames)
    destination = Path(__file__).resolve().parents[2] / 'src/animation/walk-clip.js'
    content = json.dumps(clip, separators=(',', ':'))
    destination.write_text('// Derived in Blender from CMU 07_01; see CREDITS.txt.\nconst walkClip=' + content + ';\n')
    print('Baked', len(clip['samples']), 'samples across', clip['stride'], 'metres')


if __name__ == '__main__':
    bake(sys.argv[-1])
