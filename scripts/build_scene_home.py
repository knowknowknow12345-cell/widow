"""INTERLUDE 02, the dream: the couple's living room, the crib in its four states, and the two hands
(STAGE 02 클리어 후 시나리오 명세 21-29, 42, 43).

    python3 scripts/build_scene_home.py [previewDir]

Writes assets/scenes/home/*.png + home.json and assets/scenes/crib/*.png + crib.json. Everything is in colour, one
file per thing, for later use; the dream takes the colour out while drawing. crib_done.png is the finished crib as it is.
"""
import sys
from PIL import ImageFilter
from scene_pixels import *

W, H, FL = 640, 360, 232                                    # FL: where the wall meets the floor (feet at 266)
S = Scene('home')
OAK, OAK2, PINE = '#b98a5c', '#8a6240', '#d9b483'
CREAM = '#e6dcc6'


def room():
    im, b = new(W, H, CREAM)
    for x in range(0, W, 16): b.r('#ddd2ba', x, 0, 7, FL); b.r('#eee6d3', x + 7, 0, 1, FL)
    b.r('#f5efe1', 0, 0, W, 12); b.r('#cfc3aa', 0, 12, W, 2); b.r('#fbf8ef', 0, 9, W, 1)
    wood(im, 0, FL, W, H - FL, OAK, 5, plank=13)
    r = Random(8)
    for y in range(FL, H, 13):
        for x in range(r.randrange(0, 60), W, 97): b.r(mix(OAK, '#000000', .45), x, y, 1, 13)
    b.r('#c9bda4', 0, FL - 12, W, 12); b.r('#fbf8ef', 0, FL - 12, W, 2); b.r('#a99d86', 0, FL - 2, W, 2)
    for i in range(5): over(im, '#5a3a22', (0, FL, W, 2 + i * 2), 14)      # the wall's shade on the floor
    # the sun through the window: across the wall and out over the floor
    for i in range(3):
        l = Image.new('RGBA', im.size); d = ImageDraw.Draw(l)
        d.polygon([(118 + i * 3, FL), (196 + i, FL), (352 - i * 6, H), (214 + i * 8, H)], (255, 244, 208, 26)); d.polygon([(204 + i * 2, FL), (276 - i, FL), (508 - i * 6, H), (374 + i * 6, H)], (255, 244, 208, 26))
        im.alpha_composite(l)
    return im


def window():
    w, h = 184, 154
    im, b = new(w, h, INK)
    shaded(b, 0, 0, w, h, '#f6f1e4', .1)
    for x in (9, 95):
        sky = canvas(80, 134); bands(sky, 0, 134, ['#bfe3f4', '#d9f0f7', '#f7f6e4', '#fff7d8'])
        q = Pen(sky, 0, 0)
        for cx, cy, k in ((20, 30, 1), (58, 52, .8)): q.p('#ffffff', cx - 16 * k, cy + 5, cx - 10 * k, cy - 2, cx, cy - 6, cx + 10 * k, cy - 2, cx + 17 * k, cy + 5)
        r = Random(x)
        for i in range(0, 84, 7): hh = r.randrange(20, 42); q.r('#c2cfbf', i, 134 - hh - 22, 7, hh + 22); q.r('#dfe6cf', i + 2, 134 - hh - 16, 2, 3)   # roofs far off
        for i in range(60): q.r(r.choice(['#7ea86f', '#94bd7c', '#6a955f', '#b4d08f']), r.randrange(-2, 78), 134 - r.randrange(2, 34), 5, 4)
        im.alpha_composite(sky, (x, 9)); b.r('#8f8877', x, 9, 80, 1); b.r('#8f8877', x, 9, 1, 134)
        b.r('#e9e2d0', x + 38, 9, 4, 134); b.r('#e9e2d0', x, 62, 80, 4); b.r('#b5ab95', x + 41, 9, 1, 134); b.r('#b5ab95', x, 65, 80, 1)
        for i in range(4): b.l('#ffffff', x + 6 + i, 60, x + 34 + i, 14)
    shaded(b, 0, h - 9, w, 9, '#f6f1e4', .16)
    # sill: a plant and a small watering can
    b.p('#a5563c', 24, h - 9, 22, h - 23, 40, h - 23, 38, h - 9); b.r('#c9775a', 21, h - 25, 20, 3)
    for a, c in ((-14, '#5f8f55'), (-8, '#7eb06b'), (-2, '#5f8f55'), (5, '#8fc07a'), (11, '#6a9d5e')): b.p(c, 31, h - 25, 31 + a - 3, h - 40 + abs(a) // 2, 31 + a, h - 48 + abs(a), 31 + a + 4, h - 38 + abs(a) // 2)
    shaded(b, 132, h - 22, 18, 13, '#8fb4bd'); b.l('#6d929c', 150, h - 18, 158, h - 24); b.l('#6d929c', 134, h - 22, 138, h - 28, 146, h - 28, 148, h - 22)
    return im


def rod():
    im, b = new(252, 8)
    b.r(INK, 4, 1, 244, 5); b.r('#9a7a52', 5, 2, 242, 3); b.r('#d9b98a', 5, 2, 242, 1)
    for x in (0, 244): b.r(INK, x, 0, 8, 7); b.r('#c9a06a', x + 1, 1, 6, 5)
    return im


def sofa():
    w, h = 176, 74
    im, b = new(w, h)
    c, d, l = '#7f9a94', '#5d7772', '#a4bbb2'
    for x in (12, w - 20): b.r(INK, x, 66, 8, 8); b.r(OAK2, x + 1, 66, 6, 7)
    shaded(b, 8, 4, w - 16, 48, c, .18, 5)
    for x in (12, 64, 116): shaded(b, x, 8, 50, 34, c, .16, 4); b.l(l, x + 6, 13, x + 40, 12); b.l(d, x + 8, 36, x + 42, 36)
    for x in (14, 90): shaded(b, x, 40, 74, 17, mix(c, '#ffffff', .1), .16, 4)
    shaded(b, 12, 56, w - 24, 12, d, .14, 2)
    for x in (0, w - 20): shaded(b, x, 24, 20, 44, c, .2, 5); b.r(l, x + 5, 27, 9, 1)
    shaded(b, 24, 18, 26, 24, '#d9a06a', .22, 3); b.l('#b67c48', 30, 24, 43, 36); b.l('#b67c48', 43, 24, 30, 36)
    shaded(b, 124, 20, 26, 22, '#e9dfcc', .14, 3); [b.r('#c4a98a', 128 + i * 6, 24, 2, 14) for i in range(3)]
    # a blanket over the arm
    b.p(INK, 154, 20, 176, 20, 176, 58, 169, 60, 162, 56, 155, 59); b.p('#c9776a', 155, 21, 175, 21, 175, 57, 169, 58, 162, 54, 156, 57)
    for y in (28, 36, 44): b.r('#f0d3b4', 155, y, 20, 2)
    return im


def table():
    w, h = 78, 34
    im, b = new(w, h)
    for x in (6, 64): b.p(INK, x, 14, x + 7, 14, x + 6, 33, x + 2, 33); b.p(OAK2, x + 1, 14, x + 6, 14, x + 5, 32, x + 3, 32)
    b.r(INK, 0, 10, w, 7); wood(im, 1, 11, w - 2, 5, PINE, 4); b.r('#f0d3a4', 1, 11, w - 2, 1)
    for x, c in ((12, '#d9705c'), (30, '#5f89a8')):              # two mugs
        b.r(INK, x, 1, 10, 10); b.r(c, x + 1, 2, 8, 8); b.r(mix(c, '#ffffff', .4), x + 1, 2, 2, 8); b.r('#3b251a', x + 2, 2, 6, 1); b.r(INK, x + 10, 3, 3, 5); b.r(c, x + 10, 4, 2, 3)
    b.r(INK, 48, 6, 22, 5); b.r('#efe8d6', 49, 7, 20, 1); b.r('#7a9a6a', 49, 8, 20, 2)     # a book
    return im


def shelf():
    w, h = 82, 142
    im, b = new(w, h)
    b.r(INK, 0, 0, w, h); wood(im, 1, 1, w - 2, h - 2, OAK2, 2, along=False)
    r = Random(6)
    for k, y in enumerate((5, 39, 73, 107)):
        b.r('#5a3d28', 5, y, w - 10, 30); b.r('#46301f', 5, y, w - 10, 3); b.r('#c99b6a', 4, y + 30, w - 8, 2)
        x = 7
        while x < w - 12:
            if k == 1 and x > 40: break
            if k == 2 and x < 36: x = 38
            ww, hh = r.randrange(4, 8), r.randrange(17, 26)
            c = r.choice(['#c1694f', '#d9b36a', '#5f7f9a', '#7a9a6a', '#e6dcc6', '#8a6a8f', '#b5a48a'])
            b.r(INK, x, y + 30 - hh, ww + 1, hh); b.r(c, x, y + 31 - hh, ww, hh - 1); b.r(mix(c, '#ffffff', .4), x, y + 31 - hh, 1, hh - 1); b.r(mix(c, '#000000', .3), x + 1, y + 35 - hh, ww - 2, 2)
            x += ww + 1
    shaded(b, 48, 48, 22, 21, '#efe6d2', .1); b.p('#7ea0ae', 50, 66, 57, 56, 62, 61, 67, 66)              # picture (a landscape)
    b.p(INK, 10, 102, 8, 88, 14, 82, 24, 82, 30, 88, 28, 102); b.p('#c98f6a', 11, 101, 9, 89, 14, 83, 24, 83, 29, 89, 27, 101); b.r('#e9b995', 13, 86, 2, 12)
    for a in (-7, -2, 4, 9): b.l('#6f8f5c', 19, 82, 19 + a, 73 + abs(a) // 2, w=2)
    return im


def pictures():
    im, b = new(108, 46)
    for x, y, w, h, c in ((0, 6, 32, 38, '#cfd9d2'), (38, 0, 40, 30, '#e8cfa8'), (84, 10, 24, 30, '#c9d5de')):
        shaded(b, x, y, w, h, OAK2, .2); b.r('#f6f1e4', x + 3, y + 3, w - 6, h - 6); b.r(c, x + 6, y + 6, w - 12, h - 12)
    b.p('#7f9f86', 6, 38, 13, 24, 18, 31, 22, 26, 26, 38); b.p('#c98a5a', 44, 24, 52, 14, 60, 20, 66, 15, 72, 24); b.r('#f7ecd0', 60, 8, 5, 5); b.p('#e9a7a0', 92, 30, 90, 22, 96, 18, 102, 22, 99, 30); b.l('#6f8f5c', 96, 30, 96, 34)
    return im


def lamp():
    im, b = new(40, 156)
    b.r(INK, 18, 30, 5, 120); b.r('#b08d5c', 19, 30, 3, 120); b.r('#e0c294', 19, 30, 1, 120)
    b.p(INK, 8, 0, 32, 0, 40, 34, 0, 34); b.p('#f3e3bd', 9, 1, 31, 1, 38, 33, 2, 33); b.p('#fff6dc', 14, 1, 22, 1, 21, 33, 9, 33); b.r('#d9bf8c', 2, 31, 36, 2)
    b.p(INK, 6, 155, 9, 148, 32, 148, 35, 155); b.p('#8a6a42', 8, 154, 10, 149, 31, 149, 33, 154)
    return im


def plant():
    im, b = new(56, 104)
    for a, y, c in ((-20, 20, '#5a8a52'), (18, 14, '#6fa262'), (-10, 4, '#7db36c'), (9, 0, '#5a8a52'), (-24, 44, '#6fa262'), (22, 40, '#7db36c'), (0, 22, '#8fc47c')):
        b.l('#4a6f42', 28, 78, 28 + a // 2, y + 30, w=2); b.p(INK, 28 + a // 2, y + 40, 28 + a - 8, y + 18, 28 + a, y, 28 + a + 9, y + 16); b.p(c, 28 + a // 2, y + 38, 28 + a - 6, y + 18, 28 + a, y + 3, 28 + a + 7, y + 16); b.l(mix(c, '#000000', .3), 28 + a // 2, y + 36, 28 + a, y + 8)
    b.p(INK, 10, 74, 46, 74, 42, 104, 14, 104); b.p('#e6dcc6', 11, 75, 45, 75, 41, 103, 15, 103); b.p('#fbf6e8', 13, 77, 19, 77, 20, 101, 17, 101); b.r('#b9ac92', 11, 79, 34, 2)
    return im


def rug():
    w, h = 356, 64
    im = canvas(w, h); d = ImageDraw.Draw(im)
    d.ellipse((0, 0, w - 1, h - 1), rgb('#8f7f78')); d.ellipse((2, 1, w - 3, h - 3), rgb('#d8c8b8')); d.ellipse((12, 5, w - 13, h - 7), rgb('#b98f80')); d.ellipse((17, 7, w - 18, h - 9), rgb('#e9ddcc')); d.ellipse((60, 16, w - 61, h - 17), rgb('#dccdb9'))
    r = Random(2)
    for _ in range(1500):
        x, y = r.randrange(w), r.randrange(h)
        if im.getpixel((x, y))[3]: d.point((x, y), rgb(mix('#%02x%02x%02x' % im.getpixel((x, y))[:3], r.choice(['#000000', '#ffffff']), .13)))
    return im


def tools():
    """On the floor: the plan spread out, an open toolbox, a box of screws, a wrench."""
    im, b = new(150, 30)
    b.p(INK, 0, 20, 14, 7, 62, 6, 56, 21); b.p('#e9edf0', 1, 19, 15, 8, 60, 7, 55, 20); b.l('#6d8fae', 18, 11, 40, 10); b.l('#6d8fae', 14, 16, 32, 15); b.p('#a9bfd1', 38, 12, 52, 11, 49, 17, 36, 17); b.l('#6d8fae', 44, 9, 42, 18)
    shaded(b, 72, 6, 38, 17, '#b5493c', .24, 1); b.r(INK, 80, 1, 22, 2); b.r(INK, 80, 1, 2, 6); b.r(INK, 100, 1, 2, 6); b.r('#7a2c24', 74, 13, 34, 1); b.r('#e0c25c', 88, 11, 6, 4)
    for x in (112, 117, 121, 126, 130): b.r(INK, x, 20 + x % 3, 4, 3); b.r('#d3dbe2', x, 20 + x % 3, 3, 1)
    b.l(INK, 126, 12, 144, 9, w=4); b.l('#a9b3bd', 127, 12, 143, 9, w=2); b.r(INK, 141, 5, 8, 8); b.r('#a9b3bd', 142, 6, 6, 6); b.r('#e9ddcc', 145, 7, 3, 3)
    return im


# ------------------------------------------------------------------ the crib (112 x 78, feet on the lower edge)
CW, CH = 116, 80
P1, P2, P3 = '#d6ab74', '#b98a56', '#efcf9e'


def bar(b, x0, y0, x1, y1, w=5):
    """A round-edged piece of pine."""
    b.l(INK, x0, y0, x1, y1, w=w + 2); b.l(P2, x0, y0, x1, y1, w=w); b.l(P1, x0, y0 - (1 if x0 != x1 else 0), x1, y1 - (1 if x0 != x1 else 0), w=max(1, w - 2))
    if abs(x1 - x0) > abs(y1 - y0): b.l(P3, x0, y0 - w // 2, x1, y1 - w // 2)
    else: b.l(P3, x0 - w // 2, y0, x1 - w // 2, y1)


def side(b, x, y, slats=9, top=True, low=True, tone=0):
    """A long side of 92 px: rails and slats."""
    for i in range(slats):
        q = x + 6 + round(i * 80 / 8); c = mix(P1, '#000000', tone)
        b.r(INK, q - 1, y + 3, 5, 38); b.r(c, q, y + 3, 3, 38); b.r(mix(P3, '#000000', tone), q, y + 3, 1, 38)
    for on, yy, h in ((top, y, 6), (low, y + 38, 7)):
        if on: b.r(INK, x - 1, yy - 1, 94, h + 2); b.r(mix(P1, '#000000', tone), x, yy, 92, h); b.r(mix(P3, '#000000', tone), x, yy, 92, 1); b.r(mix(P2, '#000000', tone), x, yy + h - 2, 92, 2)


def end(b, x, y, tone=0):
    """A short side seen narrow: post, curved head, legs."""
    c, l, d = (mix(v, '#000000', tone) for v in (P1, P3, P2))
    b.p(INK, x - 1, 80, x - 1, y + 5, x + 3, y - 1, x + 8, y - 1, x + 12, y + 5, x + 12, 80); b.p(c, x, 79, x, y + 5, x + 4, y, x + 7, y, x + 11, y + 5, x + 11, 79); b.r(l, x, y + 5, 2, 74 - y); b.r(d, x + 8, y + 6, 3, 73 - y); b.r(d, x + 3, y + 10, 4, 24)


def crib(state):
    im, b = new(CW, CH)
    if state == 'parts':                                     # planks, slats and screws in the order the plan wants them
        for i in range(4): bar(b, 6 + i * 3, 54 + i * 5, 84 + i * 5, 50 + i * 5, 4)
        for i in range(7): bar(b, 90 + (i % 3), 47 + i * 4, 112, 46 + i * 4, 2)
        b.p(INK, 8, 45, 12, 24, 22, 18, 42, 18, 50, 24, 54, 45); b.p(P1, 10, 44, 13, 25, 22, 20, 42, 20, 49, 25, 52, 44); b.p(P3, 13, 25, 22, 20, 42, 20, 49, 25, 42, 23, 22, 23); [b.r(P2, x, 27, 3, 15) for x in (18, 25, 32, 39)]
        for x, y in ((20, 76), (27, 78), (34, 75), (60, 77), (66, 75), (100, 77), (106, 75)): b.r(INK, x, y, 4, 2); b.r('#dfe6ec', x, y, 2, 1)
        return im
    end(b, 100, 10, .08)
    if state == 'partial':                                   # one end up, the frame below, a side leaning against it
        b.r(INK, 14, 58, 90, 9); wood(im, 15, 59, 88, 7, P1, 3); b.r(P3, 15, 59, 88, 1)
        for i in range(5): q = 58 + i * 10; b.r(INK, q - 1, 22, 5, 38); b.r(P1, q, 22, 3, 38); b.r(P3, q, 22, 1, 38)
        b.r(INK, 54, 17, 49, 8); b.r(P1, 55, 18, 47, 6); b.r(P3, 55, 18, 47, 1)
        b.r(INK, 14, 66, 7, 14); b.r(P2, 15, 66, 5, 13)
        for i in range(3): bar(b, 2 + i * 4, 74 + i * 2, 50 + i * 5, 72 + i * 2, 3)
        return im
    side(b, 14, 16, tone=.22)                                # the far side
    b.r(INK, 11, 52, 94, 10); b.r('#f6f1e6', 12, 45, 92, 14); b.r('#ffffff', 12, 45, 92, 2); b.r('#d9d2c2', 12, 56, 92, 3); b.r(INK, 11, 44, 94, 1)   # mattress
    if state == 'done':
        b.p(INK, 74, 45, 77, 37, 98, 37, 101, 45); b.p('#fbf7ec', 75, 45, 78, 38, 97, 38, 100, 45)         # pillow
        b.p(INK, 14, 45, 16, 40, 52, 40, 54, 45, 54, 54, 14, 54); b.p('#c9dbe0', 15, 45, 17, 41, 51, 41, 53, 45, 53, 53, 15, 53); b.r('#eef5f5', 15, 45, 38, 2); [b.r('#a3bfc8', x, 48, 2, 5) for x in range(18, 52, 6)]
    end(b, 4, 10)
    side(b, 12, 20 if state == 'done' else 24, slats=9 if state == 'done' else 7)
    if state == 'almost': b.r(INK, 98, 20, 5, 5); b.r('#dfe6ec', 99, 21, 3, 3)
    else:
        for x in (15, 99):
            for y in (22, 60): b.r(P2, x, y, 3, 3); b.r('#8f6a3f', x + 1, y + 1, 1, 1)
    return im


def hands():
    """The close picture (640 x 360): her hand in his, both rings. Drawn at four times the size, then reduced once."""
    k = 4
    im = Image.new('RGBA', (W * k, H * k), rgb('#cfc0a8'))
    d = ImageDraw.Draw(im)
    def P(c, *a, s=0):
        pts = [(a[i] * k, a[i + 1] * k) for i in range(0, len(a), 2)]
        for _ in range(3):                                   # Chaikin: soft outlines
            q = []
            for i in range(len(pts)):
                (x, y), (u, v) = pts[i], pts[(i + 1) % len(pts)]
                q += [(x * .75 + u * .25, y * .75 + v * .25), (x * .25 + u * .75, y * .25 + v * .75)]
            pts = q
        d.polygon(pts, rgb(c))
    def L(c, w, *a): d.line([(a[i] * k, a[i + 1] * k) for i in range(0, len(a), 2)], rgb(c), width=round(w * k), joint='curve')
    # out of focus behind: window light, the crib's slats
    for x, w, c in ((0, 640, '#d9ccb4'), (60, 170, '#f7efd9'), (90, 110, '#fffaf0')): d.rectangle((x * k, 0, (x + w) * k, H * k), rgb(c))
    for i in range(8): x = 356 + i * 36; d.rectangle((x * k, 40 * k, (x + 15) * k, 240 * k), rgb('#c79c6a')); d.rectangle((x * k, 40 * k, (x + 5) * k, 240 * k), rgb('#e0bb8a'))
    d.rectangle((330 * k, 22 * k, W * k, 52 * k), rgb('#cda06c')); d.rectangle((330 * k, 232 * k, W * k, 270 * k), rgb('#b98a56'))
    im = im.filter(ImageFilter.GaussianBlur(11 * k)); d = ImageDraw.Draw(im)
    I = '#3a2430'
    def finger(w, light, base, *a):
        """A finger: a thick line with round ends, shaded below, lit above."""
        def line(c, q, dx=0, dy=0):
            pts = [((a[i] + dx) * k, (a[i + 1] + dy) * k) for i in range(0, len(a), 2)]
            d.line(pts, rgb(c), width=round(q * k), joint='curve')
            for x, y in pts: d.ellipse((x - q * k / 2, y - q * k / 2, x + q * k / 2, y + q * k / 2), rgb(c))
        line(I, w + 5); line(mix(base, '#7a3a3a', .22), w); line(base, w - 4, 0, -1.6); line(light, w - 11, -1, -3)
    I, HIS1, HIS2, HER1, HER2 = '#4a2c34', '#d6a083', '#efc6a9', '#f0c4b6', '#fde2d8'
    # his forearm and open hand, from the right; two of his fingers show below hers
    P(I, 700, 118, 560, 132, 480, 120, 420, 116, 340, 140, 312, 200, 340, 258, 420, 266, 500, 250, 580, 246, 700, 262)
    P('#c08a70', 700, 123, 560, 137, 480, 125, 420, 121, 344, 144, 317, 200, 343, 253, 420, 261, 500, 245, 580, 241, 700, 257)
    P(HIS1, 700, 123, 560, 137, 480, 125, 420, 121, 344, 144, 322, 190, 350, 232, 430, 238, 520, 222, 700, 228); P(HIS2, 700, 130, 560, 144, 480, 134, 430, 134, 470, 160, 560, 170, 700, 160)
    finger(22, HIS2, HIS1, 352, 246, 300, 246, 256, 238); finger(25, HIS2, HIS1, 356, 226, 290, 226, 232, 220)
    # her sleeve (the khaki cardigan of then) and hand, from the left, lying in his
    P(I, -60, 70, 90, 92, 178, 112, 200, 160, 180, 214, 90, 226, -60, 236); P('#8d7a5c', -60, 76, 90, 98, 174, 117, 194, 160, 175, 208, 90, 220, -60, 230); P('#a8946f', -60, 80, 90, 102, 172, 122, 186, 156, 100, 170, -60, 168); P('#c6b48f', -60, 90, 80, 108, 160, 126, 90, 130, -60, 122)
    P(I, 160, 122, 230, 112, 300, 112, 344, 124, 358, 162, 344, 204, 300, 218, 230, 212, 160, 200)
    P('#dba597', 163, 126, 230, 117, 300, 117, 340, 128, 353, 162, 340, 200, 300, 213, 230, 207, 163, 196); P(HER1, 163, 127, 230, 118, 300, 118, 340, 130, 350, 160, 332, 188, 290, 198, 220, 192, 163, 184); P(HER2, 170, 132, 232, 124, 300, 124, 330, 138, 300, 152, 230, 156, 170, 152)
    finger(17, HER2, HER1, 330, 199, 368, 206, 398, 208); finger(20, HER2, HER1, 336, 180, 388, 185, 424, 186); finger(21, HER2, HER1, 338, 159, 398, 161, 438, 162); finger(20, HER2, HER1, 334, 138, 390, 137, 426, 139)
    P(HER1, 296, 126, 338, 132, 346, 162, 334, 200, 300, 206); P(HER2, 296, 126, 326, 134, 330, 150, 296, 152)
    for x, y in ((334, 140), (339, 160), (336, 181), (330, 198)): L('#d99f92', 1.5, x - 4, y - 5, x + 1, y - 2, x + 1, y + 3)
    for x, y in ((426, 137), (438, 160), (424, 184), (398, 206)): d.rounded_rectangle(((x - 3) * k, (y - 5) * k, (x + 8) * k, (y + 4) * k), 3 * k, rgb('#fbe9e4'))
    finger(20, HER2, HER1, 226, 116, 280, 99, 322, 102)
    finger(27, HIS2, HIS1, 486, 134, 440, 116, 392, 118)     # his thumb, over her fingers
    P(I, 154, 108, 178, 111, 190, 160, 178, 212, 152, 214); P('#9c8863', 157, 112, 175, 115, 186, 160, 174, 208, 155, 210)
    for i in range(4): L('#7a694c', 1.6, 160 + i * 5, 114 + i, 167 + i * 5, 160, 158 + i * 5, 209 - i)
    # the rings: hers on the ring finger, his on the one that holds her
    def ring(x, y, w, h, a):
        t = Image.new('RGBA', im.size); q = ImageDraw.Draw(t)
        q.rounded_rectangle(((x - w / 2) * k, (y - h / 2) * k, (x + w / 2) * k, (y + h / 2) * k), 3 * k, rgb('#6b4a1a')); q.rounded_rectangle(((x - w / 2 + 1) * k, (y - h / 2 + 1.4) * k, (x + w / 2 - 1) * k, (y + h / 2 - 1.4) * k), 2 * k, rgb('#e3b552')); q.rectangle(((x - w / 2 + 2) * k, (y - h / 2 + 3) * k, (x + w / 2 - 2.4) * k, (y - h / 2 + 9) * k), rgb('#fff3c4'))
        im.alpha_composite(t.rotate(a, center=(x * k, y * k), resample=Image.BICUBIC))
    ring(362, 182, 9, 25, -5); ring(300, 225, 10, 30, 0)
    im = im.resize((W, H), Image.LANCZOS)
    return im.convert('RGB').quantize(72, dither=Image.Dither.NONE).convert('RGBA')


if __name__ == '__main__':
    S.add('room', room(), 0, 0); S.add('window', window(), 104, 32); S.add('pictures', pictures(), 372, 44)
    S.add('rod', rod(), 70, 22); c = curtain(48, 194, '#d9a98a', 2, 118); S.add('curtain_l', c, 72, 27); S.add('curtain_r', c.transpose(Image.FLIP_LEFT_RIGHT), 272, 27)
    S.add('shelf', shelf(), 556, 94); S.add('lamp', lamp(), 516, 82); S.add('sofa', sofa(), 336, 162); S.add('plant', plant(), 14, 134)
    S.add('table', table(), 60, 214); S.add('rug', rug(), 150, 242); S.add('tools', tools(), 478, 246)
    S.add('hands', hands(), None, None)
    S.done()
    C = Scene('crib')
    for n in ('parts', 'partial', 'almost', 'done'): C.add(n, crib(n), 0, 0)
    C.done(w=CW, h=CH)
    if len(sys.argv) > 1:
        out = sys.argv[1]
        S.preview(W, H, out + '/home.png')
        pv = Image.new('RGBA', (CW * 4 + 50, CH + 10), rgb('#6a7080'))
        for i, n in enumerate(('parts', 'partial', 'almost', 'done')): pv.alpha_composite(crib(n), (5 + i * (CW + 12), 5))
        pv.resize((pv.width * 3, pv.height * 3), 0).save(out + '/crib.png'); hands().save(out + '/hands.png')
