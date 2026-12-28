"""Victor Cross, the boss of STAGE 02: pixel cels from an articulated figure.

    python3 scripts/build_victor.py [preview.png]     (Python 3 + Pillow, a few seconds)

Four heads tall like Widow, but 116 px instead of 96 and twice as broad. Every pose is a set of joints (hip,
lean, hands, feet); the body is drawn as shapes at SS times the size, reduced to the pixel grid by majority
(no blending, so only palette colours remain) and outlined. Facing right; the light comes from the front.
Writes assets/characters/stage02/victor.png + victor.json (trimmed frames and clips; origin = middle of the soles).
"""
from math import cos, sin, pi, radians, hypot, atan2, acos, degrees
from multiprocessing import Pool
from pathlib import Path
import json, sys
import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / 'assets' / 'characters' / 'stage02'
W, H, OX, OY, SS = 260, 230, 130, 190, 5

PAL = {
    'ink': '#0d0b18',
    'skin0': '#5e2f2a', 'skin1': '#8f4d38', 'skin2': '#bd734c', 'skin3': '#e0a06c',
    'hair0': '#7a4a1c', 'hair1': '#c48a2c', 'hair2': '#efc452', 'hair3': '#fff0a8',
    'shirt0': '#15131f', 'shirt1': '#262436', 'shirt2': '#3d3b54', 'shirt3': '#62607e',
    'coat0': '#6d6f92', 'coat1': '#a9adc8', 'coat2': '#e4e6f2', 'coat3': '#ffffff',
    'pant0': '#121320', 'pant1': '#22253a', 'pant2': '#373c56', 'pant3': '#565d7e',
    'boot0': '#1f1418', 'boot1': '#3e272a', 'boot2': '#6b4640', 'boot3': '#a3766a',
    'gold0': '#8a5a16', 'gold1': '#e0a52e', 'gold2': '#ffe98c',
    'lens': '#05040a', 'glint': '#b79cff', 'white': '#ffffff', 'mouth': '#5a1f28', 'ember': '#ff7a35', 'cig': '#f3efe4',
    'lining': '#4b2f78', 'lining2': '#6d49a8',
    'cut0': '#ff4fa8', 'cut1': '#ffd3ea',
}
NAMES = list(PAL)
RGB = np.array([[int(PAL[n][i:i + 2], 16) for i in (1, 3, 5)] for n in NAMES], np.uint8)
IDX = {n: i + 1 for i, n in enumerate(NAMES)}  # 0 = nothing


def curve(pts, n=5):
    """Closed Catmull-Rom through the points."""
    out, m = [], len(pts)
    for i in range(m):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % m], pts[(i + 2) % m]
        for k in range(n):
            t = k / n
            out.append(tuple(.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t ** 3) for j in (0, 1)))
    return out


class Art:
    def __init__(self):
        self.im = Image.new('L', (W * SS, H * SS))
        self.d = ImageDraw.Draw(self.im)

    def poly(self, c, pts, grow=0.0):
        q = [((x + OX) * SS, (y + OY) * SS) for x, y in pts]
        self.d.polygon(q, IDX[c])
        if grow:
            self.d.line(q + q[:2], IDX[c], width=round(grow * 2 * SS), joint='curve')

    def line(self, c, pts, w=1.0):
        q = [((x + OX) * SS, (y + OY) * SS) for x, y in pts]
        self.d.line(q, IDX[c], width=max(1, round(w * SS)), joint='curve')
        r = w * SS / 2
        for x, y in (q[0], q[-1]): self.d.ellipse((x - r, y - r, x + r, y + r), IDX[c])

    def dot(self, c, x, y, r):
        x, y, r = (x + OX) * SS, (y + OY) * SS, r * SS
        self.d.ellipse((x - r, y - r, x + r, y + r), IDX[c])

    def pixels(self):
        """Majority of every SS x SS block; a block is empty when more than half of it is."""
        a = np.asarray(self.im).reshape(H, SS, W, SS).transpose(0, 2, 1, 3).reshape(H, W, SS * SS)
        n = len(NAMES) + 1
        votes = np.stack([(a == k).sum(-1) for k in range(n)], -1)
        for thin in ('gold1', 'gold2', 'glint', 'cig', 'ember', 'white'): votes[..., IDX[thin]] = votes[..., IDX[thin]] * 1.7
        solid = votes[..., 1:].argmax(-1) + 1
        g = np.where(votes[..., 0] > SS * SS / 2, 0, solid)
        # one dark pixel all around
        m = g > 0
        r = np.zeros_like(m)
        r[1:] |= m[:-1]; r[:-1] |= m[1:]; r[:, 1:] |= m[:, :-1]; r[:, :-1] |= m[:, 1:]
        g[r & ~m] = IDX['ink']
        return g.astype(np.uint8)


class Frame:
    """Local coordinates: x forward, y down, turned by `a` degrees (clockwise) around the origin."""
    def __init__(self, x, y, a=0.0): self.x, self.y, self.c, self.s, self.a = x, y, cos(radians(a)), sin(radians(a)), a
    def __call__(self, x, y): return (self.x + x * self.c - y * self.s, self.y + x * self.s + y * self.c)
    def pts(self, *a): return [self(x, y) for x, y in zip(a[::2], a[1::2])]


LIGHT = (0.62, -0.78)


def limb(art, a, b, prof, pal, ink=0.9, flip=1):
    """A muscled segment a -> b. prof: (t, front half-width, back half-width); shaded across by the light."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    d = hypot(dx, dy) or 1
    ux, uy = dx / d, dy / d
    nx, ny = uy * flip, -ux * flip                     # 'front' of the limb
    lit = 1 if nx * LIGHT[0] + ny * LIGHT[1] >= 0 else -1
    at = lambda t, k: (a[0] + dx * t + nx * k, a[1] + dy * t + ny * k)
    def shape(lo, hi, t0=-9.0, t1=9.0):
        up = [at(t, hi(f, k)) for t, f, k in prof if t0 <= t <= t1]
        dn = [at(t, lo(f, k)) for t, f, k in prof if t0 <= t <= t1]
        return curve(up + dn[::-1], 3)
    full = shape(lambda f, k: -k, lambda f, k: f)
    art.poly('ink', full, ink)
    art.poly(pal[1], full)
    if lit > 0:
        art.poly(pal[0], shape(lambda f, k: -k, lambda f, k: -k * .42))
        art.poly(pal[2], shape(lambda f, k: -k * .1, lambda f, k: f))
        art.poly(pal[3], shape(lambda f, k: f * .52, lambda f, k: f * .9, .08, .72))
    else:
        art.poly(pal[0], shape(lambda f, k: f * .42, lambda f, k: f))
        art.poly(pal[2], shape(lambda f, k: -k, lambda f, k: f * .1))
        art.poly(pal[3], shape(lambda f, k: -k * .9, lambda f, k: -k * .52, .08, .72))


def ik(a, b, l1, l2, bend):
    """Middle joint between a and b; b is pulled in when it is out of reach."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    d = hypot(dx, dy) or 1e-6
    m = (l1 + l2) * .995
    if d > m: b = (a[0] + dx * m / d, a[1] + dy * m / d); dx, dy, d = b[0] - a[0], b[1] - a[1], m
    k = max(-1, min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))
    t = atan2(dy, dx) + bend * acos(k)
    return (a[0] + l1 * cos(t), a[1] + l1 * sin(t)), b


SKIN = ('skin0', 'skin1', 'skin2', 'skin3')
SHIRT = ('shirt0', 'shirt1', 'shirt2', 'shirt3')
PANT = ('pant0', 'pant1', 'pant2', 'pant3')
BOOT = ('boot0', 'boot1', 'boot2', 'boot3')
FARSKIN = ('skin0', 'skin0', 'skin1', 'skin2')
FARSHIRT = ('shirt0', 'shirt0', 'shirt1', 'shirt2')
FARPANT = ('pant0', 'pant0', 'pant1', 'pant2')
UPPER, FORE, THIGH, SHIN = 22.0, 21.0, 24.5, 22.5

BASE = dict(
    hip=(0, -52), lean=2, head=0, look=0,
    near=(-15, 32), far=(9, 33), bendN=1, bendF=1,      # hands from the shoulders; which way the elbows go
    fn=(-13, 0), ff=(12, 0), an=0, af=0,                # soles; foot angles
    kn=-1, kf=-1,                                       # knees forward
    hn='fist', hf='fist', mood='neutral', rot=0,        # rot: the whole body around the hip
    sway=0, fly=0, cig=None, coat=1, dy=0, headOver=0,
)


def hand(art, p, ang, kind, far):
    c = FARSKIN if far else SKIN
    f = Frame(p[0], p[1], ang)
    if kind == 'pocket': return
    if kind == 'fist':
        s = curve(f.pts(-2, -5, 4, -5.6, 7.4, -3, 7.6, 2.6, 4.4, 5.6, -2, 5))
        art.poly('ink', s, .9); art.poly(c[1], s)
        art.poly(c[2], curve(f.pts(-1, -4.6, 4, -5.2, 6.8, -2.6, 6.6, .6, 1, 1)))
        art.poly(c[3], f.pts(2, -4.6, 5.6, -3.4, 5.4, -1.8, 2, -2.6))
        for k in (-2.0, .6, 3.0): art.line(c[0], f.pts(4.4, k, 7.2, k - .1), .5)
        art.line('gold1', f.pts(5.0, .6, 5.6, 2.8), 1.4)
        if not far: art.dot('gold2', *f(5.4, .9), .5)
    elif kind == 'open':                                # palm out, fingers spread
        for k, l in ((-34, 6), (-14, 8.4), (4, 8.6), (22, 7.4)):
            a, b = f(4, k * .1), f(4 + l * cos(radians(k)), k * .1 + l * sin(radians(k)))
            art.line('ink', [a, b], 4.4); 
        art.line('ink', f.pts(0, 2, 3, 8.4), 4.6)
        for k, l in ((-34, 6), (-14, 8.4), (4, 8.6), (22, 7.4)):
            a, b = f(4, k * .1), f(4 + l * cos(radians(k)), k * .1 + l * sin(radians(k)))
            art.line(c[2], [a, b], 2.5)
        art.line(c[1], f.pts(0, 2, 3, 8.4), 2.7)
        s = curve(f.pts(-3, -4.2, 4, -5, 6.6, -1, 5, 4.4, -2, 4.4))
        art.poly('ink', s, .5); art.poly(c[2], s); art.poly(c[1], curve(f.pts(-3, 0, 3, .6, 5, 4, -2, 4.2)))
        art.line('gold1', f.pts(7.4, -1.2, 7.6, .9), 1.3)
    elif kind == 'claw':                                # reaching to seize
        for k in (-4.4, -1.4, 1.8):
            art.line('ink', f.pts(3, k, 9, k - 1.6, 12, k + 1.6), 4.4)
        art.line('ink', f.pts(1, 4, 6, 8, 9.4, 6), 4.4)
        for k in (-4.4, -1.4, 1.8): art.line(c[2], f.pts(3, k, 9, k - 1.6, 12, k + 1.6), 2.5)
        art.line(c[1], f.pts(1, 4, 6, 8, 9.4, 6), 2.6)
        s = curve(f.pts(-3, -5, 4, -6, 6, 0, 4, 5, -3, 4.6)); art.poly(c[2], s); art.poly(c[1], curve(f.pts(-3, 0, 4, 1, 4, 5, -3, 4.6)))
        art.line('gold1', f.pts(6, -2.6, 6.4, -.4), 1.3)
    elif kind == 'cig':                                 # two fingers, a cigarette between them
        s = curve(f.pts(-3, -4.4, 4, -5, 6, -1, 4, 4.8, -2, 4.6)); art.poly('ink', s, .9); art.poly(c[2], s); art.poly(c[1], curve(f.pts(-3, 0, 3, .6, 4, 4.4, -2, 4.4)))
        art.line('ink', f.pts(4, -3, 10, -5), 3.8); art.line(c[3], f.pts(4, -3, 10, -5), 2.2)
        art.line('ink', f.pts(4, .2, 10, -1.4), 3.8); art.line(c[2], f.pts(4, .2, 10, -1.4), 2.2)
        art.line('gold1', f.pts(5.4, 0, 5.8, 2), 1.3)
        art.line('cig', f.pts(8, -4.6, 11.4, -13), 1.7); art.dot('ember', *f(11.8, -14), 1.1)
    elif kind == 'flat':                                # propped on the floor
        s = curve(f.pts(-3, -4, 5, -3.6, 9, .4, 8, 3, -3, 3.4)); art.poly('ink', s, .9); art.poly(c[2], s); art.poly(c[1], curve(f.pts(-3, 0, 6, .4, 8, 3, -3, 3.2)))


def arm(art, s, h, bend, kind, far, ang=None):
    e, h = ik(s, h, UPPER, FORE, bend)
    pal, sk = (FARSHIRT, FARSKIN) if far else (SHIRT, SKIN)
    a = degrees(atan2(h[1] - e[1], h[0] - e[0]))
    # forearm first (bare, rolled sleeve), then the sleeve over the elbow
    limb(art, e, h, [(-.08, 5.6, 5.6), (.12, 7.8, 7.2), (.34, 8.4, 7.4), (.62, 6.4, 6), (.9, 4.5, 4.5), (1.02, 4.4, 4.4)], sk, flip=-bend)
    if kind != 'pocket':
        f = Frame(e[0] + (h[0] - e[0]) * .86, e[1] + (h[1] - e[1]) * .86, a)
        if not far:                                     # the watch
            art.poly('ink', f.pts(-2.2, -5.2, 2.4, -5.2, 2.4, 5.2, -2.2, 5.2)); art.poly('gold1', f.pts(-1.4, -4.6, 1.6, -4.6, 1.6, 4.6, -1.4, 4.6))
            art.poly('gold2', f.pts(-1.2, -3.6, 1.4, -3.6, 1.4, -.6, -1.2, -.6)); art.dot('lens', *f(.1, .8), 1.2)
        else: art.poly('gold0', f.pts(-1.2, -4.4, 1.2, -4.4, 1.2, 4.4, -1.2, 4.4))
    hand(art, h, a if ang is None else ang, kind, far)
    limb(art, s, e, [(-.16, 6.4, 6.4), (0, 9.4, 9), (.3, 10.2, 9.4), (.6, 9.4, 8.4), (.9, 8, 7.8), (1.12, 7.4, 7.4)], pal, flip=-bend)
    c = Frame(e[0], e[1], degrees(atan2(e[1] - s[1], e[0] - s[0])))
    art.line(pal[3], c.pts(1.4, -6.2, 1.8, 6.2), 1.1)     # the rolled cuff
    return h


def leg(art, hip, foot, bend, ang, far):
    pal, bt = (FARPANT, ('boot0', 'boot0', 'boot1', 'boot2')) if far else (PANT, BOOT)
    ank = (foot[0] - 1.5 + 7 * sin(radians(ang)), foot[1] - 8.5 * cos(radians(ang)))
    k, ank = ik(hip, ank, THIGH, SHIN, bend)
    # boot
    f = Frame(ank[0], ank[1], ang)
    s = curve(f.pts(-6.2, -7, 5.4, -7, 6.2, -.5, 12.4, 1.8, 15, 5, 14.6, 8.4, -6.4, 8.4, -6.8, 2), 4)
    art.poly('ink', s, .9); art.poly(bt[1], s)
    art.poly(bt[2], curve(f.pts(-1, -6, 4.6, -6.2, 5.2, .2, 11.6, 2.4, 13.4, 5, 3, 4.6, -.6, 2)))
    art.poly(bt[3], curve(f.pts(1.6, -5.4, 4, -5.4, 4.6, .2, 9.6, 2.6, 5, 2.6, 2, .2)))
    art.poly('ink', f.pts(-6.8, 6.6, 15, 6.6, 15, 9, -6.8, 9)); art.line(bt[2], f.pts(-5, 6.4, 13.6, 6.4), .7)
    art.line('gold1' if not far else 'gold0', f.pts(-5.4, -.6, 4.6, -.4), 1.2)
    limb(art, k, (ank[0], ank[1] - 1), [(-.1, 7, 7), (.1, 7.8, 8), (.34, 7, 9), (.68, 6.4, 7.4), (1.0, 7, 7.2)], pal, flip=1)
    limb(art, hip, k, [(-.12, 9.6, 9.6), (.14, 11.4, 10.8), (.42, 11, 10), (.75, 9, 8.6), (1.06, 7.6, 7.6)], pal, flip=1)
    q = Frame(k[0], k[1], degrees(atan2(k[1] - hip[1], k[0] - hip[0])))
    art.line(pal[0], q.pts(-2, -3, 1, 4), .8)
    return k


def head(art, x, y, a, mood, cig, look=0):
    f = Frame(x, y, a)
    P, C = f.pts, lambda *q: curve(f.pts(*q), 4)
    # neck
    neck = P(-8, 7, -7.4, -5, 6, -5, 8, 6); art.poly('ink', neck, .9); art.poly('skin1', neck); art.poly('skin2', P(0, 7, 1, -3, 6, -4, 8, 6)); art.poly('skin0', P(-3, -4, 8, -4, 6, 0, 0, 1))
    # skull and jaw
    face = C(-8.6, -20, 0, -24, 8.6, -22, 11.4, -17, 11.6, -11, 13.4, -8.4, 12.2, -6.2, 12.8, -2, 11.2, 3, 7.6, 4.8, 1.4, 4.4, -5.6, 1.4, -9.4, -4.6, -10, -12)
    art.poly('ink', face, .9); art.poly('skin2', face)
    art.poly('skin1', C(-10, -12, -5, -11, -4.4, -5, -1, .4, 6, 2.6, 7, 4.4, 1.4, 4.2, -5.4, 1.2, -9.2, -4.8))
    art.poly('skin3', C(4, -11.4, 10.6, -11.6, 12.4, -8.6, 10.4, -7, 5, -7.8))
    art.poly('skin3', P(5, 1.4, 10.8, .8, 9.8, 3.2, 6, 3.4))                            # chin
    art.poly('skin0', C(-8.6, -4, -4.6, .2, 1.6, 4, -5, 1.4))
    # ear
    e = C(-8.8, -13.6, -5.4, -14, -4.6, -10, -6.4, -6.6, -9, -8.6); art.poly('ink', e, .5); art.poly('skin2', e); art.line('skin0', P(-7.2, -11.8, -6.4, -8.8), .8)
    # slicked-back hair
    hair = C(10.4, -19, 12, -21.8, 9.4, -25.6, 3, -27.6, -5, -27, -11.6, -23.6, -14.6, -17, -14, -10.6, -11.6, -5.6, -9.6, -7, -8.8, -13, -6.4, -17.6, -1, -20, 5, -20)
    art.poly('ink', hair, .9); art.poly('hair1', hair)
    art.poly('hair0', C(-14, -17, -10, -16.4, -8.8, -13, -9.8, -7, -11.6, -6, -13.6, -10.6))
    art.poly('hair2', C(11, -21.8, 9, -24.8, 3, -26.6, -5, -26, -10.4, -22.8, -4, -23.2, 4, -22.4))
    for q in ((9.4, -20.8, 2, -21.6, -6, -20, -12.6, -13), (11, -22.6, 3, -24.2, -6, -23, -13, -17.4)): art.line('hair0', P(*q), .8)
    art.line('hair3', P(9, -24.2, 2.4, -25.8, -4.4, -25), 1.2); art.line('hair2', P(-7, -20.4, -11, -15.6), .8)
    # brow and sunglasses
    up = 2.2 if mood == 'surprise' else 0
    art.line('hair0', P(1.4, -18.2 - up, 5, -18.8 - up) if mood != 'grit' else P(1.4, -18.8, 5, -17.6), 1.5); art.line('hair0', P(8, -18.8 - up, 11.4, -18 - up) if mood != 'grit' else P(8, -17.6, 11.4, -18.8), 1.5)
    g = 1.4 if mood == 'out' else 0
    art.line('ink', P(-6.6, -14.6 + g, 1, -15.4 + g), 1.6)
    art.poly('lens', P(-.6, -17 + g, 6.6, -17 + g, 6.2, -11.4 + g, 3.4, -10.2 + g, .2, -11.6 + g), .5)
    art.poly('lens', P(7, -17 + g, 13, -16.6 + g, 12.8, -12 + g, 10.4, -10.8 + g, 7.6, -12 + g), .5)
    art.line('gold1', P(-.8, -17.6 + g, 13, -17.2 + g), .9)
    art.line('glint', P(1.4, -13.4 + g, 3.4, -15.6 + g), 1.2); art.line('glint', P(8.6, -13.4 + g, 10.2, -15.4 + g), 1.1); art.dot('white', *f(3.5, -15.6 + g), .6)
    # nose, mouth
    art.line('skin0', P(10.6, -8, 12.2, -7.2), .8)
    if mood in ('neutral', 'out'): art.line('mouth', P(4.6, -3.2, 9.6, -3.4), 1.2)
    elif mood == 'smirk': art.line('mouth', P(3.8, -3.8, 6.6, -2.6, 10.6, -5), 1.3); art.line('white', P(6.8, -3.7, 9.4, -4.8), .8)
    elif mood == 'talk': art.poly('mouth', C(4.6, -4.4, 10, -4.8, 9.4, -1.6, 6, -1.4)); art.line('white', P(5.6, -4, 9.2, -4.2), .9)
    elif mood == 'grin': art.poly('ink', C(2.8, -5, 10.8, -5.8, 10, -1.6, 5.2, -1.2)); art.poly('white', C(3.8, -4.4, 10.2, -5, 9.4, -2.2, 5.6, -2))
    elif mood == 'surprise': art.poly('mouth', C(5.4, -5, 9.4, -5, 9.6, -.8, 5.8, -.8))
    elif mood == 'grit': art.poly('ink', P(3.6, -4.8, 10.6, -5, 10.2, -2, 4, -1.8)); art.poly('white', P(4.4, -4.2, 10, -4.4, 9.6, -2.6, 4.8, -2.4)); art.line('ink', P(7.2, -4.4, 7.2, -2.4), .5)
    if cig == 'mouth': art.line('cig', P(9.4, -3.4, 17, -2.2), 1.6); art.dot('ember', *f(17.8, -2.1), 1.1)


SEAM = lambda x: -11 - .42 * x                         # the cut through him, in torso coordinates: rising towards the front


def seam_side(p):
    """Signed height over the cut for every pixel of the canvas, for a body posed like `p` (above it: negative)."""
    p = {**BASE, **p}
    a, hx, hy = radians(p['rot'] + p['lean']), p['hip'][0], p['hip'][1] + p['dy']
    yy, xx = np.mgrid[0:H, 0:W]
    dx, dy = xx + .5 - OX - hx, yy + .5 - OY - hy
    u, v = dx * cos(a) + dy * sin(a), -dx * sin(a) + dy * cos(a)
    return v - SEAM(u)


def halves(p):
    """처형 전용: two poses, each kept on its own side of the cut. `glow`: the edge still burns with her thread."""
    out = np.zeros((H, W), np.uint8)
    for key, sign in (('lower', 1), ('upper', -1)):
        q = p[key]
        g, d = draw(q).copy(), seam_side(q) * sign
        g[d < 0] = 0
        if key == 'upper' and q.get('clip', True): g[seam_side(q) > 0] = 0
        m, edge = g > 0, (d >= 0) & (d < (2.4 if p['glow'] else 1.6))
        g[m & edge] = IDX['cut0'] if p['glow'] else IDX['ink']
        if p['glow']: g[m & (d >= 0) & (d < 1.1)] = IDX['cut1']
        g[OY + 1:] = 0                                      # nothing under the floor
        out = np.where(g > 0, g, out)
    return out


def draw(p):
    if 'upper' in p: return halves(p)
    p = {**BASE, **p}
    art = Art()
    hx, hy = p['hip'][0], p['hip'][1] + p['dy']
    R = Frame(hx, hy, p['rot'])
    T = Frame(hx, hy, p['rot'] + p['lean'])
    turn = lambda x, y: R(x, y)
    sn, sf = T(-17.5, -34), T(14.5, -35)
    hn = tuple(a + b for a, b in zip(sn, Frame(0, 0, p['rot'])(*p['near']))); hf = tuple(a + b for a, b in zip(sf, Frame(0, 0, p['rot'])(*p['far'])))
    if p['rot']: fn, ff = turn(p['fn'][0] - hx, p['fn'][1] - hy), turn(p['ff'][0] - hx, p['ff'][1] - hy)
    else: fn, ff = p['fn'], p['ff']
    sway, fly = p['sway'], p['fly']
    # the draped coat, behind everything: hangs from the shoulders, blown back by `sway`, up by `fly`
    if p['coat']:
        V = Frame(T(-14, -36)[0], T(-14, -36)[1], (p['rot'] + p['lean']) * .55)
        back = curve(V.pts(2, -4, -9, 0, -14 - sway * .3, 16 - fly * .2, -17 - sway * .8, 40 - fly * .7, -18 - sway * 1.25, 62 - fly * 1.1, -6 - sway * 1.1, 65 - fly * 1.05, 6 - sway * .8, 58 - fly * .8, 16 - sway * .3, 38 - fly * .4, 30, 2, 20, -5), 4)
        art.poly('ink', back, .9); art.poly('lining', back)
        art.poly('lining2', curve(V.pts(2, 10, -2 - sway * .5, 34 - fly * .5, -4 - sway * .9, 56 - fly * .9, 4 - sway * .7, 54 - fly * .8, 10, 24), 4))
        edge = curve(V.pts(2, -4, -9, 0, -14 - sway * .3, 16 - fly * .2, -17 - sway * .8, 40 - fly * .7, -18 - sway * 1.25, 62 - fly * 1.1, -9 - sway * 1.12, 64 - fly * 1.06, -8 - sway * .7, 40 - fly * .7, -4, 14), 4)
        art.poly('coat1', edge); art.poly('coat2', curve(V.pts(0, -3, -8, 0, -12.6 - sway * .3, 16 - fly * .2, -15.4 - sway * .8, 40 - fly * .7, -16.4 - sway * 1.2, 60 - fly * 1.1, -13 - sway, 44 - fly * .7, -8, 14), 4))
        art.line('coat0', V.pts(-7, 6, -10 - sway * .5, 34 - fly * .5, -12 - sway * 1.0, 58 - fly), .9)
    order = p.get('order', 'normal')
    if p.get('arms', True): arm(art, sf, hf, p['bendF'], p['hf'], True, p.get('angF'))
    leg(art, R(6, -1), ff, p['kf'], p['af'] + p['rot'], True)
    leg(art, R(-5, -1), fn, p['kn'], p['an'] + p['rot'], False)
    # pelvis and belt
    q = curve(R.pts(-12, -7, 11, -7, 13, 2, 8, 9, 0, 10, -10, 9, -14, 2)); art.poly('pant1', q); art.poly('pant2', curve(R.pts(0, -5, 10, -5, 11, 2, 4, 6)))
    if p['headOver'] < 0: head(art, *T(2, -42), p['rot'] + p['lean'] * .4 + p['head'], p['mood'], p['cig'])
    # torso: the shirt, open over the chest
    body = curve(T.pts(-11.4, 1, -12, -9, -17, -19, -23, -28, -22.6, -37, -12, -43, 0, -44, 12, -42, 20.4, -36, 21, -26, 16, -14, 12.6, -6, 12.4, 1), 5)
    art.poly('ink', body, .9); art.poly('shirt1', body)
    art.poly('shirt0', curve(T.pts(-11.4, 1, -12, -9, -17, -19, -22.6, -28, -15, -27, -9.6, -16, -6, 0), 4))
    art.poly('shirt2', curve(T.pts(12.4, 0, 15.4, -14, 20.4, -26, 19.4, -35, 14, -37, 13.4, -22, 8.6, -10, 7, 0), 4))
    chest = curve(T.pts(-6, -43, 4, -41, 13, -42, 16.4, -34, 14.6, -25, 9.4, -15, 5.8, -11, 1, -18, -6, -28.6, -9, -37), 5)
    art.poly('shirt0', chest, 1.0); art.poly('skin2', chest)
    art.poly('skin1', curve(T.pts(-8, -38, -3, -36, 1, -27, 5, -18, 5.6, -12, 1, -18, -6, -28.6), 4))
    art.poly('skin3', curve(T.pts(6, -36, 14.4, -36.4, 14.4, -28, 9, -26, 5, -30), 4))                                    # the lit pec
    art.line('skin0', T.pts(3.6, -38, 4, -28, 6.2, -18), 1.0); art.line('skin0', T.pts(-5, -28.4, 0, -25.6, 4.4, -26.8, 9.6, -24.8, 14.2, -26.4), 1.0)
    art.line('skin0', T.pts(3.6, -21.6, 9, -21), .7)
    # heavy chain
    ch = T.pts(-5, -40, -3.4, -34, 1.6, -29.4, 6.6, -29, 11, -33, 12.8, -39.4)
    art.line('gold0', ch, 2.9); art.line('gold1', ch, 1.8)
    for i in range(1, 5): art.dot('gold2', *[(ch[i][j] * .6 + ch[i - 1][j] * .4) for j in (0, 1)], .7)
    art.poly('gold0', T.pts(1.6, -29.6, 7, -29.6, 6.4, -23.6, 4.2, -22, 2.2, -23.6)); art.poly('gold1', T.pts(2.4, -28.8, 6.2, -28.8, 5.6, -24.2, 4.2, -23, 3, -24.2)); art.dot('gold2', *T(3.8, -27.4), .8)
    # shirt folds, belt
    art.line('shirt3', T.pts(15.8, -34, 16, -26, 12.6, -14), .9); art.line('shirt2', T.pts(-9, -20, -6, -10, -7.6, -2), .9); art.line('shirt0', T.pts(6, -11, 7, 0), .8)
    art.poly('ink', T.pts(-12.4, -3.6, 12.6, -3.6, 12.8, 2.4, -12.6, 2.4)); art.line('boot2', T.pts(-11, -1.8, 11.6, -1.8), .9)
    art.poly('gold0', T.pts(3, -3.8, 10, -3.8, 10, 2.6, 3, 2.6)); art.poly('gold1', T.pts(3.8, -3, 9.2, -3, 9.2, 1.8, 3.8, 1.8)); art.poly('gold2', T.pts(4.4, -2.4, 6.8, -2.4, 6.4, -.4, 4.4, -.4))
    if p['coat']:                                       # far lapel, over the far shoulder
        far = curve(T.pts(9, -45, 18, -43, 26, -36, 26.6 - sway * .1, -20, 23 - sway * .3, -1, 17 - sway * .2, 0, 18.4, -18, 16.6, -31, 11, -40), 4)
        art.poly('ink', far, .9); art.poly('coat1', far); art.poly('coat2', curve(T.pts(11, -44, 18, -41.6, 24.6, -35, 25 - sway * .1, -20, 21.6 - sway * .3, -4, 20.4, -20, 18, -32), 4)); art.line('coat3', T.pts(12.6, -43, 18.4, -40.6, 23.6, -34.6), 1)
    if p['headOver'] >= 0: head(art, *T(2, -42), p['rot'] + p['lean'] * .4 + p['head'], p['mood'], p['cig'])
    if p['coat']:                                       # near lapel: it lies along the open shirt
        near = curve(T.pts(-11, -45.6, -4, -43.6, -7, -34, -9.4, -22, -9.4 - sway * .2, -6, -11 - sway * .4, 8 - fly * .2, -18 - sway * .5, 9 - fly * .2, -19 - sway * .2, -8, -20, -24, -19, -37), 4)
        art.poly('ink', near, .9); art.poly('coat1', near)
        art.poly('coat2', curve(T.pts(-11, -44.6, -5.4, -43, -8.4, -34, -10.6, -22, -10.6 - sway * .2, -6, -12 - sway * .4, 6 - fly * .2, -14.4 - sway * .3, -8, -14, -28), 4)); art.line('coat0', T.pts(-8, -41, -12.4, -31, -9.6, -27), .9)
    if p.get('arms', True): arm(art, sn, hn, p['bendN'], p['hn'], False, p.get('angN'))
    if p['coat']:                                       # and its shoulder, over the arm
        ang = atan2(hn[1] - sn[1], hn[0] - sn[0])
        lift = max(0, -sin(ang)) * 3
        cap = curve(T.pts(-7, -45.4, -15, -46 - lift, -25, -42 - lift, -29.8, -33 - lift, -28.6, -23, -20, -20.4, -10.4, -25, -7, -35), 5)
        art.poly('ink', cap, .9); art.poly('coat2', cap); art.poly('coat1', curve(T.pts(-29.4, -32 - lift, -23, -28, -15, -26, -10, -27, -10.6, -25, -20, -20.8, -28.4, -23.6), 4))
        art.poly('coat3', curve(T.pts(-8, -44, -15, -44.8 - lift, -23.4, -41 - lift, -18, -39 - lift, -10, -40), 4)); art.line('coat0', T.pts(-8, -42, -10.6, -33, -9.4, -27), .9)
    if order == 'nearhand': pass
    return art.pixels()


# ------------------------------------------------------------------ poses

def mixp(a, b, t):
    """Between two poses: numbers glide, the rest switches at the half."""
    a, b = {**BASE, **a}, {**BASE, **b}
    out = {}
    for k in set(a) | set(b):
        x, y = a.get(k), b.get(k)
        if isinstance(x, tuple) and isinstance(y, tuple): out[k] = tuple(u + (v - u) * t for u, v in zip(x, y))
        elif isinstance(x, (int, float)) and isinstance(y, (int, float)) and k not in ('kn', 'kf', 'bendN', 'bendF', 'coat', 'headOver', 'arms'): out[k] = x + (y - x) * t
        else: out[k] = y if t >= .5 else x
        if out[k] is None: del out[k]
    return out


ease = lambda t: t * t * (3 - 2 * t)
wave = lambda i, n, a=1.0, ph=0.0: a * sin((i / n + ph) * 2 * pi)

STANCE = dict(hip=(-1, -47), lean=9, near=(14, 14), far=(17, 11), bendN=1, bendF=1, fn=(-19, 0), ff=(16, 0), mood='grit', sway=2)
SMOKE = dict(hip=(0, -53), lean=-4, fn=(-10, 0), ff=(12, 0), near=(1, 31), hn='pocket', bendN=1, far=(14, -3), bendF=1, hf='cig', angF=-62, mood='neutral')
TALK = {**SMOKE, 'far': (22, 18), 'angF': -40, 'mood': 'talk'}
CROUCH = dict(hip=(-6, -35), lean=30, near=(-9, 21), far=(8, 24), bendN=1, bendF=1, fn=(-25, 0), ff=(17, 0), mood='grit', head=-12, sway=4, fly=4)
CHARGE = dict(hip=(-4, -40), lean=52, near=(-24, 6), far=(22, 6), bendN=1, bendF=1, fn=(-36, -4), ff=(17, 0), an=38, mood='grit', head=-32, sway=26, fly=26, hn='fist', hf='claw')
GRAB = dict(hip=(3, -45), lean=18, near=(38, 10), far=(33, 0), bendN=1, bendF=1, fn=(-22, 0), ff=(19, 0), hn='claw', hf='claw', mood='grin', head=-8, sway=10, fly=6)
HOLD = dict(hip=(0, -50), lean=-6, near=(-16, 20), far=(28, -30), bendN=1, bendF=1, fn=(-18, 0), ff=(15, 0), hn='fist', hf='claw', mood='grin', head=-4)
SLAM = dict(hip=(5, -34), lean=44, near=(-16, 18), far=(24, 30), bendN=1, bendF=-1, fn=(-22, 0), ff=(22, 0), hf='claw', mood='grit', head=-26, sway=-3, fly=14)
TIRED = dict(hip=(-2, -42), lean=22, near=(8, 29), far=(7, 30), bendN=1, bendF=1, fn=(-17, 0), ff=(16, 0), mood='grit', head=2, sway=0)
RAISE = dict(hip=(-1, -50), lean=-5, near=(-14, 27), far=(12, -38), bendN=1, bendF=1, hf='open', fn=(-17, 0), ff=(15, 0), mood='smirk', head=-6, sway=4, fly=8)
RAISE2 = {**RAISE, 'near': (-17, -37), 'hn': 'open', 'angN': -105, 'bendN': -1, 'fly': 16, 'sway': 7, 'mood': 'grin'}
THROW = dict(hip=(3, -44), lean=22, near=(20, 22), far=(24, 14), hn='open', hf='open', angN=70, angF=62, fn=(-21, 0), ff=(18, 0), mood='grit', head=-10, sway=8, fly=2)
COIL = dict(hip=(-3, -31), lean=26, near=(-15, 20), far=(4, 26), fn=(-19, 0), ff=(16, 0), mood='grin', head=-20, sway=0, fly=0)
LEAP = dict(hip=(0, -56), lean=8, near=(-13, -26), far=(14, -34), bendN=-1, fn=(-10, 8), ff=(7, -6), an=52, af=34, mood='grin', head=-14, sway=-4, fly=-10)
TUCK = dict(hip=(0, -56), lean=18, near=(6, 22), far=(16, 14), fn=(-15, -20), ff=(12, -26), an=30, af=16, mood='smirk', sway=14, fly=30)
HOVER = dict(hip=(0, -58), lean=-4, near=(-24, 12), far=(23, 8), bendN=1, bendF=1, hn='open', hf='open', angN=120, angF=30, fn=(-9, 0), ff=(9, -10), an=34, af=26, mood='smirk', sway=8, fly=24)
DIVE = dict(hip=(0, -48), lean=14, near=(12, 30), far=(20, 26), bendN=-1, bendF=-1, fn=(-13, -9), ff=(13, -20), an=24, af=12, mood='grit', head=10, sway=-6, fly=78)
POUND = dict(hip=(0, -27), lean=40, near=(21, 32), far=(17, 30), bendN=-1, bendF=-1, fn=(-25, 0), ff=(20, 0), mood='grit', head=-16, sway=2, fly=26)
CEIL = dict(hip=(0, -56), lean=4, near=(5, -41), far=(7, -40), bendN=-1, bendF=1, fn=(-12, -2), ff=(10, -10), an=40, af=26, mood='grit', head=-26, sway=4, fly=0)
BURST = dict(hip=(0, -55), lean=-14, near=(-33, 6), far=(33, 4), bendN=1, bendF=-1, hn='open', hf='open', angN=170, angF=6, fn=(-16, 0), ff=(15, -5), an=22, af=14, mood='grin', head=-12, sway=16, fly=46)
FLOAT = dict(hip=(0, -57), lean=3, near=(-16, 25), far=(16, 22), hn='fist', hf='open', angF=40, fn=(-10, 2), ff=(8, -8), an=38, af=28, mood='smirk', sway=6, fly=18)
CMD = dict(hip=(0, -57), lean=-3, near=(-20, -16), far=(27, -14), bendN=-1, bendF=1, hn='open', hf='open', angN=-120, angF=-42, fn=(-12, 0), ff=(9, -10), an=36, af=26, mood='grin', sway=9, fly=28)
SHOOT = dict(hip=(2, -56), lean=16, near=(-20, 14), far=(38, -3), bendN=1, bendF=-1, hn='fist', hf='open', angF=-4, fn=(-17, 0), ff=(8, -12), an=46, af=20, mood='grit', head=-10, sway=12, fly=22)
AIRPREP = dict(hip=(-5, -52), lean=34, near=(-20, 12), far=(7, 18), fn=(-22, -8), ff=(4, -22), an=52, af=22, mood='grit', head=-26, sway=2, fly=20)
AIRDASH = dict(hip=(-4, -56), lean=12, rot=62, near=(-7, 32), far=(8, -36), bendN=1, bendF=1, fn=(-17, -4), ff=(4, 2), an=36, af=30, mood='grit', head=-56, sway=2, fly=2, hf='fist')
AIRTIRED = dict(hip=(0, -54), lean=24, near=(4, 32), far=(12, 28), bendN=1, bendF=1, hn='open', hf='open', angN=80, angF=80, fn=(-14, 0), ff=(4, -6), an=48, af=44, mood='grit', head=12, sway=-2, fly=4)
HIT = dict(hip=(-4, -47), lean=-15, near=(-19, 20), far=(20, 6), hf='open', angF=-30, fn=(-17, 0), ff=(16, 0), af=-10, mood='grit', head=-10, sway=-6, fly=12)
KNEEL = dict(hip=(-3, -27), lean=26, near=(13, 34), far=(17, 21), bendN=-1, bendF=1, hn='flat', angN=4, fn=(-27, 0), ff=(16, 0), an=44, mood='out', head=14, sway=0)
SIT = dict(hip=(-6, -20), lean=16, near=(-6, 34), far=(19, 21), bendN=1, bendF=1, hn='flat', angN=8, hf='fist', fn=(16, 0), ff=(22, 0), an=0, mood='out', head=20, sway=0, fly=30)


# after the fight: on one knee, out of breath; hands up; cut in two (two poses, one per half); what is left of him
WINDED = dict(KNEEL, near=(12, 33), far=(18, 20), mood='grit', head=10)
YIELD = dict(KNEEL, hip=(-3, -28), lean=8, near=(-14, -24), far=(22, -22), hn='open', hf='open', angN=-100, angF=-70, bendN=-1, bendF=1, mood='talk', head=-8, fly=4)
UP_LIE = dict(hip=(-12, -30), lean=0, rot=-90, near=(4, -33), far=(-14, 26), hn='open', hf='open', angN=170, angF=80, bendN=-1, bendF=1, mood='out', head=-6, coat=1, sway=-4, fly=26)
LOW_LIE = dict(arms=False, hip=(12, -13), lean=-72, near=(0, 0), far=(0, 0), fn=(50, -1), ff=(55, -2), an=-62, af=-56, kn=-1, kf=-1, coat=0, mood='out')


def cut_down():
    """He is cut through; the upper half slides off along the seam and falls on its back, the legs give way."""
    top, low, out = dict(YIELD, mood='surprise', coat=1), dict(YIELD, coat=0, arms=False), []
    for i in range(3): out.append(dict(upper=top, lower=low, glow=True))
    for i in range(1, 8):
        k = i / 7
        u = mixp(top, UP_LIE, k)
        u['hip'] = (top['hip'][0] + (UP_LIE['hip'][0] - top['hip'][0]) * k, top['hip'][1] - sin(min(1, k * 1.25) * pi) * 9 + (UP_LIE['hip'][1] - top['hip'][1]) * k)
        out.append(dict(upper=u, lower=mixp(low, LOW_LIE, ease(max(0, k - .25) / .75)), glow=i < 5))
    out.append(dict(upper={**UP_LIE, 'hip': (-13, -31.5)}, lower=LOW_LIE, glow=False))
    return out + [DEAD]


DEAD = dict(upper=UP_LIE, lower=LOW_LIE, glow=False)


def run(a, b, n, first=False): return [mixp(a, b, ease((i + (0 if first else 1)) / (n - (1 if first else 0)))) for i in range(n)]


def loop(p, n, hipA=0.0, handA=1.0, sway=2.0, fly=2.0, dy=0.0):
    out = []
    for i in range(n):
        q = {**BASE, **p}; s = sin(2 * pi * i / n); c = sin(2 * pi * i / n - .9)
        q['hip'] = (q['hip'][0], q['hip'][1] + hipA * s); q['dy'] = q['dy'] + dy * s
        q['near'] = (q['near'][0] + handA * .4 * c, q['near'][1] + handA * c); q['far'] = (q['far'][0] + handA * .4 * s, q['far'][1] + handA * s)
        q['sway'] += sway * c; q['fly'] += fly * s; q['lean'] += .6 * s
        out.append(q)
    return out


def walk(n=8):
    out = []
    for i in range(n):
        a = 2 * pi * i / n
        step = lambda ph: (round(sin(a + ph) * 17), -max(0, cos(a + ph)) * 8)
        fn, ff = step(0), step(pi)
        out.append({**STANCE, 'hip': (0, -49 + abs(sin(a)) * 1.8), 'lean': 8, 'fn': (fn[0] - 1, fn[1]), 'ff': (ff[0] + 3, ff[1]), 'an': max(0, -sin(a)) * 20, 'af': max(0, sin(a)) * 20,
                    'near': (5 - 9 * sin(a), 24 - 3 * abs(sin(a))), 'far': (10 + 9 * sin(a), 22 - 3 * abs(sin(a))), 'mood': 'smirk', 'sway': 5 + 2 * cos(2 * a), 'fly': 2})
    return out


def talk(p, n=4): return [{**q, 'mood': m} for q, m in zip(loop(p, n, .5, .8, 1, 1), ('talk', 'neutral', 'talk', 'smirk'))]


CLIPS = {
    # before the fight
    'smoke': (5, True, [*loop(SMOKE, 6, .6, .3, 1, 0), *run(SMOKE, TALK | {'mood': 'neutral'}, 3), *loop(TALK | {'mood': 'neutral'}, 4, .6, .5, 1, 0), *run(TALK | {'mood': 'neutral'}, SMOKE, 3)]),
    'smokeTalk': (7, True, talk(TALK)),
    'look': (5, True, loop({**TALK, 'mood': 'neutral', 'lean': 9, 'head': 9, 'hip': (2, -52), 'far': (19, 22)}, 6, .5, .5, 1, 0)),
    'smirk': (5, True, loop({**TALK, 'mood': 'grin', 'lean': -7, 'head': -9}, 6, .7, .6, 1, 0)),
    'surprise': (12, False, run(TALK, {**HIT, 'mood': 'surprise', 'near': (-22, 12), 'hn': 'open', 'angN': 160, 'hf': 'cig', 'angF': -30}, 2)),
    'leap': (12, False, run(COIL, LEAP, 3)),
    'over': (10, True, loop({**TUCK, 'mood': 'grin'}, 4, .5, 1, 4, 5)),
    'land': (12, False, [POUND | {'near': (-20, 16), 'mood': 'grin'}, *run(POUND | {'near': (-20, 16), 'mood': 'grin'}, {**BASE, 'mood': 'smirk'}, 4)]),
    'stand': (6, True, loop({**BASE, 'mood': 'smirk', 'near': (-1, 31), 'hn': 'pocket', 'far': (10, 32)}, 6, .7, .8, 1, 0)),
    'standTalk': (7, True, talk({**BASE, 'near': (-1, 31), 'hn': 'pocket', 'far': (20, 16), 'hf': 'open', 'angF': -20})),
    'fists': (10, False, [*run({**BASE, 'mood': 'smirk'}, {**STANCE, 'near': (8, 6), 'far': (10, 2), 'lean': 0, 'mood': 'grin'}, 4), *run({**STANCE, 'near': (8, 6), 'far': (10, 2), 'lean': 0, 'mood': 'grin'}, STANCE, 3)]),
    'stanceTalk': (7, True, [{**q, 'mood': m} for q, m in zip(loop(STANCE, 4, .8, 1, 1, 1), ('talk', 'grin', 'talk', 'grin'))]),
    # the fight, on the ground
    'idle': (8, True, loop(STANCE, 8, 1.2, 1.4, 1.6, 1.2)),
    'walk': (10, True, walk()),
    'hit': (14, False, [HIT, mixp(HIT, STANCE, .45)]),
    'stagger': (8, True, loop({**TIRED, 'lean': 14, 'head': 14}, 4, 1, 1.4, 2, 1)),
    'defeat': (8, False, [HIT, *run(HIT, KNEEL, 4), KNEEL, KNEEL, *run(KNEEL, SIT, 4)]),
    'defeated': (3, True, loop(SIT, 4, .5, 0, 0, 1)),
    # what follows the fight
    'kneel': (8, False, [HIT, *run(HIT, KNEEL, 4), KNEEL]),
    'pant': (6, True, [{**q, 'mood': m, 'head': 10 + 4 * sin(2 * pi * i / 8)} for i, (q, m) in enumerate(zip(loop({**WINDED}, 8, 2.2, 0, 1, 1), ('grit', 'grit', 'talk', 'talk', 'surprise', 'talk', 'grit', 'grit')))]),
    'pantTalk': (6, True, [{**q, 'mood': m, 'head': 4} for q, m in zip(loop({**WINDED}, 4, 1.6, 0, 1, 1), ('talk', 'grit', 'surprise', 'grit'))]),
    'yield': (10, False, run(WINDED, YIELD, 4)),
    'yieldTalk': (8, True, [{**q, 'mood': m} for q, m in zip(loop(YIELD, 4, .8, 1.4, 1, 1), ('talk', 'grit', 'surprise', 'grit'))]),
    'cut': (14, False, cut_down()),
    'dead': (1, True, [DEAD]),
    'lift': (12, False, run(STANCE, RAISE2, 5)),
    'liftHold': (10, True, loop(RAISE2, 4, .8, 1.2, 3, 4)),
    'drop': (16, False, run(RAISE2, THROW, 3)),
    'chargePrep': (12, False, run(STANCE, CROUCH, 4)),
    'chargeHold': (18, True, loop(CROUCH, 3, .7, .8, 2, 3)),
    'charge': (18, True, loop(CHARGE, 3, 1.2, 2.4, 5, 5)),
    'grab': (20, False, run(CHARGE, GRAB, 2)),
    'holdUp': (14, False, run(GRAB, HOLD, 4)),
    'slam': (24, False, run(HOLD, SLAM, 3)),
    'slamHold': (8, True, loop(SLAM, 2, .5, 0, 1, 1)),
    'recover': (7, True, loop(TIRED, 6, 1.4, 1.2, 1.2, .6)),
    'coil': (12, False, run(STANCE, COIL, 4)),
    'rise': (14, True, loop(LEAP, 3, .6, .8, 4, 5)),
    'hover': (8, True, loop(HOVER, 6, .8, 2, 4, 5)),
    'dive': (20, True, loop(DIVE, 3, .5, .5, 4, 6)),
    'pound': (18, False, [POUND, mixp(POUND, {**POUND, 'hip': (0, -30), 'lean': 34, 'fly': 4}, .6), {**POUND, 'hip': (0, -30), 'lean': 34, 'fly': 4}]),
    # the change, and the fight in the air
    'ceiling': (18, False, [mixp(LEAP, CEIL, .4), CEIL, mixp(CEIL, HOVER, .3)]),
    'burst': (12, False, [mixp(FLOAT, {**AIRPREP, 'lean': 10}, .8), *run({**AIRPREP, 'lean': 10}, BURST, 3), *loop(BURST, 3, .6, 1.4, 6, 8)]),
    'float': (8, True, loop(FLOAT, 8, .8, 1.8, 4, 5)),
    'command': (10, True, loop(CMD, 6, .9, 2.6, 4, 6)),
    'shoot': (24, False, [mixp(CMD, SHOOT, .7), SHOOT, SHOOT, mixp(SHOOT, CMD, .5)]),
    'airPrep': (12, False, run(FLOAT, AIRPREP, 4)),
    'airPrepHold': (18, True, loop(AIRPREP, 3, .7, .8, 3, 4)),
    'airDash': (20, True, loop(AIRDASH, 3, .5, 1, 2, 5)),
    'airRecover': (7, True, loop(AIRTIRED, 6, 1, 1.8, 2, 2)),
}


def paletted(a):
    im = Image.fromarray(a, 'P')
    im.putpalette([0, 0, 0] + [int(v) for v in RGB.reshape(-1)])
    im.info['transparency'] = 0
    return im


def main():
    poses, clips = [], {}
    for name, (fps, lp, ps) in CLIPS.items():
        clips[name] = {'fps': fps, 'loop': lp, 'frames': list(range(len(poses), len(poses) + len(ps)))}
        poses += ps
    with Pool(4) as pool: frames = [paletted(a) for a in pool.map(draw, poses, 8)]
    # trim and pack in rows
    cuts = [im.getbbox() for im in frames]
    order = sorted(range(len(frames)), key=lambda i: -(cuts[i][3] - cuts[i][1]))
    width, x, y, row, place = 1600, 0, 0, 0, {}
    for i in order:
        a, b, c, d = cuts[i]; w, h = c - a, d - b
        if x + w > width: x, y, row = 0, y + row + 1, 0
        place[i] = (x, y); x += w + 1; row = max(row, h)
    sheet = paletted(np.zeros((y + row, width), np.uint8))
    data = []
    for i, im in enumerate(frames):
        a, b, c, d = cuts[i]
        assert a > 0 and b > 0 and c < W and d < H, f'frame {i} is cut off'
        sheet.paste(im.crop(cuts[i]), place[i]); data.append([*place[i], c - a, d - b, a - OX, b - OY])
    sheet.save(OUT / 'victor.png', optimize=True, transparency=0)
    (OUT / 'victor.json').write_text(json.dumps({'src': 'victor.png', 'frames': data, 'clips': clips}, separators=(',', ':')) + '\n')
    print(len(frames), 'frames', sheet.size, (OUT / 'victor.png').stat().st_size // 1024, 'KB')
    if len(sys.argv) > 1:
        cols, k = 8, int(sys.argv[4]) if len(sys.argv) > 4 else 2
        names = sys.argv[2].split(',') if len(sys.argv) > 2 else list(CLIPS)
        cells = [(n, i) for n in names for i in ([clips[n]['frames'][0], clips[n]['frames'][len(clips[n]['frames']) // 2]] if len(sys.argv) < 4 or sys.argv[3] != 'all' else clips[n]['frames'])]
        cw, ch = 150, 160
        prev = Image.new('RGBA', (cols * cw * k, -(-len(cells) // cols) * ch * k), '#2b3552')
        d = ImageDraw.Draw(prev)
        for j, (n, i) in enumerate(cells):
            im = frames[i].convert('RGBA').crop((OX - cw // 2, OY - ch + 12, OX + cw // 2, OY + 12)).resize((cw * k, ch * k), 0)
            at = (j % cols * cw * k, j // cols * ch * k); prev.alpha_composite(im, at); d.text((at[0] + 4, at[1] + 4), n, '#fff')
        prev.save(sys.argv[1])


if __name__ == '__main__': main()
