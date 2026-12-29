"""The walk of the scene characters = Widow's slow walk (`walkSlow`), carried over to their own skeletons (user request).

The rigs rest in different stances, so the leg keys are carried over as ABSOLUTE angles (thigh, knee, sole)
and turned into deltas from the character's rest pose. Arms, spine and head keep Widow's deltas: a small, relaxed swing.
The informant takes his time (longer legs, longer cycle) and keeps the watch hand in its pocket.
Run again after `author_anim_v7.py` changes `walkSlow`. Only the walk line of each animations.json is replaced.
"""
import json
import math
import os
import re

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'characters')
widow = {b['name']: b['angle'] for b in json.load(open(os.path.join(ROOT, 'protagonist/rig.json')))['bones']}
walk = json.load(open(os.path.join(ROOT, 'protagonist/animations.json')))['clips']['walkSlow']


def author(who, duration=walk['duration'], still=(), rename=None, arm=1.0):
    joints = json.load(open(os.path.join(ROOT, who, 'rig/rig_config.json')))['joints']
    own = {j[0]: math.degrees(math.atan2(j[5] - j[3], j[4] - j[2])) for j in joints if len(j) > 4}
    rename = rename or {}
    keys = []
    for t, pose in walk['keys']:
        out = {}
        for k, v in pose.items():
            k = rename.get(k, k)
            if k == 'rootY' or k in still or (k not in own and rename):  # the feet are put on the floor by the rig itself
                continue
            out[k] = round(v * arm, 1) if k == 'UpperArmNear' and arm != 1 else v
        for side in ('Near', 'Far'):
            thigh, shin, foot = 'Thigh' + side, 'Shin' + side, 'Foot' + side
            a = widow[thigh] + pose[thigh]                      # absolute thigh
            b = widow[shin] + pose[thigh] + pose[shin]          # absolute shin
            sole = pose[thigh] + pose[shin] + pose[foot]        # sole against the floor (0 = flat in both rests)
            da, db = a - own[thigh], b - own[shin]
            out[thigh], out[shin], out[foot] = round(da, 1), round(db - da, 1), round(sole - db, 1)
        keys.append([t, out])
    path = os.path.join(ROOT, who, 'animations/animations.json')
    src = open(path).read()
    clip = json.dumps({'duration': duration, 'loop': True, 'keys': keys})
    start = re.search(r'"walk"\s*:\s*(?=\{\s*"duration")', src).end()
    _, end = json.JSONDecoder().raw_decode(src[start:])
    open(path, 'w').write(src[:start] + clip + src[start + end:])
    print(who, 'walk written')


author('han_soyul')
author('informant', duration=1.0, still=('UpperArmFar', 'ForearmFar', 'HandFar'), rename={'JacketTailNear': 'CoatNear', 'JacketTailFar': 'CoatFar'}, arm=0.85)
