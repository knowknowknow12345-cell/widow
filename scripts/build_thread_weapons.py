"""Thread spear and thread gun (MEMORIES·무기 확장): sprites, straight effects, icons. All drawn here, pixel by pixel.

    python3 scripts/build_thread_weapons.py

Colours are the seven of the thread sword (build_thread_sword.py), so the three belong together.
Outputs
  assets/weapons/thread_spear/{butt,shaft,tip}.png + effects/<fx>/NN.png   (the shaft is one period of the braid: the
      renderer repeats it, so a longer spear has more thread, never stretched pixels)
  assets/weapons/thread_gun/gun.png + effects/{gunFlash,gunLine}/NN.png
  assets/weapons/weapons.json       sizes and pivots
  assets/weapons/icons/<id>.png     28x28 (sword, spear, needle, gun, bind, charge)
  screenshots/thread-weapons-sheet.png
"""
import json, math, os, random
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, 'assets/weapons')
O, D, M, P, H, L, X = (91, 14, 74), (136, 25, 95), (188, 42, 123), (230, 65, 152), (246, 109, 185), (250, 170, 218), (253, 244, 250)
# effects: hotter pink of the sword slashes
FX_EDGE, FX_PINK, FX_SOFT = (176, 20, 104), (240, 28, 142), (252, 190, 228)


class Art:
    def __init__(s, w, h): s.w, s.h = w, h; s.im = Image.new('RGBA', (w, h)); s.px = s.im.load()
    def dot(s, x, y, c, a=255):
        x, y = int(x), int(y)
        if 0 <= x < s.w and 0 <= y < s.h: s.px[x, y] = (*c, a)
    def outline(s, c=O):
        src = s.im.copy().load()
        for y in range(s.h):
            for x in range(s.w):
                if src[x, y][3]: continue
                if any(0 <= x + i < s.w and 0 <= y + j < s.h and src[x + i, y + j][3] and src[x + i, y + j][:3] != c for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))): s.dot(x, y, c)
    def save(s, *p):
        path = os.path.join(W, *p); os.makedirs(os.path.dirname(path), exist_ok=True); s.im.save(path, optimize=True)


PERIOD = 14


def braid(a, x0, x1, cy, amp, phase=0.0):
    """Two threads wound round each other: the one in front is light, white where they cross."""
    for x in range(x0, x1):
        t = (x + phase) / PERIOD * math.pi * 2
        y1, y2 = cy + math.sin(t) * amp, cy - math.sin(t) * amp
        front = math.cos(t) > 0
        for y, lit in ((y1, not front), (y2, front)):
            a.dot(x, round(y), P if not lit else H)
        for y, lit in ((y1, front), (y2, not front)):
            if lit: a.dot(x, round(y), L)
        if abs(math.sin(t)) < 0.35: a.dot(x, round(cy), X)
        elif abs(y1 - y2) > 1.4:
            for y in range(math.ceil(min(y1, y2)) + 1, math.floor(max(y1, y2))): a.dot(x, y, D)


def spear():
    h, cy = 17, 8
    shaft = Art(PERIOD, h); braid(shaft, 0, PERIOD, cy, 1.6)
    wide = Art(PERIOD * 3, h); braid(wide, 0, PERIOD * 3, cy, 1.6); wide.outline()
    shaft.im = wide.im.crop((PERIOD, 0, PERIOD * 2, h)); shaft.save('thread_spear', 'shaft.png')
    # butt: the threads end in a small knot
    b = Art(12, h)
    braid(b, 5, 12, cy, 1.6, PERIOD - 12)
    for x, y, c in [(2, 8, X), (3, 7, L), (3, 9, H), (3, 8, X), (4, 8, L), (1, 8, H), (2, 7, H), (2, 9, P), (4, 7, P), (4, 9, P)]: b.dot(x, y, c)
    b.outline(); b.save('thread_spear', 'butt.png')
    # tip: threads gather into a narrow leaf with a white core; two short loose ends where they are bound
    t = Art(34, h)
    braid(t, 0, 7, cy, 1.6)
    for i, hw in enumerate([1, 2, 3, 3.4, 3.4, 3.2, 3, 2.8, 2.6, 2.4, 2.2, 2, 1.8, 1.6, 1.4, 1.2, 1, 0.8, 0.6, 0.4, 0.2, 0, 0, 0, 0]):
        x = 8 + i
        for y in range(-4, 5):
            if abs(y) > hw + 0.01: continue
            e = hw - abs(y)
            c = X if abs(y) < 0.6 and i > 1 else L if y < 0 and e >= 1 else H if e >= 1 else P if y > 0 else H
            if i in (4, 5, 9, 10) and abs(y) == 2: c = M
            t.dot(x, cy + y, c)
    for x in range(26, 33): t.dot(x, cy, X)
    for sx in (-1, 1): # bound ends
        for x, y, c in [(7, 2, H), (6, 3, P), (5, 4, H), (4, 5, L), (3, 5, P), (2, 4, M)]: t.dot(x, cy + sx * y, c)
    t.outline(); t.save('thread_spear', 'tip.png')
    return {'h': h, 'cy': cy, 'butt': 12, 'shaft': PERIOD, 'tip': 34}


def gun():
    """A pistol wound out of thread; the barrel is a braid with a white core. Pivot = middle of the grip (hand)."""
    a = Art(34, 22)
    cy = 6
    for y in range(3, 10): # body of the slide, layers of thread
        for x in range(5, 29): a.dot(x, y, [H, L, P, M, P, M, D][y - 3])
    for x in range(5, 29):
        k = (x * 1.0 / 5) % 2
        if (x + 1) % 5 == 0:
            for y in range(3, 10): a.dot(x - (y - 3) // 3, y, [L, X, H, H, P, P, M][y - 3])
    for x in range(12, 31): a.dot(x, cy - 1, X if x % 5 != 3 else L) # core of light along the barrel
    for x in (29, 30): # muzzle ring
        for y in range(4, 9): a.dot(x, y, L if x == 30 else P)
    a.dot(30, 6, D); a.dot(31, 6, X)
    a.dot(7, 2, L); a.dot(8, 2, H); a.dot(27, 2, L) # sights
    for i in range(10): # grip, leaning back, wound round and round
        y = 10 + i
        for x in range(6 - i // 3, 12 - i // 3): a.dot(x, y, L if (x + y * 2) % 5 == 0 else X if (x + y * 2) % 10 == 1 else P if (x + y) % 2 else M)
    for x, y in [(12, 10), (13, 11), (14, 12), (14, 13), (13, 14), (12, 14), (11, 14)]: a.dot(x, y, H) # trigger guard
    a.dot(12, 11, L); a.dot(12, 12, L)
    for x, y, c in [(3, 5, H), (2, 4, P), (1, 4, L), (3, 19, H), (2, 20, L), (1, 20, P)]: a.dot(x, y, c) # loose ends
    a.outline(); a.save('thread_gun', 'gun.png')
    return {'w': a.w, 'h': a.h, 'pivot': [8, 11], 'muzzle': [31, 6]}


def thrust(name, length, height, frames, power):
    """A straight stab: shoots out within two frames, white at the tip, gone at once. The right edge is the tip."""
    rnd = random.Random(name)
    cy = height // 2
    streaks = [(rnd.uniform(-0.42, 0.42), rnd.uniform(0.1, 0.8), rnd.uniform(0.12, 0.4)) for _ in range(6 + power * 5)]
    for f in range(frames):
        a = Art(length, height)
        out = min(1, 0.9 + 0.1 * f)                       # how far it got
        life = max(0, (f - 1) / (frames - 1))               # 0 fresh .. 1 gone
        tail = 0.18 + 0.72 * life ** 0.8                    # the near end lets go first
        hw = (height * (0.135 + 0.035 * power)) * (1 - life) ** 0.8
        x1 = int(length * out)
        for x in range(int(length * tail * out), x1):
            u = max(0.0, (x - length * tail * out) / max(1, x1 - length * tail * out))
            w = hw * (u ** 0.7) * min(1, (1 - u) * 6 + 0.12) # needle shape: widest just behind the tip
            for y in range(-math.ceil(w), math.ceil(w) + 1):
                e = abs(y) / max(0.5, w)
                if e > 1: continue
                if e < 0.42 - life * 0.3 and u > 0.25: c = X
                elif e < 0.7: c = FX_SOFT if u > 0.4 and life < 0.6 else FX_PINK
                else: c = FX_PINK if life < 0.5 else FX_EDGE
                a.dot(x, cy + y, c, 255 if life < 0.45 else int(255 * (1 - (life - 0.45) * 1.3)))
        for sy, at, ln in streaks:                          # loose threads flying along
            s = at + 0.24 * life + 0.1
            x0, x2 = length * s * out, length * min(1, s + ln * (1 - life)) * out
            y = cy + sy * height * (0.55 + 0.45 * life)
            for x in range(int(x0), int(x2)):
                wob = math.sin(x * 0.22 + at * 20) * 0.9
                a.dot(x, round(y + wob), FX_PINK if x % 7 else L, int(230 * (1 - life)))
        if power == 3:                                      # charged: threads spiral in on the shaft
            for k in (0, math.pi):
                for x in range(int(length * tail * out), x1 - 14):
                    y = cy + math.sin(x * 0.16 + k - f * 0.9) * height * 0.4 * (1 - life)
                    if (x + f) % 9 < 6 - life * 6: a.dot(x, round(y), H if x % 3 else X, int(240 * (1 - life)))
        r = [0, 5, 7, 5, 3, 1][f] if f < 6 else 0           # flash on the tip
        r = int(r * (0.7 + 0.35 * power))
        tx = x1 - 2 - r // 3
        for i in range(-r, r + 1):
            for x, y in ((tx + i, cy), (tx, cy + i // 2)): a.dot(x, y, X)
            if abs(i) < r * 0.6: a.dot(tx + i, cy - 1, L); a.dot(tx + i, cy + 1, L)
        a.save('thread_spear', 'effects', name, f'{f + 1:02d}.png')
    return {'w': length, 'h': height}


def shot():
    n, length, h = 6, 340, 9
    for f in range(n):
        a = Art(length, h); k = f / (n - 1)
        for x in range(length):
            if f >= 2 and (x * 7 + f * 31) % 17 < (f - 1) * 4: continue      # breaks up as it dies
            al = int(255 * (1 - k * 0.75) * (1 - 0.35 * x / length))
            a.dot(x, 4, X if f < 3 else L, al)
            if f < 3: a.dot(x, 3, FX_SOFT if f == 0 else FX_PINK, al); a.dot(x, 5, FX_SOFT if f == 0 else FX_PINK, al)
            if f == 0: a.dot(x, 2, FX_PINK, al // 2); a.dot(x, 6, FX_PINK, al // 2)
            if f in (1, 2) and x % 23 < 9: a.dot(x, 4 + round(math.sin(x * 0.4 + f) * 2.6), H, al)
        a.save('thread_gun', 'effects', 'gunLine', f'{f + 1:02d}.png')
    size = 41; c = 20
    for f in range(n):
        a = Art(size, size); r = [15, 19, 15, 10, 6, 3][f]
        for y in range(size):
            for x in range(size):
                dx, dy = x - c + 2, y - c
                ang, d = math.atan2(dy, dx), math.hypot(dx, dy)
                spike = max(abs(math.cos(ang)) ** 14 * (1 if dx > 0 else 0.35), abs(math.sin(ang)) ** 20 * 0.6, abs(math.sin(ang * 2)) ** 26 * 0.5 * (1 if dx > 0 else 0.5))
                lim = r * (0.28 + 0.72 * spike)
                if d < lim: a.dot(x, y, X if d < lim * 0.55 else FX_SOFT if d < lim * 0.78 else FX_PINK, 255 if f < 4 else 180)
        a.save('thread_gun', 'effects', 'gunFlash', f'{f + 1:02d}.png')
    return {'gunLine': {'w': length, 'h': h}, 'gunFlash': {'w': size, 'h': size}}


def compose_spear(m, fwd):
    im = Image.new('RGBA', (fwd, m['h']))
    im.alpha_composite(Image.open(os.path.join(W, 'thread_spear/butt.png')), (0, 0))
    sh = Image.open(os.path.join(W, 'thread_spear/shaft.png')); x = m['butt']
    end = fwd - m['tip']
    while x < end: im.alpha_composite(sh.crop((0, 0, min(m['shaft'], end - x), m['h'])), (x, 0)); x += m['shaft']
    im.alpha_composite(Image.open(os.path.join(W, 'thread_spear/tip.png')), (end, 0))
    return im


def icon(name, im, ang, scale=1.0, shift=(0, 0)):
    """28x28, the weapon laid on the diagonal; every pixel sampled once (no blending)."""
    out = Image.new('RGBA', (28, 28)); s, o = im.load(), out.load()
    c, n = math.cos(math.radians(ang)), math.sin(math.radians(ang))
    for y in range(28):
        for x in range(28):
            dx, dy = (x - 13.5 - shift[0]) / scale, (y - 13.5 - shift[1]) / scale
            u, v = dx * c + dy * n + im.width / 2, -dx * n + dy * c + im.height / 2
            if 0 <= u < im.width and 0 <= v < im.height and s[int(u), int(v)][3] > 100: o[x, y] = (*s[int(u), int(v)][:3], 255)
    os.makedirs(os.path.join(W, 'icons'), exist_ok=True); out.save(os.path.join(W, 'icons', f'{name}.png'), optimize=True)
    return out


def main():
    meta = {'spear': spear(), 'gun': gun()}
    # lengths = reach of the attacks in world px (AttackData hitboxes x 1.5); shorter ones cut off the near end
    meta['fx'] = {'thrust1': thrust('thrust1', 144, 31, 8, 1), 'thrust2': thrust('thrust2', 162, 37, 9, 2), 'thrustCharge': thrust('thrustCharge', 246, 43, 12, 3), **shot()}
    json.dump(meta, open(os.path.join(W, 'weapons.json'), 'w'), indent=1)
    sword = Image.open(os.path.join(W, 'thread_sword.png')).convert('RGBA')
    icons = [icon('sword', sword.crop((0, 0, 77, 26)), -45, 0.5)]
    sp = compose_spear(meta['spear'], 74); icons.append(icon('spear', sp, -45, 0.52))
    g = Image.open(os.path.join(W, 'thread_gun/gun.png')); icons.append(icon('gun', g, 0, 0.86))
    n = Art(30, 7)
    for x in range(30):
        n.dot(x, 3, X if x > 14 else L)
        if 3 < x < 20: n.dot(x, 2, H); n.dot(x, 4, P)
    for x, y in [(0, 2), (1, 1), (2, 1), (3, 2), (0, 4), (1, 5), (2, 5), (3, 4)]: n.dot(x, y, H)
    n.outline(); icons.append(icon('needle', n.im, -45, 0.95))
    b = Art(22, 22)
    for y in range(22):
        for x in range(22):
            d = math.hypot(x - 10.5, y - 10.5)
            if d < 9: b.dot(x, y, X if (x - y) % 7 == 0 and d < 7 else L if (x + y) % 6 == 0 else H if (x - y) % 7 < 3 else P if d < 7 else M)
    b.outline(); icons.append(icon('bind', b.im, 0, 1))
    ch = Art(28, 28) # charged melee: threads drawn in on a white star, a blade out of it
    for k in range(3):
        for i in range(46):
            t = i / 46; an = k * 2.094 + t * 3.6; r = 13 * (1 - t) + 2
            ch.dot(13.5 + math.cos(an) * r, 13.5 + math.sin(an) * r, [P, H, L][min(2, int(t * 3))])
    for i in range(-9, 10):
        ch.dot(13 + i, 13, X); ch.dot(13, 13 + i, X)
        if abs(i) < 5: ch.dot(13 + i, 12, L); ch.dot(13 + i, 14, L); ch.dot(12, 13 + i, L); ch.dot(14, 13 + i, L)
        if abs(i) < 4: ch.dot(13 + i, 13 + i, X); ch.dot(13 + i, 13 - i, X)
    ch.outline(); ch.save('icons', 'charge.png'); icons.append(ch.im)
    # ---- sheet
    k = 4; sheet = Image.new('RGBA', (1060, 1240), (34, 26, 50, 255)); y = 8
    def put(im, x, yy, s=k): sheet.alpha_composite(im.resize((im.width * s, im.height * s), Image.NEAREST), (x, yy))
    put(sword, 8, y); put(compose_spear(meta['spear'], 126), 400, y); y += 112
    put(g, 8, y, 8)
    for i, ic in enumerate(icons): put(ic, 300 + i * 124, y)
    y += 190
    for name, s in (('thrust1', 1), ('thrust2', 1), ('thrustCharge', 1)):
        d = os.path.join(W, 'thread_spear/effects', name); x = 8
        for i, fn in enumerate(sorted(os.listdir(d))):
            im = Image.open(os.path.join(d, fn))
            if x + im.width * 2 > 1056: x = 8; y += im.height * 2 + 4
            put(im, x, y, 2); x += im.width * 2 + 6
        y += im.height * 2 + 8
    for name in ('gunFlash', 'gunLine'):
        d = os.path.join(W, 'thread_gun/effects', name); x = 8
        for i, fn in enumerate(sorted(os.listdir(d))):
            im = Image.open(os.path.join(d, fn))
            if name == 'gunLine': put(im, 8, y, 3); y += im.height * 3 + 2
            else: put(im, x, y, 3); x += im.width * 3 + 6
        y += 128 if name == 'gunFlash' else 0
    os.makedirs(os.path.join(ROOT, 'screenshots'), exist_ok=True); sheet.crop((0, 0, 1060, min(1240, y + 8))).save(os.path.join(ROOT, 'screenshots/thread-weapons-sheet.png'))


if __name__ == '__main__': main()
