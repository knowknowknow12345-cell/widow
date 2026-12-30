"""Scenery and machine parts of STAGE 03 (중공업 제련 시설), packed into one atlas.

    python3 scripts/build_stage03_props.py   → assets/characters/stage03/fs_props.png + foundry_props.json

name → [x, y, w, h]; moving parts are cels (`name_0`…) or single parts the game turns about their middle or joint."""
from foundry_pixels import *

sprites = {}


def put(name, im):
    assert name not in sprites, name
    sprites[name] = im


def plate(b, x, y, w, h, c, hi=None, rv=True):
    hi = hi or mix(c, '#ffe0c0', .35); b.r(K[0], x - 1, y - 1, w + 2, h + 2); b.r(c, x, y, w, h); b.r(hi, x, y, w, 1); b.r(mix(c, hi, .5), x, y, 1, h); b.r(mix(c, K[0], .45), x, y + h - 2, w, 2); b.r(mix(c, K[0], .35), x + w - 2, y, 2, h)
    if rv and w > 14 and h > 12: [b.r(hi, x + u, y + v, 1, 1) for u in (3, w - 4) for v in (3, h - 4)]


# ================================================================== broken machines (명세 9 enemies and older ones)
def bot(b, x, y, s, R, c=S[3], flip=1, eye=None, legs=True):
    """A robot thrown away: torso on its side, head, limbs, torn cables. (x, y) = where it lies."""
    hi, dk = mix(c, '#ffffff', .35), mix(c, K[0], .5); f = flip; q = b.at(x, y)
    P = lambda *a: [v * s * (f if i % 2 == 0 else 1) for i, v in enumerate(a)]
    if legs:
        for d in (0, 9): q.l(K[0], *P(-12, -8 - d * .5, -34, -13 + d, -52, -3 + d * .3), w=round(9 * s)); q.l(dk if d == 0 else c, *P(-12, -8 - d * .5, -34, -13 + d, -52, -3 + d * .3), w=round(6 * s)); ell(q, U[3], *P(-34, -13 + d), 3 * s)
    q.p(K[0], *P(-17, 1, -15, -24, 4, -31, 23, -26, 25, -3, 12, 2)); q.p(c, *P(-15, 0, -13, -22, 4, -29, 21, -24, 23, -4, 11, 0)); q.l(hi, *P(-13, -22, 4, -29, 21, -24)); q.p(dk, *P(-6, -18, 8, -22, 14, -14, 9, -5, -4, -5)); q.l(U[4], *P(-2, -14, 6, -16, 4, -8, 10, -9)); q.l(A[1], *P(1, -10, 9, -13))
    q.l(K[0], *P(18, -22, 36, -36, 50, -26), w=round(8 * s)); q.l(c, *P(18, -22, 36, -36, 50, -26), w=round(5 * s)); q.l(hi, *P(18, -24, 36, -38, 50, -28)); [q.l(dk, *P(50, -26, 57, -30 + k * 6), w=2) for k in range(3)]
    ell(q, K[0], *P(33, -9), 10 * s); ell(q, c, *P(33, -9), 9 * s); q.r(K[0], *P(30 if f > 0 else 39, -12), 9 * s, 4 * s); q.r(eye or RED[0], *P(31 if f > 0 else 38, -11), 7 * s, 2 * s); q.l(hi, *P(26, -14, 33, -18, 39, -15))
    for k in range(3): q.l(R.choice((U[3], RED[1], A[1])), *P(-15, -10 - k * 4, -22 - k * 3, -4, -24 - k * 4, 1))


def vessel_junk(b, x, y, a, R):
    """A cracked AT cell among the scrap; a little is still in it."""
    ux, uy = cos(a), sin(a); L = 17
    b.l(K[0], x - ux * L, y - uy * L, x + ux * L, y + uy * L, w=15); b.l(S[3], x - ux * L, y - uy * L, x + ux * L, y + uy * L, w=12); b.l(A[0], x - ux * 11, y - uy * 11, x + ux * 11, y + uy * 11, w=9); b.l(A[1], x - ux * 11, y - uy * 11, x + ux * 4, y + uy * 4, w=6); b.l(A[2], x - ux * 9, y - uy * 9 - 1, x - ux * 1, y - uy * 1 - 1, w=2); b.l(S[5], x - ux * L, y - uy * L - 5, x + ux * L, y + uy * L - 5); b.l(K[0], x + ux * 2, y - 5, x + ux * 6, y, x + ux * 3, y + 5)


def heap(w, h, seed, bots=1, cells=1):
    R = Random(seed); im, b = new(w, h); cx = w * R.uniform(.42, .58)
    top = lambda x: h * .9 * max(0, 1 - (abs(x - cx) / (w * .52)) ** 1.35) + 3 * sin(x * .13 + seed) + 3
    for x in range(w): b.r(K[1], x, h - top(x), 1, top(x))
    items = sorted(((R.random() ** .7, R.randrange(4, w - 4)) for _ in range(round(w * h / 62))), key=lambda t: -t[0])
    done = 0
    for i, (k, x) in enumerate(items):
        y = h - k * top(x) + 2
        if i > len(items) * .35 * (done + 1) and done < bots and 50 < x < w - 60 and h - y > 18: bot(b, x, y + 6, R.uniform(.7, 1.0), R, R.choice((S[3], '#4a4038', U[2], '#3f4a42')), R.choice((1, -1)), R.choice((None, H[2]))); done += 1
        elif R.random() < .012 * cells: vessel_junk(b, x, y, R.uniform(-.7, .7), R)
        else: junk(b, R, x, y, R.randrange(12, 34), R.randrange(9, 20), (U[1], U[2], U[2], U[3], K[4], K[5], S[2], S[3], '#3b4a40', '#54452b'))
    for k in range(h // 14): b.l(S[4], cx + R.randrange(-w // 3, w // 3), h * .5, cx + R.randrange(-w // 3, w // 3), R.randrange(2, h // 2), w=2)   # bars sticking out
    d = canvas(w, h); ImageDraw.Draw(d).rectangle((0, h - 7, w, h), rgb(K[0], 120)); im = Image.composite(Image.alpha_composite(im, d), im, im.getchannel('A'))
    return edge(im)


for n, a in {'heapA': (320, 132, 3, 2, 2), 'heapB': (232, 86, 5, 1, 2), 'heapC': (150, 54, 8, 1, 1), 'heapD': (92, 30, 12, 0, 1)}.items(): put(n, heap(*a))


def wreck(seed, c, s=1.0, f=1, eye=None):
    im, b = new(132, 56); bot(b, 62, 53, s, Random(seed), c, f, eye); rust = Random(seed); [stain(im, rust, rust.randrange(30, 90), 26, 8, 20, U[2], 110) for _ in range(3)]
    im = Image.composite(im, canvas(132, 56), im.getchannel('A').point(lambda v: 255 if v > 200 else 0)); return edge(im.crop(im.getbbox()))


put('wreckA', wreck(1, S[3], 1.1)); put('wreckB', wreck(2, '#5b3a28', 1.15, -1, H[2])); put('wreckC', wreck(3, '#46524a', .95))


def big_wreck():   # a crushing machine's hull, burnt out, leaning on its press arm
    im, b = new(190, 128)
    b.l(K[0], 128, 40, 166, 26, 176, 78, w=24); b.l(U[2], 128, 40, 166, 26, 176, 78, w=19); b.l(U[4], 126, 32, 164, 17); plate(b, 154, 76, 34, 48, S[3]); hazard(b, 156, 112, 30, 9, 10, Y[1], K[1])
    b.p(K[0], 14, 126, 24, 44, 60, 16, 118, 20, 142, 52, 136, 126); b.p(U[2], 17, 125, 27, 46, 61, 18, 117, 22, 139, 53, 133, 125); b.l(U[5], 27, 46, 61, 18, 117, 22, 139, 53); b.p(U[1], 40, 60, 66, 38, 110, 42, 120, 62, 114, 108, 44, 108); b.p(K[1], 52, 66, 72, 50, 104, 54, 108, 98, 58, 98)
    R = Random(4)
    for k in range(9): b.l(R.choice((U[3], RED[1], A[1], S[4])), 58 + k * 5, 60 + k % 3 * 6, 60 + k * 5, 84, 54 + k * 6, 100, w=2)
    ell(b, K[0], 70, 26, 17, 13); ell(b, S[3], 70, 25, 15, 11); b.r(K[0], 60, 22, 21, 6); b.r(RED[0], 62, 23, 17, 3); b.r(RED[1], 63, 24, 5, 1)
    for x in (30, 84): b.p(K[0], x, 126, x + 6, 98, x + 40, 98, x + 46, 126); b.p(U[1], x + 2, 126, x + 8, 100, x + 38, 100, x + 43, 126); b.l(U[4], x + 8, 100, x + 38, 100)
    stain(im, R, 40, 46, 70, 60, K[1], 160); return edge(im)


put('wreckBig', big_wreck())


def at_junk(seed):
    R = Random(seed); im, b = new(104, 44)
    for k in range(5): junk(b, R, 14 + k * 19, 38, 26, 14)
    for k in range(3): vessel_junk(b, 24 + k * 27, 27 + (k % 2) * 7, R.uniform(-.8, .8), R)
    b.l(A[2], 20, 40, 34, 36, 40, 41); return edge(im)


put('atJunkA', at_junk(3)); put('atJunkB', at_junk(7))


# ================================================================== containers and crates (solids: exact size)
def container(w, h, c, seed):
    R = Random(seed); im, b = new(w, h, K[0]); hi, dk = mix(c, '#ffd8b0', .3), mix(c, K[0], .45)
    b.r(c, 2, 2, w - 4, h - 4)
    for x in range(10, w - 12, 8): b.r(dk, x, 12, 3, h - 24); b.r(hi, x + 3, 12, 1, h - 24)
    b.r(mix(c, K[0], .15), 2, 2, w - 4, 9); b.r(hi, 2, 2, w - 4, 1); b.r(dk, 2, h - 12, w - 4, 10); b.r(mix(c, hi, .4), 2, h - 12, w - 4, 1)
    for x in (2, w - 10): b.r(c, x, 2, 8, h - 4); b.r(hi, x, 2, 1, h - 4)
    for x in (2, w - 14):
        for y in (2, h - 12): b.r(K[1], x, y, 12, 10); b.r(hi, x, y, 12, 1); b.r(K[0], x + 4, y + 4, 4, 3)
    for _ in range(w // 34): stain(im, R, R.randrange(12, w - 40), 11, R.randrange(14, 30), R.randrange(40, 100), U[1], 170)
    for _ in range(w // 40):  # rusted through
        x, y = R.randrange(16, w - 30), R.randrange(24, h - 30); ell(b, U[1], x, y, R.randrange(5, 11), R.randrange(4, 8)); ell(b, K[1], x, y, R.randrange(2, 6), R.randrange(2, 4))
    stencil(b, R.choice(('SCRAP', 'AT-W', 'RC-07', 'M-31')), w - 92, 18, mix(c, '#ffffff', .4), 3); return im


for w in (192, 256, 288):
    for i, c in enumerate(('#6d3a22', '#4b4a46', '#5a4426', '#3f5047')): put(f'fbox{w}_{i}', container(w, 128, c, w + i))


def crate(w, h, c='#6a5236'):
    im, b = new(w, h, K[0]); hi, dk = mix(c, '#ffe0b0', .35), mix(c, K[0], .5); b.r(c, 1, 1, w - 2, h - 2)
    for x in range(9, w - 4, 8): b.r(dk, x, 2, 1, h - 4)
    b.l(dk, 4, h - 6, w - 6, 5, w=6); b.l(hi, 4, h - 9, w - 6, 2)
    for q in ((1, 1, w - 2, 5), (1, h - 6, w - 2, 5), (1, 1, 5, h - 2), (w - 6, 1, 5, h - 2)): b.r(mix(c, hi, .3), *q); b.r(hi, q[0], q[1], q[2], 1)
    for x in (2, w - 5):
        for y in (2, h - 5): b.r(S[5], x, y, 2, 2)
    return im


put('crate64x48', crate(64, 48)); put('crate40x40', crate(40, 40)); put('crate48x48', crate(48, 48, '#5d4a3a'))


def cube():  # a pressed bale of robots
    im, b = new(48, 48, K[0]); R = Random(6); b.r(K[2], 1, 1, 46, 46)
    for _ in range(34): junk(b, R, R.randrange(5, 43), R.randrange(5, 43), R.randrange(12, 26), R.randrange(8, 14), (S[3], S[2], U[2], U[1], '#46524a'))
    ell(b, K[0], 30, 18, 8); ell(b, S[4], 30, 18, 7); b.r(K[0], 25, 16, 10, 3); b.r(H[2], 27, 17, 5, 1); b.r(U[4], 0, 13, 48, 2); b.r(U[4], 0, 34, 48, 2); b.r(K[0], 0, 0, 48, 1); b.r(mix(S[4], U[4], .4), 1, 1, 46, 1); b.r(K[0], 0, 0, 1, 48); b.r(K[0], 47, 0, 1, 48); b.r(K[0], 0, 47, 48, 1)
    return im


put('bale', cube())
im, b = new(32, 32); drum(b, 1, 1, 30, 30, '#8a4a22', (.3, .66)); hazard(b, 1, 13, 30, 5, 8, Y[2], K[1]); put('drum', im)


# ================================================================== yard
def fence():
    im, b = new(128, 74)
    for i in range(-74, 128, 7): b.l('#5a514b80', i, 74, i + 60, 14); b.l('#5a514b80', i + 60, 74, i, 14)
    for x in (0, 64): b.r(K[0], x, 4, 6, 70); b.r(K[5], x + 1, 4, 4, 70); b.r(K[7], x + 1, 4, 1, 70); b.l(K[6], x + 3, 6, x + 10, 0)
    for y in (13, 70): b.r(K[0], 0, y, 128, 3); b.r(K[6], 0, y, 128, 1)
    for y in (2, 8): b.l(K[6], 0, y, 128, y); [b.r(K[7], x, y - 1, 1, 3) for x in range(3, 128, 9)]
    return im


put('fence', fence())


def gate():
    im, b = new(200, 120)
    for x in (0, 182): plate(b, x + 1, 6, 16, 114, '#4a3a30'); hazard(b, x + 1, 84, 16, 20, 12, Y[1], K[1])
    b.r(K[0], 18, 12, 164, 12); b.r(K[4], 18, 13, 164, 10); b.r(K[6], 18, 13, 164, 1); b.r(K[0], 42, 28, 116, 26); b.r('#2a2320', 43, 29, 114, 24); b.r(U[3], 43, 29, 114, 1)   # the game writes on it
    return im


put('gate', gate())


def yard_lamp():
    im, b = new(64, 210); b.r(K[0], 28, 20, 8, 190); b.r(K[4], 29, 20, 6, 190); b.r(K[6], 29, 20, 1, 190); plate(b, 20, 194, 24, 15, K[4])
    for x in (4, 36): b.p(K[0], x, 8, x + 24, 8, x + 20, 22, x + 4, 22); b.p(K[5], x + 1, 9, x + 23, 9, x + 19, 20, x + 5, 20); b.r('#ffcf8a', x + 4, 20, 16, 3)
    return im


put('yardLamp', yard_lamp())


def sign(w=92, h=54):
    im, b = new(w, h + 34); [b.r(K[0], x, h - 2, 6, 36) or b.r(K[5], x + 1, h - 2, 4, 36) for x in (12, w - 18)]; b.r(K[0], 0, 0, w, h); b.r('#8f6d1c', 2, 2, w - 4, h - 4); b.r(K[1], 6, 6, w - 12, h - 12); b.r('#d9a836', 2, 2, w - 4, 1); return im


put('sign', sign())


# ---- the giant crane: mast and jib tiles, slewing cab, magnet, its load
def lattice(w, h, c, hi, vertical):
    im, b = new(w, h); dk = mix(c, K[0], .4)
    if vertical:
        b.l(dk, 4, 0, w - 5, h, w=4); b.l(c, w - 5, 0, 4, h, w=4); [b.r(K[0], x, 0, 8, h) or b.r(c, x + 1, 0, 6, h) or b.r(hi, x + 1, 0, 1, h) for x in (0, w - 8)]; b.r(K[0], 0, h - 6, w, 6); b.r(c, 0, h - 5, w, 4); b.r(hi, 0, h - 5, w, 1)
    else:
        b.l(dk, 0, 4, w, h - 5, w=4); b.l(c, 0, h - 5, w, 4, w=4); [b.r(K[0], 0, y, w, 8) or b.r(c, 0, y + 1, w, 6) or b.r(hi, 0, y + 1, w, 1) for y in (0, h - 8)]; b.r(c, w - 4, 0, 4, h)
    return im


put('mast', lattice(60, 64, '#8a5a1e', '#d8973a', True)); put('jib', lattice(48, 34, '#8a5a1e', '#d8973a', False))
im, b = new(112, 74); plate(b, 0, 22, 112, 22, '#5a4022'); plate(b, 8, 40, 44, 32, '#8a5a1e'); b.r(K[0], 13, 45, 34, 17); b.r('#ffcf7a', 14, 46, 32, 9); b.r('#c98a3e', 14, 55, 32, 6); b.p(K[0], 30, 22, 56, 0, 82, 22); b.p('#8a5a1e', 33, 21, 56, 2, 79, 21); b.l('#d8973a', 33, 21, 56, 2); put('craneCab', im)
im, b = new(72, 40); b.l(S[5], 36, 0, 10, 20, w=2); b.l(S[5], 36, 0, 62, 20, w=2); ell(b, K[0], 36, 26, 36, 11); b.r(K[0], 0, 26, 72, 8); ell(b, S[3], 36, 24, 34, 9); b.r(S[2], 1, 26, 70, 6); b.r(S[5], 8, 18, 48, 1); b.r(RED[1], 30, 14, 12, 4); hazard(b, 1, 30, 70, 5, 10, Y[1], K[1]); put('magnet', im)


def load():
    im, b = new(92, 52); R = Random(15)
    for _ in range(26): junk(b, R, R.randrange(14, 78), R.randrange(6, 36), R.randrange(16, 34), R.randrange(9, 16))
    bot(b, 36, 46, .8, R, S[3], -1); return edge(im)


put('craneLoad', load())


# ================================================================== 02 sorting
def sorter():
    im, b = new(248, 150); plate(b, 20, 60, 190, 70, '#4a3a30'); plate(b, 0, 30, 62, 100, '#5a4436'); b.p(K[0], 4, 0, 74, 0, 56, 32, 14, 32); b.p('#6d4a34', 6, 1, 72, 1, 55, 31, 15, 31); b.l(U[5], 6, 1, 72, 1)
    for x in (24, 192, 110): b.r(K[0], x, 128, 12, 22); b.r(K[4], x + 1, 128, 10, 22)
    for x in (84, 146): ell(b, K[0], x, 94, 28); ell(b, '#1c1614', x, 94, 26)   # the drums turn here
    hazard(b, 20, 122, 190, 7, 16, Y[1], K[1]); plate(b, 178, 70, 26, 34, '#2b2522'); [b.r(c, 183 + k * 6, 75, 4, 3) for k, c in enumerate((H[2], '#7ad070', H[4]))]; [b.r(A[1], 183, 84 + k * 5, 16 - k * 3, 2) for k in range(3)]
    b.p(K[0], 208, 66, 248, 92, 248, 108, 208, 96); b.p('#5a4436', 209, 68, 246, 93, 246, 105, 209, 94); b.l(U[5], 209, 68, 246, 93); stain(im, Random(2), 60, 62, 60, 50, U[1], 130); return im


put('sorter', sorter())
for i in range(4):
    im, b = new(52, 52); a = i / 4 * pi / 3; ell(b, U[1], 26, 26, 24); ell(b, None, 26, 26, 24, None, U[4])
    for k in range(6): t = a + k * pi / 3; b.l(K[0], 26, 26, 26 + cos(t) * 23, 26 + sin(t) * 23, w=5); b.l(U[3], 26, 26, 26 + cos(t) * 23, 26 + sin(t) * 23, w=3); b.l(S[5], 26 + cos(t) * 15, 26 + sin(t) * 15, 26 + cos(t + .3) * 22, 26 + sin(t + .3) * 22, w=2)
    ell(b, K[4], 26, 26, 7); ell(b, U[5], 25, 25, 3); put(f'sortDrum_{i}', im)


# ---- industrial arm: base, two links lying along +x (joint at `ay` px from the left), claw
def link(L, w, c, acc):
    im, b = new(L + w * 2, w * 2 + 2); m = w + 1; b.p(K[0], w * .4, m - w * .8, L + w, m - w * .5, L + w, m + w * .5, w * .4, m + w * .8); b.p(c, w * .4 + 1, m - w * .7, L + w - 1, m - w * .4, L + w - 1, m + w * .4, w * .4 + 1, m + w * .7); b.l(mix(c, '#ffffff', .4), w, m - w * .7, L + w - 1, m - w * .4); b.l(S[5], w * 1.6, m + w * .15, L, m + w * .1, w=2)
    ell(b, K[0], w, m, w); ell(b, acc, w, m, w - 1.5); ell(b, K[1], w, m, w * .35); b.r(mix(acc, '#ffffff', .5), w - 2, m - w * .7, 4, 1); return im


put('armBase', (lambda im, b: (plate(b, 0, 22, 56, 14, K[4]), plate(b, 10, 6, 36, 18, '#a3661e'), hazard(b, 2, 29, 52, 5, 10, Y[1], K[1]), im)[-1])(*new(56, 36)))
put('armUpper', link(58, 12, '#a3661e', U[4])); put('armFore', link(48, 9, '#b8782a', S[4]))
im, b = new(24, 26); plate(b, 0, 8, 8, 10, S[3]); b.l(K[0], 8, 9, 17, 3, 23, 8, w=4); b.l(S[5], 8, 9, 17, 3, 23, 8, w=2); b.l(K[0], 8, 16, 17, 22, 23, 17, w=4); b.l(S[5], 8, 16, 17, 22, 23, 17, w=2); put('armClaw', im)
im, b = new(30, 26); plate(b, 0, 9, 12, 8, S[3]); b.p(K[0], 12, 10, 26, 12, 26, 14, 12, 16); b.p(S[5], 12, 11, 25, 13, 12, 15); b.r(A[3], 25, 12, 4, 2); put('armTorch', im)

for i in range(6):
    im, b = new(74, 74); gear(b, 37, 37, 35, i / 6 * 2 * pi / 14, '#5a4436', 14); put(f'gearBig_{i}', im)
    im, b = new(46, 46); gear(b, 23, 23, 21, i / 6 * 2 * pi / 10, '#6b4a34', 10, 4); put(f'gearSmall_{i}', im)


# ================================================================== 03 compressors, shredder
im, b = new(120, 40); plate(b, 0, 8, 120, 26, '#4a3530'); hazard(b, 2, 25, 116, 7, 14, Y[2], K[1]); b.r(K[0], 20, 0, 80, 9); b.r(S[3], 21, 0, 78, 8); put('pressHead', im)
im, b = new(150, 210); [plate(b, x, 0, 22, 210, '#33291f') for x in (0, 128)]; plate(b, 0, 0, 150, 26, '#4a3530'); plate(b, 0, 176, 150, 34, '#3a2e28'); [b.r(U[1], x, 4, 4, 16) for x in range(30, 124, 12)]; put('pressFrame', im)
for i in range(4):  # twin toothed drums eating scrap, seen through the machine's window
    im, b = new(170, 116); plate(b, 0, 0, 170, 116, '#40322b'); hazard(b, 0, 104, 170, 8, 16, Y[1], K[1]); b.r(K[0], 14, 14, 142, 84); b.r('#120d0b', 16, 16, 138, 80)
    for x, d in ((56, 1), (114, -1)):
        a = d * i / 4 * 2 * pi / 9
        for k in range(9): t = a + k * 2 * pi / 9; b.p(S[5], 0 + x + cos(t) * 24, 56 + sin(t) * 24, x + cos(t + .16 * d) * 36, 56 + sin(t + .16 * d) * 36, x + cos(t + .5 * d) * 25, 56 + sin(t + .5 * d) * 25)
        ell(b, K[0], x, 56, 26); ell(b, S[3], x, 56, 25); ell(b, S[2], x, 56, 18); [b.l(S[5], x + cos(a + k * 2.09) * 6, 56 + sin(a + k * 2.09) * 6, x + cos(a + k * 2.09) * 17, 56 + sin(a + k * 2.09) * 17, w=3) for k in range(3)]; ell(b, U[4], x, 56, 5)
    R = Random(3); [junk(b, R, 85 + R.randrange(-26, 26), 24 + R.randrange(-4, 6) + i, 18, 9) for _ in range(6)]; put(f'shredder_{i}', im)


# ================================================================== saw blades, r = 32 (pits, 명세 11)
for i in range(6):
    im, b = new(68, 68); blade(b, 34, 34, 32, i / 6 * 2 * pi / 16, 16); put(f'saw_{i}', im)


# ================================================================== SCRAP CRUSHER: the front of the disposal line (272 px high)
for i in range(6):  # saws r = 66, and the toothed drum along the floor r = 40
    im, b = new(136, 136); blade(b, 68, 68, 66, i / 6 * 2 * pi / 20, 20, S[6], '#6a5e58', K[4]); ell(b, None, 68, 68, 44, None, RED[1]); put(f'bigSaw_{i}', im)
    im, b = new(86, 86); a = -i / 6 * 2 * pi / 11
    for k in range(11): t = a + k * 2 * pi / 11; b.p(K[0], 43 + cos(t - .06) * 27, 43 + sin(t - .06) * 27, 43 + cos(t - .22) * 43, 43 + sin(t - .22) * 43, 43 + cos(t + .5) * 27, 43 + sin(t + .5) * 27); b.p(S[6], 43 + cos(t) * 28, 43 + sin(t) * 28, 43 + cos(t - .2) * 41, 43 + sin(t - .2) * 41, 43 + cos(t + .4) * 28, 43 + sin(t + .4) * 28)
    ell(b, K[0], 43, 43, 30); ell(b, '#6d3422', 43, 43, 28); ell(b, U[1], 43, 43, 20); [b.r(U[5], 41 + cos(a + k * 1.257) * 23, 41 + sin(a + k * 1.257) * 23, 4, 4) for k in range(5)]; ell(b, U[4], 43, 43, 7); put(f'maw_{i}', im)


def crusher_body():
    W, Hh = 300, 272; im, b = new(W, Hh); R = Random(12)
    b.p(K[0], 0, 0, 236, 0, 262, 26, 262, 70, 214, 96, 214, 176, 256, 200, 262, 272, 0, 272); b.p('#4a2f24', 0, 2, 234, 2, 260, 27, 260, 69, 212, 95, 212, 177, 254, 201, 260, 270, 0, 270); b.l(U[5], 0, 2, 234, 2, 260, 27)
    for x in range(0, 210, 52): plate(b, x + 2, 8, 48, 60, R.choice(('#5a382a', '#4f3226', '#633d2b'))); plate(b, x + 2, 196, 48, 66, R.choice(('#53352a', '#4a2f26')))
    b.r(K[0], 0, 74, 208, 116); b.r('#191110', 0, 76, 206, 112)  # the engine behind its grille
    for x in (20, 92, 162): gear(b, x + 14, 118, 30, .3 * x, '#6b4a34', 12); gear(b, x + 38, 158, 20, .2, '#7a5236', 9)
    pipe(b, (0, 88, 206, 88), 9, '#6d3422', U[4], U[0]); pipe(b, (0, 178, 206, 178), 7, S[3], S[5], S[1])
    hazard(b, 0, 66, 256, 9, 22, Y[2], K[1]); hazard(b, 0, 188, 210, 8, 22, Y[2], K[1]); hazard(b, 0, 258, 258, 12, 26, Y[2], K[1])
    b.p(K[0], 214, 30, 256, 30, 256, 62, 214, 74); b.p(RED[0], 217, 33, 253, 33, 253, 60, 217, 70)   # the scanner's red slit
    for x in (12, 64, 116, 168): stain(im, R, x, 10, 30, 56, U[1], 160)
    stencil(b, 'SC-01', 14, 30, '#d9a836', 5); return im


put('crusherBody', crusher_body())


# ================================================================== 05 furnaces
def furnace():
    im, b = new(230, 260); c, hi = '#4a3028', '#a5623a'
    b.p(K[0], 20, 260, 34, 96, 66, 52, 164, 52, 196, 96, 210, 260); b.p(c, 22, 260, 36, 97, 67, 54, 163, 54, 194, 97, 208, 260); b.l(hi, 36, 97, 67, 54, 163, 54); b.p('#2c1b17', 160, 56, 194, 97, 208, 260, 176, 260)
    for y in (96, 140, 226): b.r(K[0], 26, y, 178, 9); b.r('#6b4636', 27, y + 1, 176, 7); b.r(hi, 27, y + 1, 176, 1); [b.r(U[5], x, y + 4, 2, 2) for x in range(34, 200, 14)]
    b.r(K[0], 84, 0, 62, 54); b.r('#3a251e', 86, 0, 58, 53); b.r(hi, 86, 0, 2, 53); b.r(K[0], 78, 44, 74, 10); b.r('#6b4636', 79, 45, 72, 8)
    ell(b, K[0], 115, 186, 42); ell(b, '#6b4636', 115, 186, 40); ell(b, H[0], 115, 186, 33); ell(b, H[1], 115, 188, 30); ell(b, H[2], 115, 191, 26); ell(b, H[3], 115, 195, 20); ell(b, H[4], 115, 199, 13); [b.r(K[1], 88 + k * 13, 154, 4, 66) for k in range(5)]
    pipe(b, (0, 120, 36, 120), 13, U[2], U[4], U[0]); pipe(b, (204, 160, 230, 160, 230, 260), 13, U[2], U[4], U[0]); return im


put('furnace', furnace())
im, b = new(104, 88); b.l(K[0], 6, 30, 52, 4, 98, 30, w=6); b.l(S[4], 6, 30, 52, 4, 98, 30, w=4); b.p(K[0], 4, 26, 100, 26, 88, 86, 16, 86); b.p('#4a3028', 6, 28, 98, 28, 86, 84, 18, 84); b.l('#a5623a', 6, 28, 98, 28); b.r(H[2], 12, 29, 80, 6); b.r(H[4], 16, 30, 72, 3); b.r('#2c1b17', 16, 50, 72, 7); b.r('#a5623a', 16, 50, 72, 1); b.p(H[1], 34, 58, 70, 58, 66, 78, 38, 78); b.p(H[2], 42, 62, 62, 62, 60, 74, 44, 74); put('ladle', im)
im, b = new(70, 60); b.p(K[0], 0, 0, 70, 0, 70, 22, 44, 40, 44, 60, 20, 60, 20, 40, 0, 22); b.p('#5c3a2c', 2, 2, 68, 2, 68, 21, 42, 38, 42, 58, 22, 58, 22, 38, 2, 21); b.l('#a5623a', 2, 2, 68, 2); b.r(H[3], 24, 50, 16, 9); b.r(H[5], 28, 52, 8, 7); put('spout', im)
for i in range(8):  # the skin of molten metal: 128 x 24, repeats sideways; its crest is row 2
    im, b = new(128, 24, H[2]); p = i / 8 * 2 * pi
    for x in range(128):
        u = x / 128 * 2 * pi; y = 2 + round(1.4 + 1.2 * sin(u * 3 + p) + .6 * sin(u * 5 - p)); im.paste((0, 0, 0, 0), (x, 0, x + 1, y)); b.r(H[5], x, y, 1, 2); b.r(H[4], x, y + 2, 1, 3); b.r(H[3], x, y + 5, 1, 5)
        if sin(u * 4 + p + sin(u * 2) * 2) > .62: b.r(H[1], x, y + 3 + round(sin(u * 7) * 2), 1, 3)   # crusts drifting
        if sin(u * 6 - p * 1 + 2) > .8: b.r(H[4], x, 15 + round(3 * sin(u * 3)), 1, 1)
    put(f'melt_{i}', im)
im, b = new(128, 64); bands(im, 0, 64, [H[2], '#a8300c', H[1], '#5a1608', H[0]]); R = Random(2); [b.r(R.choice((H[2], H[3], H[0])), R.randrange(120), R.randrange(60), R.randrange(4, 16), 1) for _ in range(60)]; put('meltBody', im)


# ================================================================== 06 reassembly
def assembler():
    im, b = new(210, 180); c = '#2f3a40'; plate(b, 0, 150, 210, 30, '#28323a'); plate(b, 0, 0, 210, 30, c); [plate(b, x, 28, 24, 124, c) for x in (0, 186)]; hazard(b, 0, 172, 210, 7, 16, Y[1], K[1])
    b.r('#0b1013', 26, 32, 158, 116); [b.r('#141c21', x, 32, 2, 116) for x in range(36, 184, 16)]; ell(b, K[0], 105, 90, 38); ell(b, '#1c262c', 105, 90, 36); ell(b, None, 105, 90, 36, None, A[1]); ell(b, None, 105, 90, 28, None, A[0])
    for x in (5, 191): b.r(A[0], x, 40, 12, 98); b.r(A[1], x + 3, 42, 6, 94); [b.r(c, x, y, 12, 4) for y in range(56, 132, 20)]
    [b.r(q, 60 + k * 10, 12, 6, 5) for k, q in enumerate((A[2], A[2], H[3], A[1], RED[1], A[2], A[1], A[2], H[3]))]; return im


put('assembler', assembler())


def half_bot(kind):   # hangs from its shoulders, upright; what is missing differs
    im, b = new(56, 104); c, dk, hi = S[3], S[2], S[5]
    b.r(K[0], 24, 0, 8, 12); b.r(S[4], 25, 0, 6, 12); b.p(K[0], 8, 18, 48, 18, 42, 54, 14, 54); b.p(c, 10, 20, 46, 20, 40, 52, 16, 52); b.l(hi, 10, 20, 46, 20); b.p(dk, 18, 26, 38, 26, 34, 46, 22, 46); ell(b, A[0], 28, 35, 7); ell(b, A[1] if kind else A[2], 28, 35, 4)
    if kind != 1: ell(b, K[0], 28, 12, 9); ell(b, c, 28, 12, 8); b.r(K[0], 22, 10, 13, 4); b.r(RED[1] if kind == 0 else K[2], 24, 11, 9, 2)
    else: b.l(U[4], 26, 18, 22, 10, 25, 5); b.l(A[2], 30, 18, 33, 9, 30, 4)
    arm = lambda x, d, e: (b.l(K[0], x, 24, x + d * 6, 44, x + d * 4, e, w=8), b.l(c, x, 24, x + d * 6, 44, x + d * 4, e, w=5), b.l(hi, x - 1, 24, x + d * 6 - 1, 44))
    arm(9, -1, 66)
    if kind != 2: arm(47, 1, 66)
    else: b.l(RED[1], 47, 24, 50, 34, 47, 40); b.l(U[4], 46, 26, 45, 38)
    b.r(dk, 20, 52, 16, 8)
    if kind != 1: [(b.l(K[0], x, 58, x + d * 3, 78, x + d, 100, w=9), b.l(c, x, 58, x + d * 3, 78, x + d, 100, w=6), ell(b, U[3], x + d * 3, 78, 3)) for x, d in ((22, -1), (34, 1))]
    else: [b.l(q, x, 60, x + 2, 70, x - 1, 78) for x, q in ((22, U[4]), (27, A[2]), (32, RED[1]))]
    return edge(im)


for i in range(3): put(f'halfBot_{i}', half_bot(i))


def vessel():
    im, b = new(68, 150); plate(b, 4, 0, 60, 20, '#2f3a40'); plate(b, 0, 126, 68, 24, '#2f3a40'); b.r(K[0], 9, 20, 50, 106); b.r(A[0], 11, 20, 46, 106); b.r('#0d3646', 15, 20, 38, 106); b.r(A[1], 13, 22, 2, 102); b.r('#2e8fae', 47, 26, 2, 90)
    for y in (46, 98): b.r(K[0], 8, y, 52, 5); b.r(S[3], 9, y + 1, 50, 3); b.r(S[5], 9, y + 1, 50, 1)
    [b.r(q, 12 + k * 9, 134, 5, 4) for k, q in enumerate((A[2], A[2], A[1], H[3], A[1]))]; return im


put('vessel', vessel())
im, b = new(86, 104); b.r(K[0], 0, 0, 86, 104); b.r('#39454b', 2, 2, 82, 102); b.r('#1f2a2f', 9, 26, 68, 78); b.r(K[0], 42, 26, 2, 78); [b.r('#2f3d44', x, 32, 26, 66) for x in (13, 47)]; b.r('#134a33', 12, 6, 62, 14); b.r('#3ad08a', 12, 6, 62, 1); b.r('#d8dfe2', 34, 62, 5, 12); b.r('#d8dfe2', 47, 62, 5, 12); hazard(b, 2, 98, 82, 6, 12, Y[1], K[1]); put('exitDoor', im)
im, b = new(60, 44); plate(b, 0, 0, 60, 44, S[2]); b.r(K[0], 4, 4, 52, 36); [b.r(S[3], 5, 6 + k * 7, 50, 4) or b.r(S[5], 5, 6 + k * 7, 50, 1) for k in range(5)]; put('vent', im)
im, b = new(120, 64); [plate(b, x, 0, 9, 64, K[4]) for x in (6, 104)]; [b.r(K[0], 0, y, 120, 8) or b.r(U[2], 0, y + 1, 120, 6) or b.r(U[4], 0, y + 1, 120, 1) for y in (8, 26, 44)]; [flange(b, x, y, 8, False, U[3], U[5]) for x, y in ((38, 12), (76, 30), (52, 48))]; ell(b, K[0], 76, 30, 8); ell(b, RED[1], 76, 30, 7); ell(b, K[1], 76, 30, 3); put('pipes', im)


def stairs():
    im, b = new(150, 112)
    for i in range(14): b.r(K[0], i * 9, 104 - i * 8, 26, 5); b.r(K[5], i * 9, 104 - i * 8, 25, 3); b.r(K[7], i * 9, 104 - i * 8, 25, 1)
    b.l(K[0], 2, 110, 124, 2, w=6); b.l(K[5], 2, 110, 124, 2, w=4); b.l(K[7], 24, 78, 146, 0 - 30, w=2); [b.r(K[5], 24 + i * 24, 78 - i * 21, 2, 28) for i in range(5)]; return im


put('stairs', stairs())
im, b = new(150, 90); b.r(K[0], 0, 0, 150, 90); b.r('#141a1e', 3, 3, 144, 84); [b.r(K[4], x, 0, 4, 90) for x in (0, 48, 97, 146)]; [b.r(K[4], 0, y, 150, 4) for y in (0, 43, 86)]; put('windowFrame', im)

W0 = 1024; order = sorted(sprites, key=lambda n: (-sprites[n].height, -sprites[n].width, n)); x = y = row = 0; at = {}
for n in order:
    w, h = sprites[n].size
    if x + w > W0: x, y, row = 0, y + row + 1, 0
    at[n] = [x, y, w, h]; x, row = x + w + 1, max(row, h)
im = canvas(W0, y + row)
for n, (x, y, w, h) in at.items(): im.paste(sprites[n], (x, y))
save(im, 'fs_props.png')
(OUT / 'foundry_props.json').write_text(json.dumps({'src': 'fs_props.png', 'at': {n: at[n] for n in sorted(at)}}, separators=(',', ':')).replace('],', '],\n') + '\n')
print(len(at), 'sprites', im.size)
