"""Back walls and terrain materials of STAGE 02 (천항그룹 : 밤의 항구).

    python3 scripts/build_stage02_rooms.py [names]   → assets/characters/stage02/room_<theme>.png, materials.png, rooms.json

A room strip repeats sideways and upwards from the floor. Transparent parts (crane structure, windows of the
control centre) show the harbour behind. Kept darker than the terrain lips, the spikes and the actors.
"""
import sys
from harbor_pixels import *

rng = Random(77)
W = 512


def sheet(h, bg=None, w=W):
    im = canvas(w, h)
    b = Pen(im)
    if bg: b.r(bg, 0, 0, w, h)
    return im, b


def pipe(b, pts, size, c, hi, lo):
    b.l(N0, *pts, w=size + 2)
    b.l(c, *pts, w=size)
    q = b.at(-1, -1)
    q.l(hi, *pts, w=max(1, size // 4))
    b.at(1, 1).l(lo, *pts, w=max(1, size // 4))


def flange(b, x, y, size, vertical, c, hi):
    if vertical:
        b.r(N0, x - size // 2 - 3, y - 3, size + 6, 7); b.r(c, x - size // 2 - 2, y - 2, size + 4, 5); b.r(hi, x - size // 2 - 2, y - 2, size + 4, 1)
    else:
        b.r(N0, x - 3, y - size // 2 - 3, 7, size + 6); b.r(c, x - 2, y - size // 2 - 2, 5, size + 4); b.r(hi, x - 2, y - size // 2 - 2, 5, 1)


def lamp(im, x, y, w, col, a=34, h=170, spread=54):
    b = Pen(im)
    cone(im, x + w / 2, y + 3, w / 2, w / 2 + spread, h, col, a, 6)
    b.r(N0, x - 4, y - 4, w + 8, 7); b.r(N4, x - 3, y - 3, w + 6, 3); b.r(col, x, y, w, 2)


def specks(im, box, colors, n):
    b = Pen(im)
    x0, y0, w, h = box
    for _ in range(n):
        b.r(rng.choice(colors), x0 + rng.randrange(w), y0 + rng.randrange(h), 1 + rng.randrange(3), 1)


def stain(im, x, y, w, h, c, a=70):
    """Drip marks below an edge."""
    layer = canvas(im.width, im.height)
    d = ImageDraw.Draw(layer)
    for i in range(w):
        l = int(h * (0.35 + 0.65 * abs(math.sin(i * 1.7 + x))) * (0.6 + rng.random() * .4))
        for j in range(l):
            d.point((x + i, y + j), rgb(c, round(a * (1 - j / l))))
    im.alpha_composite(layer)


# ------------------------------------------------------------------ inside a shipping container
def box():
    im, b = sheet(128, '#101c2c')
    for x in range(0, W, 12):
        b.r('#16263a', x, 0, 5, 128); b.r('#1f344c', x, 0, 1, 128); b.r('#0a1320', x + 6, 0, 3, 128)
    b.r('#0a1320', 0, 0, W, 5); b.r('#22384f', 0, 5, W, 1)
    b.r('#0a1320', 0, 112, W, 16); b.r('#3a3029', 0, 118, W, 10); b.r('#56463a', 0, 118, W, 1)
    for x in range(0, W, 30): b.r('#241d1a', x, 119, 1, 9)
    for x in range(20, W, 64):
        b.r('#0a1320', x, 84, 8, 8); b.r('#5d6a7c', x + 1, 85, 6, 1); b.r('#3e4857', x + 2, 86, 1, 4); b.r('#3e4857', x + 5, 86, 1, 4)
    for x in (96, 352):  # loose cargo straps
        b.l('#6b4a26', x, 6, x + 18, 60, x + 12, 110, w=2); b.r('#8a939e', x + 15, 56, 6, 8)
    specks(im, (0, 8, W, 104), ['#1f344c', '#0a1320'], 160)
    return im


# ------------------------------------------------------------------ the closed cargo hall
def shed():
    H = 288
    im, b = sheet(H, '#0f1a2a')
    for x in range(0, W, 8):
        b.r('#132236', x, 0, 4, H); b.r('#182a41', x, 0, 1, H)
    for y in (0, 96, 192): b.r('#0a1220', 0, y, W, 3); b.r('#22384f', 0, y + 3, W, 1)
    # clerestory: dirty glass with moonlight, some panes gone
    for x in range(18, W, 128):
        b.r(N0, x, 26, 96, 48)
        for i in range(6):
            for j in range(3):
                c = rng.choice(['#1d3d50', '#24485c', '#1a3547', '#2b566a', '#0b1420'])
                b.r(c, x + 2 + i * 16, 28 + j * 15, 13, 13)
                if c != '#0b1420': b.l(mix(c, '#7fb0bd', .35), x + 4 + i * 16, 39 + j * 15, x + 11 + i * 16, 30 + j * 15)
                elif rng.random() > .4: b.p('#24485c', x + 2 + i * 16, 28 + j * 15, x + 8 + i * 16, 28 + j * 15, x + 2 + i * 16, 36 + j * 15)
        b.r('#3a5067', x - 1, 74, 98, 2)
        layer = canvas(W, H)
        ImageDraw.Draw(layer).polygon([(x + 4, 76), (x + 92, 76), (x + 60, 288), (x - 50, 288)], rgb('#6fa7b8', 13))
        im.alpha_composite(layer)
    # faded band of paint, stencils, a chained roller door
    b.r('#13273a', 0, 176, W, 40); b.r('#1b3a4c', 0, 176, W, 2)
    for x in range(0, W, 40): b.p('#0f1a2a', x, 178, x + 9, 178, x + 1, 214, x - 8, 214)
    stencil(b, 'B-04', 34, 128, '#2c4560', 5); stencil(b, 'BAY 7', 300, 132, '#263c55', 4)
    b.r(N0, 142, 118, 100, 170); b.r('#1c2b3d', 145, 122, 94, 166)
    for y in range(124, H, 7): b.r('#111d2c', 145, y, 94, 3); b.r('#2a3d52', 145, y + 3, 94, 1)
    hazard(b, 145, 118, 94, 4, 12, '#7c6220', '#14130f')
    b.l('#5d6a7c', 150, 196, 192, 222, 236, 190, w=2); b.r('#7c6220', 186, 218, 12, 11); b.r('#c79d2e', 187, 219, 10, 1)
    # columns, braces, crane rail
    for x in (0, 128, 256, 384):
        b.l('#0a1220', x + 14, 100, x + 118, 176, w=5); b.l('#1f3349', x + 14, 99, x + 118, 175, w=1)
        b.r(N0, x - 1, 0, 16, H); b.r('#1b2c42', x, 0, 14, H); b.r('#2f4762', x, 0, 2, H); b.r('#0f1a29', x + 5, 0, 4, H)
        for y in range(8, H, 24): b.r('#466079', x + 1, y, 1, 1); b.r('#466079', x + 12, y, 1, 1)
    b.r(N0, 0, 84, W, 11); b.r('#22384f', 0, 85, W, 8); b.r('#3d5872', 0, 85, W, 1); hazard(b, 0, 90, W, 2, 16, '#6a531c', '#101a29')
    for x in (70, 326):  # hanging chain with a hook
        for y in range(94, 158, 5): b.r('#4a5a6c' if (y // 5) % 2 else '#2b3a4b', x, y, 2, 4)
        b.l('#5d6a7c', x + 1, 158, x + 1, 164, x + 6, 168, x + 3, 173, x - 2, 170, w=2)
    lamp(im, 440, 100, 30, '#e8a458', 30, 176, 46)
    specks(im, (0, 96, W, 190), ['#1c3048', '#0b1422'], 260)
    for x in (20, 270, 400): stain(im, x, 96, 26, 60, '#3a2a22', 60)
    return im


# ------------------------------------------------------------------ inside the crane structure: open lattice over the harbour
def truss():
    H = 288
    im, b = sheet(H)
    # far members, thin and dim
    for x in range(-128, W + 128, 128):
        b.l('#14233a', x, 0, x + 128, 144, w=3); b.l('#14233a', x + 128, 0, x, 144, w=3)
        b.l('#14233a', x, 144, x + 128, 288, w=3); b.l('#14233a', x + 128, 144, x, 288, w=3)
        b.l('#22364f', x, -1, x + 128, 143); b.l('#22364f', x, 143, x + 128, 287)
    for x in range(64, W, 128): b.r('#14233a', x - 2, 0, 4, H); b.r('#22364f', x - 2, 0, 1, H)
    # a sheave with its cable
    for cx, cy, r in ((190, 78, 27), (446, 214, 21)):
        for rr, c in ((r + 1, N0), (r, '#2a4059'), (r - 3, '#16263b'), (r - 6, '#0d1828')):
            b.draw.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), c)
        for i in range(6):
            a = i * math.pi / 3 + .3
            b.l('#2a4059', cx, cy, cx + math.cos(a) * (r - 4), cy + math.sin(a) * (r - 4), w=3)
        b.draw.ellipse((cx - 6, cy - 6, cx + 6, cy + 6), '#3d5872'); b.r('#8aa0b3', cx - 1, cy - 2, 3, 3)
        b.l('#0a1220', cx - r, cy, cx - r, H if cy > 100 else 200, w=2); b.l('#0a1220', cx + r, cy, cx + r, 0, w=2)
    # box columns and beams near the wall plane
    for x in (0, 256):
        b.r(N0, x - 1, 0, 24, H); b.r('#1a2b43', x, 0, 22, H); b.r('#34506d', x, 0, 2, H); b.r('#101d2f', x + 17, 0, 5, H)
        for y in range(10, H, 36):
            b.r('#0b1524', x + 6, y, 9, 20); b.r('#0b1524', x + 7, y - 1, 7, 22); b.r('#294059', x + 6, y + 20, 9, 1)
        for y in range(4, H, 12): b.r('#56728c', x + 3, y, 1, 1)
    for y in (30, 176):
        b.r(N0, 0, y - 1, W, 18); b.r('#1d3049', 0, y, W, 16); b.r('#3f5d7b', 0, y, W, 1); b.r('#101d2f', 0, y + 11, W, 5)
        for x in range(30, W, 28): b.p('#0c1625', x, y + 10, x + 7, y + 3, x + 14, y + 10)
        for x in range(26, W, 28): b.r('#56728c', x, y + 2, 1, 1)
    for x in (0, 256):  # gusset plates
        for y in (24, 170): b.p('#22384f', x - 8, y + 4, x + 32, y + 4, x + 32, y + 24, x + 22, y + 32, x, y + 32, x - 8, y + 24); rivets(b, x - 4, y + 8, x + 28, y + 8, 6, '#6b859f'); rivets(b, x - 4, y + 24, x + 28, y + 24, 6, '#6b859f')
    # cables and a service walk with its railing
    for k in range(4):
        pts = []
        for i in range(33): pts += [i * 16, 52 + k * 5 + abs(math.sin(i * math.pi / 16)) * (16 + 5 * k)]
        b.l('#0a1220', *pts, w=2)
    b.r('#0d1828', 24, 246, 232, 5); b.r('#3f5d7b', 24, 246, 232, 1)
    for x in range(28, 256, 24): b.r('#24394f', x, 222, 2, 24)
    b.r('#2f4862', 24, 222, 232, 2); b.r('#24394f', 24, 234, 232, 1)
    for x, y in ((60, 50), (316, 196)):
        glow(im, x, y + 3, 16, '#ffb765', 60, 5); cone(im, x, y + 4, 4, 34, 96, '#ffb765', 26, 5)
        b.r(N0, x - 5, y - 4, 11, 6); b.r('#ffe2ae', x - 3, y + 1, 7, 2)
    b.r('#5c161f', 268, 100, 5, 7); b.r(R3, 269, 101, 3, 4)
    return im


# ------------------------------------------------------------------ flooded harbour works (seen dry above the surface too)
def flooded():
    H = 288
    im, b = sheet(H, '#0e202a')
    for y in range(0, H, 48):
        for x in range(-64, W, 128):
            q = b.at(x + (64 if (y // 48) % 2 else 0), y)
            q.r('#12282f' if rng.random() > .5 else '#132b36', 1, 1, 126, 46); q.r('#1c3a44', 1, 1, 126, 1); q.r('#0a161e', 0, 47, 128, 1); q.r('#0a161e', 127, 0, 1, 48)
    specks(im, (0, 0, W, H), ['#1c3a44', '#0a161e', '#17323c'], 420)
    # arches of the old pump hall
    for x in (40, 296):
        b.r('#08131a', x, 92, 92, 196); b.draw.pieslice((x, 60, x + 91, 126), 180, 360, '#08131a')
        b.draw.arc((x - 3, 57, x + 94, 129), 180, 360, '#254650', 3)
        b.r('#254650', x - 3, 92, 3, 196); b.r('#254650', x + 92, 92, 3, 196)
        for u in range(x + 9, x + 90, 14): b.r('#152c36', u, 74 + abs(u - x - 46) // 5, 3, 214); b.r('#22424c', u, 74 + abs(u - x - 46) // 5, 1, 214)
        for y in (128, 196, 262): b.r('#152c36', x, y, 92, 4); b.r('#22424c', x, y, 92, 1)
    # mains: two big pipes and a riser with a valve wheel
    pipe(b, (0, 30, 512, 30), 20, '#1f4048', '#3a6a70', '#12262c'); pipe(b, (0, 54, 512, 54), 9, '#3b2d28', '#6a4a3a', '#221a18')
    for x in range(34, W, 85): flange(b, x, 30, 20, False, '#2a525a', '#4f8a8e')
    for x in (176, 432):
        pipe(b, (x, 40, x, 288), 15, '#1b3a43', '#33616a', '#0f232a')
        for y in (110, 206): flange(b, x, y, 15, True, '#2a525a', '#4f8a8e')
        b.draw.ellipse((x - 14, 142, x + 14, 170), None, '#7a4431', 3); b.l('#7a4431', x - 13, 156, x + 13, 156, w=2); b.l('#7a4431', x, 143, x, 169, w=2); b.r('#c79d2e', x - 2, 154, 5, 5)
    # drowned switch cabinets
    for x in (206, 226, 462):
        panel(b, x, 178, 19 if x < 400 else 44, 110, '#17303a', '#2f5660', '#08131a')
        b.r('#0a161e', x + 4, 186, 11 if x < 400 else 34, 14); b.r('#28505a', x + 5, 187, 5, 2)
        for y in range(210, 280, 9): b.r('#0e2029', x + 4, y, 11 if x < 400 else 34, 3)
    for x in (10, 142, 250, 390, 480): stain(im, x, 64, 22, 120, '#3b2d28', 75)
    for x in (150, 420): stain(im, x, 60, 40, 170, '#1f5a50', 60)
    # weed on the ledges
    for x in range(0, W, 7):
        if rng.random() > .55: b.l('#1a4a40', x, 288, x + rng.randrange(-3, 4), 288 - rng.randrange(6, 20))
    return im


# ------------------------------------------------------------------ inside the great pipe (176 px high, whole section)
def pipe_room():
    H = 176
    im, b = sheet(H)
    ramp = ['#08151c', '#0c1f28', '#122c37', '#1a3c48', '#21495a', '#1f4553', '#193a47', '#132d38', '#0e212b', '#0a1820', '#071218']
    for y in range(H):
        t = y / (H - 1) * (len(ramp) - 1)
        i = int(t); c = mix(ramp[i], ramp[min(len(ramp) - 1, i + 1)], round((t - i) * 4) / 4)
        b.r(c, 0, y, W, 1)
    for x in range(0, W, 128):  # ring joints bend with the wall
        for y in range(H):
            u = 1 - abs(y / (H - 1) * 2 - 1)
            dx = round(math.sin(u * math.pi / 2) * 9)
            b.r('#071218', x + 2 - dx, y, 12, 1); b.r(mix('#1c3f4b', '#3a6c78', u), x + 4 - dx, y, 7, 1); b.r(mix('#28505c', '#5d98a0', u), x + 4 - dx, y, 1, 1)
        for k in range(13):
            y = 7 + k * 13.4; u = 1 - abs(y / (H - 1) * 2 - 1); dx = round(math.sin(u * math.pi / 2) * 9)
            b.r('#7fb4b8', x + 7 - dx, y, 2, 2)
        for y in range(H):
            u = 1 - abs(y / (H - 1) * 2 - 1); dx = round(math.sin(u * math.pi / 2) * 9)
            b.r('#0e2630', x + 70 - dx, y, 1, 1)
    for _ in range(110):  # scour marks along the flow
        x, y = rng.randrange(W), rng.randrange(8, H - 8)
        b.r(rng.choice(['#2b5a68', '#0f2a35', '#397080']), x, y, rng.randrange(8, 44), 1)
    for x in (40, 296):
        glow(im, x, 24, 20, '#8fe0dc', 50, 5); b.r('#071218', x - 8, 18, 17, 8); b.r('#c8f4ee', x - 6, 21, 13, 2)
    for x in (100, 360): stain(im, x, 40, 34, 120, '#3b2d28', 60)
    stencil(b, 'P-2', 168, 80, '#3a6c78', 5)
    return im


# ------------------------------------------------------------------ cargo hold of the ship
def hold():
    H = 160
    im, b = sheet(H, '#0d1725')
    for x in range(0, W, 64):
        b.r('#111e30', x, 0, 62, H); b.r('#18293f', x, 0, 62, 1); b.r('#0a1220', x + 62, 0, 2, H)
        rivets(b, x + 3, 12, x + 59, 12, 8, '#233952'); rivets(b, x + 3, 92, x + 59, 92, 8, '#233952')
    # lashed cargo in the dark behind the frames
    x = 24
    while x < W - 40:
        w, h = rng.choice([(44, 40), (58, 34), (38, 52), (50, 28)])
        c = rng.choice(['#22303a', '#2a2a2c', '#1c2f40', '#33291f'])
        b.r(N0, x - 1, H - 13 - h, w + 2, h + 2); b.r(c, x, H - 12 - h, w, h); b.r(mix(c, N7, .3), x, H - 12 - h, w, 1)
        for u in range(6, w, 12): b.r(mix(c, N0, .4), x + u, H - 10 - h, 1, h - 2)
        b.l('#5c4a2a', x, H - 12 - h + 9, x + w - 1, H - 12 - h + 15, w=2)
        x += w + rng.choice([10, 26, 60])
    for x in range(12, W, 64):  # frames of the hull
        b.r(N0, x - 1, 0, 11, H); b.r('#1c2f47', x, 0, 9, H); b.r('#36526e', x, 0, 1, H); b.r('#0f1b2b', x + 6, 0, 3, H)
        b.p('#1c2f47', x - 16, 0, x + 25, 0, x + 9, 20, x, 20); b.l('#36526e', x - 15, 1, x, 20)
    b.r(N0, 0, 58, W, 9); b.r('#22384f', 0, 59, W, 7); b.r('#3f5d7b', 0, 59, W, 1)
    pipe(b, (0, 34, 512, 34), 7, '#3a4450', '#66737f', '#1f262e'); pipe(b, (0, 45, 512, 45), 4, '#5a3324', '#8a5236', '#331d16')
    for x in (74, 330):
        lamp(im, x, 24, 24, '#e8a458', 34, 126, 40)
    b.r('#0f1a28', 0, H - 6, W, 6); b.r('#2c4560', 0, H - 6, W, 1)
    return im


# ------------------------------------------------------------------ engine room
def engine():
    H = 352
    im, b = sheet(H, '#121822')
    for y in range(0, H, 44):
        for x in range(0, W, 64): b.r('#161e2a', x + 1, y + 1, 62, 42); b.r('#1f2a38', x + 1, y + 1, 62, 1)
    for x in range(20, W, 128):
        b.r(N0, x - 1, 0, 12, H); b.r('#202c3b', x, 0, 10, H); b.r('#3a4b5e', x, 0, 1, H); b.r('#111924', x + 7, 0, 3, H)
    # the main engine: a row of tall cylinder heads over the crankcase, exhaust trunk along the top
    base = H - 4
    b.r(N0, 40, base - 74, 432, 76); b.r('#24303c', 42, base - 72, 428, 72); b.r('#4a5b6b', 42, base - 72, 428, 2); b.r('#171f29', 42, base - 20, 428, 20)
    for x in range(56, 452, 48):
        b.r(N0, x, base - 60, 36, 34); b.r('#1b2530', x + 2, base - 58, 32, 30); b.r('#3a4b5a', x + 2, base - 58, 32, 1); b.draw.ellipse((x + 9, base - 52, x + 27, base - 34), '#2c3a47', '#4a5b6b')
        rivets(b, x + 4, base - 30, x + 31, base - 30, 9, '#6b7c8b')
    for x in range(58, 440, 64):
        b.r(N0, x - 1, base - 158, 42, 88); b.r('#2c3a48', x, base - 157, 40, 86); b.r('#55687a', x, base - 157, 2, 86); b.r('#1a232e', x + 31, base - 157, 9, 86)
        for y in range(base - 148, base - 78, 9): b.r('#1f2a36', x + 5, y, 25, 4)
        b.r('#3b4b5b', x - 4, base - 168, 48, 12); b.r('#6b7f90', x - 4, base - 168, 48, 1); b.r('#8a4522', x + 6, base - 176, 28, 9); b.r('#c06a34', x + 6, base - 176, 28, 1)
        b.l('#7a4431', x + 34, base - 172, x + 50, base - 188, x + 50, base - 210, w=6); b.l('#b06a40', x + 33, base - 173, x + 49, base - 189, w=1)
        b.r('#c79d2e', x + 12, base - 100, 7, 3)
    pipe(b, (0, base - 220, 512, base - 220), 26, '#4a372e', '#80604a', '#2a1f1c')
    for x in range(30, W, 96): flange(b, x, base - 220, 26, False, '#5d463a', '#98755a')
    # walkway with its railing, gauges, small bore pipes
    b.r(N0, 0, base - 262, W, 7); b.r('#36424f', 0, base - 261, W, 5); b.r('#66788a', 0, base - 261, W, 1)
    for x in range(8, W, 32): b.r('#2b3846', x, base - 288, 2, 26)
    b.r('#46586a', 0, base - 289, W, 2); b.r('#2b3846', 0, base - 276, W, 1)
    for i, (y, c, hi, lo) in enumerate([(12, '#26505a', '#4f9096', '#143038'), (24, '#3a4450', '#66737f', '#1f262e'), (33, '#5a3324', '#8f583a', '#331d16')]): pipe(b, (0, y, 512, y), 7 if i < 2 else 4, c, hi, lo)
    for x in (150, 178, 406):
        b.r(N0, x - 2, 48, 22, 26); b.r('#2b3846', x, 50, 18, 22); b.draw.ellipse((x + 2, 52, x + 15, 65), '#cfd8dc', '#0a0f16'); b.l('#a8242f', x + 8, 59, x + 12, 55)
    for x in (92, 300, 470): lamp(im, x, 84, 22, '#ffb055', 40, 210, 60)
    for x in (44, 210, 380): stain(im, x, base - 72, 40, 40, '#0a0d12', 90)
    return im


def bilge():
    H = 288
    im, b = sheet(H, '#0d1b24')
    for y in range(0, H, 36):
        for x in range(0, W, 72): b.r('#10222d', x + 1, y + 1, 70, 34); b.r('#19323e', x + 1, y + 1, 70, 1)
    for x in range(0, W, 72):
        b.r(N0, x - 1, 0, 14, H); b.r('#1b3440', x, 0, 12, H); b.r('#32596a', x, 0, 1, H); b.r('#0d1c25', x + 8, 0, 4, H)
        for y in range(20, H, 52): b.draw.ellipse((x + 3, y, x + 9, y + 12), '#08131a')
    for y in (96, 210): b.r(N0, 0, y, W, 12); b.r('#1b3440', 0, y + 1, W, 10); b.r('#32596a', 0, y + 1, W, 1)
    pipe(b, (0, 60, 200, 60, 230, 90, 230, 288), 14, '#4a2f26', '#84543c', '#281a16'); pipe(b, (262, 0, 262, 150, 300, 180, 512, 180), 14, '#1f4048', '#3a6a70', '#12262c')
    for x in (60, 150): flange(b, x, 60, 14, False, '#5d3b2f', '#98624a')
    for x in (340, 430): flange(b, x, 180, 14, False, '#2a525a', '#4f8a8e')
    for x in (12, 130, 310, 400): stain(im, x, 12, 40, 190, '#5a3324', 80)
    specks(im, (0, 0, W, H), ['#244855', '#0a161e', '#5a3324'], 300)
    return im


# ------------------------------------------------------------------ holding cells, long out of use (명세 36)
def cells():
    H = 256
    im, b = sheet(H, '#12181f')
    for x in range(0, W, 64):
        for y in range(0, H, 40): b.r(rng.choice(['#161d25', '#151b23', '#182028']), x + 1, y + 1, 62, 38)
    b.r('#19272d', 0, 150, W, 106); b.r('#24383f', 0, 150, W, 2)       # old green dado, peeling
    for _ in range(46):
        x, y, w = rng.randrange(W), rng.randrange(154, 236), rng.randrange(5, 22)
        b.r('#151b23', x, y, w, rng.randrange(3, 10)); b.r('#2a4249', x, y, w, 1)
    stop = 236
    for i, x in enumerate((14, 142, 270, 398)):
        b.r(N0, x, 98, 100, stop - 98); b.r('#0a0e13', x + 4, 102, 92, stop - 102)        # the empty room behind the bars
        b.r('#0f151c', x + 4, 102, 92, 66); b.r('#141b23', x + 4, 168, 92, 1)
        b.r('#1b242d', x + 12, 112, 20, 13); b.r('#26323d', x + 13, 113, 18, 1)           # air slot
        if i != 2:
            b.r('#1c242c', x + 40, 206, 50, 5); b.r('#2f3b46', x + 40, 206, 50, 1); b.r('#1c242c', x + 43, 211, 3, 23); b.r('#1c242c', x + 84, 211, 3, 23)  # bare bed frame
        b.r('#2a333d', x - 2, 94, 104, 6); b.r('#4b5967', x - 2, 94, 104, 1); b.r('#2a333d', x - 2, 94, 4, stop - 94); b.r('#2a333d', x + 98, 94, 4, stop - 94)
        for u in range(x + 9, x + 98, 10): b.r('#333e49', u, 100, 3, stop - 100); b.r('#56636f', u, 100, 1, stop - 100)
        for y in (128, 190): b.r('#2a333d', x, y, 100, 4); b.r('#4b5967', x, y, 100, 1)
        b.r('#3a2620', x + 60, 150, 14, 14); b.r('#6a4432', x + 61, 151, 12, 1); b.r('#0a0e13', x + 66, 155, 2, 5)     # lock plate
        b.r('#3a4650', x + 36, 70, 28, 17); b.r('#6a7884', x + 36, 70, 28, 1)     # the number is written by the game (every cell its own)
    for x in (0, 128, 256, 384):
        b.r('#0d1218', x - 2, 0, 8, H); b.r('#212a33', x, 0, 3, H)
    b.r('#0d1218', 0, 28, W, 14); b.r('#232e39', 0, 29, W, 11); b.r('#3d4a57', 0, 29, W, 1)
    for x in range(10, W, 26): b.r('#0d1218', x, 33, 14, 4)
    for x in (30, 200, 330, 470): stain(im, x, 42, 24, 92, '#33271f', 80)
    b.l('#0b0f14', 236, 44, 244, 70, 238, 92, 250, 120); b.l('#0b0f14', 500, 60, 492, 90, 502, 118)
    b.r('#10161c', 0, stop, W, 20); b.r('#2a343e', 0, stop, W, 1)
    return im


# ------------------------------------------------------------------ central control: a wide window over the harbour
def control():
    H = 288
    im, b = sheet(H, '#0c1524')
    for x in range(0, W, 64):
        panel(b, x, 0, 64, 62, '#111d30', '#233753', '#080e19'); panel(b, x, 168, 64, 120, '#111d30', '#233753', '#080e19')
        b.r('#0a1220', x + 8, 176, 48, 40); b.r('#1b2c45', x + 8, 176, 48, 1)
    # the window: transparent panes
    im.paste((0, 0, 0, 0), (0, 64, W, 160))
    layer = canvas(W, H); d = ImageDraw.Draw(layer)
    d.rectangle((0, 64, W, 160), rgb('#123449', 84))
    for x in range(-60, W, 128):
        d.polygon([(x + 60, 64), (x + 92, 64), (x + 30, 160), (x - 2, 160)], rgb('#9fd6de', 16)); d.polygon([(x + 100, 64), (x + 108, 64), (x + 46, 160), (x + 38, 160)], rgb('#9fd6de', 16))
    im.alpha_composite(layer)
    for x in (0, 128, 256, 384): b.r('#080e19', x - 3, 60, 10, 108); b.r('#22365280'[:7], x - 2, 60, 8, 108); b.r('#4a6787', x - 2, 60, 1, 108)
    b.r('#080e19', 0, 58, W, 7); b.r('#2a4364', 0, 59, W, 5); b.r('#5d80a3', 0, 59, W, 1)
    b.r('#080e19', 0, 159, W, 10); b.r('#2a4364', 0, 160, W, 7); b.r('#5d80a3', 0, 160, W, 1)
    b.r('#2f7f86', 0, 50, W, 2); b.r('#8fe0dc', 0, 50, W, 1)
    b.r('#1c5560', 0, 226, W, 2)
    for x in range(0, W, 64):  # status rows
        for k in range(7): b.r(rng.choice(['#2f7f86', '#1c4b57', '#57b3b3', '#1a2f45', '#8a6a2c']), x + 12 + k * 6, 184, 4, 2)
        for y in range(192, 212, 5): b.r('#1f4b5a', x + 12, y, rng.randrange(12, 38), 1)
        for y in range(238, 282, 6): b.r('#0a1220', x + 8, y, 48, 3)
    for x in (64, 320): lamp(im, x + 14, 14, 100, '#a9dbe0', 20, 250, 34)
    return im


ROOMS = {'box': box, 'shed': shed, 'truss': truss, 'flooded': flooded, 'pipe': pipe_room, 'hold': hold, 'engine': engine, 'bilge': bilge, 'cells': cells, 'control': control}


# ================================================================== terrain materials: 256x256, seamless, world-anchored
M = 256


def mat(bg):
    im = canvas(M, M)
    b = Pen(im)
    b.r(bg, 0, 0, M, M)
    return im, b


def m_quay():
    im, b = mat('#1a2431')
    for y in range(0, M, 64):
        for x in range(-64, M, 128):
            q = b.at(x + (64 if (y // 64) % 2 else 0), y)
            q.r(rng.choice(['#1c2735', '#1b2533', '#1e2937']), 1, 1, 126, 62); q.r('#26323f', 1, 1, 126, 1); q.r('#121a25', 0, 63, 128, 1); q.r('#121a25', 127, 0, 1, 64)
    specks(im, (0, 0, M, M), ['#26323f', '#141d28', '#212c39'], 420)
    for x in (40, 170): b.r('#0b1119', x, 88, 12, 8); b.r('#2f3c4a', x, 88, 12, 1); stain(im, x, 96, 12, 60, '#0b1119', 110)
    return im


def m_girder():
    im, b = mat('#0c1523')
    for x in range(0, M, 64):
        for y in range(0, M, 64):
            b.l('#16243a', x, y, x + 64, y + 64, w=7); b.l('#16243a', x + 64, y, x, y + 64, w=7)
            b.l('#223752', x, y - 3, x + 64, y + 61); b.l('#223752', x + 64, y - 3, x, y + 61)
    for x in range(0, M, 64):
        for y in range(0, M, 64):
            for ox, oy in ((0, 0), (32, 32)):
                b.r('#0a1220', x + ox - 9, y + oy - 9, 18, 18); b.r('#1b2c45', x + ox - 8, y + oy - 8, 16, 16); b.r('#2c4563', x + ox - 8, y + oy - 8, 16, 1)
                for u, v in ((-6, -5), (4, -5), (-6, 4), (4, 4)): b.r('#4a6784', x + ox + u, y + oy + v, 2, 2)
    # the pattern wraps: draw the parts that cross the seam once more
    seam = im.crop((0, 0, 10, M)); im.paste(seam, (0, 0))
    for y in range(0, M, 64):
        b.r('#0a1220', M - 9, y - 9, 9, 18); b.r('#1b2c45', M - 8, y - 8, 8, 16); b.r('#2c4563', M - 8, y - 8, 8, 1)
        b.r('#4a6784', M - 6, y - 5, 2, 2); b.r('#4a6784', M - 6, y + 4, 2, 2)
    for x in range(0, M + 1, 64):
        b.r('#0a1220', x - 9, M - 9, 18, 9); b.r('#1b2c45', x - 8, M - 8, 16, 8); b.r('#2c4563', x - 8, M - 8, 16, 1)
        for u in (-6, 4): b.r('#4a6784', x + u, M - 5, 2, 2)
    return im


def m_shed():
    im, b = mat('#152030')
    for y in range(0, M, 64):
        for x in range(0, M, 64):
            b.r(rng.choice(['#172334', '#162132', '#192637']), x + 1, y + 1, 62, 62); b.r('#22324700'[:7], x + 1, y + 1, 62, 1); b.r('#0d1520', x + 62, y, 2, 64); b.r('#0d1520', x, y + 62, 64, 2)
            for u, v in ((4, 4), (57, 4), (4, 56), (57, 56)): b.r('#31475f', x + u, y + v, 2, 2)
    for x, y in ((64, 0), (192, 128)):
        for k in range(8): b.r('#0f1825', x + 10, y + 12 + k * 5, 42, 2)
    specks(im, (0, 0, M, M), ['#22324a', '#0f1825'], 180)
    return im


def m_facility():
    im, b = mat('#13232c')
    for y in range(0, M, 32):
        for x in range(-32, M, 64):
            q = b.at(x + (32 if (y // 32) % 2 else 0), y)
            q.r(rng.choice(['#152832', '#14262f', '#172b35']), 1, 1, 62, 30); q.r('#1f3a45', 1, 1, 62, 1); q.r('#0c1820', 0, 31, 64, 1); q.r('#0c1820', 63, 0, 1, 32)
    specks(im, (0, 0, M, M), ['#1f3a45', '#0e1c24', '#1a3f3c'], 380)
    pipe(b, (0, 150, 256, 150), 9, '#23424c', '#41707a', '#142a32'); pipe(b, (0, 164, 256, 164), 5, '#4a2f26', '#7a503c', '#281a16')
    for x in (30, 158): flange(b, x, 150, 9, False, '#2d5560', '#5a9098')
    return im


def m_pipe():
    im, b = mat('#12262f')
    for y in range(0, M, 64):
        b.r('#152c36', 0, y + 1, M, 40); b.r('#193541', 0, y + 8, M, 12); b.r('#0c1a21', 0, y + 60, M, 4)
    for x in range(0, M, 128):
        b.r('#0c1a21', x, 0, 14, M); b.r('#23464f', x + 2, 0, 10, M); b.r('#3f717a', x + 2, 0, 1, M)
        for y in range(6, M, 16): b.r('#6fa2a8', x + 6, y, 3, 3)
    return im


def m_hull():
    im, b = mat('#141d2b')
    for y in range(0, M, 32):
        for x in range(-64, M, 128):
            q = b.at(x + (48 if (y // 32) % 2 else 0), y)
            q.r(rng.choice(['#162031', '#152030', '#182335']), 1, 1, 126, 30); q.r('#22314600'[:7], 1, 1, 126, 1); q.r('#0c131e', 0, 31, 128, 1); q.r('#0c131e', 127, 0, 1, 32)
    for x in (20, 150): stain(im, x, 30, 20, 90, '#5a3324', 80)
    specks(im, (0, 0, M, M), ['#22324a', '#0d1520', '#3a2a26'], 260)
    return im


def m_deck():
    im, b = mat('#182330')
    for y in range(0, M, 16):
        for x in range(0, M, 16):
            b.l('#22303f', x + 3, y + 6, x + 7, y + 2); b.l('#22303f', x + 9, y + 10, x + 13, y + 14)
    for x in range(0, M, 128): b.r('#0e1620', x, 0, 2, M); b.r('#2a3a4b', x + 2, 0, 1, M)
    for y in (64, 192): b.r('#0e1620', 0, y, M, 2)
    return im


def m_bulk():
    im, b = mat('#17212d')
    for x in range(0, M, 64):
        b.r('#19242f', x + 1, 0, 40, M); b.r('#26343f', x, 0, 1, M); b.r('#0d141c', x + 44, 0, 3, M); b.r('#22303c', x + 47, 0, 14, M); b.r('#35475560'[:7], x + 47, 0, 1, M); b.r('#101821', x + 58, 0, 3, M)
    for y in (0, 128): b.r('#0d141c', 0, y, M, 2); b.r('#2a3946', 0, y + 2, M, 1); rivets(b, 6, y + 8, M - 6, y + 8, 14, '#435563')
    for x in (90, 214): stain(im, x, 6, 20, 90, '#4a2c22', 70)
    return im


def m_machine():
    im, b = mat('#1b222b')
    for x in range(0, M, 64):
        for y in range(0, M, 64):
            panel(b, x, y, 64, 64, '#202934', '#3a4956', '#0b1016')
            if (x + y) // 64 % 3 == 0:
                for k in range(8): b.r('#11171e', x + 10, y + 12 + k * 5, 44, 3); b.r('#303d49', x + 10, y + 15 + k * 5, 44, 1)
            elif (x + y) // 64 % 3 == 1:
                b.draw.ellipse((x + 14, y + 14, x + 50, y + 50), '#141b23', '#46566400'[:7]); b.draw.ellipse((x + 22, y + 22, x + 42, y + 42), '#2a3642', '#5d6f7e'); b.r('#8aa0b0', x + 30, y + 30, 4, 4)
            else:
                b.r('#0f151c', x + 10, y + 12, 30, 18); b.r('#1c5560', x + 12, y + 14, 26, 14); b.r('#57b3b3', x + 14, y + 17, 14, 1); b.r('#57b3b3', x + 14, y + 21, 9, 1); b.r('#d8782a', x + 46, y + 14, 5, 5); b.r('#c79d2e', x + 46, y + 23, 5, 5)
                b.r('#11171e', x + 10, y + 40, 44, 12)
            for u, v in ((3, 3), (59, 3), (3, 59), (59, 59)): b.r('#66788a', x + u, y + v, 2, 2)
    return im


def m_cell():
    im, b = mat('#161b21')
    for y in range(0, M, 64):
        for x in range(0, M, 128):
            q = b.at(x + (64 if (y // 64) % 2 else 0), y)
            q.r('#181e25', 1, 1, 126, 62); q.r('#232b34', 1, 1, 126, 1); q.r('#0d1116', 0, 63, 128, 1); q.r('#0d1116', 127, 0, 1, 64)
    specks(im, (0, 0, M, M), ['#232b34', '#0f1419', '#1d2a2c'], 420)
    b.l('#0c1014', 30, 0, 38, 24, 32, 44, 46, 70, 40, 96); b.l('#0c1014', 200, 128, 190, 150, 202, 172, 196, 200)
    return im


def m_control():
    im, b = mat('#101a2a')
    for x in range(0, M, 64):
        for y in range(0, M, 32): b.r('#121e30', x + 1, y + 1, 62, 30); b.r('#1f3049', x + 1, y + 1, 62, 1); b.r('#0a111c', x, y + 31, 64, 1); b.r('#0a111c', x + 63, y, 1, 32)
    for y in (48, 176): b.r('#1c5560', 0, y, M, 1)
    return im


def m_warehouse():
    im, b = mat('#121c2b')
    for x in range(0, M, 8): b.r('#16233500'[:7], x, 0, 4, M); b.r('#1e2f45', x, 0, 1, M)
    for y in range(0, M, 64): b.r('#0b121d', 0, y, M, 3); b.r('#2a3e56', 0, y + 3, M, 1)
    return im


MATS = {'quay': m_quay, 'girder': m_girder, 'shed': m_shed, 'facility': m_facility, 'pipe': m_pipe, 'hull': m_hull, 'deck': m_deck, 'bulk': m_bulk, 'machine': m_machine, 'cell': m_cell, 'control': m_control, 'warehouse': m_warehouse}

if __name__ == '__main__':
    out = {'rooms': {}, 'materials': {}}
    for name, make in ROOMS.items():
        out['rooms'][name] = save(make(), f'room_{name}.png')
    cols = 4
    big = canvas(M * cols, M * math.ceil(len(MATS) / cols))
    for i, (name, make) in enumerate(MATS.items()):
        big.paste(make(), (M * (i % cols), M * (i // cols)))
        out['materials'][name] = i
    out['mat'] = {**save(big, 'materials.png'), 'cols': cols, 'size': M}
    (OUT / 'rooms.json').write_text(json.dumps(out, indent=1) + '\n')
    print('rooms', list(out['rooms']), 'materials', len(MATS))
