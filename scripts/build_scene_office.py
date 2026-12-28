"""밀수업자의 개인 사무실 (STAGE 02 클리어 후 시나리오 명세 7): dark wood, leather, brass and a view of his harbour.

    python3 scripts/build_scene_office.py [preview.png]

Writes assets/scenes/office/*.png (one file per thing) and office.json (where they stand; 624 x 336, the inside
of the room; the floor is its lower edge).
"""
import sys
from scene_pixels import *

W, H, FL = 624, 336, 302                                    # FL: where the wall meets the carpet
S = Scene('office')
GOLD, GOLD2, GOLD3 = '#6b4c1e', '#b88a3a', '#f0cf82'
WOOD, WOOD2 = '#4a2a1e', '#331b16'


def chmark(b, cx, cy, s, sail, wave):
    """The company's mark: a sail over two waves (as on its containers)."""
    b.p(sail, cx - 1 * s, cy - 7 * s, cx - 1 * s, cy + 2 * s, cx - 7 * s, cy + 2 * s)
    b.p(sail, cx + 1 * s, cy - 5 * s, cx + 7 * s, cy + 2 * s, cx + 1 * s, cy + 2 * s)
    for j in (4, 6):
        for i in range(-8 * s, 8 * s): b.r(wave, cx + i, cy + j * s + round(sin(i / s * .9 + j) * .8 * s), 1, max(1, s))


def wall():
    im, b = new(W, H, '#2b1420')
    r = Random(4)
    for y in range(0, 176, 16):                              # damask
        for x in range((y // 16 % 2) * 12, W, 24):
            c = '#36192a'
            b.p(c, x + 6, y, x + 11, y + 6, x + 6, y + 13, x + 1, y + 6); b.p('#2b1420', x + 6, y + 3, x + 8, y + 6, x + 6, y + 9, x + 4, y + 6); b.r('#42203a', x + 6, y + 13, 1, 3)
    wood(im, 0, 178, W, FL - 178, WOOD2, 7)                   # panelling
    for x in range(6, W, 72):
        b.r('#1c0e0d', x, 192, 60, 98); wood(im, x + 2, 194, 56, 94, WOOD, 11 + x); b.r('#6e4430', x + 2, 194, 56, 1); b.r('#6e4430', x + 2, 194, 1, 94); b.r('#22100e', x + 2, 287, 56, 1); b.r('#22100e', x + 57, 194, 1, 94)
        b.r(GOLD, x + 6, 198, 48, 1); b.r(GOLD, x + 6, 283, 48, 1); b.r(GOLD, x + 6, 198, 1, 86); b.r(GOLD, x + 53, 198, 1, 86)
    b.r(INK, 0, 174, W, 8); b.r(GOLD, 0, 175, W, 6); b.r(GOLD3, 0, 175, W, 1); b.r(GOLD2, 0, 177, W, 1)
    b.r('#170b0b', 0, 294, W, 8); b.r('#5a3524', 0, 294, W, 1)
    b.r(INK, 0, 0, W, 16); wood(im, 0, 0, W, 13, WOOD2, 3); b.r(GOLD, 0, 13, W, 2); b.r(GOLD3, 0, 13, W, 1)
    for x in range(0, W, 12): b.r('#1c0e0d', x, 5, 6, 5); b.r('#6e4430', x, 5, 6, 1)
    # 검붉은 카펫, in perspective: border, rows of ornament that get wider towards the front
    b.r('#3f0d18', 0, FL, W, H - FL)
    for y in range(FL, H):
        k = (y - FL) / (H - FL)
        for x in range(0, W):
            u = (x - W / 2) / (1 + k * .55)
            v = (u % 34) - 17
            d = abs(v) + abs((k * 3.0 % 1) - .5) * 26
            if d < 9: im.putpixel((x, y), rgb('#66152a' if d > 4 else '#8a5a2c'))
            elif (x + y) % 5 == 0 and r.random() < .3: im.putpixel((x, y), rgb('#4c111e'))
    b.r(INK, 0, FL, W, 1); b.r(GOLD, 0, FL + 3, W, 1); b.r(GOLD, 0, H - 4, W, 1); b.r('#220710', 0, H - 2, W, 2)
    # light from above and the corners dark
    for x, a in ((312, 34), (120, 20), (500, 20)): cone(im, x, 16, 30, 190, 290, '#ffcf8a', a, 6)
    for i in range(9): over(im, '#0a0410', (0, 0, 10 + i * 8, H), 16); over(im, '#0a0410', (W - 10 - i * 8, 0, 10 + i * 8, H), 16)
    return im


def window():
    w, h = 208, 172
    im, b = new(w, h, INK)
    wood(im, 1, 1, w - 2, h - 2, WOOD, 5); b.r('#7a4e36', 1, 1, w - 2, 1)
    x0, y0, ww, hh = 8, 8, w - 16, h - 18
    v = canvas(ww, hh); bands(v, 0, hh, ['#0a1024', '#0f1a36', '#1a2b4e', '#2c4668', '#24384f'])
    p = Pen(v, 0, 0); r = Random(9)
    for _ in range(46): p.r(r.choice(['#c9d8ea', '#6f86a8', '#8fa4c4']), r.randrange(ww), r.randrange(70), 1, 1)
    glow(v, 150, 24, 22, '#dfe8f4', 60); d = ImageDraw.Draw(v); d.ellipse((143, 17, 157, 31), rgb('#e9eef2')); d.ellipse((140, 15, 152, 27), rgb('#14213f'))
    for x in range(0, ww, 9):                                # the town across the water
        hgt = r.randrange(9, 30); p.r('#111b30', x, 104 - hgt, 9, hgt)
        for _ in range(3): p.r(r.choice(['#e2b45c', '#f3d68e', '#8fb7c4']), x + r.randrange(8), 104 - r.randrange(2, hgt), 1, 1)
    p.r('#0c1a2c', 0, 104, ww, hh - 104)                     # water with the lights in it
    for _ in range(90): y = r.randrange(106, hh - 20); p.r(r.choice(['#1c3850', '#27506a', '#8a6a38', '#c08c42']), r.randrange(ww), y, r.randrange(2, 9), 1)
    for x, s in ((36, 1), (104, -1), (170, 1)):              # gantry cranes
        for q in (0, 16): p.r('#070d1a', x + q, 58, 3, 74)
        p.r('#070d1a', x - 4, 56, 28, 4); p.l('#070d1a', x + 1, 58, x + 18, 92); p.l('#070d1a', x + 18, 58, x + 1, 92)
        p.p('#070d1a', x + 8, 40, x + 11, 40, x + 13, 56, x + 6, 56); p.l('#070d1a', x + 9, 42, x + 9 + s * 38, 57, w=2); p.r('#070d1a', min(x + 9, x + 9 + s * 40), 55, 40, 3)
        p.r('#ff4a4a', x + 9, 38, 2, 2); p.l('#1b2a40', x + 9 + s * 30, 58, x + 9 + s * 30, 84); p.r('#7a3a2a', x + 2 + s * 30, 84, 15, 7)
    for i, c in enumerate(['#5a2f2a', '#27505a', '#6a5630', '#2c3f5e', '#5a2f2a', '#27505a', '#47566a', '#5a2f2a']):  # stacked containers
        for j in range(1 + (i * 7) % 3): p.r('#060a14', i * 25 - 4, hh - 12 - j * 11, 25, 11); p.r(mix(c, '#000000', .25), i * 25 - 3, hh - 11 - j * 11, 23, 9); [p.r(mix(c, '#000000', .5), i * 25 - 1 + k * 4, hh - 10 - j * 11, 1, 7) for k in range(6)]
    for x in (18, 92, 146): glow(v, x, hh - 34, 12, '#ffc870', 90); p.r('#fff0c4', x, hh - 35, 2, 2)
    im.paste(v, (x0, y0))
    lay = canvas(ww, hh); d = ImageDraw.Draw(lay)            # panes: reflections of the room
    for x in (18, 34, 118): d.polygon([(x + 46, 0), (x + 58, 0), (x + 12, hh), (x, hh)], rgb('#ffe2b0', 13))
    im.alpha_composite(lay, (x0, y0))
    for x in (x0 + ww // 3, x0 + 2 * ww // 3): b.r(INK, x - 2, y0, 5, hh); b.r('#5a3524', x - 1, y0, 3, hh); b.r('#8a5a3c', x - 1, y0, 1, hh)
    b.r(INK, x0, y0 + 44, ww, 4); b.r('#5a3524', x0, y0 + 45, ww, 2)
    b.r(INK, 0, h - 10, w, 10); wood(im, 1, h - 9, w - 2, 7, '#5a3524', 6); b.r('#a06f4a', 1, h - 9, w - 2, 1)
    return im


def pelmet():
    im, b = new(248, 22)
    b.p(INK, 0, 0, 247, 0, 247, 12, 240, 20, 7, 20, 0, 12); b.p('#5c1424', 1, 1, 246, 1, 246, 11, 239, 18, 8, 18, 1, 11)
    for x in range(4, 246, 12): b.p('#7d2034', x, 2, x + 8, 2, x + 4, 15); b.l('#a0384c', x, 2, x + 3, 13)
    b.r(GOLD2, 1, 1, 246, 2); b.r(GOLD3, 1, 1, 246, 1)
    for x in range(8, 240, 6): b.r(GOLD2, x, 18, 1, 3)
    return im


def logo():
    im, b = new(74, 74)
    d = ImageDraw.Draw(im)
    for q, c in ((0, INK), (1, GOLD), (3, GOLD3), (4, GOLD2), (7, INK), (8, '#101d33')): d.ellipse((q, q, 73 - q, 73 - q), rgb(c))
    chmark(b, 37, 36, 3, '#e9d7a4', '#4fb0b4')
    for k in range(24): a = k * pi / 12; b.r(GOLD3, 37 + cos(a) * 32.5 - .5, 37 + sin(a) * 32.5 - .5, 1, 1)
    return im


def worldmap():
    w, h = 134, 84
    im, b = new(w, h, INK)
    b.r(GOLD, 1, 1, w - 2, h - 2); b.r(GOLD3, 1, 1, w - 2, 1); b.r(INK, 4, 4, w - 8, h - 8); b.r('#1c3a4a', 5, 5, w - 10, h - 10)
    for x in range(5, w - 6, 13): b.r('#24485a', x, 5, 1, h - 10)
    for y in range(5, h - 6, 12): b.r('#24485a', 5, y, w - 10, 1)
    L, L2 = '#b79a62', '#d8c08a'                             # coasts, Asia in the middle
    lands = [(12, 18, 30, 12, 44, 16, 47, 26, 38, 30, 33, 41, 27, 36, 19, 30), (34, 42, 43, 45, 41, 58, 35, 70, 31, 56),
             (56, 20, 66, 13, 88, 11, 110, 15, 116, 23, 107, 30, 101, 41, 93, 38, 88, 46, 80, 36, 70, 33, 60, 30), (58, 34, 70, 35, 77, 45, 70, 60, 64, 66, 60, 52, 54, 42),
             (101, 56, 113, 53, 119, 61, 110, 68, 101, 65), (109, 32, 112, 30, 113, 36, 110, 39), (94, 48, 105, 49, 100, 52)]
    for q in lands: b.p(L, *q); b.l(L2, *q[:6])
    r = Random(2)
    port = (105, 34)
    for tx, ty in ((22, 32), (38, 60), (62, 58), (112, 60), (66, 28), (96, 50), (44, 22)):   # sea routes that all meet in one port
        mx, my = (port[0] + tx) / 2, max(port[1], ty) + 9
        pts = [((1 - t) ** 2 * port[0] + 2 * (1 - t) * t * mx + t * t * tx, (1 - t) ** 2 * port[1] + 2 * (1 - t) * t * my + t * t * ty) for t in [i / 40 for i in range(41)]]
        for i, (x, y) in enumerate(pts):
            if i % 3 != 2: b.r('#e0483e', x, y, 1, 1)
        b.r('#ffdf9a', tx - 1, ty - 1, 3, 3); b.r('#e0483e', tx, ty, 1, 1)
    glow(im, *port, 6, '#ffcf6a', 120); b.r('#ffffff', port[0] - 1, port[1] - 1, 3, 3)
    b.r('#e9d7a4', 44, h - 10, 46, 5); b.r('#6b4c1e', 47, h - 8, 40, 1)
    return im


def shelf():
    """Bar cabinet: good spirits behind glass, lit from below."""
    w, h = 112, 92
    im, b = new(w, h, INK)
    wood(im, 1, 1, w - 2, h - 2, WOOD, 21); b.r('#8a5a3c', 1, 1, w - 2, 1)
    b.r(GOLD2, 0, 0, w, 3); b.r(GOLD3, 0, 0, w, 1)
    r = Random(12)
    for row, y0 in enumerate((8, 48)):
        b.r('#170a0c', 6, y0, w - 12, 34)
        lay = canvas(w, h); bands(lay, y0, y0 + 34, ['#2a1410', '#5a2e16', '#a86024'], 6, w - 6); im.alpha_composite(lay)
        x = 9
        while x < w - 17:
            c = r.choice([('#8c4a14', '#e39a3a'), ('#5a1c1c', '#b0433a'), ('#1f4a34', '#5aa274'), ('#8a6a3a', '#f0d492'), ('#2a2f4a', '#6f7cb4')]); bw, bh = r.randrange(7, 11), r.randrange(17, 26); y = y0 + 33
            b.r(INK, x, y - bh, bw, bh); b.r(c[0], x + 1, y - bh + 1, bw - 2, bh - 1); b.r(c[1], x + 1, y - bh + 2, 2, bh - 4)
            b.r(INK, x + bw // 2 - 2, y - bh - 7, 4, 8); b.r(c[0], x + bw // 2 - 1, y - bh - 5, 2, 6); b.r(GOLD3, x + bw // 2 - 1, y - bh - 7, 2, 2)
            b.r('#e9dcc0', x + 1, y - bh // 2 - 2, bw - 2, 6); b.r('#7a4a30', x + 2, y - bh // 2, bw - 4, 1)
            x += bw + r.randrange(2, 4)
        b.r(GOLD, 5, y0 + 34, w - 10, 3); b.r(GOLD3, 5, y0 + 34, w - 10, 1)
    lay = canvas(w, h); d = ImageDraw.Draw(lay)
    d.polygon([(30, 6), (44, 6), (20, 84), (6, 84)], rgb('#ffffff', 20)); d.polygon([(84, 6), (89, 6), (65, 84), (60, 84)], rgb('#ffffff', 16)); im.alpha_composite(lay)
    b.r(GOLD, w // 2 - 1, 4, 2, 82)
    return im


def sofa():
    w, h = 146, 64
    im, b = new(w, h)
    A, B, C, D = '#2a0f10', '#5a2420', '#7e3a2e', '#b06a50'
    b.p(INK, 8, 6, 18, 0, 128, 0, 138, 6, 142, 34, 146, 38, 146, 56, 0, 56, 0, 38, 4, 34)
    b.p(B, 10, 8, 19, 2, 127, 2, 136, 8, 139, 36, 7, 36)
    for y in (12, 24):                                       # buttoned leather
        for x in range(20 + (y == 24) * 9, 130, 18):
            b.p(C, x - 7, y, x, y - 6, x + 7, y, x, y + 6); b.l(D, x - 6, y - 1, x, y - 6); b.l(A, x, y + 6, x + 7, y); b.r(GOLD2, x + 8, y, 2, 2)
    b.l(D, 19, 2, 127, 2)
    for x in (14, 74): b.p(INK, x, 34, x + 58, 34, x + 60, 46, x - 2, 46); b.p(C, x + 1, 35, x + 57, 35, x + 58, 45, x, 45); b.l(D, x + 2, 35, x + 56, 35); b.l(A, x + 1, 45, x + 58, 45)
    b.r(A, 6, 46, 134, 9); b.r(B, 6, 46, 134, 3)
    for x, s in ((0, 1), (129, -1)):                         # rolled arms
        b.p(INK, x, 28, x + 3, 22, x + 13, 22, x + 16, 28, x + 16, 56, x, 56); b.p(B, x + 1, 29, x + 4, 23, x + 12, 23, x + 15, 29, x + 15, 55, x + 1, 55)
        ImageDraw.Draw(im).ellipse((x + 3, 24, x + 12, 33), rgb(C)); b.r(D, x + 5, 25, 4, 1); b.r(GOLD2, x + 7, 28, 2, 2)
        for y in range(37, 55, 4): b.r(GOLD, x + 2, y, 1, 1); b.r(GOLD, x + 13, y, 1, 1)
    for x in (8, 128): b.p(INK, x, 55, x + 10, 55, x + 8, 64, x + 2, 64); b.p('#6b3e28', x + 1, 56, x + 9, 56, x + 7, 62, x + 3, 62)
    return im


def lowtable():
    """Low table with an opened bottle and two glasses, one of them knocked over."""
    im, b = new(84, 46)
    b.r(INK, 0, 24, 84, 6); wood(im, 1, 25, 82, 3, '#6a3f2a', 8); b.r('#a87450', 1, 25, 82, 1)
    for x in (6, 72): b.p(INK, x, 30, x + 7, 30, x + 5, 46, x + 1, 46); b.r('#4a2a1e', x + 2, 30, 3, 14)
    b.r(INK, 14, 41, 58, 3); b.r('#4a2a1e', 14, 42, 58, 1)
    b.r(INK, 22, 6, 12, 19); b.r('#8c4a14', 23, 7, 10, 17); b.r('#e39a3a', 24, 14, 2, 9); b.r('#e9dcc0', 23, 13, 10, 7); b.r('#7a4a30', 25, 15, 6, 1); b.r('#7a4a30', 25, 17, 4, 1); b.r(INK, 25, 0, 6, 7); b.r('#8c4a14', 26, 1, 4, 6)
    b.r('#cfe2ea', 42, 15, 8, 9); b.r('#1a2430', 43, 16, 6, 7); b.r('#d8842a', 43, 19, 6, 4); b.r('#ffffff', 42, 15, 1, 8)
    b.r('#cfe2ea', 58, 19, 10, 5); b.r('#1a2430', 59, 20, 8, 3); b.r('#ffffff', 58, 19, 10, 1); b.r('#d8842a', 52, 23, 7, 1)
    b.r('#6b4c1e', 38, 23, 3, 1)
    return im


def lamp():
    im, b = new(40, 128)
    b.p(INK, 10, 0, 29, 0, 39, 26, 0, 26); b.p('#d89a4a', 11, 1, 28, 1, 37, 25, 2, 25); b.p('#ffdf9c', 15, 1, 24, 1, 28, 25, 11, 25)
    for x in range(4, 37, 3): b.r(GOLD2, x, 26, 1, 3)
    b.r(INK, 18, 26, 5, 96); b.r(GOLD2, 19, 26, 3, 96); b.r(GOLD3, 19, 26, 1, 96); b.r(INK, 16, 70, 9, 6); b.r(GOLD2, 17, 71, 7, 4)
    b.p(INK, 8, 128, 12, 120, 28, 120, 32, 128); b.p(GOLD2, 10, 126, 13, 121, 27, 121, 30, 126)
    return im


def desk():
    """거대한 원목 책상: carved front, leather top, drawers pulled open and emptied."""
    w, h = 216, 50
    im, b = new(w, h)
    b.p(INK, 0, 0, w - 1, 0, w - 1, 9, w - 6, 11, 5, 11, 0, 9); wood(im, 2, 1, w - 4, 7, '#7a4a30', 14); b.r('#b98258', 2, 1, w - 4, 1); b.r('#3a1f17', 2, 8, w - 4, 1); b.r('#4a1520', 24, 0, w - 48, 2)
    b.r(INK, 6, 10, w - 12, 38); wood(im, 7, 11, w - 14, 36, '#5a3322', 15)
    b.r(GOLD, 7, 12, w - 14, 1)
    for x in (10, w - 62):                                   # pedestals with drawers
        b.r(INK, x, 15, 52, 32); wood(im, x + 1, 16, 50, 30, '#6a3d28', x)
        for i in range(3):
            y = 16 + i * 10
            out = (x == 10 and i == 1) or (x > 10 and i == 0)
            b.r(INK, x + 3, y, 46, 10); wood(im, x + 4, y + 1, 44, 8, '#7a4830', x + i); b.r('#a56c48', x + 4, y + 1, 44, 1); b.r(GOLD2, x + 21, y + 4, 10, 2); b.r(GOLD3, x + 21, y + 4, 10, 1)
            if out: b.r('#120809', x + 2, y - 1, 48, 5); b.r('#e9e2cf', x + 9, y - 3, 12, 5); b.r('#d7ceb5', x + 24, y - 2, 14, 4); b.p(INK, x + 1, y + 3, x + 50, y + 3, x + 52, y + 13, x - 1, y + 13); wood(im, x + 1, y + 4, 49, 8, '#845038', x); b.r('#b98258', x + 1, y + 4, 49, 1); b.r(GOLD3, x + 21, y + 7, 10, 2)
    b.p('#2a1510', 66, 16, w - 67, 16, w - 72, 45, 71, 45); wood(im, 74, 20, w - 148, 22, '#4a2a1e', 19); b.r(GOLD, 74, 20, w - 148, 1); b.r(GOLD, 74, 41, w - 148, 1)
    chmark(b, w // 2, 32, 1, GOLD3, GOLD2)
    b.r(INK, 4, 46, w - 8, 4); b.r('#3a1f17', 5, 47, w - 10, 2)
    return im


def computer():
    im, b = new(58, 44)
    b.p(INK, 20, 36, 36, 36, 40, 44, 16, 44); b.r('#2a3240', 19, 41, 19, 2); b.r('#3d4860', 26, 33, 6, 8)
    shaded(b, 2, 0, 52, 35, '#39445a', .25, 1); b.r('#04121a', 5, 3, 46, 28); b.r('#0a2a36', 6, 4, 44, 26)
    b.r('#4fb0b4', 6, 4, 44, 4); b.r('#d9f4f2', 8, 5, 14, 1)
    r = Random(3)
    for y in range(11, 28, 3): b.r('#57d6d2', 8, y, r.randrange(8, 18), 1); b.r('#2c8f92', 30, y, r.randrange(4, 14), 1)
    b.r('#a5f4ee', 8, 27, 4, 2); b.r('#7bf0a0', 47, 32, 2, 1)
    return im


def papers():
    """서류가 쌓인 책상: heaps of files with tabs, one heap slid over."""
    im, b = new(70, 34); r = Random(5)
    for x0, n, lean in ((2, 9, 0), (26, 6, 1), (44, 11, 0)):
        for i in range(n):
            x, y = x0 + r.randrange(-1, 2) + lean * i, 31 - i * 3
            b.r(INK, x, y, 23, 4); c = r.choice(['#e9e2cf', '#d8cba6', '#b5925a', '#8a3a3a', '#e9e2cf', '#4a6a80']); b.r(c, x + 1, y + 1, 21, 2); b.r(mix(c, '#ffffff', .4), x + 1, y + 1, 21, 1); b.r('#c0453a', x + 16, y + 1, 3, 1) if i % 3 == 0 else None
    return im


def bag(open_=True):
    """현금 가방."""
    im, b = new(54, 34)
    if open_:
        b.p(INK, 6, 14, 10, 0, 47, 0, 49, 14); b.p('#3a2a22', 8, 13, 11, 1, 46, 1, 47, 13); b.p('#5a2430', 12, 12, 14, 3, 43, 3, 44, 12)
        r = Random(8)
        for i in range(7):                                    # bundles of notes sticking out, papers between them
            x, y = 9 + i * 5, 8 + (i * 5) % 5
            b.r(INK, x, y, 9, 10); b.r('#6f9a72', x + 1, y + 1, 7, 9); b.r('#a9cda2', x + 1, y + 1, 7, 1); b.r('#e9dcc0', x + 3, y + 1, 3, 9)
        b.p(INK, 30, 3, 40, 1, 42, 14, 32, 15); b.p('#e9e2cf', 31, 4, 39, 2, 41, 13, 33, 14); b.l('#8a8272', 33, 6, 38, 5); b.l('#8a8272', 33, 9, 39, 8)
    b.p(INK, 2, 14, 51, 14, 53, 33, 0, 33); b.p('#4a3428', 3, 15, 50, 15, 52, 32, 1, 32); b.l('#8a664c', 3, 15, 50, 15); b.r('#2f2019', 2, 27, 50, 5)
    for x in (12, 38): b.r('#2f2019', x, 15, 4, 17); b.r(GOLD2, x, 20, 4, 3)
    b.l('#2f2019', 18, 18, 20, 23, w=2); b.l('#2f2019', 20, 23, 33, 23, w=2); b.l('#2f2019', 33, 23, 35, 18, w=2)
    return im


def safe():
    w, h = 92, 104
    im, b = new(w, h)
    shaded(b, 26, 0, 66, 100, '#3a4452', .22, 2); b.r('#1a2028', 32, 6, 54, 88); b.r('#0a0d12', 34, 8, 50, 84)
    for i, y in enumerate((34, 62)): b.r('#3a4452', 34, y, 50, 3); b.r('#6d7b8c', 34, y, 50, 1)
    for x, y, n in ((36, 34, 3), (56, 34, 1), (38, 62, 2)):   # what he has not packed yet
        for j in range(n): b.r(INK, x, y - 6 - j * 5, 15, 6); b.r('#6f9a72', x + 1, y - 5 - j * 5, 13, 4); b.r('#a9cda2', x + 1, y - 5 - j * 5, 13, 1); b.r('#e9dcc0', x + 6, y - 5 - j * 5, 3, 4)
    for x in (58, 68, 63): b.p(INK, x, 61, x + 3, 55, x + 11, 55, x + 14, 61); b.p(GOLD2, x + 1, 60, x + 4, 56, x + 10, 56, x + 13, 60); b.l(GOLD3, x + 4, 56, x + 10, 56)
    for x, c in ((37, '#8a3a3a'), (45, '#4a6a80'), (53, '#b5925a'), (69, '#e9e2cf')): b.r(INK, x, 73, 8, 19); b.r(c, x + 1, 74, 6, 18); b.r('#e9e2cf', x + 2, 78, 4, 4)
    # the heavy door stands open to the left
    b.p(INK, 0, 6, 27, 0, 27, 100, 0, 104); b.p('#4a5666', 1, 8, 25, 2, 25, 98, 1, 102); b.p('#5f6d80', 4, 13, 21, 9, 21, 91, 4, 95); b.l('#8d9cae', 1, 8, 25, 2)
    d = ImageDraw.Draw(im); d.ellipse((5, 40, 20, 62), rgb(INK)); d.ellipse((6, 41, 19, 61), rgb(GOLD2)); d.ellipse((9, 46, 16, 56), rgb('#2a323e'))
    for y in (18, 78): b.r(GOLD, 8, y, 10, 3)
    b.r(INK, 30, 99, 10, 5); b.r(INK, 78, 99, 10, 5)
    return im


def litter():
    """Papers all over the floor, a pulled out drawer, a few notes: somebody is leaving in a hurry."""
    im, b = new(420, 26); r = Random(17)
    for i in range(24):
        x, y = r.randrange(4, 396), r.randrange(4, 20); s = r.randrange(-3, 4); q = 7 + y // 5
        c = r.choice(['#e9e2cf', '#d9d0b6', '#efe9da', '#c9bd9c'])
        b.p(INK, x + s, y - 1, x + q + 5 + s, y - 1, x + q + 6, y + 5, x - 1, y + 5); b.p(c, x + s + 1, y, x + q + 4 + s, y, x + q + 5, y + 4, x, y + 4); b.l('#9a927e', x + 3, y + 1, x + q + 1, y + 1); b.l('#9a927e', x + 2, y + 3, x + q - 1, y + 3)
    for x, y in ((60, 14), (208, 9), (226, 17), (300, 12)): b.p(INK, x, y, x + 13, y - 1, x + 14, y + 5, x + 1, y + 6); b.p('#6f9a72', x + 1, y + 1, x + 12, y, x + 13, y + 4, x + 2, y + 5); b.r('#c9e2bf', x + 5, y + 1, 4, 3)
    return im


def chandelier():
    im, b = new(132, 62)
    b.r(INK, 64, 0, 4, 22); b.r(GOLD2, 65, 0, 2, 22)
    b.p(INK, 56, 20, 76, 20, 72, 40, 60, 40); b.p(GOLD2, 58, 21, 74, 21, 70, 38, 62, 38); b.r(GOLD3, 60, 22, 2, 14)
    for s in (-1, 1):
        for o, y in ((22, 30), (42, 24), (60, 20)):
            b.l(INK, 66 + s * 6, 36, 66 + s * o * .6, 42, w=4); b.l(GOLD2, 66 + s * 6, 36, 66 + s * o * .6, 42, w=2); b.l(GOLD2, 66 + s * o * .6, 42, 66 + s * o, y + 10, w=2)
            b.r(INK, 66 + s * o - 4, y + 6, 9, 4); b.r(GOLD3, 66 + s * o - 3, y + 7, 7, 2); b.r('#fff3cf', 66 + s * o - 1, y - 2, 3, 8); b.r('#ffd98a', 66 + s * o - 1, y + 2, 3, 4)
            for k in range(3): b.r('#cfe6ee', 66 + s * o - 3 + k * 3, y + 11 + k % 2 * 2, 1, 4)
    for k in range(-3, 4): b.r('#cfe6ee', 66 + k * 5, 42 + (3 - abs(k)) * 3, 1, 5); b.r('#ffffff', 66 + k * 5, 42 + (3 - abs(k)) * 3, 1, 2)
    for s in (-60, -42, -22, 22, 42, 60): glow(im, 66 + s, 22, 11, '#ffdc92', 70)
    return im


S.add('wall', wall(), 0, 0)
S.add('window', window(), 216, 78)
c = curtain(34, 214, '#6b1828', 3, 128); S.add('curtain', c, 200, 74); S.add('curtain_right', c.transpose(Image.FLIP_LEFT_RIGHT), 406, 74)
S.add('pelmet', pelmet(), 196, 66)
S.add('logo', logo(), 468, 20)
S.add('map', worldmap(), 438, 102)
S.add('shelf', shelf(), 72, 96)
S.add('chandelier', chandelier(), 254, 14)
S.add('lamp', lamp(), 176, 194)
S.add('safe', safe(), 528, 214)
S.add('sofa', sofa(), 36, 254)
S.add('lowtable', lowtable(), 120, 278)
S.add('desk', desk(), 336, 278)
S.add('papers', papers(), 446, 245)
S.add('computer', computer(), 386, 235)
S.add('litter', litter(), 190, 308)
S.add('bag', bag(), 344, 246, bag=True)
S.done(w=W, h=H)
if len(sys.argv) > 1: S.preview(W, H, sys.argv[1])
