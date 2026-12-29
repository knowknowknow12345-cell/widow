#!/usr/bin/env python3
"""Spear and gun clips (무기 확장). Only replaces these clips (idempotent): python3 scripts/author_anim_v12.py

handX / handY = the front hand's place, px from the feet (rig space, up is minus); the arm reaches it by IK, so the
weapon sits exactly where the hit area is, in any stance. `weapon.level` = the weapon's own direction in degrees
(0 = straight ahead, minus = up), not relative to the forearm. `weapon.len` = length of the spear in front of the
hand / 78 px.

  thrust1       hit 1: quick stab                          thrust2     hit 2: the whole body behind it
  thrustWalk    hit 1 on the upper body, the legs walk      thrustAir   stab in the air (never a spin)
  thrustDash    held out along the dash (upper body)        thrustHold  drawn back while the charge builds
  thrustCharge  charged: the spear grows, she stands still
  gunShot / gunAir / gunDash   shot, recoil of wrist and arm, back (upper body: walking, jumping, dashing go on)"""
import anim_json

d = anim_json.load()
C = d['clips']
FRONT = {'upper_arm_far': 112, 'forearm_far': 113, 'hand_far': 114}
HIT = [{'t': 0.3, 'type': 'hit'}, {'t': 0.3, 'type': 'effect'}]


def w(level=0, ln=1.0, **k): return {'weapon': {'level': level, 'len': ln, **k}}


def legs(near, far, y): return {'Pelvis': 0, 'ThighNear': near[0], 'ShinNear': near[1], 'FootNear': near[2], 'ThighFar': far[0], 'ShinFar': far[1], 'FootFar': far[2], 'rootY': y}


HAIR0 = {'PonytailRoot': 0, 'PonytailMiddle': 0, 'PonytailTip': 0, 'JacketNear': 0, 'JacketTailNear': 0, 'JacketFar': 0, 'JacketTailFar': 0}
def hair(k): return {'PonytailRoot': 24 * k, 'PonytailMiddle': 10 * k, 'PonytailTip': 6 * k, 'JacketTailNear': 20 * k, 'JacketTailFar': 18 * k}


READY = legs((16, 40, -6), (-22, 30, 0), 5)
LUNGE = legs((34, 18, 20), (-46, 50, -4), 7)
DEEP = legs((52, 14, 30), (-66, 66, -4), 13)
SPEAR_Y = -53
# upper body per moment: spine leans / turns into the stab, the near shoulder follows the shaft
BACK = {'Spine': -8, 'Head': 6, 'handX': 8, 'handY': SPEAR_Y + 4}
STAB = {'Spine': 14, 'Head': -10, 'handX': 33, 'handY': SPEAR_Y}

C['thrust1'] = {'duration': 1, 'loop': False, 'full': True, 'impact': 0.3, 'face': 'effort', 'events': HIT, 'order': FRONT, 'keys': [
    [0, {**BACK, **READY, **HAIR0}, w(2, 0.8)],
    [0.3, {**STAB, **LUNGE, **hair(1)}, w(0, 1.1)],
    [0.5, {**STAB, 'Spine': 15, 'handX': 33, **LUNGE, **hair(0.6)}, w(0, 1.1)],
    [0.78, {**STAB, 'Spine': 6, 'Head': -4, 'handX': 28, 'handY': SPEAR_Y + 2, **LUNGE}, w(1, 0.95)],
    [1, {**STAB, 'Spine': 2, 'Head': 0, 'handX': 20, 'handY': SPEAR_Y + 3, **READY}, w(2, 0.85)],
]}
C['thrust2'] = {'duration': 1, 'loop': False, 'full': True, 'impact': 0.3, 'face': 'effort', 'events': HIT, 'order': FRONT, 'keys': [
    [0, {'Spine': -4, 'Head': 2, 'handX': 14, 'handY': SPEAR_Y + 4, **READY, **HAIR0}, w(2, 0.85)],
    [0.17, {'Spine': -18, 'Head': 14, 'handX': -4, 'handY': SPEAR_Y - 2, **legs((8, 52, -8), (-12, 34, 0), 9), **hair(-0.4)}, w(4, 0.8)],
    [0.3, {'Spine': 27, 'Head': -22, 'handX': 36, 'handY': SPEAR_Y, **DEEP, **hair(1.5)}, w(0, 1.25)],
    [0.58, {'Spine': 29, 'Head': -23, 'handX': 36, 'handY': SPEAR_Y, **DEEP, **hair(0.8)}, w(0, 1.25)],
    [0.82, {'Spine': 12, 'Head': -8, 'handX': 32, 'handY': SPEAR_Y + 2, **LUNGE}, w(2, 1)],
    [1, {'Spine': 2, 'Head': 0, 'handX': 18, 'handY': SPEAR_Y + 4, **READY}, w(4, 0.8)],
]}
C['thrustWalk'] = {'duration': 1, 'loop': False, 'impact': 0.3, 'face': 'effort', 'events': HIT, 'order': FRONT, 'keys': [
    [0, {**BACK, 'Spine': 2, 'Head': 2}, w(2, 0.8)],
    [0.3, {**STAB, 'Spine': 21, 'Head': -15, 'handX': 33}, w(0, 1.1)],
    [0.55, {**STAB, 'Spine': 21, 'Head': -15, 'handX': 33}, w(0, 1.1)],
    [1, {**STAB, 'Spine': 10, 'Head': -6, 'handX': 20, 'handY': SPEAR_Y + 3}, w(2, 0.85)],
]}
AIR0 = legs((-20, 60, 10), (-50, 70, 0), 0)
AIR1 = legs((40, 46, 30), (-34, 62, 6), 0)
C['thrustAir'] = {'duration': 1, 'loop': False, 'full': True, 'impact': 0.3, 'face': 'effort', 'events': HIT, 'order': FRONT, 'keys': [
    [0, {'Spine': -12, 'Head': 10, 'handX': 2, 'handY': SPEAR_Y, **AIR0, **HAIR0}, w(3, 0.8)],
    [0.3, {'Spine': 24, 'Head': -20, 'handX': 33, 'handY': SPEAR_Y + 3, **AIR1, **hair(1.4)}, w(0, 1.1)],
    [0.55, {'Spine': 25, 'Head': -20, 'handX': 33, 'handY': SPEAR_Y + 3, **AIR1, **hair(1)}, w(0, 1.1)],
    [1, {'Spine': 8, 'Head': -6, 'handX': 22, 'handY': SPEAR_Y + 4, **legs((14, 44, 16), (-30, 50, 4), 0)}, w(3, 0.85)],
]}
# over the dash: only the arms and a little more lean; hips and legs stay the dash's
C['thrustDash'] = {'duration': 1, 'loop': False, 'impact': 0.3, 'face': 'effort', 'events': HIT, 'order': FRONT, 'keys': [
    [0, {'Spine': 30, 'Head': -26, 'handX': 16, 'handY': -44}, w(2, 0.8)],
    [0.3, {'Spine': 40, 'Head': -36, 'handX': 38, 'handY': -46}, w(0, 1.0)],
    [0.75, {'Spine': 40, 'Head': -36, 'handX': 38, 'handY': -46}, w(0, 1.0)],
    [1, {'Spine': 36, 'Head': -32, 'handX': 34, 'handY': -45}, w(2, 0.85)],
]}
C['thrustHold'] = {'duration': 1, 'loop': False, 'order': FRONT, 'keys': [
    [0, {'Spine': 2, 'Head': 0, 'handX': 22, 'handY': SPEAR_Y + 6}, w(4, 0.8)],
    [1, {'Spine': -8, 'Head': 6, 'handX': 4, 'handY': SPEAR_Y + 4}, w(2, 0.8)],
]}
C['thrustCharge'] = {'duration': 1, 'loop': False, 'full': True, 'impact': 0.3, 'face': 'effort', 'events': HIT, 'order': FRONT, 'keys': [
    [0, {'Spine': -10, 'Head': 8, 'handX': 2, 'handY': SPEAR_Y + 3, **READY, **HAIR0}, w(2, 0.8)],
    [0.2, {'Spine': -20, 'Head': 16, 'handX': -8, 'handY': SPEAR_Y + 1, **legs((6, 58, -8), (-10, 40, 0), 12), **hair(-0.6)}, w(1, 0.8)],
    [0.3, {'Spine': 30, 'Head': -24, 'handX': 36, 'handY': SPEAR_Y + 1, **DEEP, **hair(1.8)}, w(0, 2.3)],
    [0.55, {'Spine': 32, 'Head': -26, 'handX': 36, 'handY': SPEAR_Y + 1, **DEEP, **hair(1)}, w(0, 2.3)],
    [0.7, {'Spine': 26, 'Head': -20, 'handX': 34, 'handY': SPEAR_Y + 1, **DEEP, **hair(0.4)}, w(0, 1.4)],
    [0.85, {'Spine': 12, 'Head': -8, 'handX': 30, 'handY': SPEAR_Y + 3, **LUNGE}, w(2, 1)],
    [1, {'Spine': 0, 'Head': 0, 'handX': 18, 'handY': SPEAR_Y + 5, **READY}, w(4, 0.8)],
]}

SHOT = [{'t': 0, 'type': 'hit'}, {'t': 0, 'type': 'effect'}]


def gun(x, y, spine, head, near):
    def k(t, dx, dy, lv, sp): return [t, {'Spine': spine + sp, 'Head': head - sp * 0.6, 'handX': x + dx, 'handY': y + dy, **near}, w(lv)]
    return {'duration': 1, 'loop': False, 'impact': 0, 'face': 'focus', 'events': SHOT, 'order': FRONT,
            'keys': [k(0, 0, 0, 0, 0), k(0.12, -3, -2, -20, -3), k(0.3, -8, -5, -15, -6), k(0.55, -4, -2, -6, -3), k(0.8, -2, 1, 0, -1), k(1, -4, 4, 6, 0)]}


C['gunShot'] = gun(29, -60, 6, -4, {'UpperArmNear': 14, 'ForearmNear': -34})
C['gunAir'] = gun(29, -60, 8, -6, {'UpperArmNear': 34, 'ForearmNear': -50})
C['gunDash'] = gun(36, -48, 36, -32, {'UpperArmNear': 62, 'ForearmNear': -46})
anim_json.save(d)
print('v12 clips written')
