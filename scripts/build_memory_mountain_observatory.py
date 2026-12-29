"""MEMORY 03 — 산 정상 전망대: a path through the wood up to the lookout, from the last of the night to sunrise.
Painted in the light of the sunrise; the game lays the blue of the dawn over it and takes it away as she climbs.

    python3 scripts/build_memory_mountain_observatory.py [previewDir]
"""
import sys
from memory_pixels import *

W, H = 1800, 640
# the ground she walks on: [x, y], straight in between
PATH = [[0, 556], [250, 556], [430, 496], [560, 486], [660, 470], [860, 470], [1100, 372], [1230, 356], [1310, 352], [1800, 352]]
P = Place('mountain_observatory', W, H)
gy = lambda x: float(np.interp(x, [p[0] for p in PATH], [p[1] for p in PATH]))
INK = '#0f1622'
GREEN = ['#12261f', '#1c3b2b', '#2c5637', '#477a43', '#7f9f4a', '#d9bd5c']
ROCK = ['#1d2230', '#343a4a', '#525766', '#7b7a80', '#b39f8d', '#ecc48e']
WOOD = ['#241a1c', '#43302b', '#6b4a38', '#936a49', '#c79a62', '#f0cd8a']


def sky():
    im = vertical(P.width(.03), P.height(.03), ['#2e3b70', '#3f4a83', '#5e5c97', '#8a6fa3', '#bc85a2', '#e8a08f', '#ffc182', '#ffdc98', '#ffecc0', '#ffe2b0', '#ffd8a4', '#ffd8a4'], .02, 3)
    b = Pen(im, 0, 0); r = Random(7)
    for i in range(40):
        y = r.randrange(40, 215); x = r.randrange(-30, 660); n = r.randrange(24, 100); c = '#7b6ea6' if y < 90 else '#d694a2' if y < 150 else '#ffd9a0'
        for k in range(n):
            if r.random() < sin(k / n * pi) * .9: b.r(c, x + k, y - k // 26, 1, 1)
    return im


def sun():
    im = canvas(220, 220)
    for r, a in ((108, 16), (76, 26), (50, 44), (32, 90)): glow(im, 110, 110, r, '#ffdf94', a, 4)
    d = ImageDraw.Draw(im); d.ellipse((92, 92, 128, 128), rgb('#fff0be')); d.ellipse((95, 95, 125, 125), rgb('#fffbe6'))
    return im


def ridge(f, base, amp, scale, seed, body, mist, depth, jag=.5, lit=None):
    """A chain of mountains: `body` at the crest, sinking into `mist` within `depth`; the slopes that face the sun lighter."""
    w, h = P.width(f), P.height(f)
    crest = base - np.abs(wave1(w, seed, scale, 5)) * amp * 1.6 + wave1(w, seed + 5, scale * .3, 4) * amp * jag
    d = np.arange(h)[:, None] - crest[None, :]
    t = np.clip(d / depth, 0, 1) + noise2(w, h, seed, 40, 8, 2) * .16 - .08
    a = np.array(ramp(np.clip(t, 0, 1), [body, mix(body, mist, .3), mix(body, mist, .6), mix(body, mist, .85), mist]))
    if lit:                                                    # folds: light where the ground falls to the right
        g = noise2(w, h, seed + 9, 30, 20, 3); s = (g - np.roll(g, (-2, 3), (0, 1))) * .7 + (np.gradient(crest) * .018)[None, :]
        on = (s > .034) & (d > 1) & (d < depth * .45)
        c = np.array(ramp(np.clip(t * 1.1, 0, 1), [lit, mix(lit, mist, .4), mix(lit, mist, .8), mist])); a[on] = c[on]
    return masked(Image.fromarray(a, 'RGBA'), d >= 0)


def mist(w, h, seed, color, a):
    n = noise2(w, h, seed, 220, 26, 4, True); env = np.sin(np.linspace(0, pi, h))[:, None] ** 1.2
    k = np.clip((n * env - .3) * 3.2, 0, 1); k = np.floor(k * 5) / 5
    out = np.zeros((h, w, 4), np.uint8); out[..., :3] = rgb(color)[:3]; out[..., 3] = (k * a).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def pine(h, cols, seed, lean=0):
    """Conifer: tiers of ragged boughs, the sunny side lighter. cols: dark, body, light, rim."""
    r = Random(seed); w = round(h * .46); im, b = new(w + 8, h + 2); cx = (w + 8) // 2
    b.r(cols[0], cx - max(1, h // 70), h * .5, max(2, h // 32), h * .5 + 2)
    y, n = 2, max(6, h // 13)
    for i in range(n):
        u = (i + 1) / n; half = max(2, w / 2 * u ** .85 * r.uniform(.8, 1.08)); top = 2 + (h * .9) * (i / n) ** 1.05; low = top + h * .9 / n * 1.75
        for x in range(-round(half), round(half) + 1):
            k = abs(x) / half; y0 = top + (low - top) * k * .72; y1 = min(h, top + (low - top) * (.62 + k * .38) + r.randrange(0, 4))
            c = cols[1] if x < half * .15 else cols[2]
            b.r(cols[0], cx + x, y1 - 2, 1, 3); b.r(c, cx + x, y0, 1, max(1, y1 - y0 - 2))
            if x > 0 and r.random() < .7: b.r(cols[3], cx + x, y0, 1, 1)
    return im


def leaves(w, h, seed, cols=GREEN, n=None):
    """Crown of a broad-leaved tree or a bush: clumps, each lit from the upper right."""
    r = Random(seed); im, b = new(w, h); d = b.draw; n = n or w * h // 190
    pts = []
    for _ in range(n):
        a, q = r.uniform(0, 2 * pi), r.uniform(0, 1) ** .5
        pts.append((w / 2 + cos(a) * q * (w / 2 - 9), h / 2 + sin(a) * q * (h / 2 - 8), r.uniform(5, 10)))
    for x, y, s in pts: d.ellipse((x - s - 1, y - s * .8 - 1, x + s + 1, y + s * .8 + 1), rgb(cols[0]))
    for k, (ox, oy, sc) in enumerate(((0, 0, 1), (1.6, -1.6, .74), (3, -3, .42))):
        for x, y, s in sorted(pts, key=lambda p: -p[1] + p[0] * .4):
            lit = (x / w * .55 + (1 - y / h) * .6)
            if k == 2 and lit < .62: continue
            c = cols[1 + k + (1 if lit > .72 else 0)]
            q = s * sc; d.ellipse((x + ox - q, y + oy - q * .7, x + ox + q, y + oy + q * .7), rgb(c))
    a = np.array(im); rr = np.random.RandomState(seed); m = a[..., 3] > 0
    edge = m & (rr.uniform(0, 1, m.shape) < .10); jitter = rr.randint(1, 5, m.shape)
    pal = np.array([rgb(c) for c in cols], np.uint8); a[edge] = pal[jitter[edge]]
    return Image.fromarray(a, 'RGBA')


def forest():
    f = .5; w, h = P.width(f), P.height(f); im = canvas(w, h); r = Random(31)
    far = ['#33506a', '#44647a', '#5a7a86', '#a9a98f']; near = ['#1b3342', '#25454f', '#335c5a', '#8a9a68']
    for cols, off, hh, n in ((far, -34, (90, 150), 74), (near, 0, (110, 210), 64)):
        for i in range(n):
            x = i / n * w + r.uniform(-8, 8); k = np.interp(x, [0, 430, 700, 900, w], [1, .9, .42, .3, .26]); base = np.interp(x, [0, 500, 760, w], [452, 446, 440, 430]) + off + (0 if cols is near else 26)
            t = pine(round(r.uniform(*hh) * k), cols, i * 7 + n); im.alpha_composite(t, (max(0, round(x - t.width / 2)), max(0, round(base - t.height)))) if round(x - t.width / 2) < w else None
    lay = np.zeros((h, w, 4), np.uint8); y = np.arange(h)[:, None]; k = np.clip((y - 330) / 130, 0, 1); lay[..., :3] = rgb('#c9b8c0')[:3]; lay[..., 3] = (np.floor(k * 8) / 8 * 150).astype(np.uint8) * (np.array(im)[..., 3] > 0)
    im.alpha_composite(Image.fromarray(lay, 'RGBA'))
    return im


def main():
    im, b = new(W, H); r = Random(17)
    ground = np.array([gy(x) for x in range(W)])
    edge = ground + wave1(W, 5, 26, 3) * 1.2
    # ---- earth and rock under the path
    t = np.clip((np.arange(H)[:, None] - ground[None, :]) / 150, 0, 1) + noise2(W, H, 11, 44, 22, 4) * .5 - .25
    im.alpha_composite(masked(ramp(t, ['#6d5f55', '#585260', '#444557', '#33384a', '#262c3d', '#1c2231']), below(edge, H)))
    g = noise2(W, H, 14, 34, 26, 4); s = g - np.roll(g, (2, -2), (0, 1)); d = np.arange(H)[:, None] - ground[None, :]
    a = np.array(im); a[(s > .06) & (d > 12) & (d < 90)] = rgb('#6f6569'); a[(s > .085) & (d > 12) & (d < 46)] = rgb('#94796c'); a[(s > .07) & (d >= 90)] = rgb('#3a4054'); a[(s < -.07) & (d > 12)] = rgb('#242a3a'); im = Image.fromarray(a, 'RGBA'); b = Pen(im, 0, 0)
    # ---- the path itself: trodden earth, a lit upper edge, grass to both sides
    for x in range(W):
        y = round(ground[x]); b.r('#a88a68', x, y - 1, 1, 3); b.r('#e0bd85' if (x * 7) % 5 else '#c2a074', x, y - 1, 1, 1); b.r('#7a6350', x, y + 2, 1, 4 + int(3 * sin(x * .3)))
    def grass(x0, x1, dense, up=9, dy=0):
        for x in range(x0, x1):
            if r.random() < dense:
                n = r.randrange(3, up); c = r.choice(GREEN[1:5]); y = gy(min(W - 1, x)) + dy; b.l(c, x, y, x + r.randrange(-2, 4), y - n)
    # ---- stone steps
    n = 15; x0, x1 = 250, 430
    for i in range(n):
        x = x0 + (x1 - x0) * i / n; y = gy(x + 12); ww = (x1 - x0) / n + 5
        b.r(ROCK[0], x - 1, y - 1, ww + 2, 9); b.r(ROCK[2], x, y, ww, 7); b.r(ROCK[4], x, y, ww, 2); b.r(ROCK[5], x + 2, y, ww - 4, 1); b.r(ROCK[1], x, y + 5, ww, 2)
        if i % 3 == 0: b.r(GREEN[3], x + 1, y + 1, 4, 1); b.r(GREEN[2], x, y + 4, 3, 3)
    # ---- wooden steps, with a rail on the valley side
    n = 21; x0, x1 = 860, 1100
    b.p(WOOD[0], x0 - 4, gy(x0) + 3, x1, gy(x1) + 3, x1, gy(x1) + 14, x0 - 4, gy(x0) + 14); b.p(WOOD[2], x0 - 2, gy(x0) + 5, x1, gy(x1) + 5, x1, gy(x1) + 12, x0 - 2, gy(x0) + 12)
    for i in range(n):
        x = x0 + (x1 - x0) * i / n; y = gy(x + 8); ww = (x1 - x0) / n + 3
        b.r(WOOD[0], x - 1, y - 1, ww + 2, 5); b.r(WOOD[3], x, y, ww, 3); b.r(WOOD[5], x, y, ww, 1)
    for i in range(7):
        x = x0 + (x1 - x0) * i / 6; y = gy(x); b.r(WOOD[0], x - 3, y - 40, 6, 44); b.r(WOOD[3], x - 2, y - 39, 4, 42); b.r(WOOD[5], x + 1, y - 39, 1, 42)
    for o, h in ((-38, 5), (-22, 3)):
        b.p(WOOD[0], x0, gy(x0) + o - 1, x1, gy(x1) + o - 1, x1, gy(x1) + o + h + 1, x0, gy(x0) + o + h + 1); b.p(WOOD[3], x0, gy(x0) + o, x1, gy(x1) + o, x1, gy(x1) + o + h - 1, x0, gy(x0) + o + h - 1); b.l(WOOD[5], x0, gy(x0) + o, x1, gy(x1) + o)
    # ---- rocks
    def rock(x, w, h, seed):
        q = Random(seed); y = gy(x) + 5
        top = [(x - w / 2, y), (x - w * .42, y - h * .55), (x - w * .16, y - h * q.uniform(.85, 1)), (x + w * .2, y - h * q.uniform(.8, .95)), (x + w * .44, y - h * .45), (x + w / 2, y)]
        f = [c for p in top for c in p]; b.p(ROCK[2], *f); b.p(ROCK[4], *top[2], *top[3], *top[4], x + w * .1, y - h * .5); b.p(ROCK[5], *top[2], *top[3], x + w * .12, y - h * .72)
        b.p(ROCK[1], *top[0], *top[1], *top[2], x - w * .12, y); b.l(ROCK[0], *f[:12]); b.r(GREEN[3], x - w * .3, y - 3, w * .5, 3)
    for x, w, h, s in ((214, 54, 30, 1), (470, 66, 42, 2), (522, 30, 18, 3), (880 - 40, 40, 22, 4), (1150, 74, 44, 5), (1196, 34, 20, 6), (1262, 48, 26, 7)): rock(x, w, h, s)
    grass(0, 250, .8); grass(430, 860, .6); grass(1100, 1310, .6); grass(0, 250, .5, 7, 7); grass(430, 860, .5, 7, 8)
    # ---- the lookout: a deck on posts over the drop, rail, roof
    x0, x1, y = 1320, 1792, 352
    clear = np.array(im); xs = np.arange(W); drop = np.where(xs > 1460, 352 + (xs - 1460) * 1.25 + wave1(W, 9, 30) * 14, 0); m = (xs[None, :] > 1460) & (np.arange(H)[:, None] < drop[None, :]); clear[m] = 0; im = Image.fromarray(clear, 'RGBA'); b = Pen(im, 0, 0)
    for x in (1500, 1600, 1700, 1780):
        b.r(WOOD[0], x - 5, y + 10, 10, H - y); b.r(WOOD[1], x - 4, y + 10, 8, H - y); b.r(WOOD[3], x + 2, y + 10, 2, H - y)
    for a0, a1 in ((1500, 1600), (1600, 1700), (1700, 1780)): b.l(WOOD[0], a0, y + 130, a1, y + 20, w=6); b.l(WOOD[2], a0, y + 130, a1, y + 20, w=3)
    b.r(WOOD[0], x0 - 2, y - 2, x1 - x0 + 4, 17); b.r(WOOD[3], x0, y - 1, x1 - x0, 5); b.r(WOOD[5], x0, y - 1, x1 - x0, 1); b.r(WOOD[1], x0, y + 5, x1 - x0, 9); b.r(WOOD[2], x0, y + 6, x1 - x0, 3)
    for x in range(x0, x1, 15): b.r(WOOD[1], x, y - 1, 1, 5)
    for x in range(x0 + 6, x1, 46): b.r(WOOD[0], x - 3, y - 46, 7, 46); b.r(WOOD[2], x - 2, y - 45, 5, 44); b.r(WOOD[5], x + 2, y - 45, 1, 44); b.r(WOOD[0], x - 4, y - 48, 9, 3)
    for o, h in ((-44, 5), (-28, 3), (-14, 3)): b.r(WOOD[0], x0, y + o - 1, x1 - x0, h + 2); b.r(WOOD[3], x0, y + o, x1 - x0, h); b.r(WOOD[5], x0, y + o, x1 - x0, 1)
    px0, px1 = 1384, 1548                                       # pavilion
    for x in (px0, px1): b.r(WOOD[0], x - 6, y - 142, 12, 142); b.r(WOOD[2], x - 5, y - 141, 10, 141); b.r(WOOD[4], x + 3, y - 141, 2, 141); b.r(WOOD[0], x - 8, y - 8, 16, 8); b.r(WOOD[3], x - 7, y - 7, 14, 6)
    for s, x in ((1, px0), (-1, px1)): b.l(WOOD[0], x, y - 108, x + s * 26, y - 138, w=6); b.l(WOOD[3], x, y - 108, x + s * 26, y - 138, w=3)
    b.r(WOOD[0], px0 - 18, y - 148, px1 - px0 + 36, 9); b.r(WOOD[2], px0 - 17, y - 147, px1 - px0 + 34, 7); b.r(WOOD[4], px0 - 17, y - 147, px1 - px0 + 34, 1)
    cx = (px0 + px1) / 2
    b.p(INK, px0 - 42, y - 146, cx - 14, y - 190, cx + 14, y - 190, px1 + 42, y - 146); b.p('#4a4f63', px0 - 38, y - 148, cx - 13, y - 188, cx + 13, y - 188, px1 + 38, y - 148)
    for i in range(1, 6):
        u = i / 6; yy = y - 188 + 40 * u; h0 = 13 + (px1 + 38 - cx - 13) * u; b.r('#2c3145', cx - h0, yy, h0 * 2, 1); b.r('#6d7082', cx - h0, yy + 1, h0 * 2, 1)
        for x in range(round(cx - h0), round(cx + h0), 11): b.r('#2c3145', x + (i % 2) * 5, yy + 1, 1, 6)
    b.l('#ffd79a', cx + 13, y - 188, px1 + 38, y - 148, w=2); b.r(INK, cx - 16, y - 194, 32, 5); b.r('#8a8390', cx - 15, y - 193, 30, 2)
    b.r(WOOD[0], cx - 34, y - 136, 68, 20); b.r(WOOD[3], cx - 33, y - 135, 66, 18); b.r(WOOD[5], cx - 33, y - 135, 66, 1); b.r(WOOD[1], cx - 24, y - 148, 2, 13); b.r(WOOD[1], cx + 22, y - 148, 2, 13)
    # coin telescope by the rail, a stone of the summit
    x = 1650
    b.r(INK, x - 4, y - 40, 9, 40); b.r('#5f6f84', x - 3, y - 39, 7, 39); b.r('#ffd79a', x + 2, y - 39, 1, 39); b.r(INK, x - 9, y - 5, 19, 5); b.p(INK, x - 15, y - 50, x + 20, y - 60, x + 21, y - 45, x - 14, y - 38); b.p('#4a708a', x - 13, y - 49, x + 18, y - 58, x + 19, y - 47, x - 12, y - 40); b.l('#ffe0a6', x - 13, y - 49, x + 18, y - 58)
    # ---- trail sign at the beginning: two boards; the words are the game's
    x = 128; y = gy(x)
    b.r(WOOD[0], x - 5, y - 96, 10, 98); b.r(WOOD[2], x - 4, y - 95, 8, 96); b.r(WOOD[4], x + 2, y - 95, 2, 96)
    b.p(WOOD[0], x - 42, y - 92, x + 36, y - 92, x + 48, y - 81, x + 36, y - 70, x - 42, y - 70); b.p(WOOD[3], x - 40, y - 90, x + 35, y - 90, x + 45, y - 81, x + 35, y - 72, x - 40, y - 72); b.l(WOOD[5], x - 40, y - 90, x + 35, y - 90)
    b.p(WOOD[0], x + 32, y - 64, x - 28, y - 64, x - 38, y - 55, x - 28, y - 46, x + 32, y - 46); b.p(WOOD[2], x + 30, y - 62, x - 27, y - 62, x - 35, y - 55, x - 27, y - 48, x + 30, y - 48); b.l(WOOD[4], x - 27, y - 62, x + 30, y - 62)
    # markers of the trail, a small cairn
    for x in (640, 1240):
        y = gy(x); b.r(WOOD[0], x - 3, y - 30, 7, 32); b.r(WOOD[3], x - 2, y - 29, 5, 30); b.r('#e8963f', x - 2, y - 25, 5, 6)
    x = 1290; y = gy(x)
    for i, (w, h) in enumerate(((26, 9), (19, 8), (14, 7), (8, 6))): y -= h - 1; b.r(ROCK[0], x - w / 2 - 1, y - 1, w + 2, h + 1); b.r(ROCK[3], x - w / 2, y, w, h - 1); b.r(ROCK[5], x - w / 2 + 1, y, w - 2, 1)
    return im


def trunk(h, w, seed):
    im, b = new(w * 4, h); r = Random(seed); cx = w * 2
    for y in range(h):
        k = w * (.62 + .5 * (y / h) ** 3); x = cx + sin(y / h * 2.2 + seed) * w * .3
        b.r(WOOD[0], x - k / 2 - 1, y, k + 2, 1); b.r(WOOD[1], x - k / 2, y, k, 1); b.r(WOOD[2], x, y, k / 2, 1); b.r(WOOD[4], x + k / 2 - 1, y, 1, 1)
        if r.random() < .3: b.r(WOOD[0], x - k / 2 + r.randrange(0, max(1, round(k) - 1)), y, 1, 3)
    return im


def bench():
    im, b = new(92, 46)
    for x in (12, 74): b.r(WOOD[0], x - 1, 4, 7, 42); b.r(WOOD[2], x, 5, 5, 40); b.r(WOOD[4], x + 4, 5, 1, 40)
    for y, h in ((3, 7), (13, 7), (25, 6)): b.r(WOOD[0], 1, y - 1, 90, h + 2); b.r(WOOD[3], 2, y, 88, h); b.r(WOOD[5], 2, y, 88, 1); b.r(WOOD[2], 2, y + h - 2, 88, 2)
    return im


def front():
    f = 1.28; w, h = P.width(f), P.height(f); im, b = new(w, h); r = Random(41)
    dark = ['#0a1119', '#101b22', '#16272a', '#20382f', '#3a4a30', '#6a5a36']
    def low(x):                                                # lower edge of the screen where this x is seen in the middle
        cx = min(max((x - 320) / f, 0), W - VW); return min(max(gy(cx + 320) - 276, 0), H - VH) * f + VH
    for x in range(0, w, 3):
        if 820 < x < 1010 or x > 1600: continue
        n = r.randrange(16, 44); y = low(x) + 6; b.l(dark[r.randrange(0, 4)], x, y, x + r.randrange(-9, 12), y - n, w=2)
    for x in (70, 480, 700, 1190, 1480):
        t = leaves(r.randrange(100, 150), 66, x, dark); im.alpha_composite(t, (x - t.width // 2, round(low(x)) - 40))
    for x, k in ((20, 1), (560, 2), (1130, 3)):                 # boughs hanging into the picture
        top = low(x) - VH
        for i in range(3): t = leaves(120, 56, x + i, dark); im.alpha_composite(t, (max(0, x + i * 58 - 40), max(0, round(top) - 22 + i * -7)))
    return im


FAR = '#c9b4c4'
P.layer('sky', sky(), .03)
P.layer('clouds', clouds(1000, 90, 23, .5, ['#6f6aa0', '#9079a6', '#c890a4', '#f7b793', '#ffe0ac'], 170, 22), .05, 50, drift=2.4)
P.layer('ridge_far', ridge(.08, 232, 34, 190, 3, '#8d86b0', '#f3cdb6', 80, .4, '#b39bb2'), .08)
P.layer('mist_far', mist(1100, 60, 5, '#ffe6cf', 170), .1, 224, drift=4)
P.layer('ridge_mid', ridge(.15, 286, 44, 150, 12, '#5d6590', '#dcb9b8', 96, .5, '#7f7893'), .15)
P.layer('mist_mid', mist(1200, 80, 8, '#f7d9cc', 190), .2, 288, drift=-5)
P.layer('ridge_near', ridge(.27, 366, 52, 120, 27, '#35506a', '#b7a4b2', 110, .5, '#546b7a'), .27)
P.layer('forest', forest(), .5)
P.layer('mist_near', mist(1300, 70, 13, '#ecd6d2', 130), .62, 420, drift=9)
P.layer('main', main(), 1)
P.layer('front', front(), 1.28, folder='foregrounds', front=True)
P.thing('sun', sun(), 452, 330, .03, 'sky', rise=[80, 0])
for i, (x, h, cw, ch, s) in enumerate(((40, 150, 170, 130, 2), (236, 190, 190, 150, 5), (560, 176, 180, 140, 9), (752, 150, 150, 120, 12), (1128, 128, 140, 104, 15))):
    y = round(gy(x)) + 4; P.thing(f'trunk{i}', trunk(h, 13, s), x, y, 1, 'mist_near'); P.thing(f'crown{i}', leaves(cw, ch, s), x + 4, y - h + 56, 1, 'mist_near', sway=2.2)
for i, (x, w, h, s) in enumerate(((184, 60, 34, 21), (322, 70, 40, 22), (596, 54, 32, 23), (812, 66, 38, 24), (1206, 60, 34, 25), (1330, 46, 26, 26))): P.thing(f'bush{i}', leaves(w, h, s), x, round(gy(x)) + 5, 1, 'mist_near', sway=1.2)
P.thing('bench', bench(), 736, round(gy(736)) + 3); P.thing('bench_deck', bench(), 1350, round(gy(1350)) + 2)
P.label('정상 전망대', 126, round(gy(128)) - 88, '#fff1cf', True); P.label('입구', 128, round(gy(128)) - 61, '#f0dcb4'); P.label('전망대', 1466, 218, '#fff1cf', True)
P.extra = dict(path=PATH)
P.done((1160, 76, (180, 104, 376, 176)), sys.argv[1] if len(sys.argv) > 1 else None, ((0, 280), (430, 194), (760, 180), (1160, 76)))
