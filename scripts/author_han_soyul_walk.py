"""Han Soyul's walk = Widow's slow walk (`walkSlow`), carried over to her own skeleton (user request).

The two rigs rest in different stances, so the leg keys are carried over as ABSOLUTE angles (thigh, knee, sole)
and turned into deltas from her rest pose. Arms, spine and head keep Widow's deltas: a small, relaxed swing.
Run again after `author_anim_v7.py` changes `walkSlow`. Only the walk line of animations.json is replaced.
"""
import json
import math
import os
import re

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'characters')
widow = {b['name']: b['angle'] for b in json.load(open(os.path.join(ROOT, 'protagonist/rig.json')))['bones']}
walk = json.load(open(os.path.join(ROOT, 'protagonist/animations.json')))['clips']['walkSlow']
joints = json.load(open(os.path.join(ROOT, 'han_soyul/rig/rig_config.json')))['joints']
soyul = {j[0]: math.degrees(math.atan2(j[5] - j[3], j[4] - j[2])) for j in joints if len(j) > 4}

keys = []
for t, pose in walk['keys']:
    out = {k: v for k, v in pose.items() if k != 'rootY'}  # her feet are put on the floor by the rig itself
    for side in ('Near', 'Far'):
        thigh, shin, foot = 'Thigh' + side, 'Shin' + side, 'Foot' + side
        a = widow[thigh] + pose[thigh]                      # absolute thigh
        b = widow[shin] + pose[thigh] + pose[shin]          # absolute shin
        sole = pose[thigh] + pose[shin] + pose[foot]        # sole against the floor (0 = flat in both rests)
        da, db = a - soyul[thigh], b - soyul[shin]
        out[thigh], out[shin], out[foot] = round(da, 1), round(db - da, 1), round(sole - db, 1)
    keys.append([t, out])

path = os.path.join(ROOT, 'han_soyul/animations/animations.json')
src = open(path).read()
clip = json.dumps({'duration': walk['duration'], 'loop': True, 'keys': keys})
start = re.search(r'"walk"\s*:\s*(?=\{\s*"duration")', src).end()
_, end = json.JSONDecoder().raw_decode(src[start:])
open(path, 'w').write(src[:start] + clip + src[start + end:])
print('walk written')
