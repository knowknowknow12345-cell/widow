"""Back walls and terrain materials of STAGE 03 (중공업 제련 시설).

    python3 scripts/build_stage03_rooms.py   → assets/characters/stage03/fsr_<theme>.png, fs_materials.png, foundry_rooms.json

A room strip repeats sideways and upwards from the floor. Its transparent parts show the far halls (backdrop.json)
moving behind it. Always darker than the lips of the terrain, the traps and the actors."""
from foundry_pixels import *

R = Random(77)
W = 512


def column(b, x, H, c, hi, w=20):
    """A riveted H column."""
    lo = mix(c, K[0], .5); b.r(K[0], x - 1, 0, w + 2, H); b.r(c, x, 0, w, H); b.r(hi, x, 0, 2, H); b.r(lo, x + 5, 0, w - 10, H); b.r(mix(lo, hi, .2), x + 5, 0, 1, H)
    for y in range(6, H, 18): b.r(hi, x + 3, y, 1, 1); b.r(hi, x + w - 3, y, 1, 1)


def rail(b, y, x0, x1, c, hi):
    """A service walk with its railing."""
    b.r(K[0], x0, y, x1 - x0, 7); b.r(c, x0, y + 1, x1 - x0, 5); b.r(hi, x0, y + 1, x1 - x0, 1)
    for x in range(x0 + 4, x1, 26): b.r(c, x, y - 24, 2, 24)
    b.r(hi, x0, y - 25, x1 - x0, 2); b.r(c, x0, y - 13, x1 - x0, 1)


def lamp(im, x, y, w, col, a=30, h=150, spread=50):
    cone(im, x + w / 2, y + 3, w / 2, w / 2 + spread, h, col, a, 6); b = Pen(im)
    b.r(K[0], x - 4, y - 4, w + 8, 7); b.r(K[5], x - 3, y - 3, w + 6, 3); b.r(col, x, y, w, 2)


def dado(im, b, H, top, c, hi, seed):
    """Closed lower part of an open hall: plates, a faded stripe, vents."""
    q = Random(seed); b.r(K[0], 0, top, W, H - top)
    for x in range(0, W, 64):
        t = q.choice([c, mix(c, K[0], .15), mix(c, hi, .06)]); b.r(t, x + 1, top + 1, 62, H - top - 1); b.r(mix(t, hi, .35), x + 1, top + 1, 62, 1); b.r(mix(t, K[0], .5), x + 62, top, 2, H - top)
        for u, v in ((5, 5), (57, 5), (5, H - top - 6), (57, H - top - 6)): b.r(mix(t, hi, .7), x + u, top + v, 1, 1)
        if q.random() < .3: [b.r(mix(t, K[0], .65), x + 14, top + 18 + k * 6, 36, 3) for k in range(5)]
    b.r(mix(hi, K[0], .1), 0, top, W, 1); stain(im, q, 40, top + 2, 50, 60, U[1], 100); stain(im, q, 300, top + 2, 70, 70, U[1], 90)


def open_hall(c, hi, seed, top=212, sign=None, light='#ffb766', rails=True):
    H = 288; im, b = new(W, H); q = Random(seed)
    for x in (0, 256): b.l(K[1], x + 20, 40, x + 236, 150, w=6); b.l(K[1], x + 236, 40, x + 20, 150, w=6); b.l(mix(c, hi, .5), x + 20, 38, x + 236, 148); b.l(mix(c, hi, .5), x + 236, 38, x + 20, 148)
    b.r(K[0], 0, 26, W, 16); b.r(c, 0, 27, W, 14); b.r(hi, 0, 27, W, 1); b.r(mix(c, K[0], .5), 0, 36, W, 5)
    for x in range(24, W, 22): b.r(hi, x, 30, 1, 1)
    pipe(b, (0, 12, W, 12), 9, mix(c, U[2], .5), mix(hi, U[4], .3), K[1])
    if rails: rail(b, 176, 24, 256, mix(c, K[4], .4), hi)
    dado(im, b, H, top, c, hi, seed)
    for x in (0, 256): column(b, x, H, mix(c, K[4], .35), hi, 22)
    for x in (120, 392): lamp(im, x, 48, 24, light)
    if sign: stencil(b, sign, 330, top + 22, mix(c, hi, .9), 5)
    hazard(b, 0, H - 7, W, 3, 16, Y[0], K[1])
    return im


def sort():
    im = open_hall('#2a211d', '#7a5136', 5, 212, 'S-2'); b = Pen(im)
    for x in (70, 180): b.r(K[0], x, 118, 40, 58); b.r('#241c19', x + 1, 119, 38, 56); [b.r(K[0], x + 5, 126 + k * 9, 30, 5) for k in range(5)]; b.r('#7a5136', x + 1, 119, 38, 1)
    return im


def press():
    im = open_hall('#231d1b', '#6e4431', 6, 200, None, '#ff8a5a'); b = Pen(im)
    for x in (150, 410): b.r(K[0], x, 60, 58, 116); b.r('#1f1917', x + 1, 61, 56, 114); b.r('#6e4431', x + 1, 61, 56, 1); gear(b, x + 28, 100, 21, .3, '#3a2a22', 11); gear(b, x + 28, 142, 15, .1, '#4a3226', 9)
    hazard(b, 0, 206, W, 6, 20, Y[1], K[1])
    return im


def crush():
    """The disposal line: closed ribbed walls, a row of slots, red lamps, warning stripes, so nothing behind draws the eye."""
    H = 352; im, b = new(W, H, '#17110f')
    for x in range(0, W, 16): b.r('#1c1513', x, 0, 8, H); b.r('#271c18', x, 0, 1, H)
    for y in (70, 200):
        for x in range(40, W, 128):
            b.r(K[0], x - 2, y - 2, 66, 42); im.paste((0, 0, 0, 0), (x, y, x + 62, y + 38)); [b.r('#2a1d18', x + u, y, 4, 38) for u in range(10, 62, 14)]; b.r('#5a3524', x - 2, y + 40, 66, 1)
    for y in (0, 132, 262): b.r(K[0], 0, y, W, 13); b.r('#2b1f1a', 0, y + 1, W, 11); b.r('#5a3a2a', 0, y + 1, W, 1); [b.r('#5a3a2a', x, y + 6, 1, 1) for x in range(6, W, 14)]
    hazard(b, 0, 276, W, 9, 24, '#7a5a18', '#120e0c')
    for x in (0, 256): column(b, x, H, '#2f231d', '#7a4c32', 24)
    for x in (140, 396): b.r(K[0], x - 1, 112, 18, 14); b.r(RED[0], x, 113, 16, 12); b.r(RED[1], x + 3, 116, 10, 6)
    for x in (60, 210, 330, 470): stain(im, R, x, 14, 34, 110, U[1], 110)
    stencil(b, 'DISPOSAL', 300, 304, '#4a3024', 5)
    return im


def heap():
    im, b = new(256, 128, '#0e0a09')
    for _ in range(330): junk(b, R, R.randrange(-6, 262), R.randrange(-6, 134), R.randrange(12, 28), R.randrange(8, 18), ('#1a1210', '#211613', '#17110f', '#2a1a12', '#1b1818'))
    return im


def duct():
    im, b = new(256, 128, '#15110f')
    for x in range(0, 256, 32): b.r('#1b1513', x + 1, 0, 28, 128); b.r('#2a1f1a', x + 1, 0, 1, 128); b.r('#0c0908', x + 29, 0, 3, 128)
    for y in (0, 64): b.r('#0c0908', 0, y, 256, 2); b.r('#2a1f1a', 0, y + 2, 256, 1); rivets(b, 6, y + 7, 250, y + 7, 16, '#3a2a22')
    for x in (60, 200): b.r(A[0], x, 30, 12, 3); b.r(A[2], x + 3, 31, 6, 1)
    stain(im, R, 90, 4, 40, 80, U[0], 120)
    return im


def brick(b, x0, y0, w, h, tones, joint, bw=24, bh=10, q=R):
    b.r(joint, x0, y0, w, h)
    for j, y in enumerate(range(y0, y0 + h, bh)):
        for x in range(x0 - (bw // 2 if j % 2 else 0), x0 + w, bw):
            t = q.choice(tones); a, z = max(x, x0), min(x + bw - 1, x0 + w)
            if z > a: b.r(t, a, y, z - a, bh - 1); b.r(mix(t, '#ff9a5a', .12), a, y, z - a, 1)


def furnace():
    H = 416; im, b = new(W, H)
    for x in (20, 276): b.l(K[1], x, 60, x + 236, 190, w=7); b.l(K[1], x + 236, 60, x, 190, w=7); b.l('#5a2c18', x, 58, x + 236, 188); b.l('#5a2c18', x + 236, 58, x, 188)
    brick(b, 0, 288, W, 128, ('#2a1611', '#24130f', '#311a13'), '#120a08'); b.r('#7a3a1e', 0, 288, W, 2)
    for x in (60, 316):  # arches with embers behind a grate
        ell(b, '#120a08', x + 46, 340, 34); b.r('#120a08', x + 12, 340, 69, 76); glow(im, x + 46, 384, 40, H_[2], 90, 5); b.r('#5a1c0a', x + 16, 392, 61, 24); [b.r('#1d100c', x + 16 + u, 330, 3, 86) for u in range(0, 62, 10)]
    for y in (30, 214): b.r(K[0], 0, y, W, 18); b.r('#35201a', 0, y + 1, W, 16); b.r('#8a4a2a', 0, y + 1, W, 1); b.r('#1c110e', 0, y + 11, W, 6); [b.r('#8a4a2a', x, y + 5, 1, 1) for x in range(8, W, 16)]
    pipe(b, (0, 74, W, 74), 16, '#4a2a1e', '#92583a', '#22130e'); pipe(b, (150, 74, 150, 288), 13, '#4a2a1e', '#92583a', '#22130e')
    for x in (40, 230, 420): flange(b, x, 74, 16, False, '#5c3626', '#a86a46')
    for x in (0, 256): column(b, x, H, '#3a251d', '#9a5836', 24)
    for x in (200, 440): lamp(im, x, 56, 22, '#ffa050', 34, 190, 60)
    stain(im, R, 300, 232, 60, 60, U[1], 110)
    return im


def under():
    im, b = new(256, 160)
    brick(b, 0, 0, 256, 160, ('#1c100d', '#21130f', '#190e0b'), '#0c0706')
    for x in (30, 160): b.r('#0c0706', x, 40, 40, 54); [b.r('#301b14', x + u, 40, 4, 54) for u in range(4, 40, 11)]
    glow(im, 128, 160, 60, H_[2], 34, 5)
    return im


def assembly():
    im = open_hall('#1c2125', '#53646c', 9, 212, 'AT-06', '#bfeaf5'); b = Pen(im)
    for x in (60, 330):  # AT conduits in the wall
        b.r(K[0], x, 44, 12, 168); b.r(A[0], x + 2, 44, 8, 168); b.r(A[1], x + 4, 44, 3, 168); [b.r('#2b3136', x - 2, y, 16, 6) for y in range(56, 212, 40)]
    b.r(A[1], 0, 236, W, 1)
    return im


def ante():
    H = 288; im, b = new(W, H, '#12161a')
    for x in range(0, W, 128):
        b.r(K[0], x, 0, 126, H); b.r('#171c20', x + 2, 0, 122, H); b.r('#2f3a40', x + 2, 0, 1, H)
        b.p('#1d2429', x + 14, 40, x + 28, 26, x + 98, 26, x + 112, 40, x + 112, 240, x + 14, 240); b.l('#3c4a52', x + 14, 40, x + 28, 26, x + 98, 26, x + 112, 40)
        b.r('#0c0f12', x + 26, 54, 74, 60); [b.r('#1a2025', x + 30, 60 + k * 9, 66, 4) for k in range(6)]
        b.r(RED[0], x + 60, 128, 6, 92); b.r(RED[1], x + 62, 130, 2, 88)
    b.r('#0c0f12', 0, 244, W, 44); b.r('#3c4a52', 0, 244, W, 1); hazard(b, 0, 252, W, 5, 20, Y[0], '#0c0f12')
    for x in (52, 308): lamp(im, x, 14, 22, '#ff9a80', 22, 220, 40)
    return im


def big_hall():
    H = 352; im, b = new(W, H)
    dado(im, b, H, 250, '#1a1f23', '#4a5a62', 21)
    for x in (0, 256): column(b, x, H, '#262d32', '#64757d', 30); b.p('#1c2226', x + 30, 60, x + 30, 0, x + 110, 0); b.l('#4a5a62', x + 30, 60, x + 110, 0)
    b.r(K[0], 0, 100, W, 20); b.r('#262d32', 0, 101, W, 18); b.r('#64757d', 0, 101, W, 1)
    for x in (128, 384): lamp(im, x, 130, 30, '#ff8a6a', 24, 200, 70)
    return im


H_ = H
ROOMS = {'sort': sort, 'press': press, 'crush': crush, 'heap': heap, 'duct': duct, 'furnace': furnace, 'under': under, 'assembly': assembly, 'ante': ante, 'hall': big_hall}

# ================================================================== terrain materials: 256x256, seamless, world-anchored
M = 256


def tiled(draw, bg):
    """Draws into nine copies, so whatever crosses the border comes back on the other side."""
    im = canvas(M, M); Pen(im).r(bg, 0, 0, M, M)
    for oy in (-M, 0, M):
        for ox in (-M, 0, M): draw(Pen(im, ox, oy), Random(5))
    return im


def m_yard():
    def d(b, q):
        for _ in range(260): b.r(q.choice(['#2b1f19', '#1d1512', '#34251c', '#241a16']), q.randrange(M), q.randrange(M), q.randrange(3, 26), q.randrange(1, 4))
        for _ in range(46): junk(b, q, q.randrange(M), q.randrange(M), q.randrange(10, 24), q.randrange(7, 14), ('#3a2418', '#2b2422', '#452a1a', '#2f2a28'))
    return tiled(d, '#221915')


def m_scrap():
    def d(b, q):
        for _ in range(420): junk(b, q, q.randrange(M), q.randrange(M), q.randrange(16, 38), q.randrange(10, 22), ('#4a2c1c', '#5c3420', '#3a302c', '#33393c', '#6b3f22', '#40342c', '#4a4640', '#2d2826', '#3f4a42'))
    return tiled(d, '#1a1210')


def plates(im, w, h, tones, hi, dark, q, rivet=True):
    b = Pen(im)
    for y in range(0, M, h):
        for x in range(0, M, w):
            t = q.choice(tones); b.r(dark, x, y, w, h); b.r(t, x + 1, y + 1, w - 2, h - 2); b.r(mix(t, hi, .4), x + 1, y + 1, w - 2, 1)
            if rivet: [b.r(mix(t, hi, .8), x + u, y + v, 1, 1) for u in (4, w - 5) for v in (4, h - 5)]
    return b


def m_plant():
    im = canvas(M, M); b = Pen(im); b.r('#231c19', 0, 0, M, M)
    for x in range(0, M, 16): b.r('#2a211d', x, 0, 9, M); b.r('#37291f', x, 0, 1, M); b.r('#171210', x + 13, 0, 3, M)
    for y in (0, 128): b.r('#120e0c', 0, y, M, 4); b.r('#4a3426', 0, y + 4, M, 1)
    for x in (30, 150, 210): stain(im, R, x, 6, 26, 100, U[2], 90)
    return im


def m_steel():
    im = canvas(M, M); plates(im, 64, 64, ('#28231f', '#2d2622', '#25211f'), '#8a6a52', '#14100e', R); b = Pen(im)
    for x, y in ((64, 64), (192, 128)): [b.r('#181412', x + 12, y + 16 + k * 6, 40, 3) for k in range(6)]
    stain(im, R, 10, 2, 40, 80, U[2], 80); stain(im, R, 140, 66, 50, 90, U[2], 80)
    return im


def m_press():
    im = canvas(M, M); plates(im, 64, 32, ('#2b2220', '#271f1d', '#302522'), '#8a5a44', '#120d0c', R); b = Pen(im)
    for y in (96, 224): hazard(b, 0, y + 2, M, 6, 16, '#4a3714', '#1a1412')
    stain(im, R, 90, 0, 60, 120, U[2], 90)
    return im


def m_furnace():
    im = canvas(M, M); b = Pen(im); q = Random(8); b.r('#120b09', 0, 0, M, M)
    for j, y in enumerate(range(0, M, 16)):
        for x in range(0, M, 32):
            u = (x + (16 if j % 2 else 0)); t = q.choice(['#33201a', '#2d1b16', '#3a251d', '#2a1a16'])
            for o in (0, -M): b.r(t, u + 1 + o, y + 1, 30, 14); b.r(mix(t, '#ffb070', .2), u + 1 + o, y + 1, 30, 1)
    for x in (0, 128): b.r('#120b09', x, 0, 14, M); b.r('#4a2f24', x + 1, 0, 12, M); b.r('#8a5638', x + 1, 0, 1, M); [b.r('#a86a46', x + 6, y, 2, 2) for y in range(8, M, 32)]
    return im


def m_lab():
    im = canvas(M, M); plates(im, 64, 64, ('#1f262a', '#1c2327', '#232b30'), '#7d929b', '#0e1214', R); b = Pen(im)
    for x in (32, 160): b.r('#0e1214', x, 0, 8, M); b.r(A[0], x + 2, 0, 4, M); b.r(A[1], x + 3, 0, 1, M)
    return im


def m_belt():
    im = canvas(M, M); plates(im, 32, 64, ('#231c1a', '#27201d'), '#7a5a48', '#0f0b0a', R); b = Pen(im)
    for x in range(0, M, 64): b.l('#3a2c25', x + 2, 4, x + 30, 60, w=3); b.l('#3a2c25', x + 30, 4, x + 2, 60, w=3)
    return im


def m_deck():
    im = canvas(M, M); b = Pen(im); b.r('#2a2523', 0, 0, M, M)
    for y in range(0, M, 12):
        for x in range(0, M, 12): b.l('#3d3531', x + 2, y + 5, x + 5, y + 2); b.l('#3d3531', x + 8, y + 8, x + 11, y + 11)
    for x in (0, 128): b.r('#14100f', x, 0, 3, M); b.r('#544740', x + 3, 0, 1, M)
    return im


def m_machine():
    im = canvas(M, M); b = plates(im, 64, 64, ('#3a2f2a', '#352b27'), '#c08a5a', '#150f0d', R)
    for x in range(0, M, 64):
        for y in range(0, M, 64): b.r('#1a1311', x + 12, y + 14, 40, 26); [b.r('#4a3a30', x + 15, y + 17 + k * 6, 34, 3) for k in range(4)]; hazard(b, x + 8, y + 48, 48, 6, 12, Y[1], '#17120f')
    return im


MATS = {'yard': m_yard, 'scrap': m_scrap, 'plant': m_plant, 'steel': m_steel, 'press': m_press, 'furnace': m_furnace, 'lab': m_lab, 'belt': m_belt, 'deck': m_deck, 'machine': m_machine}

out = {'rooms': {n: save(f(), f'fsr_{n}.png') for n, f in ROOMS.items()}, 'materials': {n: i for i, n in enumerate(MATS)}}
cols = 4; big = canvas(M * cols, M * math.ceil(len(MATS) / cols))
for i, f in enumerate(MATS.values()): big.paste(f(), (M * (i % cols), M * (i // cols)))
out['mat'] = {**save(big, 'fs_materials.png'), 'cols': cols, 'size': M}
(OUT / 'foundry_rooms.json').write_text(json.dumps(out, indent=1) + '\n')
print('rooms', list(out['rooms']), 'materials', len(MATS))
