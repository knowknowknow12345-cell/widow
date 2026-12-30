"""Colours and drawing tools of the STAGE 03 (중공업 제련 시설) sheets. Pillow only; every pixel is drawn by code."""
from harbor_pixels import *
import harbor_pixels
from math import cos, sin, pi, hypot
from PIL import ImageFilter

OUT = Path(__file__).resolve().parents[1] / 'assets' / 'characters' / 'stage03'
OUT.mkdir(parents=True, exist_ok=True)

# warm soot greys, rust, furnace light, worn steel, what glows with AT
K = ('#080606', '#110d0c', '#1b1614', '#28201d', '#382d29', '#4d3f39', '#6b5a52', '#94817690'[:7], '#c6b5a6')
U = ('#24120d', '#42210f', '#6b3519', '#985022', '#cc7a35', '#eeb06a')
H = ('#3a0c06', '#7c1d08', '#c73c0e', '#f5741c', '#ffb347', '#ffe9a6')
S = ('#101215', '#1c2024', '#2b3136', '#40484e', '#5e686f', '#8b959b', '#c0c8cb')
A = ('#0b2c3a', '#125d77', '#1f9fc4', '#6fe9ff', '#e6fdff')
Y = ('#4c3a14', '#a37a1e', '#e2b03a')
RED = ('#3c0a0c', '#9c1a1c', '#ff4a3c')


def save(im, name):
    im.save(OUT / name, optimize=True)
    return {'src': name, 'w': im.width, 'h': im.height}


def new(w, h, bg=None):
    im = canvas(w, h); b = Pen(im)
    if bg: b.r(bg, 0, 0, w, h)
    return im, b


def pipe(b, pts, size, c, hi, lo):
    b.l(K[0], *pts, w=size + 2); b.l(c, *pts, w=size)
    b.at(-1, -1).l(hi, *pts, w=max(1, size // 4)); b.at(1, 1).l(lo, *pts, w=max(1, size // 4))


def flange(b, x, y, size, vertical, c, hi):
    if vertical: b.r(K[0], x - size // 2 - 3, y - 3, size + 6, 7); b.r(c, x - size // 2 - 2, y - 2, size + 4, 5); b.r(hi, x - size // 2 - 2, y - 2, size + 4, 1)
    else: b.r(K[0], x - 3, y - size // 2 - 3, 7, size + 6); b.r(c, x - 2, y - size // 2 - 2, 5, size + 4); b.r(hi, x - 2, y - size // 2 - 2, 5, 1)


def stain(im, R, x, y, w, h, c=U[1], a=90):
    """Rust running down from an edge."""
    layer = canvas(im.width, im.height); d = ImageDraw.Draw(layer)
    for i in range(w):
        l = int(h * (0.35 + 0.65 * abs(sin(i * 1.7 + x))) * (0.6 + R.random() * .4))
        for j in range(l): d.point((x + i, y + j), rgb(c, round(a * (1 - j / l))))
    im.alpha_composite(layer)


def specks(im, R, box, colors, n):
    b = Pen(im); x0, y0, w, h = box
    for _ in range(n): b.r(R.choice(colors), x0 + R.randrange(w), y0 + R.randrange(h), 1 + R.randrange(3), 1)


def ell(b, c, x, y, rx, ry=None, edge=None):
    ry = rx if ry is None else ry
    b.draw.ellipse((round(b.x + x - rx), round(b.y + y - ry), round(b.x + x + rx), round(b.y + y + ry)), c, edge)


def drum(b, x, y, w, h, c, bands_at=(.3, .7)):
    """A barrel or vessel standing upright, lit from the left."""
    b.r(K[0], x - 1, y - 1, w + 2, h + 2); b.r(c, x, y, w, h)
    b.r(mix(c, '#ffffff', .22), x + 1, y, max(1, w // 6), h); b.r(mix(c, K[0], .4), x + w - w // 3, y, w // 3, h)
    for t in bands_at: b.r(mix(c, K[0], .5), x, y + h * t, w, 2); b.r(mix(c, '#ffffff', .3), x, y + h * t - 1, w, 1)
    b.r(mix(c, '#ffffff', .4), x, y, w, 1)


def blade(b, x, y, r, a, teeth=None, light=S[6], mid=S[4], dark=S[2]):
    """A circular saw at an angle: hooked teeth, holes, a worn hub."""
    n = teeth or max(8, int(r * .55)); pts = []
    for i in range(n):
        t = a + i / n * 2 * pi
        pts += [x + cos(t) * r, y + sin(t) * r, x + cos(t + 1.5 / n) * r * .86, y + sin(t + 1.5 / n) * r * .86, x + cos(t + 5 / n) * r * .84, y + sin(t + 5 / n) * r * .84]
    o = [v + (1 if v > (x if i % 2 == 0 else y) else -1) for i, v in enumerate(pts)]
    b.p(K[0], *o); b.p(light, *pts); ell(b, mid, x, y, r * .82); ell(b, None, x, y, r * .82, None, dark); ell(b, None, x, y, r * .62, None, mix(mid, light, .4))
    for i in range(5):
        t = a + i / 5 * 2 * pi; ell(b, dark, x + cos(t) * r * .5, y + sin(t) * r * .5, max(1.5, r * .1))
    for i in range(3):  # the shine turns with it, so the turning reads
        t = a + i / 3 * 2 * pi; b.l(light, x + cos(t) * r * .3, y + sin(t) * r * .3, x + cos(t + .25) * r * .78, y + sin(t + .25) * r * .78, w=max(1, round(r * .05)))
    ell(b, U[2], x, y, r * .25); ell(b, U[4], x - r * .05, y - r * .05, r * .13); ell(b, K[1], x, y, r * .06)


def gear(b, x, y, r, a, c, teeth=12, spokes=5):
    lo, hi = mix(c, K[0], .5), mix(c, '#ffffff', .3); pts = []
    for i in range(teeth):
        for u, k in ((0, .86), (.12, 1), (.42, 1), (.54, .86)):
            t = a + (i + u) / teeth * 2 * pi; pts += [x + cos(t) * r * k, y + sin(t) * r * k]
    b.p(K[0], *[v + (1 if v > (x if i % 2 == 0 else y) else -1) for i, v in enumerate(pts)]); b.p(c, *pts)
    ell(b, lo, x, y, r * .72); ell(b, None, x, y, r * .86, None, hi)
    for i in range(spokes):
        t = a + i / spokes * 2 * pi; b.l(c, x, y, x + cos(t) * r * .74, y + sin(t) * r * .74, w=max(2, round(r * .16)))
    ell(b, c, x, y, r * .3); ell(b, hi, x - 1, y - 1, r * .16); ell(b, K[1], x, y, r * .1)


def junk(b, R, x, y, w, h, tones=None):
    """One random piece of scrap: plate, beam, tyre, drum, cog, robot arm, pipe."""
    c = R.choice(tones or (U[1], U[2], U[3], K[4], K[5], S[2], S[3], S[3], '#3b4a40', '#5a4a2a')); hi, lo = mix(c, '#ffe6c8', .28), mix(c, K[0], .55)
    k, a = R.randrange(9), R.uniform(-.6, .6)
    ux, uy = cos(a), sin(a); L, t = w * .5, max(2, h * .2)
    if k < 3:
        b.p(K[0], x - ux * (L + 1) + uy * (t + 1), y - uy * (L + 1) - ux * (t + 1), x + ux * (L + 1) + uy * (t + 1), y + uy * (L + 1) - ux * (t + 1), x + ux * (L + 1) - uy * (t + 1), y + uy * (L + 1) + ux * (t + 1), x - ux * (L + 1) - uy * (t + 1), y - uy * (L + 1) + ux * (t + 1))
        b.p(c, x - ux * L + uy * t, y - uy * L - ux * t, x + ux * L + uy * t, y + uy * L - ux * t, x + ux * L - uy * t, y + uy * L + ux * t, x - ux * L - uy * t, y - uy * L + ux * t)
        b.l(hi, x - ux * L + uy * t, y - uy * L - ux * t, x + ux * L + uy * t, y + uy * L - ux * t)
    elif k == 3: ell(b, K[0], x, y, h * .4 + 1); ell(b, '#231f1f', x, y, h * .4); ell(b, None, x, y, h * .32, None, '#3b3533'); ell(b, K[0], x, y, h * .17)
    elif k == 4: gear(b, x, y, max(4, h * .42), a, c, 9, 4)
    elif k == 5: b.l(K[0], x - ux * L, y - uy * L, x + ux * L, y + uy * L, w=5); b.l(c, x - ux * L, y - uy * L, x + ux * L, y + uy * L, w=3); b.l(hi, x - ux * L, y - uy * L - 1, x + ux * L, y + uy * L - 1); ell(b, K[0], x + ux * L, y + uy * L, 3)
    elif k == 6: drum(b, x - h * .3, y - h * .4, max(5, h * .6), max(6, h * .8), c)
    elif k == 7:
        ex, ey = x + ux * L * .5, y + uy * L * .5 - 4  # a robot's arm: two links and an open hand
        b.l(K[0], x - ux * L, y - uy * L, ex, ey, x + ux * L, y + uy * L + 3, w=6); b.l(S[3], x - ux * L, y - uy * L, ex, ey, x + ux * L, y + uy * L + 3, w=4); b.l(S[5], x - ux * L, y - uy * L - 1, ex, ey - 1); ell(b, U[3], ex, ey, 3)
    else: b.p(K[0], x - L - 1, y + h * .3 + 1, x - L * .3, y - h * .4 - 1, x + L + 1, y + h * .1, x + L * .4, y + h * .4 + 1); b.p(c, x - L, y + h * .3, x - L * .3, y - h * .4, x + L, y + h * .1, x + L * .4, y + h * .4); b.l(hi, x - L, y + h * .3, x - L * .3, y - h * .4, x + L, y + h * .1); b.l(lo, x - L * .3, y - h * .4, x + L * .4, y + h * .4)


def edge(im, c=K[0]):
    """Dark outline around a prop with a transparent background."""
    a = im.getchannel('A').point(lambda v: 255 if v > 90 else 0)
    grown = canvas(im.width + 2, im.height + 1); big = Image.new('L', grown.size); big.paste(a, (1, 1))
    grown.paste(Image.new('RGBA', grown.size, rgb(c)), (0, 0), big.filter(ImageFilter.MaxFilter(3)))
    grown.alpha_composite(im, (1, 1))
    return grown
