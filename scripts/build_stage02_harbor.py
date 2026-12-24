"""Night harbour backdrop of STAGE 02: sky, far city, cargo ship, quay cranes, container yard, waves (parallax layers).

    python3 scripts/build_stage02_harbor.py    → assets/characters/stage02/harbor_*.png + harbor.json

Every layer repeats sideways. `ground` = the row of a layer that stands on the horizon / quay.
"""
from harbor_pixels import *

rng = Random(202)
meta = {}


def tile(W, H):
    im = canvas(W, H)
    return im, Pen(im)


# ------------------------------------------------------------------ sky: 640 wide, does not repeat (opaque)
def sky():
    im = Image.new('RGBA', (640, 420), N0)
    bands(im, 0, 420, ['#050811', '#070c18', '#0a1222', '#0d192e', '#11223b', '#162c48', '#1d3954', '#27485f', '#335767'])
    b = Pen(im)
    for _ in range(70):
        x, y = rng.randrange(640), int(rng.random() ** 1.6 * 170)
        b.r(rng.choice(['#2b3b57', '#3d5070', '#5a6f8d']), x, y, 1, 1)
    glow(im, 512, 74, 58, '#5f86a3', 26, 6)
    for r, c in ((15, '#7d97ad'), (14, '#aebfcc'), (12, '#c3d0d8')):
        b.draw.ellipse((512 - r, 74 - r, 512 + r, 74 + r), c)
    for x, y, w, h in ((505, 66, 5, 3), (515, 71, 7, 4), (507, 79, 4, 2), (520, 64, 2, 2), (512, 84, 6, 2)):
        b.r('#9fb2c1', x, y, w, h)
    return save(im, 'harbor_sky.png')


def clouds():
    im, b = tile(1280, 170)
    for k in range(30):
        x, y, w = rng.randrange(1280), 8 + int(rng.random() * 140), rng.randrange(120, 330)
        c = rng.choice(['#0c1626', '#111e33', '#16283f'])
        for j in range(rng.randrange(3, 8)):
            ww, dx = int(w * (1 - abs(j - 2) * .16 - rng.random() * .1)), rng.randrange(-18, 18)
            for o in (-1280, 0, 1280):
                b.r(c + 'c0', x + dx + (w - ww) // 2 + o, y + j * 3, ww, 3)
        for o in (-1280, 0, 1280):
            b.r('#263c56b0', x + w * .2 + o, y - 1, w * .5, 1)
    return save(im, 'harbor_clouds.png')


# ------------------------------------------------------------------ far city beyond the bay, with a bridge
def city():
    W, H, base = 1280, 176, 168
    im, b = tile(W, H)
    lamps = []
    for z, (c, edge, lo, hi, p) in enumerate([('#1b3048', '#22405b', 34, 92, .34), ('#142539', '#1c344d', 22, 74, .5), ('#0e1a2b', '#17293f', 12, 48, .55)]):
        x = -6
        while x < W:
            w = rng.randrange(12, 34)
            k = .55 + .45 * math.sin(x * .009 + z * 1.7) * math.sin(x * .0041 + 2)  # clusters of towers, low stretches between
            h = int(lo + (hi - lo) * max(0, k) * (0.55 + rng.random() * .6))
            y = base - h
            b.r(c, x, y, w, h)
            b.r(edge, x, y, 1, h)
            if rng.random() > .5:
                b.r(c, x + w // 4, y - 4, w // 2, 4)
            if h > 66:
                b.r(c, x + w // 2, y - 15, 1, 15)
                lamps.append([x + w // 2, y - 16])
            for yy in range(y + 4, base - 3, 5):
                if rng.random() > .8:
                    continue
                for xx in range(x + 3, x + w - 2, 4):
                    if rng.random() < p * .55:
                        b.r(rng.choice(['#3f6a7e', '#35596f', '#5f8f9c', '#a9814f', '#d9a761', '#e8d3a6'] if z else ['#35566b', '#40647a', '#8a704f']), xx, yy, 2, 2 if z == 2 else 1)
            x += w + rng.randrange(0, 5)
    # cable bridge over the bay mouth
    deck = base - 25
    for x0, x1, x2, x3 in ((640, 742, 908, 1010),):
        b.r('#1d3148', x0 - 70, deck, x3 - x0 + 140, 4)
        b.r('#36536c', x0 - 70, deck, x3 - x0 + 140, 1)
        for px in (x1, x2):
            b.r('#1d3148', px - 3, deck - 74, 3, 99)
            b.r('#1d3148', px + 3, deck - 74, 3, 99)
            for yy in (deck - 70, deck - 44, deck - 18):
                b.r('#1d3148', px - 3, yy, 9, 3)
            b.r('#36536c', px - 3, deck - 74, 1, 99)
            lamps.append([px + 1, deck - 76])
        def cable(a, bb, ya, yb, sag):
            n = abs(bb - a)
            for i in range(n + 1):
                t = i / n
                y = ya + (yb - ya) * t + sag * 4 * t * (1 - t)
                x = a + (bb - a) * t
                b.r('#3a566e', x, y, 1, 1)
                if i % 9 == 0:
                    b.r('#22394f', x, y, 1, deck - y)
                if i % 12 == 0:
                    b.r('#ffe2ae', x, y - 1, 1, 1)
        cable(x1, x2, deck - 73, deck - 73, 62)
        cable(x0 - 60, x1, deck - 2, deck - 73, 8)
        cable(x2, x3 + 60, deck - 73, deck - 2, 8)
        for xx in range(x0 - 66, x3 + 68, 11):
            b.r('#ffd08a', xx, deck - 1, 1, 1)
        for xx in range(x0 - 60, x3 + 64, 27):
            b.r('#1d3148', xx, deck + 4, 2, 24)
    # haze and the light of the city on the water line
    im.alpha_composite(Image.composite(fade(im, '#2a5366', base - 62, base, 0, 120), Image.new('RGBA', im.size), im.getchannel('A')))
    b.r('#4d7f8c', 0, base, W, 1)
    b.r('#24465a', 0, base + 1, W, H - base - 1)
    m = save(im, 'harbor_city.png')
    return {**m, 'ground': base, 'beacons': [p for p in lamps if 0 <= p[0] < W]}


def sea():
    W, H = 1280, 190
    im = Image.new('RGBA', (W, H), N1)
    bands(im, 0, H, ['#24485c', '#1b3a4f', '#152f43', '#112538', '#0d1c2d', '#0a1524', '#08111d'])
    b = Pen(im)
    # broken reflections of the shore lights
    for _ in range(95):
        x, c = rng.randrange(W), rng.choice(['#a9814f', '#5f8f9c', '#d9a761', '#4b7f8f', '#8fb8bd'])
        l = rng.randrange(8, 74)
        for y in range(1, l):
            if rng.random() < .55 - y / l * .3:
                w = 1 + int(rng.random() * (2 + y * .10))
                b.r(mix(c, '#112538', min(.86, .30 + y / l * .6)), x - w // 2 + rng.randrange(-1, 2), y, w, 1)
    for _ in range(420):
        y = int(rng.random() ** 1.3 * (H - 4)) + 2
        w = 2 + int(rng.random() * (4 + y * .14))
        b.r(rng.choice(['#2b556a', '#20465b', '#1a394d']) if y < 90 else rng.choice(['#16314a', '#12283c']), rng.randrange(W), y, w, 1)
    return save(im, 'harbor_sea.png')


# ------------------------------------------------------------------ a container ship out on the water
BOXES = ['#23405a', '#1d4d57', '#4a5563', '#5b3a2f', '#2c3c55', '#374454', '#275a62']


def ship():
    W, H = 430, 124
    im, b = tile(W, H)
    wl = 118
    # hull: raked bow on the left, straight stern
    b.p('#0c1524', 6, 72, 420, 74, 414, wl, 34, wl)
    b.p('#15243a', 8, 73, 419, 75, 418, 84, 14, 84)
    b.l('#3a5670', 7, 72, 420, 74)
    b.r('#4a2430', 31, wl - 7, 384, 4)
    b.l('#22364f', 18, 92, 416, 92)
    for x in range(70, 410, 26):
        b.r('#101c2e', x, 84, 1, 28)
    mark(b, 196, 90, 1, '#7d97ad')
    # bridge castle near the stern
    b.r('#1b2c42', 330, 24, 40, 50); b.r('#2f4962', 330, 24, 40, 2); b.r('#24384f', 324, 34, 52, 5)
    for y in range(42, 70, 7):
        for x in range(333, 367, 6):
            b.r(rng.choice(['#ffd9a0', '#ffd9a0', '#6fa7b0', '#22364f']), x, y, 3, 3)
    b.r('#ffe2ae', 326, 36, 48, 1)
    b.r('#1b2c42', 346, 6, 3, 18); b.r('#1b2c42', 340, 12, 15, 1)
    b.r('#1b2c42', 378, 46, 14, 28); b.r('#c9702c', 378, 50, 14, 5)
    # deck cargo
    for x0, x1, hi in ((44, 322, 5), (396, 414, 2)):
        for x in range(x0, x1 - 17, 19):
            n = max(1, hi - rng.randrange(0, 3))
            for k in range(n):
                y = 66 - k * 8
                c = rng.choice(BOXES)
                b.r(mix(c, N1, .35), x, y, 18, 8)
                b.r(mix(c, '#4d6f86', .3), x, y, 18, 1)
                b.r(mix(c, N0, .55), x, y, 1, 8)
                for u in range(3, 17, 3):
                    b.r(mix(c, N0, .5), x + u, y + 2, 1, 5)
    for x in (20, 130, 236):
        b.r('#1b2c42', x, 22, 2, 50)
        b.r('#ffd9a0', x, 21, 2, 1)
    for x in (131, 237, 347):
        glow(im, x, 20 if x != 347 else 8, 7, '#ffd9a0', 90, 4)
    m = save(im, 'harbor_ship.png')
    return {**m, 'ground': wl, 'beacons': [[347, 5], [21, 20]]}


# ------------------------------------------------------------------ ship-to-shore cranes on the far quay
def girder(b, x0, y0, x1, y1, w, c, hi, lo):
    """Box beam between two points."""
    b.link((x0, y0), (x1, y1), (-w / 2, 0, w / 2, 0, w / 2, 1, -w / 2, 1), c)
    b.link((x0, y0), (x1, y1), (w / 2 - 1, 0, w / 2, 0, w / 2, 1, w / 2 - 1, 1), lo)
    b.link((x0, y0), (x1, y1), (-w / 2, 0, -w / 2 + 1, 0, -w / 2 + 1, 1, -w / 2, 1), hi)


def sts(im, x, base, up, tone, flip=1, load=None):
    """Quay crane standing at x; its boom reaches over the water (`up`: raised)."""
    b = Pen(im, x, base)
    c, hi, lo = tone
    f = lambda v: v * flip
    beam = -150
    def g(x0, y0, x1, y1, w): girder(b, f(x0), y0, f(x1), y1, w, c, hi, lo)
    for u in (0, 78):  # bogies
        b.r(lo, f(u) - 12, -8, 24, 8)
        for k in range(-10, 12, 6):
            b.r(N0, f(u) + k, -4, 4, 4)
    g(-2, -8, 6, beam, 8); g(80, -8, 72, beam, 8)
    g(0, -58, 79, -58, 7); g(3, -106, 75, -106, 5)
    g(2, -56, 75, -106, 3); g(77, -56, 4, -106, 3)
    g(4, -104, 72, beam, 3)
    # stair tower
    for k in range(9):
        y = -12 - k * 15
        b.l(hi, f(84 if k % 2 else 94), y, f(94 if k % 2 else 84), y - 15)
    b.r(lo, min(f(83), f(96)), -152, 1, 146); b.r(lo, max(f(83), f(96)), -152, 1, 146)
    # boom girder, apex, stays
    g(-4, beam - 3, 146, beam - 3, 9)
    apex = -212
    g(4, beam, 30, apex, 5); g(72, beam, 32, apex, 5); g(12, beam - 26, 60, beam - 26, 3)
    b.l(hi, f(31), apex, f(140), beam - 6)
    tip = None
    if up:
        a = math.radians(74)
        px, py = -4, beam - 3
        ex, ey = px - math.cos(a) * 140, py - math.sin(a) * 140
        g(px, py, ex, ey, 8)
        b.l(hi, f(30), apex, f(px - math.cos(a) * 92), py - math.sin(a) * 92)
        tip = (f(ex), ey)
    else:
        g(-146, beam - 3, -4, beam - 3, 8)
        b.l(hi, f(30), apex, f(-60), beam - 7); b.l(hi, f(30), apex, f(-132), beam - 7)
        tip = (f(-146), beam - 6)
        for k in range(-140, 0, 7):
            b.l(lo, f(k), beam - 1, f(k + 4), beam - 5)
        t = -96 if load is None else load
        b.r(lo, min(f(t - 9), f(t + 9)), beam + 1, 18, 5)
        b.r(hi, min(f(t + 10), f(t + 17)), beam + 2, 7, 8); b.r('#ffe2ae', min(f(t + 11), f(t + 16)), beam + 5, 5, 3)
        drop = 40 + abs(t) % 37
        for q in (-6, 5):
            b.r('#2d4660', f(t) + q, beam + 6, 1, drop)
        b.r(hi, f(t) - 11, beam + 6 + drop, 22, 2)
        if load is not None:
            cc = rng.choice(BOXES)
            b.r(cc, f(t) - 14, beam + 8 + drop, 28, 11); b.r(mix(cc, N8, .3), f(t) - 14, beam + 8 + drop, 28, 1)
            for u in range(-12, 13, 3): b.r(mix(cc, N0, .45), f(t) + u, beam + 10 + drop, 1, 8)
    # machinery house
    b.r(c, min(f(96), f(138)), beam - 25, 42, 18); b.r(hi, min(f(96), f(138)), beam - 25, 42, 1)
    b.r(lo, min(f(96), f(138)), beam - 10, 42, 3)
    for u in range(100, 134, 8): b.r('#ffd08a' if u % 3 else '#27405a', f(u), beam - 20, 4, 3)
    mark(Pen(im, x + min(f(48), f(62)), base - 78), 0, 0, 1, '#5f7f96')
    # lamps under the girder and on the legs
    for u in (-118, -44, 40, 104) if not up else (20, 60, 104):
        lx, ly = x + f(u), base + beam + 4
        cone(im, lx, ly, 2, 17, 64, '#ffc277', 34, 4)
        glow(im, lx, ly, 7, '#ffc277', 80, 4)
        Pen(im).r('#fff0cf', lx - 1, ly - 1, 3, 2)
    return [[x + f(31), base + apex - 3], [x + round(tip[0]), base + round(tip[1]) - 3]]


def cranes():
    W, H, base = 1536, 286, 268
    im, b = tile(W, H)
    dim = ('#1a2c45', '#2a4460', '#111e31')
    lit = ('#20364f', '#39597a', '#14243a')
    beacons = []
    # low sheds and lamps between the cranes
    for x, w, h in ((40, 150, 26), (560, 210, 30), (1010, 120, 24), (1330, 150, 28)):
        b.r('#12203a', x, base - h, w, h); b.r('#24405b', x, base - h, w, 1)
        for u in range(x + 6, x + w - 14, 22):
            b.r('#0c1728', u, base - h + 9, 15, h - 9)
            if rng.random() > .45: b.r('#c98f4e', u + 2, base - h + 5, 9, 2)
    beacons += sts(im, 250, base, False, lit, 1, -70)
    beacons += sts(im, 470, base, True, dim, 1)
    beacons += sts(im, 860, base, False, lit, 1, -112)
    beacons += sts(im, 1200, base, False, dim, 1, None)
    beacons += sts(im, 1420, base, True, lit, 1)
    # rows of boxes at their feet
    x = 0
    while x < W:
        n = rng.randrange(1, 5)
        for k in range(n):
            c = rng.choice(BOXES); y = base - 11 * (k + 1)
            b.r(mix(c, N1, .3), x, y, 27, 11); b.r(mix(c, N7, .25), x, y, 27, 1)
            for u in range(3, 26, 3): b.r(mix(c, N0, .5), x + u, y + 3, 1, 7)
        x += 28 if rng.random() > .12 else 58
    b.r('#0d182a', 0, base, W, H - base); b.r('#2d4a63', 0, base, W, 1)
    # haze at the feet, so the yard in front stands off
    im.alpha_composite(Image.composite(fade(im, '#1f4052', base - 110, H, 0, 110), Image.new('RGBA', im.size), im.getchannel('A')))
    m = save(im, 'harbor_cranes.png')
    return {**m, 'ground': base, 'beacons': [p for p in beacons if 0 <= p[0] < W]}


# ------------------------------------------------------------------ container yard behind the play field
def box(b, x, y, w, h, c, code=True):
    b.r(mix(c, N0, .62), x, y, w, h)
    b.r(c, x + 1, y + 1, w - 2, h - 3)
    b.r(mix(c, N7, .28), x + 1, y + 1, w - 2, 1)
    for u in range(5, w - 5, 5):
        b.r(mix(c, N0, .38), x + u, y + 5, 2, h - 11)
        b.r(mix(c, N7, .13), x + u + 2, y + 5, 1, h - 11)
    b.r(mix(c, N0, .45), x + 1, y + h - 5, w - 2, 3)
    if code:
        b.r(mix(c, N8, .45), x + w - 26, y + 8, 17, 2); b.r(mix(c, N8, .3), x + w - 22, y + 12, 11, 1)
    if rng.random() > .7:
        mark(b, x + 12, y + 11, 1, mix(c, N8, .4))


def mast(im, x, base, h):
    """High-mast yard light."""
    b = Pen(im, x, base)
    b.p('#16263c', -3, 0, 3, 0, 1, -h, -1, -h); b.r('#2c4763', -1, -h, 1, h)
    b.r('#16263c', -13, -h - 3, 27, 4); b.r('#2c4763', -13, -h - 3, 27, 1)
    for u in (-11, -4, 3, 10):
        glow(im, x + u, base - h + 2, 9, '#ffcf8f', 60, 4)
        b.r('#fff2d6', u - 1, -h + 1, 3, 2)
    cone(im, x, base - h + 3, 14, 92, h - 20, '#ffbf73', 26, 5)


def yard():
    W, H, base = 1536, 300, 286
    im, b = tile(W, H)
    dark = [mix(c, N1, .52) for c in BOXES]
    # rubber-tyred gantry over the stacks
    def rtg(x):
        q = Pen(im, x, base)
        for u in (0, 208):
            for d in (0, 22):
                q.r('#182a42', u + d, -196, 6, 190); q.r('#2f4b68', u + d, -196, 1, 190)
            for k in range(5): q.l('#182a42', u + 3, -16 - k * 36, u + 25, -50 - k * 36, w=2)
            q.r('#0f1c2e', u - 5, -9, 40, 9)
            for d in (-2, 12, 24): q.r('#060a14', u + d, -7, 8, 7)
        q.r('#1d3350', -10, -206, 254, 14); q.r('#3a5b7a', -10, -206, 254, 1); q.r('#101e32', -10, -194, 254, 2)
        hazard(q, -10, -201, 254, 3, 10, '#8a7430', '#1a2230')
        q.r('#14243a', 96, -190, 40, 7); q.r('#22395a', 142, -190, 16, 15); q.r('#ffe2ae', 144, -184, 12, 6)
        for u in (100, 130): q.r('#2f4b68', u, -183, 1, 40)
        q.r('#2f4b68', 90, -143, 52, 3)
        box(q, 86, -140, 60, 28, mix('#5b3a2f', N1, .3))
        for u in (20, 116, 212):
            glow(im, x + u, base - 191, 8, '#ffc277', 80, 4); q.r('#fff0cf', u - 1, -192, 3, 2)
            cone(im, x + u, base - 190, 3, 46, 130, '#ffbf73', 24, 4)
    mast(im, 90, base, 228); mast(im, 700, base, 206); mast(im, 1290, base, 236)
    rtg(330); rtg(960)
    x = -20
    while x < W:
        n = max(1, round(2.4 + 1.6 * math.sin(x * .011) + rng.random() * 1.2))
        gap = 366 < x + 40 < 560 or 996 < x + 40 < 1190
        n = min(n, 3) if gap else n
        w = 84
        for k in range(n):
            box(b, x + (k % 2) * rng.randrange(0, 3), base - 34 * (k + 1), w, 34, rng.choice(dark))
        x += w + (2 if rng.random() > .3 else rng.randrange(10, 46))
    b.r('#0a1322', 0, base, W, H - base); b.r('#22384e', 0, base, W, 1)
    im.alpha_composite(Image.composite(fade(im, '#0e2030', base - 130, H, 0, 150), Image.new('RGBA', im.size), im.getchannel('A')))
    return {**save(im, 'harbor_yard.png'), 'ground': base}


# ------------------------------------------------------------------ open water around the ship: three rows of swell
def waves():
    W, H = 1280, 150
    out = []
    for z, (c, hi, foam, amp, seed) in enumerate([('#112a3d', '#2b5a6e', '#4f8794', 4, 1), ('#0d2132', '#234c61', '#6ea5ad', 7, 2), ('#091826', '#1b3e53', '#93c4c6', 10, 3)]):
        im, b = tile(W, H)
        top = [0] * W
        for x in range(W):
            u = 2 * math.pi * x / W
            top[x] = 24 - amp * (abs(math.sin(u * (9 - z * 2) / 2 + seed)) ** 1.5 * 1.3 + .45 * math.sin(u * (17 - z * 3) + seed * 2))
        for x in range(W):
            y = round(top[x])
            b.r(c, x, y, 1, H - y)
            b.r(hi, x, y, 1, 1 + (z > 0))
            if top[x] < top[x - 1] and top[x] < 24 - amp * .85: b.r(foam, x, y - 1, 1, 1 + z // 2)
        for _ in range(150):
            x, y = rng.randrange(W), rng.randrange(28, H)
            b.r(mix(c, hi, rng.random() * .6), x, y, rng.randrange(4, 26), 1)
        out.append({**save(im, f'harbor_wave{z}.png'), 'ground': 24})
    return out


meta['sky'] = sky()
meta['clouds'] = clouds()
meta['city'] = city()
meta['sea'] = sea()
meta['ship'] = ship()
meta['cranes'] = cranes()
meta['yard'] = yard()
meta['waves'] = waves()
(OUT / 'harbor.json').write_text(json.dumps(meta, indent=1) + '\n')
print({k: (v['w'], v['h']) if isinstance(v, dict) else len(v) for k, v in meta.items()})
