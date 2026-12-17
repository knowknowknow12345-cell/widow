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
# Walk v2 (user feedback: the first version limped). In the 3/4 view the hips are 9 px apart (near hip
# 5 px behind the body centre, far hip 4 px ahead) and the rest legs are nearly straight, so equal joint
# angles gave an 18 px stride with the near leg leading and a 37 px stride with the far leg leading.
# Now the ANKLES are placed symmetrically around the body centre and each leg is solved by two-bone IK
# from its own hip (knee bends forward), then turned into rest-relative deltas from rig.json. Both steps
# are exact mirrors on screen. The pelvis drops a little at heel strike so the short legs can reach.
import json, math, os
_rig = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'assets', 'characters', 'protagonist', 'rig.json')))
B = {b['name']: b for b in _rig['bones']}
CENTRE = (B['ThighNear']['x'] + B['ThighFar']['x']) / 2  # body centre between the hips (rig x)


def leg(side, ax, ay, foot, root_y):
    """Joint deltas for one leg so its ankle lands at (CENTRE + ax, ay) in rig space (y down, the pelvis
    lowered by root_y). foot = absolute sole angle (0 = flat, - = toe up, + = toe down / heel up)."""
    th, sh, ft = B['Thigh' + side], B['Shin' + side], B['Foot' + side]
    l1 = math.hypot(sh['x'] - th['x'], sh['y'] - th['y'])
    l2 = math.hypot(ft['x'] - sh['x'], ft['y'] - sh['y'])
    hx, hy = th['x'], th['y'] + root_y
    dx, dy = CENTRE + ax - hx, ay - hy
    d = min(math.hypot(dx, dy), l1 + l2 - 0.3)  # never fully locked: keeps a hint of knee
    base = math.degrees(math.atan2(dy, dx))
    alpha = math.degrees(math.acos(max(-1, min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))))
    thigh = base - alpha  # knee forward (+x)
    kx, ky = hx + l1 * math.cos(math.radians(thigh)), hy + l1 * math.sin(math.radians(thigh))
    shin = math.degrees(math.atan2(hy + d * math.sin(math.radians(base)) - ky, hx + d * math.cos(math.radians(base)) - kx))
    t0, s0, f0 = th['angle'], sh['angle'], ft['angle']
    return {'Thigh' + side: round(thigh - t0), 'Shin' + side: round((shin - thigh) - (s0 - t0)),
            'Foot' + side: round((foot - shin) - (f0 - s0))}


GROUND = B['FootNear']['y']  # ankle height of a planted foot
UP = {'Spine': 3, 'Head': -2, 'ForearmNear': -12, 'ForearmFar': -14}
HAIR = {'PonytailRoot': 6, 'PonytailMiddle': 2, 'JacketTailNear': 4, 'JacketTailFar': 4}
STRIDE = 13  # ankle distance in front of / behind the body centre at heel strike (px)
DROP, RISE = 4, 0  # pelvis lower at heel strike, back at rest height while passing


def contact(front, back):
    return {**leg(front, STRIDE, GROUND, -10, DROP), **leg(back, -STRIDE, GROUND - 2, 16, DROP), 'rootY': DROP}


def passing(support, swing):
    return {**leg(support, -1, GROUND, 0, RISE), **leg(swing, 2, GROUND - 6, 6, RISE), 'rootY': RISE}


contactA = {**UP, **HAIR, **contact('Near', 'Far'), 'UpperArmNear': 12, 'UpperArmFar': -12}
passA = {**UP, **HAIR, **passing('Near', 'Far'), 'UpperArmNear': 0, 'UpperArmFar': 0}
contactB = {**UP, **HAIR, **contact('Far', 'Near'), 'UpperArmNear': -12, 'UpperArmFar': 12}
passB = {**UP, **HAIR, **passing('Far', 'Near'), 'UpperArmNear': 0, 'UpperArmFar': 0}
# 0.75 s a cycle at rate 1 (78 px/s): two 26 px steps, unhurried; the feet slide only a little
clip('walkSlow', 0.75, [[0, contactA], [0.25, passA], [0.5, contactB], [0.75, passB], [1, contactA]], loop=True)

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
