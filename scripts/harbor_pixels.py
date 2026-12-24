"""Shared colours and drawing tools of the STAGE 02 (천항그룹 : 밤의 항구) sheets. Pillow only; every pixel is drawn by code."""
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw
import stage_pixels
from stage_pixels import canvas, outline, ink, math, json

OUT = Path(__file__).resolve().parents[1] / 'assets' / 'characters' / 'stage02'
OUT.mkdir(parents=True, exist_ok=True)


class Pen(stage_pixels.Pen):
    """The integer-grid pen; empty rectangles are skipped."""
    def at(self, x, y):
        return Pen(self.image, round(self.x + x), round(self.y + y))

    def r(self, c, x, y, w, h):
        if round(w) >= 1 and round(h) >= 1:
            super().r(c, x, y, round(w), round(h))


# 명세 38: deep navy, teal, dark grey, black; orange / yellow / red only as accents
N0, N1, N2, N3, N4, N5, N6, N7, N8 = '#060a14', '#0a1222', '#101b31', '#172540', '#213352', '#2f4566', '#45607f', '#6b859f', '#a2b7c7'
T1, T2, T3, T4, T5 = '#12313d', '#1c5560', '#2f7f86', '#57b3b3', '#a5e2dc'
O1, O2, O3, O4, O5 = '#4c2618', '#8a4522', '#d8782a', '#ffb55c', '#ffe2ae'
Y1, Y2, Y3 = '#5c4a1c', '#c79d2e', '#f2cc55'
R1, R2, R3 = '#43141c', '#a8242f', '#ff4a4a'
S1, S2, S3, S4, S5 = '#151b24', '#232c38', '#36424f', '#526070', '#7c8c9b'  # neutral steel
RUST, RUST2 = '#4f2f28', '#7a4431'


def rgb(c, a=255):
    c = c.lstrip('#')
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) + ((int(c[6:8], 16) if len(c) == 8 else a),)


def mix(a, b, t):
    p, q = rgb(a), rgb(b)
    return '#%02x%02x%02x' % tuple(round(p[i] + (q[i] - p[i]) * t) for i in range(3))


def bands(im, y0, y1, stops, x0=0, x1=None):
    """Vertical colour ramp in flat bands with a dithered seam (2x2 pattern), like the other backdrops."""
    px, W = im.load(), x1 if x1 is not None else im.width
    n = len(stops) - 1
    for y in range(max(0, y0), min(im.height, y1)):
        u = (y - y0) / max(1, y1 - y0 - 1) * n
        i, f = min(n, int(u)), u - int(u)
        a, b = rgb(stops[i]), rgb(stops[min(n, i + 1)])
        for x in range(x0, W):
            pick = b if f > (0.80 if (x + y) % 2 else 0.90) or (f > 0.62 and x % 2 == 0 and y % 2 == 0) else a
            px[x, y] = pick


def over(im, color, box, a):
    """Translucent rectangle composited over what is there."""
    layer = Image.new('RGBA', (box[2], box[3]), rgb(color, a))
    im.alpha_composite(layer, (max(0, box[0]), max(0, box[1])))


def fade(im, color, y0, y1, a0, a1):
    """Horizontal haze: alpha runs from a0 (y0) to a1 (y1), only over what is already painted or everywhere (opaque sheets)."""
    layer = Image.new('RGBA', im.size)
    d = ImageDraw.Draw(layer)
    for y in range(y0, y1):
        t = (y - y0) / max(1, y1 - y0 - 1)
        d.line((0, y, im.width, y), rgb(color, round(a0 + (a1 - a0) * t)))
    return layer


def glow(im, x, y, r, color, a=90, steps=5):
    """Stepped round light."""
    layer = Image.new('RGBA', im.size)
    d = ImageDraw.Draw(layer)
    for i in range(steps):
        k = 1 - i / steps
        d.ellipse((x - r * k, y - r * k, x + r * k, y + r * k), rgb(color, round(a * (i + 1) / steps)))
    im.alpha_composite(layer)


def cone(im, x, y, top, bot, h, color, a=40, steps=5):
    """Light falling from a lamp: brighter near the lamp, in steps."""
    for i in range(steps):
        k = (i + 1) / steps
        layer = Image.new('RGBA', im.size)
        ImageDraw.Draw(layer).polygon([(x - top, y), (x + top, y), (x + top + (bot - top) * k, y + h * k), (x - top - (bot - top) * k, y + h * k)], rgb(color, round(a / steps)))
        im.alpha_composite(layer)


def panel(b, x, y, w, h, c=N3, edge=N5, dark=N0):
    b.r(dark, x, y, w, h)
    b.r(c, x + 1, y + 1, w - 2, h - 2)
    b.r(edge, x + 1, y + 1, w - 2, 1)
    b.r(mix(c, dark, .5), x + 1, y + h - 2, w - 2, 1)


def rivets(b, x0, y0, x1, y1, step, c=N6):
    n = max(1, int(max(abs(x1 - x0), abs(y1 - y0)) // step))
    for i in range(n + 1):
        b.r(c, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, 1, 1)


def hazard(b, x, y, w, h=4, step=8, a=Y2, c='#15140f'):
    """Slanted yellow / black stripe."""
    for j in range(h):
        for i in range(w):
            b.r(a if ((i + j) // (step // 2)) % 2 else c, x + i, y + j, 1, 1)


# --- emblem of 천항그룹 (the same art pixels as src/rendering/CheonhangMark.ts)
MARK = ['......#........', '.....###.......', '......#........', '...............', '.......#.......', '......##.#.....', '.....###.##....',
        '....####.###...', '...#####.####..', '..######.#####.', '...............', '~~..~~~..~~~..~', '..~~...~~...~~.']


def mark(b, x, y, s=1, sail=N8, wave=None):
    """Emblem with its top-left corner at (x, y)."""
    for j, row in enumerate(MARK):
        for i, c in enumerate(row):
            if c != '.':
                b.r(sail if c == '#' else (wave or sail), x + i * s, y + j * s, s, s)


# 3x5 letters for stencils (ISO codes, numbers); Hangul is drawn by the game with Galmuri
GLYPHS = {
    '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001', '5': '111100111001111',
    '6': '111100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001111', 'A': '111101111101101', 'B': '110101110101110',
    'C': '111100100100111', 'D': '110101101101110', 'E': '111100110100111', 'F': '111100110100100', 'G': '111100101101111', 'H': '101101111101101',
    'I': '111010010010111', 'K': '101101110101101', 'L': '100100100100111', 'M': '101111111101101', 'N': '110101101101101', 'O': '111101101101111',
    'P': '111101111100100', 'R': '111101110101101', 'S': '111100111001111', 'T': '111010010010010', 'U': '101101101101111', 'X': '101101010101101',
    'Y': '101101111010010', '-': '000000111000000', '.': '000000000000010', ' ': '000000000000000', '/': '001001010100100',
}


def stencil(b, text, x, y, c, s=1):
    for ch in text:
        bits = GLYPHS.get(ch, GLYPHS[' '])
        for i, v in enumerate(bits):
            if v == '1':
                b.r(c, x + (i % 3) * s, y + (i // 3) * s, s, s)
        x += 4 * s
    return x


def save(im, name):
    im.save(OUT / name, optimize=True)
    return {'src': name, 'w': im.width, 'h': im.height}
