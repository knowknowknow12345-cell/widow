"""The telephone: Widow's near hand lifts it to her ear (clip phoneCall; its time is how far it is raised, 0..1).

    python3 scripts/author_anim_v14.py      (again after author_anim_v5.py)
"""
import anim_json
d = anim_json.load(); C = d['clips']
C['phoneCall'] = {'duration': 1, 'loop': False, 'impact': 0, 'order': {'upper_arm_near': 131, 'forearm_near': 132, 'hand_near': 133}, 'keys': [
    [0, {'Spine': 0, 'Head': 0, 'UpperArmNear': 0, 'ForearmNear': 0, 'HandNear': 0}],
    [.45, {'Spine': 1, 'Head': 2, 'UpperArmNear': 22, 'ForearmNear': -148, 'HandNear': 0}],  # up in front of her
    [1, {'Spine': 0, 'Head': 5, 'UpperArmNear': 84, 'ForearmNear': -228, 'HandNear': 8}]]}  # the elbow out: nothing before her face
anim_json.save(d)
