#!/usr/bin/env python3
"""dashAtkSword: the sword's dash attack as a big downward cut (사용자 요청).

Both feet stay on the floor (AnimationController.plantFeetOnFloor). The blade starts above the head; while it
comes down the front knee (far leg, as in the sword combo) bends, the back knee straightens
and the body sinks over it. The blade keeps one angle to the
forearm (that value steps from key to key: a change would jump). It is through by 0.3 (about four ticks after the hit starts); the rest of
the rush holds the low stance.
Only replaces this clip (idempotent): python3 scripts/author_anim_v10.py"""
import anim_json

d = anim_json.load()

HAIR = {'PonytailRoot': 46, 'PonytailMiddle': 18, 'PonytailTip': 12, 'JacketTailNear': 34, 'JacketTailFar': 30, 'JacketNear': 6}
FRONT = {'order': {'upper_arm_far': 112, 'forearm_far': 113, 'hand_far': 114}}  # raised arms: before the face


def pose(spine, head, far, near, front, back, root, hair=HAIR):
    return {'Spine': spine, 'Head': head, 'UpperArmFar': far[0], 'ForearmFar': far[1], 'UpperArmNear': near[0], 'ForearmNear': near[1],
            'Pelvis': 0, 'ThighFar': front[0], 'ShinFar': front[1], 'FootFar': front[2],
            'ThighNear': back[0], 'ShinNear': back[1], 'FootNear': back[2], 'rootY': root, **hair}


d['clips']['dashAtkSword'] = {
    'duration': 1, 'loop': False, 'full': True, 'impact': 0.12, 'face': 'effort',
    'keys': [
        # raised over the head, chest open, both knees bent, stepping in
        [0, pose(-12, 4, (-172, -20), (-150, -40), (-58, 74, -4), (-8, 50, 0), 10), {**FRONT, 'weapon': {'angle': -28}}],
        # the hit starts: arms coming over, the front foot takes the weight
        [0.12, pose(6, -8, (-112, -8), (-80, -30), (-70, 84, -8), (0, 52, 6), 13), {**FRONT, 'weapon': {'angle': -28}}],
        # through: blade low in front, front knee deep, back leg stretched, body sunk over it
        [0.28, pose(40, -26, (-66, -6), (-10, -30), (-92, 104, -12), (50, 2, 30), 22), {'weapon': {'angle': -28}}],
        [0.7, pose(43, -27, (-68, -8), (-6, -34), (-92, 104, -12), (50, 2, 30), 23), {'weapon': {'angle': -28}}],
        [1, pose(28, -16, (-52, -14), (0, -40), (-66, 76, -10), (46, 14, 24), 14, {**HAIR, 'PonytailRoot': 26, 'PonytailMiddle': 10, 'PonytailTip': 6, 'JacketTailNear': 18, 'JacketTailFar': 16}), {'weapon': {'angle': -28}}],
    ],
}
anim_json.save(d)
print('dashAtkSword written')
