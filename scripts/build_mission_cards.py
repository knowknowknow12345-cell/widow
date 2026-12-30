#!/usr/bin/env python3
"""The four pictures of MISSION SELECT (선택형 스테이지 명세 4.2). Pillow + numpy, every pixel by code.

    python3 scripts/build_mission_cards.py [preview.png]

320 x 180 each -> assets/ui/missions/<stage>.png. The card shows a window of it, the details the whole picture.
STAGE 04-06 show only what their names say: nothing about them is decided yet.
"""
from pathlib import Path
from random import Random
from math import sin, cos, pi, hypot
import sys
import numpy as np
from PIL import Image, ImageDraw
from memory_pixels import vertical, ramp, noise2, wave1, masked, below, clouds, speck
from harbor_pixels import Pen, canvas, over, glow, cone, mix, rgb, hazard

OUT = Path(__file__).resolve().parents[1] / 'assets' / 'ui' / 'missions'
W, H = 320, 180


def heap(im, x0, x1, base, top, seed, ramp5, rim='#ff9a4a', lit=.5):
    """A hill of scrap: overlapping plates, beams, tubes and wheels; the light comes from the upper right."""
    r = Random(seed); b = Pen(im)
    n = x1 - x0
    prof = lambda x: base - (base - top) * max(0, sin(pi * (x - x0) / n)) ** .8 * (.86 + .14 * sin(x * .21 + seed) + .07 * sin(x * .57 + seed * 2))
    for layer in range(5):
        k = layer / 4
        for _ in range(int(n * .34)):
            x = r.uniform(x0, x1); y0 = prof(x)
            y = y0 + (base - y0) * (1 - k) * r.random() + 2
            if y > base: continue
            c = ramp5[min(4, max(0, int(1 + k * 2.2 + r.random() * 1.6)))]
            a = r.uniform(-.9, .9); l = r.uniform(5, 15); t = r.uniform(1.5, 4)
            dx, dy = cos(a) * l / 2, sin(a) * l / 2; nx, ny = -sin(a) * t / 2, cos(a) * t / 2
            kind = r.random()
            if kind < .7:
                b.p(ramp5[0], x - dx - nx * 1.6, y - dy - ny * 1.6, x + dx - nx * 1.6, y + dy - ny * 1.6, x + dx + nx * 1.6, y + dy + ny * 1.6, x - dx + nx * 1.6, y - dy + ny * 1.6)
                b.p(c, x - dx - nx, y - dy - ny, x + dx - nx, y + dy - ny, x + dx + nx, y + dy + ny, x - dx + nx, y - dy + ny)
                b.l(mix(c, rim, .55 * k + .1) if r.random() < lit else ramp5[3], x - dx - nx, y - dy - ny, x + dx - nx, y + dy - ny)
            elif kind < .88:
                q = r.uniform(2.5, 5)
                b.draw.ellipse((x - q - 1, y - q - 1, x + q + 1, y + q + 1), rgb(ramp5[0])); b.draw.ellipse((x - q, y - q, x + q, y + q), rgb(c)); b.draw.ellipse((x - q * .4, y - q * .4, x + q * .4, y + q * .4), rgb(ramp5[0]))
                b.draw.arc((x - q, y - q, x + q, y + q), 230, 20, rgb(mix(c, rim, .5)))
            else:
                b.l(ramp5[0], x - dx, y - dy, x + dx, y + dy, w=3); b.l(mix(c, '#c8b8a8', .4), x - dx, y - dy, x + dx, y + dy)


def stage03():
    im = vertical(W, H, ['#120a14', '#22101a', '#3c1a1c', '#6a2e1c', '#a84c1e', '#d8782a'], .05, 3)
    b = Pen(im)
    for x, y in [(r.randrange(W), r.randrange(60)) for r in [Random(4)] for _ in range(26)]: b.r('#a88a86', x, y, 1, 1)
    # smoke, lit from below
    for i, (cx, top, s) in enumerate(((58, 26, 1.1), (92, 40, .8), (236, 18, 1.3))):
        n = noise2(W, H, 20 + i, 34, 20, 4)
        yy, xx = np.mgrid[0:H, 0:W]
        d = np.abs(xx - cx - (top + 46 - yy) * .55 - np.sin(yy * .09) * 5) / (7 + (top + 46 - yy) * .34 * s)
        m = (n > .32 + d * .4) & (yy < top + 48)
        im.alpha_composite(masked(ramp(np.clip(.15 + (yy / 110) * .7 + n * .3, 0, 1), ['#241219', '#3a1c20', '#5a2a22', '#8a4426', '#c8703a']), m))
    # far works
    sil = '#1a0e16'
    for x, w, h in ((8, 46, 46), (50, 20, 62), (74, 40, 40), (118, 30, 52), (150, 58, 34), (268, 60, 50)):
        b.r(sil, x, 128 - h, w, h + 20)
    for x, h in ((58, 90), (92, 74), (236, 96)):
        b.p(sil, x - 5, 130, x - 3.5, 130 - h, x + 3.5, 130 - h, x + 5, 130); b.r('#3a1c20', x + 1, 130 - h, 2, h); b.r('#7a3a22', x - 3, 130 - h, 7, 2)
        b.r('#ff4a3a', x, 128 - h, 1, 1); b.r('#8a2a24', x - 4, 150 - h, 9, 2)
    for i in range(60):
        r = Random(i + 9); x, y = r.randrange(10, 316), r.randrange(84, 124)
        if im.getpixel((x, y))[:3] == rgb(sil)[:3]: b.r('#ffb24a' if r.random() < .4 else '#8a4a26', x, y, 2, 1)
    # the smelting hall, its mouth open
    b.p('#140b12', 150, 132, 150, 76, 176, 62, 262, 62, 286, 78, 286, 132); b.p('#2a161a', 154, 130, 154, 78, 178, 66, 260, 66, 282, 80, 282, 130)
    for x in range(158, 284, 12): b.r('#1c0f14', x, 70 + abs(x - 218) // 16, 2, 60)
    for y in (84, 98, 112): b.r('#3c2020', 154, y, 128, 1)
    b.l('#ff9a4a', 176, 63, 262, 63); b.l('#a8502a', 262, 63, 285, 78)
    b.p('#0c0608', 194, 132, 194, 92, 204, 82, 236, 82, 246, 92, 246, 132)
    glow(im, 220, 112, 62, '#ff7a1c', 60, 7)
    b.p('#7a2a10', 197, 132, 197, 93, 206, 85, 234, 85, 243, 93, 243, 132); b.p('#d85a14', 201, 132, 201, 98, 209, 90, 231, 90, 239, 98, 239, 132); b.p('#ffb23c', 206, 132, 206, 104, 213, 97, 227, 97, 234, 104, 234, 132); b.p('#fff0b0', 212, 132, 212, 110, 217, 105, 223, 105, 228, 110, 228, 132)
    # ladle pouring
    b.p('#120a0e', 208, 84, 232, 84, 229, 98, 211, 98); b.r('#4a2a22', 210, 85, 20, 1); b.r('#ffe08a', 219, 96, 2, 24); b.r('#ff9a2c', 218, 98, 1, 20)
    # ground glow
    im.alpha_composite(masked(ramp(np.repeat(np.linspace(0, 1, H)[:, None], W, 1), ['#241016', '#1c0d13', '#120810']), below([130 + int(2 * sin(x * .05)) for x in range(W)], H)))
    for i in range(70):
        r = Random(i + 80); x = 220 + r.gauss(0, 44); y = r.randrange(131, 168); b.r(mix('#ff8a2c', '#3a1612', min(1, abs(x - 220) / 80 + (y - 131) / 60)), x, y, r.randrange(3, 11), 1)
    # crane over the yard, a magnet with a robot's wreck on it
    s, e = '#0d070d', '#5a2c20'
    b.r(s, 26, 34, 7, 104); b.r(s, 40, 34, 7, 104)
    for y in range(38, 136, 13): b.l(s, 27, y, 46, y + 13, w=2); b.l(s, 46, y, 27, y + 13, w=2)
    b.r(e, 32, 34, 1, 100); b.r(e, 46, 34, 1, 100)
    b.r(s, 2, 24, 150, 5); b.r(s, 2, 34, 150, 3)
    for x in range(4, 148, 10): b.l(s, x, 28, x + 5, 35, w=1); b.l(s, x + 5, 35, x + 10, 28, w=1)
    b.r('#8a4426', 2, 23, 150, 1); b.r('#ff4a3a', 150, 21, 2, 2); b.r(s, 28, 20, 18, 14); b.r('#ffb24a', 33, 24, 6, 4)
    b.r(s, 112, 37, 1, 38); b.r(s, 116, 37, 1, 38); b.p(s, 100, 84, 104, 74, 126, 74, 130, 84); b.r('#7a3a22', 104, 75, 22, 1); b.r('#c79d2e', 101, 82, 28, 1)
    b.p(s, 106, 85, 122, 85, 125, 98, 118, 104, 108, 101); b.p('#4a3a3e', 108, 87, 120, 87, 122, 96, 117, 101, 110, 99); b.r('#ff4a3a', 113, 91, 3, 2); b.l(s, 108, 98, 100, 112, w=3); b.l('#6a5254', 108, 98, 101, 111); b.l(s, 121, 98, 126, 109, w=3); b.l('#6a5254', 121, 98, 125, 108)
    # heaps
    R = ('#0c070c', '#2a171a', '#4a2a26', '#744232', '#a86444')
    heap(im, -40, 116, 176, 126, 5, R); heap(im, 226, 372, 178, 116, 8, R, lit=.7); heap(im, 84, 262, 190, 152, 13, R, lit=.7)
    # the head of a broken robot in front
    b.p('#0c070c', 22, 160, 26, 146, 40, 141, 54, 147, 57, 160, 50, 170, 28, 170); b.p('#5c4640', 25, 159, 28, 148, 40, 143, 52, 149, 54, 159, 48, 167, 30, 167); b.p('#8a6a58', 28, 150, 40, 144, 51, 149, 40, 151); b.r('#0c070c', 31, 154, 20, 6); b.r('#ff4a3a', 34, 156, 4, 2); b.r('#3a1612', 44, 156, 4, 2)
    b.r('#ff9a4a', 40, 143, 11, 1)
    for i in range(50):
        r = Random(i + 200); t = r.random(); x = 220 + (r.random() - .5) * 90 * t; y = 116 - 86 * t * r.random(); b.r('#ffcf6a' if t < .5 else '#ff7a2c', x, y, 1, 1)
    speck(im, R, 4, .02)
    return im


def stage04():
    im = vertical(W, H, ['#050b10', '#08161a', '#0c2628', '#0b2024', '#071318'], .03, 5)
    b = Pen(im)
    vx, vy = 160, 84     # everything runs to a door at the end of the hall
    P = lambda x, y, d: (vx + (x - vx) * d, vy + (y - vy) * d)
    def quad(c, x0, y0, x1, y1, d0, d1): b.p(c, *P(x0, y0, d0), *P(x1, y1, d0), *P(x1, y1, d1), *P(x0, y0, d1))
    quad('#0a1b20', -60, 200, 380, 200, 1, .14); quad('#081519', -60, -40, 380, -40, 1, .14)
    for i in range(12):
        d = .14 * 1.22 ** i
        a = P(-60, 200, d); c = P(380, 200, d); b.l('#123238', *a, *c)
        a = P(-60, -40, d); c = P(380, -40, d); b.l('#0f2a30', *a, *c)
    for k in range(-3, 4): b.l('#10292f', *P(160 + k * 62, 200, .14), *P(160 + k * 62, 200, 1))
    # the door
    b.r('#02070a', 142, 62, 36, 40); b.r('#1c5a58', 143, 63, 34, 38); b.r('#8ff0dc', 146, 66, 13, 35); b.r('#8ff0dc', 161, 66, 13, 35); b.r('#dffff6', 148, 68, 9, 30); b.r('#dffff6', 163, 68, 9, 30); b.r('#02070a', 159, 64, 2, 38)
    glow(im, 160, 86, 58, '#5ff0cc', 40, 6)
    # tanks along both walls, far to near
    r = Random(3)
    for i in range(6):
        d = .26 * 1.42 ** i
        for s in (-1, 1):
            cx, base = vx + s * (128 - i * 1.5) * d, vy + 74 * d; w, h = 40 * d, 118 * d
            glow(im, cx, base - h * .5, 34 * d + 6, '#2fd8a4', 34, 5)
            b.r('#02070a', cx - w * .62, base - 6 * d, w * 1.24, 14 * d); b.r('#1b3a40', cx - w * .58, base - 5 * d, w * 1.16, 10 * d); b.r('#3f7a7a', cx - w * .58, base - 5 * d, w * 1.16, max(1, d))
            b.r('#02070a', cx - w * .62, base - h - 9 * d, w * 1.24, 12 * d); b.r('#1b3a40', cx - w * .56, base - h - 8 * d, w * 1.12, 9 * d); b.r('#3f7a7a', cx - w * .56, base - h - 8 * d, w * 1.12, max(1, d))
            x0, y0, x1, y1 = cx - w / 2, base - h + 3 * d, cx + w / 2, base - 6 * d
            hh, ww = max(2, int(y1 - y0)), max(2, int(x1 - x0))
            t = np.clip(np.abs(np.linspace(-1, 1, ww))[None, :] * .75 + np.linspace(.32, 0, hh)[:, None] + noise2(ww, hh, i * 7 + s + 1, 22, 30, 2) * .2 - .1, 0, 1)
            im.alpha_composite(ramp(t, ['#a8ffdc', '#4fe0ac', '#1f9a7a', '#125a50', '#0a3034']), (max(0, int(x0)), max(0, int(y0))), (max(0, -int(x0)), max(0, -int(y0)))) if x1 > 0 and x0 < W else None
            for _ in range(int(9 * d) + 2): b.r('#e4fff4', r.uniform(x0 + 2 * d, x1 - 2 * d), r.uniform(y0, y1), max(1, d * 1.2), max(1, d * 1.2))
            b.r('#dffff0', x0 + 3 * d, y0 + 4 * d, max(1, 1.6 * d), h * .6); b.r('#02070a', x0 - 1, y0, 1, hh); b.r('#02070a', x1, y0, 1, hh)
            b.l('#02070a', cx, base - h - 8 * d, cx, base - h - 60 * d, w=max(2, int(7 * d))); b.l('#26545a', cx - d, base - h - 8 * d, cx - d, base - h - 60 * d, w=max(1, int(2 * d)))
            # the light on the floor
            for q in range(5): b.r(mix('#2fb890', '#0a1b20', q / 5), cx - w * (.5 - q * .05), base + 10 * d + q * 3 * d, w * (1 - q * .1), max(1, d))
    for x in range(20, 320, 70): cone(im, x if x < 160 else x + 20, 0, 5, 26, 44, '#8ff0dc', 26, 4)
    for s in (-1, 1):
        for k in range(3): b.l('#02070a', *P(160 + s * (54 + k * 14), -34, .16), *P(160 + s * (54 + k * 14), -34, 1.4), w=4); b.l(('#1d454a', '#2a5c5c', '#183a40')[k], *P(160 + s * (54 + k * 14), -34, .16), *P(160 + s * (54 + k * 14), -34, 1.4), w=2)
    b.r('#ff4a4a', 159, 56, 3, 2)
    over(im, '#040a0c', (0, 0, W, 8), 120); over(im, '#040a0c', (0, 170, W, 10), 110)
    speck(im, ['#0a1b20'], 3, .02)
    return im


def stage05():
    im = vertical(W, H, ['#0c0608', '#1a0a10', '#2c0f18', '#3a141c', '#2a0e16', '#14070c'], .03, 9)
    b = Pen(im); r = Random(6)
    G1, G2, G3, G4 = '#4a300f', '#a8741c', '#f4c542', '#fff2b0'
    # wall: panels, curtains, neon
    for x in range(-6, W, 38):
        b.r('#12070b', x, 30, 36, 92); b.r('#3c1520', x + 2, 32, 32, 88); b.r('#4e1c28', x + 4, 34, 28, 40); b.r('#2c0f18', x + 4, 78, 28, 38); b.r(G1, x + 2, 32, 32, 1); b.r(G1, x + 2, 75, 32, 1)
    for x in (0, 264):
        for i in range(8): b.p(('#5c1420', '#8a1f30', '#3c0c16')[i % 3], x + i * 7, 18, x + i * 7 + 7, 18, x + i * 7 + 8 + (3 if x == 0 else -3), 124, x + i * 7 + (3 if x == 0 else -3), 124)
        b.r(G2, x, 17, 56, 3)
    b.r('#080306', 0, 0, W, 18); b.r(G1, 0, 17, W, 1)
    # the arch and its light bulbs
    cx, cy = 160, 100
    for rr, c in ((74, '#0a0406'), (71, G1), (69, G2), (66, '#12060a')): b.draw.pieslice((cx - rr, cy - rr, cx + rr, cy + rr), 180, 360, rgb(c))
    b.r('#12060a', cx - 66, cy, 132, 26); glow(im, cx, 92, 70, '#ffb53c', 46, 6)
    for i in range(23):
        a = pi + pi * i / 22; x, y = cx + cos(a) * 70, cy + sin(a) * 70; b.r(G4 if i % 2 else '#ff7a5a', x - 1, y - 1, 3, 3)
    # a wheel in the arch
    for rr, c in ((44, '#0a0406'), (42, G2), (39, '#1a080c')): b.draw.ellipse((cx - rr, 88 - rr, cx + rr, 88 + rr), rgb(c))
    for i in range(24):
        a0 = 360 * i / 24 + 4; b.draw.pieslice((cx - 38, 88 - 38, cx + 38, 88 + 38), a0, a0 + 14, rgb('#2a8a4a' if i == 0 else '#b0283a' if i % 2 else '#16080c'))
    for rr, c in ((27, G2), (25, '#5a2a14'), (17, G3), (15, '#7a4418'), (6, G4)): b.draw.ellipse((cx - rr, 88 - rr, cx + rr, 88 + rr), rgb(c))
    for i in range(8): a = i * pi / 4 + .2; b.l(G3, cx + cos(a) * 6, 88 + sin(a) * 6, cx + cos(a) * 24, 88 + sin(a) * 24)
    b.r('#ffffff', cx + 27, 66, 3, 3)
    # chandeliers
    for x, y, s in ((66, 34, 1), (254, 34, 1)):
        b.r(G1, x, 0, 1, y - 8); glow(im, x, y + 4, 40, '#ffd25a', 50, 6)
        for k in range(3):
            w = (20 - k * 6) * s; b.r(G2, x - w, y - 6 + k * 7, w * 2 + 1, 2)
            for q in range(-int(w), int(w) + 1, 5): b.r(G4, x + q, y - 10 + k * 7, 1, 4); b.r('#e8f6ff', x + q, y - 4 + k * 7, 1, 5 - k)
    # floor
    b.p('#1c0a10', 0, 122, W, 122, W, H, 0, H)
    for i in range(12):
        y = 122 + i * i * .42; b.r('#34121c', 0, y, W, 1)
    for k in range(-9, 10): b.l('#2c0f18', cx + k * 14, 122, cx + k * 62, H)
    for i in range(80):
        x = cx + r.gauss(0, 40); y = r.uniform(124, 166); b.r(mix(G3, '#34121c', min(1, abs(x - cx) / 84 + .25)), x, y, r.randrange(3, 10), 1)
    # slot machines, left and right
    for s in (-1, 1):
        for i in range(4):
            d = .74 + i * .2; x = cx + s * (76 + i * 26 + i * i * 4); base = 126 + i * 11; w, h = 26 * d, 50 * d
            b.r('#060203', x - w / 2 - 1, base - h - 1, w + 2, h + 2); b.r('#7a1626', x - w / 2, base - h, w, h); b.r('#b0283a', x - w / 2 + 1, base - h + 1, w - 2, 7 * d); b.r(G3, x - w / 2 + 2, base - h + 2 * d, w - 4, 3 * d)
            b.r(G2, x - w / 2 + 2, base - h + 10 * d, w - 4, 15 * d); b.r('#0a0406', x - w / 2 + 3, base - h + 11 * d, w - 6, 13 * d)
            for q in range(3): b.r('#f6ecd8', x - w / 2 + 4 + q * (w - 8) / 3, base - h + 12 * d, (w - 8) / 3 - 1, 11 * d); b.r(('#d02838', '#2a8a4a', G2)[(q + i) % 3], x - w / 2 + 5 + q * (w - 8) / 3, base - h + 15 * d, (w - 8) / 3 - 3, 4 * d)
            b.r('#4a0e18', x - w / 2 + 2, base - h + 28 * d, w - 4, 4 * d); b.r(G2, x - w / 2 + 3, base - 12 * d, w - 6, 5 * d); b.r('#1a0508', x - w / 2 + 4, base - 11 * d, w - 8, 3 * d)
            b.r(G1, x + s * -(w / 2 + 2), base - h + 12 * d, 2, 14 * d); b.r('#ff5a5a', x + s * -(w / 2 + 2) - 1, base - h + 10 * d, 3, 3)
    # a card table in front
    b.draw.ellipse((66, 142, 254, 200), rgb('#060203')); b.draw.ellipse((68, 144, 252, 198), rgb('#5a3014')); b.draw.ellipse((70, 144, 250, 192), rgb('#8a5420')); b.draw.ellipse((76, 148, 244, 190), rgb('#0e3a28')); b.draw.ellipse((78, 150, 242, 190), rgb('#17573a'))
    b.draw.arc((96, 156, 224, 196), 180, 360, rgb('#d8b04a'))
    for x, y, a in ((128, 160, 0), (138, 158, 1), (176, 158, 0), (186, 161, 1)): b.r('#0a1c14', x - 1, y - 1, 9, 12); b.r('#f6f0e4', x, y, 7, 10); b.r('#c02838' if a else '#1c1424', x + 2, y + 3, 3, 3)
    for x, y, n, c in ((104, 170, 5, '#c02838'), (113, 173, 3, '#e8e2d4'), (208, 170, 6, G3), (217, 173, 4, '#2a6ac0')):
        for q in range(n): b.r('#0a0406', x - 1, y - q * 2 - 1, 9, 3); b.r(c, x, y - q * 2, 7, 1)
    over(im, '#080306', (0, 0, W, 6), 130)
    return im


def stage06():
    im = vertical(W, H, ['#050914', '#08101f', '#0c1a34', '#15294a', '#243c5e', '#1a2a44'], .04, 11)
    b = Pen(im); r = Random(12)
    for _ in range(50): b.r(r.choice(['#5a6f96', '#8ea4c8', '#dfe8ff']), r.randrange(W), r.randrange(74), 1, 1)
    im.alpha_composite(clouds(W, 60, 5, .46, ['#0c1830', '#16284a', '#2a4368', '#46648c'], 90, 16), (0, 40))
    # far town and lamps
    for i in range(26):
        x = i * 13 - 4; h = r.randrange(8, 28); b.r('#0a1426', x, 112 - h, 12, h + 8)
        for _ in range(3): b.r(r.choice(['#c8a25a', '#5a86c8', '#0a1426']), x + r.randrange(2, 10), 112 - r.randrange(4, h + 2), 1, 1)
    # floodlight masts
    for x, h in ((34, 88), (120, 66), (292, 96)):
        b.r('#040813', x, 118 - h, 3, h + 8); b.r('#2c4468', x + 2, 118 - h, 1, h)
        for y in range(118 - h + 8, 116, 9): b.l('#0a1426', x - 2, y, x + 4, y + 4)
        b.r('#040813', x - 7, 114 - h, 17, 6)
        for q in range(4): b.r('#eaf4ff', x - 6 + q * 4, 115 - h, 3, 3)
        cone(im, x + 1, 118 - h, 7, 46, h + 4, '#9ac4ff', 46, 5); glow(im, x + 1, 117 - h, 24, '#bcd8ff', 60, 5)
    # wires
    for y0 in (64, 70): b.l('#040813', 0, y0, 160, y0 + 8); b.l('#040813', 160, y0 + 8, W, y0 - 4)
    # ground and tracks running to the middle
    im.alpha_composite(masked(ramp(np.clip(np.linspace(-1.2, 1, H)[:, None] + noise2(W, H, 8, 30, 8) * .3, 0, 1), ['#1c2c46', '#141f35', '#0c1424']), below([118] * W, H)))
    vx, vy = 176, 112
    tracks = (-250, -150, -60, 30, 130, 240)
    for t in tracks:
        for i in range(16):
            d = .1 * 1.18 ** i; y = vy + 72 * d
            if y > H + 4: break
            c = vx + t * d; b.r('#070c18', c - 24 * d, y, 48 * d, max(1, 3 * d)); b.r('#3a3440', c - 23 * d, y, 46 * d, max(1, 1.4 * d))
        for s in (-1, 1): b.l('#02050c', vx + (t + s * 15) * .1, vy + 7, vx + (t + s * 15) * 1.15, vy + 72 * 1.15, w=3); b.l('#8fb0dc', vx + (t + s * 15) * .1, vy + 7, vx + (t + s * 15) * 1.15, vy + 72 * 1.15)
    # goods wagons, in perspective: two rows
    def wagon(t, d0, d1, side, c, no):
        q = lambda x, y, d: (vx + x * d, vy + y * d)
        x0, x1, top, bot = t - 26, t + 26, -58, 56
        fr = x1 if side > 0 else x0
        b.p('#02050c', *q(fr, top, d0), *q(fr, top, d1), *q(fr, bot, d1), *q(fr, bot, d0))
        b.p(mix(c, '#0a1020', .35), *q(fr, top + 3, d0), *q(fr, top + 3, d1), *q(fr, bot - 8, d1), *q(fr, bot - 8, d0))
        n = 9
        for k in range(n + 1): d = d0 + (d1 - d0) * (k / n) ** 1.2; b.l(mix(c, '#02050c', .6), *q(fr, top + 4, d), *q(fr, bot - 9, d))
        b.l(mix(c, '#cfe4ff', .5), *q(fr, top + 3, d0), *q(fr, top + 3, d1))
        a, z = q(x0, top, d1), q(x1, bot, d1); b.r('#02050c', a[0] - 1, a[1] - 1, z[0] - a[0] + 2, z[1] - a[1] + 2); b.r(c, a[0], a[1], z[0] - a[0], (z[1] - a[1]) * .9)
        w = z[0] - a[0]; h = z[1] - a[1]
        for k in range(1, 6): b.r(mix(c, '#02050c', .45), a[0] + w * k / 6, a[1] + 2, 1, h * .86)
        b.r(mix(c, '#cfe4ff', .55), a[0], a[1], w, 1); b.r('#02050c', a[0] + w * .47, a[1] + 1, 2, h * .88); b.r('#d8e6f8', a[0] + w * .58, a[1] + h * .3, w * .26, max(1, h * .05)); b.r('#d8e6f8', a[0] + w * .58, a[1] + h * .4, w * .18, max(1, h * .05))
        b.r('#0a1020', a[0] + 1, a[1] + h * .9, w - 2, h * .1); b.r('#ff4a4a', a[0] + 2, a[1] + h * .82, max(1, w * .06), max(1, w * .06)); b.r('#ff4a4a', z[0] - 2 - w * .06, a[1] + h * .82, max(1, w * .06), max(1, w * .06))
    for t, side, cars in ((-150, 1, ('#2a4a7a', '#7a3a34', '#3c5a4a', '#5a4a2a')), (130, -1, ('#7a4a24', '#2c4c74', '#3a3a5a', '#7a3a34'))):
        ds = [.16, .24, .36, .54, .82]
        for i, c in enumerate(cars): wagon(t, ds[i], ds[i + 1] * .94, side, c, i)
    # signals
    for x, y, h, c in ((150, 150, 44, '#ff4a4a'), (210, 146, 38, '#5affa0')):
        b.r('#02050c', x, y - h, 3, h); b.r('#02050c', x - 3, y - h - 12, 9, 15); b.r('#1c2c46', x - 2, y - h - 11, 7, 13); b.r(c, x, y - h - (9 if c == '#ff4a4a' else 4), 3, 3); glow(im, x + 1, y - h - (8 if c == '#ff4a4a' else 3), 13, c, 90, 5)
    over(im, '#040813', (0, 0, W, 5), 120)
    speck(im, ['#0c1424'], 7, .015)
    return im


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    all_ = {f.__name__: f() for f in (stage03, stage04, stage05, stage06)}
    for n, im in all_.items(): im.convert('RGB').quantize(200, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(OUT / f'{n}.png', optimize=True)
    if len(sys.argv) > 1:
        sheet = Image.new('RGB', (W * 2 + 8, H * 2 + 8), '#ffffff')
        for i, n in enumerate(all_): sheet.paste(Image.open(OUT / f'{n}.png').convert('RGB'), ((i % 2) * (W + 8), (i // 2) * (H + 8)))
        sheet.resize((sheet.width * 2, sheet.height * 2), Image.NEAREST).save(sys.argv[1])
    print({n: (OUT / f'{n}.png').stat().st_size for n in all_})
