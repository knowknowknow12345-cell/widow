"""Authoring pass "캐릭터 애니메이션 전면 개선" (v5): whole-body movement, combat, dash attack and wire poses.

Writes assets/characters/protagonist/animations.json through anim_json (load -> edit -> save).
Values are degrees relative to the rest pose (see the _doc in animations.json). Run once; re-running
re-applies the same clips (idempotent).
"""
import anim_json

d = anim_json.load()
C = d['clips']


def M(*ds):
    out = {}
    for x in ds:
        out.update(x)
    return out


def clip(name, duration, keys, loop=False, **extra):
    c = {'duration': duration, 'loop': loop, 'keys': [[t, p] for t, p in keys]}
    old = C.get(name, {})
    for e in ('order', 'face'):
        if e in old:
            c[e] = old[e]
    c.update(extra)
    C[name] = c


# ---------------------------------------------------------------- stances (legs + root)
# front (near) leg forward and bent, back (far) leg long behind: weight forward
LUNGE = {'Pelvis': 0, 'ThighNear': -58, 'ShinNear': 62, 'FootNear': -6, 'ThighFar': 38, 'ShinFar': 18, 'FootFar': 22, 'rootY': 9}
DEEP = {'Pelvis': 0, 'ThighNear': -80, 'ShinNear': 92, 'FootNear': -10, 'ThighFar': 56, 'ShinFar': 14, 'FootFar': 30, 'rootY': 17}
SET = {'Pelvis': 0, 'ThighNear': -28, 'ShinNear': 36, 'FootNear': 0, 'ThighFar': 16, 'ShinFar': 46, 'FootFar': -6, 'rootY': 6}
SQUAT = {'Pelvis': 0, 'ThighNear': -88, 'ShinNear': 112, 'FootNear': -22, 'ThighFar': -50, 'ShinFar': 110, 'FootFar': -55, 'rootY': 20}
RISE = {'Pelvis': 0, 'ThighNear': -40, 'ShinNear': 30, 'FootNear': 20, 'ThighFar': 10, 'ShinFar': 20, 'FootFar': 15, 'rootY': -6}
AIR_TUCK = {'ThighNear': -92, 'ShinNear': 104, 'FootNear': 24, 'ThighFar': -34, 'ShinFar': 102, 'FootFar': 20}
AIR_OPEN = {'ThighNear': -62, 'ShinNear': 50, 'FootNear': 20, 'ThighFar': 30, 'ShinFar': 62, 'FootFar': 22}
AIR_KICK = {'ThighNear': -30, 'ShinNear': 22, 'FootNear': 10, 'ThighFar': 42, 'ShinFar': 80, 'FootFar': 24}
# hair / coat thrown back (forward motion) and hanging (still)
HAIR_BACK = {'PonytailRoot': 46, 'PonytailMiddle': 18, 'PonytailTip': 12, 'JacketTailNear': 34, 'JacketTailFar': 30, 'JacketNear': 6}
HAIR_BACK_S = {'PonytailRoot': 24, 'PonytailMiddle': 10, 'PonytailTip': 6, 'JacketTailNear': 18, 'JacketTailFar': 16}
HAIR_UP = {'PonytailRoot': 70, 'PonytailMiddle': 30, 'PonytailTip': 20, 'JacketTailNear': 26, 'JacketTailFar': 24}
HAIR_REST = {'PonytailRoot': 0, 'PonytailMiddle': 0, 'PonytailTip': 0, 'JacketNear': 0, 'JacketTailNear': 0, 'JacketTailFar': 0}

# ---------------------------------------------------------------- movement
DASH = M({'Spine': 36, 'Head': -32, 'body': 6, 'UpperArmNear': 62, 'ForearmNear': -46, 'UpperArmFar': 74, 'ForearmFar': -30},
         {'Pelvis': 0, 'ThighNear': -74, 'ShinNear': 100, 'FootNear': -14, 'ThighFar': 58, 'ShinFar': 34, 'FootFar': 34, 'rootY': 9}, HAIR_BACK)
clip('dash', 0.24, [(0, DASH), (0.5, M(DASH, {'UpperArmNear': 66, 'UpperArmFar': 78, 'rootY': 10, 'PonytailTip': 18})), (1, DASH)], loop=True)
# kept for reference (the state machine uses 'dash' in the air too)
clip('airDash', 0.24, [(0, DASH), (0.5, M(DASH, {'UpperArmNear': 66, 'UpperArmFar': 78, 'rootY': 10, 'PonytailTip': 18})), (1, DASH)], loop=True)

JUMP_UP = M({'Spine': 8, 'Head': -6, 'UpperArmNear': -40, 'ForearmNear': -88, 'UpperArmFar': -18, 'ForearmFar': -96},
            {'ThighNear': -96, 'ShinNear': 112, 'FootNear': 26, 'ThighFar': -30, 'ShinFar': 96, 'FootFar': 22, 'rootY': -2},
            {'PonytailRoot': -10, 'PonytailMiddle': -6, 'JacketTailNear': -6, 'JacketTailFar': -6})
clip('jump', 0.22, [(0, M(JUMP_UP, {'ThighNear': -70, 'ShinNear': 70, 'ThighFar': -10, 'ShinFar': 60})), (1, JUMP_UP)])
clip('jumpStart', 0.07, [
    (0, M({'Spine': 20, 'Head': -10, 'UpperArmNear': 30, 'ForearmNear': -40, 'UpperArmFar': 46, 'ForearmFar': -40}, SQUAT, {'rootY': 14})),
    (1, M({'Spine': 4, 'Head': -2, 'UpperArmNear': -80, 'ForearmNear': -60, 'UpperArmFar': -10, 'ForearmFar': -80}, RISE)),
])
APEX = M({'Spine': 6, 'Head': -2, 'UpperArmNear': -80, 'ForearmNear': -50, 'UpperArmFar': 20, 'ForearmFar': -60},
         {'ThighNear': -70, 'ShinNear': 80, 'FootNear': 24, 'ThighFar': -10, 'ShinFar': 70, 'FootFar': 20}, HAIR_REST)
clip('apex', 0.3, [(0, APEX), (1, M(APEX, {'UpperArmNear': -86, 'UpperArmFar': 26}))], loop=True)
FALL = M({'Spine': -4, 'Head': 6, 'UpperArmNear': -104, 'ForearmNear': -8, 'HandNear': -10, 'UpperArmFar': 96, 'ForearmFar': 12},
         {'ThighNear': -34, 'ShinNear': 40, 'FootNear': 14, 'ThighFar': 16, 'ShinFar': 36, 'FootFar': 16}, HAIR_UP)
clip('fall', 0.36, [(0, FALL), (0.5, M(FALL, {'UpperArmNear': -110, 'UpperArmFar': 102, 'PonytailTip': 28})), (1, FALL)], loop=True)
clip('land', 0.14, [
    (0, M({'Spine': 26, 'Head': -16, 'UpperArmNear': -50, 'ForearmNear': -30, 'UpperArmFar': 60, 'ForearmFar': -20}, SQUAT, {'PonytailRoot': 30, 'PonytailMiddle': 14})),
    (1, M({'Spine': 8, 'UpperArmNear': 0, 'UpperArmFar': 6}, {'ThighNear': -30, 'ShinNear': 36, 'ThighFar': -6, 'ShinFar': 36, 'rootY': 4})),
])

# ---------------------------------------------------------------- wire
clip('wireFire', 0.05, [
    (0, M({'Spine': 6, 'Head': -4, 'UpperArmFar': -60, 'ForearmFar': -60, 'UpperArmNear': 34, 'ForearmNear': -40}, SET)),
    (1, M({'Spine': 14, 'Head': -8, 'UpperArmFar': -92, 'ForearmFar': -4, 'UpperArmNear': 50, 'ForearmNear': -30}, LUNGE, {'rootY': 6})),
])
clip('wireFireUp', 0.05, [
    (0, M({'Spine': -4, 'Head': 4, 'UpperArmNear': -120, 'ForearmNear': -50, 'UpperArmFar': 20, 'ForearmFar': -40}, SET)),
    (1, M({'Spine': -14, 'Head': 12, 'UpperArmNear': -172, 'ForearmNear': -4, 'UpperArmFar': 40, 'ForearmFar': -30},
          {'ThighNear': -20, 'ShinNear': 30, 'FootNear': 10, 'ThighFar': 14, 'ShinFar': 34, 'rootY': 2})),
])
# body lies along the wire (AnimationController turns it toward the anchor): pulled by the arm, legs trailing
WIRE = M({'Spine': 0, 'Head': 0, 'UpperArmFar': -160, 'ForearmFar': -4, 'UpperArmNear': 40, 'ForearmNear': -30},
         {'ThighNear': -14, 'ShinNear': 30, 'FootNear': 20, 'ThighFar': 18, 'ShinFar': 46, 'FootFar': 24}, HAIR_BACK_S)
clip('wire', 0.2, [(0, WIRE), (0.5, M(WIRE, {'ThighNear': -10, 'ThighFar': 14, 'PonytailTip': 12})), (1, WIRE)], loop=True)
# spin slash: the whole body turns (body 0 -> 360) curled around the blade arm
SPIN = M({'Spine': 24, 'Head': -12, 'UpperArmFar': -90, 'ForearmFar': -2, 'UpperArmNear': -70, 'ForearmNear': -30}, AIR_TUCK, {'rootY': -4}, HAIR_BACK)
clip('wireSpin', 0.25, [(0, M(SPIN, {'body': 0})), (0.5, M(SPIN, {'body': 180})), (1, M(SPIN, {'body': 360}))], loop=True)

# ---------------------------------------------------------------- combat (full = whole body, impact = hit pose time)
def attack(name, keys, impact, full=True, duration=1):
    clip(name, duration, keys, impact=impact, **({'full': True} if full else {}))

# sword ground combo: 1 horizontal cut stepping in, 2 rising return cut, 3 overhead finisher with a hop
attack('slash1', [
    (0, M({'Spine': -14, 'Head': 6, 'UpperArmFar': -158, 'ForearmFar': -36, 'UpperArmNear': 24, 'ForearmNear': -50}, SET)),
    (0.3, M({'Spine': 24, 'Head': -10, 'UpperArmFar': -62, 'ForearmFar': -8, 'UpperArmNear': 50, 'ForearmNear': -40}, LUNGE, HAIR_BACK_S)),
    (1, M({'Spine': 20, 'Head': -6, 'UpperArmFar': 24, 'ForearmFar': -26, 'UpperArmNear': 36, 'ForearmNear': -50}, LUNGE, {'rootY': 8})),
], 0.3)
attack('slash2', [
    (0, M({'Spine': 18, 'Head': -6, 'UpperArmFar': 80, 'ForearmFar': -96, 'UpperArmNear': -30, 'ForearmNear': -50}, LUNGE, {'rootY': 11})),
    (0.35, M({'Spine': -8, 'Head': 4, 'UpperArmFar': -110, 'ForearmFar': -4, 'UpperArmNear': 40, 'ForearmNear': -50},
             {'ThighNear': -30, 'ShinNear': 30, 'ThighFar': 24, 'ShinFar': 20, 'FootFar': 18, 'rootY': 2})),
    (1, M({'Spine': -6, 'Head': 2, 'UpperArmFar': -124, 'ForearmFar': -14, 'UpperArmNear': 44, 'ForearmNear': -50},
          {'ThighNear': -30, 'ShinNear': 34, 'ThighFar': 20, 'ShinFar': 26, 'rootY': 4})),
], 0.35)
attack('slash3', [
    (0, M({'Spine': -16, 'Head': 6, 'UpperArmFar': -170, 'ForearmFar': -30, 'UpperArmNear': -150, 'ForearmNear': -40}, RISE, {'rootY': -8})),
    (0.35, M({'Spine': 34, 'Head': -16, 'UpperArmFar': -40, 'ForearmFar': -6, 'UpperArmNear': -20, 'ForearmNear': -30}, DEEP, HAIR_UP)),
    (1, M({'Spine': 30, 'Head': -12, 'UpperArmFar': 6, 'ForearmFar': -20, 'UpperArmNear': 10, 'ForearmNear': -40}, DEEP, {'rootY': 16})),
], 0.35)
# sword air: somersault cut (body turns), legs tucked
attack('airSlash', [
    (0, M({'UpperArmFar': -150, 'ForearmFar': -16, 'UpperArmNear': -40, 'Spine': 6, 'body': 0}, AIR_OPEN)),
    (0.25, M({'UpperArmFar': -96, 'ForearmFar': -4, 'UpperArmNear': 40, 'Spine': 26, 'body': 90}, AIR_TUCK)),
    (0.5, M({'UpperArmFar': -84, 'ForearmFar': -4, 'UpperArmNear': 40, 'Spine': 26, 'body': 180}, AIR_TUCK)),
    (1, M({'UpperArmFar': -54, 'ForearmFar': -16, 'UpperArmNear': 40, 'Spine': 14, 'body': 360}, AIR_OPEN)),
], 0.25)
# whip ground: lash from high behind, whole body throws forward
attack('whip', [
    (0, M({'Spine': -18, 'Head': 8, 'UpperArmFar': -168, 'ForearmFar': -50, 'UpperArmNear': 40, 'ForearmNear': -40}, SET, {'ThighFar': 22, 'ShinFar': 50})),
    (0.35, M({'Spine': 22, 'Head': -8, 'UpperArmFar': -72, 'ForearmFar': -4, 'UpperArmNear': 56, 'ForearmNear': -36}, LUNGE, HAIR_BACK_S)),
    (1, M({'Spine': 16, 'Head': -6, 'UpperArmFar': -30, 'ForearmFar': -34, 'UpperArmNear': 46, 'ForearmNear': -40}, LUNGE, {'rootY': 8})),
], 0.35)
attack('whip2', [
    (0, M({'Spine': 16, 'UpperArmFar': 50, 'ForearmFar': -66, 'UpperArmNear': -20, 'ForearmNear': -40}, LUNGE, {'rootY': 12})),
    (0.35, M({'Spine': -14, 'Head': 8, 'UpperArmFar': -156, 'ForearmFar': -4, 'UpperArmNear': 30, 'ForearmNear': -50}, RISE, {'rootY': -2})),
    (1, M({'Spine': -8, 'UpperArmFar': -146, 'ForearmFar': -24, 'UpperArmNear': 30, 'ForearmNear': -50}, SET)),
], 0.35)
attack('whipAir', [
    (0, M({'Spine': -10, 'UpperArmNear': -172, 'ForearmNear': -40, 'UpperArmFar': 30, 'ForearmFar': -40}, AIR_OPEN)),
    (0.35, M({'Spine': 16, 'Head': -6, 'UpperArmNear': -70, 'ForearmNear': -8, 'UpperArmFar': 40, 'ForearmFar': -30}, AIR_KICK)),
    (1, M({'Spine': 10, 'UpperArmNear': -30, 'ForearmNear': -20, 'UpperArmFar': 26, 'ForearmFar': -30}, AIR_OPEN)),
], 0.35)
# spear ground: two-handed thrust from a deep lunge
attack('spear', [
    (0, M({'Spine': -6, 'Head': 4, 'UpperArmFar': 60, 'ForearmFar': -106, 'UpperArmNear': 34, 'ForearmNear': -100}, SET, {'ThighFar': 24, 'ShinFar': 54, 'rootY': 8})),
    (0.3, M({'Spine': 28, 'Head': -14, 'UpperArmFar': -80, 'ForearmFar': -4, 'UpperArmNear': -76, 'ForearmNear': -12}, DEEP, HAIR_BACK_S)),
    (1, M({'Spine': 22, 'Head': -10, 'UpperArmFar': -74, 'ForearmFar': -16, 'UpperArmNear': -70, 'ForearmNear': -20}, DEEP, {'rootY': 15})),
], 0.3)
attack('spearMulti', [
    (0, M({'Spine': 8, 'Head': -4, 'UpperArmNear': -55, 'ForearmNear': -79, 'UpperArmFar': -24, 'ForearmFar': -85}, LUNGE)),
    (0.15, M({'Spine': 20, 'Head': -8, 'UpperArmNear': -84, 'ForearmNear': -10, 'UpperArmFar': -34, 'ForearmFar': -75}, DEEP)),
    (0.3, M({'Spine': 8, 'Head': -4, 'UpperArmNear': -55, 'ForearmNear': -79, 'UpperArmFar': -24, 'ForearmFar': -85}, LUNGE)),
    (0.45, M({'Spine': 20, 'Head': -8, 'UpperArmNear': -84, 'ForearmNear': -10, 'UpperArmFar': -34, 'ForearmFar': -75}, DEEP)),
    (0.6, M({'Spine': 8, 'Head': -4, 'UpperArmNear': -55, 'ForearmNear': -79, 'UpperArmFar': -24, 'ForearmFar': -85}, LUNGE)),
    (0.75, M({'Spine': 20, 'Head': -8, 'UpperArmNear': -84, 'ForearmNear': -10, 'UpperArmFar': -34, 'ForearmFar': -75}, DEEP)),
    (1, M({'Spine': 10, 'Head': -4, 'UpperArmNear': -55, 'ForearmNear': -79, 'UpperArmFar': -24, 'ForearmFar': -85}, LUNGE)),
], 0.15)
attack('spearAir', [
    (0, M({'Spine': -4, 'UpperArmFar': 30, 'ForearmFar': -116, 'UpperArmNear': 12, 'ForearmNear': -110}, AIR_TUCK)),
    (0.3, M({'Spine': 26, 'Head': -12, 'UpperArmFar': -50, 'ForearmFar': -4, 'UpperArmNear': -46, 'ForearmNear': -12, 'body': 18}, AIR_KICK)),
    (1, M({'Spine': 20, 'Head': -10, 'UpperArmFar': -44, 'ForearmFar': -16, 'UpperArmNear': -40, 'ForearmNear': -20, 'body': 10}, AIR_OPEN)),
], 0.3)
# needle: side-on snap throw with a short step
attack('needle', [
    (0, M({'Spine': -10, 'Head': 4, 'UpperArmFar': -150, 'ForearmFar': -66, 'UpperArmNear': 30, 'ForearmNear': -40}, SET)),
    (0.3, M({'Spine': 16, 'Head': -6, 'UpperArmFar': -88, 'ForearmFar': -4, 'UpperArmNear': 50, 'ForearmNear': -40},
            {'ThighNear': -40, 'ShinNear': 40, 'ThighFar': 30, 'ShinFar': 20, 'FootFar': 16, 'rootY': 5})),
    (1, M({'Spine': 10, 'Head': -4, 'UpperArmFar': -80, 'ForearmFar': -16, 'UpperArmNear': 40, 'ForearmNear': -40},
          {'ThighNear': -36, 'ShinNear': 40, 'ThighFar': 24, 'ShinFar': 26, 'rootY': 5})),
], 0.3)
attack('needleAir', [
    (0, M({'Spine': 10, 'Head': -6, 'UpperArmNear': -40, 'ForearmNear': -50, 'UpperArmFar': -14}, AIR_TUCK)),
    (0.3, M({'Spine': 20, 'Head': -8, 'UpperArmNear': -72, 'ForearmNear': -12, 'UpperArmFar': 10}, AIR_OPEN)),
    (1, M({'Spine': 14, 'UpperArmNear': -60, 'ForearmNear': -28}, AIR_OPEN)),
], 0.3)
# bind: both hands cast the thread forward from a braced stance
attack('bind', [
    (0, M({'Spine': -4, 'UpperArmNear': -60, 'ForearmNear': -60, 'UpperArmFar': -70, 'ForearmFar': -50}, SET)),
    (0.3, M({'Spine': 14, 'Head': -6, 'UpperArmNear': -92, 'ForearmNear': -6, 'UpperArmFar': -98, 'ForearmFar': -10}, LUNGE)),
    (1, M({'Spine': 10, 'UpperArmNear': -90, 'ForearmNear': -10, 'UpperArmFar': -94, 'ForearmFar': -24}, LUNGE, {'rootY': 7})),
], 0.3)
attack('bindAir', [
    (0, M({'Spine': 4, 'UpperArmNear': -60, 'ForearmNear': -49, 'UpperArmFar': -64, 'ForearmFar': -45}, AIR_TUCK)),
    (0.3, M({'Spine': 12, 'UpperArmNear': -92, 'ForearmNear': -9, 'UpperArmFar': -94, 'ForearmFar': -10}, AIR_OPEN)),
    (1, M({'Spine': 8, 'UpperArmNear': -88, 'ForearmNear': -14, 'UpperArmFar': -89, 'ForearmFar': -20}, AIR_OPEN)),
], 0.3)

# charge attacks: bigger, slower, whole body (clearly unlike the basic attacks)
attack('chargeSlash', [
    (0, M({'Spine': -22, 'Head': 10, 'UpperArmFar': -176, 'ForearmFar': -10, 'UpperArmNear': -172, 'ForearmNear': -16}, RISE, {'rootY': -12, 'body': -8}, HAIR_UP)),
    (0.3, M({'Spine': 40, 'Head': -18, 'UpperArmFar': -50, 'ForearmFar': -4, 'UpperArmNear': -46, 'ForearmNear': -8, 'body': 10}, DEEP, {'rootY': 20}, HAIR_UP)),
    (1, M({'Spine': 30, 'Head': -12, 'UpperArmFar': 30, 'ForearmFar': -16, 'UpperArmNear': 26, 'ForearmNear': -20, 'body': 4}, DEEP, {'rootY': 18})),
], 0.3)
attack('whipSpin', [
    (0, M({'Spine': 6, 'UpperArmFar': -84, 'ForearmFar': -4, 'UpperArmNear': 40, 'body': 0}, SQUAT, {'rootY': 12}, HAIR_BACK)),
    (0.5, M({'Spine': 10, 'UpperArmFar': -84, 'ForearmFar': -4, 'UpperArmNear': 40, 'body': 360}, SQUAT, {'rootY': 14}, HAIR_BACK)),
    (1, M({'Spine': 6, 'UpperArmFar': -74, 'ForearmFar': -16, 'UpperArmNear': 40, 'body': 720}, SET)),
], 0.14)
attack('spearCharge', [
    (0, M({'Spine': -10, 'UpperArmFar': 70, 'ForearmFar': -116, 'UpperArmNear': 44, 'ForearmNear': -110}, SQUAT, {'rootY': 16})),
    (0.15, M({'Spine': 40, 'Head': -22, 'UpperArmFar': -84, 'ForearmFar': -4, 'UpperArmNear': -82, 'ForearmNear': -8, 'body': 14},
             {'ThighNear': -90, 'ShinNear': 70, 'FootNear': -10, 'ThighFar': 66, 'ShinFar': 10, 'FootFar': 36, 'rootY': 20}, HAIR_BACK)),
    (1, M({'Spine': 34, 'Head': -18, 'UpperArmFar': -80, 'ForearmFar': -10, 'UpperArmNear': -78, 'ForearmNear': -14, 'body': 10},
          {'ThighNear': -86, 'ShinNear': 70, 'FootNear': -10, 'ThighFar': 62, 'ShinFar': 12, 'FootFar': 34, 'rootY': 19}, HAIR_BACK)),
], 0.15)
attack('needleBurst', [
    (0, M({'Spine': -6, 'UpperArmNear': -60, 'ForearmNear': -60, 'UpperArmFar': 40, 'ForearmFar': -60}, SQUAT, {'rootY': 14})),
    (0.25, M({'Spine': 18, 'Head': -8, 'UpperArmNear': -100, 'ForearmNear': -4, 'UpperArmFar': -60, 'ForearmFar': -6}, RISE, {'rootY': -4}, HAIR_UP)),
    (1, M({'Spine': 10, 'UpperArmNear': -80, 'ForearmNear': -30, 'UpperArmFar': -30, 'ForearmFar': -40}, SET)),
], 0.25)
attack('bindCharge', [
    (0, M({'Spine': 16, 'UpperArmNear': 30, 'ForearmNear': -109, 'UpperArmFar': 36, 'ForearmFar': -105}, SQUAT, {'rootY': 14})),
    (0.3, M({'Spine': -18, 'Head': 10, 'UpperArmNear': -156, 'ForearmNear': -6, 'UpperArmFar': -150, 'ForearmFar': -4}, RISE, {'rootY': -8}, HAIR_UP)),
    (1, M({'Spine': -8, 'Head': 4, 'UpperArmNear': -120, 'ForearmNear': -29, 'UpperArmFar': -114, 'ForearmFar': -25}, SET)),
], 0.3)

# dash attacks: from the dash pose (key 0 = dash) straight into the rushing attack
DASH0 = {k: v for k, v in DASH.items() if k != 'body'}
attack('dashAtkSword', [
    (0, M(DASH0, {'UpperArmFar': 96, 'ForearmFar': -30})),
    (0.15, M({'Spine': 30, 'Head': -22, 'UpperArmFar': -84, 'ForearmFar': -2, 'UpperArmNear': 70, 'ForearmNear': -30}, DEEP, HAIR_BACK)),
    (0.7, M({'Spine': 26, 'Head': -18, 'UpperArmFar': -140, 'ForearmFar': -8, 'UpperArmNear': 76, 'ForearmNear': -30}, DEEP, HAIR_BACK)),
    (1, M({'Spine': 20, 'Head': -12, 'UpperArmFar': -126, 'ForearmFar': -20, 'UpperArmNear': 60, 'ForearmNear': -40}, LUNGE, HAIR_BACK_S)),
], 0.15)
attack('dashAtkWhip', [
    (0, M(DASH0, {'UpperArmFar': 90, 'ForearmFar': -40})),
    (0.15, M({'Spine': 30, 'Head': -20, 'UpperArmFar': -88, 'ForearmFar': -2, 'UpperArmNear': 70, 'ForearmNear': -30}, DEEP, HAIR_BACK)),
    (1, M({'Spine': 22, 'Head': -12, 'UpperArmFar': -60, 'ForearmFar': -20, 'UpperArmNear': 60, 'ForearmNear': -40}, LUNGE, HAIR_BACK_S)),
], 0.15)
attack('dashAtkSpear', [
    (0, M(DASH0, {'UpperArmFar': 60, 'ForearmFar': -100, 'UpperArmNear': 40, 'ForearmNear': -100})),
    (0.15, M({'Spine': 40, 'Head': -26, 'UpperArmFar': -84, 'ForearmFar': -2, 'UpperArmNear': -82, 'ForearmNear': -8, 'body': 8},
             {'ThighNear': -88, 'ShinNear': 76, 'FootNear': -8, 'ThighFar': 64, 'ShinFar': 12, 'FootFar': 34, 'rootY': 19}, HAIR_BACK)),
    (1, M({'Spine': 30, 'Head': -18, 'UpperArmFar': -78, 'ForearmFar': -12, 'UpperArmNear': -76, 'ForearmNear': -14}, DEEP, HAIR_BACK_S)),
], 0.15)
attack('dashAtkNeedle', [
    (0, M(DASH0, {'UpperArmFar': 80, 'ForearmFar': -60})),
    (0.15, M({'Spine': 30, 'Head': -20, 'UpperArmFar': -88, 'ForearmFar': -4, 'UpperArmNear': -84, 'ForearmNear': -10}, DEEP, HAIR_BACK)),
    (1, M({'Spine': 22, 'Head': -12, 'UpperArmFar': -80, 'ForearmFar': -16, 'UpperArmNear': -60, 'ForearmNear': -30}, LUNGE, HAIR_BACK_S)),
], 0.15)
attack('dashAtkBind', [
    (0, M(DASH0)),
    (0.15, M({'Spine': 28, 'Head': -18, 'UpperArmNear': -92, 'ForearmNear': -6, 'UpperArmFar': -98, 'ForearmFar': -10}, DEEP, HAIR_BACK)),
    (1, M({'Spine': 20, 'Head': -12, 'UpperArmNear': -90, 'ForearmNear': -10, 'UpperArmFar': -94, 'ForearmFar': -24}, LUNGE, HAIR_BACK_S)),
], 0.15)
for n in ('dashAtkSword', 'dashAtkWhip', 'dashAtkSpear', 'dashAtkNeedle', 'dashAtkBind'):
    C[n]['face'] = 'effort'
# the old fixed dash attack clip is no longer used
C.pop('dashSlash', None)

anim_json.save(d)
print('clips:', len(C))
