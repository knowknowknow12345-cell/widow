"""Drawing tools of the three MEMORIES places (사격장, 방파제, 전망대). Pillow + numpy, every pixel by code.

A place is a stack of pictures. Each layer moves `f` px per px of the camera, so its width is 640 + (W - 640) * f.
`Place.done` writes <place>.json: the layers back to front, the things drawn on their own (they move in the wind), and a
thumbnail put together from the same pictures.
"""
from pathlib import Path
from random import Random
from math import sin, cos, pi, hypot, atan2
import json
import numpy as np
from PIL import Image, ImageDraw
from harbor_pixels import Pen, canvas, outline, over, glow, cone, mix, rgb, hazard
from scene_pixels import new, wood, shaded

ROOT = Path(__file__).resolve().parents[1] / 'assets' / 'memories'
VW, VH = 640, 360
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16


def ramp(t, stops):
    """t (h x w, 0..1) → colours of `stops`, dithered between neighbours."""
    h, w = t.shape
    b = np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w]
    n = len(stops) - 1
    u = np.clip(t, 0, 1) * n
    i = np.minimum(np.floor(u), n - 1).astype(int)
    f = u - i
    i = i + ((f - .5) * 2.2 + .5 > b * .98 + .01)
    pal = np.array([rgb(s) for s in stops], np.uint8)
    return Image.fromarray(pal[np.clip(i, 0, n)], 'RGBA')


def vertical(w, h, stops, wobble=0, seed=1):
    t = np.repeat(np.linspace(0, 1, h)[:, None], w, 1)
    if wobble: t = t + wave1(w, seed, 90)[None, :] * wobble
    return ramp(t, stops)


def wave1(n, seed, scale, octaves=3, tile=False):
    """Smooth noise -1..1 along a line; `tile`: its end meets its beginning."""
    r, out, a, tot = np.random.RandomState(seed), np.zeros(n), 1, 0
    for _ in range(octaves):
        k = max(2, int(round(n / scale)))
        v = r.uniform(-1, 1, k + 2)
        if tile: v[k] = v[0]; v[k + 1] = v[1]
        x = np.arange(n) / n * k
        i = x.astype(int); f = x - i; f = f * f * (3 - 2 * f)
        out += a * (v[i] * (1 - f) + v[i + 1] * f); tot += a
        a *= .5; scale /= 2.1
    return out / tot


def noise2(w, h, seed, sx, sy, octaves=3, tile=False):
    """Smooth noise 0..1; `tile`: joins left to right."""
    r, out, a, tot = np.random.RandomState(seed), np.zeros((h, w)), 1, 0
    for _ in range(octaves):
        kx, ky = max(2, int(round(w / sx))), max(2, int(round(h / sy)))
        v = r.uniform(0, 1, (ky + 2, kx + 2))
        if tile: v[:, kx] = v[:, 0]; v[:, kx + 1] = v[:, 1]
        x, y = np.arange(w) / w * kx, np.arange(h) / h * ky
        ix, iy = x.astype(int), y.astype(int)
        fx, fy = x - ix, y - iy
        fx, fy = fx * fx * (3 - 2 * fx), (fy * fy * (3 - 2 * fy))[:, None]
        p = v[iy][:, ix] * (1 - fx) + v[iy][:, ix + 1] * fx
        q = v[iy + 1][:, ix] * (1 - fx) + v[iy + 1][:, ix + 1] * fx
        out += a * (p * (1 - fy) + q * fy); tot += a
        a *= .5; sx /= 2; sy /= 2
    return out / tot


def masked(im, m):
    """Keeps `im` where m (h x w bool) holds."""
    a = np.array(im); a[..., 3] = np.where(m, a[..., 3], 0)
    return Image.fromarray(a, 'RGBA')


def below(heights, h):
    return np.arange(h)[:, None] >= np.asarray(heights)[None, :]


def clouds(w, h, seed, cover, stops, sx=120, sy=26, light=(0, 1), tile=True):
    """Clouds: noise over a threshold, lit from `light` (dx, dy: where the light comes from). Stops: shade → lit rim."""
    n = noise2(w, h, seed, sx, sy, 4, tile)
    env = np.sin(np.linspace(0, pi, h))[:, None] ** .7
    d = n * env - (1 - cover)
    k = 5
    s = np.roll(n, (-light[1] * k, -light[0] * k), (0, 1)) * env
    lit = np.clip((n * env - s) * 5 + .32, 0, 1)
    return masked(ramp(lit, stops), d > 0)


class Place:
    def __init__(self, name, w, h=VH):
        self.name, self.w, self.h, self.layers, self.things, self.labels, self.extra = name, w, h, [], [], [], {}
        self.dir = ROOT / name

    def width(self, f): return round(VW + (self.w - VW) * f)

    def height(self, f): return round(VH + (self.h - VH) * f)

    def _save(self, folder, name, im):
        d = self.dir / folder; d.mkdir(parents=True, exist_ok=True)
        im.save(d / f'{name}.png', optimize=True)
        return f'{folder}/{name}.png'

    def layer(self, name, im, f, y=0, folder='backgrounds', **extra):
        """`y`: upper edge in the layer when the camera is at the top. Extra: drift (px/s, the picture repeats), front, blend, sway."""
        self.layers.append(dict(id=name, src=self._save(folder, name, im), f=f, y=y, w=im.width, h=im.height, **extra))

    def thing(self, name, im, x, y, f=1, after='main', **extra):
        """A picture of its own; x, y = its anchor (default: middle of the lower edge) in the world of its layer."""
        self.things.append(dict(id=name, src=self._save('objects', name, im), x=x, y=y, f=f, after=after, w=im.width, h=im.height, **extra))

    def label(self, s, x, y, c, bold=False):
        """Hangul on signs: written by the game with its own font, over the main layer. x: middle, y: upper edge."""
        self.labels.append(dict(text=s, x=x, y=y, c=c, bold=bold))

    def shot(self, cx, cy=0, grade=None):
        """What the camera sees at (cx, cy), without what the game animates."""
        im = canvas(VW, VH)
        def put(p, x, y): im.alpha_composite(p.crop((max(0, -x), max(0, -y), min(p.width, VW - x), min(p.height, VH - y))), (max(0, x), max(0, y))) if x < VW and y < VH and x + p.width > 0 and y + p.height > 0 else None
        for l in self.layers:
            p = Image.open(self.dir / l['src']).convert('RGBA')
            put(p, 0 if l.get('drift') else -round(cx * l['f']), l['y'] - round(cy * l['f']))
            for t in self.things:
                if t['after'] != l['id']: continue
                q = Image.open(self.dir / t['src']).convert('RGBA').crop((0, 0, t.get('cell', t['w']), t['h']))
                put(q, round(t['x'] - cx * t['f'] - q.width / 2), round(t['y'] - cy * t['f'] - q.height))
        if grade: im = grade(im)
        return im

    def done(self, thumb, preview=None, shots=(), grade=None):
        # card picture: a cut of the real scene at half its size
        x, y, w = thumb
        p = self.shot(x, y, grade)
        cut = p.crop((w[0], w[1], w[0] + w[2], w[1] + w[3])).convert('RGB').resize((w[2] // 2, w[3] // 2), Image.BOX)
        cut.save(self.dir / 'thumbnail.png', optimize=True)
        (self.dir / f'{self.name}.json').write_text(json.dumps(dict(w=self.w, h=self.h, layers=self.layers, things=self.things, labels=self.labels, **self.extra), ensure_ascii=False, separators=(',', ':')) + '\n')
        if preview:
            Path(preview).mkdir(parents=True, exist_ok=True)
            for i, (cx, cy) in enumerate(shots): self.shot(cx, cy, grade).resize((VW * 2, VH * 2), Image.NEAREST).save(f'{preview}/{self.name}{i}.png')


def solid_tetra(size, ramp4, spin=0, seed=1):
    """A tetrapod seen from the side: three legs and the one that points at us. ramp4: dark, shade, body, lit."""
    s = size
    im = canvas(s * 2 + 8, s * 2 + 8); b = Pen(im, s + 4, s + 4)
    for a in sorted((spin - pi / 2, spin + pi / 6, spin + pi * 5 / 6), key=lambda q: -sin(q)):
        ex, ey = cos(a) * s * .92, sin(a) * s * .92
        nx, ny = -sin(a), cos(a)
        if ny > 0: nx, ny = -nx, -ny      # the side that looks up
        r0, r1 = s * .30, s * .20
        quad = lambda c, p, q: b.p(c, nx * r0 * p, ny * r0 * p, ex + nx * r1 * p, ey + ny * r1 * p, ex + nx * r1 * q, ey + ny * r1 * q, nx * r0 * q, ny * r0 * q)
        b.draw.ellipse((b.x + ex - r1 - .5, b.y + ey - r1 - .5, b.x + ex + r1, b.y + ey + r1), rgb(ramp4[1]))
        quad(ramp4[0], 1.12, -1.12); quad(ramp4[2], 1, -.9); quad(ramp4[3], 1, .55); quad(ramp4[1], -.25, -1)
        e = r1 * .9
        b.draw.ellipse((b.x + ex - e, b.y + ey - e, b.x + ex + e, b.y + ey + e), rgb(ramp4[1] if sin(a) > .2 else ramp4[3]))
    e = s * .30
    b.draw.ellipse((b.x - e - 1, b.y - e - 1, b.x + e + 1, b.y + e + 1), rgb(ramp4[0]))
    b.draw.ellipse((b.x - e, b.y - e, b.x + e, b.y + e), rgb(ramp4[2]))
    b.draw.arc((b.x - e, b.y - e, b.x + e, b.y + e), 190, 330, rgb(ramp4[3]), 2)
    b.draw.ellipse((b.x - e * .5, b.y - e * .4, b.x + e * .5, b.y + e * .6), rgb(ramp4[1]))
    speck(im, ramp4, seed, .05)
    return im


def speck(im, cols, seed, amount=.06, box=None):
    """Grain of stone / concrete on what is already painted."""
    a = np.array(im); r = np.random.RandomState(seed)
    m = (r.uniform(0, 1, a.shape[:2]) < amount) & (a[..., 3] == 255)
    if box: k = np.zeros_like(m); k[box[1]:box[1] + box[3], box[0]:box[0] + box[2]] = True; m &= k
    f = np.where(r.uniform(0, 1, a.shape[:2]) < .6, .82, 1.13)[..., None]
    a[..., :3] = np.where(m[..., None], np.clip(a[..., :3] * f, 0, 255), a[..., :3]).astype(np.uint8)
    im.paste(Image.fromarray(a, 'RGBA'))
