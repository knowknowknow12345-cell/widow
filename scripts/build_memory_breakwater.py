"""MEMORY 02 — 바닷가 방파제, at sunset. The sea between the far shore and the mole is drawn live (MemoryRenderer).

    python3 scripts/build_memory_breakwater.py [previewDir]
"""
import sys
from memory_pixels import *

W, HOR, TOP = 1720, 196, 292           # horizon; upper edge of the walk
P = Place('breakwater', W)
CON = ['#23263a', '#3d4055', '#5d6072', '#8d8788', '#d9a98c']     # concrete: ink, shade, body, lit, sun


def sky():
    w = P.width(.04)
    im = vertical(w, HOR + 6, ['#232149', '#342a5c', '#51336d', '#7d4177', '#ad5274', '#d86c66', '#f28d5c', '#ffb768', '#ffdc94'], .015, 4)
    for r, a in ((150, 14), (96, 20), (58, 34), (34, 60)): glow(im, 470, 172, r, '#ffd08a', a, 4)
    b = Pen(im, 0, 0)
    b.draw.ellipse((452, 154, 488, 190), rgb('#ffe9b4')); b.draw.ellipse((455, 157, 485, 187), rgb('#fff8dc'))
    for i, y in enumerate((178, 182, 185)): b.r('#ffcf86', 450 + i * 3, y, 40 - i * 6, 1)
    r = Random(5)
    for i in range(46):                                         # thin high streaks
        y = r.randrange(26, 150); x = r.randrange(-40, w); n = r.randrange(30, 120)
        c = '#8f4c7c' if y < 70 else '#e98a72' if y < 118 else '#ffc98a'
        for k in range(n):
            if r.random() < sin(k / n * pi) * .9: b.r(c, x + k, y + (k // 22), 1, 1)
    return im


def cloud(w, h, seed, cover, stops):
    return clouds(w, h, seed, cover, stops, 150, 22, (0, 1))


def far():
    f = .14; w = P.width(f)
    im, b = new(w, HOR + 2)
    a = 150 + wave1(w, 3, 130, 4) * 12 + np.linspace(6, 60, w); a = np.where(np.arange(w) > 560, 999, a)          # hills behind the port
    im.alpha_composite(masked(vertical(w, HOR + 2, ['#6d4576', '#6d4576', '#7a4a78', '#a0607a']), below(a, HOR + 2)))
    a = 174 + wave1(w, 8, 70, 4) * 8 + np.linspace(-4, 30, w); a = np.where(np.arange(w) > 470, 999, a)
    im.alpha_composite(masked(vertical(w, HOR + 2, ['#4a3462', '#4a3462', '#57396a', '#71456e']), below(a, HOR + 2)))
    r = Random(12)                                              # houses of the port
    x = 96
    while x < 372:
        ww, hh = r.randrange(9, 20), r.randrange(8, 20) if x > 140 else r.randrange(6, 12)
        c = r.choice(['#3a2b52', '#432f58', '#4d345e']); y = HOR - 4 - hh
        b.r(c, x, y, ww, hh + 4); b.r('#c8746c', x + ww - 1, y, 1, hh)      # the sun's side
        if r.random() < .55: b.p('#2f2346', x - 1, y, x + ww // 2, y - 5, x + ww, y)
        else: b.r('#2f2346', x + 2, y - 3, 4, 3)
        for k in range(ww * hh // 26): b.r(r.choice(['#ffd98a', '#ffb765', '#8b5a74']), x + 2 + r.randrange(0, ww - 3), y + 3 + r.randrange(0, hh - 3) // 3 * 3, 1, 2)
        x += ww + r.randrange(-1, 4)
    for x in (150, 236, 318):                                    # cranes and masts of the small port
        b.l('#2c2142', x, HOR - 4, x, HOR - 38); b.l('#2c2142', x, HOR - 36, x + 16, HOR - 28); b.l('#2c2142', x + 16, HOR - 28, x + 16, HOR - 16); b.r('#ff6a5a', x, HOR - 39, 1, 1)
    b.r('#2b2040', 88, HOR - 4, 300, 5); b.r('#d98a70', 88, HOR - 4, 300, 1)
    for x in range(92, 386, 9): b.r('#1f1832', x, HOR - 3, 2, 4)
    for x, y in ((120, 0), (186, 1), (262, 0), (344, 1)):        # boats tied up
        b.p('#241b38', x, HOR - 3 + y, x + 16, HOR - 3 + y, x + 13, HOR + 1 + y, x + 3, HOR + 1 + y); b.l('#241b38', x + 7, HOR - 3, x + 7, HOR - 15); b.l('#8d5f78', x + 7, HOR - 14, x + 13, HOR - 5)
    b.p('#3a2b52', 610, HOR + 1, 626, HOR - 7, 672, HOR - 9, 700, HOR + 1); b.l('#c8746c', 626, HOR - 7, 672, HOR - 9)   # islet of the lighthouse
    b.p('#e9d6cf', 643, HOR - 8, 645, HOR - 42, 653, HOR - 42, 655, HOR - 8); b.p('#a87f92', 643, HOR - 8, 645, HOR - 42, 647, HOR - 42, 647, HOR - 8)
    for y in (16, 28): b.r('#c8505a', 644, HOR - y - 6, 11, 5); b.r('#8a3a58', 644, HOR - y - 6, 3, 5)
    b.r('#2f2346', 642, HOR - 44, 14, 2); b.r('#ffe9a8', 645, HOR - 49, 8, 5); b.p('#2f2346', 643, HOR - 49, 649, HOR - 54, 655, HOR - 49)
    return im


def sea():
    im = vertical(VW, VH - HOR, ['#ffc98a', '#e08d76', '#a5607e', '#6a4c84', '#40457e', '#2b3a70', '#203061', '#192752', '#142046'], .02, 2)
    return im


def boat(s):
    im, b = new(58, 44) if s else new(34, 26)
    if s:
        b.l('#2c2142', 24, 26, 24, 2); b.l('#2c2142', 24, 6, 44, 24); b.l('#6b4668', 24, 4, 8, 26); b.r('#ff7a5e', 23, 1, 2, 2)
        b.r('#4a3560', 14, 16, 16, 12); b.r('#d98a70', 29, 16, 1, 12); b.r('#ffd98a', 17, 19, 4, 3); b.r('#ffd98a', 23, 19, 4, 3); b.r('#352648', 12, 14, 20, 2)
        b.p('#2a1f3e', 2, 26, 56, 24, 50, 37, 9, 37); b.p('#7a4a68', 2, 26, 56, 24, 55, 27, 3, 29); b.r('#c8505a', 8, 34, 43, 2)
    else:
        b.l('#2c2142', 14, 15, 14, 2); b.l('#6b4668', 14, 3, 25, 15); b.r('#4a3560', 8, 9, 9, 7); b.r('#ffd98a', 10, 11, 2, 2)
        b.p('#2a1f3e', 1, 15, 32, 14, 28, 22, 5, 22); b.l('#c8746c', 1, 15, 32, 14)
    return im


def rail_post(b, x):
    b.r('#1b1d2e', x - 2, TOP - 44, 5, 48); b.r('#7c8094', x - 1, TOP - 43, 3, 46); b.r('#f0b28c', x + 1, TOP - 43, 1, 46); b.r('#4c5064', x - 1, TOP - 43, 1, 46)
    b.r('#1b1d2e', x - 3, TOP - 46, 7, 3); b.r('#c9a598', x - 2, TOP - 45, 5, 1); b.r('#2a2c40', x - 4, TOP + 1, 9, 3)


def main():
    im, b = new(W, VH)
    r = Random(3)
    lit = ['#262a40', '#474a60', '#6d6c7c', '#b28f88']
    for row, (yy, n) in enumerate(((TOP - 8, 30), (TOP + 2, 34))):                 # blocks behind the far half of the mole
        for i in range(n):
            x = 1150 + i * 20 + r.randrange(-5, 6) + row * 10
            if x > W - 10: continue
            t = solid_tetra(r.randrange(19, 25), lit if row else ['#1f2338', '#3a3d55', '#5a5a6e', '#94787e'], r.uniform(0, 2), i)
            im.alpha_composite(t, (x - t.width // 2, yy - t.height // 2 + r.randrange(-5, 6)))
    # railing along the promenade
    for y, h in ((TOP - 42, 4), (TOP - 26, 2), (TOP - 12, 2)):
        b.r('#1b1d2e', 0, y - 1, 1150, h + 2); b.r('#8b8fa3', 0, y, 1150, h); b.r('#f0b28c', 0, y, 1150, 1)
        if h > 2: b.r('#565a70', 0, y + h - 1, 1150, 1)
    for x in range(20, 1151, 48): rail_post(b, x)
    # the walk: upper face, then the wall towards us
    top = vertical(W, 18, ['#c79c8c', '#a48d8c', '#8b8088', '#767383']); im.alpha_composite(top, (0, TOP)); b.r('#edbd98', 0, TOP, W, 1)
    wall = vertical(W, VH - TOP - 18, ['#5a5c70', '#4d5066', '#3f435b', '#31364f', '#252a42']); im.alpha_composite(wall, (0, TOP + 18)); b.r('#20233a', 0, TOP + 18, W, 1); b.r('#8a8390', 0, TOP + 19, W, 1)
    speck(im, CON, 9, .07, (0, TOP, W, VH - TOP))
    for x in range(-20, W, 86):                                   # slabs, with the perspective of the joints
        b.l('#6a6474', x + 10, TOP + 1, x, TOP + 17); b.l('#d8ae96', x + 11, TOP + 1, x + 1, TOP + 17); b.r('#262a40', x, TOP + 19, 1, 50); b.r('#6d6f84', x + 1, TOP + 19, 1, 50)
    for i in range(60):                                           # cracks, stains, weed at the tide line
        x = r.randrange(0, W); y = TOP + 22 + r.randrange(0, 24)
        for k in range(r.randrange(3, 12)): b.r('#343850', x + k, y + r.randrange(-1, 2), 1, 1)
    for i in range(34):
        x = r.randrange(0, W); n = r.randrange(8, 26)
        for k in range(n): b.r(mix('#3d4157', '#262b43', k / n), x, TOP + 20 + k, r.choice([1, 2]), 1)
    for x in range(W):
        n = int(5 + 5 * sin(x * .11) * sin(x * .037 + 1) + r.random() * 4)
        b.r('#1c3a44', x, VH - n, 1, n); b.r('#2e5a58', x, VH - n, 1, 1)
    for x in (610, 1240):                                         # rungs down to the water
        for y in range(TOP + 22, VH, 9): b.r('#171a2b', x - 8, y, 17, 3); b.r('#a06a5a', x - 7, y, 15, 1)
        b.r('#171a2b', x - 8, TOP + 14, 3, 12); b.r('#171a2b', x + 6, TOP + 14, 3, 12)
    for x in range(330, 1100, 260):                              # tyres hung on the wall
        d = b.draw; d.ellipse((x - 11, TOP + 24, x + 11, TOP + 46), rgb('#12131f')); d.ellipse((x - 9, TOP + 26, x + 9, TOP + 44), rgb('#2a2c3c')); d.ellipse((x - 5, TOP + 30, x + 5, TOP + 40), rgb('#12131f')); b.l('#7a6a5a', x, TOP + 18, x, TOP + 26)
    for x in (846, 1330, 1470):                                   # bollards
        b.r('#14162a', x - 8, TOP + 1, 17, 5); b.r('#14162a', x - 6, TOP - 10, 13, 13); b.r('#5a4a5c', x - 5, TOP - 9, 11, 11); b.r('#e0986f', x + 3, TOP - 8, 2, 10); b.r('#14162a', x - 9, TOP - 13, 19, 5); b.r('#7c6470', x - 8, TOP - 12, 17, 3); b.r('#f0b28c', x - 6, TOP - 12, 14, 1)
    # steps and the wall of the seaside road at the beginning
    b.r('#2a2d42', 0, TOP - 74, 34, 78); b.r('#6d6c7c', 0, TOP - 72, 32, 76); b.r('#e0a888', 31, TOP - 72, 2, 76); b.r('#8a8390', 0, TOP - 74, 36, 5); b.r('#f2c09c', 0, TOP - 74, 36, 1)
    speck(im, CON, 4, .08, (0, TOP - 70, 32, 72))
    # sign of the walk
    sx = 112
    b.r('#1b1d2e', sx - 26, TOP - 60, 4, 64); b.r('#1b1d2e', sx + 23, TOP - 60, 4, 64); b.r('#9a7a74', sx - 25, TOP - 60, 1, 62); b.r('#9a7a74', sx + 24, TOP - 60, 1, 62)
    shaded(b, sx - 36, TOP - 88, 73, 38, '#2f5570', .2, 2); b.r('#e9d9c8', sx - 32, TOP - 57, 65, 2)
    b.p('#f6ecdf', sx - 8, TOP - 66, sx + 6, TOP - 66, sx + 6, TOP - 69, sx + 13, TOP - 64, sx + 6, TOP - 59, sx + 6, TOP - 62, sx - 8, TOP - 62)
    # a view point: coin telescope towards the port
    x = 690
    b.r('#1b1d2e', x - 4, TOP - 40, 9, 44); b.r('#5f6f84', x - 3, TOP - 39, 7, 42); b.r('#e8aa86', x + 2, TOP - 39, 1, 42); b.r('#1b1d2e', x - 9, TOP, 19, 5); b.r('#6d7488', x - 8, TOP + 1, 17, 2)
    b.p('#1b1d2e', x - 20, TOP - 60, x + 15, TOP - 52, x + 14, TOP - 38, x - 21, TOP - 44); b.p('#4a708a', x - 18, TOP - 58, x + 13, TOP - 50, x + 12, TOP - 41, x - 19, TOP - 46); b.l('#ffcb9e', x - 18, TOP - 58, x + 13, TOP - 50); b.r('#1b1d2e', x + 13, TOP - 53, 5, 13)
    # beacon at the end
    x = 1682
    b.p('#1b1d2e', x - 17, TOP + 6, x - 11, TOP - 84, x + 12, TOP - 84, x + 18, TOP + 6); b.p('#c9504f', x - 15, TOP + 4, x - 10, TOP - 83, x + 10, TOP - 83, x + 16, TOP + 4)
    b.p('#8a3448', x - 15, TOP + 4, x - 10, TOP - 83, x - 4, TOP - 83, x - 6, TOP + 4); b.p('#ff9a78', x + 7, TOP - 83, x + 10, TOP - 83, x + 16, TOP + 4, x + 12, TOP + 4)
    b.p('#ead9cf', x - 13, TOP - 28, x - 11, TOP - 52, x + 12, TOP - 52, x + 14, TOP - 28); b.p('#a88a94', x - 13, TOP - 28, x - 11, TOP - 52, x - 5, TOP - 52, x - 6, TOP - 28)
    b.r('#1b1d2e', x - 16, TOP - 88, 33, 5); b.r('#8a8390', x - 15, TOP - 87, 31, 1); b.r('#1b1d2e', x - 8, TOP - 102, 17, 14); b.r('#ffdf9a', x - 6, TOP - 100, 13, 11); b.r('#fff6d8', x - 2, TOP - 100, 4, 11); b.p('#1b1d2e', x - 10, TOP - 102, x, TOP - 110, x + 10, TOP - 102); b.r('#2a1e2c', x - 5, TOP - 14, 9, 18); b.r('#5a2a3a', x - 4, TOP - 13, 7, 16)
    return im


def lamp():
    im, b = new(34, 128)
    b.r('#15172a', 14, 14, 5, 112); b.r('#4b4f66', 15, 14, 3, 112); b.r('#f0b28c', 17, 14, 1, 112); b.r('#15172a', 10, 116, 13, 12); b.r('#5a5d74', 11, 117, 11, 10); b.r('#f0b28c', 21, 117, 1, 10); b.r('#15172a', 12, 84, 9, 3)
    b.p('#15172a', 8, 14, 16, 5, 25, 14); b.p('#5a5d74', 11, 13, 16, 7, 22, 13); b.p('#15172a', 9, 14, 24, 14, 21, 30, 12, 30); b.p('#ffd58e', 11, 15, 22, 15, 20, 28, 13, 28); b.p('#fff4cf', 14, 16, 18, 16, 18, 27, 15, 27); b.r('#15172a', 16, 1, 1, 5)
    return im


def chair():
    im, b = new(46, 50)
    b.l('#15172a', 8, 48, 30, 26, w=3); b.l('#15172a', 32, 48, 10, 26, w=3); b.l('#9aa0b0', 8, 48, 30, 26); b.l('#9aa0b0', 32, 48, 10, 26)
    b.p('#15172a', 4, 2, 11, 1, 15, 28, 7, 29); b.p('#2f6a78', 5, 4, 10, 3, 13, 26, 8, 27); b.l('#6fb0ae', 10, 4, 13, 26)
    b.p('#15172a', 7, 25, 35, 23, 38, 30, 9, 32); b.p('#2f6a78', 9, 26, 34, 25, 36, 28, 10, 30); b.l('#ffbf92', 9, 26, 34, 25); b.r('#15172a', 14, 14, 24, 4); b.r('#7a5a48', 15, 15, 22, 2); b.r('#e8aa86', 15, 15, 22, 1)
    return im


def tackle():
    im, b = new(44, 30)
    b.l('#15172a', 13, 6, 16, 1); b.l('#15172a', 16, 1, 29, 1); b.l('#15172a', 29, 1, 32, 6)
    shaded(b, 2, 5, 40, 24, '#b5553c', .22, 2); b.r('#15172a', 3, 14, 38, 2); b.r('#e88a5a', 3, 13, 38, 1); shaded(b, 18, 12, 8, 7, '#d8c49a', .2); b.r('#7a3630', 4, 22, 36, 1)
    return im


def bucket():
    im, b = new(26, 28)
    b.l('#a9b0bd', 3, 8, 13, 1); b.l('#a9b0bd', 13, 1, 23, 8); b.p('#15172a', 1, 7, 24, 7, 21, 27, 4, 27); b.p('#5f7f94', 3, 9, 22, 9, 20, 25, 6, 25); b.p('#8fb0bc', 16, 9, 22, 9, 20, 25, 16, 25); b.r('#23324a', 3, 8, 20, 3); b.r('#ffbf92', 5, 9, 14, 1)
    return im


def holder():
    im, b = new(16, 34); b.l('#15172a', 3, 33, 9, 12, w=3); b.l('#15172a', 14, 33, 9, 12, w=3); b.l('#9aa0b0', 3, 33, 9, 12); b.l('#9aa0b0', 14, 33, 9, 12); b.r('#15172a', 6, 4, 6, 10); b.r('#6d7488', 7, 5, 4, 8)
    return im


def pennant():
    """Six cells: a small flag in the wind."""
    im, b = new(30 * 6, 26)
    for i in range(6):
        q = b.at(i * 30, 0); q.r('#15172a', 2, 0, 2, 26)
        for x in range(24):
            o = sin(i / 6 * 2 * pi - x * .42) * (x / 24) * 3.2; h = 12 - x * .42
            q.r('#e06a5a' if o < 1 else '#a8404e', 4 + x, 3 + o + x * .1, 1, h); q.r('#ffb08a', 4 + x, 3 + o + x * .1, 1, 1)
    return im


def front():
    f = 1.22; w = P.width(f)
    im, b = new(w, 76); r = Random(21); cols = ['#0b0d1c', '#141830', '#1e2340', '#5a3d58']
    for x in range(-20, w + 20, 46):
        if 700 < x < 1130 or (int(x / 46) % 9 == 4): continue
        t = solid_tetra(r.randrange(27, 37), cols, r.uniform(0, 2), x + 99)
        im.alpha_composite(t, (max(0, x), 28 + r.randrange(0, 14) - (8 if x > 1200 else 0)))
    return im


P.layer('sky', sky(), .04)
P.layer('clouds_far', cloud(960, 74, 7, .52, ['#7a4279', '#96507c', '#c8687a', '#f59a74', '#ffcb8e']), .07, 74, drift=1.6)
P.layer('clouds', cloud(1100, 96, 19, .50, ['#4a3069', '#5d3872', '#86497b', '#c4627a', '#ff9e78']), .1, 14, drift=3)
P.layer('far', far(), .14)
P.layer('sea', sea(), 0, HOR)
P.layer('main', main(), 1)
P.layer('front', front(), 1.22, VH - 66, folder='foregrounds', front=True)
P.thing('boat_far', boat(0), 330, HOR + 9, .2, 'sea', bob=1, sail=1.4)
P.thing('boat', boat(1), 560, HOR + 25, .32, 'sea', bob=1.6, sail=-2)
for x in (210, 498, 786, 1074): P.thing('lamp', lamp(), x, TOP + 5, light=[0, -106])
P.thing('chair', chair(), 1548, TOP + 9); P.thing('tackle', tackle(), 1438, TOP + 10); P.thing('bucket', bucket(), 1406, TOP + 8)
P.thing('holder', holder(), 1596, TOP + 8)
P.thing('pennant', pennant(), 1124 + 13, TOP - 44, cell=30, sway=7)
P.label('방파제', 112, TOP - 85, '#f6ecdf', True)
P.extra = dict(horizon=HOR, rod=[1596, TOP - 20])
P.done((1080, 0, (250, 124, 376, 176)), sys.argv[1] if len(sys.argv) > 1 else None, ((0, 0), (420, 0), (1080, 0)))
