#!/usr/bin/env python3
"""Absorbed AT (AT 능력 흡수): techniques and the absorption scene. Only replaces these clips (idempotent):
python3 scripts/author_anim_v15.py · format as in v12 (handX / handY px from the feet, weapon.level in degrees, + = down).

  plungeSword / plungeSpear   her weapon points straight down; 0-0.3 gathers, 0.3-0.42 is held while she drops,
                              after that she is on one knee over it and rises
  riseSword / riseSpear       feet stay where they are: the weapon comes from behind her heels up over her head
  absorbReach  the hand goes out to what is left (thread) · absorbFlinch  pulled back in surprise
  handLook     she looks at her own hand · handFist  it closes · threadSwing  a light swing of the thread"""
import anim_json

d = anim_json.load()
C = d['clips']
FRONT = {'upper_arm_far': 112, 'forearm_far': 113, 'hand_far': 114}
HIT = [{'t': 0.3, 'type': 'hit'}, {'t': 0.3, 'type': 'effect'}]


def w(level=0, ln=1.0, **k): return {'weapon': {'level': level, 'len': ln, **k}}
def legs(near, far, y): return {'Pelvis': 0, 'ThighNear': near[0], 'ShinNear': near[1], 'FootNear': near[2], 'ThighFar': far[0], 'ShinFar': far[1], 'FootFar': far[2], 'rootY': y}
def hair(k): return {'PonytailRoot': 24 * k, 'PonytailMiddle': 10 * k, 'PonytailTip': 6 * k, 'JacketTailNear': 20 * k, 'JacketTailFar': 18 * k}


HAIR0 = {'PonytailRoot': 0, 'PonytailMiddle': 0, 'PonytailTip': 0, 'JacketNear': 0, 'JacketTailNear': 0, 'JacketFar': 0, 'JacketTailFar': 0}
READY = legs((16, 40, -6), (-22, 30, 0), 5)
WIDE = legs((40, 34, 10), (-44, 58, -6), 12)
KNEEL = legs((74, 92, 0), (-34, 96, 34), 27)
TUCK = legs((58, 96, 14), (14, 92, 20), 0)
DROP = legs((30, 74, 26), (-22, 64, 34), 0)


def plunge(hx, hy, ln, kx, ky):
    return {'duration': 1, 'loop': False, 'full': True, 'impact': 0.3, 'face': 'effort', 'events': HIT, 'order': FRONT, 'keys': [
        [0, {'Spine': 6, 'Head': 4, 'handX': 22, 'handY': -62, **TUCK, **HAIR0}, w(20, 0.8)],
        [0.16, {'Spine': -16, 'Head': 20, 'handX': 14, 'handY': -92, **TUCK, **hair(-0.5)}, w(70, ln)],
        [0.3, {'Spine': 20, 'Head': 8, 'handX': hx, 'handY': hy, **DROP, **hair(-2.4)}, w(90, ln)],
        [0.42, {'Spine': 22, 'Head': 8, 'handX': hx, 'handY': hy, **DROP, **hair(-2.7)}, w(90, ln)],
        [0.46, {'Spine': 40, 'Head': -14, 'handX': kx, 'handY': ky, **KNEEL, **hair(0.8)}, w(90, ln)],
        [0.74, {'Spine': 34, 'Head': -12, 'handX': kx, 'handY': ky - 2, **KNEEL, **hair(0.4)}, w(88, ln)],
        [1, {'Spine': 6, 'Head': 0, 'handX': 20, 'handY': -46, **READY, **HAIR0}, w(20, 0.9)],
    ]}


C['plungeSword'] = plunge(16, -42, 1.05, 24, -40)
C['plungeSpear'] = plunge(15, -52, 1.15, 24, -52)
C['riseSword'] = {'duration': 1, 'loop': False, 'full': True, 'impact': 0.3, 'face': 'effort', 'events': HIT, 'order': FRONT, 'keys': [
    [0, {'Spine': 12, 'Head': -6, 'handX': 14, 'handY': -34, **READY, **HAIR0}, w(60, 0.9)],
    [0.18, {'Spine': 34, 'Head': -22, 'handX': -8, 'handY': -26, **WIDE, **hair(-0.6)}, w(128, 1)],
    [0.3, {'Spine': 14, 'Head': -14, 'handX': 34, 'handY': -46, **WIDE, **hair(0.6)}, w(18, 1.15)],
    [0.4, {'Spine': -12, 'Head': -8, 'handX': 26, 'handY': -84, **READY, **hair(1.6)}, w(-62, 1.2)],
    [0.52, {'Spine': -20, 'Head': -4, 'handX': 8, 'handY': -100, **READY, **hair(1.2)}, w(-108, 1.15)],
    [0.78, {'Spine': -14, 'Head': -2, 'handX': 8, 'handY': -92, **READY, **hair(0.5)}, w(-104, 1)],
    [1, {'Spine': 2, 'Head': 0, 'handX': 20, 'handY': -52, **READY}, w(-20, 0.9)],
]}
C['riseSpear'] = {'duration': 1, 'loop': False, 'full': True, 'impact': 0.3, 'face': 'effort', 'events': HIT, 'order': FRONT, 'keys': [
    [0, {'Spine': 12, 'Head': -6, 'handX': 14, 'handY': -36, **READY, **HAIR0}, w(30, 0.85)],
    [0.18, {'Spine': 28, 'Head': -20, 'handX': 0, 'handY': -26, **WIDE, **hair(-0.6)}, w(24, 0.8)],
    [0.3, {'Spine': 10, 'Head': -16, 'handX': 32, 'handY': -52, **WIDE, **hair(0.8)}, w(-28, 1.15)],
    [0.4, {'Spine': -8, 'Head': -14, 'handX': 24, 'handY': -80, **READY, **hair(1.6)}, w(-72, 1.25)],
    [0.56, {'Spine': -12, 'Head': -12, 'handX': 18, 'handY': -88, **READY, **hair(1)}, w(-82, 1.25)],
    [0.8, {'Spine': -8, 'Head': -8, 'handX': 18, 'handY': -78, **READY, **hair(0.4)}, w(-76, 1)],
    [1, {'Spine': 2, 'Head': 0, 'handX': 18, 'handY': -50, **READY}, w(-10, 0.85)],
]}


def pose(a, b, **k): return {'duration': 1, 'loop': False, 'order': FRONT, **k, 'keys': [[0, a], [1, b]]}


NEAR = {'UpperArmNear': 6, 'ForearmNear': -10}
C['absorbReach'] = pose({'Spine': 2, 'Head': 0, 'handX': 14, 'handY': -44, **NEAR}, {'Spine': 7, 'Head': -8, 'handX': 32, 'handY': -64, 'UpperArmNear': -6, 'ForearmNear': -14})
C['absorbFlinch'] = pose({'Spine': 7, 'Head': -8, 'handX': 32, 'handY': -64, **NEAR}, {'Spine': -12, 'Head': 6, 'handX': 13, 'handY': -66, 'UpperArmNear': -26, 'ForearmNear': -46}, face='effort')
C['handLook'] = pose({'Spine': 2, 'Head': 2, 'handX': 15, 'handY': -48, **NEAR}, {'Spine': 5, 'Head': 15, 'handX': 17, 'handY': -58, 'UpperArmNear': 4, 'ForearmNear': -16})
C['handFist'] = {'duration': 1, 'loop': False, 'order': FRONT, 'keys': [
    [0, {'Spine': 5, 'Head': 15, 'handX': 17, 'handY': -58, 'UpperArmNear': 4, 'ForearmNear': -16}],
    [0.4, {'Spine': 5, 'Head': 14, 'handX': 14, 'handY': -62, 'UpperArmNear': 4, 'ForearmNear': -18}],
    [0.7, {'Spine': 5, 'Head': 14, 'handX': 14, 'handY': -61, 'UpperArmNear': 4, 'ForearmNear': -18}],
    [1, {'Spine': 5, 'Head': 13, 'handX': 17, 'handY': -58, 'UpperArmNear': 4, 'ForearmNear': -16}]]}
C['threadSwing'] = {'duration': 1, 'loop': False, 'order': FRONT, 'keys': [
    [0, {'Spine': 5, 'Head': 0, 'handX': 14, 'handY': -50, **NEAR}],
    [0.3, {'Spine': 8, 'Head': -4, 'handX': 4, 'handY': -40, **NEAR}],
    [0.65, {'Spine': -4, 'Head': -8, 'handX': 28, 'handY': -80, **NEAR}],
    [1, {'Spine': 0, 'Head': -4, 'handX': 26, 'handY': -72, **NEAR}]]}
anim_json.save(d)
print('v15 clips written')
