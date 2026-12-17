"""Authoring pass v7 — cutscene motions for STAGE 01 (user request after the first play):

  walkSlow    a slow, upright walk (the walk to the executive after the boss, and the other cutscene
              walks). Used instead of the run whenever `player.scriptSpeedMul` < 1; the controller sets the
              rate from the ground speed (WALK_CLIP_SPEED px/s = rate 1, so the feet do not slide).
  grabCollar  upper body: reach out and hold a man up by the collar with the near (left) hand. The hand
              itself is placed by IK on the collar (Stage01Director sets the world-space target).
  grabSnap    upper body: the short twist that breaks his neck, still holding the collar.

Only adds / replaces these three clips (idempotent); every other clip is left as it is. Conventions as in
author_anim_v6.py (degrees relative to the rest pose, facing +x; thigh/upper arm - = forward, shin + =
knee bends, forearm - = elbow bends, spine + = leans forward, head - = looks forward/up).
Check with: node scripts/pose-check.mjs  and  node scripts/pose-sheet.mjs
"""
import anim_json

d = anim_json.load()
C = d['clips']


def clip(name, duration, keys, loop=False, **extra):
    c = {'duration': duration, 'loop': loop, 'keys': [list(k) for k in keys]}
    c.update({k: v for k, v in extra.items() if v is not None})
    C[name] = c


# ---------------------------------------------------------------- slow walk (one cycle = two steps)
# Walk v3 (user's choice from the pose sheets): the legs are written as ABSOLUTE angles around vertical
# (90 = straight down, less = forward) and turned into rest-relative deltas from rig.json, because the
# rest pose stands with the legs apart (near thigh 19 deg behind vertical, far thigh 3 deg) and equal
# deltas on both legs looked like a limp (v1). The IK-placed version (v2, symmetric ankles) was dropped by
# the user as less natural.
import json, os
_rig = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'assets', 'characters', 'protagonist', 'rig.json')))
REST = {b['name']: b['angle'] for b in _rig['bones']}


def leg(side, thigh, bend, foot):
    """side 'Near'/'Far'; thigh = absolute thigh angle; bend = knee bend (deg, +); foot = absolute sole angle
    (0 = flat, - = toe up, + = toe down / heel up)."""
    t0, s0, f0 = REST['Thigh' + side], REST['Shin' + side], REST['Foot' + side]
    shin = thigh + bend
    return {'Thigh' + side: round(thigh - t0), 'Shin' + side: round(shin - thigh - (s0 - t0)),
            'Foot' + side: round(foot - shin - (f0 - s0))}


UP = {'Spine': 3, 'Head': -2, 'ForearmNear': -12, 'ForearmFar': -14}
HAIR = {'PonytailRoot': 6, 'PonytailMiddle': 2, 'JacketTailNear': 4, 'JacketTailFar': 4}
# contact: front leg reaching (heel down, toe up), back leg pushing off (heel up); body lowest.
# passing: the support leg straight under the body, the swing leg bent passing it; body highest.
FRONT, BACK = (66, 3, -12), (112, 10, 18)
SUPPORT, SWING = (91, 4, 0), (82, 36, 2)
contactA = {**UP, **HAIR, **leg('Near', *FRONT), **leg('Far', *BACK), 'UpperArmNear': 12, 'UpperArmFar': -12, 'rootY': 1}
passA = {**UP, **HAIR, **leg('Near', *SUPPORT), **leg('Far', *SWING), 'UpperArmNear': 0, 'UpperArmFar': 0, 'rootY': -1}
contactB = {**UP, **HAIR, **leg('Far', *FRONT), **leg('Near', *BACK), 'UpperArmNear': -12, 'UpperArmFar': 12, 'rootY': 1}
passB = {**UP, **HAIR, **leg('Far', *SUPPORT), **leg('Near', *SWING), 'UpperArmNear': 0, 'UpperArmFar': 0, 'rootY': -1}
clip('walkSlow', 0.8, [[0, contactA], [0.25, passA], [0.5, contactB], [0.75, passB], [1, contactA]], loop=True)

# ---------------------------------------------------------------- collar grab (upper body overlay)
# near arm straight out at shoulder height (IK puts the hand on the collar), the body leans in, the far
# arm hangs with a closed fist; the near arm is drawn in front of the torso and hair.
NEAR_FRONT = {'upper_arm_near': 112, 'forearm_near': 113, 'hand_near': 114}
REACH = {'UpperArmNear': -78, 'ForearmNear': -10, 'UpperArmFar': 10, 'ForearmFar': -24, 'Spine': 7, 'Head': -6}
clip('grabCollar', 0.4, [[0, {'UpperArmNear': -30, 'ForearmNear': -40, 'UpperArmFar': 4, 'ForearmFar': -18, 'Spine': 3, 'Head': -3}],
                         [0.55, {**REACH, 'Spine': 10, 'Head': -8}],
                         [1, REACH]], order=NEAR_FRONT)
clip('grabSnap', 0.45, [[0, REACH],
                        [0.3, {**REACH, 'Spine': 14, 'Head': -12, 'UpperArmFar': -8, 'ForearmFar': -40}],
                        [1, {**REACH, 'Spine': 9, 'Head': -7}]], order=NEAR_FRONT)

anim_json.save(d)
print('walkSlow, grabCollar, grabSnap written')
