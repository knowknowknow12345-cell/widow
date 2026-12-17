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
# contact: front leg reaching, back leg pushing off; passing: the swing leg bends under the body.
UP = {'Spine': 3, 'Head': -2, 'ForearmNear': -12, 'ForearmFar': -14}
HAIR = {'PonytailRoot': 6, 'PonytailMiddle': 2, 'JacketTailNear': 4, 'JacketTailFar': 4}
contactA = {**UP, **HAIR, 'ThighNear': -22, 'ShinNear': 6, 'FootNear': -4, 'ThighFar': 16, 'ShinFar': 16, 'FootFar': 10,
            'UpperArmNear': 12, 'UpperArmFar': -12, 'rootY': 1}
passA = {**UP, **HAIR, 'ThighNear': -4, 'ShinNear': 4, 'FootNear': 0, 'ThighFar': -10, 'ShinFar': 40, 'FootFar': 6,
         'UpperArmNear': 2, 'UpperArmFar': -2, 'rootY': -1}
contactB = {**UP, **HAIR, 'ThighNear': 16, 'ShinNear': 16, 'FootNear': 10, 'ThighFar': -22, 'ShinFar': 6, 'FootFar': -4,
            'UpperArmNear': -12, 'UpperArmFar': 12, 'rootY': 1}
passB = {**UP, **HAIR, 'ThighNear': -10, 'ShinNear': 40, 'FootNear': 6, 'ThighFar': -4, 'ShinFar': 4, 'FootFar': 0,
         'UpperArmNear': -2, 'UpperArmFar': 2, 'rootY': -1}
clip('walkSlow', 1.0, [[0, contactA], [0.25, passA], [0.5, contactB], [0.75, passB], [1, contactA]], loop=True)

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
