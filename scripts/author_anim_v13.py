"""MEMORIES: Widow on the bench, and looking at her hand (clips benchSit, benchHand, handLook).

    python3 scripts/author_anim_v13.py      (again after author_anim_v5.py)
"""
import anim_json
d = anim_json.load(); C = d['clips']
LEGS = {'ThighNear': -99, 'ShinNear': 88, 'FootNear': 11, 'ThighFar': -79, 'ShinFar': 78, 'FootFar': 1, 'JacketTailNear': 8, 'JacketTailFar': -30, 'rootY': 15}
sit = lambda s: {'Spine': 6 + 2 * s, 'Head': 4 + 2 * s, 'UpperArmNear': -30, 'ForearmNear': -52 - s, 'UpperArmFar': -4, 'ForearmFar': -48 - s, **LEGS}
hand = lambda s: {'Spine': 1 + s, 'Head': 15 + s, 'UpperArmNear': 0, 'ForearmNear': -4, 'UpperArmFar': -26, 'ForearmFar': -74}
loop = lambda f: [[0, f(0)], [.5, f(1)], [1, f(0)]]
C['benchSit'] = {'duration': 3.6, 'loop': True, 'full': True, 'impact': 0, 'keys': loop(sit)}
C['handLook'] = {'duration': 3.2, 'loop': True, 'impact': 0, 'keys': loop(hand)}
C['benchHand'] = {'duration': 3.2, 'loop': True, 'full': True, 'impact': 0, 'keys': loop(lambda s: {**LEGS, **hand(s), 'UpperArmNear': -30, 'ForearmNear': -52, 'Spine': 5 + s})}
anim_json.save(d)
