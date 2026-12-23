"""Containers, vehicles and scenery props of STAGE 02 (천항그룹 : 밤의 항구), packed into one atlas.

    python3 scripts/build_stage02_props.py   → assets/characters/stage02/props.png + props.json

props.json: name → [x, y, w, h]. A prop stands on its bottom edge, centred (CheonhangRenderer); containers and the
other pictures of solids are exactly as large as the solid they show. Korean lettering is drawn by the game.
"""
from harbor_pixels import *
from build_stage02_rooms import pipe, flange, stain, specks

rng = Random(31)
sprites = {}


def new(w, h, bg=None):
    im = canvas(w, h)
    b = Pen(im)
    if bg: b.r(bg, 0, 0, w, h)
    return im, b


def put(name, im):
    assert name not in sprites, name
    sprites[name] = im


def edge(im, c=N0):
    """Dark outline around a prop with a transparent background."""
    a = im.getchannel('A').point(lambda v: 255 if v > 90 else 0)
    from PIL import ImageFilter
    grown = canvas(im.width + 2, im.height + 1)
    big = Image.new('L', grown.size); big.paste(a, (1, 1))
    mask = big.filter(ImageFilter.MaxFilter(3))
    grown.paste(Image.new('RGBA', grown.size, rgb(c)), (0, 0), mask)
    grown.alpha_composite(im, (1, 1))
    return grown


# ================================================================== containers
PAINTS = {'navy': '#24466f', 'teal': '#1f6a74', 'grey': '#55626f', 'rust': '#87452f', 'dark': '#2b3752', 'pale': '#8c9aa5'}


def container(w, h, paint, seed=0, marks=True, door=False):
    im, b = new(w, h, N0)
    r = Random(seed * 97 + w + h)
    c = PAINTS[paint]
    deep, dark, mid, light = mix(c, N0, .62), mix(c, N0, .38), mix(c, N0, .12), mix(c, N8, .34)
    top, bot, post = 7, 9, 9
    b.r(mid, 1, 1, w - 2, h - 2)
    x = post
    while x < w - post - 2:          # corrugated side
        b.r(dark, x, top, 2, h - top - bot); b.r(c, x + 2, top, 3, h - top - bot); b.r(light if r.random() > .06 else c, x + 5, top, 1, h - top - bot); b.r(mid, x + 6, top, 4, h - top - bot)
        x += 10
    for y in range(top, h - bot):   # night: the side falls into shadow downwards
        a = int(118 * max(0, (y - top) / (h - top - bot) - .18))
        if a: over(im, N0, (post, y, w - post * 2, 1), a)
    # frame: rails, posts, corner castings, fork pockets
    b.r(deep, 0, 0, w, 1); b.r('#c3d3dd', 0, 0, w, 1); b.r(light, 1, 1, w - 2, 1); b.r(c, 1, 2, w - 2, 4); b.r(deep, 1, 6, w - 2, 1)
    b.r(deep, 1, h - bot, w - 2, 1); b.r(dark, 1, h - bot + 1, w - 2, bot - 2); b.r(mid, 1, h - bot + 1, w - 2, 1)
    for x in (0, w - post):
        b.r(deep, x, 1, post, h - 2); b.r(c, x + 1, 2, post - 3, h - 4); b.r(light, x + 1, 2, 1, h - 4)
    for x in (0, w - 11):
        for y in (0, h - 8):
            b.r(N0, x, y, 11, 8); b.r('#5a6a78', x + 1, y + 1, 9, 6); b.r('#a9bac6', x + 1, y + 1, 9, 1); b.r('#0a0f16', x + 3, y + 3, 5, 2)
    if w > 120:
        for x in (w * .36, w * .64 - 14): b.r(N0, x, h - 7, 15, 5)
    # lettering and wear
    ink2 = mix(c, '#e6eef2', .74 if paint != 'pale' else .05) if paint != 'pale' else '#2a4a66'
    if marks and h >= 90:
        s = 3 if w >= 250 else 2
        mx, my = post + 14, 26 if h > 100 else 20
        if r.random() > .25 or w < 250:
            mark(b, mx, my, s, ink2)
            if w >= 250: stencil(b, 'CHEONHANG', mx + 17 * s, my + 10, ink2, 3)
        else:
            stencil(b, 'CHG', mx, my, ink2, 7)
        stencil(b, f'CHGU {r.randrange(100, 999)}{r.randrange(100, 999)} {r.randrange(10)}', w - post - 66, 12, ink2)
        stencil(b, r.choice(['22G1', '45G1', '42R1']), w - post - 34, 20, ink2)
        if w >= 250:
            for k in range(5): b.r(mix(ink2, c, .35), w - post - 40, h - 44 + k * 5, r.randrange(10, 26), 1)
    elif marks and w >= 100:
        mark(b, w // 2 - 7, (h - 13) // 2, 1, ink2)
    if door:                         # rear doors: locking bars and handles
        b.r(deep, post, top, w - post * 2, h - top - bot); b.r(mid, post + 1, top + 1, w - post * 2 - 2, h - top - bot - 2)
        b.r(deep, w // 2, top, 1, h - top - bot)
        for x in (w * .2, w * .38, w * .62, w * .8):
            b.r(N0, x - 1, top, 5, h - top - bot); b.r('#8ea1af', x, top + 1, 3, h - top - bot - 2); b.r('#c9d5dc', x, top + 1, 1, h - top - bot - 2)
            b.r('#5a6a78', x - 8, h * .6, 14, 4)
        mark(b, w // 2 - 15, 20, 2, ink2)
    for _ in range(max(3, w // 30)):
        x, y = r.randrange(post, w - post - 8), r.choice([h - bot - 3, r.randrange(top + 6, h - bot)])
        b.r(r.choice(['#5a3324', '#3a241e', dark]), x, y, r.randrange(3, 12), 1 + r.randrange(2))
    for _ in range(2):
        stain(im, r.randrange(post, w - 40), top, r.randrange(8, 20), h // 2, '#3a241e', 70)
    b.r('#c3d3dd', 11, 0, w - 22, 1)
    return im


for i, p in enumerate(['navy', 'teal', 'grey', 'rust', 'dark', 'pale']):
    put(f'box_288x128_{p}', container(288, 128, p, i))
for i, p in enumerate(['navy', 'teal', 'rust', 'grey']):
    put(f'box_256x128_{p}', container(256, 128, p, 10 + i))
    put(f'box_160x128_{p}', container(160, 128, p, 20 + i, door=p == 'grey'))
for (w, h), ps in {(192, 96): ['rust', 'teal'], (192, 80): ['navy'], (160, 96): ['rust'], (128, 64): ['teal'], (128, 96): ['rust']}.items():
    for i, p in enumerate(ps): put(f'box_{w}x{h}_{p}', container(w, h, p, 40 + w + h + i))


def lift():   # platform of the cargo lift: 96x48
    im, b = new(96, 48)
    panel(b, 0, 0, 96, 16, '#36506b', '#9fb6c8'); b.r('#c3d3dd', 0, 0, 96, 1); hazard(b, 2, 4, 92, 5, 12)
    for x in range(6, 92, 14): b.r(N0, x, 11, 8, 3)
    b.p(N0, 6, 16, 90, 16, 74, 47, 22, 47); b.p('#22384f', 9, 17, 87, 17, 72, 45, 24, 45); b.p('#0f1a29', 22, 20, 74, 20, 64, 41, 32, 41)
    for x in (10, 80): b.l('#4a6784', x, 18, 26 if x == 10 else 70, 44, w=2)
    b.r('#d8782a', 44, 24, 8, 6); b.r('#ffe2ae', 45, 25, 6, 2)
    return im


put('lift_96x48', lift())


# ================================================================== vehicles and other pictures of solids
def wheel(b, x, y, r=16):
    for q, c in ((r, '#05070c'), (r - 2, '#161c24'), (r - 5, '#0a0e14'), (r - 7, '#46545f'), (r - 9, '#2a343e')) if r > 9 else ((r, '#05070c'), (r - 2, '#1d2630'), (r - 4, '#5a6a77')):
        b.draw.ellipse((b.x + x - q, b.y + y - q, b.x + x + q, b.y + y + q), c)
    for i in range(6 if r > 11 else 0):
        a = i * math.pi / 3
        b.r('#9fb0bd', x + math.cos(a) * (r - 9) - .5, y + math.sin(a) * (r - 9) - .5, 2, 2)
    b.r('#6b7f8e', x - 1, y - 1, 3, 3)


def truck():   # trailer 256x112
    im, b = new(256, 112)
    im.alpha_composite(container(256, 80, 'teal', 5, marks=False), (0, 0))
    q = b.at(0, 0)
    mark(q, 84, 20, 3, '#bfe0de'); stencil(q, 'CHEONHANG', 136, 30, '#bfe0de', 3); stencil(q, 'LOGISTICS', 137, 50, '#7fb5b5', 2)
    b.r(N0, 0, 80, 256, 9); b.r('#2f3d4a', 0, 81, 256, 6); b.r('#5d6f7e', 0, 81, 256, 1)
    for x in range(8, 250, 22): b.r('#d8782a', x, 84, 5, 2)
    b.r('#0a0f16', 104, 89, 74, 14); b.r('#1b2530', 106, 90, 70, 10); b.r('#33424f', 106, 90, 70, 1)   # side guard, tool box
    b.r('#1b2530', 196, 88, 5, 20); b.r('#0a0f16', 192, 107, 13, 4)                                  # landing leg
    for x in (24, 60, 96): wheel(b, x, 95)
    b.r('#0a0f16', 0, 88, 4, 18); b.r('#a8242f', 0, 84, 4, 4)
    b.r('#ff5a50', 0, 85, 3, 2)
    return im


def cab():     # tractor, facing right: 80x80
    im, b = new(80, 80)
    b.p('#0a0f16', 0, 2, 40, 0, 60, 3, 74, 30, 79, 34, 79, 70, 0, 70)
    b.p('#24466f', 1, 3, 40, 1, 59, 4, 72, 31, 77, 35, 77, 66, 1, 66); b.p('#3a628f', 1, 3, 40, 1, 59, 4, 57, 7, 1, 7)
    b.r('#c3d3dd', 0, 2, 42, 1); b.l('#c3d3dd', 40, 0, 60, 3)
    b.p('#0a0f16', 38, 9, 58, 9, 70, 31, 38, 31); b.p('#28505f', 40, 11, 57, 11, 68, 30, 40, 30); b.p('#5fa0a8', 46, 11, 52, 11, 46, 30, 40, 30)
    b.r('#142a45', 1, 36, 76, 1); b.r('#142a45', 36, 8, 1, 58); b.r('#142a45', 62, 34, 1, 30)
    b.r('#9fb0bd', 42, 40, 9, 2)
    mark(b, 14, 16, 1, '#bfe0de')
    for y in (40, 45, 50): b.r('#0f1e33', 66, y, 11, 3)
    b.r('#ffe2ae', 72, 55, 6, 6); b.r('#fff6de', 73, 56, 4, 3); b.r('#d8782a', 74, 63, 4, 3)
    b.r('#0a0f16', 0, 66, 80, 5); b.r('#33424f', 0, 67, 80, 2)
    b.r('#0a0f16', 4, 8, 6, 30); b.r('#6b7f8e', 5, 8, 2, 30)   # exhaust stack
    wheel(b, 18, 64, 15); wheel(b, 58, 64, 15)
    return im


def tarp():    # covered cargo on a flat rack: 160x64
    im, b = new(160, 64)
    b.p(N0, 0, 1, 160, 1, 160, 54, 0, 54); b.p('#24404e', 1, 2, 159, 2, 159, 50, 1, 50); b.r('#b5cbd2', 0, 0, 160, 1); b.r('#4a7580', 1, 1, 158, 2)
    r = Random(4)
    for x in range(6, 156, 9):
        dx = r.randrange(-4, 5); b.l('#1a303c', x, 4, x + dx, 48, w=2); b.l('#335a66', x + 3, 4, x + 3 + dx, 40)
    for x in (30, 78, 128): b.l('#c79d2e', x, 1, x + 2, 50, w=2); b.r('#7c6220', x - 2, 46, 8, 5)
    b.p('#1a303c', 1, 44, 30, 50, 60, 45, 100, 50, 130, 45, 159, 50, 159, 53, 1, 53)
    b.r(N0, 0, 53, 160, 11); b.r('#4a3a2c', 2, 54, 156, 4); b.r('#7a604a', 2, 54, 156, 1)
    for x in (2, 74, 146): b.r('#4a3a2c', x, 58, 12, 6)
    return im


def barrier():   # 48x32
    im, b = new(48, 32)
    b.p(N0, 6, 0, 42, 0, 47, 31, 0, 31); b.p('#6a7682', 7, 1, 41, 1, 43, 16, 46, 30, 1, 30, 5, 16); b.r('#c8d2d9', 6, 0, 36, 1)
    b.p('#4a555f', 5, 18, 43, 18, 46, 30, 1, 30)
    hazard(b, 8, 5, 32, 8, 14)
    b.r('#2b343c', 14, 26, 6, 5); b.r('#2b343c', 28, 26, 6, 5)
    return im


def vent_block():   # 96x96
    im, b = new(96, 96)
    panel(b, 0, 0, 96, 96, '#3a4856', '#8fa3b2'); b.r('#c3d3dd', 0, 0, 96, 1); b.r('#22303d', 2, 88, 92, 6)
    b.draw.ellipse((13, 11, 82, 80), N0); b.draw.ellipse((15, 13, 80, 78), '#53667a'); b.draw.ellipse((19, 17, 76, 74), '#0b1119')
    for x, y in ((6, 6), (87, 6), (6, 82), (87, 82)): b.r('#8fa3b2', x, y, 3, 3)
    return im


def wreck_slab():   # rusted hull plate, 288x24
    im, b = new(288, 24)
    b.p(N0, 0, 0, 288, 0, 284, 14, 270, 22, 210, 18, 160, 23, 90, 19, 40, 23, 0, 20)
    b.p('#3b2f30', 1, 1, 286, 1, 282, 12, 268, 19, 210, 15, 160, 20, 90, 16, 40, 20, 1, 17); b.r('#c0a08c', 0, 0, 288, 1); b.r('#7a4a38', 1, 1, 286, 2)
    r = Random(9)
    for _ in range(60): b.r(r.choice(['#5a3a30', '#7a4a38', '#24202a', '#23424a']), r.randrange(4, 280), r.randrange(4, 14), r.randrange(2, 14), 1)
    for x in range(10, 280, 22): b.r('#a07460', x, 5, 2, 2)
    return im


put('truck', truck()); put('cab', cab()); put('tarp', tarp()); put('barrier', barrier()); put('ventBlock', vent_block()); put('wreckSlab', wreck_slab())


# ================================================================== props: AREA 01–03, the quay
def gate():
    """Main gate 470x210: two pylons, a lattice beam carrying the company sign (lettering by the game), the open sliding leaf."""
    im, b = new(470, 210)
    for x in (24, 404):
        b.r(N0, x - 1, 32, 44, 178); b.r('#2c3a4a', x, 33, 42, 177); b.r('#5b7085', x, 33, 2, 177); b.r('#1b2632', x + 34, 33, 8, 177)
        for y in (74, 120, 166): b.r('#1b2632', x, y, 42, 2); b.r('#3d4f61', x, y + 2, 42, 1)
        b.r(N0, x - 5, 26, 52, 9); b.r('#46596c', x - 4, 27, 50, 6); b.r('#8ba1b4', x - 4, 27, 50, 1)
        hazard(b, x, 194, 42, 14, 16)
        b.r('#0f1a28', x + 11, 84, 20, 26); mark(b, x + 13, 90, 1, '#9fdcd8')
    # sign beam
    b.r(N0, 40, 30, 390, 56); b.r('#14243a', 42, 32, 386, 52); b.r('#4a6784', 42, 32, 386, 1); b.r('#0c1726', 42, 78, 386, 6)
    b.r('#0f1d31', 52, 37, 366, 40); b.r('#1f3a55', 52, 37, 366, 1)
    b.r('#2f7f86', 52, 76, 366, 1)
    for x in range(44, 426, 32):
        b.l('#1a2c44', x, 30, x + 16, 14, w=3); b.l('#1a2c44', x + 16, 14, x + 32, 30, w=3); b.l('#3a5774', x, 29, x + 16, 13)
    b.r('#1a2c44', 40, 11, 392, 4); b.r('#4a6784', 40, 11, 392, 1)
    # open leaf: bars drawn thin and dark, far behind the road
    b.r('#101c2c', 70, 112, 118, 4); b.r('#101c2c', 70, 200, 118, 5); b.r('#2a3f56', 70, 112, 118, 1)
    for x in range(72, 188, 9): b.r('#16253a', x, 112, 3, 92); b.r('#243a53', x, 112, 1, 92)
    b.l('#16253a', 70, 202, 187, 114, w=3)
    return im


def booth():
    im, b = new(96, 98)
    b.r('#2a3848', 6, 14, 84, 84); b.r('#506579', 6, 14, 84, 1)
    b.r('#3d4f61', 0, 8, 96, 8); b.r('#93a9ba', 0, 8, 96, 1); b.r('#1b2632', 0, 15, 96, 2)
    b.r('#4f6577', 58, 0, 26, 8); b.r('#1b2632', 61, 3, 20, 3)
    b.r('#0b1420', 12, 24, 46, 36); b.r('#ffcf86', 14, 26, 42, 32); b.r('#ffe8bd', 14, 26, 42, 8); b.r('#0b1420', 34, 24, 2, 36)
    b.r('#8a5a30', 16, 48, 16, 10); b.r('#33271f', 38, 42, 12, 16); b.r('#4fd6d0', 40, 44, 8, 6)   # chair back, monitor
    b.r('#0b1420', 64, 26, 20, 72); b.r('#33485c', 66, 28, 16, 68); b.r('#ffcf86', 68, 32, 12, 18); b.r('#93a9ba', 79, 62, 2, 5)
    b.r('#101b2b', 12, 66, 46, 26); mark(b, 28, 72, 1, '#9fdcd8')
    hazard(b, 6, 93, 58, 5, 12)
    return edge(im)


def barrier_arm():   # raised arm on its post
    im, b = new(84, 118)
    b.r('#e8a23a', 0, 74, 20, 44); b.r('#ffd07a', 0, 74, 20, 1); b.r('#7c4a1c', 14, 76, 6, 42); b.r(N0, 4, 82, 9, 6); b.r(R3, 6, 84, 5, 2)
    for i in range(15):
        c = '#e9eef0' if i % 2 else '#c8303a'
        x, y = 12 + i * 4.6, 76 - i * 5
        b.p(c, x - 2, y, x + 3, y + 3, x + 7.6, y - 2, x + 2.6, y - 5)
    return edge(im)


def fence():   # 128x74, repeats
    im, b = new(128, 74)
    for i in range(-74, 128, 6):
        for y in range(16, 72):
            x = i + (y - 16)
            if 0 <= x < 128: b.r('#25384c', x, y, 1, 1)
            x = i + 74 - (y - 16) + 4
            if 0 <= x < 128: b.r('#1b2b3d', x, y, 1, 1)
    for x in (2, 66): b.r('#0c1522', x - 1, 8, 5, 66); b.r('#3d546b', x, 8, 3, 66); b.r('#6b859f', x, 8, 1, 66); b.l('#3d546b', x + 1, 9, x - 6 if x > 8 else x + 8, 0, w=2)
    for y in (16, 44, 71): b.r('#3d546b', 0, y, 128, 2); b.r('#6b859f', 0, y, 128, 1)
    for k, y in enumerate((2, 7, 12)):
        b.r('#5a7086', 0, y, 128, 1)
        for x in range(k * 4 + 3, 128, 12): b.r('#8a9fb2', x, y - 1, 1, 3); b.r('#8a9fb2', x - 1, y, 3, 1)
    return im


def lamp_post():   # 40x168, head over the right
    im, b = new(44, 168)
    b.r('#33475b', 6, 12, 4, 156); b.r('#6b859f', 6, 12, 1, 156); b.r('#22313f', 2, 150, 12, 18); b.r('#4a6076', 2, 150, 12, 1)
    b.l('#33475b', 8, 13, 16, 4, 36, 3, w=3); b.l('#6b859f', 9, 11, 17, 2, 36, 1)
    b.r('#22313f', 26, 3, 16, 5); b.r('#fff0cf', 28, 8, 12, 2)
    return edge(im)


def flood_light():   # mobile light tower
    im, b = new(56, 132)
    b.r('#33475b', 26, 20, 4, 84); b.r('#6b859f', 26, 20, 1, 84); b.r('#33475b', 25, 58, 6, 3)
    for x in (2, 30): b.r('#22313f', x, 4, 24, 16); b.r('#46596c', x, 4, 24, 1); b.r('#fff0cf', x + 3, 7, 18, 10); b.r('#ffd9a0', x + 3, 14, 18, 3)
    b.r('#4a6076', 26, 0, 4, 22)
    b.r('#c98a2e', 8, 100, 40, 22); b.r('#f2c055', 8, 100, 40, 2); b.r('#6b4a1c', 8, 118, 40, 4)
    for y in (105, 109, 113): b.r('#5a3d18', 13, y, 18, 2)
    b.r('#22313f', 34, 105, 10, 9); b.r('#57b3b3', 36, 107, 6, 3)
    wheel(b, 16, 124, 8); wheel(b, 41, 124, 8)
    b.l('#33475b', 8, 118, 0, 131, w=2); b.l('#33475b', 48, 118, 55, 131, w=2)
    return edge(im)


def forklift():
    im, b = new(108, 76)
    b.r('#33475b', 78, 2, 4, 68); b.r('#6b859f', 78, 2, 1, 68); b.r('#33475b', 85, 2, 4, 68); b.r('#22313f', 76, 14, 16, 4); b.r('#8a9fb2', 86, 64, 22, 3); b.r('#8a9fb2', 86, 46, 4, 20)
    b.p('#a86c1c', 4, 36, 20, 30, 74, 34, 76, 60, 2, 60); b.p('#d8942a', 5, 36, 20, 31, 73, 35, 73, 44, 4, 46); b.r('#ffcf6a', 20, 31, 50, 1)
    b.r('#22313f', 22, 6, 4, 28); b.r('#22313f', 66, 6, 4, 30); b.r('#33475b', 18, 4, 56, 4); b.r('#6b859f', 18, 4, 56, 1)
    b.r('#141c25', 32, 26, 14, 10); b.r('#141c25', 30, 16, 5, 14); b.l('#33475b', 56, 34, 61, 24, w=2)
    hazard(b, 4, 52, 26, 7, 12)
    b.r('#ff9a3a', 42, 0, 7, 4)
    wheel(b, 20, 62, 13); wheel(b, 66, 62, 13)
    return edge(im)


def cable_reel():
    im, b = new(58, 58)
    for r, c in ((28, '#1a130e'), (27, '#5d4531'), (24, '#3f2f22'), (18, '#15181d'), (9, '#5d4531'), (4, '#0d0f13')): b.draw.ellipse((29 - r, 29 - r, 29 + r, 29 + r), c)
    for i in range(8):
        a = i * math.pi / 4; b.l('#7d6148', 29 + math.cos(a) * 19, 29 + math.sin(a) * 19, 29 + math.cos(a) * 26, 29 + math.sin(a) * 26, w=2)
    for r in (11, 13, 15, 17): b.draw.ellipse((29 - r, 29 - r, 29 + r, 29 + r), None, '#2b343f' if r % 4 == 1 else '#1b2129')
    return im


def bollard():
    im, b = new(34, 30)
    b.r('#1b2632', 2, 24, 30, 6); b.r('#4a5f72', 2, 24, 30, 1); b.r('#2c3a48', 9, 8, 16, 17); b.r('#5a6f82', 9, 8, 3, 17)
    b.r('#2c3a48', 3, 2, 28, 8); b.r('#8ba1b4', 3, 2, 28, 1); b.r('#16202b', 3, 8, 28, 2)
    for k in range(3): b.r('#8a7a5a' if k % 2 else '#6b5e45', 7, 13 + k * 3, 20, 2)
    return edge(im)


def crate(w, h, c='#5a4632'):
    im, b = new(w, h)
    b.r(N0, 0, 0, w, h); b.r(c, 1, 1, w - 2, h - 2); b.r(mix(c, N8, .35), 1, 1, w - 2, 1)
    for y in range(8, h - 3, 9): b.r(mix(c, N0, .4), 1, y, w - 2, 1)
    for x in (1, w - 6): b.r(mix(c, N8, .12), x, 1, 5, h - 2); b.r(mix(c, N0, .4), x + 5 if x == 1 else x - 1, 1, 1, h - 2)
    b.l(mix(c, N0, .35), 6, h - 3, w - 7, 3, w=3)
    return im


def crate_stack():
    im = canvas(118, 84)
    im.alpha_composite(crate(56, 44), (0, 40)); im.alpha_composite(crate(52, 40, '#3e4a56'), (60, 44)); im.alpha_composite(crate(48, 38, '#4f3d2e'), (24, 2))
    b = Pen(im)
    stencil(b, 'CHG', 72, 60, '#9fb0bd', 2); b.r('#c8d2d9', 34, 14, 10, 7); b.r('#a8242f', 36, 16, 6, 1)
    return im


def pallet_goods():
    im, b = new(74, 60)
    for x, y, c in ((2, 30, '#3f5566'), (26, 28, '#35495a'), (50, 32, '#465a6a'), (10, 6, '#4a6070'), (36, 8, '#3f5566')):
        b.r(N0, x - 1, y - 1, 24, 25); b.r(c, x, y, 22, 23); b.r(mix(c, N8, .4), x, y, 22, 1); b.r(mix(c, N0, .3), x, y + 9, 22, 2)
    b.r('#4a3a2c', 0, 54, 74, 3); b.r('#7a604a', 0, 54, 74, 1)
    for x in (2, 32, 64): b.r('#4a3a2c', x, 57, 8, 3)
    for x in (12, 58): b.r('#8fa3b2', x, 6, 1, 48)
    return edge(im)


def warn_board():   # yellow sign on a post; the game writes on it
    im, b = new(76, 74)
    b.r('#33475b', 35, 34, 5, 40); b.r('#6b859f', 35, 34, 1, 40)
    b.r(N0, 0, 0, 76, 38); b.r('#c79d2e', 2, 2, 72, 34); b.r('#f2d271', 2, 2, 72, 1); b.r('#15140f', 5, 5, 66, 28)
    b.p('#f2cc55', 17, 8, 7, 28, 27, 28); b.p('#15140f', 17, 13, 11, 26, 23, 26); b.r('#f2cc55', 16, 17, 2, 5); b.r('#f2cc55', 16, 23, 2, 2)
    return im


def arrow_sign():   # points right
    im, b = new(70, 62)
    b.r('#33475b', 33, 24, 4, 38); b.r('#6b859f', 33, 24, 1, 38)
    b.p(N0, 0, 0, 56, 0, 69, 14, 56, 28, 0, 28); b.p('#1f6a74', 2, 2, 55, 2, 66, 14, 55, 26, 2, 26); b.r('#7fd0ca', 2, 2, 53, 1)
    b.p('#dff5f1', 30, 7, 40, 7, 48, 14, 40, 21, 30, 21, 38, 14); b.p('#dff5f1', 12, 7, 22, 7, 30, 14, 22, 21, 12, 21, 20, 14)
    return im


def cctv():
    im, b = new(34, 26)
    b.r('#33475b', 0, 2, 5, 20); b.l('#33475b', 4, 12, 13, 7, w=3); b.p('#93a9ba', 10, 2, 28, 8, 26, 15, 8, 9); b.p('#46596c', 9, 7, 27, 13, 26, 16, 8, 10); b.r('#0b1119', 27, 9, 4, 6); b.r(R3, 14, 6, 2, 2)
    return edge(im)


def warehouse():   # port warehouse behind the road, 420x178
    im, b = new(420, 178)
    b.p('#0f1a2a', 0, 40, 210, 4, 420, 40, 420, 178, 0, 178); b.p('#16263b', 4, 42, 210, 7, 416, 42, 416, 178, 4, 178)
    b.l('#35506c', 0, 40, 210, 4, 420, 40, w=2)
    for x in range(8, 416, 8): b.r('#132136', x, 52, 3, 126)
    b.r('#101c2d', 4, 52, 412, 9); b.r('#2c4560', 4, 52, 412, 1)
    for i, x in enumerate((26, 160, 294)):
        b.r(N0, x, 82, 100, 96); b.r('#1f3049', x + 3, 85, 94, 93)
        for y in range(87, 178, 8): b.r('#17253a', x + 3, y, 94, 4); b.r('#2c4362', x + 3, y + 4, 94, 1)
        b.r('#c98f4e', x + 34, 72, 32, 3); b.r('#ffe2ae', x + 38, 73, 24, 1)
        cone(im, x + 50, 76, 14, 46, 96, '#ffbf73', 34, 5)
        stencil(b, '%02d' % (i + 5), x + 34, 110, '#4a6582', 5)
        hazard(b, x + 3, 170, 94, 8, 16, '#7c6220', '#14202f')
    for x in (140, 274): b.r('#0b1420', x, 100, 12, 78); b.r('#22384f', x, 100, 12, 1)
    for x in range(20, 400, 38): b.r('#0a1220', x, 63, 26, 9); b.r('#2b5566' if x % 3 else '#c98f4e', x + 1, 64, 24, 6)
    mark(b, 195, 24, 2, '#5f7f96')
    return im


def crane_leg():   # portal leg of the unloading gantry, 92x420, stands behind the lane
    im, b = new(92, 420)
    for x in (10, 66):
        b.r(N0, x - 1, 0, 18, 404); b.r('#233852', x, 0, 16, 404); b.r('#4a6b8c', x, 0, 2, 404); b.r('#14233a', x + 12, 0, 4, 404)
        for y in range(10, 400, 14): b.r('#6b8aa6', x + 4, y, 2, 2)
    for y in range(20, 380, 76):
        b.l('#0a1220', 24, y, 68, y + 72, w=6); b.l('#1c2e46', 24, y, 68, y + 72, w=4); b.l('#0a1220', 68, y, 24, y + 72, w=6); b.l('#1c2e46', 68, y, 24, y + 72, w=4)
        b.r(N0, 24, y - 6, 44, 9); b.r('#233852', 24, y - 5, 44, 7); b.r('#4a6b8c', 24, y - 5, 44, 1)
    b.r(N0, 0, 396, 92, 16); b.r('#2c4562', 1, 397, 90, 13); hazard(b, 1, 401, 90, 7, 16)
    for x in (12, 34, 58, 80): wheel(b, x, 411, 8)
    b.r('#0f1a28', 30, 330, 34, 44); b.r('#c79d2e', 30, 330, 34, 2); b.r(R2, 40, 342, 14, 10); b.r('#57b3b3', 36, 358, 22, 5)
    return im


def trolley():   # crane trolley riding a rail, with its cabin
    im, b = new(74, 30)
    b.r(N0, 0, 0, 74, 14); b.r('#33506e', 1, 1, 72, 12); b.r('#7d9ab3', 1, 1, 72, 1); hazard(b, 4, 8, 48, 4, 10)
    for x in (8, 34, 60): wheel(b, x, 3, 5)
    b.r(N0, 48, 12, 24, 18); b.r('#233852', 49, 13, 22, 16); b.r('#ffe2ae', 51, 16, 18, 8); b.r('#5a4a3a', 58, 19, 5, 5)
    b.r('#4a6b8c', 14, 14, 26, 6); b.r('#0a1220', 18, 20, 4, 6); b.r('#0a1220', 32, 20, 4, 6)
    return im


def spreader(w):   # frame that grips a container
    im, b = new(w, 14)
    b.r(N0, 0, 4, w, 8); b.r('#c98a2e', 1, 5, w - 2, 5); b.r('#f2c055', 1, 5, w - 2, 1); b.r('#6b4a1c', 1, 9, w - 2, 1)
    b.r(N0, w // 2 - 16, 0, 32, 6); b.r('#4a6b8c', w // 2 - 15, 1, 30, 4)
    for x in (0, w - 8): b.r(N0, x, 4, 8, 10); b.r('#8a6224', x + 1, 5, 6, 8); b.r('#f2c055', x + 1, 5, 6, 1)
    return im


def hook_block():
    im, b = new(26, 40)
    b.r(N0, 3, 0, 20, 20); b.r('#c98a2e', 4, 1, 18, 18); b.r('#f2c055', 4, 1, 18, 1); b.draw.ellipse((8, 5, 17, 14), '#22313f'); hazard(b, 4, 15, 18, 4, 8)
    b.l(N0, 13, 20, 13, 26, 19, 30, 17, 37, 9, 38, 5, 32, w=6); b.l('#93a9ba', 13, 20, 13, 26, 19, 30, 17, 37, 9, 38, 5, 32, w=3)
    return im


put('gate', gate()); put('booth', booth()); put('barrierArm', barrier_arm()); put('fence', fence()); put('lampPost', lamp_post()); put('floodLight', flood_light())
put('forklift', forklift()); put('cableReel', cable_reel()); put('bollard', bollard()); put('crateStack', crate_stack()); put('palletGoods', pallet_goods())
put('warnBoard', warn_board()); put('arrowSign', arrow_sign()); put('cctv', cctv()); put('warehouse', warehouse()); put('craneLeg', crane_leg()); put('trolley', trolley())
for w in (96, 128, 160, 192): put(f'spreader{w}', spreader(w))
put('hookBlock', hook_block())


# ================================================================== props: AREA 04–06
def red_lamp():
    im, b = new(14, 14)
    b.r('#33475b', 4, 0, 6, 4); b.r(N0, 2, 4, 10, 9); b.r(R3, 3, 5, 8, 6); b.r('#ffb0a0', 4, 6, 3, 2)
    return im


def gauge_panel():
    im, b = new(56, 62)
    panel(b, 0, 0, 56, 62, '#2a3a48', '#66808f')
    for x, y, a in ((14, 16, .8), (40, 16, 2.3), (14, 42, 1.4)):
        b.draw.ellipse((x - 9, y - 9, x + 9, y + 9), N0); b.draw.ellipse((x - 8, y - 8, x + 8, y + 8), '#d3dcdf'); b.l('#a8242f', x, y, x + math.cos(a) * 6, y - math.sin(a) * 6)
        for k in range(5): b.r('#46555f', x + math.cos(k * .78) * 6.5, y - math.sin(k * .78) * 6.5, 1, 1)
    for k in range(4): b.r(['#57b3b3', '#d8782a', '#57b3b3', '#a8242f'][k], 30 + (k % 2) * 12, 36 + (k // 2) * 10, 7, 5)
    return im


def pipe_run():   # vertical bundle, 64x128, repeats upwards
    im, b = new(64, 128)
    pipe(b, (14, 0, 14, 128), 13, '#26505a', '#4f9096', '#143038'); pipe(b, (34, 0, 34, 128), 9, '#5a3324', '#8f583a', '#331d16'); pipe(b, (50, 0, 50, 128), 6, '#3a4450', '#7a8894', '#1f262e')
    for y in (20, 84): flange(b, 14, y, 13, True, '#2d5560', '#6aa6aa'); flange(b, 34, y + 30, 9, True, '#6d4231', '#a86c4c')
    b.r('#33475b', 0, 60, 62, 5); b.r('#6b859f', 0, 60, 62, 1)
    return im


def chain(h=96):
    im, b = new(10, h)
    for y in range(0, h, 8): b.draw.ellipse((3, y, 7, y + 6), None, '#8fa3b2'); b.r('#4a5a6c', 5, y + 5, 1, 4)
    return im


def ladder():   # 26x128, repeats
    im, b = new(26, 128)
    for x in (2, 20): b.r(N0, x - 1, 0, 6, 128); b.r('#4a6076', x, 0, 4, 128); b.r('#8ba1b4', x, 0, 1, 128)
    for y in range(6, 128, 14): b.r(N0, 5, y - 1, 16, 5); b.r('#6b859f', 5, y, 16, 3)
    return im


def seaweed():
    im, b = new(56, 74)
    r = Random(3)
    for i in range(9):
        x, h, pts = 6 + i * 5.4, r.randrange(26, 72), []
        for k in range(9): pts += [x + math.sin(k * .8 + i) * 3.2, 74 - h * k / 8]
        b.l('#0f2f2a', *pts, w=4); b.l(['#1f5f50', '#2a7a62', '#184a42'][i % 3], *pts, w=2)
        for k in range(1, 8, 2): b.r('#3f9a78', pts[k * 2] + (2 if k % 4 == 1 else -4), pts[k * 2 + 1], 3, 1)
    return im


def wreck():   # broken bow of a small vessel, 300x150
    im, b = new(300, 150)
    b.p(N0, 0, 40, 60, 28, 210, 20, 292, 0, 262, 74, 236, 150, 20, 150, 8, 96); b.p('#22313a', 3, 43, 60, 31, 210, 23, 286, 5, 258, 74, 233, 147, 22, 147, 11, 96)
    b.p('#4a2f2a', 9, 92, 252, 88, 233, 147, 22, 147); b.l('#5f7d86', 2, 41, 60, 29, 210, 21, 290, 2, w=2)
    r = Random(12)
    for y in range(50, 146, 18): b.l('#131d24', 6, y, 262, y - 8)
    for x in range(30, 250, 34): b.l('#131d24', x, 30, x + 8, 146)
    b.p('#080f14', 70, 62, 96, 52, 128, 58, 150, 80, 132, 112, 96, 118, 66, 96); b.l('#8a5a42', 70, 62, 96, 52, 128, 58, 150, 80, 132, 112, 96, 118, 66, 96, 70, 62, w=2)
    for u in (84, 104, 124): b.l('#33474f', u, 56, u + 4, 116, w=3)
    for _ in range(90): b.r(r.choice(['#6a4032', '#35555c', '#1a4a40', '#131d24']), r.randrange(14, 240), r.randrange(44, 144), r.randrange(2, 10), 1)
    b.r('#33474f', 180, 0, 4, 24); b.r('#33474f', 160, 6, 44, 3)
    return im


def buoy():
    im, b = new(30, 30)
    b.draw.ellipse((0, 0, 29, 29), N0); b.draw.ellipse((1, 1, 28, 28), '#c8463a'); b.draw.ellipse((9, 9, 20, 20), N0); b.draw.ellipse((10, 10, 19, 19), (0, 0, 0, 0))
    for a in range(4):
        q = a * math.pi / 2 + .4
        b.r('#e6eef0', 14.5 + math.cos(q) * 10 - 2.5, 14.5 + math.sin(q) * 10 - 2.5, 6, 6)
    return im


put('redLamp', red_lamp()); put('gauge', gauge_panel()); put('pipeRun', pipe_run()); put('chain', chain()); put('ladder', ladder()); put('seaweed', seaweed()); put('wreck', wreck()); put('buoyRing', buoy())


# ================================================================== props: AREA 07–08, the ship
def railing():   # 96x36, repeats
    im, b = new(96, 38)
    for x in (2, 34, 66): b.r(N0, x - 1, 0, 5, 38); b.r('#5a7086', x, 0, 3, 38); b.r('#a2b7c7', x, 0, 1, 38)
    for y in (1, 13, 25): b.r('#5a7086', 0, y, 96, 2); b.r('#a2b7c7', 0, y, 96, 1)
    return im


def stairs():   # 96x96, up to the right
    im, b = new(100, 100)
    for i in range(9):
        x, y = 4 + i * 10, 92 - i * 10
        b.r(N0, x - 1, y - 1, 16, 6); b.r('#4a6076', x, y, 14, 4); b.r('#a2b7c7', x, y, 14, 1)
    b.l(N0, 0, 98, 96, 6, w=7); b.l('#36506b', 0, 98, 96, 6, w=5); b.l('#8ba1b4', 0, 95, 94, 3)
    for i in (1, 4, 7): b.r('#5a7086', 6 + i * 10, 64 - i * 10, 2, 28)
    b.l('#8ba1b4', 10, 62, 92, -20, w=2)
    return im


def lifeboat():
    im, b = new(150, 78)
    b.l('#33475b', 18, 76, 18, 14, 30, 2, w=4); b.l('#33475b', 132, 76, 132, 14, 120, 2, w=4)
    b.p('#0a0f16', 6, 30, 26, 16, 122, 16, 146, 32, 134, 60, 22, 60); b.p('#c25a24', 8, 31, 27, 18, 121, 18, 143, 33, 138, 42, 12, 42); b.p('#8a3a1a', 12, 42, 138, 42, 132, 58, 24, 58); b.l('#ffae6a', 27, 18, 121, 18)
    for x in range(40, 120, 20): b.r('#141c25', x, 24, 12, 8); b.r('#57848c', x + 1, 25, 10, 3)
    b.r('#e6eef0', 8, 44, 126, 2); stencil(b, 'CHG-02', 58, 48, '#e6eef0', 1)
    return im


def ship_vent():
    im, b = new(44, 78)
    b.r(N0, 12, 24, 22, 54); b.r('#4a5f72', 13, 24, 20, 54); b.r('#93a9ba', 13, 24, 2, 54); b.r('#2c3a48', 28, 24, 5, 54); b.r('#33475b', 8, 70, 30, 8)
    b.p(N0, 10, 26, 12, 6, 24, 0, 42, 4, 43, 26, 34, 28); b.p('#4a5f72', 12, 25, 14, 8, 24, 2, 40, 6, 40, 24, 33, 26); b.draw.ellipse((26, 5, 42, 27), '#0b1119', '#93a9ba'); b.draw.ellipse((29, 8, 39, 24), '#7a2c22')
    return im


def ship_crane():   # deck crane 190x230
    im, b = new(230, 250)
    b.r(N0, 38, 96, 44, 154); b.r('#3a4e62', 40, 97, 40, 153); b.r('#8ba1b4', 40, 97, 3, 153); b.r('#22313f', 70, 97, 10, 153)
    for y in range(110, 246, 20): b.r('#22313f', 40, y, 40, 1)
    b.r(N0, 24, 60, 74, 40); b.r('#46596c', 26, 62, 70, 36); b.r('#93a9ba', 26, 62, 70, 1); b.r('#ffd9a0', 78, 68, 16, 14); b.r('#22313f', 85, 68, 1, 14); hazard(b, 26, 92, 70, 6, 14)
    b.l(N0, 88, 74, 222, 8, w=11); b.l('#c98a2e', 88, 74, 222, 8, w=8); b.l('#f2c055', 88, 70, 222, 4)
    for i in range(9): x = 98 + i * 14; b.l('#7c5a1c', x, 70 - i * 6.9, x + 7, 66 - i * 6.9 + 6, w=2)
    b.l('#0a1220', 44, 60, 60, 20, 78, 60, w=5); b.l('#5a7086', 44, 60, 60, 20, 78, 60, w=3); b.l('#8ba1b4', 60, 20, 214, 10); b.l('#8ba1b4', 60, 22, 150, 40)
    b.r('#8ba1b4', 220, 10, 1, 60)
    b.r(R3, 219, 2, 4, 4); b.r(R3, 58, 14, 4, 4)
    im.alpha_composite(hook_block(), (207, 66))
    return im


def boiler():
    im, b = new(120, 150)
    b.r(N0, 8, 20, 104, 118); b.r('#3a4450', 10, 22, 100, 114)
    for x in range(10, 110, 4): b.r(mix('#5a6876', '#1b222a', abs((x - 10) / 100 - .28) * 1.35), x, 22, 4, 114)
    for y in (22, 58, 100, 132): b.r(N0, 8, y, 104, 6); b.r('#6b7a87', 9, y + 1, 102, 4); b.r('#aebcc7', 9, y + 1, 102, 1); rivets(b, 14, y + 3, 106, y + 3, 9, '#22303a')
    b.r(N0, 40, 70, 40, 26); b.r('#7a3a20', 42, 72, 36, 22); b.r('#ff9a3a', 45, 76, 30, 12); b.r('#ffe2ae', 49, 80, 22, 4)
    for x in range(46, 76, 6): b.r('#3a1c12', x, 74, 2, 18)
    b.r(N0, 48, 0, 24, 22); b.r('#4a372e', 50, 0, 20, 22); b.r('#80604a', 50, 0, 3, 22)
    for x in (12, 96): b.r('#22303a', x, 138, 12, 12)
    b.draw.ellipse((78, 34, 98, 54), N0); b.draw.ellipse((80, 36, 96, 52), '#d3dcdf'); b.l('#a8242f', 88, 44, 93, 40)
    return im


def hatch():   # round-cornered ship door frame, 60x112
    im, b = new(64, 116)
    b.draw.rounded_rectangle((0, 0, 63, 122), 14, N0); b.draw.rounded_rectangle((2, 2, 61, 120), 12, '#4a5c6c'); b.draw.rounded_rectangle((2, 2, 61, 120), 12, None, '#93a9ba'); b.draw.rounded_rectangle((10, 10, 53, 112), 8, '#080d14')
    for x, y in ((5, 20), (5, 60), (5, 98), (56, 20), (56, 60), (56, 98)): b.r('#c79d2e', x, y, 3, 8)
    return im


def port_window():
    im, b = new(30, 30)
    b.draw.ellipse((0, 0, 29, 29), N0); b.draw.ellipse((1, 1, 28, 28), '#5a6f82', '#a2b7c7'); b.draw.ellipse((6, 6, 23, 23), '#1c3f50'); b.l('#5fa0a8', 9, 18, 17, 9, w=2)
    for i in range(6): a = i * math.pi / 3; b.r('#22313f', 14.5 + math.cos(a) * 11.5 - 1, 14.5 + math.sin(a) * 11.5 - 1, 2, 2)
    return im


put('railing', railing()); put('stairsProp', stairs()); put('lifeboat', lifeboat()); put('shipVent', ship_vent()); put('shipCrane', ship_crane()); put('boiler', boiler()); put('hatchFrame', hatch()); put('portWindow', port_window())


# ================================================================== props: AREA 09 — nobody has been here for a while, but not for years (명세 36)
def cot():
    im, b = new(86, 40)
    for x in (4, 78): b.r('#2c363f', x, 0, 4, 40); b.r('#5b6873', x, 0, 1, 40)
    b.r('#2c363f', 4, 20, 78, 4); b.r('#5b6873', 4, 20, 78, 1)
    b.p('#4b4a44', 8, 12, 70, 10, 76, 14, 76, 20, 8, 20); b.p('#64625a', 8, 12, 70, 10, 76, 14, 10, 15); b.p('#3a4a50', 30, 9, 62, 9, 80, 16, 82, 30, 70, 26, 40, 16); b.l('#5a6d74', 30, 9, 62, 9, 80, 16)
    b.r('#6d6a60', 10, 7, 16, 6); b.r('#2f2d2a', 44, 14, 9, 2)
    return edge(im)


def dishes():
    im, b = new(46, 18)
    b.p('#7c8790', 0, 12, 20, 12, 17, 17, 3, 17); b.r('#b5c0c7', 0, 12, 20, 1); b.r('#7a5a3a', 5, 11, 9, 1)
    b.r('#5f6b75', 25, 6, 9, 11); b.r('#9aa7b0', 25, 6, 9, 1); b.r('#9aa7b0', 34, 8, 3, 6); b.l('#8a969f', 37, 16, 45, 14)
    return edge(im)


def manifest():   # clipboard papers on a board: 78x60
    im, b = new(82, 62)
    b.r(N0, 0, 0, 82, 62); b.r('#3a3028', 1, 1, 80, 60); b.r('#5d4d3e', 1, 1, 80, 1)
    for x, y, w, h in ((6, 6, 30, 40), (42, 9, 32, 44)):
        b.r('#141414', x + 1, y + 1, w, h); b.r('#b9b3a2', x, y, w, h); b.r('#d6d0be', x, y, w, 1); b.r('#8a8576', x + w - 8, y + h - 5, 8, 5)
        for j in range(7, h - 6, 5):
            b.r('#5b584e', x + 3, y + j, 5, 2); b.r('#77736a', x + 10, y + j, rng.randrange(8, w - 13), 1)
        b.r('#a8242f', x + w // 2 - 2, y - 2, 4, 4)
    b.l('#a8242f', 45, 24, 70, 42)
    return im


def stopped_log():   # wall terminal with the last transport entry; the screen text is the game's
    im, b = new(92, 64)
    panel(b, 0, 0, 92, 64, '#232c35', '#56656f'); b.r(N0, 6, 6, 80, 42); b.r('#0b2026', 8, 8, 76, 38)
    b.r('#a8242f', 8, 53, 6, 4); b.r('#2f3d48', 20, 53, 40, 5)
    for x in range(22, 58, 5): b.r('#56656f', x, 54, 3, 2)
    return im


def bucket():
    im, b = new(24, 24)
    b.p('#3f4a54', 2, 6, 21, 6, 18, 23, 5, 23); b.r('#75838e', 2, 6, 20, 1); b.p('#5b6873', 4, 7, 8, 7, 9, 22, 6, 22); b.draw.arc((3, -4, 20, 14), 180, 360, '#75838e')
    return edge(im)


def blanket():
    im, b = new(58, 16)
    b.p('#3a4a50', 0, 14, 8, 5, 22, 7, 34, 2, 46, 6, 57, 13, 56, 16, 0, 16); b.l('#5a6d74', 1, 13, 8, 5, 22, 7, 34, 2, 46, 6, 56, 12); b.l('#26343a', 14, 8, 20, 15); b.l('#26343a', 36, 4, 33, 15)
    return edge(im)


def shoes():
    im, b = new(34, 10)
    for x in (0, 17): b.p('#4a3c34', x, 3, x + 6, 2, x + 9, 5, x + 15, 7, x + 15, 9, x, 9); b.l('#75635a', x, 3, x + 6, 2)
    return edge(im)


put('cot', cot()); put('dishes', dishes()); put('manifest', manifest()); put('stoppedLog', stopped_log()); put('bucket', bucket()); put('blanket', blanket()); put('shoes', shoes())


# ================================================================== props: AREA 10 — central control
def desk():
    im, b = new(168, 74)
    b.p(N0, 0, 30, 168, 30, 160, 74, 8, 74); b.p('#1b2c45', 2, 31, 166, 31, 158, 74, 10, 74); b.r('#7d9ab3', 1, 30, 166, 1); b.r('#33506e', 2, 31, 164, 6)
    for x in (12, 64, 116):
        b.r(N0, x, 0, 42, 28); b.r('#24384f', x + 1, 1, 40, 26); b.r('#0b2a34', x + 3, 3, 36, 21); b.r('#5d80a3', x + 1, 1, 40, 1); b.r('#24384f', x + 18, 27, 6, 5)
        r = Random(x)
        for k in range(5): b.r(r.choice(['#57b3b3', '#8fe0dc', '#2f7f86']), x + 6, 6 + k * 3, r.randrange(8, 28), 1)
        if x == 64: b.r('#d8782a', x + 28, 17, 8, 4)
    for x in range(14, 156, 9): b.r('#5d80a3' if x % 4 else '#d8782a', x, 33, 5, 2)
    for x in (30, 84, 138): b.r('#0f1b2c', x - 14, 44, 32, 24); b.r('#24384f', x - 14, 44, 32, 1)
    b.r('#2f7f86', 10, 71, 148, 1)
    return im


def screen():   # wall screen frame 200x96; map and rows are drawn by the game
    im, b = new(200, 98)
    b.r(N0, 0, 0, 200, 98); b.r('#24384f', 1, 1, 198, 96); b.r('#7d9ab3', 1, 1, 198, 1); b.r('#071820', 6, 6, 188, 82)
    for x in range(10, 194, 12): b.r('#0c2530', x, 7, 1, 80)
    for y in range(12, 88, 10): b.r('#0c2530', 7, y, 186, 1)
    b.r('#2f7f86', 80, 92, 40, 2)
    return im


def cargo_pc():
    im, b = new(74, 70)
    b.r(N0, 0, 34, 74, 36); b.r('#22344c', 1, 35, 72, 34); b.r('#7d9ab3', 1, 35, 72, 1)
    b.r('#0f1b2c', 44, 42, 24, 26); b.r('#33506e', 46, 46, 20, 3); b.r('#33506e', 46, 52, 20, 3)
    b.r(N0, 10, 0, 50, 32); b.r('#3a4f66', 11, 1, 48, 30); b.r('#0b2a34', 14, 4, 42, 22); b.r('#3a4f66', 30, 30, 10, 5)
    b.r('#46596c', 14, 32, 30, 3)
    return im


def server():
    im, b = new(52, 118)
    panel(b, 0, 0, 52, 118, '#17243a', '#4a6787')
    for y in range(6, 110, 9):
        b.r('#0b1422', 4, y, 44, 7); b.r('#22344c', 4, y, 44, 1)
        for k in range(4): b.r(rng.choice(['#57b3b3', '#2f7f86', '#1c4b57', '#d8782a']), 8 + k * 5, y + 3, 3, 2)
        b.r('#33506e', 32, y + 3, 14, 1)
    return im


def boss_door():   # sealed double door frame, 220x210; the moving leaf is the door gimmick
    im, b = new(224, 214)
    b.p(N0, 0, 30, 26, 0, 198, 0, 224, 30, 224, 214, 0, 214); b.p('#22344c', 2, 31, 27, 2, 197, 2, 222, 31, 222, 214, 2, 214); b.l('#7d9ab3', 2, 31, 27, 2, 197, 2, 222, 31)
    b.p('#16243a', 14, 38, 34, 14, 190, 14, 210, 38, 210, 214, 14, 214)
    hazard(b, 40, 18, 144, 8, 20)
    b.r(N0, 34, 36, 156, 178); b.r('#2a3f5a', 36, 38, 75, 176); b.r('#2a3f5a', 113, 38, 75, 176)
    for x in (36, 113):
        b.r('#5d80a3', x, 38, 75, 1); b.r('#1b2c45', x + 8, 50, 59, 50); b.r('#1b2c45', x + 8, 110, 59, 40); b.r('#1b2c45', x + 8, 160, 59, 48)
        for y in (50, 110, 160): b.r('#3f5d80', x + 8, y, 59, 1)
        for y in (56, 116, 166): rivets(b, x + 12, y, x + 62, y, 10, '#5d80a3')
    b.r(N0, 110, 36, 3, 178)
    b.draw.ellipse((84, 84, 139, 139), N0); b.draw.ellipse((86, 86, 137, 137), '#33506e', '#8fb0c8'); b.draw.ellipse((94, 94, 129, 129), '#101c2e'); mark(b, 97, 100, 2, '#9fdcd8')
    b.r(R1, 100, 150, 23, 10); b.r(R3, 102, 152, 19, 5); b.r('#ffc0b0', 103, 152, 8, 1)
    for x in (16, 200): b.r('#0f1b2c', x, 60, 9, 120); b.r('#a8242f', x + 2, 64, 5, 112); b.r('#ff6a5a', x + 2, 64, 2, 112)
    return im


put('ctrlDesk', desk()); put('ctrlScreen', screen()); put('cargoPc', cargo_pc()); put('server', server()); put('bossDoorFrame', boss_door())


def pack_atlas(width=1024):
    order = sorted(sprites, key=lambda n: (-sprites[n].height, -sprites[n].width, n))
    x = y = row = 0
    at = {}
    for n in order:
        w, h = sprites[n].size
        if x + w > width: x, y, row = 0, y + row + 1, 0
        at[n] = [x, y, w, h]
        x, row = x + w + 1, max(row, h)
    im = canvas(width, y + row)
    for n, (x, y, w, h) in at.items(): im.paste(sprites[n], (x, y))
    save(im, 'props.png')
    (OUT / 'props.json').write_text(json.dumps({'src': 'props.png', 'at': {n: at[n] for n in sorted(at)}}, separators=(',', ':')).replace('],', '],\n') + '\n')
    print(len(at), 'sprites', im.size)


pack_atlas()
