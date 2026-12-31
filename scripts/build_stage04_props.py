"""Furniture, machines, tanks and living things of STAGE 04.   python3 scripts/build_stage04_props.py  ->  bl_props.png + biolab_props.json

Everything stands on its lower edge unless said otherwise. Cels of a set are name_0, name_1, ..."""
from biolab_pixels import *

sprites = {}
R = Random(88)
def put(n, im): sprites[n] = im
def box(b, x, y, w, h, c=G[4], hi=None): hi = hi or mix(c, L[1], .5); b.r(G[0], x, y, w, h); b.r(c, x + 1, y + 1, w - 2, h - 2); b.r(hi, x + 1, y + 1, w - 2, 1); b.r(mix(c, hi, .4), x + 1, y + 1, 1, h - 2); b.r(mix(c, G[0], .4), x + 1, y + h - 2, w - 2, 1)


def screen(b, x, y, w, h, kind, q, dead=False):
    """0: rows of text, 1: a curve, 2: a body on a slab, 3: an alarm, 4: cameras."""
    b.r(G[0], x, y, w, h); b.r('#2f403b', x + 1, y + 1, w - 2, h - 2); b.r('#07110f', x + 3, y + 3, w - 6, h - 6)
    if dead: crack(b, q, x + w * .55, y + h * .45, 7, w * .28, G[7]); return
    c = '#4fae7c'; X, Y, I, J = x + 5, y + 5, w - 10, h - 10
    if kind == 0: [b.r(mix(c, '#07110f', .1 + .4 * (k % 2)), X, Y + k * 4, q.randrange(max(3, I // 3), I), 1) for k in range(J // 4)]
    elif kind == 1: b.l(L[1], *[v for i in range(0, I, 2) for v in (X + i, Y + J / 2 - sin(i * .5) * J * .3 * (1 if i % 14 < 8 else .2))]); b.r(mix(c, '#07110f', .7), X, Y + J // 2, I, 1)
    elif kind == 2: b.r(c, X + I * .3, Y + J * .5, I * .5, 2); ell(b, c, X + I * .22, Y + J * .5, 2); [b.r(mix(c, '#07110f', .6), X, Y + k * 5, I, 1) for k in range(J // 5 + 1)]
    elif kind == 3: b.r(R_[0], X - 1, Y - 1, I + 2, J + 2); b.p(R_[2], X + I / 2, Y, X + I / 2 + J * .55, Y + J, X + I / 2 - J * .55, Y + J); b.r(R_[3], X + I / 2 - 1, Y + J * .35, 2, J * .3)
    else: [b.r(('#1c3a30', '#17312a')[k % 2], X + (k % 2) * I / 2, Y + (k // 2) * J / 2, I / 2 - 1, J / 2 - 1) or b.r('#5c8f78', X + (k % 2) * I / 2 + 2, Y + (k // 2) * J / 2 + J / 2 - 4, I / 2 - 6, 1) for k in range(4)]


def paper(b, x, y, tilt=0): b.p(G[8], x, y + tilt, x + 9, y, x + 10, y + 3, x + 1, y + 4 + tilt); b.l(G[5], x + 2, y + 2 + tilt, x + 8, y + 1)


# ================================================================== 01, 02: offices
def desk(k):
    q = Random(k); im, b = new(112, 74); y = 40; b.r(G[0], 0, y, 112, 6); b.r('#4b635b', 1, y + 1, 110, 4); b.r('#a6beaf', 1, y + 1, 110, 1)
    box(b, 4, y + 6, 34, 28, '#2f403b'); [b.r(G[0], 6, y + 9 + i * 8, 30, 7) or b.r('#40554e', 7, y + 10 + i * 8, 28, 5) or b.r('#9cb8aa', 18, y + 12 + i * 8, 7, 1) for i in range(3)]; box(b, 100, y + 6, 8, 28, '#2f403b')
    if k == 0: b.r(G[0], 24, 34, 14, 6); b.r(G[4], 28, 28, 6, 8); screen(b, 12, 2, 38, 30, 0, q); screen(b, 56, 6, 32, 26, 1, q); b.r(G[5], 68, 32, 6, 8); b.r('#2b3a36', 42, 37, 24, 3); paper(b, 92, 35)
    elif k == 1:  # knocked over
        screen(b, 16, 12, 38, 28, 0, q, True); paper(b, 60, 35, 2); paper(b, 70, 34); paper(b, 80, 36, 1); b.p(G[8], 94, 28, 101, 28, 99, 40, 95, 40); b.r(L[2], 95, 28, 1, 11)
    else: [box(b, 8 + i * 15, 12 + i % 2 * 5, 13, 28 - i % 2 * 5, ('#3a4a36', '#4a3432', '#33463f')[i % 3]) for i in range(3)]; b.r(G[0], 62, 14, 24, 26); b.r('#3f554d', 64, 16, 20, 14); ell(b, L[2], 74, 23, 4); b.r(G[5], 60, 36, 30, 4); paper(b, 92, 35)
    return im


for i in range(3): put(f'desk_{i}', desk(i))
def chair(fallen):
    im, b = new(34, 46); b.r(G[0], 7, 0, 20, 22); b.r('#33463f', 8, 1, 18, 20); b.r('#6d8a7e', 8, 1, 18, 1); b.r(G[0], 4, 24, 26, 6); b.r('#33463f', 5, 25, 24, 4); b.r(G[5], 15, 22, 4, 16); b.l(G[5], 17, 37, 6, 43, w=2); b.l(G[5], 17, 37, 28, 43, w=2); b.r(G[0], 3, 43, 5, 3); b.r(G[0], 26, 43, 5, 3); return im.rotate(80, expand=True).crop((0, 0, 50, 41)) if fallen else im
put('chair_0', chair(False)); put('chair_1', chair(True))


def shelf(k):
    q = Random(20 + k); im, b = new(84, 112); b.r(G[0], 0, 0, 84, 112); b.r('#141d1b', 3, 3, 78, 109)
    for i in range(4):
        y = 30 + i * 27; b.r('#4b635b', 2, y, 80, 3); b.r('#8fae9f', 2, y, 80, 1); x = 5
        while x < 76:
            w = q.randrange(5, 13); h = q.randrange(12, 22)
            if q.random() < (.25 if k == 0 else .55): x += w + 3; continue
            c = q.choice(['#3f5a50', '#59443a', '#6d8a7e', '#2b3d4a', '#a6beaf', '#4a2a2c']); b.r(G[0], x, y - h, w, h); b.r(c, x + 1, y - h + 1, w - 1, h - 1); b.r(mix(c, L[3], .3), x + 1, y - h + 1, 1, h - 1)
            if w > 8: b.r(Q[3], x + 2, y - h + 5, w - 4, h - 7); b.r(Q[4], x + 2, y - h + 5, w - 4, 1)
            x += w + 1
    b.r('#4b635b', 0, 0, 3, 112); b.r('#4b635b', 81, 0, 3, 112); b.r('#8fae9f', 0, 0, 84, 1); return im
put('shelf_0', shelf(0)); put('shelf_1', shelf(1))


def cabinet(k):
    im, b = new(58, 92)
    for i in range(2):
        x = i * 27; box(b, x, 8, 27, 84, '#3a4d46')
        for j in range(3):
            b.r(G[0], x + 3, 13 + j * 26, 21, 23); b.r('#43584f', x + 4, 14 + j * 26, 19, 21); b.r('#8fae9f', x + 4, 14 + j * 26, 19, 1); b.r(G[8], x + 9, 19 + j * 26, 9, 4); b.r('#9cb8aa', x + 10, 28 + j * 26, 7, 2)
        if k and i == 1: b.r(G[0], x + 1, 38, 29, 20); b.r('#50685f', x + 2, 40, 27, 17); b.r('#8fae9f', x + 2, 40, 27, 1); [b.r(c, x + 5 + u * 5, 33 - u % 2 * 2, 4, 7) for u, c in enumerate((G[8], '#c8b48a', G[9], G[8]))]
    if not k: box(b, 6, 0, 24, 9, '#59443a'); b.r(G[8], 34, 4, 14, 4)
    return im
put('cabinet_0', cabinet(0)); put('cabinet_1', cabinet(1))


def monitors(f):
    q = Random(5); im, b = new(136, 92); b.r(G[0], 64, 0, 8, 12)
    for i, (x, y, w, h, k) in enumerate(((2, 8, 42, 34, 4), (46, 4, 44, 36, 2), (92, 8, 42, 34, 1), (2, 46, 42, 34, 0), (46, 44, 44, 38, 3), (92, 46, 42, 34, 4))): screen(b, x, y, w, h, 0 if f and i == 3 else k, Random(i * 7 + f), i == 5 and True)
    return im
put('monitors_0', monitors(0)); put('monitors_1', monitors(1))


def server():
    q = Random(6); im, b = new(56, 118); box(b, 0, 0, 56, 118, '#22302d'); [b.r(G[0], 4, 5 + r * 12, 48, 10) or b.r('#33463f', 4, 5 + r * 12, 48, 1) or [b.r(q.choice(['#4fae7c', '#8fae9f', '#2a5a48', R_[2]]), 7 + k * 5, 9 + r * 12, 3, 2) for k in range(8) if q.random() < .7] for r in range(9)]; return im
put('server', server())
def analyzer():
    im, b = new(176, 134); box(b, 0, 96, 176, 38, '#2f403b'); b.r(R_[1], 2, 102, 172, 2); [b.r(G[0], 10 + i * 34, 110, 28, 18) or [b.r('#4b635b', 12 + i * 34, 113 + k * 5, 24, 2) for k in range(3)] for i in range(5)]
    b.p(G[0], 20, 96, 28, 60, 78, 60, 88, 96); b.p('#3a4d46', 23, 95, 30, 62, 76, 62, 85, 95); b.l('#a6beaf', 30, 62, 76, 62); ell(b, G[0], 53, 34, 33); ell(b, '#4b635b', 53, 34, 31); ell(b, '#8fae9f', 52, 33, 30); ell(b, '#33463f', 54, 35, 28); ell(b, G[0], 53, 34, 21); ell(b, A[0], 53, 34, 19); ell(b, A[1], 53, 34, 13); ell(b, A[3], 53, 34, 6); ell(b, A[4], 53, 34, 3)
    for i in range(10): a = i / 10 * 2 * pi; b.r('#cfe0d4', 52 + cos(a) * 25, 33 + sin(a) * 25, 3, 3)
    b.l(G[0], 86, 34, 116, 34, 116, 60, w=8); b.l('#56706a', 86, 34, 116, 34, 116, 60, w=5); b.l(A[2], 86, 33, 116, 33); screen(b, 100, 52, 66, 44, 1, R); return im
put('analyzer', analyzer())
def store_case(k):
    im, b = new(76, 84); box(b, 0, 60, 76, 24, '#2f403b'); b.r(A[1], 6, 70, 40, 2); b.r(G[0], 4, 0, 68, 62); b.r('#12211f', 6, 2, 64, 58); b.r('#4b635b', 4, 0, 68, 3); b.r('#a6beaf', 4, 0, 68, 1)
    if k == 0: b.p('#b9c6c4', 38, 14, 54, 23, 54, 41, 38, 50, 22, 41, 22, 23); b.p('#43605e', 38, 19, 49, 25, 49, 39, 38, 45, 27, 39, 27, 25); b.l(A[3], 38, 24, 38, 40); b.l(A[3], 30, 32, 46, 32); b.r(G[5], 34, 50, 8, 10)
    else: b.r(G[5], 34, 50, 8, 10); crack(b, R, 40, 26, 8, 22, L[1])
    b.p('#9cc4b830', 6, 60, 26, 2, 40, 2, 20, 60); b.r('#9cc4b8', 6, 2, 1, 58); return im
put('store_0', store_case(0)); put('store_1', store_case(1))


# ================================================================== 01: the way in
def gate():
    im, b = new(132, 152)
    for x in (0, 110): box(b, x, 18, 22, 134, '#33463f'); hazard(b, x + 3, 30, 16, 60, 14, '#7a6a26', G[0]); b.r(G[0], x + 7, 100, 8, 26); b.r(R_[1] if x else '#1c3a2a', x + 8, 102, 6, 8); b.r(R_[3] if x else '#2a5a3a', x + 9, 103, 3, 3)
    box(b, 0, 0, 132, 22, '#3f554d'); b.r(G[0], 24, 4, 84, 14); stencil(b, 'SECURITY', 34, 6, '#e0a23e', 2); b.l(G[5], 22, 60, 60, 74, w=5); b.l('#8fae9f', 22, 58, 60, 72); b.l(R_[1], 34, 63, 46, 68, w=3); b.l(G[5], 108, 96, 92, 146, w=5); b.l('#8fae9f', 107, 96, 91, 146); return im
put('gate', gate())
def booth():
    q = Random(3); im, b = new(172, 126); box(b, 0, 78, 172, 48, '#2f403b'); hazard(b, 2, 86, 168, 6, 16, '#7a6a26', G[0]); box(b, 0, 0, 172, 14, '#3f554d')
    for x in (0, 84, 162): box(b, x, 12, 10, 68, '#3a4d46')
    for x0, w in ((10, 74), (94, 68)):  # shot out
        for side, y, d in ((0, 14, 1), (1, 78, -1)):
            p = 0
            while p < w: s = q.randrange(6, 14); b.p('#9cc4b860', x0 + p, y, x0 + min(w, p + s), y, x0 + min(w, p + s * .4), y + d * q.randrange(5, 24)); p += s
    for x, y in ((30, 104), (120, 98), (138, 110), (62, 98)): ell(b, G[0], x, y, 3); ell(b, G[7], x - 1, y - 1, 1); crack(b, q, x, y, 4, 6, '#5d786d')
    stencil(b, 'B4-01', 66, 108, '#8fae9f', 2); [b.l(G[6], 40 + k * 7, 13, 34 + k * 9, 34 + k * 8) for k in range(3)]; return im
put('booth', booth())
def turret_wreck():
    im, b = new(70, 48); b.p(G[0], 6, 48, 18, 30, 50, 30, 64, 48); b.p('#3a4d46', 9, 47, 20, 32, 48, 32, 60, 47); b.l('#8fae9f', 20, 32, 48, 32); ell(b, G[0], 34, 24, 14); ell(b, '#43584f', 34, 24, 12); ell(b, G[0], 36, 25, 6); b.l(G[0], 40, 18, 66, 8, w=8); b.l('#5d786d', 40, 18, 64, 9, w=5); b.p(G[0], 24, 16, 30, 6, 34, 16); b.l(R_[2], 26, 26, 20, 36, 24, 42); return edge(im)
put('guardWreck', turret_wreck())
def fan(i):
    im, b = new(76, 76); box(b, 0, 0, 76, 76, '#22302d'); ell(b, G[0], 38, 38, 33)
    for k in range(5): a = i * pi / 10 + k * 2 * pi / 5; b.p('#3b4f49', 38 + cos(a) * 6, 38 + sin(a) * 6, 38 + cos(a - .1) * 30, 38 + sin(a - .1) * 30, 38 + cos(a + .5) * 30, 38 + sin(a + .5) * 30); b.l('#6d8a7e', 38 + cos(a) * 6, 38 + sin(a) * 6, 38 + cos(a - .1) * 30, 38 + sin(a - .1) * 30)
    ell(b, '#56706a', 38, 38, 6); [b.r(G[0], 0, y, 76, 2) for y in (19, 37, 55)]; return im
for i in range(4): put(f'fan_{i}', fan(i))
def sign():
    im, b = new(132, 34); b.r(G[0], 14, 0, 3, 8); b.r(G[0], 115, 0, 3, 8); box(b, 0, 7, 132, 27, '#1c2a27', L[1]); b.r('#2f4a42', 3, 10, 126, 21); return im
put('sign', sign())
im, b = new(76, 60); b.r(G[0], 34, 0, 8, 12); box(b, 0, 10, 76, 50, '#33463f'); hazard(b, 2, 12, 72, 6, 12, '#7a6a26', G[0]); b.r(G[0], 14, 22, 48, 32); b.r('#0a1614', 16, 24, 44, 28); put('alarmBox', im)
def pipes():
    im, b = new(128, 72)
    for y, s, c, h in ((10, 13, '#2f453c', '#6d9a7c'), (32, 9, '#4a2f33', '#9a5a60'), (54, 14, '#33463f', '#8fae9f')): pipe(b, (0, y, 128, y), s, c, h, G[1]); [flange(b, x, y, s, False, mix(c, h, .3), h) for x in (26, 98)]
    ell(b, G[0], 62, 32, 11); ell(b, R_[1], 62, 32, 9); ell(b, G[1], 62, 32, 5); b.r(R_[1], 61, 24, 3, 17); b.r(R_[1], 54, 31, 17, 3); return im
put('pipes', pipes())


# ================================================================== 03: cells
def bed(k):
    im, b = new(116, 58); y = 26
    b.l(G[0], 8, y + 8, 14, 54, w=5); b.l('#5d786d', 8, y + 8, 14, 54, w=3); b.l(G[0], 104, y + 8, 98, 54, w=5); b.l('#5d786d', 104, y + 8, 98, 54, w=3); [ell(b, G[0], x, 54, 4) or ell(b, '#8fae9f', x, 54, 2) for x in (14, 98)]
    b.r(G[0], 2, y, 112, 11); b.r('#6d8a7e', 3, y + 1, 110, 3); b.r('#40554e', 3, y + 4, 110, 6); b.r(G[0], 0, 6, 5, 32); b.r('#8fae9f', 1, 7, 2, 30)
    if k < 2: b.p(G[0], 5, y, 8, y - 9, 104, y - 7, 112, y); b.p('#a6beaf', 7, y, 9, y - 7, 103, y - 5, 109, y); b.p('#dcebe1', 9, y - 7, 34, y - 9, 36, y - 4, 10, y - 2)
    if k == 0: [b.r('#59443a', x, y - 8, 6, 20) or b.r('#a5804e', x + 1, y - 2, 4, 4) for x in (44, 78)]
    if k == 1: b.p(F[3], 50, y - 6, 80, y - 6, 76, y, 82, y + 9, 74, y + 16, 66, y + 6, 54, y); b.p(F[1], 58, y - 5, 72, y - 5, 70, y + 4, 62, y); [b.l('#59443a', x, y - 6, x - 6, y + 22, w=4) for x in (44, 88)]
    if k == 2: im = im.rotate(-15, Image.Resampling.NEAREST, center=(14, 54)); b = Pen(im); b.p('#8fae9f', 34, 58, 44, 46, 70, 52, 84, 58)
    return im
for i in range(3): put(f'bed_{i}', bed(i))
im, b = new(30, 92); b.r('#8fae9f', 14, 4, 2, 80); b.r('#8fae9f', 4, 4, 22, 2); b.l(G[5], 15, 84, 3, 91, w=2); b.l(G[5], 15, 84, 27, 91, w=2); b.r(G[0], 1, 8, 11, 20); b.r(Q[3], 2, 14, 9, 13); b.r(Q[4], 2, 14, 9, 1); b.r('#dcebe1', 2, 9, 9, 5); b.r(G[0], 19, 8, 9, 16); b.r(F[4], 20, 12, 7, 11); b.l(Q[3], 6, 28, 8, 50, 2, 66); b.l(F[4], 23, 24, 26, 48, 20, 70); put('iv', im)
def cell_open():
    im, b = new(120, 122); b.r(G[0], 0, 0, 120, 122); b.r('#3a4d46', 2, 2, 116, 120); b.r('#8fae9f', 2, 2, 116, 1); b.r(G[0], 12, 14, 80, 108); b.r('#0a0f0e', 14, 16, 76, 106)
    [b.l(F[2], 30 + k * 9, 60, 24 + k * 9, 100) for k in range(4)]; b.p(G[0], 90, 12, 118, 6, 118, 122, 90, 122); b.p('#43584f', 92, 15, 116, 9, 116, 122, 92, 122); b.l('#a6beaf', 92, 15, 116, 9); [b.p(G[0], 96, 26 + i * 30, 112, 23 + i * 30, 112, 44 + i * 30, 96, 46 + i * 30) for i in range(3)]; b.p(G[2], 98, 28, 110, 26, 110, 42, 98, 44); return im
put('cellOpen', cell_open())
def gown(k):
    im, b = new(34, 62); b.l(G[6], 17, 0, 17, 5); b.l(G[7], 6, 9, 17, 4, 28, 9)
    o = [(6, 9), (28, 9), (32, 24), (27, 26), (28, 50), (24, 57), (20, 50), (15, 60), (11, 51), (6, 55), (7, 26), (2, 24)]; b.p(G[0], *[v for x, y in o for v in (x + (1 if x > 17 else -1), y + 1)]); b.p('#8fa89c', *[v for p in o for v in p]); b.p('#b9cfc2', 6, 9, 17, 11, 16, 50, 11, 51, 8, 50, 7, 26, 2, 24); b.l('#5d786d', 20, 14, 21, 48); stencil(b, ('07', '12', '31')[k], 18, 22, G[4], 1); b.p(F[3], 9, 32, 17, 34, 14, 44, 10, 41); return im
for i in range(3): put(f'gown_{i}', gown(i))
def tags():
    im, b = new(54, 12)
    for x, y, a in ((3, 5, 0), (20, 2, 1), (36, 6, 0)): b.p(G[0], x - 1, y - 1, x + 15, y - 1 + a, x + 15, y + 5 + a, x - 1, y + 5); b.p('#dcebe1', x, y, x + 14, y + a, x + 14, y + 4 + a, x, y + 4); b.r(G[4], x + 3, y + 2, 7, 1); b.r(R_[1], x + 12, y + 1 + a, 2, 3)
    return im
put('tags', tags())
def papers(k):
    q = Random(40 + k); im, b = new(96, 14); [paper(b, q.randrange(0, 84), q.randrange(3, 9), q.randrange(-2, 3)) for _ in range(11)]
    if k: b.p(F[2], 30, 13, 40, 9, 62, 10, 70, 13)
    return im
put('papers_0', papers(0)); put('papers_1', papers(1))
def glass():
    q = Random(9); im, b = new(110, 16)
    for _ in range(26): x, h = q.randrange(2, 104), q.randrange(2, 9); w = q.randrange(3, 9); b.p('#9cc4b8a0', x, 15, x + w * .4, 15 - h, x + w, 15); b.l(L[2], x, 15, x + w * .4, 15 - h)
    return im
put('glass', glass())
def scratches():
    q = Random(2); im, b = new(70, 56)
    for g in range(2): [b.l('#050808', 10 + g * 30 + k * 7, 2 + g * 8, 2 + g * 26 + k * 7, 44 + g * 8 - k * 4, w=3) or b.l('#8fae9f', 12 + g * 30 + k * 7, 2 + g * 8, 4 + g * 26 + k * 7, 44 + g * 8 - k * 4) for k in range(4)]
    return im
put('scratches', scratches())


# ================================================================== 04, 11: the implant device
def implant(live):
    im, b = new(236, 214); glow(im, 118, 118, 74, A[2], 60 if live else 26, 6); b = Pen(im); box(b, 58, 0, 120, 26, '#3a4d46'); b.r(G[0], 106, 26, 24, 40); b.r('#56706a', 108, 26, 20, 40); b.r('#a6beaf', 108, 26, 2, 40)
    ell(b, G[0], 118, 74, 27); ell(b, '#43584f', 118, 74, 25); ell(b, '#8fae9f', 117, 73, 24); ell(b, '#2f403b', 119, 75, 22); ell(b, A[1], 118, 74, 13); ell(b, A[3] if live else A[2], 118, 74, 8); ell(b, A[4] if live else A[2], 118, 74, 4)
    for s in (-1, 1):
        for k, (ex, ey, hx, hy) in enumerate(((64, 40, 40, 126), (92, 66, 66, 140), (36, 116, 20, 132))):
            p = (118 + s * 20, 74 + k * 7, 118 + s * ex, ey + 20, 118 + s * hx, hy); b.l(G[0], *p, w=11 - k * 2); b.l('#56706a', *p, w=7 - k * 2); b.l('#cfe0d4', p[0], p[1] - 2, p[2], p[3] - 2); ell(b, G[0], p[2], p[3], 7 - k); ell(b, '#8fae9f', p[2], p[3], 5 - k); ell(b, R_[1], p[2], p[3], 2)
            if k < 2: b.l(L[3], p[4], p[5], p[4] - s * 5, p[5] + 16, w=2); b.r(A[3], p[4] - s * 5 - 1, p[5] + 15, 2, 4)
            else: b.l('#8fae9f', p[4], p[5], p[4] - s * 8, p[5] + 8, w=3); b.l('#8fae9f', p[4], p[5], p[4] + s * 4, p[5] + 11, w=3)
    box(b, 74, 176, 88, 38, '#2f403b'); b.r(A[1], 80, 186, 76, 3); b.r(A[3], 80, 186, 30, 1); b.p(G[0], 40, 178, 46, 160, 176, 160, 206, 138, 212, 146, 184, 178); b.p('#4b635b', 44, 176, 49, 163, 177, 163, 206, 142, 208, 146, 182, 176); b.l('#cfe0d4', 49, 163, 177, 163, 206, 142); [b.r('#59443a', x, 158, 7, 20) or b.r('#c79d5a', x + 1, 165, 5, 4) for x in (66, 104, 146)]
    b.p(F[2], 86, 162, 100, 162, 98, 176, 92, 190, 90, 176); return im
put('implant_0', implant(0)); put('implant_1', implant(1))
def power(i):
    im, b = new(92, 118); box(b, 0, 70, 92, 48, '#2f403b'); box(b, 8, 0, 76, 12, '#43584f'); b.r(G[0], 16, 12, 60, 58); [b.r(A[0], 20 + k * 19, 12, 15, 58) or b.r(A[1], 23 + k * 19, 12, 9, 58) or b.r(A[3], 26 + k * 19, 12, 2, 58) or b.r(A[4], 24 + k * 19, 14 + (i * 14 + k * 20) % 50, 7, 6) for k in range(3)]; [b.r(G[0], 14, y, 64, 5) or b.r('#8fae9f', 15, y + 1, 62, 1) for y in (28, 50)]; screen(b, 8, 78, 44, 32, 1, R); [b.r(c, 60 + k % 3 * 9, 82 + k // 3 * 9, 6, 5) for k, c in enumerate((A[2], R_[2], A[2], G[7], A[2], G[7]))]; return im
for i in range(3): put(f'power_{i}', power(i))


# ================================================================== tanks
def sleeper(w, h):
    """Somebody asleep in the fluid, seen from the side: head sunk, knees drawn up, one arm grown too long. Soft outline, one tone and a rim."""
    from PIL import ImageDraw, ImageFilter
    k = 6; s = h / 100 * k; m = Image.new('L', (w * k, h * k)); d = ImageDraw.Draw(m); cx, cy = w * k * .5, h * k * .5
    def limb(*p):
        for (x, y, r), (u, v, q) in zip(p, p[1:]):
            for i in range(25): t = i / 24; a, b_, e = cx + (x + (u - x) * t) * s, cy + (y + (v - y) * t) * s, (r + (q - r) * t) * s; d.ellipse((a - e, b_ - e, a + e, b_ + e), 255)
    limb((5, -30, 6.6), (3, -27, 6.2)); limb((3, -24, 3.2), (-2, -19, 4.4)); limb((-2, -18, 6.2), (-5, -8, 7), (-4, 2, 6), (-3, 9, 7))      # head, neck, bent back, hips
    limb((-2, 9, 6), (10, 8, 5), (13, 10, 4.4)); limb((13, 10, 4.2), (8, 24, 3.2), (6, 32, 2.4)); limb((6, 32, 2.4), (11, 35, 1.7))      # thigh, shin, foot
    limb((-3, 11, 5.4), (7, 15, 4.6), (4, 29, 3), (1, 37, 2.2), (6, 41, 1.6))
    limb((-2, -17, 4), (5, -8, 3), (13, -3, 2.4), (10, 1, 2)); limb((-4, -16, 4.4), (-11, -2, 3.4), (-14, 16, 3.6), (-12, 27, 3.8)); [limb((-12, 28, 1.9), (-14 + q * 3, 38 - abs(q) * 2, .8)) for q in (-1, 0, 1, 2)]  # arms
    m = m.filter(ImageFilter.GaussianBlur(s * .7)).resize((w, h), Image.LANCZOS).point(lambda v: 255 if v > 118 else 0); o = Image.new('RGBA', (w, h)); a = np.array(m) > 0
    px = np.zeros((h, w, 4), np.uint8); px[a] = rgb('#0d2817'); up = a & ~np.roll(a, 1, 0); px[up] = rgb(mix('#0d2817', Q[4], .45)); left = a & ~np.roll(a, 1, 1); px[left] = rgb(mix('#0d2817', Q[4], .25)); o = Image.fromarray(px, 'RGBA')
    b = Pen(o); [b.l('#173c22', w * .5 + q * h * .02, h * .36, w * .5 + q * h * .07, 0) for q in (-1, 1)]; return o


def tank(w, h, kind, seed=0):
    """0 empty of life, 1 somebody asleep in it, 2 broken, 3 overgrown."""
    q = Random(seed); im, b = new(w + 16, h); X = 8; top, foot = max(16, h // 9), max(20, h // 7); gh = h - top - foot
    box(b, 2, 0, w + 12, top, '#3a4d46'); b.r(G[0], X + w // 2 - 7, 2, 14, 5); b.r(R_[2] if kind > 1 else Q[4], X + w // 2 - 5, 3, 10, 2); box(b, 0, h - foot, w + 16, foot, '#33463f'); [b.r(q.choice([Q[3], Q[4], R_[1], G[7]]), 8 + k * 8, h - foot + 7, 5, 3) for k in range((w + 4) // 8)]; b.r(G[8], X + w // 2 - 10, h - 12, 20, 8); stencil(b, f'{q.randrange(10, 60)}', X + w // 2 - 7, h - 11, G[2], 1)
    y0 = top; b.r(G[0], X - 2, y0, w + 4, gh)
    if kind == 2:
        b.r('#0b1412', X, y0, w, gh); n = 12
        for i in range(n):  # teeth of glass, a puddle left in it
            a = i * w / n; b.p('#9cc4b870', X + a, y0 + gh, X + a + w / n, y0 + gh, X + a + q.uniform(0, w / n), y0 + gh - q.uniform(.1, .42) * gh); b.p('#9cc4b870', X + a, y0, X + a + w / n, y0, X + a + q.uniform(0, w / n), y0 + q.uniform(.04, .2) * gh)
        b.r(Q[2], X, y0 + gh - 9, w, 9); b.r(Q[4], X, y0 + gh - 9, w, 1); [b.l('#22302f', X + w * .3 + k * w * .2, y0, X + w * .34 + k * w * .16, y0 + gh * .5 + k * 8, w=3) or b.l('#5a706c', X + w * .3 + k * w * .2 - 1, y0, X + w * .34 + k * w * .16 - 1, y0 + gh * .5 + k * 8) for k in range(3)]; return im
    for i in range(8): b.r(mix(Q[1], Q[3], max(0, (i - 1) / 8)), X, y0 + gh * i / 8, w, gh / 8 + 1)
    glow(im, X + w / 2, y0 + gh, w * .62, Q[4], 90, 6)
    if kind == 1:
        im.alpha_composite(sleeper(w, gh), (X, y0))
    if kind == 3:
        m = blobs_mask(64 * (w // 64 + 1), 64 * (gh // 64 + 1), [(w * .5, gh * .72, w * .5, gh * .3), (w * .35, gh * .4, w * .3, gh * .26), (w * .66, gh * .2, w * .22, gh * .16)], seed); f = folds(m.shape[1], m.shape[0], seed, [mix(c, Q[2], .34) for c in F], 32, 4, m).crop((0, 0, w, gh)); im.alpha_composite(f, (X, y0))
    b = Pen(im); b.r(Q[5] + '70', X + 3, y0 + 3, 3, gh - 8); b.r(Q[5] + '40', X + 9, y0 + 3, 2, gh - 8); b.r(Q[4] + '50', X + w - 6, y0 + 3, 2, gh - 8); [b.r(G[0], 2, y, w + 12, 5) or b.r('#5d786d', 3, y + 1, w + 10, 2) for y in ((y0 + gh // 2,) if h > 200 else ())]; return im
for k in range(4): put(f'tank_{k}', tank(56, 138, k, 60 + k)); put(f'bigTank_{k}', tank(112, 278, k, 70 + k))
for i, r in enumerate((3, 2, 1)): im, b = new(r * 2 + 1, r * 2 + 1); ell(b, None, r, r, r, None, Q[5]); put(f'bubble_{i}', im)


# ================================================================== living things
def mound(w, h, seed, kind='floor'):
    """Tissue spread on a floor, hanging from a ceiling, climbing a wall."""
    WW, HH = 64 * (w // 64 + 1), 64 * (h // 64 + 1); q = Random(seed); bl = []
    for i in range(6): t = (i + .5) / 6; bl.append((w * t, h * 1.02, w * .16, h * (.35 + .55 * sin(t * pi) * q.uniform(.6, 1.1))))
    m = blobs_mask(WW, HH, bl, seed, (False, False), .3); m[h:] = 0; im = folds(WW, HH, seed, F, 32, 4.4, m, None, .04).crop((0, 0, w, h)); b = Pen(im)
    for _ in range(max(2, w // 34)): x, y = q.uniform(.15, .85) * w, q.uniform(.55, .85) * h; r = q.uniform(3, 6); ell(b, F[0], x, y, r + 1); ell(b, F[5], x, y, r); ell(b, F[6], x - 1, y - 1, r * .4)
    if kind != 'floor': im = im.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    b = Pen(im)
    if kind == 'ceil': [b.l(F[3], x, h * .5, x + q.uniform(-3, 3), h * q.uniform(.7, 1), w=2) for x in range(12, w - 8, 14)]
    return im
for i, (w, h) in enumerate(((150, 44), (104, 60), (196, 54))): put(f'mound_{i}', mound(w, h, 120 + i)); put(f'drape_{i}', mound(w, h + 16, 130 + i, 'ceil'))
for i in range(2): put(f'wallFlesh_{i}', mound(150, 46, 140 + i).rotate(-90, expand=True))
def pod(i):
    q = Random(4); s = 1 + .05 * sin(i / 4 * 2 * pi); im, b = new(56, 74); 
    for a in (.6, 1.2, 2, 2.6): vein(b, q, 28, 60, a, 26, 3, F[3], F[5], F[0], 0)
    ell(b, F[0], 28, 40, 21 * s + 1, 31 * s + 1); ell(b, F[3], 28, 40, 21 * s, 31 * s); ell(b, F[4], 27, 38, 18 * s, 27 * s); ell(b, '#7a4a34', 29, 42, 14 * s, 20 * s); ell(b, '#c0854c', 29, 44, 10 * s, 14 * s); ell(b, '#6a3426', 30, 45, 5, 9); ell(b, '#6a3426', 28, 36, 4, 4)
    for x in (12, 20, 38, 45): b.l(F[2], x, 20 + abs(x - 28) * .4, x + (28 - x) * .16, 40, x, 62)
    b.r(F[6], 16, 20, 3, 8); b.r('#fff0e0', 17, 21, 1, 4); return im
for i in range(4): put(f'pod_{i}', pod(i))


# ================================================================== obstacles: cels (명세 8-14)
im = folds(128, 128, 301, F, 64, 5.4); put('fill', im)
def lip():
    """The front of the growing wall: lumps, and teeth of bone that stand out of it. 128 wide, repeats; it grows upwards."""
    q = Random(7); yy, xx = np.mgrid[0:64, 0:128]; e = 24 + 5 * np.sin(xx / 128 * 2 * np.pi * 3) + 3 * np.sin(xx / 128 * 2 * np.pi * 7 + 1); m = np.clip((yy - e) / 14, -1, 1); im = folds(128, 64, 302, F, 32, 4, m); o, b = new(128, 34)
    for i in range(9):
        x = i * 14.2 + 5; h = q.uniform(13, 21); y = 24 + 5 * sin(x / 128 * 2 * pi * 3) + 3 * sin(x / 128 * 2 * pi * 7 + 1) + 6; b.p(G[0], x - 5, y + 1, x + q.uniform(-2, 2), y - h - 2, x + 5, y + 1); b.p(B[2], x - 4, y, x, y - h, x + 4, y); b.p(B[1], x, y, x, y - h, x + 4, y); b.l(B[4], x - 1, y - h + 3, x - 2, y - 4)
    o.alpha_composite(im.crop((0, 0, 128, 34))); return o
put('lip', lip())
def seam(i):
    """The crack in a wall it comes out of, seen from in front: 128 long; i = how far it swells before it comes."""
    yy, xx = np.mgrid[0:64, 0:128]; a = 5 + i * 3.2; e = a + 2.2 * np.sin(xx / 128 * 2 * np.pi * 5) + 1.5 * np.sin(xx / 128 * 2 * np.pi * 11); m = np.clip((yy - (30 - e)) / 7, -1, 1); im = folds(128, 64, 303, F, 32, 4, m, None, -.08 * i).crop((0, 0, 128, 30)); b = Pen(im)
    for x in range(8, 128, 24): ell(b, F[0], x, 27 - i, 4, 2 + i * .5); 
    if i: [b.r(F[6], x, 30 - round(a) + 1, 6, 1) for x in range(4, 128, 17)]
    return im
for i in range(4): put(f'seam_{i}', seam(i))


def limb_cel(r, sucker, seed):
    """A ring of a tentacle's body: drawn again and again along its bend."""
    n = r * 2 + 4; im, b = new(n, n); c = n / 2 - .5; ell(b, G[0], c, c, r + 1); ell(b, F[2], c, c, r); ell(b, F[3], c - r * .1, c - r * .14, r * .84); ell(b, F[4], c - r * .2, c - r * .28, r * .6); ell(b, F[5], c - r * .28, c - r * .42, r * .3)
    if sucker: ell(b, F[0], c + r * .2, c + r * .55, r * .36); ell(b, '#c98a78', c + r * .2, c + r * .5, r * .24)
    return im
for r in range(3, 12): put(f'ring_{r}', limb_cel(r, False, r)); put(f'sucker_{r}', limb_cel(r, True, r))
def tip(hot):
    im, b = new(34, 26); b.p(G[0], 2, 5, 12, 3, 33, 13, 12, 23, 2, 21); b.p(B[1], 4, 7, 12, 5, 30, 13, 12, 21, 4, 19); b.p(B[2] if not hot else '#ffd0b0', 4, 7, 12, 5, 30, 13, 8, 13); b.l(B[4], 10, 7, 26, 12); [b.p(G[0], x, y0, x - 7, y1, x + 4, y0) or b.l(B[3], x, y0, x - 5, y1) for x, y0, y1 in ((12, 5, 0), (12, 21, 26))]; ell(b, F[3], 6, 13, 6, 7); ell(b, F[4], 5, 11, 4, 4); return im
put('tip_0', tip(0)); put('tip_1', tip(1))
def socket(i):
    """Where a tentacle lives, seen from in front, its lips towards +y (the free side is below)."""
    yy, xx = np.mgrid[0:64, 0:64]; d = np.sqrt(((xx - 32) / 26) ** 2 + (yy / (17 + i * 2)) ** 2); im = folds(64, 64, 305, F, 32, 4, np.clip(1 - d, -1, 1) * 2.2).crop((0, 0, 64, 24 + i * 2)); b = Pen(im); o = 6 + i * 3; ell(b, F[0], 32, 7, o + 3, 6 + i); ell(b, '#0a0305', 32, 7, o, 4 + i); [b.p(B[3], 32 + s * (o + 1), 4, 32 + s * (o - 4), 13 + i, 32 + s * (o + 4), 11) for s in (-1, 1)]; return im
for i in range(3): put(f'socket_{i}', socket(i))


def gland(i):
    """A secretion organ hanging down (free side below), filling up."""
    k = (0, .35, .7, 1)[i]; w = 58; im = folds(64, 64, 306, F, 32, 4, np.clip(1 - np.sqrt(((np.mgrid[0:64, 0:64][1] - 32) / 28) ** 2 + (np.mgrid[0:64, 0:64][0] / 20) ** 2), -1, 1) * 2.2); b = Pen(im); r = 12 + k * 7; cy = 14 + k * 4
    ell(b, F[0], 32, cy, r + 2, r * 1.05 + 2); ell(b, Q[1], 32, cy, r + 1, r * 1.05 + 1); ell(b, Q[2], 32, cy, r, r); ell(b, Q[3], 31, cy + 1, r * (.6 + k * .24)); ell(b, Q[4], 31, cy + 2, r * (.24 + k * .4)); ell(b, Q[5], 31, cy + 3, r * (.05 + k * .3))
    for a in (.4, 1.3, 2.4, 3.6, 4.6, 5.6): b.l(F[3], 32 + cos(a) * r, cy + sin(a) * r, 32 + cos(a + .3) * r * .66, cy + sin(a + .3) * r * .66, w=2)
    b.r('#f4ffd8', 32 - r * .5, cy - r * .5, 4, 2); ell(b, F[0], 32, cy + r, 6, 4); ell(b, F[4] if k < 1 else F[6], 32, cy + r, 5, 3); ell(b, Q[4], 32, cy + r, 2 + k, 1 + k); return im
for i in range(4): put(f'gland_{i}', gland(i))
for i in range(2):
    im, b = new(26, 18); b.p(Q[1], 0, 9, 12, 3 + i, 20, 1, 25, 9, 20, 17, 12, 15 - i); b.p(Q[3], 3, 9, 13, 5, 20, 3, 23, 9, 20, 15, 13, 13); ell(b, Q[4], 17, 9, 5); ell(b, Q[5], 18, 7, 2); b.r(Q[2], 2 + i * 3, 4 + i * 8, 3, 2); put(f'acid_{i}', im)
def patch(i):
    q = Random(50 + i); im, b = new(64, 16)
    for x in range(64): e = 4 + 2.4 * sin(x * .32 + i) + 1.4 * sin(x * .9 + i * 2); k = min(1, min(x, 63 - x) / 8); h = max(1, e * k); b.r(Q[1], x, 15 - h, 1, h + 1); b.r(Q[3], x, 16 - h, 1, h); b.r(Q[4], x, 16 - h, 1, 2); 
    for _ in range(4): x = q.randrange(8, 56); r = q.choice((1, 2, 2)); ell(b, Q[4], x, 9 - r, r + 1); ell(b, Q[5], x, 8 - r, max(0, r - 1))
    return im
for i in range(4): put(f'patch_{i}', patch(i))


def pulse(w, i):
    """A platform of tissue: whole 0-3 (it beats), stirring 4-6 (it cramps, veins stand out)."""
    st = max(0, i - 3); q = Random(w); yy, xx = np.mgrid[0:64, 0:128]; b_ = .7 * sin(i / 4 * 2 * pi) if i < 4 else 0; hw = w / 2 - 1; d = np.abs(xx - 64) / hw; under = (15 + b_ * 1.5 - st * 2.4) * np.sqrt(np.clip(1 - d ** 2.6, 0, 1)) + 2 + st * 1.3 * np.sin(xx * .7); m = np.where((yy >= 10) & (yy <= 10 + under) & (d < 1), np.minimum((yy - 9) / 5, (10 + under - yy + 1) / 6), -1.0)
    im = folds(128, 64, 310 + w, [mix(c, '#ff6a50', .1 * st) for c in F], 32, 4.6, np.clip(m, -1, 1), None, -.06 * st).crop((64 - w // 2 - 2, 4, 64 + w // 2 + 2, 40)); b = Pen(im); b.r(F[0], 4, 5, w - 4, 1); b.r('#e8a48e' if not st else '#ffd8b8', 5, 6, w - 6, 2); b.r(F[5], 4, 8, w - 4, 1)
    for x in range(10, w - 6, 13): b.l(F[3] if not st else '#d8584a', x, 22 - st * 2, x + q.randrange(-3, 4), 27 - st + q.randrange(0, 5), w=2)
    if st: [b.l('#ff9a7a', x, 10, x + 3, 13, x + 1, 17) for x in range(9 + st, w - 4, 11)]
    return im
for w in (48, 64, 80):
    for i in range(7): put(f'pulse{w}_{i}', pulse(w, i))


def core(i):
    """A knot of living tissue with something bright in it, sitting on a surface above it (free side below). 4: dead."""
    s = (0, .6, 1, .6, -1)[i]; yy, xx = np.mgrid[0:64, 0:64]; m = np.clip(1.1 - np.sqrt(((xx - 32) / 27) ** 2 + ((yy - 14) / 27) ** 2), -1, 1) * 2; r = [mix(c, '#101010', .5) for c in F] if s < 0 else F; im = folds(64, 64, 315, r, 32, 4.4, m); b = Pen(im)
    for a in (.2, .9, 1.57, 2.2, 2.9): vein(b, Random(int(a * 10)), 32 + cos(a) * 18, 14 + sin(a) * 18, a, 14, 3, r[4], r[6], G[0], 0)
    if s < 0: ell(b, G[0], 32, 18, 13, 11); ell(b, '#2a1218', 32, 19, 10, 8); [b.p(r[3], 32 + k * 10, 8, 32 + k * 6, 24, 32 + k * 13, 20) for k in (-1, 1)]; return im
    ell(b, G[0], 32, 16, 15); ell(b, F[2], 32, 16, 14); ell(b, '#b03a2a', 32, 16, 10.5 + s); ell(b, '#ff7a3a', 32, 16, 8 + s); ell(b, '#ffd27a', 32, 17, 5 + s); ell(b, '#fff6d8', 32, 17, 2.4 + s * .7); [b.l(F[3], 32 + cos(a) * 14, 16 + sin(a) * 14, 32 + cos(a + .2) * 9, 16 + sin(a + .2) * 9, w=2) for a in (0, .9, 2, 3.1, 4.2, 5.3)]; b.r('#fff6d8', 24, 8, 4, 2); return im
for i in range(5): put(f'core_{i}', core(i))
def membrane(i):
    """What hangs in a passage: strands drawn tight, thin skin between them. 32 wide, 64 tall, repeats downwards."""
    q = Random(320); yy, xx = np.mgrid[0:64, 0:32]; w = 12 + 2.5 * np.sin(yy / 64 * 2 * np.pi * 2 + i * 1.57) + np.sin(yy / 64 * 2 * np.pi * 5); im = folds(32, 64, 321, F, 32, 5, np.clip((w - np.abs(xx - 15.5)) / 7, -1, 1)); b = Pen(im)
    for y in range(4, 64, 16): b.l(F[5], 5, y, 15, y + 5, 26, y + 1); b.l(F[0], 5, y + 1, 15, y + 6, 26, y + 2)
    for y in (12, 44): ell(b, F[0], 16, y, 5, 7); ell(b, '#a8483c', 16, y, 4, 6); ell(b, '#ffb07a', 15, y - 1, 1.5, 2.5)
    return im
for i in range(4): put(f'membrane_{i}', membrane(i))


# ================================================================== doors
def cell_door(h=112):
    """An iron door from its narrow side: 16 wide; the number is written by the game."""
    im, b = new(24, h); b.r(G[0], 2, 0, 20, h); b.r('#4b635b', 4, 1, 16, h - 2); b.r('#a6beaf', 4, 1, 2, h - 2); b.r('#2f403b', 14, 1, 6, h - 2); [b.r(G[0], 2, y, 20, 5) or b.r('#8fae9f', 3, y + 1, 18, 1) for y in (6, h // 2 - 2, h - 12)]; [b.r('#cfe0d4', 11, y + 2, 2, 1) for y in (6, h // 2 - 2, h - 12)]; b.r(G[0], 7, 20, 9, 14); b.r('#0a1614', 8, 21, 7, 12); hazard(b, 5, h - 30, 14, 12, 8, '#7a6a26', G[0]); return im
put('cellDoor', cell_door())
def hatch(w):
    im, b = new(w, 20); b.r(G[0], 0, 2, w, 16); b.r('#4b635b', 1, 3, w - 2, 14); b.r('#a6beaf', 1, 3, w - 2, 1); b.r('#2f403b', 1, 12, w - 2, 5); hazard(b, 6, 13, w - 12, 3, 8, '#7a6a26', G[0]); b.r(G[0], w // 2 - 1, 2, 2, 16); [b.r('#cfe0d4', x, 6, 2, 2) for x in (4, w - 6)]; return im
put('hatch64', hatch(64)); put('hatch160', hatch(160))
def bulkhead(w, h):
    im, b = new(w, h); b.r(G[0], 0, 0, w, h); b.r('#33463f', 2, 2, w - 4, h - 4); b.r('#a6beaf', 2, 2, 2, h - 4); b.r('#22302d', w - 8, 2, 6, h - 4); hazard(b, 5, h // 2 - 14, w - 13, 28, 14, '#7a6a26', G[0]); [b.r(G[0], 2, y, w - 4, 4) or b.r('#7f9c90', 3, y + 4, w - 6, 1) for y in range(16, h - 8, 34)]; return im
put('door32', bulkhead(32, 192))
def last_door():
    """The door of the final laboratory: 3 x 12 tiles of steel, drawn with its frame."""
    im, b = new(96, 232); b.p(G[0], 0, 232, 0, 22, 18, 0, 78, 0, 96, 22, 96, 232); b.p('#2a3a36', 3, 232, 3, 24, 19, 3, 77, 3, 93, 24, 93, 232); b.l('#a6beaf', 3, 232, 3, 24, 19, 3, 77, 3); b.r(G[0], 20, 34, 56, 198); b.r('#3f554d', 22, 36, 52, 196); b.r('#a6beaf', 22, 36, 2, 196); b.r('#26342f', 64, 36, 10, 196)
    for y in (52, 100, 148, 196): b.r(G[0], 20, y, 56, 14); b.r('#6d8a7e', 21, y + 1, 54, 11); b.r('#dcebe1', 21, y + 1, 54, 1); [ell(b, G[0], x, y + 7, 4) or ell(b, '#cfe0d4', x, y + 7, 2) for x in (30, 48, 66)]
    b.r(G[0], 34, 118, 28, 26); b.r(R_[0], 36, 120, 24, 22); ell(b, R_[1], 48, 131, 9); ell(b, R_[2], 48, 131, 6); ell(b, R_[3], 47, 130, 2); hazard(b, 22, 222, 52, 10, 16, '#a3872e', G[0]); [b.r(G[0], x, 40 + k * 26, 10, 16) or b.r('#56706a', x + 1, 41 + k * 26, 8, 14) or b.r(R_[2], x + 3, 45 + k * 26, 4, 3) for x in (6, 80) for k in range(7)]; b.r(G[0], 24, 8, 48, 18); stencil(b, 'LAB-0', 28, 12, R_[2], 2); return im
put('lastDoor', last_door())


def big_window():
    """The observation window before the last door: a part of the laboratory, the implant frames, somebody in a white coat with her back to it."""
    w, h = 400, 136; im, b = new(w, h, '#0c1514'); bands(im, 6, h - 6, ['#16302c', '#1d3f39', '#28524a', '#336459', '#28524a', '#1b3630'], 6, w - 6); b = Pen(im); q = Random(12)
    for x in range(20, w, 62): b.r('#1a3631', x, 8, 3, h - 16); b.r('#3f7468', x + 14, 14, 30, 3); b.r(L[2], x + 14, 15, 30, 1)
    for x in (30, 300): tank(56, 0, 0) if False else None
    for x, k in ((22, 1), (330, 3)): t = tank(40, 100, k, 80 + k); im.alpha_composite(Image.blend(t, Image.new('RGBA', t.size, (0, 0, 0, 0)), .0), (x, 28))
    d = implant(1).resize((177, 160), Image.Resampling.NEAREST).crop((0, 34, 177, 160)); a = canvas(w, h); a.paste(d, (112, 6)); veil = Image.new('RGBA', (w, h), rgb('#28524a', 90)); im.alpha_composite(a); im.alpha_composite(Image.composite(veil, canvas(w, h), a.getchannel('A'))); b = Pen(im)
    b.r('#12201d', 6, h - 22, w - 12, 16); b.r('#4b8074', 6, h - 22, w - 12, 1)
    x, y = 292, h - 10  # she stands and looks at it
    b.p('#0b1110', x - 16, y, x - 13, y - 34, x - 15, y - 38, x - 13, y - 62, x - 5, y - 67, x + 5, y - 67, x + 13, y - 62, x + 15, y - 38, x + 13, y - 34, x + 16, y)
    b.p('#c3d3cb', x - 14, y, x - 11, y - 34, x - 13, y - 39, x - 11, y - 60, x - 4, y - 65, x + 4, y - 65, x + 11, y - 60, x + 13, y - 39, x + 11, y - 34, x + 14, y); b.p('#8ea69b', x + 3, y, x + 3, y - 62, x + 11, y - 60, x + 13, y - 39, x + 11, y - 34, x + 14, y); b.l('#4f6a60', x, y, x, y - 30); b.l('#4f6a60', x - 9, y - 56, x - 8, y - 36); b.l('#4f6a60', x + 9, y - 56, x + 8, y - 36); b.l('#eef8f2', x - 13, y - 2, x - 10, y - 34); b.l('#eef8f2', x - 12, y - 42, x - 10, y - 59)
    b.p('#0b1110', x - 9, y - 70, x - 8, y - 80, x - 3, y - 86, x + 4, y - 86, x + 9, y - 79, x + 10, y - 68, x + 13, y - 56, x + 9, y - 52, x + 6, y - 58, x + 3, y - 49, x - 1, y - 57, x - 4, y - 50, x - 7, y - 58, x - 12, y - 54, x - 12, y - 62); b.l('#3d504b', x - 5, y - 81, x - 7, y - 64); b.l('#3d504b', x + 1, y - 84, x + 5, y - 66)
    b.r(G[0], 0, 0, w, 6); b.r(G[0], 0, h - 6, w, 6); b.r(G[0], 0, 0, 6, h); b.r(G[0], w - 6, 0, 6, h); b.r('#56706a', 1, 1, w - 2, 3); b.r('#a6beaf', 1, 1, w - 2, 1); b.r('#40554e', 1, h - 5, w - 2, 4); b.r('#40554e', 1, 3, 4, h - 6); b.r('#40554e', w - 5, 3, 4, h - 6)
    for x in (133, 266): b.r(G[0], x - 4, 4, 9, h - 8); b.r('#40554e', x - 3, 4, 7, h - 8); b.r('#a6beaf', x - 3, 4, 1, h - 8)
    lay = canvas(w, h); d = Pen(lay)
    for x in (30, 160, 300): d.p(L[1] + '26', x, h - 6, x + 70, 5, x + 96, 5, x + 26, h - 6)
    im.alpha_composite(lay); return im
put('bigWindow', big_window())
def recorder():
    """The device a record lies on."""
    im, b = new(34, 46); b.r(G[0], 14, 18, 6, 22); b.r('#56706a', 15, 18, 3, 22); b.p(G[0], 5, 46, 10, 38, 24, 38, 29, 46); b.p('#43584f', 7, 45, 11, 39, 23, 39, 27, 45); b.p(G[0], 1, 18, 5, 3, 31, 3, 33, 18); b.p('#33463f', 3, 17, 6, 5, 30, 5, 31, 17); b.p('#dcebe1', 8, 15, 10, 6, 26, 6, 27, 15); [b.r(G[5], 11, 8 + k * 2, 13 - k * 2, 1) for k in range(3)]; b.r(R_[2], 21, 12, 3, 2); return im
put('recordStand', recorder())

W0 = 1024; order = sorted(sprites, key=lambda n: (-sprites[n].height, -sprites[n].width, n)); x = y = row = 0; at = {}
for n in order:
    w, h = sprites[n].size
    if x + w > W0: x, y, row = 0, y + row + 1, 0
    at[n] = [x, y, w, h]; x, row = x + w + 1, max(row, h)
im = canvas(W0, y + row)
for n, (x, y, w, h) in at.items(): im.paste(sprites[n], (x, y))
save(im, 'bl_props.png')
(OUT / 'biolab_props.json').write_text(json.dumps({'src': 'bl_props.png', 'at': {n: at[n] for n in sorted(at)}}, separators=(',', ':')).replace('],', '],\n') + '\n')
print(len(at), 'sprites', im.size)
