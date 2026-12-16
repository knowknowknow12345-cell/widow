"""Authoring pass v6 — now ONLY the charged sword attack (chargeSlash: sword overhead, slammed into the floor),
the wall climb down pose (v6 WallSlide, kept by request), the new wall climb up crawl, no charge-hold
clips and upper-body-only needle shots.

The rest of the v6 reference-based motions (run / dash / jump / wall / ceiling / wire / other attacks) were
rejected by the user and reverted to the earlier motions (commit b3b520d, author_anim_v5.py); their v6
values stay in git history (commit 0a2f3d8, scripts/author_anim_v6.py).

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

# ================================================================ combat (ref5)
# whole-body attack clips: `full` (legs, pelvis, root, hair, coat) + `impact` (hit pose time, synced to
# the active-start frame) + `events` at impact. Stances (front = far leg forward):
LUNGE = {'Pelvis': 0, 'ThighFar': -58, 'ShinFar': 62, 'FootFar': -6, 'ThighNear': 38, 'ShinNear': 18, 'FootNear': 22, 'rootY': 9}
DEEP = {'Pelvis': 0, 'ThighFar': -80, 'ShinFar': 92, 'FootFar': -10, 'ThighNear': 56, 'ShinNear': 14, 'FootNear': 30, 'rootY': 17}
WIDE = {'Pelvis': 0, 'ThighFar': -44, 'ShinFar': 40, 'FootFar': -4, 'ThighNear': 40, 'ShinNear': 24, 'FootNear': 16, 'rootY': 8}
SET = {'Pelvis': 0, 'ThighFar': -28, 'ShinFar': 36, 'FootFar': 0, 'ThighNear': 16, 'ShinNear': 46, 'FootNear': -6, 'rootY': 6}


def attack(name, keys, impact, events, face=None, duration=1):
    clip(name, duration, keys, impact=impact, full=True, events=[{'t': impact, 'type': e} for e in events], face=face)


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


# ================================================================ wall climb (user request)
# down: the v6 WallSlide pose (kept): one hand up on the wall, looking down, knees bent; the far hand free
SLIDE = M({'Spine': 14, 'Head': 22, 'UpperArmNear': -150, 'ForearmNear': -20, 'UpperArmFar': -20, 'ForearmFar': -90},
          {'ThighFar': -76, 'ShinFar': 116, 'ThighNear': -50, 'ShinNear': 106, 'rootY': 8}, {'PonytailRoot': -20, 'PonytailMiddle': -6})
clip('wallClimbDown', 0.4, [key(0, SLIDE, free=['armFar'], order=NEAR_FRONT), key(1, SLIDE, free=['armFar'], order=NEAR_FRONT)], loop=True)

# up: drawn TURNED TOWARD the wall (AnimationController.WALL_FACING_CLIPS, wall in front = +x). Chest pressed to
# the wall (rootX, lean in), looking up, crawling hand over hand with BOTH hands (IK keeps the hands and feet
# on the wall plane), the knee under the lower hand comes up. Both arms are drawn over the head and hair.
CRAWL = {'rootX': -3, 'Spine': 6, 'Head': -26}
UP_A = M(CRAWL, {'UpperArmFar': -176, 'ForearmFar': -4, 'UpperArmNear': -128, 'ForearmNear': -40,
                 'ThighFar': -20, 'ShinFar': 40, 'FootFar': -10, 'ThighNear': -70, 'ShinNear': 112, 'FootNear': -10, 'rootY': 2}, HAIR_REST)
UP_M = M(CRAWL, {'UpperArmFar': -152, 'ForearmFar': -22, 'UpperArmNear': -152, 'ForearmNear': -22,
                 'ThighFar': -46, 'ShinFar': 80, 'FootFar': -10, 'ThighNear': -46, 'ShinNear': 80, 'FootNear': -10, 'rootY': 0}, HAIR_REST)
UP_B = M(CRAWL, {'UpperArmFar': -128, 'ForearmFar': -40, 'UpperArmNear': -176, 'ForearmNear': -4,
                 'ThighFar': -70, 'ShinFar': 112, 'FootFar': -10, 'ThighNear': -20, 'ShinNear': 40, 'FootNear': -10, 'rootY': 2}, HAIR_REST)
clip('wallClimbUp', 0.5, [key(0, UP_A, face='focus'), key(0.25, UP_M, face='focus'), key(0.5, UP_B, face='focus'),
                          key(0.75, UP_M, face='focus'), key(1, UP_A, face='focus')], loop=True)


# ================================================================ user requests
# no charge-hold motion: holding X keeps the movement pose (charge shown by effect / HUD only)
for n in ('charge', 'chargeStart', 'chargeComplete', 'chargeFull'):
    C.pop(n, None)
# needle shots are upper-body only: the legs follow the movement (run cycle while moving, idle stance
# when standing still, jump / fall in the air) instead of taking an attack stance
for n in ('needle', 'needleAir', 'needleBurst'):
    C[n].pop('full', None)

# needle (basic / air): ONLY the arms move; torso, head and root stay with the movement clip. The charged
# needle (needleBurst) keeps its upper-body motion.
ARM_CH = ('UpperArmNear', 'ForearmNear', 'HandNear', 'UpperArmFar', 'ForearmFar', 'HandFar')
for n in ('needle', 'needleAir'):
    C[n]['keys'] = [[k[0], {b: v for b, v in k[1].items() if b in ARM_CH}] + k[2:] for k in C[n]['keys']]

# air charge attacks (sword / spear): the ground charge upper body with air legs and no root drop
LEG_CH = ('Pelvis', 'ThighNear', 'ShinNear', 'FootNear', 'ThighFar', 'ShinFar', 'FootFar', 'rootY', 'rootX')
TUCK = {'ThighNear': -92, 'ShinNear': 104, 'FootNear': 24, 'ThighFar': -34, 'ShinFar': 102, 'FootFar': 20}
AIR = {'ThighNear': -62, 'ShinNear': 50, 'FootNear': 20, 'ThighFar': 30, 'ShinFar': 62, 'FootFar': 22}
STREAM = {'ThighNear': 30, 'ShinNear': 30, 'FootNear': 30, 'ThighFar': 56, 'ShinFar': 24, 'FootFar': 30}


def air_from(src, legs_for):
    """keys of clip `src` with its legs / root replaced: legs_for(t) gives the air legs of each key"""
    out = []
    for k in C[src]['keys']:
        pose = {b: v for b, v in k[1].items() if b not in LEG_CH}
        pose.update(legs_for(k[0]))
        out.append([k[0], pose] + k[2:])
    return out


cs = C['chargeSlash']
C['chargeSlashAir'] = {'duration': 1, 'loop': False, 'full': True, 'impact': cs['impact'], 'face': cs.get('face', 'effort'),
                       'events': [{'t': cs['impact'], 'type': 'hit'}, {'t': cs['impact'], 'type': 'effect'}],
                       'keys': air_from('chargeSlash', lambda t: TUCK if t < cs['impact'] else AIR)}
sc = C['spearCharge']
C['spearChargeAir'] = {'duration': 1, 'loop': False, 'full': True, 'impact': sc['impact'], 'face': sc.get('face', 'effort'),
                       'events': [{'t': sc['impact'], 'type': 'hit'}],
                       'keys': air_from('spearCharge', lambda t: TUCK if t < sc['impact'] else STREAM)}
if 'order' in sc:
    C['spearChargeAir']['order'] = sc['order']

# needle attacks: shot from the LEFT hand (the near arm, socket handL). Basic / air: only the left arm moves.
# Charged / dash needle: the right (far) arm has no keys any more, so it stays with the movement pose.
FAR_ARM = ('UpperArmFar', 'ForearmFar', 'HandFar')
C['needle']['keys'] = [[0, {'UpperArmNear': -40, 'ForearmNear': -72}], [0.3, {'UpperArmNear': -88, 'ForearmNear': -4}],
                       [0.5, {'UpperArmNear': -92, 'ForearmNear': -10}], [1, {'UpperArmNear': -80, 'ForearmNear': -18}]]
for n in ('needleAir', 'needleBurst', 'dashAtkNeedle'):
    C[n]['keys'] = [[k[0], {b: v for b, v in k[1].items() if b not in FAR_ARM}] + k[2:] for k in C[n]['keys']]

# ================================================================ sword combo v7 (user request)
# 1 horizontal cut, 2 rising cut, 3 big overhead downward cut: standing 3-hit combo with the front (far)
# leg forward. The walking slash (slashWalk) is upper body only: the legs keep the run cycle.
# D = Spine + UpperArmFar + ForearmFar is the forearm direction (0 down, -90 forward, -180 up, +90 back);
# the blade points along D + weapon.angle. The near arm is set by the two-hand grip IK in game.
H1_WIND = {'Spine': -10, 'Head': 4, 'UpperArmFar': 70, 'ForearmFar': -40, 'UpperArmNear': 40, 'ForearmNear': -60}
H1_HIT = {'Spine': 12, 'Head': -8, 'UpperArmFar': -98, 'ForearmFar': -4, 'UpperArmNear': -60, 'ForearmNear': -30}
H1_END = {'Spine': 14, 'Head': -8, 'UpperArmFar': -96, 'ForearmFar': -10, 'UpperArmNear': -50, 'ForearmNear': -40}
attack('slash1', [
    key(0, M(H1_WIND, SET, HAIR_REST), weapon={'angle': 90}),
    key(0.3, M(H1_HIT, LUNGE, HAIR_BACK_S), weapon={'angle': 0}),
    key(1, M(H1_END, LUNGE), weapon={'angle': 0}),
], 0.3, ['hit', 'effect'], face='effort')

V2_WIND = {'Spine': 20, 'Head': -10, 'UpperArmFar': 24, 'ForearmFar': -14, 'UpperArmNear': 10, 'ForearmNear': -30}
V2_HIT = {'Spine': -4, 'Head': -6, 'UpperArmFar': -146, 'ForearmFar': -8, 'UpperArmNear': -120, 'ForearmNear': -20}
V2_END = {'Spine': -10, 'Head': -8, 'UpperArmFar': -168, 'ForearmFar': -10, 'UpperArmNear': -150, 'ForearmNear': -20}
attack('slash2', [
    key(0, M(V2_WIND, WIDE, {'rootY': 13}, HAIR_REST), weapon={'angle': 40}),
    key(0.35, M(V2_HIT, LUNGE, {'rootY': 4}, HAIR_UP), order=FAR_FRONT, weapon={'angle': 0}),
    key(1, M(V2_END, LUNGE, {'rootY': 3}), order=FAR_FRONT, weapon={'angle': 0}),
], 0.35, ['hit', 'effect'], face='effort')

D3_WIND = {'Spine': -16, 'Head': 6, 'UpperArmFar': -176, 'ForearmFar': -24, 'UpperArmNear': -150, 'ForearmNear': -40}
D3_HIT = {'Spine': 30, 'Head': -16, 'UpperArmFar': -76, 'ForearmFar': -6, 'UpperArmNear': -20, 'ForearmNear': -30}
D3_END = {'Spine': 32, 'Head': -14, 'UpperArmFar': -34, 'ForearmFar': -10, 'UpperArmNear': 0, 'ForearmNear': -40}
attack('slash3', [
    key(0, M(D3_WIND, SET, {'rootY': 2}, HAIR_REST), order=FAR_FRONT, weapon={'angle': 0}),
    key(0.35, M(D3_HIT, DEEP, HAIR_BACK), weapon={'angle': 10}),
    key(1, M(D3_END, DEEP), weapon={'angle': -20}),
], 0.35, ['hit', 'effect'], face='effort')
C['slash3'].pop('order', None)

# walking slash: the horizontal cut on the upper body only (no `full`): the run cycle keeps the legs
clip('slashWalk', 1, [
    key(0, dict(H1_WIND, Spine=4), weapon={'angle': 90}),
    key(0.3, dict(H1_HIT, Spine=16), weapon={'angle': 0}),
    key(1, dict(H1_END, Spine=16), weapon={'angle': 0}),
], impact=0.3, events=[{'t': 0.3, 'type': 'hit'}, {'t': 0.3, 'type': 'effect'}], face='effort')


anim_json.save(d)
print('clips:', len(C))
