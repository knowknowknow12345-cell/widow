"""Authoring pass v6 "전체 캐릭터 모션 개편" — poses matched to the five motion reference sheets
(assets/characters/protagonist/source/motion_refs, pose ids in refs.json).

Writes assets/characters/protagonist/animations.json through anim_json (load -> edit -> save) and is
idempotent. Values are degrees relative to the rest pose (positive = clockwise on screen, facing +x):
  thigh/upper arm  + = swings back,  - = swings forward (-90 horizontal forward, -180 straight up)
  shin             + = knee bends (foot goes back)
  forearm          - = elbow bends forward/up
  spine            + = leans forward;  head  - = looks forward/up relative to the lean
Near = camera-near limbs (screen-left / behind when facing right), Far = the front limbs (weapon hand).
Check every change with: node scripts/ref-compare.mjs  and  node scripts/pose-check.mjs
"""
import anim_json

d = anim_json.load()
C = d['clips']


def M(*ds):
    out = {}
    for x in ds:
        out.update(x)
    return out


def key(t, pose, **extras):
    return [t, pose, extras] if extras else [t, pose]


def clip(name, duration, keys, loop=False, **extra):
    c = {'duration': duration, 'loop': loop, 'keys': [k if isinstance(k, list) else list(k) for k in keys]}
    old = C.get(name, {})
    for e in ('order', 'face'):
        if e in old and e not in extra:
            c[e] = old[e]
    c.update({k: v for k, v in extra.items() if v is not None})
    C[name] = c


# ---------------------------------------------------------------- shared pieces
HAIR_BACK = {'PonytailRoot': 50, 'PonytailMiddle': 20, 'PonytailTip': 14, 'JacketNear': 8, 'JacketTailNear': 38, 'JacketFar': 6, 'JacketTailFar': 34}
HAIR_BACK_S = {'PonytailRoot': 26, 'PonytailMiddle': 10, 'PonytailTip': 6, 'JacketTailNear': 20, 'JacketTailFar': 18}
HAIR_UP = {'PonytailRoot': 74, 'PonytailMiddle': 32, 'PonytailTip': 22, 'JacketTailNear': 30, 'JacketTailFar': 26}
HAIR_REST = {'PonytailRoot': 0, 'PonytailMiddle': 0, 'PonytailTip': 0, 'JacketNear': 0, 'JacketTailNear': 0, 'JacketFar': 0, 'JacketTailFar': 0}
# hands in the trouser pockets: arms along the torso, elbows slightly out, hands hidden at the hips
POCKETS = {'UpperArmNear': 14, 'ForearmNear': -26, 'HandNear': 0, 'UpperArmFar': 10, 'ForearmFar': -30, 'HandFar': 0}
HIDE_HANDS = ['hand_near', 'hand_far']
# a raised arm is drawn in front of the head and hair (it would vanish behind them otherwise)
FAR_FRONT = {'upper_arm_far': 112, 'forearm_far': 113, 'hand_far': 114}
NEAR_FRONT = {'upper_arm_near': 112, 'forearm_near': 113, 'hand_near': 114}

# ---------------------------------------------------------------- run (Run01-04, ref2)
# body leans forward, wide stride, knees bent clearly, arms opposite to the legs, fists in front
RUN_BODY = {'Spine': 14, 'Head': -12, 'Pelvis': 0}
RUN1 = M(RUN_BODY, {'ThighFar': -58, 'ShinFar': 24, 'FootFar': -8, 'ThighNear': 46, 'ShinNear': 78, 'FootNear': 20,
                    'UpperArmFar': 40, 'ForearmFar': -96, 'UpperArmNear': -46, 'ForearmNear': -82, 'rootY': 4}, HAIR_BACK_S)
RUN2 = M(RUN_BODY, {'ThighFar': 8, 'ShinFar': 34, 'FootFar': 4, 'ThighNear': -66, 'ShinNear': 96, 'FootNear': 10,
                    'UpperArmFar': 6, 'ForearmFar': -90, 'UpperArmNear': -10, 'ForearmNear': -88, 'rootY': 0}, HAIR_BACK_S)
RUN3 = M(RUN_BODY, {'ThighNear': -58, 'ShinNear': 24, 'FootNear': -8, 'ThighFar': 46, 'ShinFar': 78, 'FootFar': 20,
                    'UpperArmNear': 40, 'ForearmNear': -96, 'UpperArmFar': -46, 'ForearmFar': -82, 'rootY': 4}, HAIR_BACK_S)
RUN4 = M(RUN_BODY, {'ThighNear': 8, 'ShinNear': 34, 'FootNear': 4, 'ThighFar': -66, 'ShinFar': 96, 'FootFar': 10,
                    'UpperArmNear': 6, 'ForearmNear': -90, 'UpperArmFar': -10, 'ForearmFar': -88, 'rootY': 0}, HAIR_BACK_S)
# 4 key poses per 0.3 s loop = 13.3 poses / s at the run speed (rate follows |vx| / runSpeed)
clip('run', 0.3, [(0, RUN1), (0.25, RUN2), (0.5, RUN3), (0.75, RUN4), (1, RUN1)], loop=True)

# ---------------------------------------------------------------- dash (Dash01-06, ref1): hands in the pockets
DASH1 = M({'Spine': 18, 'Head': -12, 'Pelvis': 0}, POCKETS,
          {'ThighFar': -64, 'ShinFar': 96, 'FootFar': -16, 'ThighNear': -30, 'ShinNear': 92, 'FootNear': -34, 'rootY': 18}, HAIR_BACK_S)
DASH2 = M({'Spine': 42, 'Head': -34, 'Pelvis': 0}, POCKETS,
          {'ThighFar': -70, 'ShinFar': 92, 'FootFar': -10, 'ThighNear': 54, 'ShinNear': 22, 'FootNear': 30, 'rootY': 10}, HAIR_BACK)
DASH3 = M({'Spine': 52, 'Head': -44, 'Pelvis': 0}, POCKETS,
          {'ThighFar': -78, 'ShinFar': 104, 'FootFar': -6, 'ThighNear': 70, 'ShinNear': 14, 'FootNear': 34, 'rootY': 16}, HAIR_BACK)
DASH4 = M({'Spine': 58, 'Head': -50, 'Pelvis': 0}, POCKETS,
          {'ThighFar': -84, 'ShinFar': 110, 'FootFar': -4, 'ThighNear': 78, 'ShinNear': 10, 'FootNear': 36, 'rootY': 18},
          HAIR_BACK, {'PonytailRoot': 56, 'PonytailTip': 20})
DASH5 = M({'Spine': 54, 'Head': -46, 'Pelvis': 0}, POCKETS,
          {'ThighFar': -74, 'ShinFar': 100, 'FootFar': -8, 'ThighNear': 66, 'ShinNear': 20, 'FootNear': 34, 'rootY': 17}, HAIR_BACK)
DASH6 = M({'Spine': 6, 'Head': -4, 'Pelvis': 0}, POCKETS,
          {'ThighFar': -14, 'ShinFar': 20, 'FootFar': 0, 'ThighNear': 10, 'ShinNear': 18, 'FootNear': 4, 'rootY': 3}, HAIR_BACK_S)
H = {'hide': HIDE_HANDS}
clip('dashStart', 0.1, [key(0, DASH1, **H), key(1, DASH2, **H)], face='smug')
clip('dash', 0.27, [key(0, DASH3, **H), key(0.34, DASH4, **H), key(0.67, DASH5, **H), key(1, DASH3, **H)], loop=True, face='smug')
clip('dashEnd', 0.13, [key(0, DASH5, **H), key(1, DASH6, **H)], face='smug')
# the air dash uses the same clips (kept in the data for reference only)
C['airDash'] = dict(C['dash'])

# ---------------------------------------------------------------- jump (JumpStart / Rise / Fall / Land, ref1)
TAKEOFF = M({'Spine': 24, 'Head': -16, 'UpperArmFar': -30, 'ForearmFar': -92, 'UpperArmNear': -14, 'ForearmNear': -96},
            {'ThighFar': -84, 'ShinFar': 108, 'FootFar': -20, 'ThighNear': -40, 'ShinNear': 104, 'FootNear': -46, 'rootY': 18}, HAIR_BACK_S)
RISE = M({'Spine': 10, 'Head': -8, 'UpperArmFar': -34, 'ForearmFar': -100, 'UpperArmNear': -20, 'ForearmNear': -104},
         {'ThighFar': -92, 'ShinFar': 118, 'FootFar': 20, 'ThighNear': -50, 'ShinNear': 112, 'FootNear': 24, 'rootY': -4},
         {'PonytailRoot': -14, 'PonytailMiddle': -8, 'JacketTailNear': -6, 'JacketTailFar': -6})
clip('jumpStart', 0.07, [(0, TAKEOFF), (1, M(TAKEOFF, {'Spine': 16, 'rootY': 8}))])
clip('jump', 0.18, [(0, M(RISE, {'ThighFar': -70, 'ShinFar': 84, 'ThighNear': -30, 'ShinNear': 80})), (1, RISE)])
FALL = M({'Spine': 2, 'Head': 2, 'UpperArmFar': -110, 'ForearmFar': -30, 'HandFar': -10, 'UpperArmNear': 70, 'ForearmNear': -40},
         {'ThighFar': -40, 'ShinFar': 56, 'FootFar': 14, 'ThighNear': 14, 'ShinNear': 40, 'FootNear': 16, 'rootY': 0}, HAIR_UP)
clip('fall', 0.4, [(0, FALL), (0.5, M(FALL, {'UpperArmFar': -116, 'UpperArmNear': 76, 'PonytailTip': 30})), (1, FALL)], loop=True)
APEX = M({'Spine': 6, 'Head': -4, 'UpperArmFar': -70, 'ForearmFar': -70, 'UpperArmNear': 30, 'ForearmNear': -70},
         {'ThighFar': -70, 'ShinFar': 92, 'FootFar': 20, 'ThighNear': -24, 'ShinNear': 84, 'FootNear': 20}, HAIR_REST)
clip('apex', 0.3, [(0, APEX), (1, M(APEX, {'UpperArmFar': -78, 'UpperArmNear': 36}))], loop=True)
LAND = M({'Spine': 34, 'Head': -24, 'UpperArmFar': -40, 'ForearmFar': -60, 'UpperArmNear': -10, 'ForearmNear': -70},
         {'ThighFar': -86, 'ShinFar': 112, 'FootFar': -24, 'ThighNear': -30, 'ShinNear': 110, 'FootNear': -50, 'rootY': 22},
         {'PonytailRoot': 34, 'PonytailMiddle': 16, 'JacketTailNear': 10, 'JacketTailFar': 10})
clip('land', 0.13, [(0, LAND), (1, M({'Spine': 10, 'Head': -4, 'UpperArmFar': -6, 'ForearmFar': -20, 'UpperArmNear': 4, 'ForearmNear': -20},
                                    {'ThighFar': -30, 'ShinFar': 40, 'ThighNear': -10, 'ShinNear': 40, 'rootY': 6}))])

# ---------------------------------------------------------------- wall (ref3 top). She faces away from the wall (wall = -x).
# one hand (near, the wall side) and both feet on the wall; the far hand is free near the chest
WALL_FREE = {'free': ['armFar']}
WALL = M({'Spine': 4, 'Head': -6, 'UpperArmNear': -120, 'ForearmNear': -30, 'UpperArmFar': -40, 'ForearmFar': -100},
         {'ThighFar': -100, 'ShinFar': 140, 'FootFar': 10, 'ThighNear': -60, 'ShinNear': 130, 'FootNear': 10, 'rootY': -2}, HAIR_REST)
WALL_FREE = {'free': ['armFar'], 'order': NEAR_FRONT}
clip('wallCling', 1.4, [key(0, WALL, **WALL_FREE), key(0.5, M(WALL, {'Spine': 6, 'rootY': -1}), **WALL_FREE), key(1, WALL, **WALL_FREE)], loop=True)
# climb: the near arm reaches up the wall while the opposite (far) knee comes up, then they swap
CL1 = M({'Spine': 4, 'Head': -18, 'UpperArmNear': -150, 'ForearmNear': -20, 'UpperArmFar': -40, 'ForearmFar': -96},
        {'ThighFar': -96, 'ShinFar': 120, 'ThighNear': -20, 'ShinNear': 60, 'rootY': 4}, HAIR_REST)
CL2 = M({'Spine': 6, 'Head': -16, 'UpperArmNear': -110, 'ForearmNear': -40, 'UpperArmFar': -60, 'ForearmFar': -90},
        {'ThighFar': -70, 'ShinFar': 100, 'ThighNear': -50, 'ShinNear': 90, 'rootY': 2}, HAIR_REST)
CL3 = M({'Spine': 4, 'Head': -18, 'UpperArmNear': -70, 'ForearmNear': -50, 'UpperArmFar': -150, 'ForearmFar': -20},
        {'ThighFar': -30, 'ShinFar': 60, 'ThighNear': -90, 'ShinNear': 120, 'rootY': 4}, HAIR_REST)
CL4 = M({'Spine': 6, 'Head': -16, 'UpperArmNear': -100, 'ForearmNear': -50, 'UpperArmFar': -110, 'ForearmFar': -40},
        {'ThighFar': -60, 'ShinFar': 90, 'ThighNear': -60, 'ShinNear': 96, 'rootY': 2}, HAIR_REST)
clip('wallClimbUp', 0.48, [key(0, CL1, free=['armFar'], order=NEAR_FRONT), key(0.25, CL2, free=['armFar'], order=NEAR_FRONT),
                           key(0.5, CL3, free=['armNear'], order=FAR_FRONT), key(0.75, CL4, free=['armNear'], order=FAR_FRONT),
                           key(1, CL1, free=['armFar'], order=NEAR_FRONT)], loop=True)
# going down: ONE pose (WallSlide): a hand up on the wall, looking down, knees bent
SLIDE = M({'Spine': 14, 'Head': 22, 'UpperArmNear': -150, 'ForearmNear': -20, 'UpperArmFar': -20, 'ForearmFar': -90},
          {'ThighFar': -76, 'ShinFar': 116, 'ThighNear': -50, 'ShinNear': 106, 'rootY': 8}, {'PonytailRoot': -20, 'PonytailMiddle': -6})
clip('wallClimbDown', 0.4, [key(0, SLIDE, free=['armFar'], order=NEAR_FRONT), key(1, SLIDE, free=['armFar'], order=NEAR_FRONT)], loop=True)
# wall jump: the back foot kicks the wall, the body pushed away, arms spread for balance
KICK = M({'Spine': 16, 'Head': -12, 'UpperArmFar': -100, 'ForearmFar': -20, 'UpperArmNear': 80, 'ForearmNear': -20},
         {'ThighFar': -70, 'ShinFar': 96, 'FootFar': 20, 'ThighNear': 64, 'ShinNear': 10, 'FootNear': 40, 'rootY': 0}, HAIR_BACK)
clip('wallKick', 0.13, [(0, KICK), (1, M(KICK, {'ThighNear': 40, 'ShinNear': 30}))])

# ---------------------------------------------------------------- ceiling (ref3 bottom): hanging UPRIGHT by one hand
# rootY lowers the drawn body so the head clears the ceiling and the raised hand reaches it (visual only)
HANG = M({'Spine': -4, 'Head': -6, 'UpperArmFar': -164, 'ForearmFar': -4, 'UpperArmNear': -40, 'ForearmNear': -100},
         {'ThighFar': -60, 'ShinFar': 100, 'FootFar': 10, 'ThighNear': -20, 'ShinNear': 90, 'FootNear': 10, 'rootY': 13}, HAIR_REST)
HANG_FREE = {'free': ['armNear', 'legNear', 'legFar'], 'order': FAR_FRONT}
clip('ceilingCling', 1.4, [key(0, HANG, **HANG_FREE), key(0.5, M(HANG, {'ThighFar': -64, 'rootY': 14}), **HANG_FREE), key(1, HANG, **HANG_FREE)], loop=True)
# hand over hand: the holding hand alternates, the body and legs swing toward the move direction
MV1 = M({'Spine': 10, 'Head': -10, 'UpperArmFar': -150, 'ForearmFar': -4, 'UpperArmNear': -60, 'ForearmNear': -80},
        {'ThighFar': -80, 'ShinFar': 110, 'ThighNear': -10, 'ShinNear': 70, 'rootY': 13, 'body': -8}, HAIR_BACK_S)
MV2 = M({'Spine': 10, 'Head': -10, 'UpperArmNear': 160, 'ForearmNear': -4, 'UpperArmFar': -70, 'ForearmFar': -70},
        {'ThighFar': -20, 'ShinFar': 90, 'ThighNear': -70, 'ShinNear': 100, 'rootY': 13, 'body': -4}, HAIR_BACK_S)
clip('ceilingMove', 0.42, [key(0, MV1, free=['armNear', 'legNear', 'legFar'], order=FAR_FRONT),
                           key(0.5, MV2, free=['armFar', 'legNear', 'legFar'], order=NEAR_FRONT),
                           key(1, MV1, free=['armNear', 'legNear', 'legFar'], order=FAR_FRONT)], loop=True)
# letting go: arms spread, knees bent, hair and coat thrown up; then the normal fall
DROP = M({'Spine': 4, 'Head': 4, 'UpperArmFar': -120, 'ForearmFar': -20, 'UpperArmNear': -60, 'ForearmNear': -20},
         {'ThighFar': -70, 'ShinFar': 110, 'FootFar': 10, 'ThighNear': -40, 'ShinNear': 110, 'FootNear': 10, 'rootY': -2}, HAIR_UP)
clip('ceilingDrop', 0.2, [(0, DROP), (1, M(DROP, {'UpperArmFar': -110, 'UpperArmNear': -50}))])
# corner transitions between the (upright) wall and ceiling poses: no flip, just the blend
clip('cornerWallToCeil', 0.08, [key(0, WALL, **WALL_FREE), key(1, HANG, **HANG_FREE)])
clip('cornerCeilToWall', 0.08, [key(0, HANG, **HANG_FREE), key(1, WALL, **WALL_FREE)])
# ceiling wire shot / slash: still hanging by the near hand
HANG_N = M(HANG, {'UpperArmNear': 160, 'ForearmNear': -4})  # holds on with the near hand while the far hand fires
clip('ceilingWire', 0.05, [key(0, M(HANG_N, {'UpperArmFar': -120}), free=['armFar', 'legNear', 'legFar'], order=NEAR_FRONT),
                           key(1, M(HANG_N, {'UpperArmFar': -90, 'ForearmFar': -4}), free=['armFar', 'legNear', 'legFar'], order=NEAR_FRONT)])

# ---------------------------------------------------------------- wire (ref4)
STANCE = {'ThighFar': -34, 'ShinFar': 18, 'FootFar': -4, 'ThighNear': 30, 'ShinNear': 14, 'FootNear': 10, 'rootY': 6}
# forward shot: feet apart, the far arm thrust forward, the other fist near the body, torso leaning back a little
clip('wireFire', 0.05, [
    (0, M({'Spine': 0, 'Head': -4, 'UpperArmFar': -60, 'ForearmFar': -50, 'UpperArmNear': -20, 'ForearmNear': -100}, STANCE)),
    (1, M({'Spine': -8, 'Head': -2, 'UpperArmFar': -92, 'ForearmFar': -2, 'UpperArmNear': -10, 'ForearmNear': -110}, STANCE)),
])
# upward shot: the far arm straight up, looking up, the other arm down
clip('wireFireUp', 0.05, [
    key(0, M({'Spine': -2, 'Head': 0, 'UpperArmFar': -130, 'ForearmFar': -30, 'UpperArmNear': 10, 'ForearmNear': -70}, STANCE), order=FAR_FRONT),
    key(1, M({'Spine': -10, 'Head': 14, 'UpperArmFar': -150, 'ForearmFar': -4, 'UpperArmNear': 16, 'ForearmNear': -60}, STANCE), order=FAR_FRONT),
])
# travel forward: body along the line (the controller turns it toward the anchor), firing arm ahead,
# the other arm back, both knees bent, hair and coat streaming back
WIRE = M({'Spine': 0, 'Head': -4, 'UpperArmFar': -178, 'ForearmFar': -2, 'UpperArmNear': 100, 'ForearmNear': -20},
         {'ThighFar': -50, 'ShinFar': 90, 'FootFar': 20, 'ThighNear': 10, 'ShinNear': 80, 'FootNear': 24}, HAIR_BACK)
clip('wire', 0.2, [(0, WIRE), (0.5, M(WIRE, {'ThighFar': -56, 'ThighNear': 14, 'PonytailTip': 20})), (1, WIRE)], loop=True)
# travel up: arm up, torso up, one knee raised high, the other leg folded
WIREUP = M({'Spine': -6, 'Head': 6, 'UpperArmFar': -150, 'ForearmFar': -4, 'UpperArmNear': 50, 'ForearmNear': -60},
           {'ThighFar': -100, 'ShinFar': 120, 'FootFar': 10, 'ThighNear': -10, 'ShinNear': 100, 'FootNear': 24, 'rootY': 0},
           {'PonytailRoot': -24, 'PonytailMiddle': -10, 'PonytailTip': -6, 'JacketTailNear': -10, 'JacketTailFar': -10})
clip('wireUp', 0.2, [key(0, WIREUP, order=FAR_FRONT), key(0.5, M(WIREUP, {'ThighFar': -104, 'ThighNear': -6}), order=FAR_FRONT), key(1, WIREUP, order=FAR_FRONT)], loop=True)

# ================================================================ combat (ref5)
# whole-body attack clips: `full` (legs, pelvis, root, hair, coat) + `impact` (hit pose time, synced to
# the active-start frame) + `events` at impact. Stances (front = far leg forward):
LUNGE = {'Pelvis': 0, 'ThighFar': -58, 'ShinFar': 62, 'FootFar': -6, 'ThighNear': 38, 'ShinNear': 18, 'FootNear': 22, 'rootY': 9}
DEEP = {'Pelvis': 0, 'ThighFar': -80, 'ShinFar': 92, 'FootFar': -10, 'ThighNear': 56, 'ShinNear': 14, 'FootNear': 30, 'rootY': 17}
WIDE = {'Pelvis': 0, 'ThighFar': -44, 'ShinFar': 40, 'FootFar': -4, 'ThighNear': 40, 'ShinNear': 24, 'FootNear': 16, 'rootY': 8}
SET = {'Pelvis': 0, 'ThighFar': -28, 'ShinFar': 36, 'FootFar': 0, 'ThighNear': 16, 'ShinNear': 46, 'FootNear': -6, 'rootY': 6}


def attack(name, keys, impact, events, face=None, duration=1):
    clip(name, duration, keys, impact=impact, full=True, events=[{'t': impact, 'type': e} for e in events], face=face)


# ---- sword 3-hit (SwordAttack1-3). 1: starts from the reference's low guard, quick cut with the torso turning
attack('slash1', [
    key(0, M({'Spine': 4, 'Head': -6, 'UpperArmFar': -40, 'ForearmFar': -20, 'UpperArmNear': 20, 'ForearmNear': -70}, WIDE), weapon={'angle': 10}),
    key(0.12, M({'Spine': -10, 'Head': 2, 'UpperArmFar': -150, 'ForearmFar': -30, 'UpperArmNear': 30, 'ForearmNear': -60}, WIDE)),
    key(0.3, M({'Spine': 10, 'Head': -6, 'UpperArmFar': -70, 'ForearmFar': -4, 'UpperArmNear': 50, 'ForearmNear': -40}, LUNGE, HAIR_BACK_S)),
    key(1, M({'Spine': 8, 'Head': -4, 'UpperArmFar': -10, 'ForearmFar': -20, 'UpperArmNear': 40, 'ForearmNear': -50}, LUNGE)),
], 0.3, ['hit', 'effect'], face='effort')
# 2: the other direction (rising cut), hips and chest turn the other way, a bigger arc
attack('slash2', [
    key(0, M({'Spine': 12, 'Head': -6, 'UpperArmFar': 50, 'ForearmFar': -40, 'UpperArmNear': -20, 'ForearmNear': -60, 'body': 4}, LUNGE, {'rootY': 11})),
    key(0.35, M({'Spine': -6, 'Head': 0, 'UpperArmFar': -128, 'ForearmFar': -4, 'UpperArmNear': 56, 'ForearmNear': -40, 'body': -4}, WIDE, HAIR_BACK_S)),
    key(1, M({'Spine': -4, 'Head': 0, 'UpperArmFar': -140, 'ForearmFar': -16, 'UpperArmNear': 50, 'ForearmNear': -50}, WIDE)),
], 0.35, ['hit', 'effect'], face='effort')
# 3: feet wide, the whole body turns, overhead to low forward: the biggest arc
attack('slash3', [
    key(0, M({'Spine': -18, 'Head': 8, 'UpperArmFar': -176, 'ForearmFar': -20, 'UpperArmNear': 60, 'ForearmNear': -30, 'body': -8},
             {'ThighFar': -50, 'ShinFar': 30, 'ThighNear': 44, 'ShinNear': 30, 'rootY': 4}), order=FAR_FRONT),
    key(0.35, M({'Spine': 20, 'Head': -10, 'UpperArmFar': -40, 'ForearmFar': -4, 'UpperArmNear': 70, 'ForearmNear': -20, 'body': 10}, DEEP, HAIR_BACK_S)),
    key(1, M({'Spine': 16, 'Head': -8, 'UpperArmFar': 10, 'ForearmFar': -16, 'UpperArmNear': 60, 'ForearmNear': -30, 'body': 6}, DEEP, {'rootY': 16})),
], 0.35, ['hit', 'effect'], face='effort')

# ---- spear (SpearThrust / SpearRecover): one thrust, then the pull-back (no damage in the recovery)
attack('spear', [
    key(0, M({'Spine': -6, 'Head': 2, 'UpperArmFar': 50, 'ForearmFar': -100, 'UpperArmNear': 30, 'ForearmNear': -96}, SET, {'rootY': 8})),
    key(0.3, M({'Spine': 14, 'Head': -8, 'UpperArmFar': -88, 'ForearmFar': -2, 'UpperArmNear': 60, 'ForearmNear': -30}, DEEP, HAIR_BACK_S)),
    key(0.6, M({'Spine': 12, 'Head': -6, 'UpperArmFar': -84, 'ForearmFar': -6, 'UpperArmNear': 56, 'ForearmNear': -36}, DEEP)),
    key(1, M({'Spine': 8, 'Head': -4, 'UpperArmFar': -20, 'ForearmFar': -96, 'UpperArmNear': 20, 'ForearmNear': -80}, WIDE)),
], 0.3, ['hit'], face='effort')

# ---- needle (NeedleFire): arm thrust forward, fingertip toward the target, small recoil
attack('needle', [
    key(0, M({'Spine': -4, 'Head': 0, 'UpperArmFar': -40, 'ForearmFar': -80, 'UpperArmNear': 20, 'ForearmNear': -60}, SET)),
    key(0.3, M({'Spine': 10, 'Head': -6, 'UpperArmFar': -90, 'ForearmFar': -2, 'UpperArmNear': 60, 'ForearmNear': -30}, WIDE)),
    key(0.5, M({'Spine': 4, 'Head': -4, 'UpperArmFar': -98, 'ForearmFar': -8, 'UpperArmNear': 56, 'ForearmNear': -34, 'rootX': -1}, WIDE)),
    key(1, M({'Spine': 6, 'Head': -4, 'UpperArmFar': -70, 'ForearmFar': -30, 'UpperArmNear': 40, 'ForearmNear': -50}, WIDE)),
], 0.3, ['projectile'], face='focus')

# ---- bind bomb (BindBombThrow): wind back low, throw forward-UP with the wrist, torso turning
attack('bind', [
    key(0, M({'Spine': -10, 'Head': 2, 'UpperArmFar': 40, 'ForearmFar': -70, 'UpperArmNear': -30, 'ForearmNear': -60, 'body': -4}, SET)),
    key(0.3, M({'Spine': 12, 'Head': -10, 'UpperArmFar': -124, 'ForearmFar': -6, 'HandFar': -10, 'UpperArmNear': 50, 'ForearmNear': -40, 'body': 4}, WIDE)),
    key(1, M({'Spine': 10, 'Head': -6, 'UpperArmFar': -110, 'ForearmFar': -20, 'UpperArmNear': 40, 'ForearmNear': -50}, WIDE)),
], 0.3, ['projectile'], face='focus')
attack('bindAir', [
    key(0, M({'Spine': -6, 'UpperArmFar': 30, 'ForearmFar': -70, 'UpperArmNear': -20, 'ForearmNear': -50}, {'ThighFar': -62, 'ShinFar': 50, 'ThighNear': 30, 'ShinNear': 62})),
    key(0.3, M({'Spine': 12, 'Head': -8, 'UpperArmFar': -124, 'ForearmFar': -6, 'UpperArmNear': 50, 'ForearmNear': -40}, {'ThighFar': -62, 'ShinFar': 50, 'ThighNear': 30, 'ShinNear': 62})),
    key(1, M({'Spine': 8, 'UpperArmFar': -110, 'ForearmFar': -20, 'UpperArmNear': 40, 'ForearmNear': -50}, {'ThighFar': -62, 'ShinFar': 50, 'ThighNear': 30, 'ShinNear': 62})),
], 0.3, ['projectile'], face='focus')

# ---- charged sword (ChargedSwordPrepare -> ChargedSwordSlam): sword overhead, then slammed into the floor
SW_PREP = M({'Spine': -16, 'Head': 6, 'UpperArmFar': -170, 'ForearmFar': -14, 'UpperArmNear': -150, 'ForearmNear': -40, 'body': -6},
            {'ThighFar': -40, 'ShinFar': 30, 'ThighNear': 40, 'ShinNear': 24, 'rootY': 4}, HAIR_REST)
attack('chargeSlash', [
    key(0, SW_PREP, order=FAR_FRONT, weapon={'angle': 0, 'len': 1.1}),
    key(0.22, M(SW_PREP, {'Spine': -20, 'UpperArmFar': -176, 'rootY': 2}), order=FAR_FRONT, weapon={'len': 1.1}),
    key(0.35, M({'Spine': 30, 'Head': -16, 'UpperArmFar': -64, 'ForearmFar': -6, 'UpperArmNear': -10, 'ForearmNear': -20, 'body': 10}, DEEP, {'rootY': 21}, HAIR_BACK_S),
        weapon={'angle': 24, 'len': 1.1}),
    key(1, M({'Spine': 26, 'Head': -14, 'UpperArmFar': -58, 'ForearmFar': -10, 'UpperArmNear': -4, 'ForearmNear': -30, 'body': 6}, DEEP, {'rootY': 19})),
], 0.35, ['hit', 'effect', 'groundImpact'], face='effort')

# ---- charged spear (ChargedSpearPrepare -> ChargedSpearLunge): pulled back, then the real rush
SP_PREP = M({'Spine': -12, 'Head': -2, 'UpperArmFar': 60, 'ForearmFar': -96, 'UpperArmNear': 40, 'ForearmNear': -90, 'body': -6},
            {'ThighFar': -60, 'ShinFar': 76, 'FootFar': -10, 'ThighNear': 30, 'ShinNear': 20, 'FootNear': 16, 'rootY': 12}, HAIR_REST)
attack('spearCharge', [
    key(0, SP_PREP),
    key(0.2, M(SP_PREP, {'Spine': -16, 'UpperArmFar': 70})),
    key(0.3, M({'Spine': 30, 'Head': -20, 'UpperArmFar': -88, 'ForearmFar': -2, 'UpperArmNear': 80, 'ForearmNear': -20, 'body': 6},
               {'ThighFar': -90, 'ShinFar': 80, 'FootFar': -10, 'ThighNear': 70, 'ShinNear': 10, 'FootNear': 36, 'rootY': 18}, HAIR_BACK)),
    key(1, M({'Spine': 26, 'Head': -16, 'UpperArmFar': -84, 'ForearmFar': -8, 'UpperArmNear': 70, 'ForearmNear': -26, 'body': 4},
             {'ThighFar': -84, 'ShinFar': 80, 'FootFar': -10, 'ThighNear': 62, 'ShinNear': 14, 'FootNear': 34, 'rootY': 18}, HAIR_BACK_S)),
], 0.3, ['hit'], face='effort')

# ---- charged needle (ChargedNeedleFire): arm thrust hard, bigger recoil than the basic shot
attack('needleBurst', [
    key(0, M({'Spine': -8, 'Head': 0, 'UpperArmFar': -30, 'ForearmFar': -90, 'UpperArmNear': 30, 'ForearmNear': -60}, WIDE)),
    key(0.3, M({'Spine': 14, 'Head': -8, 'UpperArmFar': -92, 'ForearmFar': 0, 'HandFar': -14, 'UpperArmNear': 70, 'ForearmNear': -20}, DEEP)),
    key(0.5, M({'Spine': -2, 'Head': -2, 'UpperArmFar': -104, 'ForearmFar': -10, 'UpperArmNear': 60, 'ForearmNear': -30, 'rootX': -3}, WIDE)),
    key(1, M({'Spine': 6, 'Head': -4, 'UpperArmFar': -80, 'ForearmFar': -30, 'UpperArmNear': 40, 'ForearmNear': -50}, WIDE)),
], 0.3, ['projectile', 'effect'], face='focus')

# ---- dash attacks (DashSword / DashSpear / DashNeedle / DashBindBomb): the dash pose stays low and leaning,
# only the attacking (far) hand comes out of the pocket; the near hand stays in it (hidden)
DASH_BODY = M({k: v for k, v in DASH3.items() if not k.endswith('Far') or k.startswith('Thigh') or k.startswith('Shin') or k.startswith('Foot')})
DASH_BODY.update({'UpperArmNear': POCKETS['UpperArmNear'], 'ForearmNear': POCKETS['ForearmNear']})
NEAR_POCKET = {'hide': ['hand_near']}
DP = lambda **o: M(DASH_BODY, o)  # noqa: E731
attack('dashAtkSword', [
    key(0, DP(UpperArmFar=40, ForearmFar=-70), **NEAR_POCKET),
    key(0.15, DP(Spine=48, Head=-40, UpperArmFar=-96, ForearmFar=-2), **NEAR_POCKET),
    key(0.7, DP(Spine=46, Head=-38, UpperArmFar=-130, ForearmFar=-6), **NEAR_POCKET),
    key(1, DP(Spine=40, Head=-32, UpperArmFar=-110, ForearmFar=-20), **NEAR_POCKET),
], 0.15, ['hit', 'effect'], face='effort')
attack('dashAtkSpear', [
    key(0, DP(UpperArmFar=40, ForearmFar=-100), **NEAR_POCKET),
    key(0.15, DP(Spine=50, Head=-42, UpperArmFar=-92, ForearmFar=-2, body=4), **NEAR_POCKET),
    key(1, DP(Spine=46, Head=-38, UpperArmFar=-88, ForearmFar=-8), **NEAR_POCKET),
], 0.15, ['hit'], face='effort')
attack('dashAtkNeedle', [
    key(0, DP(UpperArmFar=30, ForearmFar=-80), **NEAR_POCKET),
    key(0.15, DP(UpperArmFar=-92, ForearmFar=-2), **NEAR_POCKET),
    key(0.6, DP(UpperArmFar=-86, ForearmFar=-10), **NEAR_POCKET),
    # back into the pocket at the end (the dash may continue)
    key(1, DP(UpperArmFar=POCKETS['UpperArmFar'], ForearmFar=POCKETS['ForearmFar']), hide=HIDE_HANDS),
], 0.15, ['projectile'], face='smug')
attack('dashAtkBind', [
    key(0, DP(UpperArmFar=40, ForearmFar=-70), **NEAR_POCKET),
    key(0.15, DP(Spine=40, UpperArmFar=-124, ForearmFar=-4, HandFar=-10), **NEAR_POCKET),
    key(0.6, DP(Spine=40, UpperArmFar=-116, ForearmFar=-14), **NEAR_POCKET),
    key(1, DP(UpperArmFar=POCKETS['UpperArmFar'], ForearmFar=POCKETS['ForearmFar']), hide=HIDE_HANDS),
], 0.15, ['projectile'], face='smug')

# events on the remaining air attacks (their poses stay from v5: air legs, ground-like upper body)
for n, ev in (('airSlash', ['hit', 'effect']), ('spearAir', ['hit']), ('needleAir', ['projectile'])):
    C[n]['events'] = [{'t': C[n]['impact'], 'type': e} for e in ev]

# removed: whip (weapon deleted), the spear's second thrust, the bind charge, and the charge-HOLD poses
# (holding X keeps the movement pose; the charge shows as an effect and on the HUD)
for n in ('whip', 'whip2', 'whipAir', 'whipSpin', 'dashAtkWhip', 'spearMulti', 'bindCharge',
          'charge', 'chargeFull', 'chargeStart', 'chargeComplete'):
    C.pop(n, None)

anim_json.save(d)
print('clips:', len(C))
