"""Colours and drawing tools of the STAGE 04 (지하 생명공학 연구소) sheets. Every pixel is drawn by code (Pillow, numpy)."""
from foundry_pixels import *
import foundry_pixels
import numpy as np

OUT = foundry_pixels.OUT = Path(__file__).resolve().parents[1] / 'assets' / 'characters' / 'stage04'
OUT.mkdir(parents=True, exist_ok=True)
GLYPHS.update({'V': '101101101101010', 'W': '101101111111101', 'J': '001001001101111', 'Q': '111101101111001', 'Z': '111001010100111'})

# 명세 5: muted green, cold white, grey, dark red, black
G = ('#060a0a', '#0c1212', '#131c1b', '#1b2826', '#263734', '#364b46', '#4e675f', '#74907f', '#a6beaf', '#dcebe1')
L = ('#5a7a74', '#9cc4b8', '#d6f2e6', '#f4fffa')      # cold fluorescent light
F = ('#17060b', '#2b0b12', '#48131d', '#6e2029', '#96343a', '#bf5652', '#e39080')   # living tissue
B = ('#3e3d33', '#6c6853', '#a59d7e', '#d8d0ae', '#f3edd4')      # bone
Q = ('#0a1a10', '#14351c', '#2a6a2e', '#5aa63e', '#a4dc62', '#e4ffb0')  # culture fluid
R_ = ('#2c080a', '#7a1416', '#e0322a', '#ff9a7a')      # emergency lamps


def ramp_np(r): return np.array([rgb(c) for c in r], dtype=np.uint8)


def organic(w, h, blobs, ramp=F, wrap=(False, False), ink_=None, light=(-.45, -.75, .55), wet=.04, shade=None):
    """Lumps of flesh lit from the upper left: each blob is (x, y, rx, ry[, lift]). Where two meet there is a dark crease.
    Pixels no blob reaches stay clear. `wrap`: seamless in x / y."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); top = np.full((h, w), -1e9, np.float32); who = np.full((h, w), -1, np.int32); lit = np.zeros((h, w), np.float32)
    l = np.array(light) / np.linalg.norm(light)
    for i, bl in enumerate(blobs):
        x, y, rx, ry = bl[:4]; lift = bl[4] if len(bl) > 4 else 0
        dx, dy = xx - x, yy - y
        if wrap[0]: dx = (dx + w / 2) % w - w / 2
        if wrap[1]: dy = (dy + h / 2) % h - h / 2
        d = (dx / rx) ** 2 + (dy / ry) ** 2; inside = d < 1; z = np.sqrt(np.clip(1 - d, 0, 1)); hz = z * min(rx, ry) + lift; sel = inside & (hz > top)
        nx, ny = dx / rx, dy / ry; v = nx * l[0] + ny * l[1] + z * l[2]
        top[sel], who[sel], lit[sel] = hz[sel], i, v[sel]
    n = len(ramp); k = np.clip((lit * .62 + .36) * n, 0, n - 1.001)
    if shade is not None: k = np.clip(k + shade(xx, yy), 0, n - 1.001)
    base = k.astype(int); frac = k - base; di = ((xx + yy) % 2 == 0) & (frac > .72); idx = np.clip(base + di, 0, n - 1)
    out = ramp_np(ramp)[idx]; out[who < 0] = 0
    c = np.zeros((h, w), bool)
    for ax, s in ((0, 1), (1, 1)):
        o = np.roll(who, s, ax); e = o != who
        if not wrap[1 - ax]: (e.__setitem__((0, slice(None)), False) if ax == 0 else e.__setitem__((slice(None), 0), False))
        c |= e & (who >= 0)
    out[c] = rgb(ink_ or ramp[0]); im = Image.fromarray(out, 'RGBA')
    return im


def noise(w, h, cell, seed):
    """Smooth noise -1..1 that repeats every w x h (`cell` divides both)."""
    g = np.random.default_rng(seed); nx, ny = max(1, w // cell), max(1, h // cell); a = g.random((ny, nx)) * 2 * np.pi; yy, xx = np.mgrid[0:h, 0:w]; u, v = xx / w * nx, yy / h * ny; i, j = u.astype(int), v.astype(int); fx, fy = u - i, v - j
    dot = lambda di, dj: (lambda t: np.cos(t) * (fx - di) + np.sin(t) * (fy - dj))(a[(j + dj) % ny, (i + di) % nx]); s_ = lambda t: t * t * t * (t * (t * 6 - 15) + 10); sx, sy = s_(fx), s_(fy)
    return ((dot(0, 0) * (1 - sx) + dot(1, 0) * sx) * (1 - sy) + (dot(0, 1) * (1 - sx) + dot(1, 1) * sx) * sy) * 1.5


def pick(n, *cells):
    """The first of these sizes that divides n."""
    return next(c for c in cells if n % c == 0)


def folds(w, h, seed=1, ramp=F, scale=64, tight=5.2, mask=None, dome=None, dark=0.0):
    """Living tissue: a surface laid in folds like muscle or gut, wet on the ridges, black in the creases; seamless.
    `mask` (h x w, >0 = tissue): where it is; its value near 0 makes a rounded, dripping rim. `dome`: extra height."""
    n1, n2, n3 = noise(w, h, scale, seed), noise(w, h, scale // 2, seed + 7), noise(w, h, scale // 4, seed + 13); f = n1 + n2 * .42 + n3 * .14
    z = np.abs(np.sin(f * tight * 1.6)) ** .62 * 7 + n2 * 5 + noise(w, h, scale // 8, seed + 3) * 1.6
    if mask is not None: z = z + np.sqrt(np.clip(mask, 0, 1)) * 13
    if dome is not None: z = z + dome
    gy, gx = (np.roll(z, -1, 0) - np.roll(z, 1, 0)) / 2, (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / 2; gx, gy = np.clip(gx, -2.4, 2.4), np.clip(gy, -2.4, 2.4)
    nz = 1 / np.sqrt(gx * gx + gy * gy + 1.0); lit = (gx * .42 + gy * .74 + .62) * nz; crease = np.abs(np.sin(f * tight * 1.6)) < .16
    n = len(ramp); k = np.clip((lit * .66 + .2 + n1 * .1 - dark) * n, 0, n - 1.001); base = k.astype(int); yy, xx = np.mgrid[0:h, 0:w]; idx = np.clip(base + (((xx + yy) % 2 == 0) & (k - base > .78)), 0, n - 1); idx[crease] = np.minimum(idx[crease], 1)
    out = ramp_np(ramp)[idx]
    if mask is not None:
        out[mask <= 0] = 0; edge_ = (mask > 0) & ((np.roll(mask, 1, 0) <= 0) | (np.roll(mask, -1, 0) <= 0) | (np.roll(mask, 1, 1) <= 0) | (np.roll(mask, -1, 1) <= 0)); out[edge_] = rgb(ramp[0])
    return Image.fromarray(out, 'RGBA')


def blobs_mask(w, h, blobs, seed=1, wrap=(False, False), rough=.34, scale=32):
    """Mask from ellipses melting into each other, its edge eaten by noise."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); m = np.zeros((h, w), np.float32)
    for x, y, rx, ry in blobs:
        dx, dy = xx - x, yy - y
        if wrap[0]: dx = (dx + w / 2) % w - w / 2
        if wrap[1]: dy = (dy + h / 2) % h - h / 2
        m += np.clip(1 - ((dx / rx) ** 2 + (dy / ry) ** 2) * .5, 0, 1) ** 2
    W2, H2 = -(-w // scale) * scale, -(-h // scale) * scale; return np.where(m > .06, 1.0, 0.0) * (m - .25 + (noise(W2, H2, scale, seed)[:h, :w] + noise(W2, H2, scale // 4, seed + 1)[:h, :w] * .5) * rough)


def lumps(q, n, x0, y0, x1, y1, r0, r1, flat=.75): return [(q.uniform(x0, x1), q.uniform(y0, y1), (r := q.uniform(r0, r1)), r * q.uniform(flat, 1.1), q.uniform(-2, 4)) for _ in range(n)]


def vein(b, q, x, y, a, l, w=3, c=F[4], hi=F[6], lo=F[0], split=.25):
    """A swollen vessel wandering off, thinner and thinner, sometimes in two."""
    pts = [x, y]; n = max(2, int(l / 7))
    for i in range(n):
        a += q.uniform(-.45, .45); x += cos(a) * 7; y += sin(a) * 7; pts += [x, y]
        if w > 1 and q.random() < split * .5: vein(b, q, x, y, a + q.choice((-.8, .8)), l * (1 - i / n) * .6, w - 1, c, hi, lo, split)
    b.l(lo, *pts, w=w + 2); b.l(c, *pts, w=w)
    if w > 1: b.at(-.6, -.8).l(hi, *pts, w=1)


def creep(im, q, x, y, w, h, ramp=F, veins=7, dense=1.0, dark=.1):
    """Tissue that has taken hold of a surface: thick in the middle, running out in threads."""
    b = Pen(im); cx, cy = x + w / 2, y + h / 2; P = 40; W2, H2 = -(-(round(w) + 2 * P) // 64) * 64, -(-(round(h) + 2 * P) // 64) * 64
    for i in range(veins):
        a = i / max(1, veins) * 2 * pi + q.uniform(-.3, .3); vein(b, q, cx + cos(a) * w * .3, cy + sin(a) * h * .3, a, q.uniform(.5, 1) * max(w, h) * .5, 3, ramp[3], ramp[5], ramp[0])
    bl = [(P + w / 2 + (t - .5) * w * .7, P + h / 2 + q.uniform(-.16, .16) * h, w * q.uniform(.2, .32), h * q.uniform(.34, .5)) for t in (q.random() for _ in range(5))]
    m = blobs_mask(W2, H2, bl, q.randrange(999)); o = folds(W2, H2, q.randrange(999), ramp, 32, 4, m, None, dark); d = Pen(o)
    for _ in range(int(w * h / 1500)):  # sores
        u, v = P + q.uniform(.2, .8) * w, P + q.uniform(.25, .75) * h
        if o.getpixel((round(u), round(v)))[3]: r = q.uniform(3, 6); ell(d, ramp[0], u, v, r + 1, r * .8 + 1); ell(d, ramp[4], u, v, r, r * .8); ell(d, ramp[6], u - r * .3, v - r * .3, r * .35)
    for dx in (-im.width, 0, im.width):  # the strip goes on round the corner
        X, Y = round(x) - P + dx, round(y) - P
        if X < im.width and X + o.width > 0: im.alpha_composite(o, (max(0, X), max(0, Y)), (max(0, -X), max(0, -Y)))


def tiles(b, x0, y0, w, h, tones, joint, s=16, hi=G[6], q=None, miss=0.0):
    q = q or Random(3); b.r(joint, x0, y0, w, h)
    for y in range(y0, y0 + h, s):
        for x in range(x0, x0 + w, s):
            if q.random() < miss: b.r(mix(joint, '#000000', .3), x, y, s, s); continue
            t = q.choice(tones); a, c = min(s, x0 + w - x) - 1, min(s, y0 + h - y) - 1; b.r(t, x, y, a, c); b.r(mix(t, hi, .22), x, y, a, 1)


def crack(b, q, x, y, n=5, l=16, c=G[8], a0=None):
    """Cracks in glass, from where it was hit."""
    for i in range(n):
        a = (a0 if a0 is not None else 0) + i / n * 2 * pi + q.uniform(-.3, .3); px, py = x, y
        for k in range(q.randrange(2, 4)):
            nx, ny = px + cos(a) * l * q.uniform(.4, .8), py + sin(a) * l * q.uniform(.4, .8); b.l(c, px, py, nx, ny); a += q.uniform(-.6, .6); px, py = nx, ny


def pane(im, x, y, w, h, frame=G[4], hi=G[7], glass='#9cc4b8', broken=None, q=None, mull=0):
    """An observation window: whatever is behind shows. `broken`: only teeth of glass are left round the edge."""
    q = q or Random(x + y); b = Pen(im); b.r(G[0], x - 5, y - 5, w + 10, h + 10); b.r(frame, x - 4, y - 4, w + 8, h + 8); b.r(hi, x - 4, y - 4, w + 8, 1); b.r(mix(frame, G[0], .5), x - 4, y + h + 2, w + 8, 2); b.r(G[0], x - 1, y - 1, w + 2, h + 2)
    im.paste((0, 0, 0, 0), (x, y, x + w, y + h)); lay = canvas(im.width, im.height); d = Pen(lay)
    if broken is None:
        d.r(glass + '16', x, y, w, h)
        for u in range(12, w, 74): d.p(glass + '24', x + u, y + h, x + u + 22, y + h, min(x + w, x + u + 22 + h * .5), y, min(x + w, x + u + h * .5), y)
    else:
        for side in range(4):
            L_ = w if side < 2 else h; p = 0
            while p < L_:
                s = q.randrange(8, 24); t = q.randrange(4, max(6, int(h * broken))); m = p + s * q.uniform(.2, .8); e = min(L_, p + s)
                pts = {0: (x + p, y, x + m, y + t, x + e, y), 1: (x + p, y + h, x + m, y + h - t, x + e, y + h), 2: (x, y + p, x + t * .7, y + m, x, y + e), 3: (x + w, y + p, x + w - t * .7, y + m, x + w, y + e)}[side]
                d.p(glass + '40', *pts); d.l(L[2] + 'b0', *pts[:4]); p += s
    im.alpha_composite(lay); b = Pen(im)
    for i in range(1, mull + 1): xx = x + w * i // (mull + 1); b.r(G[0], xx - 3, y, 6, h); b.r(frame, xx - 2, y, 4, h); b.r(hi, xx - 2, y, 1, h)


def tube_lamp(im, x, y, w, on=True, a=30, h=170, spread=46, col=L[1]):
    """A fluorescent tube in its trough, cold."""
    if on: cone(im, x + w / 2, y + 4, w / 2, w / 2 + spread, h, col, a, 6)
    b = Pen(im); b.r(G[0], x - 5, y - 4, w + 10, 8); b.r(G[5], x - 4, y - 3, w + 8, 4); b.r(G[7], x - 4, y - 3, w + 8, 1); b.r(L[3] if on else G[6], x, y + 1, w, 2)
    if on: b.r(L[1], x, y + 3, w, 1)


def red_lamp(im, x, y, a=80, r=34):
    glow(im, x, y + 4, r, R_[2], a, 5); b = Pen(im); b.r(G[0], x - 6, y - 3, 12, 11); b.r(R_[1], x - 4, y - 1, 8, 7); b.r(R_[2], x - 3, y, 5, 4); b.r(R_[3], x - 2, y, 2, 2)
