"""The failed subjects of STAGE 04 (명세 15-20): walker, crawler, shell, spitter, lurker. Every pixel is drawn by code (Pillow).

python3 scripts/build_stage04_failures.py [review.png]  ->  assets/characters/stage04/{bioWalker,...}.png + failures.json
Cels face right; the anchor is the middle of the feet. Once people: hospital gowns, wrist bands, numbers; nothing of where they came from."""
import json, sys
from math import atan2, ceil, cos, degrees, hypot, pi, radians, sin
from pathlib import Path
from PIL import Image
from harbor_pixels import Pen, canvas, ink, mix, outline, GLYPHS

OUT = Path(__file__).resolve().parents[1] / 'assets' / 'characters' / 'stage04'
OUT.mkdir(parents=True, exist_ok=True)

# dark, mid, light, edge
SKIN = ('#433f3c', '#7f7a6b', '#b3aa93', '#e2dabf')
PALE = ('#4a4a48', '#8f9184', '#c2c2ae', '#eeecd8')
GOWN = ('#42524f', '#748a83', '#a5b9b0', '#dce8e0')
FLESH = ('#360c16', '#74202e', '#b0434a', '#e58d82')
BONE = ('#575646', '#8f8a72', '#cbc4a4', '#f1edd6')
SHELL = ('#20302b', '#3d5148', '#6b8174', '#a9bfae')
ACID = ('#2c4a14', '#5f8f22', '#a4d53c', '#e8ff9a')
HAIR = ('#0d1114', '#1b2226', '#2e393d', '#4a585c')
RED = '#ff5147'


def V(a, l): return (sin(radians(a)) * l, cos(radians(a)) * l)          # 0 = down, 90 = ahead, 180 = up
def add(p, q): return (p[0] + q[0], p[1] + q[1])


def ball(b, r_, x, y, r, ry=None):
    ry = r if ry is None else ry
    e = lambda c, k, ox=0, oy=0: b.draw.ellipse([round(b.x + x + ox - r - k), round(b.y + y + oy - ry - k), round(b.x + x + ox + r + k), round(b.y + y + oy + ry + k)], c)
    e(ink, 1); e(r_[0], 0); e(r_[1], -.8, -.6, -.7)
    if r > 3: e(r_[2], -r * .45, -r * .22, -ry * .3)


def limb(b, r_, p, q, r0, r1):
    """Flesh between two joints: tapered, light above and behind, dark under."""
    dx, dy = q[0] - p[0], q[1] - p[1]; d = hypot(dx, dy) or 1; nx, ny = -dy / d, dx / d
    if ny > 0 or (ny == 0 and nx > 0): nx, ny = -nx, -ny               # n points up
    P = lambda k, s, pt, r: (pt[0] + nx * r * s * k, pt[1] + ny * r * s * k)
    def body(c, g):
        b.p(c, *P(1, 1, p, r0 + g), *P(1, 1, q, r1 + g), *P(1, -1, q, r1 + g), *P(1, -1, p, r0 + g))
        for pt, r in ((p, r0 + g), (q, r1 + g)): b.draw.ellipse([round(b.x + pt[0] - r), round(b.y + pt[1] - r), round(b.x + pt[0] + r), round(b.y + pt[1] + r)], c)
    body(ink, 1); body(r_[1], 0)
    b.p(r_[0], *P(.25, -1, p, r0), *P(.25, -1, q, r1), *P(1, -1, q, r1), *P(1, -1, p, r0))
    if r0 > 2: b.l(r_[2], *P(.55, 1, p, r0), *P(.55, 1, q, r1), w=max(1, round(min(r0, r1) * .6)))
    if r0 > 3.4: b.l(r_[3], *P(.95, 1, p, r0), *P(.95, 1, q, r1))


def veins(b, p, q, n=3, c=FLESH[1]):
    dx, dy = q[0] - p[0], q[1] - p[1]
    for i in range(n):
        t = (i + .5) / n; x, y = p[0] + dx * t, p[1] + dy * t; b.l(c, x - 2, y - 1, x + 1, y + 1, x + 2, y + 3)


def spur(b, x, y, a, l, w=3, r_=BONE):
    """A splinter of bone grown out of the body."""
    e = add((x, y), V(a, l)); n = V(a + 90, w)
    b.p(ink, x + n[0] * 1.35, y + n[1] * 1.35, *add(e, V(a, 1.6)), x - n[0] * 1.35, y - n[1] * 1.35)
    b.p(r_[1], x + n[0], y + n[1], *e, x - n[0], y - n[1]); b.p(r_[2], x + n[0], y + n[1], *e, x, y); b.l(r_[3], *add((x, y), V(a, l * .55)), *e)


def growth(b, x, y, r, seed=0):
    """A lump of tissue that should not be there: folds, a wet light, a hole."""
    ball(b, FLESH, x, y, r, r * .85)
    for i in range(3):
        a = seed + i * 2.1; b.r(FLESH[3] if i == 0 else FLESH[2], x + cos(a) * r * .5 - 1, y + sin(a) * r * .4 - 1, 2, 1)
    b.r(FLESH[0], x + r * .2, y + r * .15, max(1, r * .4), max(1, r * .3))


def claw(b, p, a, l, spread=16, n=3, open_=1.0):
    """Fingers that have become blades."""
    ball(b, FLESH, *p, 4.4)
    for i in range(n): spur(b, *p, a + (i - (n - 1) / 2) * spread * open_, l * (1 - abs(i - 1) * .12), 2.4)


def number(b, s, x, y, c):
    for ch in s:
        for i, v in enumerate(GLYPHS[ch]):
            if v == '1': b.r(c, x + i % 3, y + i // 3, 1, 1)
        x += 4


def knee(hip, foot, l1, l2, fwd=1):
    """Two bones from the hip to the foot; the knee goes ahead."""
    dx, dy = foot[0] - hip[0], foot[1] - hip[1]; d = min(hypot(dx, dy), l1 + l2 - .5); a = atan2(dy, dx)
    c = max(-1, min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d or 1))); t = a - fwd * __import__('math').acos(c)
    return (hip[0] + cos(t) * l1, hip[1] + sin(t) * l1)


# ================================================================== upright ones
class Pose(dict):
    __getattr__ = dict.get


def walker(ps, part=None, wet=False):
    """Everyday subject: a torn gown, one arm grown to three times its strength. `wet`: the one out of the tube, both arms blades, mask and hoses."""
    im = canvas(204, 124); b = Pen(im, 74, 116); skin = PALE if wet else SKIN
    hip = (ps.x or 0, -40 + (ps.y or 0)); lean = ps.lean if ps.lean is not None else 16
    up = lambda l, o=0: add(add(hip, V(180 - lean, l)), V(90 - lean, o))
    chest, neck = up(22), up(33, 2); draw = lambda n: part is None or part == n
    fb, ff = ps.feet or ((-9, 0), (9, 0))

    def leg(foot, r_, f):
        k = knee((hip[0] + f, hip[1]), (foot[0], foot[1] - 4), 19, 19)
        limb(b, r_, (hip[0] + f, hip[1]), k, 5.4, 4); limb(b, r_, k, (foot[0], foot[1] - 5), 4, 2.8)
        x, y = foot; b.p(ink, x - 5, y + 1, x - 4, y - 6, x + 3, y - 6, x + 11, y - 1, x + 11, y + 1); b.p(r_[1], x - 4, y, x - 3, y - 5, x + 2, y - 5, x + 9, y - 1, x + 9, y); b.l(r_[2], x - 2, y - 5, x + 3, y - 4)
        if not wet: b.l(GOWN[0], k[0] - 3, k[1] + 5, k[0] + 3, k[1] + 7, w=2)

    dim = lambda r_: tuple(mix(c, '#0c1216', .34) for c in r_)
    # ---- behind
    if draw('armB'):
        s = up(29, -3); a1, a2 = ps.armB or (12, 34); e = add(s, V(a1, 17)); h = add(e, V(a2, 17 if not wet else 22)); r_ = dim(skin)
        limb(b, r_, s, e, 4, 3.2); limb(b, r_, e, h, 3.2, 2.4)
        if wet: claw(b, h, a2, 17, 13, 2)
        else:
            b.l(ink, h[0] - 3, h[1] - 3, h[0] + 3, h[1] - 3, w=4); b.l('#c9d6e0', h[0] - 2, h[1] - 3, h[0] + 2, h[1] - 3, w=2)  # wrist band
            for k in (-16, 0, 16): b.l(r_[1], *h, *add(h, V(a2 + k, 7)), w=2)
    if draw('legB'): leg(fb, dim(skin), -3)
    if draw('legF'): leg(ff, skin, 3)
    # ---- trunk
    if draw('torso'):
        q = lambda *a: [v for l, o in zip(a[::2], a[1::2]) for v in up(l, o)]
        if not part or 1:
            for i, l in enumerate((30, 23, 15, 7)): spur(b, *up(l, -7), 180 - lean - 74 + i * 9, 8 + (i % 2) * 4 + (2 if wet else 0), 2.6)   # the spine has come through
        b.p(ink, *q(-3, -10, 20, -10, 34, -6, 36, 4, 30, 11, 16, 10, -3, 9)); b.p(skin[1], *q(-2, -8, 20, -8, 33, -5, 35, 3, 29, 9, 16, 8, -2, 7))
        b.p(skin[0], *q(-2, 1, 12, 3, 16, 8, -2, 7)); b.l(skin[2], *q(8, -7, 21, -7, 33, -4))
        for l in (24, 20, 16, 12): b.l(skin[0], *q(l, 0, l - 2, 7)); b.l(skin[2], *q(l + 1, 1, l - 1, 7))
        if wet:
            b.l('#22302f', *q(28, 2, 14, 13), w=3); b.l('#5a706c', *q(29, 2, 15, 13)); b.l('#22302f', *q(8, -9, -4, -16), w=3)
            growth(b, *up(17, 1), 5.5, 1)
            b.p(ink, *q(6, -11, 6, 10, -6, 10, -10, 3, -5, 1, -11, -5, -6, -11)); b.p(GOWN[1], *q(5, -9, 5, 8, -5, 8, -8, 3, -3, 1, -9, -5, -4, -9)); b.p(GOWN[2], *q(5, -9, 5, 2, -1, 0, -4, -8)); b.l(GOWN[3], *q(5, -9, 5, 7)); b.r(FLESH[1], *up(1, 4), 3, 2)
        else:  # what is left of the gown: a shoulder, one side, a torn hem
            sw = (ps.sway or 0)
            b.p(ink, *q(34, -7, 35, 4, 27, 8, 17, 3, 6, 11, -9, 13 + sw, -14, 6 + sw, -8, 2 + sw, -16, -3 + sw, -9, -8 + sw, -12, -14 + sw, 4, -11, 20, -11))
            b.p(GOWN[1], *q(33, -6, 34, 3, 27, 6, 16, 1, 6, 9, -7, 11 + sw, -11, 6 + sw, -6, 2 + sw, -13, -3 + sw, -7, -8 + sw, -9, -12 + sw, 4, -9, 20, -9))
            b.p(GOWN[2], *q(33, -6, 34, 1, 22, -2, 4, -3, -6, -9 + sw, 4, -9, 20, -9)); b.l(GOWN[3], *q(20, -9, 33, -6, 34, 2)); b.l(GOWN[0], *q(16, 1, 6, 3, -5, 1 + sw)); b.l(GOWN[0], *q(12, -6, 0, -6, -8, -10 + sw))
            for l, o in ((10, 3), (3, 6), (22, 2)): b.r(FLESH[1], *up(l, o), 3, 2)
            growth(b, *up(25, 6), 5, 2); x, y = up(15, -7); number(b, '08', x, y, GOWN[0])
    # ---- head
    if draw('head'):
        ha = ps.head if ps.head is not None else 30; c = add(neck, V(180 - ha, 9)); hx, hy = c
        if part: b.r(FLESH[2], neck[0] - 3, neck[1] - 1, 6, 3)
        else: limb(b, skin, neck, add(neck, V(180 - ha, 5)), 3.4, 3.2)
        ball(b, skin, hx, hy, 7.6, 8.6); o = lambda x, y: (hx + x, hy + y)
        b.p(skin[1], *o(-2, 0), *o(8, 1), *o(9, 5), *o(5, 10), *o(-1, 8)); b.l(ink, *o(9, 1), *o(10, 5), *o(5, 11), *o(-1, 9))
        j = ps.jaw or 0
        b.p('#1b0a10', *o(3, 5), *o(9, 4), *o(8, 7 + j), *o(3, 8 + j)); b.l(BONE[2], *o(5, 5), *o(8, 5)); b.r(BONE[1], hx + 5, hy + 7 + j, 3, 1)
        b.r('#12181a', hx + 3, hy - 2, 5, 4); b.r(RED if ps.eye else '#dfe9c8', hx + 5, hy - 1, 2, 2)
        b.p(HAIR[1], *o(-9, 2), *o(-8, -6), *o(-2, -10), *o(4, -9), *o(7, -5), *o(2, -6), *o(-2, -4), *o(-4, 3), *o(-6, 11 if wet else 7)); b.l(HAIR[3], *o(-6, -6), *o(-1, -9), *o(3, -8)); b.l(HAIR[1], *o(5, -7), *o(5, -2)); b.l(HAIR[1], *o(1, -7), *o(2, -1))
        if wet: b.p(ink, *o(3, 2), *o(11, 3), *o(11, 9), *o(3, 9)); b.p('#4d625e', *o(4, 3), *o(10, 4), *o(10, 8), *o(4, 8)); b.l('#93aca6', *o(4, 3), *o(10, 4)); b.l('#22302f', *o(9, 8), *o(6, 15), *o(-2, 17), w=3); b.l('#5a706c', *o(9, 8), *o(6, 15), *o(-2, 17))
        else:  # it has crept up the neck and over the cheek
            b.p(ink, *o(-6, 12), *o(-7, 4), *o(-3, 0), *o(1, 2), *o(2, 7), *o(0, 13)); b.p(FLESH[1], *o(-5, 11), *o(-6, 5), *o(-3, 1), *o(0, 3), *o(1, 7), *o(-1, 12)); b.l(FLESH[2], *o(-4, 9), *o(-4, 4), *o(-2, 2)); b.r(FLESH[3], hx - 3, hy + 3, 2, 1); b.l(FLESH[1], *o(0, 3), *o(3, 1), *o(3, -5)); b.l(FLESH[1], *o(1, 5), *o(5, 4))
    # ---- the arm that grew
    if draw('armF'):
        s = up(29, 3); a1, a2 = ps.armF or (20, 48); g = 1.0 if not wet else .82; e = add(s, V(a1, 22 * g)); h = add(e, V(a2, (27 + (ps.reach or 0)) * g))
        limb(b, FLESH if not wet else skin, s, e, 5.6 * g, 6.4 * g); limb(b, FLESH, e, h, 7.2 * g, 5 * g)
        veins(b, s, e, 2, FLESH[0]); veins(b, e, h, 4, FLESH[3]); ball(b, BONE if not wet else FLESH, *e, 4.6 * g); spur(b, *e, a1 + 200, 10 * g, 3)
        if not wet: b.p(GOWN[0], s[0] - 7, s[1] - 5, s[0] + 6, s[1] - 6, s[0] + 7, s[1] + 5, s[0] + 1, s[1] + 3, s[0] - 4, s[1] + 7); b.p(GOWN[2], s[0] - 6, s[1] - 5, s[0] + 5, s[1] - 5, s[0] + 5, s[1] + 2, s[0] - 4, s[1] + 3); b.l(GOWN[3], s[0] - 5, s[1] - 5, s[0] + 4, s[1] - 5)
        claw(b, h, a2, 15 + (ps.claw or 0), 18, 3, ps.open or 1)
    return finish(im, ps)


def finish(im, ps):
    if ps.roll:  # going down: the whole body turns about the feet
        im = im.rotate(ps.roll, Image.Resampling.NEAREST, center=ps.about or (74, 116), translate=(ps.shift or (0, 0)))
    return im


W0 = dict(x=0, y=0, lean=18, armF=(18, 50), armB=(6, 26), feet=((-9, 0), (9, 0)), head=34)
def P(**k): return Pose({**W0, **k})


def walk_pose(t, amp=13, lift=9, **k):
    f = lambda u: (cos(2 * pi * u) * amp, -max(0, -sin(2 * pi * u)) * lift)  # on the ground it goes back, in the air ahead
    s = sin(2 * pi * t)
    return P(**{**dict(y=1 - abs(cos(2 * pi * t)) * 2, lean=22 + s * 3, feet=(f(t + .5), f(t)), armF=(20 + s * 14, 56 + s * 12), armB=(4 - s * 20, 30 - s * 14), head=36 - s * 4, sway=s * 2.5, jaw=1), **k})


def walker_pose(key, t, i):
    s = sin(2 * pi * t)
    if key == 'idle': return P(y=s * .9, lean=19 + s * 1.2, armF=(16 + s * 2, 46 + s * 3), armB=(5 - s, 22), head=36 + (6 if i == 3 else 0), jaw=max(0, s))
    if key == 'walk': return walk_pose(t)
    if key == 'reachW': k = min(1, t * 1.2); return P(x=-3 * k, lean=18 - 24 * k, armF=(-60 - 50 * k, -110 - 55 * k), armB=(30 + 20 * k, 70), feet=((-13, 0), (10, 0)), head=14, jaw=2 + 2 * k, eye=1, claw=3)
    if key == 'reach': return P(x=9, y=3, lean=52, armF=(86 - i * 6, 92 - i * 8), reach=15, claw=5, armB=(-40, -20), feet=((-17, 0), (19, 0)), head=70, jaw=5, eye=1, open=1.4, sway=-3)
    if key == 'reachR': return P(x=6, y=6 + i * 2, lean=58 - i * 8, armF=(52 - i * 10, 28 + i * 8), reach=6, armB=(10, 30), feet=((-14, 0), (17, 0)), head=66, jaw=1)
    if key == 'rushW': k = t; return P(x=-2, y=6 * k, lean=30 + 18 * k, armF=(-20 - 30 * k, 10), armB=(-30, -10), feet=((-15, 0), (10, 0)), head=30 + 20 * k, jaw=3 + 2 * k, eye=1)
    if key == 'rush': q = walk_pose(t, 20, 14); q.update(lean=54, armF=(74 + s * 10, 88), armB=(66 - s * 12, 80), head=70, jaw=5, eye=1, y=5); return q
    if key == 'rushR': return P(x=5, y=9 + i, lean=60 + i * 4, armF=(38, 12), armB=(20, 6), feet=((-16, 0), (16, 0)), head=60, jaw=1)
    if key == 'burst': return P(x=6, y=2, lean=44, armF=(98 - i * 20, 96 - i * 16), armB=(110 - i * 24, 100 - i * 20), reach=10, claw=4, feet=((-19, 0), (17, 0)), head=56, jaw=5, eye=1)
    if key == 'tube': return P(y=-7 + s * 1.6, lean=6 + s, armF=(4 + s * 3, 14), armB=(-4, 10 - s * 3), feet=((-5, -9 + s), (5, -6 + s)), head=26 + s * 2)
    if key == 'stir': return P(y=-5, lean=10 + (i % 2) * 5, armF=(120 + i * 8, 150), armB=(100, 130), feet=((-6, -6), (6, -5)), head=16 + (i % 2) * 6, jaw=3, eye=1)
    if key == 'hit': return P(x=-4, lean=-10, armF=(40, 80), armB=(30, 60), feet=((-13, 0), (8, 0)), head=-4, jaw=4)
    if key == 'death': k = t; return P(x=-2, y=5 * k, lean=-8 - 10 * k, armF=(40 - 26 * k, 70 - 64 * k), armB=(30 - 20 * k, 40 - 36 * k), feet=((-9, 0), (9, 0)), head=-10 - 10 * k, jaw=3, roll=88 * min(1, k * 1.15) ** 1.6, shift=(round(20 * k), round(-6 * k)))
    raise KeyError(key)


# ================================================================== on all fours
def crawler(ps, part=None):
    im = canvas(130, 84); b = Pen(im, 62, 74); r_ = PALE; draw = lambda n: part is None or part == n
    hip, sh = (-17 + (ps.x or 0), -21 + (ps.y or 0) + (ps.hipy or 0)), (13 + (ps.x or 0), -23 + (ps.y or 0) + (ps.shy or 0)); dim = tuple(mix(c, '#0c1216', .36) for c in r_)
    H = ps.hands or ((20, 0), (32, 0)); K = ps.feet or ((-32, 0), (-20, 0))

    def arm(s, h, q, front):
        # the elbow stands up over the back like the leg of a spider
        m = ((s[0] + h[0]) / 2, (s[1] + h[1]) / 2); d = max(4, 30 - hypot(h[0] - s[0], h[1] - s[1])); e = (m[0] + (5 if front else 3), m[1] - d * .62)
        limb(b, q, s, e, 4, 3.4); limb(b, q, e, h, 3.4, 2.2); spur(b, *e, 188 if front else 172, 8, 2.4)
        for a in (62, 88, 114): b.l(ink, *h, *add(h, V(a, 9)), w=3); b.l(BONE[2], *h, *add(h, V(a, 8)))

    def leg(s, f, q):
        m = ((s[0] + f[0]) / 2, (s[1] + f[1]) / 2); d = max(4, 30 - hypot(f[0] - s[0], f[1] - s[1])); k = (m[0] - 6, m[1] - d * .6)
        limb(b, q, s, k, 5, 3.6); limb(b, q, k, f, 3.4, 2.2); b.p(ink, f[0] - 4, f[1] + 1, f[0] - 3, f[1] - 4, f[0] + 9, f[1] - 1, f[0] + 9, f[1] + 1); b.l(q[2], f[0] - 2, f[1] - 2, f[0] + 7, f[1] - 1)
    if draw('armB'): arm((sh[0] - 1, sh[1]), H[0], dim, False)
    if draw('legB'): leg((hip[0], hip[1]), K[0], dim)
    if draw('torso'):
        arch = -7 + (ps.arch or 0); m = ((hip[0] + sh[0]) / 2, (hip[1] + sh[1]) / 2 + arch)
        for i, (x, y) in enumerate(((hip[0] - 1, hip[1] - 5), (hip[0] + 8, (hip[1] + m[1]) / 2 - 6), (m[0], m[1] - 6), (sh[0] - 6, (sh[1] + m[1]) / 2 - 6))): spur(b, x, y, 196 - i * 6, 9 + i % 2 * 4, 2.6)
        limb(b, r_, hip, m, 6, 7.4); limb(b, r_, m, sh, 7.4, 6.6)
        for i in range(4): x = m[0] - 3 + i * 5; b.l(r_[0], x, m[1] - 2, x + 2, m[1] + 6); b.l(r_[2], x + 1, m[1] - 3, x + 3, m[1] + 4)
        b.p(ink, hip[0] - 8, hip[1] - 6, hip[0] + 8, hip[1] - 8, hip[0] + 11, hip[1] + 6, hip[0] + 3, hip[1] + 4, hip[0] - 1, hip[1] + 10, hip[0] - 7, hip[1] + 5); b.p(GOWN[1], hip[0] - 7, hip[1] - 5, hip[0] + 7, hip[1] - 7, hip[0] + 9, hip[1] + 4, hip[0] + 3, hip[1] + 2, hip[0] - 1, hip[1] + 8, hip[0] - 6, hip[1] + 4); b.l(GOWN[3], hip[0] - 6, hip[1] - 5, hip[0] + 6, hip[1] - 7); b.r(FLESH[1], hip[0] + 2, hip[1] - 3, 4, 3)
        growth(b, m[0] + 5, m[1] - 4, 5, 2)
    if draw('legF'): leg((hip[0] + 3, hip[1] + 1), K[1], r_)
    if draw('head'):
        a = ps.head if ps.head is not None else 78; c = add(sh, V(180 - a, 14)); o = lambda x, y: (c[0] + x, c[1] + y); j = ps.jaw or 0
        if not part: limb(b, r_, sh, c, 3.4, 3)
        ball(b, r_, *c, 8, 7); b.p(r_[1], *o(1, -2), *o(11, 0), *o(12, 3), *o(4, 6)); b.l(ink, *o(8, -2), *o(13, 1), *o(12, 4))
        b.p('#1b0a10', *o(2, 3), *o(12, 3), *o(10, 6 + j), *o(3, 7 + j)); [b.r(BONE[3], c[0] + x, c[1] + 3, 1, 2) for x in (4, 6, 8, 10)]; b.l(ink, *o(1, 5), *o(4, 9 + j), *o(10, 8 + j), w=2); b.l(r_[1], *o(2, 6 + j * .5), *o(5, 8 + j), *o(9, 7 + j), w=2); [b.r(BONE[2], c[0] + x, c[1] + 5 + j, 1, 2) for x in (5, 7, 9)]
        for x, y in ((3, -3), (7, -2)): b.r('#12181a', c[0] + x - 1, c[1] + y - 1, 4, 3); b.r(RED if ps.eye else '#dfe9c8', c[0] + x, c[1] + y, 2, 1)
        b.p(HAIR[1], *o(-9, 1), *o(-7, -7), *o(0, -8), *o(4, -6), *o(-1, -5), *o(-4, 0), *o(-5, 10), *o(-8, 7)); b.l(HAIR[3], *o(-6, -6), *o(0, -7)); b.l(HAIR[1], *o(-3, 1), *o(-2, 9)); b.l(HAIR[1], *o(0, -5), *o(1, 2))
    if draw('armF'): arm((sh[0] + 2, sh[1] + 1), H[1], r_, True)
    return im


def crawler_pose(key, t, i):
    s, c = sin(2 * pi * t), cos(2 * pi * t); Q = lambda **k: Pose(k); f = lambda u, a=9: (cos(2 * pi * u) * a, -max(0, -sin(2 * pi * u)) * 7)
    off = lambda x, u: (x + f(u)[0], f(u)[1])
    if key == 'idle': return Q(y=s * .8, arch=-s, head=74 + s * 4, jaw=max(0, s) * 2)
    if key == 'crawl': return Q(y=-abs(s) * 2, shy=s * 2, hipy=-s * 2, hands=(off(19, t + .5), off(30, t)), feet=(off(-31, t), off(-19, t + .5)), head=82 + s * 5, jaw=1)
    if key == 'hiss': return Q(y=5 * t, hipy=-7 * t, shy=5 * t, arch=-6 * t, x=-5 * t, head=70, jaw=3 + 3 * t, eye=1)
    if key == 'leap': return Q(y=-12, shy=-6, hipy=2, x=4, hands=((40, -24), (46, -14 + i * 4)), feet=((-44, -2), (-38, 2)), head=80, jaw=7, eye=1, arch=4)
    if key == 'land': return Q(y=9 - i * 2, arch=5, hands=((26, 0), (38, 0)), feet=((-36, 0), (-26, 0)), head=100 - i * 8, jaw=1)
    if key == 'hit': return Q(y=-3, shy=-8, head=40, jaw=5, hands=((24, -8), (32, -4)))
    if key == 'death': return Q(y=4 + 9 * min(1, t * 1.6), arch=3 + 4 * t, shy=4 * t, hands=((24 + 6 * t, 0), (34 + 6 * t, 0)), feet=((-34 - 6 * t, 0), (-22 - 6 * t, 0)), head=96 + 22 * t, jaw=3 - 2 * t)
    raise KeyError(key)


# ================================================================== the great one behind its shell
def plate(b, *pts, r_=SHELL):
    n = len(pts) // 2; cx, cy = sum(pts[::2]) / n, sum(pts[1::2]) / n; k = lambda s, ox=0, oy=0: [v for i in range(n) for v in (cx + (pts[i * 2] - cx) * s + ox, cy + (pts[i * 2 + 1] - cy) * s + oy)]
    b.p(ink, *k(1.12)); b.p(r_[0], *pts); b.p(r_[1], *k(.86, -.6, -.8)); b.p(r_[2], *k(.5, -1.6, -2.4)); 
    for i in range(n):
        x0, y0, x1, y1 = pts[i * 2], pts[i * 2 + 1], pts[(i * 2 + 2) % len(pts)], pts[(i * 2 + 3) % len(pts)]
        if y0 < cy and y1 < cy: b.l(r_[3], x0, y0, x1, y1)


def shell(ps, part=None):
    im = canvas(196, 170); b = Pen(im, 86, 160); hip = (ps.x or 0, -40 + (ps.y or 0)); lean = ps.lean if ps.lean is not None else 24; draw = lambda n: part is None or part == n
    up = lambda l, o=0: add(add(hip, V(180 - lean, l)), V(90 - lean, o)); fb, ff = ps.feet or ((-14, 0), (13, 0)); dim = lambda r_: tuple(mix(c, '#0c1216', .34) for c in r_)

    def leg(f, r_, o):
        k = knee((hip[0] + o, hip[1]), (f[0], f[1] - 6), 19, 18); limb(b, r_, (hip[0] + o, hip[1]), k, 9, 7.4); limb(b, r_, k, (f[0], f[1] - 6), 7, 6)
        x, y = f; b.p(ink, x - 10, y + 1, x - 8, y - 8, x + 7, y - 8, x + 15, y - 2, x + 15, y + 1); b.p(r_[1], x - 8, y, x - 7, y - 7, x + 6, y - 7, x + 13, y - 2, x + 13, y); b.l(r_[2], x - 6, y - 7, x + 6, y - 7); [b.r(BONE[2], x + q, y - 2, 3, 2) for q in (6, 10)]
        if o > 0: plate(b, k[0] - 5, k[1] - 7, k[0] + 9, k[1] - 6, k[0] + 9, k[1] + 9, k[0] - 1, k[1] + 11)
    if draw('armB'):
        s = up(38, -10); a1, a2 = ps.armB or (14, 40); e = add(s, V(a1, 20)); h = add(e, V(a2, 20)); limb(b, dim(SKIN), s, e, 6, 5); limb(b, dim(SKIN), e, h, 5, 4); [b.l(dim(BONE)[2], *h, *add(h, V(a2 + k, 9)), w=2) for k in (-18, 0, 18)]
    if draw('legB'): leg(fb, dim(SKIN), -6)
    if draw('torso'):
        q = lambda *a: [v for l, o in zip(a[::2], a[1::2]) for v in up(l, o)]
        # the back is bare: raw tissue, swollen vessels, a slow light in them (명세 17: open from behind)
        b.p(ink, *q(-6, -16, 14, -26, 38, -25, 50, -12, 52, 6, 40, 20, 14, 21, -6, 15)); b.p(FLESH[1], *q(-5, -14, 14, -24, 37, -23, 48, -11, 50, 5, 39, 18, 14, 19, -5, 13)); b.p(FLESH[0], *q(-5, -2, 20, -6, 40, 0, 39, 18, 14, 19, -5, 13))
        for l, o in ((10, -17), (20, -20), (31, -20), (41, -14), (25, -12), (13, -9), (36, -9)): ball(b, FLESH, *up(l, o), 5.4, 4.6); b.r('#ffb09a' if ps.glow else FLESH[3], *up(l + 2, o - 2), 2, 2)
        b.l(FLESH[3], *q(4, -14, 18, -15, 30, -14, 44, -9)); b.l(FLESH[2], *q(2, -8, 16, -9, 28, -6))
        for l, o in ((0, -8), (8, -4)): b.p(GOWN[0], *q(l, o, l - 12, o + 1, l - 9, o + 8, l + 2, o + 9))
        plate(b, *q(-4, 2, 12, 2, 13, 22, -2, 19)); plate(b, *q(11, 0, 28, 0, 29, 25, 10, 24)); plate(b, *q(27, -2, 45, -4, 46, 22, 27, 26))
    if draw('legF'): leg(ff, SKIN, 5)
    if draw('head'):
        c = add(up(50, 12), V(180 - (ps.head or 60), 8)); o = lambda x, y: (c[0] + x, c[1] + y); ball(b, SKIN, *c, 8, 8); b.p(SKIN[1], *o(0, 0), *o(9, 1), *o(9, 6), *o(3, 9)); b.p('#1b0a10', *o(2, 5), *o(9, 4), *o(8, 7 + (ps.jaw or 0)), *o(3, 8 + (ps.jaw or 0))); b.l(BONE[2], *o(4, 5), *o(8, 5))
        b.r('#12181a', c[0] + 3, c[1] - 1, 5, 3); b.r(RED if ps.eye else '#dfe9c8', c[0] + 5, c[1], 2, 1); plate(b, *o(-11, 3), *o(-10, -9), *o(-1, -13), *o(8, -9), *o(9, -3), *o(-2, -4)); spur(b, *o(-4, -10), 205, 10, 3, SHELL)
    if draw('armF'):
        s = up(42, 10); a1, a2 = ps.armF or (24, 66); e = add(s, V(a1, 28)); h = add(e, V(a2, 32)); limb(b, FLESH, s, e, 10, 9); limb(b, FLESH, e, h, 9, 11)
        d, n = V(a2, 1), V(a2 - 90, 1); q = lambda k, u: (e[0] + d[0] * k + n[0] * u, e[1] + d[1] * k + n[1] * u); sg = 1 if n[1] < 0 or a2 > 120 else -1
        for k0, k1, w in ((-8, 9, 13), (7, 25, 16), (22, 44, 18)): plate(b, *q(k0, w * sg), *q(k1, (w + 2) * sg), *q(k1 + 3, -5 * sg), *q(k0 + 2, -4 * sg))
        ball(b, SHELL, *h, 12, 11); [spur(b, *add(h, V(a2 + k, 6)), a2 + k, 13, 4, BONE) for k in (-38, 0, 38)]
        ax, ay = s; plate(b, ax - 15, ay + 7, ax - 13, ay - 10, ax + 2, ay - 17, ax + 15, ay - 9, ax + 14, ay + 6, ax, ay + 10); spur(b, ax - 6, ay - 13, 198, 13, 4, SHELL); spur(b, ax + 6, ay - 13, 172, 11, 4, SHELL)
    if ps.roll: im = im.rotate(ps.roll, Image.Resampling.NEAREST, center=(86, 160), translate=ps.shift or (0, 0))
    return im


def shell_pose(key, t, i):
    s = sin(2 * pi * t); Q = lambda **k: Pose(k); f = lambda u: (cos(2 * pi * u) * 12, -max(0, -sin(2 * pi * u)) * 7); k = t
    if key == 'idle': return Q(y=s, lean=24 + s, armF=(26 + s * 2, 72 + s * 2), armB=(12 - s, 34), jaw=max(0, s))
    if key == 'walk': return Q(y=-abs(cos(2 * pi * t)) * 2, lean=26 + s * 2, feet=((f(t + .5)[0] - 2, f(t + .5)[1]), f(t)), armF=(28 + s * 4, 74 + s * 3), armB=(8 - s * 16, 34 - s * 8))
    if key == 'turn': return Q(y=2, lean=6, armF=(4, 20), armB=(-10, 10), feet=((-8, 0), (7, 0)), head=30)
    if key == 'raise': return Q(x=-4 * k, y=2 * k, lean=24 - 34 * k, armF=(60 + 112 * k, 90 + 98 * k), armB=(20 + 20 * k, 50), feet=((-19, 0), (15, 0)), head=40, jaw=2 + 3 * k, eye=1, glow=i % 2)
    if key == 'slam': return Q(x=8, y=8, lean=54, armF=(64 - i * 4, 34 - i * 2), armB=(-40, -30), feet=((-23, 0), (21, 0)), head=90, jaw=5, eye=1)
    if key == 'slamR': return Q(x=7, y=10 - i * 2, lean=52 - i * 8, armF=(58 - i * 8, 30 + i * 8), armB=(-10, 10), feet=((-21, 0), (19, 0)), head=80 - i * 6, jaw=2, glow=1)
    if key == 'block': return Q(x=-3, lean=20, armF=(56, 128), armB=(10, 30), feet=((-17, 0), (12, 0)), head=70)
    if key == 'hit': return Q(x=-5, lean=2, armF=(44, 80), armB=(30, 60), head=10, jaw=5, glow=1)
    if key == 'death': return Q(x=0, y=6 * k, lean=30 + 20 * k, armF=(40 - 20 * k, 40), armB=(10, 20), head=70 + 20 * k, jaw=3, roll=-72 * min(1, k * 1.1) ** 1.7, shift=(round(-14 * k), round(-36 * k * k)))
    raise KeyError(key)


# ================================================================== the swollen one
def spitter(ps, part=None):
    im = canvas(150, 118); b = Pen(im, 70, 110); hip = (ps.x or 0, -30 + (ps.y or 0)); lean = ps.lean if ps.lean is not None else 14; draw = lambda n: part is None or part == n; sw = ps.swell or 0
    up = lambda l, o=0: add(add(hip, V(180 - lean, l)), V(90 - lean, o)); fb, ff = ps.feet or ((-11, 0), (11, 0)); dim = tuple(mix(c, '#0c1216', .34) for c in SKIN)

    def leg(f, r_, o):
        k = knee((hip[0] + o, hip[1]), (f[0], f[1] - 4), 15, 14); limb(b, r_, (hip[0] + o, hip[1]), k, 6, 4.4); limb(b, r_, k, (f[0], f[1] - 4), 4.2, 3); x, y = f; b.p(ink, x - 5, y + 1, x - 4, y - 6, x + 3, y - 6, x + 11, y - 1, x + 11, y + 1); b.p(r_[1], x - 4, y, x - 3, y - 5, x + 2, y - 5, x + 9, y - 1, x + 9, y)
    arm = lambda s, a1, a2, r_: (limb(b, r_, s, add(s, V(a1, 13)), 3.2, 2.6), limb(b, r_, add(s, V(a1, 13)), add(add(s, V(a1, 13)), V(a2, 12)), 2.6, 1.8), [b.l(r_[2], *add(add(s, V(a1, 13)), V(a2, 12)), *add(add(add(s, V(a1, 13)), V(a2, 12)), V(a2 + k, 5))) for k in (-22, 0, 22)])
    if draw('armB'): arm(up(28, -5), *(ps.armB or (20, 60)), dim)
    if draw('legB'): leg(fb, dim, -4)
    if draw('torso'):
        r = 15 + sw * 3.4; c = up(12, 5 + sw * 1.5)
        q = lambda *a: [v for l, o in zip(a[::2], a[1::2]) for v in up(l, o)]
        b.p(ink, *q(-3, -11, 20, -13, 34, -7, 35, 6, 14, 10, -4, 9)); b.p(SKIN[1], *q(-2, -9, 20, -11, 33, -6, 34, 4, 14, 8, -3, 7)); b.l(SKIN[3], *q(6, -10, 20, -11, 33, -6))
        for i in range(3): growth(b, *up(8 + i * 9, -10 + i), 4.4, i)
        # the sac: skin stretched until what is in it shows through
        ball(b, (ACID[0], '#5b7a34', '#86a648', '#c3dc7a'), *c, r, r * .96); e = lambda col, k, ox, oy: b.draw.ellipse([round(b.x + c[0] + ox - r * k), round(b.y + c[1] + oy - r * k), round(b.x + c[0] + ox + r * k), round(b.y + c[1] + oy + r * k)], col)
        e(ACID[1], .72, 1, 2); e(ACID[2], .5 + sw * .04, 1, 3); e(ACID[3], .22 + sw * .05, 2, 4)
        for a in (.3, 1.2, 2.3, 3.6, 4.5, 5.4): b.l(FLESH[1], c[0] + cos(a) * r * .95, c[1] + sin(a) * r * .95, c[0] + cos(a + .25) * r * .66, c[1] + sin(a + .25) * r * .62, c[0] + cos(a + .1) * r * .42, c[1] + sin(a + .1) * r * .44)
        b.r('#f4ffd0', c[0] - r * .5, c[1] - r * .62, 5, 2); b.r('#f4ffd0', c[0] - r * .62, c[1] - r * .4, 2, 3)
        b.p(ink, *q(34, -8, 35, 6, 26, 9, 22, 1, 18, -13)); b.p(GOWN[1], *q(33, -7, 34, 4, 27, 7, 23, 0, 19, -11)); b.l(GOWN[3], *q(20, -11, 33, -7, 34, 2)); x, y = hip; b.p(ink, x - 11, y - 3, x + 9, y - 1, x + 9, y + 9, x + 3, y + 5, x - 2, y + 12, x - 9, y + 6); b.p(GOWN[1], x - 9, y - 2, x + 8, y, x + 7, y + 6, x + 3, y + 3, x - 2, y + 9, x - 8, y + 5); b.l(GOWN[0], x - 4, y, x - 3, y + 6)
    if draw('legF'): leg(ff, SKIN, 4)
    if draw('head'):
        a = ps.head if ps.head is not None else 48; n = up(33, 2); c = add(n, V(180 - a, 11)); o = lambda x, y: (c[0] + x, c[1] + y); j = ps.jaw or 0
        if not part: limb(b, SKIN, n, c, 4.4 + sw, 4.4 + sw * .6); ball(b, (ACID[0], '#6b8a3c', ACID[2], ACID[3]), n[0] + 5, n[1] - 3, 4 + sw * 1.5, 4.4 + sw * 1.3)
        ball(b, SKIN, *c, 7.4, 7.8); b.p(SKIN[1], *o(0, -1), *o(9, 0), *o(9, 4), *o(2, 8)); b.p('#1b0a10', *o(1, 3), *o(11, 2), *o(10, 6 + j), *o(2, 8 + j)); b.p(ACID[1], *o(4, 5 + j * .4), *o(10, 4 + j * .4), *o(9, 6 + j), *o(4, 7 + j))
        if j > 1: b.l(ACID[2], *o(8, 6 + j), *o(8, 10 + j)); b.r(ACID[3], c[0] + 8, c[1] + 10 + j, 1, 2)
        else: b.l(ACID[2], *o(7, 6), *o(7, 9))
        b.r('#12181a', c[0] + 2, c[1] - 3, 5, 3); b.r(ACID[3] if ps.eye else '#dfe9c8', c[0] + 4, c[1] - 2, 2, 1); b.p(HAIR[1], *o(-9, 0), *o(-7, -7), *o(-1, -9), *o(3, -7), *o(-2, -5), *o(-5, 3), *o(-7, 7)); b.l(HAIR[3], *o(-5, -6), *o(0, -8)); b.l(ACID[1], *o(-4, 6), *o(-2, 1), *o(2, -4)); b.l(FLESH[1], *o(-3, 7), *o(0, 3), *o(3, 0))
    if draw('armF'): arm(up(28, 4), *(ps.armF or (30, 80)), SKIN)
    return im if not ps.roll else im.rotate(ps.roll, Image.Resampling.NEAREST, center=(70, 110), translate=ps.shift or (0, 0))


def spitter_pose(key, t, i):
    s = sin(2 * pi * t); Q = lambda **k: Pose(k); f = lambda u: (cos(2 * pi * u) * 8, -max(0, -sin(2 * pi * u)) * 5)
    if key == 'idle': return Q(y=s, lean=14 + s, swell=.3 + .3 * s, armF=(28 + s * 3, 82), armB=(18, 60 + s * 4))
    if key == 'walk': return Q(y=-abs(cos(2 * pi * t)) * 1.5, lean=12 + s * 4, swell=.3 + .2 * s, feet=((f(t + .5)[0] - 2, f(t + .5)[1]), f(t)), armF=(30 + s * 10, 84), armB=(18 - s * 10, 60))
    if key == 'swell': return Q(x=-4 * t, y=2 * t, lean=14 - 26 * t, swell=.4 + 1.6 * t, head=48 - 40 * t, armF=(40 + 40 * t, 110), armB=(30 + 30 * t, 90), jaw=1 + 2 * t, eye=1, feet=((-14, 0), (12, 0)))
    if key == 'spit': return Q(x=5, y=2, lean=40, swell=.1, head=84, armF=(-10, 10), armB=(-20, 0), jaw=7, eye=1, feet=((-15, 0), (14, 0)))
    if key == 'spitR': return Q(x=3, y=3 - i, lean=34 - i * 8, swell=.1, head=78 - i * 8, armF=(14, 40), armB=(8, 30), jaw=4 - i * 2)
    if key == 'hit': return Q(x=-4, lean=-8, swell=.6, head=14, armF=(60, 110), armB=(50, 90), jaw=4)
    if key == 'death': return Q(y=3 * t, lean=-6 - 6 * t, swell=max(0, .8 - t), head=10, armF=(50 - 40 * t, 90 - 80 * t), armB=(40 - 30 * t, 80 - 70 * t), jaw=4, roll=84 * min(1, t * 1.15) ** 1.6, shift=(round(16 * t), round(-6 * t)))
    raise KeyError(key)


PARTS = ('armB', 'legB', 'legF', 'torso', 'head', 'armF')
UP = [('idle', [11] * 4, 1), ('walk', [5] * 8, 1), ('reachW', [6, 7, 9], 0), ('reach', [4, 6], 0), ('reachR', [16, 30], 0), ('rushW', [8, 8, 9], 0), ('rush', [4] * 6, 1), ('rushR', [24, 30], 0), ('hit', [8], 0), ('death', [6, 6, 6, 6, 30], 0)]
SPEC = {
    'bioWalker': (walker, walker_pose, (204, 124, 74, 116), UP),
    'bioLurker': (lambda p, q=None: walker(p, q, True), walker_pose, (204, 124, 74, 116), UP + [('tube', [16] * 4, 1), ('stir', [4] * 4, 1), ('burst', [5, 8], 0)]),
    'bioCrawler': (crawler, crawler_pose, (130, 84, 62, 74), [('idle', [12] * 4, 1), ('crawl', [5] * 6, 1), ('hiss', [9, 9, 10], 0), ('leap', [8, 40], 0), ('land', [16, 40], 0), ('hit', [8], 0), ('death', [6, 7, 8, 30], 0)]),
    'bioShell': (shell, shell_pose, (196, 170, 86, 160), [('idle', [14] * 4, 1), ('walk', [8] * 8, 1), ('turn', [40], 0), ('raise', [10, 10, 12, 8, 7, 7], 0), ('slam', [4, 8], 0), ('slamR', [30, 22, 22], 0), ('block', [10], 0), ('hit', [8], 0), ('death', [8, 8, 8, 8, 30], 0)]),
    'bioSpitter': (spitter, spitter_pose, (150, 118, 70, 110), [('idle', [12] * 4, 1), ('walk', [8] * 6, 1), ('swell', [10, 11, 11, 12], 0), ('spit', [6, 6], 0), ('spitR', [24, 34], 0), ('hit', [8], 0), ('death', [6, 6, 6, 6, 30], 0)]),
}


def write(name, images, size, anchor, clips, parts, cols=10):
    W, H = size; sheet = canvas(W * cols, H * ceil(len(images) / cols))
    for i, im in enumerate(images): sheet.paste(im, (W * (i % cols), H * (i // cols)))
    sheet.quantize(255, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(OUT / (name + '.png'), optimize=True)
    return dict(src=name + '.png', w=W, h=H, cols=cols, anchor=list(anchor), clips=clips, parts=parts)


def main():
    data, review = {}, []
    for name, (draw, pose, (W, H, X, Y), clips) in SPEC.items():
        images, out = [], {}
        for key, ticks, loop in clips:
            ids = []
            for i in range(len(ticks)): ids.append(len(images)); images.append(draw(pose(key, i / (len(ticks) if loop else max(1, len(ticks) - 1)), i)))
            out[key] = dict(frames=ids, ticks=ticks, loop=bool(loop)); review.append((name + ' ' + key, [images[k] for k in ids]))
        cuts = {}
        for p in PARTS:
            im = draw(pose('hit', 0, 0), p); x0, y0, x1, y1 = im.getbbox(); images.append(im); cuts[p] = dict(cel=len(images) - 1, box=[x0 - X, y0 - Y, x1 - X, y1 - Y])
        review.append((name + ' parts', [images[c['cel']] for c in cuts.values()]))
        data[name] = write(name, images, (W, H), (X, Y), out, cuts)
    (OUT / 'failures.json').write_text(json.dumps(data, separators=(',', ':')) + '\n')
    for name in SPEC if len(sys.argv) > 1 else ():
        rows = [r for n, r in review if n.startswith(name + ' ')]; w = max(sum(i.width for i in r) for r in rows); h = sum(r[0].height for r in rows)
        o = Image.new('RGBA', (w, h), '#39474a'); y = 0
        for r in rows:
            x = 0
            for im in r: o.alpha_composite(im, (x, y)); x += im.width
            y += r[0].height
        o.save(f'{sys.argv[1]}_{name}.png')
    for k, v in data.items(): print(k, v['w'], v['h'], (OUT / v['src']).stat().st_size)


main()
