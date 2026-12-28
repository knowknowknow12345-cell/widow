"""Drawing tools of the story scenes (사무실, 거실, 병실). Pillow only, every pixel by code. Each thing is a file of its own."""
from pathlib import Path
from random import Random
from math import sin, cos, pi, hypot
import json
from PIL import Image, ImageDraw
from harbor_pixels import Pen, canvas, outline, bands, over, glow, cone, mix, rgb

ROOT = Path(__file__).resolve().parents[1] / 'assets' / 'scenes'
INK = '#0d0a12'


class Scene:
    """A folder of pictures and the places they stand at: written to <folder>/<folder>.json, drawn in this order."""
    def __init__(self, name):
        self.dir = ROOT / name
        self.dir.mkdir(parents=True, exist_ok=True)
        self.name, self.items = name, []

    def add(self, name, im, x, y, **extra):
        """`y`: of the lower edge when `floor`, else of the upper one."""
        file = f'{self.name}_{name}.png'
        im.save(self.dir / file, optimize=True)
        if x is not None: self.items.append(dict(id=name, src=file, x=x, y=y, w=im.width, h=im.height, **extra))

    def done(self, **extra):
        (self.dir / f'{self.name}.json').write_text(json.dumps(dict(items=self.items, **extra), ensure_ascii=False, separators=(',', ':')) + '\n')

    def preview(self, w, h, path, skip=()):
        im = canvas(w, h)
        for i in self.items:
            if i['id'] in skip: continue
            im.alpha_composite(Image.open(self.dir / i['src']).convert('RGBA'), (max(0, i['x']), max(0, i['y'])))
        im.resize((w * 2, h * 2), Image.NEAREST).save(path)


def new(w, h, bg=None):
    im = canvas(w, h)
    if bg: im.paste(rgb(bg), (0, 0, w, h))
    return im, Pen(im, 0, 0)


def wood(im, x, y, w, h, base, seed=1, along=True, plank=0):
    """Wood: long uneven grain in darker and lighter threads, a joint every `plank` px."""
    r, b = Random(seed), Pen(im, 0, 0)
    dark, light = mix(base, '#000000', .28), mix(base, '#ffffff', .13)
    b.r(base, x, y, w, h)
    n = (h if along else w)
    for i in range(n):
        p = 0
        length = w if along else h
        while p < length:
            run = r.randrange(6, 34)
            if r.random() < .34:
                c = dark if r.random() < .6 else light
                q = min(run, length - p)
                if along: b.r(c, x + p, y + i, q, 1)
                else: b.r(c, x + i, y + p, 1, q)
            p += run
    if plank:
        for i in range(0, n, plank):
            if along: b.r(mix(base, '#000000', .5), x, y + i, w, 1)
            else: b.r(mix(base, '#000000', .5), x + i, y, 1, h)


def shaded(b, x, y, w, h, c, k=.22, r=0):
    """Block with a lit upper edge and left side, darker below and to the right; corners cut by `r`."""
    hi, lo = mix(c, '#ffffff', k), mix(c, '#000000', k * 1.6)
    pts = (x + r, y, x + w - 1 - r, y, x + w - 1, y + r, x + w - 1, y + h - 1 - r, x + w - 1 - r, y + h - 1, x + r, y + h - 1, x, y + h - 1 - r, x, y + r)
    b.p(INK, *pts)
    b.p(c, x + 1 + r, y + 1, x + w - 2 - r, y + 1, x + w - 2, y + 1 + r, x + w - 2, y + h - 2 - r, x + w - 2 - r, y + h - 2, x + 1 + r, y + h - 2, x + 1, y + h - 2 - r, x + 1, y + 1 + r)
    b.l(hi, x + 1 + r, y + 1, x + w - 3 - r, y + 1); b.l(hi, x + 1, y + 1 + r, x + 1, y + h - 3 - r)
    b.l(lo, x + 2 + r, y + h - 2, x + w - 2 - r, y + h - 2); b.l(lo, x + w - 2, y + 2 + r, x + w - 2, y + h - 2 - r)


def curtain(w, h, c, seed=3, gather=None):
    """A hanging curtain in folds; `gather`: height at which it is tied back (narrow there)."""
    im, b = new(w, h)
    cols = [mix(c, '#000000', .55), mix(c, '#000000', .3), c, mix(c, '#ffffff', .16), mix(c, '#ffffff', .3)]
    for y in range(h):
        k = 1 if gather is None else 1 - .52 * max(0, 1 - abs(y - gather) / (gather if y < gather else h - gather) ) ** 1.6
        ww = max(4, round(w * k))
        for x in range(ww):
            v = sin(x / ww * pi * 9 + seed + sin(y * .02 + seed) * .5)
            im.putpixel((x, y), rgb(cols[max(0, min(4, round(2 + v * 2.1)))]))
        im.putpixel((ww - 1, y), rgb(INK)); im.putpixel((0, y), rgb(INK))
    if gather: b.r('#c79d4a', 0, gather - 2, round(w * .48) + 2, 4); b.r('#f0d38a', 0, gather - 2, round(w * .48) + 2, 1)
    return im
