#!/usr/bin/env python3
"""Cutscene clips of STAGE 02's end and INTERLUDE 02 (no combat use):

  swordHold    the drawn sword held low in front (upper body)
  swordRaise   the sword lifted for the blow (upper body)
  paperPut     she lays the papers on the table (upper body, near arm; the scene places the hand by IK)
  sway         she loses her balance (whole body, loop)
  tableReach   she reaches for the table and her knees go (whole body)
  faint        down on the floor (whole body; ends in the pose of `dead`)

Only replaces these clips (idempotent): python3 scripts/author_anim_v11.py"""
import anim_json

d = anim_json.load()
C = d['clips']
FRONT = {'order': {'upper_arm_far': 112, 'forearm_far': 113, 'hand_far': 114}}

C['swordHold'] = {'duration': 1, 'loop': False, 'face': 'focus', 'keys': [
    [0, {'Spine': 0, 'Head': 0, 'UpperArmFar': -6, 'ForearmFar': -10}, {'weapon': {'angle': -48}}],
    [1, {'Spine': 3, 'Head': -2, 'UpperArmFar': -14, 'ForearmFar': -14}, {'weapon': {'angle': -48}}],
]}
C['swordRaise'] = {'duration': 1, 'loop': False, 'face': 'focus', 'keys': [
    [0, {'Spine': 3, 'Head': -2, 'UpperArmFar': -14, 'ForearmFar': -14}, {'weapon': {'angle': -48}}],
    [1, {'Spine': -5, 'Head': 2, 'UpperArmFar': -128, 'ForearmFar': -34}, {**FRONT, 'weapon': {'angle': -26}}],
]}
C['paperPut'] = {'duration': 1, 'loop': False, 'order': {'upper_arm_near': 112, 'forearm_near': 113, 'hand_near': 114}, 'keys': [
    [0, {'UpperArmNear': -10, 'ForearmNear': -30, 'Spine': 1, 'Head': 0}],
    [1, {'UpperArmNear': -64, 'ForearmNear': -14, 'Spine': 9, 'Head': -4}],
]}
HANG = {'PonytailRoot': -10, 'PonytailMiddle': -6, 'PonytailTip': -4}
C['sway'] = {'duration': 2.2, 'loop': True, 'full': True, 'impact': 0, 'face': 'dead', 'keys': [
    [0, {'Spine': 4, 'Head': 12, 'UpperArmNear': 4, 'UpperArmFar': 0, 'ForearmNear': -6, 'ForearmFar': -8, 'ThighNear': 0, 'ShinNear': 4, 'ThighFar': -4, 'ShinFar': 6, 'body': 0, 'rootY': 1}],
    [0.5, {'Spine': 10, 'Head': 18, 'UpperArmNear': -6, 'UpperArmFar': -10, 'ForearmNear': -10, 'ForearmFar': -14, 'ThighNear': -6, 'ShinNear': 12, 'ThighFar': -10, 'ShinFar': 14, 'body': 4, 'rootY': 3}],
    [1, {'Spine': 4, 'Head': 12, 'UpperArmNear': 4, 'UpperArmFar': 0, 'ForearmNear': -6, 'ForearmFar': -8, 'ThighNear': 0, 'ShinNear': 4, 'ThighFar': -4, 'ShinFar': 6, 'body': 0, 'rootY': 1}],
]}
REACH = {'Spine': 22, 'Head': 14, 'UpperArmNear': -66, 'ForearmNear': -18, 'UpperArmFar': -50, 'ForearmFar': -24,
         'ThighNear': -30, 'ShinNear': 44, 'FootNear': -4, 'ThighFar': -34, 'ShinFar': 46, 'FootFar': -8, 'body': 6, 'rootY': 9}
C['tableReach'] = {'duration': 1, 'loop': False, 'full': True, 'impact': 0, 'face': 'dead', 'keys': [
    [0, {'Spine': 10, 'Head': 18, 'UpperArmNear': -6, 'ForearmNear': -10, 'UpperArmFar': -10, 'ForearmFar': -14, 'ThighNear': -6, 'ShinNear': 12, 'ThighFar': -10, 'ShinFar': 14, 'body': 4, 'rootY': 3}],
    [0.6, REACH],
    [1, {**REACH, 'Spine': 26, 'Head': 20, 'UpperArmNear': -58}],
]}
# her knees, then back and over to the side, as `dead` lies
LIE = dict(C['dead']['keys'][-1][1])
C['faint'] = {'duration': 1, 'loop': False, 'full': True, 'impact': 0, 'face': 'dead', 'keys': [
    [0, {**REACH, 'Spine': 26, 'Head': 20, 'UpperArmNear': -58}],
    [0.35, {'Spine': 16, 'Head': 22, 'UpperArmNear': 8, 'ForearmNear': -20, 'UpperArmFar': 10, 'ForearmFar': -16,
            'ThighNear': -62, 'ShinNear': 112, 'FootNear': 20, 'ThighFar': -50, 'ShinFar': 110, 'FootFar': 20, 'body': -10, 'rootY': 37, **HANG}],
    [0.8, {**LIE, 'body': -84, 'rootY': 37}],
    [0.88, {**LIE, 'body': -86, 'rootY': 35}],
    [1, LIE],
]}
anim_json.save(d)
print('v11 clips written')
