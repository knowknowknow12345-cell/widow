"""People of MEMORIES, cut into parts for the joint rig (src/animation/MemoryActor.ts).

    python3 scripts/build_memory_people.py [preview.png]

- EXTRAS: the people around her at the three places. Grey, hardly any face; each has a build, clothes and a head of its own.
- PAST: she and her husband as she remembers them. TEMPORARY until their real designs are there: her head is the one of the
  rig (INTERLUDE 02's, nothing redrawn), his has no features. To replace one, put its parts.png / rig.json (same joints) in
  assets/characters/memories/past/<id>/; no code changes.

A figure is drawn standing, feet at (0, 0), facing right (`side`) or from behind (`back`), every part whole under the one
that covers it, so that no joint opens when it bends. Writes extras/{parts.png,rig.json} and past/<id>/{parts.png,rig.json}.
"""
import json, sys
from math import hypot
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from harbor_pixels import rgb, canvas
from build_interlude02_people import her_head, his_head, HAIR, KNIT, JEANS, SHIRT, CHINO, SKIN

OUT = Path(__file__).resolve().parents[1] / 'assets' / 'characters' / 'memories'
W, H, X, Y = 128, 136, 64, 122
YY, XX = np.mgrid[0:H, 0:W]
PX, PY = XX - X + .5, YY - Y + .5

# dark → light
G = {
    'coal': ('#17171c', '#24242b', '#33333c', '#454550'), 'iron': ('#25262d', '#383a43', '#4e515c', '#676b77'),
    'ash': ('#3a3b42', '#54565f', '#70737d', '#8e919b'), 'fog': ('#55575f', '#75777f', '#95979f', '#b4b6bd'),
    'pale': ('#74757c', '#96979e', '#b7b8be', '#d6d7db'), 'warm': ('#3b3836', '#544f4c', '#716a66', '#908882'),
    'cool': ('#2c333c', '#414b57', '#5b6775', '#7b8896'), 'face': ('#5c5a5d', '#7c797b', '#9b9798', '#b5b0b0'),
    'snow': ('#7c7e86', '#a2a4ab', '#c4c6cb', '#e2e3e6'),
}
HIS_HAIR = ('#1c1719', '#332a2b', '#51433f', '#6b5a53')
HERS = tuple(HAIR[i] for i in (0, 1, 3, 4))


class Part:
    def __init__(self): self.im = canvas(W, H)

    def put(self, mask, tone, ramp):
        """tone 0..1 → a colour of the ramp, no dithering: flat planes, as the other characters have."""
        pal = np.array([rgb(c) for c in ramp], np.uint8)
        i = np.clip((tone * len(ramp)).astype(int), 0, len(ramp) - 1)
        a = np.array(self.im); a[mask] = pal[i][mask]; self.im = Image.fromarray(a, 'RGBA')

    def poly(self, ramp, *pts, light=.12, base=None):
        """Lit from the front and above: dark at the back edge, lightest at two thirds, a narrow shade in front."""
        m = Image.new('L', (W, H)); ImageDraw.Draw(m).polygon([(X + x, Y + y) for x, y in pts], fill=255)
        m = np.array(m) > 0
        self.put(m, round_tone(m) + light if base is None else np.full((H, W), base), ramp)
        return m

    def limb(self, ramp, ax, ay, bx, by, ra, rb, light=.1):
        dx, dy = bx - ax, by - ay
        t = np.clip(((PX - ax) * dx + (PY - ay) * dy) / max(1e-6, dx * dx + dy * dy), 0, 1)
        r = ra + (rb - ra) * t
        qx, qy = PX - ax - dx * t, PY - ay - dy * t
        m = np.hypot(qx, qy) <= r
        self.put(m, .62 - .42 * np.clip(-qx / r, -.15, 1) - .14 * np.clip(qx / r - .5, 0, 1) + light * (1 - t) - .05, ramp)
        return m

    def disc(self, ramp, x, y, rx, ry, light=.1):
        u, v = (PX - x) / rx, (PY - y) / ry
        m = u * u + v * v <= 1
        self.put(m, .58 + .28 * u * .7 - .34 * v + light - .1, ramp)
        return m

    def line(self, c, *pts, w=1): ImageDraw.Draw(self.im).line([(X + x, Y + y) for x, y in pts], fill=rgb(c), width=w)
    def rect(self, c, x, y, w, h): ImageDraw.Draw(self.im).rectangle((X + x, Y + y, X + x + w - 1, Y + y + h - 1), fill=rgb(c))
    def paste(self, im, x, y): self.im.alpha_composite(im, (X + x, Y + y))


def round_tone(m):
    any_ = m.any(1); l = np.where(any_, m.argmax(1), 0); r = np.where(any_, W - 1 - m[:, ::-1].argmax(1), 1)
    u = (XX - l[:, None]) / np.maximum(1, (r - l)[:, None])
    top = m.any(1).argmax(); bot = H - 1 - m.any(1)[::-1].argmax(); v = (YY - top) / max(1, bot - top)
    return .18 + .62 * np.clip(u / .62, 0, 1) - .3 * np.clip((u - .8) / .2, 0, 1) - .16 * v


class Look:
    """k: height, 1 = 92 px · wide: shoulders and body · leg: thickness · stoop: degrees the back is bent, always."""
    def __init__(self, id, view='side', k=1., wide=1., leg=1., stoop=0, top='iron', style='jacket', inner='pale', pants='coal', shoes='coal', skin='face', hair='snow', head='short', hat=None, hatc='ash', ears=False, pack=None, tail=0, glasses=False, beard=False, scarf=None):
        self.__dict__.update({a: v for a, v in locals().items() if a != 'self'})
        r = lambda c: G.get(c, c) if isinstance(c, str) else c
        self.top, self.inner, self.pants, self.shoes, self.skin, self.hair, self.hatc = map(r, (top, inner, pants, shoes, skin, hair, hatc))
        self.pack = r(pack) if pack else None; self.scarf = r(scarf) if scarf else None
        self.parts = []
        y = lambda v: round(v * k * 2) / 2
        s = 6 * wide if view == 'back' else 5 * wide; h = 3.5 if view == 'back' else 3

        self.j = j = dict(
            hip=(0, y(-44)), neck=(1 if view == 'side' else 0, y(-66)), head=(1 if view == 'side' else 0, y(-69)),
            sn=(-s, y(-62)), en=(-s - 1, y(-47)), wn=(-s, y(-35)), hn=(-s + .5, y(-30)),
            sf=(s, y(-62)), ef=(s + (0 if view == 'side' else 1), y(-47)), wf=(s + (1 if view == 'side' else 0), y(-35)), hf=(s + (1.5 if view == 'side' else -.5), y(-30)),
            tn=(-h, y(-43)), kn=(-h - .5, y(-24)), an=(-h - 1, y(-6)), tf=(h, y(-43)), kf=(h, y(-24)), af=(h, y(-6)))
        self.y = y
        self.build()

    def part(self, name, bone, fn):
        p = Part(); fn(p); self.parts.append((name, bone, p.im))

    # ------------------------------------------------------------ body, back to front
    def build(self):
        j, back = self.j, self.view == 'back'
        arms = lambda side: [self.part('hand' + side, 'Hand' + side, lambda p: self.hand(p, side)), self.part('forearm' + side, 'Forearm' + side, lambda p: self.forearm(p, side)), self.part('upperArm' + side, 'UpperArm' + side, lambda p: self.upper(p, side))]
        self.behind()
        if self.pack and not back: self.part('pack', 'Torso', self.backpack)
        arms('Far')
        if back: arms('Near')
        for side in ('Far', 'Near'):
            self.part('foot' + side, 'Foot' + side, lambda p: self.foot(p, side)); self.part('shin' + side, 'Shin' + side, lambda p: self.shin(p, side)); self.part('thigh' + side, 'Thigh' + side, lambda p: self.thigh(p, side))
        self.part('pelvis', 'Pelvis', self.pelvis)
        if self.tail: self.part('tail', 'JacketTailNear', self.coat)
        self.part('neck', 'Neck', self.neck)
        self.part('torso', 'Torso', self.torso)
        self.over()
        if self.pack and back: self.part('pack', 'Torso', self.backpack)
        self.part('head', 'Head', self.head_)
        if not back: arms('Near')

    def behind(self): pass
    def over(self): pass

    def shade(self, ramp, side): return ramp if side == 'Near' or self.view == 'back' else tuple([ramp[0], ramp[0], ramp[1], ramp[2]])

    def upper(self, p, side):
        a, b = (self.j['sn'], self.j['en']) if side == 'Near' else (self.j['sf'], self.j['ef'])
        c = self.shade(self.inner if self.style == 'vest' else self.top, side)
        p.limb(c, *a, *b, 4.1 * self.wide ** .5, 3.4)
        if self.style != 'vest': p.line(c[0], (b[0] - 3, b[1] - 3), (b[0] + 1, b[1] - 2))

    def forearm(self, p, side):
        a, b = (self.j['en'], self.j['wn']) if side == 'Near' else (self.j['ef'], self.j['wf'])
        c = self.shade(self.inner if self.style == 'vest' else self.top, side)
        if self.style == 'tee': c = self.shade(self.skin, side)
        p.limb(c, *a, *b, 3.4, 2.7)
        if self.style != 'tee': p.rect(c[0], round(b[0] - 3), round(b[1] - 1), 6, 1)

    def hand(self, p, side):
        a, b = (self.j['wn'], self.j['hn']) if side == 'Near' else (self.j['wf'], self.j['hf'])
        c = self.shade(self.skin, side)
        p.limb(c, a[0], a[1] + .5, b[0], b[1], 2.1, 2.3); p.line(c[1], (b[0] + 1, b[1] - 1), (b[0] + 1, b[1] + 1))

    def thigh(self, p, side):
        a, b = (self.j['tn'], self.j['kn']) if side == 'Near' else (self.j['tf'], self.j['kf'])
        c = self.shade(self.pants, side); p.limb(c, *a, *b, 5.2 * self.leg, 4.1 * self.leg); p.line(c[0], (b[0] - 3, b[1] - 1), (b[0], b[1]))

    def shin(self, p, side):
        a, b = (self.j['kn'], self.j['an']) if side == 'Near' else (self.j['kf'], self.j['af'])
        c = self.shade(self.pants, side); p.limb(c, *a, b[0], b[1] + 1, 4.1 * self.leg, 3.5 * self.leg); p.line(c[1], (b[0] - 1, b[1] - 8), (b[0] + 1, b[1] - 3)); p.rect(c[0], round(b[0] - 3), round(b[1] + 2), 7, 1)

    def foot(self, p, side):
        x, y = self.j['an'] if side == 'Near' else self.j['af']; c = self.shade(self.shoes, side)
        if self.view == 'back': p.poly(c, (x - 3.5, y), (x + 3, y), (x + 4, -2), (x + 4, -1), (x - 4, -1), (x - 4, -2)); p.rect(c[0], round(x - 4), -1, 8, 1); return
        p.poly(c, (x - 3.5, y), (x + 2.5, y), (x + 5, y + 2), (x + 9, y + 3), (x + 9, -1), (x - 4, -1)); p.rect(c[0], round(x - 4), -1, 14, 1)

    def pelvis(self, p):
        y, w = self.y, self.wide * (8.5 if self.view == 'back' else 7.6)
        p.poly(self.pants, (-w, y(-50)), (w, y(-50)), (w + .5, y(-42)), (w - 1, y(-37)), (1, y(-36)), (-w + 1, y(-37)), (-w - .5, y(-43)))

    def neck(self, p): x = self.j['neck'][0]; p.limb(self.skin, x - .5, self.y(-63), x, self.y(-72), 3.4, 3.2, light=-.2)

    def coat(self, p):
        y, w, l = self.y, self.wide * (9.4 if self.view == 'back' else 8.6), self.tail
        p.poly(self.top, (-w, y(-52)), (w, y(-52)), (w + 1, y(-46)), (w + 1.5, y(-46) + l), (-w - 2, y(-46) + l + 1), (-w - .5, y(-46)))
        p.line(self.top[0], (1, y(-50)), (1.5, y(-46) + l)); p.line(self.top[1], (-4, y(-44)), (-5, y(-46) + l))

    def torso(self, p):
        y, w, t, back = self.y, self.wide, self.top, self.view == 'back'
        s, b = (9.6 * w, 8.6 * w) if back else (8.4 * w, 8 * w)
        p.poly(t, (-s + 2.5, y(-67)), (s - 3, y(-67)), (s, y(-63)), (s + (1.2 if self.wide > 1.05 and not back else 0), y(-54)), (b, y(-46)), (-b, y(-46)), (-s + .2, y(-55)), (-s, y(-63)))
        if back:
            p.line(t[0], (0, y(-64)), (0, y(-50))); p.line(t[1], (-6 * w, y(-60)), (6 * w, y(-60)))
            if self.style in ('coat', 'jacket', 'wind'): p.rect(t[0], round(-b), round(y(-48)), round(2 * b), 1)
            if self.scarf: p.poly(self.scarf, (-6, y(-69)), (6, y(-69)), (6, y(-64)), (-6, y(-64)))
            return
        if self.style in ('vest', 'coat', 'jacket'):  # open in front
            p.poly(self.inner, (3, y(-67)), (6, y(-67)), (6.5 * w, y(-58)), (5.6 * w, y(-46)), (3.4, y(-46)), (3, y(-58)), base=.7)
            p.line(t[0], (2.5, y(-67)), (2.7, y(-46)))
        if self.style == 'vest':  # pockets of the fishing vest
            for yy in (-61, -53): p.poly(t, (-4, y(yy)), (1, y(yy)), (1, y(yy + 5)), (-4, y(yy + 5)), base=.8); p.line(t[0], (-4, y(yy + 5)), (1, y(yy + 5))); p.line(t[0], (-4, y(yy + 1.6)), (1, y(yy + 1.6)))
        if self.style == 'wind': p.line(t[0], (4, y(-67)), (4, y(-46))); p.line(t[3], (5, y(-65)), (5, y(-50))); p.poly(t, (-5, y(-69)), (6, y(-69)), (7, y(-64)), (-6, y(-63)), base=.35)
        if self.style == 'knit': [p.line(t[1], (-6 * w, y(yy)), (6 * w, y(yy))) for yy in (-60, -55, -50)]; p.poly(t, (-4, y(-68.5)), (6, y(-68.5)), (6, y(-65)), (-5, y(-65)), base=.9)
        if self.style in ('tee', 'hood'): p.line(t[1], (-3, y(-52)), (3, y(-48)))
        if self.style == 'hood': p.poly(t, (-9, y(-68)), (0, y(-70)), (4, y(-65)), (-4, y(-60)), (-9, y(-62)), base=.4)
        if self.scarf: p.poly(self.scarf, (-5, y(-69.5)), (7, y(-69.5)), (8, y(-64)), (-5, y(-63.5))); p.poly(self.scarf, (3, y(-65)), (7, y(-65)), (7, y(-55)), (3.5, y(-55)), base=.6)

    def backpack(self, p):
        y, c = self.y, self.pack
        if self.view == 'back': p.poly(c, (-7, y(-65)), (7, y(-65)), (8, y(-60)), (8, y(-47)), (-8, y(-47)), (-8, y(-60))); p.poly(c, (-5, y(-56)), (5, y(-56)), (5, y(-49)), (-5, y(-49)), base=.8); p.line(c[0], (-7, y(-60)), (7, y(-60))); return
        p.poly(c, (-15, y(-64)), (-6, y(-66)), (-4, y(-46)), (-14, y(-46)), (-16.5, y(-51)), (-16.5, y(-60))); p.poly(c, (-17, y(-56)), (-12, y(-56)), (-12, y(-48)), (-16, y(-48)), base=.3); p.line(c[0], (-14, y(-60)), (-7, y(-61)))

    # ------------------------------------------------------------ head: hair, hat, almost no face
    def head_(self, p):
        x, y0 = self.j['head']; o = y0 + 69                         # everything below is written for a head at -69
        Q = lambda *pts: [(x - 1 + a, b + o) for a, b in pts]
        s, h, back = self.skin, self.hair, self.view == 'back'
        if back:
            p.poly(s, *Q((-8, -84), (9, -84), (9, -74), (5, -69), (-4, -69), (-8, -74)))
            for ex in (-9, 9): p.poly(s, *Q((ex, -81), (ex + 2, -81), (ex + 2, -76), (ex, -76)), base=.4)
        else:
            p.poly(s, *Q((-5, -86), (9, -87), (11, -82), (11, -80), (13, -77), (11, -75.5), (11, -73), (8, -69), (3, -68), (-4, -72)), light=.2)
            p.poly(s, *Q((5, -82), (11, -82), (11, -80), (5, -80)), base=.3)     # the eyes lie in the shade of the brow, no more
            p.line(s[1], *Q((8, -72.5), (10, -72.5)))
            p.poly(s, *Q((-3, -80), (0, -81), (1, -77), (-1, -75), (-3, -77)), base=.5); p.line(s[0], *Q((-1, -79), (-1, -77)))
        d = {  # the hair, side / back
            'short': ([(-10, -76), (-11, -84), (-7, -91), (1, -93), (8, -91), (11, -86), (9, -84), (4, -86), (1, -82), (0, -78), (-2, -81), (-4, -73), (-8, -72)], [(-9, -76), (-10, -85), (-6, -91), (0, -93), (7, -91), (11, -85), (10, -76), (6, -72), (-5, -72)]),
            'thin': ([(-9, -77), (-10, -82), (-7, -86), (-3, -85), (-1, -81), (-4, -75), (-7, -73)], [(-9, -78), (-10, -83), (-7, -84), (0, -81), (7, -84), (11, -83), (10, -77), (6, -73), (-5, -73)]),
            'bob': ([(-11, -72), (-12, -84), (-8, -91), (1, -93), (9, -91), (11.5, -84), (8, -83), (5, -86), (2, -80), (2, -71), (-3, -69), (-8, -69)], [(-10, -71), (-12, -84), (-7, -91), (0, -93), (8, -91), (12, -84), (11, -71), (6, -69), (-5, -69)]),
            'tied': ([(-9, -78), (-11, -84), (-7, -91), (1, -92.5), (8, -90), (11, -85), (7, -84), (3, -84), (1, -80), (-3, -76), (-6, -74)], [(-9, -76), (-10, -85), (-6, -91), (0, -93), (7, -91), (11, -85), (10, -76), (5, -72), (-4, -72)]),
            'messy': ([(-10, -75), (-12, -80), (-11, -86), (-9, -90), (-5, -91), (-3, -94), (2, -93), (6, -94), (10, -89), (12, -84), (9, -85), (8, -81), (4, -85), (2, -80), (0, -78), (-2, -80), (-4, -72), (-8, -72)], [(-9, -75), (-12, -82), (-9, -90), (-4, -92), (0, -94), (6, -93), (10, -89), (12, -83), (10, -75), (6, -71), (-5, -71)]),
        }
        if self.head == 'perm':
            for a, b, r in ((-7, -76, 4), (-9, -81, 4.4), (-8, -86, 4.6), (-3, -90, 4.8), (3, -91, 4.8), (8, -88, 4.2), (-4, -84, 5), (1, -87, 5), (-5, -78, 4)) + (((9, -83, 4.4), (8, -77, 4), (2, -81, 6), (-1, -76, 5)) if back else ()):
                p.disc(h, x - 1 + a, b + o, r, r)
        else:
            if self.head == 'thin': p.poly(s, *Q((-9, -80), (-10, -86), (-6, -91), (0, -92.5), (7, -91), (10, -86), (10, -80)), light=.2)   # bald on top
            m = d[self.head][1 if back else 0]; p.poly(h, *Q(*m), light=.16)
            if self.head != 'thin': p.line(h[1], *Q((-7, -86), (-2, -90), (4, -90.5)))
            if self.head == 'thin' and back: p.line(h[1], *Q((-5, -80), (-4, -75))); p.line(h[1], *Q((4, -80), (4, -75)))
            p.line(h[0], *Q((-8, -76), (-7, -82)))
        if self.head == 'tied':
            if back: p.poly(h, *Q((-2, -86), (3, -86), (4, -76), (2, -66), (0, -64), (-2, -68), (-3, -77)))
            else: p.poly(h, *Q((-9, -86), (-13, -86), (-16, -80), (-15, -70), (-13, -67), (-12, -75), (-10, -81)))
        if self.beard and not back: p.poly(h, *Q((4, -74), (11, -74.5), (11, -72), (8, -68.5), (3, -68), (0, -72)), base=.7)
        if self.glasses and not back: p.line(G['coal'][2], *Q((-1, -81), (11, -81))); p.rect(G['pale'][3], round(x + 6), round(-81 + o), 3, 2)
        c = self.hatc
        if self.hat == 'bucket': p.poly(c, *Q((-8, -84), (-7, -92), (-3, -95), (5, -95), (9, -92), (10, -84))); p.poly(c, *Q((-12, -82), (-9, -86), (11, -86), (15, -82), (14, -81), (-12, -80)), light=-.1); p.line(c[0], *Q((-8, -86.5), (10, -86.5)))
        if self.hat == 'cap':
            p.poly(c, *Q((-10, -83), (-10, -89), (-5, -94), (3, -95), (8, -92), (10, -86), (10, -84)))
            if not back: p.poly(c, *Q((5, -86), (14, -84), (17, -82), (8, -83)), base=.2)
            else: p.poly(G['face'], *Q((-2, -85), (3, -85), (2, -88), (-1, -88)), base=.2)
        if self.hat == 'fedora': p.poly(c, *Q((-8, -86), (-7, -94), (-3, -96), (2, -94.5), (7, -96), (9, -86))); p.poly(c, *Q((-14, -83), (-8, -87), (10, -87), (16, -83), (14, -82), (0, -84), (-12, -81)), light=-.05); p.rect(c[0], round(x - 9), round(-88 + o), 18, 2)
        if self.hat == 'sun': p.poly(c, *Q((-8, -86), (-6, -93), (0, -96), (6, -94), (9, -86))); p.poly(c, *Q((-17, -81), (-9, -86), (10, -87), (18, -82), (17, -80), (0, -83.5), (-16, -79))); p.rect(c[1], round(x - 9), round(-88 + o), 18, 2)
        if self.hat == 'beanie': p.poly(c, *Q((-10, -82), (-10, -90), (-4, -95), (4, -95), (10, -90), (11, -84))); p.poly(c, *Q((-11, -82), (-11, -86), (11, -88), (12, -84)), base=.2)
        if self.ears:  # ear defenders, everyone who shoots wears them
            k = G['coal']; p.line(k[1], *Q((-1, -80), (-2, -88), (0, -94), (4, -95.5)), w=2)
            if back: p.line(k[1], *Q((-10, -80), (-9, -89), (-4, -95), (4, -95), (10, -89), (11, -80)), w=2); [p.disc(('#1b1c22', '#3a3d47', '#5a5f6c', '#8d939f'), x - 1 + a, -78.5 + o, 3.4, 4.8) for a in (-10, 11)]
            else: p.disc(('#1b1c22', '#3a3d47', '#5a5f6c', '#8d939f'), x - 2, -78.5 + o, 4.6, 5.2)

    # ------------------------------------------------------------ rig
    def bones(self):
        j, y = self.j, self.y
        b = [['Root', None, 0, 0], ['Pelvis', 'Root', 0, j['hip'][1], 0, j['hip'][1] - 4], ['Spine', 'Pelvis', 0, y(-47), 0, y(-66)], ['Torso', 'Spine', 0, y(-47), 0, y(-66)], ['Neck', 'Torso', *j['neck'], j['head'][0], j['head'][1]], ['Head', 'Neck', *j['head'], j['head'][0], j['head'][1] - 23]]
        b += [['JacketTailNear', 'Pelvis', 0, y(-47), 0, y(-47) + max(8, self.tail)]]
        if self.id.startswith('past_widow'): b += [['PonytailRoot', 'Head', -3, y(-85), -6, y(-66)], ['PonytailMiddle', 'PonytailRoot', -6, y(-66), -7, y(-46)]]
        for S, k in (('Near', 'n'), ('Far', 'f')):
            b += [['Shoulder' + S, 'Torso', *j['s' + k]], ['UpperArm' + S, 'Shoulder' + S, *j['s' + k], *j['e' + k]], ['Forearm' + S, 'UpperArm' + S, *j['e' + k], *j['w' + k]], ['Hand' + S, 'Forearm' + S, *j['w' + k], *j['h' + k]]]
            b += [['Thigh' + S, 'Pelvis', *j['t' + k], *j['k' + k]], ['Shin' + S, 'Thigh' + S, *j['k' + k], *j['a' + k]], ['Foot' + S, 'Shin' + S, *j['a' + k], j['a' + k][0] + 6, j['a' + k][1]]]
        return b

    def whole(self):
        im = canvas(W, H)
        for _, _, q in self.parts: im.alpha_composite(q)
        return im


def soft(im):
    """Her head without the hard black of the fight: the dark lines turn to a soft plum."""
    im = im.convert('RGBA'); d = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = d[x, y]; l = (r * 3 + g * 6 + b) / 10
            if a and l < 110: k = .62 * (1 - l / 110); d[x, y] = tuple(round(c + (t - c) * k) for c, t in zip((r, g, b), (146, 104, 134))) + (a,)
    return im


class PastWidow(Look):
    """Loose hair, a jumper, jeans: as in the dream (INTERLUDE 02), in colour."""
    def behind(self):
        y = self.y
        if self.view == 'back': return
        self.part('hairLow', 'PonytailMiddle', lambda p: self.lock(p, (-12, y(-69)), (0, y(-69)), (0, y(-52)), (-4, y(-42)), (-7, y(-45)), (-11, y(-41)), (-13, y(-52))))
        self.part('hairBack', 'PonytailRoot', lambda p: self.lock(p, (-10, y(-88)), (2, y(-90)), (3, y(-66)), (-1, y(-62)), (-12, y(-62)), (-13, y(-76))))

    def lock(self, p, *pts):
        p.poly(HERS, *pts); ys = [q[1] for q in pts]
        for a, c in ((-9, HAIR[1]), (-5, HAIR[2]), (-2, HAIR[1])): p.line(c, (a, min(ys) + 4), (a - 1, max(ys) - 5))

    def head_(self, p):
        if self.view == 'side': p.paste(soft(her_head('bright')), 1 - 30, round(self.y(-73) - 40)); return
        x = 0; o = self.y(-69) + 69
        # a round head, the hair drawn in at the neck, then loose waves
        p.poly(HERS, (-9, -73 + o), (-12, -80 + o), (-11, -87 + o), (-6, -92 + o), (0, -94 + o), (6, -92 + o), (11, -87 + o), (12, -80 + o), (9, -73 + o), (10, -66 + o), (12, -60 + o), (10, -54 + o), (11, -48 + o), (7, -43 + o), (4, -46 + o), (1, -42 + o), (-3, -46 + o), (-7, -42 + o), (-10, -47 + o), (-9, -54 + o), (-12, -60 + o), (-10, -66 + o), light=.12)
        for a, c in ((-6, HAIR[2]), (-1, HAIR[1]), (5, HAIR[2])): p.line(c, (a * .5, -80 + o), (a, -71 + o), (a * 1.25, -62 + o), (a * .95, -54 + o), (a * 1.1, -48 + o))
        p.line(HAIR[2], (-10, -78 + o), (-5, -74 + o)); p.line(HAIR[2], (10, -78 + o), (5, -74 + o))
        p.line(HAIR[4], (-6, -88 + o), (0, -90.5 + o), (6, -88 + o))
        if self.ears: k = G['coal']; p.line(k[1], (-11, -80 + o), (-10, -89 + o), (-4, -95 + o), (4, -95 + o), (10, -89 + o), (11, -80 + o), w=2); [p.disc(('#4a1f38', '#8a3a66', '#c45a92', '#e58ab4'), a, -78.5 + o, 3.4, 4.8) for a in (-11, 11)]


class Husband(Look):
    def head_(self, p):
        super().head_(p)
        if self.view == 'side': o = self.y(-69) + 69; p.poly(self.hair, (1, -88 + o), (11, -89 + o), (13, -82 + o), (11.5, -78.5 + o), (8.5, -80.5 + o), (6, -79 + o), (3.5, -82 + o), (0, -80 + o), light=.05)   # the fringe hides his eyes


E_ = [
    # 바닷가 방파제: 노년층
    Look('pier_fisher', k=.95, wide=1.08, stoop=12, top='ash', style='vest', inner='fog', pants='iron', head='thin', hat='bucket', hatc='warm', beard=True),
    Look('pier_grandma', k=.86, wide=1.05, leg=.95, stoop=11, top='warm', style='coat', inner='pale', pants='iron', head='perm', tail=17, scarf='fog'),
    Look('pier_husband', k=.94, wide=1.04, stoop=9, top='cool', style='jacket', inner='fog', pants='warm', head='thin', hat='fedora', hatc='iron', tail=5, glasses=True),
    Look('pier_wife', k=.87, wide=1., leg=.92, stoop=8, top='fog', style='coat', inner='ash', pants='iron', head='perm', hat='sun', hatc='pale', tail=13),
    Look('pier_watcher', view='back', k=.93, wide=1.08, stoop=0, top='warm', style='knit', pants='iron', head='thin'),
    Look('pier_watcher2', view='back', k=.88, wide=.98, top='ash', style='coat', pants='coal', hair='pale', head='perm', tail=14),
    Look('pier_tackle', k=.96, wide=1.02, stoop=10, top='iron', style='wind', pants='ash', head='short', hair='pale', hat='cap', hatc='ash', tail=4),
    # 등산로와 전망대: 노년층
    Look('peak_grandpa', k=.95, wide=1.04, stoop=11, top='cool', style='wind', pants='iron', shoes='warm', head='thin', hat='bucket', hatc='ash', pack='coal', tail=4),
    Look('peak_grandma', k=.86, wide=1.02, stoop=9, top='fog', style='wind', pants='iron', shoes='warm', head='perm', hat='sun', hatc='ash', pack='warm', tail=4),
    Look('peak_rest', k=.94, wide=1.1, stoop=8, top='ash', style='vest', inner='pale', pants='cool', shoes='warm', head='thin', beard=True),
    Look('peak_husband', k=.95, wide=1., stoop=8, top='iron', style='wind', pants='ash', shoes='coal', head='short', hair='pale', hat='cap', hatc='cool', pack='ash', tail=4),
    Look('peak_wife', k=.88, wide=.98, leg=.95, stoop=7, top='pale', style='wind', pants='warm', shoes='coal', head='bob', hair='fog', hat='bucket', hatc='pale', pack='cool', tail=4),
    Look('peak_viewer', view='back', k=.94, wide=1.04, top='cool', style='wind', pants='iron', shoes='warm', head='thin', hat='beanie', hatc='iron', tail=5),
    Look('peak_stretch', k=.9, wide=1.06, stoop=6, top='warm', style='knit', pants='iron', shoes='ash', head='perm', hair='fog', glasses=True),
    # 사격장: 젊은 성인
    Look('range_man', view='back', k=1.02, wide=1.06, top='iron', style='jacket', pants='coal', hair='coal', head='short', ears=True),
    Look('range_woman', view='back', k=.96, wide=.9, leg=.9, top='ash', style='knit', pants='iron', hair='warm', head='tied', ears=True),
    Look('range_man2', view='back', k=1., wide=1., top='cool', style='tee', pants='warm', hair='iron', head='messy', ears=True),
    Look('range_wait', k=1., wide=1., top='warm', style='hood', inner='pale', pants='iron', shoes='fog', hair='coal', head='messy'),
    Look('range_rest', k=.95, wide=.92, leg=.9, top='fog', style='jacket', inner='iron', pants='coal', shoes='ash', hair='iron', head='bob'),
    Look('range_staff', k=.99, wide=.98, top='iron', style='vest', inner='pale', pants='coal', hair='warm', head='tied'),
]
KNITC, PINKISH = tuple(KNIT), tuple(SKIN)
P_ = {
    'husband': [Husband('husband', k=1.02, wide=1.04, top=SHIRT, style='jacket', inner=KNITC, pants=CHINO, shoes=('#2c3038', '#4a505c', '#6d7482', '#8f97a4'), skin=PINKISH, hair=HIS_HAIR, head='messy'),
                Husband('husband_back', view='back', k=1.02, wide=1.04, top=SHIRT, style='jacket', pants=CHINO, shoes=('#2c3038', '#4a505c', '#6d7482', '#8f97a4'), skin=PINKISH, hair=HIS_HAIR, head='messy'),
                Husband('husband_range', view='back', k=1.02, wide=1.04, top=SHIRT, style='jacket', pants=CHINO, shoes=('#2c3038', '#4a505c', '#6d7482', '#8f97a4'), skin=PINKISH, hair=HIS_HAIR, head='messy', ears=True)],
    'past_widow': [PastWidow('past_widow', k=.97, wide=.9, leg=.88, top=KNITC, style='knit', pants=JEANS, shoes=('#8d8790', '#b7b0b8', '#dcd6dc', '#f6f2f4'), skin=PINKISH, hair=HERS, head='bob'),
                   PastWidow('past_widow_back', view='back', k=.97, wide=.9, leg=.88, top=KNITC, style='knit', pants=JEANS, shoes=('#8d8790', '#b7b0b8', '#dcd6dc', '#f6f2f4'), skin=PINKISH, hair=HERS, head='bob'),
                   PastWidow('past_widow_range', view='back', k=.97, wide=.9, leg=.88, top=KNITC, style='knit', pants=JEANS, shoes=('#8d8790', '#b7b0b8', '#dcd6dc', '#f6f2f4'), skin=PINKISH, hair=HERS, head='bob', ears=True)],
}


def write(looks, folder):
    """All parts of `looks` in one sheet (rows of a fixed width), and their rigs."""
    folder.mkdir(parents=True, exist_ok=True)
    tiles, x, y, row, WIDE = [], 0, 0, 0, 512
    for l in looks:
        for name, bone, im in l.parts:
            box = im.getbbox(); t = im.crop(box); w, h = t.size
            if x + w + 1 > WIDE: x, y, row = 0, y + row + 1, 0
            tiles.append((l, name, bone, t, x, y, box)); x += w + 1; row = max(row, h)
    sheet = canvas(WIDE, y + row)
    out = {l.id: dict(height=round(92 * l.k), view=l.view, stoop=l.stoop, joints=l.bones(), parts=[]) for l in looks}
    for l, name, bone, t, tx, ty, box in tiles:
        sheet.paste(t, (tx, ty)); out[l.id]['parts'].append(dict(name=name, bone=bone, atlas=[tx, ty, *t.size], at=[box[0] - X, box[1] - Y]))
    sheet.save(folder / 'parts.png', optimize=True)
    (folder / 'rig.json').write_text(json.dumps(out, separators=(',', ':')) + '\n')


write(E_, OUT / 'extras')
for k, v in P_.items(): write(v, OUT / 'past' / k)

if len(sys.argv) > 1:
    all_ = E_ + sum(P_.values(), [])
    im = canvas(12 * 64, 2 * 112); im.paste(rgb('#7a6a72'), (0, 0, *im.size))
    for i, l in enumerate(all_): im.alpha_composite(l.whole().crop((X - 32, Y - 104, X + 32, Y + 8)), (i % 12 * 64, i // 12 * 112))
    im.resize((im.width * 2, im.height * 2), 0).save(sys.argv[1])
