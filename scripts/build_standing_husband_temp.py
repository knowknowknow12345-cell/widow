#!/usr/bin/env python3
"""TEMPORARY standing silhouette of the husband (MEMORIES): no face, no features, until the user's art is there.

    python3 scripts/build_standing_husband_temp.py

Writes assets/portraits/husband/{body.png,expressions/default.png}. To replace it: put the real body and heads there and
set the sizes, neck joints and expressions in portrait_config.json (docs/PORTRAIT_V3.md). No code changes.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.interpolate import splprep, splev

OUT = Path(__file__).resolve().parents[1] / 'assets/portraits/husband'
(OUT / 'expressions').mkdir(parents=True, exist_ok=True)
SS = 2


def curve(pts, sharp=()):
    p = np.array(pts + [pts[0]], float)
    tck, _ = splprep(p.T, s=0, per=True, k=3)
    return [tuple(q) for q in np.array(splev(np.linspace(0, 1, 500), tck)).T]


class Sheet:
    def __init__(self, w, h): self.w, self.h = w, h; self.im = Image.new('RGBA', (w, h))

    def shape(self, pts, top, low, smooth=True, inside=None, blur=0):
        m = Image.new('L', (self.w * SS, self.h * SS))
        ImageDraw.Draw(m).polygon([(x * SS, y * SS) for x, y in (curve(pts) if smooth else pts)], fill=255)
        m = m.resize((self.w, self.h), Image.LANCZOS)
        if blur: m = m.filter(ImageFilter.GaussianBlur(blur))
        if inside is not None: m = Image.fromarray(np.minimum(np.array(m), np.array(inside)))
        t = np.linspace(0, 1, self.h)[:, None, None]
        c = np.array(top)[None, None] * (1 - t) + np.array(low)[None, None] * t
        a = np.zeros((self.h, self.w, 4), np.uint8); a[..., :3] = np.broadcast_to(c, (self.h, self.w, 3)); a[..., 3] = np.array(m)
        self.im.alpha_composite(Image.fromarray(a, 'RGBA'))
        return m


b = Sheet(1024, 1536)
neck = b.shape([(470, 40), (572, 40), (584, 150), (600, 220), (440, 220), (462, 150)], (58, 56, 66), (44, 42, 52), smooth=False)
coat = b.shape([(468, 128), (578, 128), (650, 168), (742, 206), (790, 300), (812, 470), (822, 700), (806, 900), (770, 1010), (742, 1200), (740, 1536), (300, 1536), (296, 1200), (262, 1010), (222, 900), (206, 700), (222, 470), (246, 300), (300, 206), (396, 168)], (43, 62, 64), (26, 36, 42), smooth=False)
b.shape([(448, 150), (596, 150), (566, 330), (552, 620), (556, 1010), (470, 1010), (470, 620), (470, 330)], (86, 82, 86), (52, 50, 58), smooth=False, inside=coat)
b.shape([(478, 138), (570, 138), (560, 196), (522, 232), (486, 196)], (58, 56, 66), (50, 48, 58), smooth=False)
for p in ([(446, 150), (470, 150), (478, 330), (474, 1010), (456, 1010), (452, 330)], [(600, 150), (578, 150), (560, 330), (552, 1010), (570, 1010), (584, 330)]): b.shape(p, (56, 80, 80), (32, 44, 50), smooth=False, inside=coat)
b.shape([(286, 320), (302, 330), (318, 700), (318, 1000), (306, 1000), (296, 700)], (24, 36, 40), (18, 26, 32), smooth=False, inside=coat, blur=2)
b.shape([(742, 320), (728, 330), (708, 700), (708, 1000), (720, 1000), (732, 700)], (24, 36, 40), (18, 26, 32), smooth=False, inside=coat, blur=2)
b.shape([(200, 250), (262, 250), (300, 206), (396, 168), (468, 128), (474, 140), (400, 184), (310, 222), (270, 300), (246, 480), (236, 900), (200, 900)], (104, 132, 130), (52, 70, 74), smooth=False, inside=coat, blur=3)   # light from the left
b.shape([(320, 1010), (740, 1010), (740, 1060), (300, 1060)], (20, 28, 34), (22, 26, 32), smooth=False, inside=coat, blur=3)
b.im.save(OUT / 'body.png', optimize=True)

h = Sheet(1310, 1200)
face = h.shape([(420, 560), (440, 420), (640, 330), (880, 400), (930, 600), (900, 800), (800, 930), (660, 1020), (560, 1000), (470, 900), (424, 760), (402, 690)], (70, 66, 76), (48, 46, 56))
h.shape([(590, 900), (820, 860), (850, 1110), (600, 1110)], (52, 50, 60), (52, 50, 60), smooth=False)
h.shape([(380, 640), (470, 600), (470, 900), (540, 1010), (440, 930), (380, 760)], (112, 108, 116), (84, 80, 90), inside=face, blur=9)   # the lit edge
h.shape([(420, 520), (860, 520), (860, 690), (440, 690)], (34, 32, 42), (34, 32, 42), inside=face, blur=26)                               # the eyes stay in the dark
hair = h.shape([(388, 600), (372, 470), (420, 330), (540, 220), (700, 178), (860, 214), (980, 320), (1024, 480), (1010, 660), (960, 800), (900, 880), (884, 760), (852, 660), (800, 560), (770, 640), (700, 560), (650, 660), (590, 570), (520, 690), (480, 590), (430, 690)], (30, 27, 32), (22, 20, 26))
for p in ([(430, 430), (520, 300), (660, 236), (600, 300), (500, 400), (450, 520)], [(700, 232), (840, 262), (930, 370), (860, 320), (760, 280)], [(560, 470), (620, 380), (720, 330), (650, 420), (600, 520)]): h.shape(p, (62, 55, 60), (46, 41, 47), inside=hair, blur=3)
h.im.save(OUT / 'expressions/default.png', optimize=True)
