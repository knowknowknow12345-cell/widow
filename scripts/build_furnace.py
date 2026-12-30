"""FURNACE, the boss of STAGE 03: pixel cels from an articulated figure, and her hammer in every direction.

    python3 scripts/build_furnace.py [preview.png] [clip,clip] [all] [scale]     (Python 3 + Pillow, a few seconds)

Same way of drawing as scripts/build_victor.py (joints -> shapes -> majority on the pixel grid). About 173 cm next to
Widow's 168: 99 px. Every pose is two cels, the figure and her near arm; the hammer goes between them, as a sprite of
its own that can stand at any angle. Where it is held and how it points is part of the data ("hammer" of a frame:
x, y of the near hand, angle, over / behind her), and the game takes the hit area from the same numbers.
Writes assets/characters/stage03/furnace.png + furnace.json. Facing right; origin = middle of the soles.
"""
from math import cos, sin, pi, radians, degrees, atan2
from multiprocessing import Pool
from pathlib import Path
import json, sys
import numpy as np
from PIL import Image, ImageDraw
import build_victor as V
from build_victor import curve, Art, Frame, ik, ease

OUT = Path(__file__).resolve().parents[1] / 'assets' / 'characters' / 'stage03'
PAL = {
    'ink': '#140808',
    'skin0': '#6e3428', 'skin1': '#a85a3e', 'skin2': '#dc9066', 'skin3': '#f8c298', 'scar': '#c0604c', 'soot': '#8a4a38',
    'hair0': '#6e0f14', 'hair1': '#b81f1a', 'hair2': '#ec4a1c', 'hair3': '#ff9a2e',
    'top0': '#120f14', 'top1': '#201c24', 'top2': '#37313c', 'top3': '#5a5262',
    'suit0': '#3a1c14', 'suit1': '#64301c', 'suit2': '#944a24', 'suit3': '#c87236',
    'boot0': '#141014', 'boot1': '#2a2428', 'boot2': '#4a4246', 'boot3': '#8a8088',
    'glove0': '#1e1a1c', 'glove1': '#3a3234', 'glove2': '#5e5250', 'glove3': '#8c7c74',
    'iron0': '#150f10', 'iron1': '#2b2223', 'iron2': '#4b3e3d', 'iron3': '#7e6c66',
    'heat0': '#7a1a0c', 'heat1': '#d8420e', 'heat2': '#ff8c1e', 'heat3': '#ffe27a',
    'gold0': '#b06a10', 'gold1': '#ffc22e', 'gold2': '#fff2a0', 'glint': '#ffb04a', 'white': '#ffffff', 'mouth': '#5a1018', 'ember': '#ff7a35', 'cig': '#d8cfc4', 'lens': '#2a1410',
}
V.PAL, V.NAMES = PAL, list(PAL)
V.RGB = np.array([[int(PAL[n][i:i + 2], 16) for i in (1, 3, 5)] for n in V.NAMES], np.uint8)
V.IDX = {n: i + 1 for i, n in enumerate(V.NAMES)}
V.W, V.H, V.OX, V.OY = 240, 200, 120, 160
W, H, OX, OY = V.W, V.H, V.OX, V.OY

SKIN, FARSKIN = ('skin0', 'skin1', 'skin2', 'skin3'), ('skin0', 'skin0', 'skin1', 'skin2')
SUIT, FARSUIT = ('suit0', 'suit1', 'suit2', 'suit3'), ('suit0', 'suit0', 'suit1', 'suit2')
GLOVE, FARGLOVE = ('glove0', 'glove1', 'glove2', 'glove3'), ('glove0', 'glove0', 'glove1', 'glove2')
BOOT, FARBOOT = ('boot0', 'boot1', 'boot2', 'boot3'), ('boot0', 'boot0', 'boot1', 'boot2')
UPPER, FORE, THIGH, SHIN = 17.5, 17.0, 21.5, 20.5
# the hammer along its handle, from the near hand: butt, neck, middle of the head, half its length and half its breadth
BUTT, NECK, HEAD, HL, HB = -26.0, 41.0, 54.0, 14.0, 22.0

BASE = dict(hip=(0, -47), lean=0, head=0, near=(-8, 24), far=(8, 24), bendN=1, bendF=1, grip=None, slide=0, ham=-141, two=None, hz=1,
            fn=(-10, 0), ff=(10, 0), an=0, af=0, kn=-1, kf=-1, mood='grin', rot=0, sway=0, fly=0, dy=0, flip=0, hn='fist', hf='fist', lay=None, back=0)


def limb(*a, **k): V.limb(*a, **k)


def hand(art, p, ang, kind, far):
    c, f = FARGLOVE if far else GLOVE, Frame(p[0], p[1], ang)
    if kind == 'open':
        for k, l in ((-36, 4.6), (-12, 6.4), (10, 6.2), (34, 4.8)):
            art.line('ink', [f(2, k * .06), f(2 + l * cos(radians(k)), l * sin(radians(k)))], 4.2)
        for k, l in ((-36, 4.6), (-12, 6.4), (10, 6.2), (34, 4.8)):
            art.line(c[2], [f(2, k * .06), f(2 + l * cos(radians(k)), l * sin(radians(k)))], 2.4)
        s = curve(f.pts(-3, -4, 3, -4.4, 4.6, 0, 3, 4.4, -3, 4)); art.poly(c[1], s); art.poly(c[2], curve(f.pts(-2, -3.6, 3, -4, 4, -.6, 0, .4)))
        return
    s = curve(f.pts(-2.4, -4.6, 3.4, -5, 6, -2.4, 5.8, 2.8, 3, 5, -2.4, 4.6))
    art.poly('ink', s, .9); art.poly(c[1], s); art.poly(c[2], curve(f.pts(-1.6, -4, 3.2, -4.5, 5.2, -2, 4.8, .4, 0, .8))); art.line(c[3], f.pts(1, -3.6, 4, -2.6), 1)
    for k in (-1.4, 1.2): art.line(c[0], f.pts(3.2, k, 5.8, k), .5)


def arm(art, s, h, bend, kind, far, ang=None):
    e, h = ik(s, h, UPPER, FORE, bend)
    sk, gl = (FARSKIN, FARGLOVE) if far else (SKIN, GLOVE)
    a = degrees(atan2(h[1] - e[1], h[0] - e[0]))
    limb(art, e, h, [(-.1, 3.8, 3.8), (.14, 4.9, 4.5), (.4, 4.7, 4.3), (.8, 3.3, 3.3), (1.02, 3.1, 3.1)], sk, flip=-bend)
    f = Frame(e[0] + (h[0] - e[0]) * .5, e[1] + (h[1] - e[1]) * .5, a)                       # the glove goes half way up her forearm
    s1 = curve(f.pts(-.6, -6.4, 3, -6, 9, -4.6, 9, 4.6, 3, 6, -.6, 6.4)); art.poly('ink', s1, .8); art.poly(gl[1], s1); art.poly(gl[2], curve(f.pts(.4, -5.8, 3, -5.4, 8.6, -4, 8.6, -.6, .4, -.4)))
    art.line('heat1' if not far else 'heat0', f.pts(.6, -6, .6, 6), 1.5)
    hand(art, h, a if ang is None else ang, kind, far)
    limb(art, s, e, [(-.2, 4.2, 4.2), (0, 6.2, 5.8), (.3, 6.3, 5.5), (.62, 5.4, 4.9), (.95, 4.4, 4.2), (1.1, 3.9, 3.9)], sk, flip=-bend)
    q = Frame(s[0], s[1], degrees(atan2(e[1] - s[1], e[0] - s[0])))                          # old burns down from the shoulder, soot
    if not far:
        art.poly('scar', curve(q.pts(0, -5.6, 5, -5.8, 8, -3, 12, -3.4, 10, .4, 5, -.6, 1, -2))); art.line('skin3', q.pts(2, -4.2, 6, -3), .8); art.line('skin0', q.pts(5, -1, 10.6, -1.2), .7)
        art.line('soot', q.pts(12, 2.6, 15.6, 1.4), 1.4)
    else: art.poly('skin0', curve(q.pts(2, -5, 8, -4.6, 9, -1, 3, -1.6)))
    return h


def leg(art, hip, foot, bend, ang, far):
    pal, bt = (FARSUIT, FARBOOT) if far else (SUIT, BOOT)
    ank = (foot[0] - 1.4 + 7 * sin(radians(ang)), foot[1] - 8.4 * cos(radians(ang)))
    k, ank = ik(hip, ank, THIGH, SHIN, bend)
    f = Frame(ank[0], ank[1], ang)
    s = curve(f.pts(-6, -9, 5.4, -9, 6, -1, 11.4, .8, 14, 4, 13.8, 8.3, -6.2, 8.3, -6.6, 1), 4)          # thick safety boot, steel over the toes
    art.poly('ink', s, .9); art.poly(bt[1], s); art.poly(bt[2], curve(f.pts(-1, -8, 4.6, -8, 5, 0, 9, 2, 3, 4.6, -.6, 1)))
    art.poly(bt[3], curve(f.pts(7, 1, 11, 1.4, 13.2, 4, 12.8, 6, 8.4, 5.6, 6.6, 3))); art.poly('ink', f.pts(-6.6, 6.3, 14.2, 6.3, 14.2, 9, -6.6, 9)); art.line(bt[2], f.pts(-5, 6.2, 12.6, 6.2), .7)
    art.line('heat1' if not far else 'heat0', f.pts(-5.4, -3.4, 4.6, -3.4), 1.1)
    limb(art, k, (ank[0], ank[1] - 3), [(-.1, 6.4, 6.4), (.12, 7, 7.4), (.4, 6.8, 7.8), (.75, 6.8, 7.4), (1.04, 7.6, 7.8)], pal, flip=1)
    limb(art, hip, k, [(-.12, 8, 8), (.14, 9.6, 9), (.42, 9.2, 8.6), (.75, 7.6, 7.4), (1.06, 6.6, 6.6)], pal, flip=1)
    q = Frame(k[0], k[1], degrees(atan2(ank[1] - k[1], ank[0] - k[0])))
    pad = curve(q.pts(-4, -7.4, 2.6, -7.8, 4.6, -3.4, 2, 0, -3.6, -.6)); art.poly('ink', pad, .6); art.poly(bt[1], pad); art.line(bt[3], q.pts(-2, -6.2, 1.8, -6.2), 1)


def head(art, x, y, a, mood, sway=0, up=0):
    """Wild hair like a flame, goggles pushed up on it, golden eyes, all her teeth."""
    f = Frame(x, y, a); P, C = f.pts, lambda *q: curve(f.pts(*q), 4)
    back = mood == 'back'
    # hair behind: a few big tongues of flame, long down her neck, wild over the crown; `sway` lays them back, `up` lifts them
    tongues = [(-236, 27, 6.4), (-212, 33, 8.4), (-188, 32, 9), (-163, 31, 9.4), (-138, 27, 9), (-112, 24, 8.4), (-84, 19, 7)]
    def spot(k, l):
        r = radians(k - sway * (.45 if k > -110 else .95) + up * (.9 if k < -170 else .25)); return -1.5 + l * cos(r), -12 + l * .96 * sin(r)
    def tongue(k, l, w, fat=1.0):
        r = radians(k); b = lambda o: (-1.5 + 9 * cos(r) - sin(r) * o, -12 + 9 * sin(r) + cos(r) * o)
        m = spot(k - 7, l * .66); t = spot(k + 5, l); nx, ny = -sin(r), cos(r)                      # bent like a flame, sharp at the end
        p0, p1 = b(-w * fat), b(w * fat)
        side = curve(f.pts(*p0, m[0] - nx * w * .62 * fat, m[1] - ny * w * .62 * fat, *t, m[0] + nx * w * .42 * fat, m[1] + ny * w * .42 * fat, *p1), 4)
        return side + []
    for q in tongues: art.poly('ink', tongue(*q), 1.0)
    for q in tongues: art.poly('hair1', tongue(*q))
    for k, l, w in tongues:
        lit = -150 < k; a1, b1, c1 = spot(k - 6, l * .5), spot(k - 5, l * .74), spot(k + 4, l * .97)
        art.line('hair0', P(*spot(k + 13, l * .36), *spot(k + 9, l * .62)), 1.6)
        art.poly('hair2', tongue(k - (1 if lit else 0), l * .98, w, .55 if lit else .34)); art.line('hair3', P(*b1, *c1), 2.0 if lit else 1.6)
    if not back:
        neck = P(-4, 6, -3.8, -4, 2.8, -4, 4, 5); art.poly('ink', neck, .8); art.poly('skin1', neck); art.poly('skin0', P(-3.4, -3, 4, -3, 3.4, .6, -2, 1.8)); art.poly('skin2', P(.6, 6, 1.2, 1, 3, .6, 4, 5))
        face = C(-7.4, -18, 0, -21, 7.8, -19.4, 9.8, -14, 9.6, -9.6, 10.4, -7.4, 9.2, -4.6, 6.8, .4, 4.2, 2, 1.4, 1, -3.6, -3, -7.4, -8)
        art.poly('ink', face, .9); art.poly('skin2', face); art.poly('skin1', C(-7.4, -10, -4.6, -9, -3, -5, .2, -1, 3.6, 1.7, 1.2, .8, -3.6, -3.2, -7.2, -8)); art.poly('skin3', C(3.6, -7.4, 8.8, -7.8, 8.2, -5.4, 4.4, -5))
        art.line('scar', P(-3.4, -6.6, -.4, -5.4), 1.1)
        ear = C(-7, -11.4, -4.4, -11.8, -3.8, -8.4, -5.2, -5.8, -7, -7.4); art.poly('ink', ear, .5); art.poly('skin2', ear); art.dot('gold1', *f(-5.4, -5), .9)
        dn = {'grit': 1, 'taunt': .2, 'surprise': -1.6, 'tired': -.4, 'soft': -.4}.get(mood, .6)
        shut = mood in ('laugh', 'soft')
        for ex, w in ((2.4, 3.3), (7.9, 2.5)):                                                  # big golden eyes, heavy lashes that end in a point
            ey, near = -10.4, ex < 5
            if shut: art.line('ink', P(ex - w * .8, ey + .8, ex, ey - 1.1, ex + w * .7, ey + .5), 1.5); continue
            o = 2.3 if mood in ('surprise', 'excited') else 1.4 if mood in ('tired', 'taunt') else 1.8
            art.poly('white', P(ex - w * .75, ey - o * .5, ex - .4, ey - o, ex + w * .7, ey - o * .7, ex + w * .6, ey + o * .8, ex - w * .4, ey + o))
            r = 1.1 if mood == 'surprise' else 1.75
            art.dot('gold1', *f(ex + .5, ey), r); art.dot('ink', *f(ex + .7, ey), .55)
            art.line('ink', P(ex - w * 1.25 if near else ex - w * .6, ey - o * .2, ex - w * .4, ey - o - .5, ex + w * .85, ey - o - .1), 1.45)
        art.line('hair0', P(-.6, -14.6 - dn * .6, 4.6, -13.9 + dn * .6), 1.2); art.line('hair0', P(6.6, -13.9 + dn * .6, 9.6, -14.9 - dn * .3), 1.1)
        art.line('skin1', P(8.8, -8.6, 9.9, -7.4), .7)
        if mood in ('laugh', 'talk', 'excited'):
            art.poly('ink', C(2.6, -5.2, 8.6, -5.6, 7.8, -1.6, 5.2, -.2, 3.2, -1.8)); art.poly('mouth', C(3.2, -4.6, 8, -5, 7.2, -1.9, 5.2, -.8, 3.6, -2)); art.line('white', P(3.6, -4.5, 7.8, -4.8), 1.2)
        elif mood in ('grin', 'taunt', 'grit'):
            q = P(2.2, -5, 5.4, -4, 9.2, -5.8, 8, -2.4, 4.6, -1.6) if mood != 'taunt' else P(3.6, -3.4, 6, -3.4, 9.3, -5.8, 8, -2.4, 5, -1.8)
            art.poly('ink', q, .75); art.poly('white', q); art.line('ink', P(3.6, -3.1, 8.2, -3.7), .5)
        elif mood == 'surprise': art.poly('mouth', C(5, -4.6, 7.6, -4.8, 7.8, -1.6, 5.2, -1.4))
        elif mood == 'tired': art.poly('ink', C(3.8, -4.4, 7.8, -4.6, 7, -1.8, 4.6, -1.6)); art.line('white', P(4.4, -3.9, 7.2, -4), .9)
        else: art.line('ink', P(3.2, -3.8, 5.4, -2.8, 8, -4.6), 1.1)
        # a lock before her ear
        lock = curve(f.pts(-7, -15, -3.4, -14, -3.6, -8, -5.6 - sway * .1, 1.5, -7.4, -6), 4); art.poly('ink', lock, .7); art.poly('hair1', lock); art.line('hair2', P(-5, -12, -5.2, -4), 1.2)
    # the crown over it, the fringe, the goggles pushed up
    cap = C(9.4, -17, 9.2, -21.4, 3, -24.6, -5, -23.6, -10.4, -18.6, -11, -11, -8.6, -7, -7.6, -12, -4.4, -16.4, 1, -18, 6, -17.4) if not back else C(9, -14, 8, -21, 2, -24, -6, -22.6, -10.6, -16, -10, -6, -4, 0, 3, 0, 8, -6)
    art.poly('ink', cap, .8); art.poly('hair1', cap); art.poly('hair2', C(8.6, -19, 7.6, -22, 2, -23.8, -5, -22.6, -9, -18.4, -3, -20.4, 4, -20))
    if not back:
        for q in ((9.8, -18.8, 12.4, -13, 6, -17), (6.6, -18.4, 5.6, -11.8, 1.8, -17), (2.4, -18.4, -.6, -10.6, -3.4, -16.4)): art.poly('ink', P(*q), .8)
        for q in ((9.8, -18.8, 12.4, -13, 6, -17), (6.6, -18.4, 5.6, -11.8, 1.8, -17), (2.4, -18.4, -.6, -10.6, -3.4, -16.4)): art.poly('hair1', P(*q)); art.line('hair2', P((q[0] + q[4]) / 2, (q[1] + q[5]) / 2, (q[0] + q[4]) * .2 + q[2] * .6, (q[1] + q[5]) * .2 + q[3] * .6), 1.4)
    art.line('ink', P(-10.6, -15.6, 9.6, -20.4), 3.4); art.line('top2', P(-10.4, -15.6, 9.4, -20.4), 1.8)
    if not back:
        for gx, gy, gw in ((3.4, -20.4, 3.5), (9, -21.2, 2.8)): art.dot('ink', *f(gx, gy), gw + .8); art.dot('iron3', *f(gx, gy), gw); art.dot('lens', *f(gx, gy), gw - 1); art.line('heat2', P(gx - 1.2, gy + 1, gx + .8, gy - 1.4), 1.1)


def knot(art, T, sway, fly, front):
    """The top half of the overalls, tied round her waist: sleeves in front, the rest behind."""
    if not front:
        b = curve(T.pts(-10, -3, -14 - sway * .4, 6 - fly * .3, -17 - sway, 20 - fly * .9, -8 - sway * .9, 23 - fly * .9, -2 - sway * .5, 14 - fly * .4, 6, 2), 4)
        art.poly('ink', b, .9); art.poly('suit1', b); art.poly('suit2', curve(T.pts(-10, -2, -13 - sway * .4, 6 - fly * .3, -15.4 - sway * .9, 18 - fly * .8, -11 - sway * .7, 12 - fly * .5, -5, 2), 4)); return
    belt = curve(T.pts(-10.6, -5, 9.6, -5.6, 10.6, 1, 0, 2.6, -11.4, 1.4), 4); art.poly('ink', belt, .8); art.poly('suit2', belt); art.line('suit3', T.pts(-9, -3.4, 8.6, -4.2), 1.2); art.line('suit0', T.pts(-10, -.6, 9.6, -1), .8)
    for x0, l, q in ((3, 17, .8), (6.4, 13, .4)):
        s = curve(T.pts(x0 - 2.4, -2, x0 + 2.4, -2, x0 + 3 - sway * q * .5, l * .5 - fly * .2, x0 + 2.4 - sway * q, l - fly * q * .6, x0 - 2.6 - sway * q, l + 1 - fly * q * .6, x0 - 2.8 - sway * q * .5, l * .5 - fly * .2), 4)
        art.poly('ink', s, .7); art.poly('suit2', s); art.line('suit3', T.pts(x0 + .8, 0, x0 + 1.4 - sway * q * .5, l * .5 - fly * .2), 1.1); art.line('heat1', T.pts(x0 - 2.6 - sway * q * .92, l * .86 - fly * q * .5, x0 + 2.4 - sway * q * .92, l * .84 - fly * q * .5), 1.3)
    k = curve(T.pts(1.4, -5.8, 7.6, -6, 8.4, .4, 2, 1)); art.poly('ink', k, .7); art.poly('suit3', k); art.line('suit1', T.pts(3, -4, 6.4, -1), 1)


def draw(p):
    """-> figure, near arm, hammer [x, y, angle, over her?] (or None)."""
    p = {**BASE, **p}
    art, front = Art(), Art()
    hx, hy = p['hip'][0], p['hip'][1] + p['dy']
    R, T = Frame(hx, hy, p['rot']), Frame(hx, hy, p['rot'] + p['lean'])
    sn, sf = T(-9.4, -28), T(8.4, -28.6)
    rel = Frame(0, 0, p['rot'])
    a = radians(p['ham'])
    hn = p['grip'] or tuple(u + v for u, v in zip(sn, rel(*p['near'])))
    _, hn = ik(sn, hn, UPPER, FORE, p['bendN'])
    if p['two'] is not None: hf = (hn[0] + p['two'] * cos(a), hn[1] + p['two'] * sin(a))
    else: hf = tuple(u + v for u, v in zip(sf, rel(*p['far'])))
    fn, ff = (R(p['fn'][0] - hx, p['fn'][1] - hy), R(p['ff'][0] - hx, p['ff'][1] - hy)) if p['rot'] else (p['fn'], p['ff'])
    back = p['back']
    knot(art, R, p['sway'], p['fly'], False)
    if not back: arm(art, sf, hf, p['bendF'], p['hf'], True)
    leg(art, R(4.6, -1), ff, p['kf'], p['af'] + p['rot'], True)
    leg(art, R(-4, -1), fn, p['kn'], p['an'] + p['rot'], False)
    q = curve(R.pts(-9.6, -6, 8.6, -6, 10.4, 2, 6, 7, 0, 8, -8, 7, -11, 2)); art.poly('suit1', q); art.poly('suit2', curve(R.pts(0, -4, 8, -4, 9, 2, 3, 5)))
    # torso: a black tank top, bare shoulders
    body = curve(T.pts(-9, 0, -7.2, -8, -8.8, -16, -12, -23, -12, -29.6, -6, -33.4, 0, -34.2, 6, -33.6, 11.6, -30, 12.6, -23, 12, -17, 8, -9, 9, 0), 5)
    art.poly('ink', body, .9); art.poly('skin1', body); art.poly('skin2', curve(T.pts(0, -33, 7, -33, 12.6, -29, 12, -25, 2, -26, -6, -30)))
    top = curve(T.pts(-9, 0, -7.2, -8, -8.8, -16, -11, -22, -8, -26.4, -6, -31.6, -3, -31, 0, -27, 5, -26.8, 7, -31.6, 9, -30.6, 10, -25, 12.4, -22, 11.8, -16.6, 8, -9, 9, 0), 5)
    art.poly('top1', top); art.poly('top0', curve(T.pts(-8.8, 0, -7, -8, -8.6, -16, -10.4, -21.6, -6, -20, -3.4, -10, -3, 0))); art.poly('top2', curve(T.pts(8.8, 0, 7.8, -9, 11.6, -16.4, 12, -21.6, 7, -23, 3, -19, 4.4, -9, 4, 0)))
    art.line('top3', T.pts(6, -21.4, 11.6, -20.4), 1.1); art.line('top0', T.pts(-6, -15.6, 2, -14, 10.4, -15.8), .9); art.line('top3', T.pts(8, -8, 7.6, -1), .8)
    art.line('skin0', T.pts(-1, -31, 3, -29.6), .8); art.poly('scar', curve(T.pts(-11.6, -29, -8, -31, -7, -27.6, -10.8, -25)))
    knot(art, R, p['sway'], p['fly'], True)
    if back: arm(art, sf, hf, p['bendF'], p['hf'], True)
    head(art, *T(.6, -34.6), p['rot'] + p['lean'] * .4 + p['head'], 'back' if back else p['mood'], p['sway'], p['fly'] * .8)
    real = arm(front if not back else art, sn, hn, p['bendN'], p['hn'], False)
    b, f = art.pixels(), front.pixels()
    ham = [round(real[0] - p['slide'] * cos(a), 1), round(real[1] - p['slide'] * sin(a), 1), round(p['ham'], 1), p['hz']] if p['grip'] else [*p['lay'], 0] if p['lay'] else None
    if p['flip']:
        b, f = b[:, ::-1], f[:, ::-1]
        b, f = np.roll(b, 1, 1), np.roll(f, 1, 1)
        if ham: ham = [-ham[0], ham[1], 180 - ham[2], ham[3]]
    return b, f, ham


def hammer(q):
    """The hammer about the near hand, turned by `a` degrees. hot: the governor is off (phase 2)."""
    a, hot = q
    art, f = Art(), Frame(0, -60, a); P, C = f.pts, lambda *z: curve(f.pts(*z), 4)
    lit = 1 if -sin(radians(a)) * V.LIGHT[0] + cos(radians(a)) * V.LIGHT[1] >= 0 else -1                 # which long side the light is on
    x0, x1, b = HEAD - HL, HEAD + HL, HB
    art.line('ink', P(BUTT, 0, NECK, 0), 7.6); art.line('iron2', P(BUTT, 0, NECK, 0), 5.6); art.line('iron3', P(BUTT + 1, lit * 1.5, NECK, lit * 1.5), 1.5); art.line('iron0', P(BUTT + 1, -lit * 1.9, NECK, -lit * 1.9), 1.2)
    for x in range(-16, 20, 6): art.line('iron0', P(x, -2.6, x + 3, 2.6), 1.3)                             # wound with wire where she holds it
    art.dot('ink', *f(BUTT, 0), 5.2); art.dot('iron3', *f(BUTT, 0), 3.9); art.dot('heat1', *f(BUTT, 0), 1.7)
    c = P(NECK - 6, -5, NECK + 2, -7, NECK + 2, 7, NECK - 6, 5); art.poly('ink', c, .9); art.poly('iron2', c); art.line('heat2' if hot else 'heat1', P(NECK - 3, -4, NECK - 3, 4), 1.6)
    block = P(x0, -b + 3, x0 + 3, -b, x1 - 3, -b, x1, -b + 3, x1, b - 3, x1 - 3, b, x0 + 3, b, x0, b - 3)
    art.poly('ink', block, 1.1); art.poly('heat0' if hot else 'iron1', block)
    art.poly('heat1' if hot else 'iron2', P(x0 + 1, lit * 2, x1 - 1, lit * 2, x1 - 1, lit * (b - 1), x0 + 1, lit * (b - 1)))
    art.line('heat2' if hot else 'iron3', P(x0 + 2, lit * (b - 1.6), x1 - 2, lit * (b - 1.6)), 1.6)
    for s in (-1, 1):                                                                                     # heavy caps on both faces
        cap = P(x0 - 1.6, s * (b - 7), x1 + 1.6, s * (b - 7), x1 + 1.6, s * b, x0 - 1.6, s * b); art.poly('ink', cap, .9); art.poly('iron2' if not hot else 'heat1', cap); art.line('iron3' if not hot else 'heat3', P(x0 - .6, s * (b - 1.4 if s == lit else b - 5.6), x1 + .6, s * (b - 1.4 if s == lit else b - 5.6)), 1.4)
        for x in (x0 + 2, x1 - 2): art.dot('iron0', *f(x, s * (b - 3.6)), 1.1)
    # the little furnace inside: a window with running metal, vents towards the far end
    win = P(x0 + 4, -8.6, x1 - 8, -8.6, x1 - 8, 8.6, x0 + 4, 8.6); art.poly('ink', win, 1); art.poly('heat1', win); art.poly('heat2', C(x0 + 5, -7, x0 + 11, -5, x0 + 15, -7.6, x0 + 16, 0, x0 + 13, 7.6, x0 + 9, 4, x0 + 5, 7)); art.poly('heat3', C(x0 + 7, -5, x0 + 10.6, -1, x0 + 9.6, 5, x0 + 7.4, 1))
    for y in (-3, 3): art.line('ink', P(x0 + 4, y, x1 - 8, y), 1.1)
    for y in (-11, -5.4, 0, 5.4, 11): art.line('ink', P(x1 - 5, y, x1 + .6, y), 3.5); art.line('heat3' if hot else 'heat2', P(x1 - 4.4, y, x1 + .6, y), 1.8)
    return art.pixels()


# ------------------------------------------------------------------ poses (hammer: grip from the soles, angle clockwise from "forward")

def mixp(a, b, t):
    a, b = {**BASE, **a}, {**BASE, **b}; out = {}
    for k in BASE:
        x, y = a[k], b[k]
        if k == 'ham' and a['grip'] and b['grip']: out[k] = x + (y - x) * t
        elif isinstance(x, tuple) and isinstance(y, tuple): out[k] = tuple(u + (v - u) * t for u, v in zip(x, y))
        elif isinstance(x, (int, float)) and isinstance(y, (int, float)) and k not in ('kn', 'kf', 'bendN', 'bendF', 'hz', 'flip', 'back', 'ham'): out[k] = x + (y - x) * t
        else: out[k] = y if t >= .5 else x
    return out


def run(a, b, n, first=False): return [mixp(a, b, ease((i + (0 if first else 1)) / (n - (1 if first else 0)))) for i in range(n)]
def shift(p, dx, dy):
    q = {**BASE, **p}; q['hip'] = (q['hip'][0] + dx, q['hip'][1] + dy)
    if q['grip']: q['grip'] = (q['grip'][0] + dx, q['grip'][1] + dy)
    return q
def loop(p, n, bob=1.0, turn=0.0, sway=2.0, fly=2.0, head=0.0, lean=.6):
    out = []
    for i in range(n):
        s, c = sin(2 * pi * i / n), cos(2 * pi * i / n - .9); q = shift(p, 0, bob * s)
        q['sway'] += sway * c; q['fly'] += fly * s; q['lean'] += lean * s; q['head'] += head * c; q['ham'] += turn * s
        out.append(q)
    return out
def moods(l, *m): return [{**q, 'mood': m[i % len(m)]} for i, q in enumerate(l)]


SHOULDER = dict(hip=(0, -46), lean=-2, grip=(7, -61), ham=-143, far=(9, 17), hf='fist', fn=(-13, 0), ff=(12, 0), mood='grin')
READY = dict(hip=(-1, -42), lean=10, grip=(4, -46), ham=-158, two=15, fn=(-18, 0), ff=(16, 0), mood='grin', sway=2)
DRAG = dict(hip=(2, -46), lean=12, grip=(-17, -41), ham=158, far=(9, 20), fn=(-10, 0), ff=(11, 0), mood='grin', head=-6, sway=3)
LAUGH = dict(SHOULDER, lean=-13, head=-16, hip=(1, -46), mood='laugh', far=(17, 8), hf='open', sway=-3)
LEANON = dict(hip=(2, -45), lean=6, grip=(25, -52), slide=17, ham=88, far=(2, 24), fn=(-8, 0), ff=(10, 0), mood='taunt', head=-4)
AIMP = dict(hip=(-8, -34), lean=24, grip=(4, -39), ham=-3, two=15, fn=(-28, 0), ff=(13, 0), mood='excited', head=-14, sway=3)
CHARGE = dict(hip=(-6, -36), lean=44, grip=(14, -45), ham=0, two=15, fn=(-34, -3), ff=(14, -1), an=36, mood='laugh', head=-34, sway=24, fly=20)
CRASH = dict(hip=(4, -38), lean=30, grip=(18, -45), ham=0, two=15, fn=(-20, 0), ff=(16, 0), mood='grit', head=-10, sway=-16, fly=8)
STUCK = dict(hip=(-6, -40), lean=6, grip=(16, -45), ham=0, two=15, fn=(-16, 0), ff=(12, 0), mood='grit', head=4, sway=0)
PULL = dict(hip=(-16, -38), lean=-22, grip=(9, -46), ham=4, two=15, fn=(-26, 0), ff=(10, 0), af=-14, mood='grit', head=8, sway=-4)
RAISE = dict(hip=(-2, -46), lean=-10, grip=(-5, -95), ham=-122, two=14, bendN=-1, bendF=1, fn=(-16, 0), ff=(14, 0), mood='laugh', head=-8, sway=-5, fly=8)
SLAM = dict(hip=(4, -33), lean=42, grip=(29, -31), ham=8, two=15, fn=(-24, 0), ff=(20, 0), mood='excited', head=-24, sway=8, fly=16)
LIFTM = dict(hip=(2, -42), lean=8, grip=(18, -64), ham=-50, two=15, fn=(-20, 0), ff=(17, 0), mood='grin', head=-6)
WINDUP = dict(hip=(-3, -33), lean=18, grip=(-13, -39), ham=176, two=-14, fn=(-21, 0), ff=(17, 0), mood='excited', head=-12, sway=3)
DIZZY = dict(hip=(0, -42), lean=10, grip=(22, -51), slide=16, ham=84, two=None, far=(10, 14), hf='open', fn=(-17, 0), ff=(15, 0), mood='laugh', head=8)
PANT = dict(hip=(0, -39), lean=24, grip=(28, -56), slide=13, ham=90, two=-9, fn=(-18, 0), ff=(13, 0), mood='tired', head=8)
ROAR = dict(hip=(0, -43), lean=-14, grip=(-9, -66), ham=-112, far=(24, -6), hf='open', fn=(-18, 0), ff=(16, 0), mood='laugh', head=-18, sway=-6, fly=22)
RIP = dict(hip=(4, -36), lean=32, grip=(19, -47), slide=20, ham=74, two=16, fn=(-18, 0), ff=(14, 0), mood='grit', head=2)
HIT = dict(hip=(-4, -42), lean=-14, grip=(2, -50), ham=-150, far=(16, 6), hf='open', fn=(-17, 0), ff=(14, 0), af=-10, mood='grit', head=-10, sway=-8, fly=8)
KNEEL = dict(hip=(-2, -23), lean=20, near=(4, 27), far=(12, 21), hn='fist', hf='fist', fn=(-23, 0), ff=(15, 0), an=46, mood='soft', head=12, lay=(34, -12, 12))
DEAD = dict(hip=(-8, -9), lean=0, rot=-88, near=(-3, -20), far=(-6, 22), hn='open', hf='open', bendN=-1, fn=(-9, 34), ff=(-5, 33), an=0, af=14, kn=-1, kf=-1, mood='soft', head=-6, lay=(34, -12, 12), sway=4)


def step(p, n, reach, bob, lift, lean=0, swing=0.0):
    out = []
    for i in range(n):
        a = 2 * pi * i / n; at = lambda ph: (sin(a + ph) * reach, -max(0, cos(a + ph)) * lift)
        q = shift(p, 0, abs(sin(a)) * bob); fn, ff = at(0), at(pi)
        q |= {'fn': (fn[0] - 1, fn[1]), 'ff': (ff[0] + 3, ff[1]), 'an': max(0, -sin(a)) * 22, 'af': max(0, sin(a)) * 22}
        q['lean'] += lean; q['sway'] += 2 * cos(2 * a); q['fly'] += 2 * sin(2 * a); q['ham'] += swing * sin(2 * a)
        if q['two'] is None: q['far'] = (q['far'][0] + 8 * sin(a), q['far'][1] - 3 * abs(sin(a)))
        out.append(q)
    return out


def spin(n=8):
    """One turn about her own axis: front, side, back, side. The hammer is stretched out and turns with her."""
    out = []
    for i in range(n):
        a = 2 * pi * i / n; c, s = cos(a), sin(a); f = c < -.01
        q = {**BASE, 'hip': (0, -39), 'lean': 7, 'near': (10 + 9 * abs(c), 13 + 2 * s), 'far': (6 + 9 * abs(c), 13), 'fn': (-13 * (abs(c) * .5 + .5), 0), 'ff': (13 * (abs(c) * .5 + .5), 0),
             'mood': 'laugh' if i % 2 == 0 else 'excited', 'head': -4, 'sway': 17, 'fly': 15, 'flip': int(f), 'back': int(s < -.3)}
        out.append(q)
    return out


def wheel(a, i=0, tuck=1.0):
    """In the air, stretched out along the hammer and turned as a whole about her waist: `a` = where it points (clockwise from forward)."""
    r = radians(a); c, q = cos(r), sin(r)
    return {**BASE, 'hip': (-8 * c, -47 - 8 * q), 'rot': a + 90, 'lean': 0, 'grip': (41 * c - 4 * q, -47 + 41 * q + 4 * c), 'slide': 16, 'ham': a, 'two': -12, 'bendN': 1, 'bendF': -1,
            'fn': (-8 * c - 9, -47 - 8 * q + 36 - 4 * tuck), 'ff': (-8 * c + 7, -47 - 8 * q + 41), 'an': 30, 'af': 24, 'mood': ('laugh', 'excited')[i // 3 % 2], 'head': 0, 'sway': 12, 'fly': 16, 'hz': 0}


def clock(n=24):
    """The whole of her goes round: one cel for every direction the hammer points in."""
    return [wheel(360 * i / n, i) for i in range(n)]


CUT = dict(hip=(3, -40), lean=22, grip=(25, -54), ham=0, two=15, fn=(-23, 0), ff=(19, 0), mood='excited', head=-16, sway=10, fly=14)
CUTLOW = dict(hip=(4, -36), lean=32, grip=(25, -40), ham=26, two=15, fn=(-24, 0), ff=(20, 0), mood='grin', head=-22, sway=4, fly=6)
AIR = dict(fn=(-17, -13), ff=(13, -20), an=34, af=12)                                                    # the same blows off the floor: knees drawn up
def air(l): return [{**q, **AIR, 'fly': q.get('fly', 0) + 10} for q in l]


FALL = dict(DEAD, hip=(-5, -26), rot=-52, fn=(-10, 14), ff=(2, 12), an=8, af=16)
CLIPS = {
    # standing about, moving
    'idle': (8, True, loop(READY, 8, 1.2, 2, 2, 1.6)),
    'stand': (7, True, loop(SHOULDER, 8, .8, 1, 1.6, 1.2)),
    'standTalk': (8, True, moods(loop(SHOULDER, 4, .8, 1, 1.4, 1), 'talk', 'grin', 'talk', 'taunt')),
    'laugh': (10, True, loop(LAUGH, 6, 1.6, 2, 3, 4, 5, 2)),
    'walk': (10, True, step(SHOULDER, 8, 15, 1.6, 7, 6, 2)),
    'run': (14, True, step(dict(DRAG, lean=26, grip=(-18, -50), ham=172, sway=10, fly=6, mood='laugh'), 8, 22, 2.4, 12, 0, 3)),
    'turn': (12, False, [mixp(READY, dict(READY, lean=-4, grip=(0, -50), ham=-110, sway=8), .6), dict(READY, lean=2, hip=(0, -40), sway=-8)]),
    'drag': (9, True, step(DRAG, 8, 14, 1.4, 6, 0, .6)),
    'dragStand': (6, True, loop(DRAG, 6, .8, .4, 1.4, 1)),
    'dragTalk': (8, True, moods(loop(DRAG, 4, .8, .4, 1.4, 1), 'talk', 'grin', 'talk', 'taunt')),
    'shoulder': (12, False, [*run(DRAG, dict(SHOULDER, grip=(6, -74), ham=-110 + 0, lean=-8, mood='excited'), 1), *run(dict(SHOULDER, grip=(6, -74), ham=-110, lean=-8, mood='excited'), SHOULDER, 4)]),
    'lean': (6, True, loop(LEANON, 6, .7, 0, 1.4, 1)),
    # 폭발 돌진
    'chargePrep': (14, False, run(READY, dict(AIMP, ham=-3 + 0), 5)),
    'chargeHold': (18, True, loop(AIMP, 3, .8, 1.4, 4, 4)),
    'charge': (18, True, loop(CHARGE, 3, 1, 1, 5, 5)),
    'crash': (18, False, [CRASH, mixp(CRASH, STUCK, .5), STUCK]),
    'stuck': (8, True, loop(STUCK, 4, 1, .4, 2, 1, 5)),
    'pull': (10, False, [*run(STUCK, PULL, 3), PULL, dict(PULL, grip=(4, -50), ham=-24, lean=-26), *run(dict(PULL, grip=(4, -50), ham=-24), DIZZY | {'mood': 'grin'}, 3)]),
    # 용암 검기
    'raise': (14, False, run(READY, dict(RAISE, ham=-122), 5)),
    'raiseHold': (14, True, loop(RAISE, 3, .8, 1.6, 3, 3)),
    'slam': (30, False, [mixp(RAISE, SLAM, .45), SLAM, dict(SLAM, hip=(4, -32), sway=-4, fly=2)]),                  # into the floor: her entrance
    # down through the air and up again, never into the floor
    'cutDown': (30, False, [mixp(RAISE, CUT, .5), CUT, mixp(CUT, CUTLOW, .7), CUTLOW]),
    'cutUp': (30, False, [mixp(CUTLOW, CUT, .5), CUT, mixp(CUT, LIFTM, .8), mixp(LIFTM, RAISE, .5), RAISE]),
    'cutLow': (14, True, loop(CUTLOW, 3, .8, 1.6, 3, 3)),
    'cutDownAir': (30, False, air([mixp(RAISE, CUT, .5), CUT, mixp(CUT, CUTLOW, .7), CUTLOW])),
    'cutUpAir': (30, False, air([mixp(CUTLOW, CUT, .5), CUT, mixp(CUT, LIFTM, .8), mixp(LIFTM, RAISE, .5), RAISE])),
    'cutLowAir': (14, True, air(loop(CUTLOW, 3, .8, 1.6, 3, 3))),
    'raiseAir': (14, True, air(loop(RAISE, 3, .8, 1.6, 3, 3))),
    'pant': (7, True, moods(loop(PANT, 6, 1.8, 0, 1.6, 1.4, 4, 2), 'tired', 'tired', 'laugh', 'laugh', 'tired', 'grin')),
    # 회전 분쇄
    'spinPrep': (12, False, run(READY, WINDUP | {'ham': -184, 'two': -14}, 4)),
    'spinHold': (16, True, loop(WINDUP, 3, .8, 1.4, 3, 3)),
    'spin': (16, True, spin()),
    'stagger': (7, True, [{**q, 'hip': (q['hip'][0] + 5 * sin(2 * pi * i / 8), q['hip'][1]), 'head': 10 * sin(2 * pi * i / 8 + 1), 'fn': (-17 + (4 if i % 4 < 2 else 0), 0)} for i, q in enumerate(moods(loop(DIZZY, 8, 1.4, 5, 4, 2, 0, 6), 'laugh', 'laugh', 'tired', 'laugh'))]),
    # 2페이즈 전환
    'rest': (8, False, run(READY, PANT, 4)),
    'chuckle': (9, True, moods(loop(PANT, 4, 1.4, 0, 1, 1, 6, 3), 'grin', 'tired', 'laugh', 'tired')),
    'mad': (11, True, loop(dict(LEANON, lean=-12, head=-20, mood='laugh', far=(-6, 18), hf='open'), 6, 1.8, 0, 3, 5, 6, 3)),
    'madTalk': (9, True, moods(loop(dict(LEANON, lean=-2, mood='talk', far=(16, 2), hf='open'), 4, 1, 0, 2, 2, 3), 'talk', 'excited', 'talk', 'grin')),
    'rip': (12, False, [*run(LEANON, RIP, 4), RIP, dict(RIP, two=None, far=(26, -8), hf='fist', lean=8, mood='laugh')]),
    'roar': (12, True, loop(ROAR, 4, 1.2, 2, 5, 7, 3)),
    # 2페이즈 화염: in the air, round and round
    'clockPrep': (12, False, [mixp(READY, dict(READY, hip=(-1, -30), lean=18), .9), *air([mixp(RAISE, wheel(-90), .5)]), wheel(-90)]),
    'clockHold': (14, True, loop(wheel(-90), 3, 1, 0, 3, 5)),
    'clock': (16, True, clock()),
    'clockEnd': (12, False, [*air([mixp(wheel(-90), RAISE, .6)]), dict(PANT, hip=(0, -30), lean=36), PANT]),
    'exhaust': (6, True, moods(loop(dict(PANT, hip=(0, -36), lean=28, head=12), 6, 2.4, 0, 1.4, 1, 4, 3), 'tired', 'tired', 'laugh', 'tired', 'grin', 'tired')),
    # hurt, beaten
    'hit': (14, False, [HIT, mixp(HIT, READY, .5)]),
    'defeat': (9, False, [HIT, dict(HIT, grip=None, near=(-6, 22), hn='open', lay=(24, -34, -60)), *run(dict(HIT, grip=None, near=(-6, 22), lay=(32, -18, -10)), dict(KNEEL, mood='tired'), 4)]),
    'kneel': (6, True, moods(loop(KNEEL, 6, 1, 0, 1, 1, 3), 'tired', 'tired', 'soft', 'soft', 'tired', 'soft')),
    'kneelTalk': (7, True, moods(loop(KNEEL, 4, .8, 0, 1, 1, 3), 'talk', 'soft', 'tired', 'soft')),
    'kneelLaugh': (7, True, moods(loop(dict(KNEEL, lean=12, head=4), 4, 1.4, 0, 1, 2, 6), 'soft', 'grin', 'soft', 'laugh')),
    'fall': (10, False, [*run(KNEEL, FALL, 3), *run(FALL, DEAD, 3), dict(DEAD, hip=(-8, -11)), DEAD]),
    'dead': (1, True, [DEAD]),
}
# hands on the hammer that glide by the long way round are given an angle on the near side
STEPS = 72


def main():
    poses, clips = [], {}
    for name, (fps, lp, ps) in CLIPS.items():
        clips[name] = {'fps': fps, 'loop': lp, 'frames': list(range(len(poses), len(poses) + len(ps)))}; poses += ps
    with Pool(4) as pool:
        drawn = pool.map(draw, poses, 6); hams = pool.map(hammer, [(360 * i / STEPS, h) for h in (False, True) for i in range(STEPS)], 6)
    cels = [V.paletted(a) for d in drawn for a in d[:2]] + [V.paletted(a) for a in hams]
    cuts = [im.getbbox() for im in cels]
    order = sorted((i for i in range(len(cels)) if cuts[i]), key=lambda i: -(cuts[i][3] - cuts[i][1]))
    width, x, y, row, place = 1600, 0, 0, 0, {}
    for i in order:
        a, b, c, d = cuts[i]; w, h = c - a, d - b
        assert a > 0 and b > 0 and c < W and d < H, f'cel {i} is cut off'
        if x + w > width: x, y, row = 0, y + row + 1, 0
        place[i] = (x, y); x += w + 1; row = max(row, h)
    sheet = V.paletted(np.zeros((y + row, width), np.uint8))
    rect = lambda i, oy=0: [*place[i], cuts[i][2] - cuts[i][0], cuts[i][3] - cuts[i][1], cuts[i][0] - OX, cuts[i][1] - OY + oy] if cuts[i] else None
    for i in place: sheet.paste(cels[i].crop(cuts[i]), place[i])
    n = len(poses)
    data = dict(src='furnace.png', head=[HEAD, HL, HB], handle=[BUTT, NECK], clips=clips,
                frames=[[rect(2 * i), rect(2 * i + 1), drawn[i][2]] for i in range(n)], hammer=[rect(2 * n + i, 60) for i in range(STEPS)], hot=[rect(2 * n + STEPS + i, 60) for i in range(STEPS)])
    sheet.save(OUT / 'furnace.png', optimize=True, transparency=0)
    (OUT / 'furnace.json').write_text(json.dumps(data, separators=(',', ':')) + '\n')
    print(n, 'poses', sheet.size, (OUT / 'furnace.png').stat().st_size // 1024, 'KB')
    if len(sys.argv) > 1:
        cols, k = 8, int(sys.argv[4]) if len(sys.argv) > 4 else 2
        names = sys.argv[2].split(',') if len(sys.argv) > 2 and sys.argv[2] != '*' else list(CLIPS)
        cells = [(c, i) for c in names for i in (clips[c]['frames'] if len(sys.argv) > 3 and sys.argv[3] == 'all' else [clips[c]['frames'][0], clips[c]['frames'][len(clips[c]['frames']) // 2]])]
        cw, ch = 200, 165; prev = Image.new('RGBA', (cols * cw * k, -(-len(cells) // cols) * ch * k), '#3b2a26'); d = ImageDraw.Draw(prev)
        for j, (c, i) in enumerate(cells):
            im = Image.new('RGBA', (W, H)); fig, near, ham = cels[2 * i].convert('RGBA'), cels[2 * i + 1].convert('RGBA'), drawn[i][2]
            hm = cels[2 * n + round(ham[2] / 5) % STEPS].convert('RGBA') if ham else None
            put = lambda: im.alpha_composite(Image.new('RGBA', (W, H))) if not hm else im.paste(hm, (round(ham[0]), round(ham[1]) + 60), hm)
            if ham and not ham[3]: put()
            im.alpha_composite(fig)
            if ham and ham[3]: put()
            im.alpha_composite(near)
            im = im.crop((OX - cw // 2, OY - ch + 10, OX + cw // 2, OY + 10)).resize((cw * k, ch * k), 0)
            at = (j % cols * cw * k, j // cols * ch * k); prev.alpha_composite(im, at); d.text((at[0] + 4, at[1] + 4), c, '#fff')
        prev.save(sys.argv[1])


if __name__ == '__main__': main()
