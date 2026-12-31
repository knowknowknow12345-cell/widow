"""People of INTERLUDE 02 (꿈, 병실): Widow in the hospital gown, her husband, and the poses of Widow at home.
Widow at home is the real rig of the past Widow (assets/characters/protagonist_past, src/animation/HomeWidow.ts): this
file only says how she sits, turns and speaks (`home` of people.json: poses, no picture).

    python3 scripts/build_interlude02_people.py [preview.png]

Widow's head is her own: the parts of the rig (assets/characters/protagonist/parts, nothing redrawn), only the ponytail is
left out and loose hair hangs behind it. The husband's face has not been decided: his head is bent or turned
away in every cel. To give him a real design, replace husband.png (same cels) or HEAD_OF_HUSBAND below.
Writes assets/characters/interlude02/{widow_gown,husband}.png / people.json, in colour (the dream
takes the colour out while drawing).
"""
import json, sys
from math import sin, cos, pi, atan2, acos, hypot, radians, ceil
from pathlib import Path
from PIL import Image
from stage_pixels import Pen, canvas, outline
from build_stage01_people import segment

ROOT = Path(__file__).resolve().parents[1] / 'assets' / 'characters'
OUT, PARTS = ROOT / 'interlude02', ROOT / 'protagonist' / 'parts'
OUT.mkdir(exist_ok=True)
RIG = {p['name']: p for p in json.loads((ROOT / 'protagonist' / 'rig.json').read_text())['parts']}
W, H, X, Y = 144, 120, 68, 116
INK = '#1a121f'
SKIN = ('#9c6a68', '#d9a79c', '#f0c9bb', '#fbded3')
HAIR = ['#5a4562', '#a491a4', '#cdb8c6', '#efe0eb', '#fcf2f9']
GOLD = '#f2cc63'
KNIT = ('#8a7a72', '#c3b3a4', '#e6dacb', '#fbf5ea')
JEANS = ('#1f2740', '#3a4a70', '#5a6f9a', '#86a0c4')
GOWN = ('#5b7f8c', '#9cc0c8', '#cfe5e6', '#f3fbfa')
SHIRT = ('#24423f', '#3f6a62', '#5f9285', '#8fc0ae')
CHINO = ('#4a3c2c', '#7a6549', '#a58d68', '#cdb68c')
HIS = ('#1c1719', '#332a2b', '#51433f')


def ik(a, h, u, f, up=False):
    """Middle joint between `a` and `h` (bones u, f); `up`: the upper one of the two."""
    dx, dy = h[0] - a[0], h[1] - a[1]
    d = max(1, min(u + f - .1, hypot(dx, dy)))
    th, k = atan2(dy, dx), acos(max(-1, min(1, (u * u + d * d - f * f) / (2 * u * d))))
    q = [(a[0] + cos(th + s * k) * u, a[1] + sin(th + s * k) * u) for s in (1, -1)]
    q.sort(key=lambda p: p[1])
    return q[0 if up else 1], (a[0] + cos(th) * d, a[1] + sin(th) * d)


def her_head(face):
    """24 px of the rig, one to one. face: open / shut / smile / laugh / talk / down."""
    im = canvas(60, 60)                                       # the neck joint (1, -73) sits at (30, 40)
    def put(name, image=None):
        p = RIG[name]
        im.alpha_composite(Image.open(PARTS / ((image or p['image']) + '.png')).convert('RGBA'), (30 - 1 + p['x'], 40 + 73 + p['y']))
    put('neck'); put('head_base')
    if face in ('shut', 'laugh', 'smile', 'down', 'smileTalk', 'shutTalk'): put('eye_closed_far'); put('eye_closed_near')
    else: put('eye_far'); put('eye_near')
    mouth = {'laugh': 'mouth_open', 'talk': 'mouth_open', 'smileTalk': 'mouth_open', 'shutTalk': 'mouth_open', 'smile': 'mouth_smile', 'bright': 'mouth_smile', 'brightTalk': 'mouth_open', 'downTalk': 'mouth_open'}.get(face, 'mouth_idle')
    put('mouth', mouth); put('beauty_mark'); put('hair_front')
    return im


def his_head(face):
    """HEAD_OF_HUSBAND: seen from behind and the side; hair, an ear, the edge of a cheek. No features."""
    im = canvas(60, 60)
    b = Pen(im, 30, 40)
    b.p(SKIN[1], -5, 2, -5, -6, 4, -6, 5, 2); b.p(SKIN[2], 0, 2, 0, -6, 4, -6, 5, 2)
    b.p(INK, -11, -10, -12, -18, -8, -25, 0, -27, 8, -25, 12, -18, 12, -9, 8, -2, 1, 0, -7, -4)
    b.p(SKIN[1], 3, -3, 4, -15, 11, -15, 11, -9, 7, -3); b.p(SKIN[2], 6, -5, 7, -14, 10, -14, 10, -9)
    b.p(HIS[1], -10, -9, -11, -17, -7, -24, 0, -26, 7, -24, 11, -18, 11, -12, 9, -14, 7, -10, 5, -14, 4, -5, -1, -2, -7, -5)
    b.l(HIS[2], -8, -18, -4, -23, 2, -24); b.l(HIS[2], -7, -13, -3, -19, 3, -21); b.l(HIS[2], 3, -18, 8, -20); b.l(HIS[0], -5, -5, -1, -12); b.l(HIS[0], 1, -4, 3, -12)
    b.r(INK, 2, -13, 4, 6); b.r(SKIN[2], 3, -12, 2, 4); b.r(SKIN[1], 3, -9, 2, 1)
    return im


def loose_hair(b, x, y, tilt, sway, back=0, floor=-2):
    """Hangs from her head (neck joint x, y): long, straight down, never through the floor (`floor`)."""
    s, g = sway, min(1, (floor - y) / 44)
    for i, (c, a, w, l) in enumerate(((HAIR[0], -12, 17, 44), (HAIR[1], -11, 15, 42), (HAIR[2], -10, 12, 40), (HAIR[3], -9, 8, 36), (HAIR[4], -7, 4, 27))):
        l *= g
        b.p(c, x + a + 4 + tilt, y - 17 + i, x + a + w - 3 + tilt * .7, y - 17 + i, x + a + w + tilt * .5, y - 8, x + a + w - 2 + s * .4, y + 6, x + a + w - 3 + s, y + l - 12 * g, x + a + w * .55 + s, y + l, x + a + w * .3 + s, y + l - 4, x + a - 3 + s * 1.2 - back, y + l - 1, x + a - 4 + s * .8 - back, y + 14 * g, x + a - 1 + tilt * .8, y - 6)
    for k, c in ((-13, HAIR[2]), (-9, HAIR[1]), (-5, HAIR[1]), (0, HAIR[2])): b.l(c, x + k + 2 + tilt * .6, y - 8, x + k + s * .5, y + 12 * g, x + k + 1 + s, y + 33 * g)


def spread_hair(b, x, y):
    """Spread over the pillow behind her head (head centre x, y)."""
    for i, c in enumerate((HAIR[0], HAIR[1], HAIR[2], HAIR[3])):
        b.p(c, x + 9, y - 9 + i, x - 6, y - 14 + i, x - 20 + i, y - 9 + i, x - 27 + i * 2, y + 2, x - 22 + i * 2, y + 9 - i, x - 13, y + 14 - i, x + 2, y + 13 - i, x + 12, y + 8 - i)
    for q in (-6, -1, 4, 9): b.l(HAIR[1], x - 2, y + q * .6, x - 14, y + q, x - 21, y + q * .8 + 1)


def tool(b, x, y, a, kind):
    if kind == 'driver':
        u, v = cos(a), sin(a)
        b.l(INK, x - u * 5, y - v * 5, x + u * 4, y + v * 4, w=5); b.l('#c25a4a', x - u * 4, y - v * 4, x + u * 3, y + v * 3, w=3)
        b.l(INK, x + u * 4, y + v * 4, x + u * 13, y + v * 13, w=3); b.l('#c9d2da', x + u * 4, y + v * 4, x + u * 13, y + v * 13)
    if kind == 'sheet':                                       # the instructions, seen from behind / the side
        b.p(INK, x - 3, y - 15, x + 13, y - 18, x + 16, y + 4, x, y + 7); b.p('#f3eee0', x - 2, y - 14, x + 12, y - 17, x + 15, y + 3, x + 1, y + 6); b.l('#c9c0aa', x + 5, y - 15, x + 8, y + 4)
        for i in range(4): b.l('#8f97a2', x + 1, y - 10 + i * 4, x + 4, y - 11 + i * 4); b.l('#8f97a2', x + 9, y - 12 + i * 4, x + 12, y - 13 + i * 4)
    if kind == 'screw': b.r(INK, x + 1, y - 4, 4, 5); b.r('#d9e0e6', x + 2, y - 3, 2, 3)


def person(who, hip=(0, -45), lean=0, head=0, face='open', near=(-4, 22), far=(6, 22), feet=((-7, -4), (7, -4)), sway=0, hold=None, up=0, nod=(0, 0), legs=True, elbow=(False, False), far_first=True, knees=True):
    """near / far: hands from the shoulders. feet: near, far (None: under a cover). hold: (kind, angle, near or far hand)."""
    im = canvas(W, H)
    b = Pen(im, X, Y)
    man, gown = who == 'husband', who == 'gown'
    top, low = (SHIRT, CHINO) if man else (GOWN, GOWN) if gown else (KNIT, JEANS)
    k = 1.07 if man else 1
    L = radians(lean)
    U, F = (sin(L), -cos(L)), (cos(L), sin(L))
    def t(f, u): return (hip[0] + F[0] * f + U[0] * u, hip[1] + F[1] * f + U[1] * u)
    sn, sf, nk = t(-6 * k, 21 * k + up), t(6 * k, 20 * k + up), t(0, 27 * k + up)
    wide = 1.18 if man else 1
    def hand(p, s, ring):
        b.p(INK, p[0] - 4, p[1] - 3, p[0] - 1, p[1] - 5, p[0] + 3, p[1] - 4, p[0] + 4, p[1], p[0] + 2, p[1] + 4, p[0] - 3, p[1] + 4); b.r(s, p[0] - 2, p[1] - 3, 5, 6); b.r(SKIN[3], p[0] - 1, p[1] - 3, 3, 2)
        if ring: b.r(GOLD, p[0] - 1, p[1] + 1, 3, 1)
    def arm(is_far):
        s, h0 = (sf, far) if is_far else (sn, near)
        e, h = ik(s, (s[0] + h0[0], s[1] + h0[1]), 12.5 * k, 12 * k, elbow[1 if is_far else 0])
        if man: segment(b, e, h, 3.6, SKIN, is_far)
        segment(b, s, e, 5.4 * wide * (.92 if is_far else 1), top, is_far)
        if not man: segment(b, e, h, 4.6, top, is_far)
        if hold and hold[2] == ('far' if is_far else 'near'): tool(b, h[0], h[1], hold[1], hold[0])
        hand(h, SKIN[1] if is_far else SKIN[2], is_far != man)
        return h
    def leg(is_far):
        q = feet[1 if is_far else 0]
        a = t(4 if is_far else -4, 0)
        m, f = ik(a, q, 20 * k, 20 * k, knees if isinstance(knees, bool) else knees[1 if is_far else 0])
        segment(b, a, m, 7 * wide, low, is_far); segment(b, m, f, 5.6 * wide, low, is_far)
        fx, fy = f
        b.p(INK, fx - 5, fy - 3, fx + 2, fy - 3, fx + 10, fy + 1, fx + 10, fy + 5, fx - 5, fy + 5); b.p(['#cfc6bb', '#efe8de'][not is_far] if not man else ['#6a6f7a', '#8f96a3'][not is_far], fx - 4, fy - 2, fx + 1, fy - 2, fx + 8, fy + 1, fx + 9, fy + 3, fx - 4, fy + 3)
    flat = lean < -35
    if not man and flat: spread_hair(b, nk[0] + U[0] * 12, nk[1] + U[1] * 12)
    elif not man: loose_hair(b, nk[0], nk[1], -head * .1 + lean * -.02, sway, 2 if gown else 0, -1 if gown else -3)
    if legs: leg(True)
    if far_first: arm(True)
    if legs: leg(False)
    # body: hip to shoulders, soft cloth
    def poly(c, *a): b.p(c, *[v for f, u in zip(a[::2], a[1::2]) for v in t(f * wide, u * k + (up if u > 12 else 0))])
    if man: poly(INK, -9, -5, 8, -5, 9, 8, 10, 22, 4, 26, -5, 26, -11, 21, -10, 8); poly(top[1], -8, -4, 7, -4, 8, 8, 9, 21, 3, 25, -4, 25, -10, 20, -9, 8); poly(top[2], -2, -3, 6, -3, 7, 8, 8, 20, 3, 24, -2, 22); poly(top[3], 3, 6, 6, 8, 7, 19, 4, 21); poly(top[0], -8, -4, -3, -4, -6, 8, -9, 9); poly(SKIN[1], -3, 24, 3, 24, 2, 27, -2, 27)
    else:
        poly(INK, -9, -6, 8, -6, 8, 7, 11, 13, 8, 21, 3, 25, -5, 25, -10, 21, -8, 9); poly(top[1], -8, -5, 7, -5, 7, 7, 10, 13, 7, 20, 3, 24, -4, 24, -9, 20, -7, 9); poly(top[2], -3, -4, 6, -4, 6, 7, 9, 13, 6, 19, 2, 23, -3, 22, -4, 9); poly(top[3], 3, 9, 8, 13, 6, 17, 2, 16)
        poly(top[0], -8, -5, 7, -5, 7, -3, -8, -3)
        for i in range(-7, 7, 2): poly(top[1], i, -5, i + 1, -5, i + 1, -3, i, -3)
        poly(top[3], -4, 22, 5, 21, 5, 24, -4, 25)
        if gown: [poly('#7fa9b4', i, u, i + 1.4, u, i + 1.4, u + 1.4, i, u + 1.4) for u in (0, 6, 12, 18) for i in (-5 + u % 4, 0, 4)]
    hd = (his_head if man else her_head)(face)
    ang = -(head + lean * (.55 if not gown else 1))
    if abs(ang) > 1.5: hd = hd.rotate(ang, center=(30, 38), resample=Image.NEAREST)
    im.alpha_composite(hd, (round(X + nk[0] - 30 + nod[0]), round(Y + nk[1] - 40 + nod[1])))
    if not man and not flat:                                  # one lock in front of the near shoulder
        x, y = nk[0] - 9, nk[1] - 5
        g = min(1, (-4 - y) / 30)
        b.p(HAIR[0], x - 2, y - 3, x + 4, y - 3, x + 4 + sway * .4, y + 12, x + 1 + sway, y + 27 * g, x - 3 + sway * .5, y + 12); b.p(HAIR[3], x - 1, y - 3, x + 3, y - 3, x + 3 + sway * .4, y + 12, x + 1 + sway, y + 24 * g, x - 2 + sway * .5, y + 11); b.l(HAIR[4], x + 1, y, x + 1 + sway * .5, y + 16)
    if not far_first: arm(True)
    arm(False)
    im = outline(im)
    return im


SIT = dict(hip=(-6, -11), lean=8, feet=((18, -4), (25, -5)))
KNEEL = dict(hip=(-6, -23), lean=16, feet=((-22, -4), (15, -4)), knees=(False, True))
STAND = dict(hip=(0, -44), lean=0, feet=((-7, -4), (6, -5)))


def z(base, **k): return {**base, **k}
def wave(n): return [sin(i / n * 2 * pi) for i in range(n)]


def clips_home():
    c = {}
    def add(name, ticks, poses, loop=True): c[name] = (ticks, poses, loop)
    def both(name, rest, talk, face, talkface, ticks=26):
        """A pose and the same while she speaks."""
        add(name, [ticks, ticks], [z(rest, face=face), z(rest, face=face, up=.8, sway=1)])
        add(name + 'Talk', [6, 7, 6, 8], [z({**rest, **talk}, face=(talkface if i % 2 else face), head=rest.get('head', 0) + [0, -2, 1, -3][i], sway=[0, 1, 0, -1][i], up=[0, 1, 0, .5][i]) for i in range(4)])
    both('watch', z(SIT, lean=14, head=2, near=(20, 9), far=(18, 7)), {}, 'bright', 'brightTalk')
    c['laugh'] = ([5, 5, 5, 5, 5, 6], [z(SIT, lean=[-6, -9, -6, -10, -7, -9][i], head=[-14, -19, -15, -20, -15, -18][i], face='laugh', up=[0, 3, 0, 3, 0, 2][i], near=(12, 13), far=(17, 11), sway=[-3, -5, -3, -6, -3, -4][i]) for i in range(6)], True)
    c['take'] = ([6, 7, 40], [z(SIT, lean=16, head=0, face='bright', near=(18, 8), far=(21, 0)), z(SIT, lean=26, head=-6, face='smileTalk', near=(18, 10), far=(25, -4), sway=-2), z(SIT, lean=6, head=-6, face='smile', near=(15, 11), far=(17, -3), hold=('driver', -1.0, 'far'))], False)
    c['try'] = ([10, 9, 10, 9], [z(SIT, lean=20, head=14, face='down', near=(17, 13 + i % 2), far=(18, 12), hold=('driver', 1.0 + [0, .3, 0, -.3][i], 'far')) for i in range(4)], True)  # hands only: the body holds still
    both('puzzled', z(SIT, lean=8, head=12, near=(19, 14), far=(11, -7), hold=('driver', -1.2, 'far')), {}, 'open', 'talk', 34)
    both('hush', z(SIT, lean=20, head=10, near=(17, 13), far=(18, 10), hold=('driver', .9, 'far')), {}, 'down', 'downTalk')
    both('protest', z(SIT, lean=12, head=-6, near=(18, 12), far=(24, -6), hold=('driver', -1.2, 'far')), {}, 'open', 'talk', 9)
    both('lean', z(SIT, lean=18, head=0, near=(22, 5), far=(18, 10)), {}, 'bright', 'brightTalk')
    both('proud', z(SIT, lean=-4, head=-8, near=(-2, 13), far=(17, 8), elbow=(False, False)), {'far': (22, -6)}, 'smile', 'smileTalk')
    both('hug', z(SIT, lean=15, head=4, near=(25, -3), far=(18, 10)), {}, 'smile', 'brightTalk')
    both('hugTease', z(SIT, lean=20, head=-4, near=(25, -4), far=(20, 2)), {'far': (24, -2)}, 'smile', 'smileTalk')
    c['joy'] = ([6, 7, 6, 8], [z(SIT, lean=-3, head=-10, face=['smile', 'smileTalk'][i % 2], near=(9, 7), far=[(21, -15), (22, -19)][i % 2], elbow=(False, True), up=[0, 2, 0, 2][i], sway=[-2, -4, -2, -3][i]) for i in range(4)], True)
    both('hold', z(KNEEL, lean=20, head=8, near=(22, 4), far=(21, 0)), {}, 'bright', 'brightTalk')
    c['rise'] = ([7, 7], [z(KNEEL, lean=14, near=(4, 18), far=(14, 14), face='bright'), z(STAND, hip=(-3, -34), lean=10, near=(-2, 20), far=(10, 18), face='bright', feet=((-12, -4), (8, -5)), knees=True)], False)
    c['cheer'] = ([6, 6, 6, 7], [z(STAND, hip=(0, -44 - [0, 3, 1, 3][i]), head=-10, lean=-3, face=['bright', 'smileTalk'][i % 2], near=(-6, -21), far=(12, -21), elbow=(True, True), sway=[0, -3, -1, -3][i], feet=((-7, -4 - [0, 2, 0, 2][i]), (6, -5 - [0, 2, 0, 2][i]))) for i in range(4)], True)
    both('look', z(STAND, lean=4, head=8, near=(1, 23), far=(9, 21)), {}, 'bright', 'brightTalk', 40)
    both('hand', z(STAND, lean=3, head=7, near=(-1, 23), far=(15, 18), far_first=False), {}, 'smile', 'smileTalk', 46)
    both('handLook', z(STAND, lean=4, head=-4, near=(-1, 23), far=(15, 18), far_first=False), {}, 'bright', 'brightTalk', 46)
    return c


def clips_husband():
    c = {}
    def both(name, rest, ticks=30, **talk):
        c[name] = ([ticks, ticks], [rest, z(rest, up=.8)], True)
        c[name + 'Talk'] = ([7, 7, 7, 8], [z({**rest, **talk}, head=rest.get('head', 0) + [0, 3, 1, 4][i], up=[0, 1, 0, .6][i]) for i in range(4)], True)
    both('read', z(SIT, lean=16, head=26, near=(17, 8), far=(20, 3), hold=('sheet', 0, 'far')), 40)
    c['scratch'] = ([9, 9, 9, 9], [z(SIT, lean=15, head=24, near=[(4, -13), (6, -15)][i % 2], elbow=(True, False), far=(20, 5), hold=('sheet', 0, 'far')) for i in range(4)], True)
    c['give'] = ([8, 60], [z(SIT, lean=14, head=16, near=(18, 10), far=(19, 5), hold=('driver', -.4, 'far')), z(SIT, lean=18, head=18, near=(16, 13), far=(25, -2), hold=('driver', -.7, 'far'))], False)
    both('sit', z(SIT, lean=12, head=16, near=(19, 11), far=(20, 9)))
    c['snicker'] = ([5, 5, 5, 5], [z(SIT, lean=22 + i % 2, head=24, up=[0, 2, 0, 3][i], near=(13, -3), far=(18, 12)) for i in range(4)], True)
    c['laugh'] = ([5, 6, 5, 6], [z(SIT, lean=[2, 5, 2, 6][i], head=[-2, 3, -1, 4][i], up=[0, 3, 0, 3][i], near=(14, 13), far=(18, 12)) for i in range(4)], True)
    both('work', z(KNEEL, lean=24, head=20, near=(22, 6), far=(23, 1), hold=('driver', .1, 'far')), 18)
    c['turn'] = ([7, 7, 7, 7], [z(KNEEL, lean=24, head=20, near=(22, 6), far=(23, 1 + [0, 1, 2, 1][i]), hold=('driver', [-.25, 0, .25, 0][i], 'far')) for i in range(4)], True)  # hands only
    both('shy', z(KNEEL, lean=20, head=36, near=(6, -12), elbow=(True, False), far=(20, 10)), 40)
    both('ask', z(KNEEL, lean=20, head=30, near=(18, 8), far=(20, 12)), 40, near=(-14, 12))
    c['rise'] = ([7, 7], [z(KNEEL, lean=16, head=16, near=(6, 18), far=(16, 14)), z(STAND, hip=(-3, -36), lean=12, head=14, near=(-2, 20), far=(10, 18), feet=((-12, -4), (8, -5)), knees=True)], False)
    both('look', z(STAND, hip=(0, -46), lean=3, head=14, near=(-3, 24), far=(8, 23)), 46)
    c['reach'] = ([8, 40], [z(STAND, hip=(0, -46), lean=2, head=10, near=(-9, 22), far=(8, 23)), z(STAND, hip=(0, -46), lean=2, head=8, near=(-14, 20), far=(8, 23))], False)
    both('hand', z(STAND, hip=(0, -46), lean=2, head=13, near=(-14, 20), far=(8, 23)), 46)
    return c


def clips_gown():
    """In the bed: only what shows over the cover; the origin is her hip on the mattress."""
    bed = dict(hip=(0, -6), legs=False)
    lie = z(bed, lean=-68, near=(20, 10), far=(22, 8), head=0)
    c = {'sleep': ([60, 60], [z(lie, face='shut'), z(lie, face='shut', up=.7)], True)}
    c['wake'] = ([10, 8, 30], [z(lie, face='shut', head=1), z(lie, face='open', head=2), z(lie, face='open', head=3)], False)
    c['lie'] = ([70, 70], [z(lie, face='open', head=3), z(lie, face='open', head=3, up=.7)], True)
    c['lieTalk'] = ([8, 8, 8, 9], [z(lie, face=['open', 'talk'][i % 2], head=5) for i in range(4)], True)
    c['getUp'] = ([9, 9, 9, 9], [z(bed, lean=a, near=(n, 14), far=(22, 12), head=h, face=['open', 'shut', 'shut', 'open'][i], sway=-6 + i * 2) for i, (a, n, h) in enumerate(((-60, 12, 8), (-42, 4, 12), (-22, -4, 14), (-6, 2, 8)))], False)
    sit = z(bed, lean=-3, head=4, near=(15, 16), far=(19, 14))
    c['sit'] = ([50, 50], [z(sit, face='open'), z(sit, face='open', up=.8)], True)
    c['sitTalk'] = ([8, 8, 8, 9], [z(sit, face=['open', 'talk'][i % 2], up=[0, .8, 0, .5][i]) for i in range(4)], True)
    c['quiet'] = ([60, 60], [z(sit, face='down', head=14, lean=2), z(sit, face='down', head=14, lean=2, up=.7)], True)
    c['quietTalk'] = ([8, 8, 8, 9], [z(sit, face=['down', 'downTalk'][i % 2], head=14, lean=2) for i in range(4)], True)
    c['layDown'] = ([10, 10, 10], [z(bed, lean=a, near=(n, 14), far=(22, 12), head=6, face='open', sway=-4) for a, n in ((-22, -2), (-44, 6), (-62, 16))], False)
    return c


def poses(clips):
    """Cels as numbers: angles in degrees, places in px (up is minus, 0 is the floor)."""
    out, all_ = {}, []
    base = dict(lean=0, head=0, face='open', sway=0, up=0, elbow=(False, False), far_first=True, knees=True, near=(-4, 22), far=(6, 22))
    for name, (ticks, ps, loop) in clips.items():
        out[name] = dict(frames=list(range(len(all_), len(all_) + len(ps))), ticks=ticks, loop=loop)
        for p in ps:
            q = {**base, **p}
            k = q['knees']; q['knees'] = [k, k] if isinstance(k, bool) else list(k)
            q['front'] = not q.pop('far_first')
            q['driver'] = q['hold'][1] if q.get('hold') else None
            q.pop('hold', None); all_.append(q)
    return dict(clips=out, poses=all_)


def pack(who, clips):
    images, out = [], {}
    for name, (ticks, poses, loop) in clips.items():
        out[name] = dict(frames=list(range(len(images), len(images) + len(poses))), ticks=ticks, loop=loop)
        images += [person(who, **p) for p in poses]
    cols = 12
    sheet = canvas(W * cols, H * ceil(len(images) / cols))
    for k, im in enumerate(images): sheet.paste(im, (W * (k % cols), H * (k // cols)))
    file = {'home': 'widow_home', 'gown': 'widow_gown', 'husband': 'husband'}[who] + '.png'
    sheet.save(OUT / file, optimize=True)
    return dict(src=file, cols=cols, w=W, h=H, anchor=[X, Y], clips=out), sheet


if __name__ == '__main__':
    packs = {k: pack(k, f()) for k, f in (('husband', clips_husband), ('gown', clips_gown))}
    (OUT / 'people.json').write_text(json.dumps({'home': poses(clips_home()), **{k: v[0] for k, v in packs.items()}}, separators=(',', ':')) + '\n')
    print({k: (v[1].size, len(v[0]['clips'])) for k, v in packs.items()})
    if len(sys.argv) > 1:
        for k, (m, sheet) in packs.items():
            names = [n for n in m['clips'] if not n.endswith('Talk')]
            f = [m['clips'][n]['frames'][-1] for n in names]
            pv = Image.new('RGBA', (W * 9, H * ceil(len(f) / 9)), (96, 100, 112, 255))
            for i, q in enumerate(f): pv.alpha_composite(sheet.crop((q % 12 * W, q // 12 * H, q % 12 * W + W, q // 12 * H + H)), (i % 9 * W, i // 9 * H))
            pv.resize((pv.width * 3 // 2, pv.height * 3 // 2), 0).save(sys.argv[1].replace('.png', f'_{k}.png'))
