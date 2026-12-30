"""The AT-armed machines of STAGE 03 (명세 9): drone, shield bearer, compactor, turret. Every pixel is drawn by code (Pillow).

python3 scripts/build_stage03_robots.py [review.png]  ->  assets/characters/stage03/{atFlyer,atShield,atCrusher,atTurret}.png + robots.json
Cels face right; the anchor is the middle of the feet (the turret: the middle of its body)."""
import json, sys
from math import atan2, ceil, cos, hypot, pi, sin
from pathlib import Path
from random import Random
from PIL import Image
from harbor_pixels import Pen, canvas, ink, mix, outline, rgb

OUT = Path(__file__).resolve().parents[1] / 'assets' / 'characters' / 'stage03'
OUT.mkdir(parents=True, exist_ok=True)

# dark, mid, light, edge
STEEL = ('#232836', '#3d4558', '#626c82', '#9aa6ba')
DARK = ('#141824', '#232938', '#363e50', '#5a6478')
PALE = ('#4a5163', '#767f92', '#a5aebf', '#dbe3ee')
RUST = ('#3b1d17', '#6d3422', '#a1522c', '#d98548')
BRASS = ('#4a2d10', '#8a5a1c', '#cc9130', '#ffd77a')
AT = ('#0d4a63', '#1f9fc4', '#6fe9ff', '#e6fdff')      # what glows with AT
HOT = ('#5c1408', '#c23a12', '#ff8a2c', '#ffe08a')     # lamps, furnace
RED = ('#5a0c14', '#c21c26', '#ff5147', '#ffd0c0')


def slab(p, ramp, *pts, rivets=()):
    """An armour plate: lit edges above and left, dark ones below and right."""
    P = [(pts[i], pts[i + 1]) for i in range(0, len(pts), 2)]
    p.p(ramp[1], *pts)
    area = sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P)))
    s = 1 if area > 0 else -1
    for i, (x0, y0) in enumerate(P):
        x1, y1 = P[(i + 1) % len(P)]
        d = hypot(x1 - x0, y1 - y0) or 1
        nx, ny = s * (y1 - y0) / d, -s * (x1 - x0) / d
        lit = -ny * .85 - nx * .45
        if lit > .55: p.l(ramp[3], x0 - nx, y0 - ny, x1 - nx, y1 - ny); p.l(ramp[2], x0 - nx * 2, y0 - ny * 2, x1 - nx * 2, y1 - ny * 2)
        elif lit > .1: p.l(ramp[2], x0 - nx, y0 - ny, x1 - nx, y1 - ny)
        elif lit < -.35: p.l(ramp[0], x0 - nx, y0 - ny, x1 - nx, y1 - ny)
    for x, y in rivets: p.r(ramp[0], x, y, 2, 2); p.r(ramp[3], x, y, 1, 1)


def limb(p, a, b, r0, r1, ramp, joint=None):
    dx, dy = b[0] - a[0], b[1] - a[1]; d = hypot(dx, dy) or 1; ux, uy = dx / d, dy / d
    c = lambda k, q: (a[0] + ux * k - uy * q, a[1] + uy * k + ux * q)
    o = lambda r, g: [v for pt in (c(-g, -r - g), c(d + g, -r1 - g + (r - r0)), c(d + g, r1 + g + (r - r0)), c(-g, r + g)) for v in pt]
    p.p(ink, *o(r0, 1.4))
    slab(p, ramp, *[v for pt in (c(0, -r0), c(d, -r1), c(d, r1), c(0, r0)) for v in pt])
    if joint: disc(p, joint, a[0], a[1], r0 * .9)


def disc(p, ramp, x, y, r):
    e = lambda c, r, ox=0, oy=0: p.draw.ellipse([round(p.x + x + ox - r), round(p.y + y + oy - r), round(p.x + x + ox + r), round(p.y + y + oy + r)], c)
    e(ink, r + 1.4); e(ramp[0], r); e(ramp[1], r - 1, -.5, -.5)
    if r > 3: e(ramp[2], r * .5, -r * .2, -r * .25)


def rusty(im, seed, n=26):
    """Streaks and flakes of rust, only on painted steel."""
    px, R = im.load(), Random(seed)
    box = im.getbbox()
    for _ in range(n):
        x, y, L = R.randrange(box[0], box[2]), R.randrange(box[1], box[3]), R.randrange(1, 5)
        for k in range(L):
            if y + k < im.height:
                r, g, b, a = px[x, y + k]
                if a == 255 and abs(r - b) < 46 and 40 < g < 150: px[x, y + k] = rgb(mix('#%02x%02x%02x' % (r, g, b), '#8a4526', .55 - k * .08))


def glow(im, x, y, r, color, a):
    """A stepped halo around a lamp (behind nothing, over everything)."""
    layer = Image.new('RGBA', im.size); q = Pen(layer, 0, 0)
    for k, f in ((1, .35), (.68, .6), (.4, 1)): q.draw.ellipse([round(x - r * k), round(y - r * k), round(x + r * k), round(y + r * k)], rgb(color, round(a * f)))
    im.alpha_composite(layer)


def lamp(p, ramp, x, y, w, h, level=2):
    p.r(ink, x - 1, y - 1, w + 2, h + 2); p.r(ramp[max(0, level - 1)], x, y, w, h); p.r(ramp[level], x, y, max(1, w - 1), max(1, h - 1)); p.r(ramp[min(3, level + 1)], x, y, max(1, w // 2), 1)


SIN = lambda t: sin(t * 2 * pi)


# ================================================================== drone
def flyer(pose, t, i, only=None):
    W, H, X, Y = 104, 92, 50, 62
    im = canvas(W, H)
    alert, hot = pose in ('detect', 'wind', 'fire', 'fly', 'fight'), pose in ('wind', 'fire')
    bob = {'idle': round(SIN(t) * 1), 'fight': round(SIN(t) * 1)}.get(pose, 0)
    sag = 3 if pose == 'recover' else 0
    p = Pen(im, X, Y - 17 + bob + sag)
    has = lambda n: only is None or only == n
    push = {'fly': 2, 'recover': 0, 'hit': 0, 'fire': 2}.get(pose, 1)
    # --- far and near thruster pods on their arms
    for name, sx, dy in (('armF', 1, -2), ('armB', -1, 0)):
        if not has(name): continue
        x = sx * 21; ram = STEEL if sx < 0 else DARK
        p.p(ink, sx * 8, -5 + dy, x, -8 + dy, x, -2 + dy, sx * 8, 2 + dy); p.p(DARK[2], sx * 8, -4 + dy, x, -7 + dy, x, -4 + dy, sx * 8, 0 + dy)
        slab(p, ram, x - 7, -13 + dy, x + 6, -13 + dy, x + 8, -7 + dy, x + 5, 6 + dy, x - 5, 6 + dy, x - 8, -7 + dy, rivets=((x - 4, -10 + dy), (x + 3, -10 + dy)))
        p.r(BRASS[1], x - 7, -4 + dy, 15, 2); p.r(BRASS[3], x - 6, -4 + dy, 5, 1)
        p.p(ink, x - 5, 6 + dy, x + 5, 6 + dy, x + 7, 11 + dy, x - 7, 11 + dy); p.r(DARK[2], x - 5, 8 + dy, 11, 2); p.r(AT[1], x - 4, 10 + dy, 9, 1)
        if only is None and push:
            L = 8 + push * 4 + (i % 3) * 3; k = (i + (sx > 0)) % 2
            p.p(AT[1], x - 5, 12 + dy, x + 5, 12 + dy, x + 1 - k, 12 + dy + L); p.p(AT[2], x - 3, 12 + dy, x + 3, 12 + dy, x, 12 + dy + L * .65); p.p(AT[3], x - 1, 12 + dy, x + 2, 12 + dy, x, 12 + dy + L * .35)
    # --- belly: the emitter
    if has('torso'):
        ext = {'wind': min(4, 1 + i), 'fire': 1 if i == 0 else 3}.get(pose, 0)
        slab(p, DARK, -10, 6, 10, 6, 7, 14, -6, 14)
        p.r(ink, 1, 4, 16 + ext, 9); slab(p, STEEL, 2, 5, 15 + ext, 5, 15 + ext, 12, 2, 12)
        for k in range(3): p.r(AT[2 if hot and k <= i else 1 if alert else 0], 4 + k * 4, 7, 2, 4)
        p.r(ink, 14 + ext, 3, 5, 11); p.r(PALE[1], 15 + ext, 4, 3, 9); p.r(PALE[3], 15 + ext, 4, 3, 1); p.r(AT[3 if hot else 1], 17 + ext, 7, 2, 3)
        p.r(ink, -6, 14, 3, 6); p.r(ink, 3, 14, 3, 5)
    # --- armoured shell with the eye
    if has('head'):
        slab(p, STEEL, -13, -4, -9, -12, 2, -16, 12, -11, 17, -2, 13, 6, -9, 7, -14, 3, rivets=((-9, -7), (-8, 2)))
        slab(p, PALE, -7, -13, 2, -15, 11, -10, 5, -8, -6, -8)
        p.p(RUST[1], -13, 0, -8, 0, -7, 6, -10, 6); p.l(RUST[2], -12, 1, -8, 1)
        p.p(ink, 1, -7, 13, -7, 16, -1, 12, 4, 3, 3, 0, -2)
        eye = RED if alert else AT
        lv = 1 if pose == 'recover' or pose == 'hit' and i % 2 else 2
        p.p(eye[0], 3, -5, 12, -5, 14, -1, 11, 2, 4, 1, 2, -2); p.p(eye[lv], 6, -4, 11, -4, 12, -1, 10, 1, 6, 0); p.r(eye[min(3, lv + 1)], 8, -3, 3, 2)
        p.r(ink, -6, -20, 2, 7); p.r(HOT[2 if alert and i % 2 == 0 else 1], -7, -21, 3, 3)
        if only is None: p.p(ink, -20, -9, -12, -6, -12, -2, -19, -3); p.p(STEEL[2], -18, -8, -12, -5, -12, -3, -18, -4)
    if pose == 'hit' and not only: p.l(HOT[3], -4, -9, 2, -3, -2, 1); p.l(HOT[2], 6, 4, 9, 9)
    rusty(im, 11, 18)
    im = outline(im)
    g = Pen(im, p.x, p.y)
    if only is None:
        if alert: glow(im, p.x + 9, p.y - 2, 9, RED[2], 46)
        if hot: r = 6 + min(3, i) * 3 + (6 if pose == 'fire' else 0); glow(im, p.x + 21, p.y + 8, r, AT[2], 120); g.r(AT[3], 18, 7, 4 + i, 3)
        if pose == 'recover': [g.r('#8b93a588', -6 - k * 3, -22 - i * 3 - k * 4, 4 + k, 3) for k in range(3)]
        tilt = {'fly': -9, 'hit': 13, 'recover': 5, 'wind': -4}.get(pose, 0)
        if tilt: im = im.rotate(tilt, center=(X, Y - 17))
    return im


# ================================================================== shield bearer
def bearer(pose, t, i, only=None):
    W, H, X, Y = 176, 132, 76, 124
    im = canvas(W, H); b = Pen(im, X, Y)
    has = lambda n: only is None or only == n
    walk = pose in ('walk', 'guardWalk'); up = pose in ('guard', 'guardWalk', 'detect')
    lean = {'wind': -5 - min(3, i), 'strike': 12, 'recover': max(2, 10 - i * 2), 'hit': -6, 'detect': 1}.get(pose, 2)
    drop = {'wind': 3, 'strike': 5, 'recover': max(1, 6 - i), 'hit': 2}.get(pose, round(abs(SIN(t)) * 2) if walk else round(SIN(t)) if pose in ('idle', 'guard') else 0)
    hip = -44 + drop
    if walk:
        feet = []
        for s, ph in ((1, t), (-1, t + .5)):
            ph %= 1; x = 13 - 26 * ph / .6 if ph < .6 else -13 + 26 * (ph - .6) / .4; feet.append((s, x + s * 2, -(sin((ph - .6) / .4 * pi) * 8 if ph >= .6 else 0)))
    else:
        w = {'strike': 19, 'recover': 17, 'wind': 13, 'hit': 13}.get(pose, 11)
        feet = [(1, w, 0), (-1, -w, 0)]
    for s, x, y in feet:
        if not has('legF' if s > 0 else 'legB'): continue
        R = DARK if s > 0 else STEEL
        kx, ky = (x + s * 5) / 2 + 6, (hip + y) / 2 - 1; ax, ay = x - 5, y - 11
        limb(b, (s * 6, hip), (kx, ky), 7.5, 6, R)
        limb(b, (kx, ky), (ax, ay), 5, 4, DARK); limb(b, (kx + 3, ky + 3), (ax + 6, ay + 1), 1.4, 1.2, BRASS)
        disc(b, BRASS, kx, ky, 4.2)
        b.p(ink, x - 11, y - 13, x + 2, y - 13, x + 13, y - 5, x + 13, y + 1, x - 11, y + 1); slab(b, R, x - 10, y - 12, x + 1, y - 12, x + 11, y - 5, x + 11, y, x - 10, y); b.r(HOT[1], x + 6, y - 3, 5, 1)
    a = b.at(lean, hip)
    # joints of the arms
    sh_f, sh_n = (11, -33), (-9, -32)
    if pose == 'wind': k = min(1, i / 3); near = ((-20 - 5 * k, -24 - 4 * k), (-25 - 8 * k, -36 - 10 * k)); far = ((20, -22), (27, -12 + 4 * k))
    elif pose == 'strike': near = ((8, -22), (26 + (i == 1) * 3, -16)); far = ((4, -20), (-4, -12))
    elif pose == 'recover': near = ((7 - i, -20 + i), (22 - 4 * i, -8 + i * 2)); far = ((16, -20), (18, -8))
    elif up: near = ((-16, -18), (-6, -8)); far = ((21, -26), (33, -27))
    elif pose == 'hit': near = ((-19, -22), (-22, -9)); far = ((18, -30), (27, -38))
    else: s = SIN(t) * 4 if walk else 0; near = ((-14, -18), (-8 + s, -5)); far = ((17, -20), (22 - s, -9))

    if has('armF'):          # the shield emitter
        limb(a, sh_f, far[0], 5, 4.4, DARK); limb(a, far[0], far[1], 4.6, 4.2, DARK, DARK); u, v = far[1]
        on = AT if up else DARK
        a.p(ink, u - 5, v - 12, u + 5, v - 14, u + 9, v - 6, u + 9, v + 7, u + 5, v + 14, u - 5, v + 12); slab(a, STEEL, u - 4, v - 11, u + 4, v - 12, u + 7, v - 5, u + 7, v + 6, u + 4, v + 12, u - 4, v + 11)
        a.r(ink, u + 3, v - 9, 4, 19); a.r(on[2], u + 4, v - 8, 2, 17); a.r(on[3], u + 4, v - 8 + (i * 4) % 14, 2, 3); a.r(BRASS[2], u - 3, v - 2, 4, 4)
    if has('torso'):
        a.p(ink, -12, -5, 13, -5, 10, 5, -9, 5); slab(a, DARK, -10, -4, 11, -4, 8, 4, -7, 4)
        for k in range(3): a.r(BRASS[1], -7 + k * 6, -9, 3, 6); a.r(BRASS[3], -7 + k * 6, -9, 1, 6)
        a.p(ink, -23, -35, -12, -40, -9, -12, -20, -14); slab(a, DARK, -21, -33, -12, -38, -11, -14, -19, -16); lamp(a, HOT, -19, -28, 4, 3, 1); lamp(a, HOT, -19, -22, 4, 3, 1)   # power pack
        slab(a, STEEL, -15, -36, -4, -42, 11, -42, 20, -34, 18, -17, 11, -8, -9, -8, -15, -18, rivets=((-11, -33), (-11, -15), (9, -12)))
        slab(a, PALE, -1, -38, 11, -39, 18, -32, 16, -21, 4, -18, -3, -26)
        a.p(ink, 4, -33, 13, -34, 15, -27, 7, -24); core = AT[2 if up else 1]; a.p(AT[0], 5, -32, 12, -33, 14, -28, 7, -25); a.p(core, 7, -31, 11, -32, 12, -28, 8, -27); a.r(AT[3], 8, -31, 2, 2)
        for k in range(4): a.p(BRASS[2] if k % 2 else ink, -13 + k * 6, -13, -7 + k * 6, -13, -10 + k * 6, -9, -16 + k * 6, -9)
    if has('head'):
        hx, hy = 5, -43
        a.p(ink, hx - 9, hy - 1, hx - 8, hy - 13, hx + 1, hy - 18, hx + 11, hy - 14, hx + 14, hy - 5, hx + 9, hy + 2); slab(a, STEEL, hx - 7, hy - 2, hx - 6, hy - 12, hx + 1, hy - 16, hx + 10, hy - 13, hx + 12, hy - 5, hx + 8, hy + 1)
        slab(a, RUST, hx - 6, hy - 12, hx + 1, hy - 16, hx + 6, hy - 14, hx, hy - 10)
        a.r(ink, hx, hy - 9, 14, 6); v = RED if pose not in ('idle', 'walk') else AT; a.r(v[1], hx + 1, hy - 8, 12, 4); a.r(v[2], hx + 5, hy - 8, 8, 3); a.r(v[3], hx + 9, hy - 7, 3, 1)
        a.r(ink, hx - 7, hy - 24, 2, 12); a.r(HOT[2 if i % 2 else 1], hx - 8, hy - 25, 3, 3)
        if pose == 'detect': a.r(ink, hx - 3, hy - 22, 2, 8); a.r(HOT[3], hx - 4, hy - 23, 3, 3)
    if has('armB'):          # the ram: a piston fist
        limb(a, sh_n, near[0], 6, 5, STEEL); limb(a, near[0], near[1], 5.4, 5, RUST, BRASS); u, v = near[1]
        d = atan2(near[1][1] - near[0][1], near[1][0] - near[0][0]); c, s = cos(d), sin(d)
        if pose == 'strike': c, s = 1, .08
        L = 12 + (10 if pose == 'strike' and i < 2 else 0)
        q = lambda k, r: (u + c * k - s * r, v + s * k + c * r)
        a.p(ink, *q(-2, -9), *q(L + 2, -9), *q(L + 2, 9), *q(-2, 9)); a.p(BRASS[2], *q(0, -3), *q(L - 6, -3), *q(L - 6, 3), *q(0, 3))
        slab(a, PALE, *q(L - 9, -8), *q(L, -8), *q(L, 8), *q(L - 9, 8)); slab(a, STEEL, *q(-1, -7), *q(6, -7), *q(6, 7), *q(-1, 7))
        if pose in ('wind', 'strike'): a.p(HOT[2 if i % 2 else 3], *q(L - 2, -6), *q(L, -6), *q(L, 6), *q(L - 2, 6))
        slab(a, PALE, -19, -31, -15, -41, -3, -42, 2, -36, 1, -27, -8, -22, -17, -24, rivets=((-14, -36), (-5, -37))); a.p(RUST[2], -16, -28, 0, -31, 0, -28, -15, -25)
    rusty(im, 5, 40); im = outline(im); a = Pen(im, a.x, a.y)
    if pose == 'hit' and not only: a.l(HOT[3], 4, -38, 10, -30, 5, -26, 11, -20)
    if only is None:
        if up: glow(im, a.x + 38, a.y - 27, 11, AT[2], 70)
        if pose == 'wind': glow(im, a.x + near[1][0], a.y + near[1][1], 10 + i * 2, HOT[2], 80)
    if pose == 'turn' and i == 0: im = im.transpose(Image.Transpose.FLIP_LEFT_RIGHT); im = im.crop((W - 2 * X, 0, W - 2 * X + W, H)) if W != 2 * X else im
    im.paste((0, 0, 0, 0), (0, Y + 1, W, H))
    return im


def energy(i, hit=False):
    """The shield itself: a curved wall of hexagons (drawn over the bearer, stretched from its middle as it opens)."""
    W, H, X, Y = 176, 132, 76, 124
    im = canvas(W, H); px = im.load()
    top, bot = Y - 100, Y - 3; mid, half = (top + bot) / 2, (bot - top) / 2
    for y in range(top, bot):
        q = (y - mid) / half; edge = 46 + 10 * (1 - q * q) ** .5 if abs(q) < 1 else 46
        for x in range(round(X + edge - 13 * (1 - abs(q) ** 3)), round(X + edge) + 1):
            d = X + edge - x; hx = (x + (y // 7 % 2) * 5) % 10 == 0 or y % 7 == 0
            a = 215 if d < 2 else 150 if d < 4 else 105 if hx else 46
            wave = ((y + i * 12) % 48) < 5
            c = AT[3] if d < 1.4 or hit and hx else AT[2] if d < 4 or hx or wave else AT[1]
            px[x, y] = rgb(c, min(255, a + (60 if wave else 0) + (70 if hit else 0)))
    p = Pen(im, X, Y)
    for y in (-101, -5): p.r(ink, 38, y, 13, 5); p.r(PALE[2], 39, y + 1, 11, 2); p.r(AT[3], 45, y + 1, 4, 2)
    return im


# ================================================================== compactor
def crusher(pose, t, i, only=None):
    W, H, X, Y = 240, 206, 92, 198
    im = canvas(W, H); b = Pen(im, X, Y)
    has = lambda n: only is None or only == n
    walk = pose == 'walk'
    lean = {'wind': -4 - min(4, i), 'strike': 10, 'recover': max(1, 9 - i), 'hit': -3}.get(pose, 0)
    drop = {'wind': -1, 'strike': 7, 'recover': max(0, 7 - i)}.get(pose, round(abs(SIN(t)) * 3) if walk else round(SIN(t)) if pose == 'idle' else 0)
    hip = -38 + drop
    if walk:
        feet = []
        for s, ph in ((1, t), (-1, t + .5)):
            ph %= 1; x = 10 - 20 * ph / .65 if ph < .65 else -10 + 20 * (ph - .65) / .35; feet.append((s, x + s * 12, -(sin((ph - .65) / .35 * pi) * 7 if ph >= .65 else 0)))
    else: feet = [(1, 18, 0), (-1, -18, 0)]
    for s, x, y in feet:
        if not has('legF' if s > 0 else 'legB'): continue
        R = DARK if s > 0 else STEEL
        limb(b, (s * 13, hip), (x + 2, y - 16), 11, 9, R); limb(b, (s * 13 - 7, hip + 4), (x - 7, y - 10), 2, 2, BRASS); disc(b, BRASS, x + 1, (hip + y - 12) / 2 + 2, 5)
        b.p(ink, x - 18, y - 16, x + 12, y - 16, x + 20, y - 6, x + 20, y + 1, x - 18, y + 1); slab(b, RUST if s < 0 else R, x - 16, y - 15, x + 11, y - 15, x + 18, y - 6, x + 18, y, x - 16, y, rivets=((x - 12, y - 11), (x + 6, y - 11)))
        for k in range(4): b.r(ink, x - 13 + k * 8, y - 3, 3, 3)
    a = b.at(lean, hip)
    # the press arm: shoulder, elbow, middle of the block, turn of the block
    if pose == 'wind': k = [0, .35, .7, .92, 1, 1][min(5, i)]; el, bl = (26 - 30 * k, -52 - 34 * k), (58 - 62 * k, -20 - 96 * k)
    elif pose == 'strike': el, bl = [((34, -70), (62, -52)), ((44, -40), (56, 12)), ((44, -38), (56, 15))][min(2, i)]
    elif pose == 'recover': k = [0, 0, .06, .35, .7, 1][min(5, i)]; el, bl = (44 - 12 * k, -36 - 12 * k), (56 + 2 * k, 14 - 28 * k)
    elif pose == 'hit': el, bl = (28, -50), (56, -16)
    else: s = SIN(t) * 2; el, bl = (32, -48), (56, -16 + s)
    if pose != 'wind' and pose != 'strike' and pose != 'recover': bl = (bl[0], bl[1] - drop)
    else: bl = (bl[0] - lean, bl[1] - drop + (4 if pose != 'wind' else 0))
    if has('armF'):       # far arm: a pipe clamp that steadies the hull
        limb(a, (20, -48), (36, -30), 7, 6, DARK); limb(a, (36, -30), (34, -10), 6, 5, DARK, BRASS); u, v = 34, -8
        for s in (-1, 1): a.p(ink, u + s * 2, v - 3, u + s * 9, v, u + s * 8, v + 12, u + s * 3, v + 15, u + s * 4, v + 4); a.p(STEEL[2], u + s * 3, v - 1, u + s * 7, v + 1, u + s * 6, v + 10, u + s * 5, v + 10, u + s * 5, v + 3)
    if has('torso'):
        a.p(ink, -20, -8, 22, -8, 18, 7, -16, 7); slab(a, DARK, -18, -7, 20, -7, 16, 5, -14, 5)
        a.r(ink, -31, -88, 9, 30); a.r(RUST[1], -30, -87, 7, 28); a.r(RUST[3], -30, -87, 2, 28); a.r(ink, -33, -91, 13, 5); a.r(RUST[2], -32, -90, 11, 2)          # exhaust stacks
        a.r(ink, -20, -82, 8, 24); a.r(DARK[2], -19, -81, 6, 22); a.r(DARK[3], -19, -81, 1, 22)
        slab(a, RUST, -34, -56, -22, -70, 10, -72, 30, -58, 32, -30, 22, -8, -22, -8, -33, -24, rivets=((-28, -52), (-28, -28), (-18, -14), (16, -14), (24, -50)))
        slab(a, STEEL, -20, -68, 9, -70, 24, -58, 4, -54, -20, -54, rivets=((-15, -64), (4, -66)))
        a.p(ink, -8, -47, 24, -48, 24, -20, 18, -14, -8, -14); a.p(HOT[0], -6, -45, 22, -46, 22, -21, 17, -16, -6, -16)      # the furnace behind its grille
        lv = 3 if pose in ('wind', 'strike') else 2
        for k in range(5):
            h = 6 + ((k * 5 + i * 3) % 7); a.p(HOT[1], -5 + k * 5, -16, 1 + k * 5, -16, -2 + k * 5, -18 - h * 2); a.p(HOT[lv], -4 + k * 5, -16, 0 + k * 5, -16, -2 + k * 5, -17 - h)
        for k in range(5): a.r(ink, -3 + k * 6, -46, 2, 31); a.r(STEEL[2], -3 + k * 6, -46, 1, 31)
        a.r(ink, -7, -32, 31, 2)
        for k in range(8): a.p(BRASS[2] if k % 2 else ink, -26 + k * 6, -13, -20 + k * 6, -13, -23 + k * 6, -8, -29 + k * 6, -8)
    if has('head'):
        a.p(ink, 0, -70, 2, -84, 14, -88, 26, -82, 28, -70); slab(a, DARK, 2, -71, 4, -83, 14, -86, 24, -81, 26, -71)
        a.r(ink, 8, -81, 20, 7); on = pose not in ('idle', 'walk'); e = RED if on else HOT; a.r(e[1], 9, -80, 18, 5); a.r(e[2], 14 + (i % 3) * 2, -80, 8, 4); a.r(e[3], 17 + (i % 3) * 2, -79, 3, 2)
        a.r(ink, 6, -95, 9, 8); a.r(HOT[3 if on and i % 2 == 0 else 1], 7, -94, 7, 6); a.r(HOT[2], 8, -93, 2, 3)
    if has('armB'):
        sh = (-4, -56); u, v = bl
        limb(a, sh, el, 10, 9, RUST); limb(a, (sh[0] - 4, sh[1] - 10), (el[0] - 3, el[1] - 9), 2.4, 2.4, PALE)
        d = atan2(v - el[1], u - el[0]); limb(a, el, (u - cos(d) * 14, v - sin(d) * 14), 8, 8, STEEL); limb(a, (el[0] + 6, el[1] - 4), (u - cos(d) * 18 + 6, v - sin(d) * 18), 2.4, 2.2, PALE)
        disc(a, BRASS, el[0], el[1], 8); disc(a, BRASS, sh[0], sh[1], 11); disc(a, DARK, sh[0], sh[1], 5)
        # the block: a slab of press steel with teeth
        a.p(ink, u - 27, v - 19, u + 27, v - 19, u + 29, v + 21, u - 29, v + 21); slab(a, STEEL, u - 25, v - 17, u + 25, v - 17, u + 27, v + 11, u - 27, v + 11, rivets=((u - 20, v - 12), (u + 17, v - 12), (u - 21, v + 5), (u + 18, v + 5)))
        slab(a, RUST, u - 14, v - 17, u + 14, v - 17, u + 10, v - 6, u - 10, v - 6)
        for k in range(9): a.p(BRASS[2] if k % 2 else ink, u - 26 + k * 6, v - 2, u - 20 + k * 6, v - 2, u - 23 + k * 6, v + 4, u - 29 + k * 6, v + 4)
        a.r(DARK[1], u - 27, v + 11, 55, 4)
        for k in range(7): a.p(PALE[1], u - 27 + k * 8, v + 14, u - 20 + k * 8, v + 14, u - 23 + k * 8, v + 20); a.l(PALE[3], u - 27 + k * 8, v + 14, u - 24 + k * 8, v + 19)
        if pose == 'wind': a.r(HOT[2 if i % 2 else 3], u - 24, v + 11, 49, 2)
    rusty(im, 23, 110); im = outline(im); a = Pen(im, a.x, a.y)
    if only is None:
        glow(im, a.x + 9, a.y - 28, 24, HOT[2], 38 if pose != 'wind' else 66)
        if pose == 'wind': glow(im, a.x + 16, a.y - 77, 12, RED[2], 80)
        if pose in ('recover', 'idle'): q = Pen(im, a.x, a.y); [q.r('#a7a0a066', -30 + (k * 5 + i * 2) % 9 - i, -96 - i * 3 - k * 6, 5 + k * 2, 4) for k in range(3 if pose == 'recover' else 1)]
        if pose == 'hit': a.l(HOT[3], -14, -50, -6, -40, -12, -34, -4, -26)
    im.paste((0, 0, 0, 0), (0, Y + 1, W, H))
    return im


# ================================================================== turret
def turret(part, ang=0, state=0, only=None):
    """`base`: bolted below (floor); `gun`: the turning head at an angle (degrees, clockwise from ahead)."""
    W = H = 84; X = Y = 42
    im = canvas(W, H); p = Pen(im, X, Y)
    if part == 'base':
        slab(p, DARK, -17, 11, 17, 11, 19, 15, -19, 15); p.r(ink, -19, 14, 39, 2)
        for x in (-14, 11): p.r(BRASS[1], x, 12, 4, 2); p.r(BRASS[3], x, 12, 1, 1)
        slab(p, STEEL, -11, 1, 11, 1, 14, 11, -14, 11, rivets=((-9, 7), (8, 7))); p.r(HOT[1], -3, 7, 7, 2); p.r(HOT[2], -2, 7, 3, 1)
        rusty(im, 3, 16)
        return outline(im)
    k = 3 if state == 2 else 0  # the kick
    slab(p, STEEL, -13, -7, -3, -11, 7, -8, 10, 0, 7, 8, -3, 11, -13, 7, -15, 0, rivets=((-10, -5), (-10, 4)))
    slab(p, PALE, -4, -9, 6, -7, 8, 0, 2, 0, -4, -3)
    disc(p, DARK, 0, 0, 6); e = AT if state == 0 else RED if state == 1 else HOT
    p.draw.ellipse([X - 3, Y - 3, X + 3, Y + 3], e[2]); p.r(e[3], -2, -2, 2, 2)
    for y in (-5, 2): p.r(ink, 7 - k, y - 1, 15, 5); p.r(PALE[1], 7 - k, y, 13, 3); p.r(PALE[3], 7 - k, y, 13, 1)
    p.r(AT[2 if state else 1], 9 - k, -1, 9, 2); p.r(ink, 18 - k, -7, 5, 14); p.r(STEEL[2], 19 - k, -6, 3, 12); p.r(AT[3 if state else 2], 21 - k, -2, 2, 4)
    im = outline(im)
    if state: glow(im, X + 23, Y, 7 if state == 1 else 12, AT[2], 120)
    return im.rotate(-ang, center=(X, Y)) if ang else im


# ================================================================== sheets
SPEC = {
    'atFlyer': (flyer, (104, 92, 50, 62), [('idle', [8] * 4, 1), ('fly', [5] * 4, 1), ('fight', [5] * 4, 1), ('detect', [5, 5, 5, 5], 0), ('wind', [10, 11, 11, 10], 0), ('fire', [3, 4], 0), ('recover', [10, 12, 22], 0), ('hit', [3, 4], 0)], ('armF', 'torso', 'head', 'armB')),
    'atShield': (bearer, (176, 132, 76, 124), [('idle', [14] * 4, 1), ('walk', [7] * 8, 1), ('detect', [6, 6, 8], 0), ('guard', [12] * 4, 1), ('guardWalk', [7] * 8, 1), ('turn', [4, 4, 4], 0), ('wind', [7, 7, 7, 7, 6], 0), ('strike', [2, 3, 3], 0), ('recover', [8, 9, 9, 9, 9], 0), ('hit', [3, 4, 4], 0)], ('armF', 'legF', 'legB', 'torso', 'head', 'armB')),
    'atCrusher': (crusher, (240, 206, 92, 198), [('idle', [14] * 4, 1), ('walk', [8] * 8, 1), ('detect', [6, 6, 8], 0), ('turn', [8, 8], 0), ('wind', [8, 8, 9, 9, 9, 9], 0), ('strike', [2, 2, 4], 0), ('recover', [18, 18, 14, 12, 10, 10], 0), ('hit', [3, 4], 0)], ('armF', 'legF', 'legB', 'torso', 'head', 'armB')),
}


def write(name, images, size, anchor, clips, parts, cols=10):
    W, H = size
    sheet = canvas(W * cols, H * ceil(len(images) / cols))
    for i, im in enumerate(images): sheet.paste(im, (W * (i % cols), H * (i // cols)))
    q = sheet.quantize(255, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    q.save(OUT / (name + '.png'), optimize=True)
    return dict(src=name + '.png', w=W, h=H, cols=cols, anchor=list(anchor), clips=clips, parts=parts)


def cut(images, im, X, Y):
    x0, y0, x1, y1 = im.getbbox(); images.append(im)
    return dict(cel=len(images) - 1, box=[x0 - X, y0 - Y, x1 - X, y1 - Y])


def main():
    data, review = {}, []
    for name, (draw, (W, H, X, Y), clips, parts) in SPEC.items():
        images, out = [], {}
        for key, ticks, loop in clips:
            ids = []
            for i in range(len(ticks)): ids.append(len(images)); images.append(draw(key, i / (len(ticks) if loop else max(1, len(ticks) - 1)), i))
            out[key] = dict(frames=ids, ticks=ticks, loop=bool(loop)); review.append([images[k] for k in ids])
        if name == 'atShield':
            ids = []
            for i in range(4): ids.append(len(images)); images.append(energy(i))
            out['shield'] = dict(frames=ids, ticks=[4] * 4, loop=True)
            out['shieldHit'] = dict(frames=[len(images)], ticks=[1], loop=False); images.append(energy(0, True)); review.append(images[ids[0]:])
        cuts = {p: cut(images, draw('hit', 0, 0, p), X, Y) for p in parts}
        review.append([images[c['cel']] for c in cuts.values()])
        data[name] = write(name, images, (W, H), (X, Y), out, cuts)
    images, out = [turret('base')], dict(base=dict(frames=[0], ticks=[1], loop=False))
    for s, key in enumerate(('gun', 'aim', 'fire')):
        ids = []
        for a in range(36): ids.append(len(images)); images.append(turret('gun', a * 10, s))
        out[key] = dict(frames=ids, ticks=[1] * 36, loop=False)
    review.append([images[k] for k in (0, 1, 4, 10, 37, 73)])
    # the parts are placed from the feet, like those of the others: the turret's middle is 15 above them
    data['atTurret'] = write('atTurret', images + [], (84, 84), (42, 42), out, {})
    g, b = turret('gun'), turret('base')
    cuts = {'head': cut(images, g, 42, 57), 'torso': cut(images, b, 42, 57)}
    data['atTurret'] = write('atTurret', images, (84, 84), (42, 42), out, cuts)
    (OUT / 'robots.json').write_text(json.dumps(data, separators=(',', ':')) + '\n')
    if len(sys.argv) > 1:
        S = 2; w = max(sum(im.width for im in r) for r in review); h = sum(r[0].height for r in review)
        o = Image.new('RGBA', (w, h), '#4a4048'); y = 0
        for r in review:
            x = 0
            for im in r: o.alpha_composite(im, (x, y)); x += im.width
            y += r[0].height
        o.resize((w * S, h * S), Image.Resampling.NEAREST).save(sys.argv[1])
        print(o.size)
    for k, v in data.items(): print(k, v['w'], v['h'], (OUT / v['src']).stat().st_size)


main()
