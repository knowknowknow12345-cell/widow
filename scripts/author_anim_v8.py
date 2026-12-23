"""Authoring pass v8 — swimming (STAGE 02 명세 28), made from the existing parts only.

  swimIdle   treading water: arms sculling, legs paddling slowly
  swim       forward: long breast strokes, body leaning into the water (AnimationController adds the pitch
             of the real climb / dive on top)
  swimUp     rising (Z held): arms pull down, legs kick
  swimDown   sinking fast (↓ held): slim, arms trailing up

Only adds / replaces these four clips (idempotent). Conventions as in author_anim_v6.py (degrees relative
to the rest pose, facing +x; thigh/upper arm - = forward, shin + = knee bends, forearm - = elbow bends,
spine + = leans forward, head - = looks forward/up). The lean stays under ~35 degrees: the collider is the
upright 20 x 80 box, and a flat body would reach through walls.
Check with: node scripts/pose-check.mjs  and  node scripts/pose-sheet.mjs
"""
import anim_json

d = anim_json.load()
C = d['clips']


def clip(name, duration, keys, loop=False):
    C[name] = {'duration': duration, 'loop': loop, 'keys': [list(k) for k in keys]}


def hair(root, mid, tip, tails):
    return {'PonytailRoot': root, 'PonytailMiddle': mid, 'PonytailTip': tip, 'JacketTailNear': tails, 'JacketTailFar': tails - 3}


def arms(near, near_fore, far, far_fore):
    return {'UpperArmNear': near, 'ForearmNear': near_fore, 'UpperArmFar': far, 'ForearmFar': far_fore}


def legs(tn, sn, fn, tf, sf, ff):
    return {'ThighNear': tn, 'ShinNear': sn, 'FootNear': fn, 'ThighFar': tf, 'ShinFar': sf, 'FootFar': ff}


# ---------------------------------------------------------------- treading water
A = {'Spine': 4, 'Head': -2, 'rootY': 0}
clip('swimIdle', 1.5, [
    [0, {**A, **arms(-58, -34, 46, -30), **legs(-52, 58, 24, -4, 34, 30), **hair(34, 14, 10, 20)}],
    [0.25, {**A, 'rootY': -1, **arms(-42, -52, 30, -48), **legs(-38, 34, 30, -20, 52, 26), **hair(40, 18, 16, 24)}],
    [0.5, {**A, **arms(-30, -30, 48, -26), **legs(-22, 40, 30, -34, 56, 24), **hair(36, 12, 8, 20)}],
    [0.75, {**A, 'rootY': 1, **arms(-46, -50, 30, -46), **legs(-36, 62, 24, -18, 30, 30), **hair(30, 10, 4, 16)}],
    [1, {**A, **arms(-58, -34, 46, -30), **legs(-52, 58, 24, -4, 34, 30), **hair(34, 14, 10, 20)}],
], loop=True)

# ---------------------------------------------------------------- forward stroke: glide, pull, push, recover
B = {'body': 30, 'Spine': 6, 'Head': -26}
glide = {**B, **arms(-152, -8, -128, -10), **legs(-2, 8, 44, 26, 10, 44), **hair(46, 16, 10, 34)}
pull = {**B, 'Spine': 10, **arms(-92, -24, -62, -34), **legs(-14, 26, 40, 22, 22, 42), **hair(48, 18, 16, 36)}
push = {**B, 'Spine': 8, 'Head': -28, **arms(14, -16, 52, -14), **legs(-46, 74, 34, 6, 52, 40), **hair(44, 14, 8, 38)}
reach = {**B, 'Spine': 2, **arms(-62, -92, -30, -96), **legs(-26, 40, 40, 34, 12, 44), **hair(42, 14, 12, 32)}
clip('swim', 0.78, [[0, glide], [0.3, pull], [0.55, push], [0.78, reach], [1, glide]], loop=True)

# ---------------------------------------------------------------- rising
U = {'body': 6, 'Spine': 0, 'Head': -16}
upA = {**U, **arms(-160, -10, -140, -12), **legs(-24, 30, 34, 4, 20, 36), **hair(6, 2, 0, 4)}
upB = {**U, 'Spine': 4, **arms(-84, -30, -20, -44), **legs(-10, 16, 38, 16, 14, 38), **hair(2, 0, 0, 0)}
upC = {**U, 'Spine': 5, **arms(16, -14, 36, -18), **legs(-40, 62, 30, 2, 46, 34), **hair(-2, -2, -2, -2)}
clip('swimUp', 0.62, [[0, upA], [0.3, upB], [0.6, upC], [1, upA]], loop=True)

# ---------------------------------------------------------------- sinking fast
D = {'Spine': 3, 'Head': 8}
downA = {**D, **arms(-134, -30, 118, 18), **legs(-22, 24, 30, 8, 14, 30), **hair(78, 26, 16, 34)}
downB = {**D, **arms(-142, -26, 126, 14), **legs(-18, 20, 32, 4, 18, 28), **hair(84, 30, 24, 38)}
clip('swimDown', 0.7, [[0, downA], [0.5, downB], [1, downA]], loop=True)

anim_json.save(d)
print('swimIdle, swim, swimUp, swimDown written')
