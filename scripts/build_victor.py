"""Victor Cross, the boss of STAGE 02: combat cels posed from the parts of the supplied pixel figure.

    python3 scripts/build_victor_parts.py             cuts the figure into its 19 parts (only when the cuts change)
    python3 scripts/build_victor.py [preview.png [clip,clip [all [scale]]]]     (Python 3 + Pillow + numpy)

Nothing is drawn here: the 19 PNG parts of assets/characters/victor/ hang on the joints of rig/rig_config.json
(Pelvis -> Torso -> Neck -> Head / arms / coat tails, Pelvis -> legs). A pose names the hip, the lean, where the hands and
the soles are and how the coat blows; the elbows and knees follow (ik), each part turns round its own joint, and the
result is brought to game pixels by majority (nearest samples, no blending), so only the colours of the picture remain.
Facing right. Writes assets/characters/stage02/victor.png + victor.json (trimmed frames and clips; origin = middle of
the soles) and assets/characters/victor/animations/joints.json (the joint angles of every frame).
"""
from math import cos, sin, pi, radians, hypot, atan2, acos, degrees
from multiprocessing import Pool
from pathlib import Path
import json, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

CHAR = Path(__file__).resolve().parents[1] / 'assets' / 'characters'
OUT, SRC = CHAR / 'stage02', CHAR / 'victor'
W, H, OX, OY, SS = 260, 230, 130, 190, 6

RIG = json.loads((SRC / 'rig/rig_config.json').read_text())
PARTS = {p['name']: p for p in json.loads((SRC / 'rig/parts.json').read_text())['parts']}
K = RIG['scale']                                        # game px per px of the picture
HIP = RIG['reference']['hip']
J = {j[0]: tuple(j[2:4]) for j in RIG['joints']}
g = lambda p: ((p[0] - HIP[0]) * K, (p[1] - HIP[1]) * K)  # a point of the picture, in game px from the hip


def load():
    """Every part (and the heads with another mouth) in the colours of one small palette."""
    ims = {n: Image.open(SRC / p['file']).convert('RGBA') for n, p in PARTS.items()}
    for m in ('grit', 'grin', 'talk', 'surprise'): ims['head_' + m] = Image.open(SRC / f'parts/head_{m}.png').convert('RGBA')
    arr = {n: np.asarray(im) for n, im in ims.items()}
    px = np.concatenate([a[a[..., 3] >= 128][:, :3] for a in arr.values()])
    # small bright things (rings, lenses, handkerchief, teeth) count as much as the big plain surfaces
    keys, n = np.unique(px >> 3, axis=0, return_counts=True)
    pts, w = keys.astype(float) * 8 + 4, np.sqrt(n) * (1 + (keys.max(1) - keys.min(1)) / 12)
    pts, w = pts[n > 6], w[n > 6]
    c = [pts[w.argmax()]]
    for _ in range(43):                                 # spread the first guesses, then settle
        d = np.min([((pts - q) ** 2).sum(1) for q in c], 0); c.append(pts[(d * w).argmax()])
    c = np.array(c)
    for _ in range(24):
        near = ((pts[:, None] - c[None]) ** 2).sum(-1).argmin(1)
        c = np.array([np.average(pts[near == i], axis=0, weights=w[near == i]) if (near == i).any() else c[i] for i in range(len(c))])
    c = np.rint(c).astype(int)
    c = c[c.sum(1).argsort()]                           # 1 = the ink
    extra = [(255, 79, 168), (255, 211, 234), (255, 122, 53), (243, 239, 228)]
    rgb = np.concatenate([c, extra]).clip(0, 255).astype(np.uint8)
    out = {}
    for name, a in arr.items():
        flat = a[..., :3].reshape(-1, 3).astype(int)
        u, inv = np.unique(flat, axis=0, return_inverse=True)
        idx = (((u[:, None] - c[None]) ** 2).sum(-1).argmin(1) + 1)[inv.reshape(-1)].reshape(a.shape[:2])
        im = Image.fromarray(np.where(a[..., 3] >= 128, idx, 0).astype(np.uint8))
        if name == 'head':                              # his smile is a line of 4 px: thick enough to live through the reduction
            left, top = PARTS['head']['bounds'][:2]
            box = (584 - left, 220 - top, 640 - left, 236 - top)
            d = np.asarray(im.crop(box)); line = Image.fromarray(np.where(c[d.clip(1) - 1].sum(-1) < 230, 255, 0).astype(np.uint8)).filter(ImageFilter.MaxFilter(7))
            im.paste(1, box, line)
        out[name] = im
    return out, rgb


ART, RGB = load()
CUT0, CUT1, EMBER, CIG = (len(RGB) - 3 + i for i in range(4))
DARK = np.concatenate([[False], RGB.sum(1) < 200])
# what must not drown when 11 x 11 px of the picture become one: gold, gems, lens glints, teeth
SMALL = np.concatenate([[1.0], np.where((RGB.max(1).astype(int) - RGB.min(1) > 120) & (RGB.max(1) > 150), 1.35, 1.0)])


class Frame:
    """Local coordinates: x forward, y down, turned by `a` degrees (clockwise) around the origin."""
    def __init__(self, x, y, a=0.0): self.x, self.y, self.c, self.s, self.a = x, y, cos(radians(a)), sin(radians(a)), a
    def __call__(self, x, y): return (self.x + x * self.c - y * self.s, self.y + x * self.s + y * self.c)


def ik(a, b, l1, l2, bend):
    """Middle joint between a and b; b is pulled in when it is out of reach."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    d = hypot(dx, dy) or 1e-6
    m = (l1 + l2) * .9995
    if d > m: b = (a[0] + dx * m / d, a[1] + dy * m / d); dx, dy, d = b[0] - a[0], b[1] - a[1], m
    k = max(-1, min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))
    t = atan2(dy, dx) + bend * acos(k)
    return (a[0] + l1 * cos(t), a[1] + l1 * sin(t)), b


def turn_of(a, b, pa, pb):
    """How far the part drawn from pa to pb has turned when it reaches from a to b."""
    r = degrees(atan2(b[1] - a[1], b[0] - a[0]) - atan2(pb[1] - pa[1], pb[0] - pa[0]))
    return (r + 180) % 360 - 180


PALM = {'r': (305, 840), 'l': (825, 840)}               # the middle of the hands
ANKLE = {'r': g(J['RightFoot']), 'l': g(J['LeftFoot'])}
SOLE = (1370 - HIP[1]) * K
HIP_Y = -SOLE

BASE = dict(
    hip=(5, HIP_Y), lean=0, head=0,
    near=tuple((a - b) * K for a, b in zip(PALM['r'], J['RightUpperArm'])), far=tuple((a - b) * K for a, b in zip(PALM['l'], J['LeftUpperArm'])),
    bendN=1, bendF=1,                                   # hands from the shoulders; which way the elbows go
    fn=(5 + ANKLE['r'][0], 0), ff=(5 + ANKLE['l'][0], 0), an=0, af=0,  # soles (under the ankles); foot angles
    kn=-1, kf=-1,                                       # knees forward
    hn='fist', hf='fist', mood='neutral', rot=0,        # rot: the whole body around the hip
    sway=0, fly=0, coat=1, dy=0,
    chest=0,                                            # px the chest and shoulders rise with a breath
)


def joints(p):
    """Where every joint is and how far each bone has turned from the picture: name -> (x, y, degrees)."""
    p = {**BASE, **p}
    hx, hy, rot, lean = p['hip'][0], p['hip'][1] + p['dy'], p['rot'], p['lean']
    R, P = Frame(hx, hy, rot), Frame(hx, hy, rot + lean * .55)
    T = Frame(*Frame(hx, hy, rot + lean)(0, -p['chest']), rot + lean)
    out = {'Pelvis': (hx, hy, P.a), 'Torso': (*T(*g(J['Torso'])), T.a)}
    for side, S, foot, ang, bend in (('r', 'Right', p['fn'], p['an'], p['kn']), ('l', 'Left', p['ff'], p['af'], p['kf'])):
        hip, knee, ank = g(J[S + 'Thigh']), g(J[S + 'Shin']), g(J[S + 'Foot'])
        a = R(*hip)
        q = (foot[0], foot[1] - (SOLE - ank[1]))        # the ankle over the sole, swung about the ball of the foot
        q = (q[0] + 9 * (1 - cos(radians(ang))) , q[1] - 9 * sin(radians(max(0, ang))) * .62 - 7 * sin(radians(max(0, -ang))))
        if rot: q = R(q[0] - hx, q[1] - hy)
        k, q = ik(a, q, hypot(knee[0] - hip[0], knee[1] - hip[1]), hypot(ank[0] - knee[0], ank[1] - knee[1]), bend)
        out[S + 'Thigh'] = (*a, turn_of(a, k, hip, knee)); out[S + 'Shin'] = (*k, turn_of(k, q, knee, ank)); out[S + 'Foot'] = (*q, ang + rot)
    turned = Frame(0, 0, rot)
    for side, S, to, bend, kind, ang in (('r', 'Right', p['near'], p['bendN'], p['hn'], p.get('angN')), ('l', 'Left', p['far'], p['bendF'], p['hf'], p.get('angF'))):
        sh, el, wr, palm = g(J[S + 'UpperArm']), g(J[S + 'Forearm']), g(J[S + 'Hand']), g(PALM[side])
        a, d = T(*sh), turned(*to)
        e, h = ik(a, (a[0] + d[0], a[1] + d[1]), hypot(el[0] - sh[0], el[1] - sh[1]), hypot(palm[0] - el[0], palm[1] - el[1]), bend)
        f = turn_of(e, h, el, palm)
        F = Frame(*e, f); w = F(wr[0] - el[0], wr[1] - el[1])
        out[S + 'UpperArm'] = (*a, turn_of(a, e, sh, el)); out[S + 'Forearm'] = (*e, f)
        bent = 0
        if ang is not None:                             # the wrist gives a little towards the wanted direction
            bent = max(-32, min(32, (ang - degrees(atan2(h[1] - e[1], h[0] - e[0])) + 180) % 360 - 180))
        out[S + 'Hand'] = (*w, f + bent)
    a = rot + lean * .7
    n = T(*g(J['Neck'])); N = Frame(*n, a)
    d = g(J['Head']); d0 = g(J['Neck'])
    out['Neck'] = (*n, a); out['Head'] = (*N(d[0] - d0[0], d[1] - d0[1]), rot + lean * .4 + p['head'])
    # the coat hangs from the waist: pulled down against the lean, blown back by `sway`, up by `fly`, pushed by the thighs
    blow = (rot + lean) * .4 + p['sway'] * 1.25 + p['fly'] * .95
    tn, tf = out['RightThigh'][2] - rot, out['LeftThigh'][2] - rot
    for name, part, legs in (('RightCoatTail', 1.0, tn * .55 if tn > 0 else tn * .4), ('LeftCoatTail', .7, tf * .3 if tf > 0 else tf * .75), ('CoatBack', .85, max(tn, tf, 0) * .35 + min(tf, 0) * .3)):
        out[name] = (*T(*g(J[name])), max(-70, min(112, blow * part + legs)))
    return out


COAT = ('coat_back', 'coat_tail_r', 'coat_tail_l')
ARMS = ('upper_arm_', 'forearm_', 'hand_')
MOOD = {'grit': 'head_grit', 'grin': 'head_grin', 'talk': 'head_talk', 'surprise': 'head_surprise', 'out': 'head_talk'}


def paint(at, p):
    """The parts from back to front on a canvas of SS x SS samples per game pixel."""
    im = Image.new('L', (W * SS, H * SS))
    order = [l[0] for l in RIG['layers']]
    if p['hn'] == 'pocket':                             # the hand is inside the coat
        order.remove('hand_r'); order.insert(order.index('coat_tail_r'), 'hand_r')
    for name in order:
        if name in COAT and not p['coat'] and not name.endswith('l'): continue
        if name.startswith(ARMS) and not p.get('arms', True): continue
        part = PARTS[name]
        art = ART[MOOD.get(p['mood'], 'head') if name == 'head' else name]
        x, y, a = at[part['bone']]
        jx, jy = J[part['bone']]
        c, s = cos(radians(a)) / (K * SS), sin(radians(a)) / (K * SS)
        # canvas sample -> px of the part (nearest)
        ox, oy = (x + OX) * SS, (y + OY) * SS
        bx, by = jx - part['bounds'][0], jy - part['bounds'][1]
        layer = art.transform(im.size, Image.Transform.AFFINE, (c, s, bx - c * ox - s * oy, -s, c, by + s * ox - c * oy), Image.Resampling.NEAREST)
        im.paste(layer, mask=layer.point(lambda v: 255 if v else 0))
        if p['hf'] == 'cig' and name == 'hand_l':       # the cigarette between his fingers (before the fight only)
            f, d = Frame(x, y, a), ImageDraw.Draw(im)
            q = [((u + OX) * SS, (v + OY) * SS) for u, v in (f(-2.2, 14.2), f(-8.2, 17.4))]
            d.line(q, CIG, width=round(1.7 * SS)); e = q[1]; d.ellipse((e[0] - SS, e[1] - SS, e[0] + SS, e[1] + SS), EMBER)
    return im


def pixels(im):
    """Majority of every SS x SS block; a block is empty when more than half of it is."""
    a = np.asarray(im).reshape(H, SS, W, SS).transpose(0, 2, 1, 3).reshape(H, W, SS * SS)
    votes = np.stack([(a == k).sum(-1) for k in range(len(RGB) + 1)], -1)
    solid = (votes * SMALL)[..., 1:].argmax(-1) + 1
    out = np.where(votes[..., 0] > SS * SS / 2, 0, solid)
    # a single dark or grey speck in the middle of one plain colour is left over from a line that did not fit
    ring = np.stack([np.roll(out, (dy, dx), (0, 1)) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx])
    around = np.stack([(ring == k).sum(0) for k in range(len(RGB) + 1)])
    top, dull = around.argmax(0), np.concatenate([[False], RGB.max(1).astype(int) - RGB.min(1) < 50])
    out = np.where((out > 0) & dull[out] & (top > 0) & (top != out) & (around.max(0) >= 7), top, out)
    # the outline of the picture is about one pixel wide: where the reduction lost it, one dark pixel outside
    m = out > 0
    pale = m & ~DARK[out]
    r = np.zeros_like(m)
    r[1:] |= pale[:-1]; r[:-1] |= pale[1:]; r[:, 1:] |= pale[:, :-1]; r[:, :-1] |= pale[:, 1:]
    out[r & ~m] = 1
    return out.astype(np.uint8)


SEAM = lambda x: -11 - .42 * x                         # the cut through him, in torso coordinates: rising towards the front


def seam_side(p):
    """Signed height over the cut for every pixel of the canvas, for a body posed like `p` (above it: negative)."""
    p = {**BASE, **p}
    a, hx, hy = radians(p['rot'] + p['lean']), p['hip'][0], p['hip'][1] + p['dy']
    yy, xx = np.mgrid[0:H, 0:W]
    dx, dy = xx + .5 - OX - hx, yy + .5 - OY - hy
    u, v = dx * cos(a) + dy * sin(a), -dx * sin(a) + dy * cos(a)
    return v - SEAM(u)


def halves(p):
    """처형 전용: two poses, each kept on its own side of the cut. `glow`: the edge still burns with her thread."""
    out = np.zeros((H, W), np.uint8)
    for key, sign in (('lower', 1), ('upper', -1)):
        q = p[key]
        g, d = draw(q).copy(), seam_side(q) * sign
        g[d < 0] = 0
        m, edge = g > 0, (d >= 0) & (d < (2.4 if p['glow'] else 1.6))
        g[m & edge] = CUT0 if p['glow'] else 1
        if p['glow']: g[m & (d >= 0) & (d < 1.1)] = CUT1
        g[OY + 1:] = 0                                      # nothing under the floor
        out = np.where(g > 0, g, out)
    return out


def draw(p):
    if 'upper' in p: return halves(p)
    p = {**BASE, **p}
    return pixels(paint(joints(p), p))


# ------------------------------------------------------------------ poses

def mixp(a, b, t):
    """Between two poses: numbers glide, the rest switches at the half."""
    a, b = {**BASE, **a}, {**BASE, **b}
    out = {}
    for k in set(a) | set(b):
        x, y = a.get(k), b.get(k)
        if isinstance(x, tuple) and isinstance(y, tuple): out[k] = tuple(u + (v - u) * t for u, v in zip(x, y))
        elif isinstance(x, (int, float)) and isinstance(y, (int, float)) and k not in ('kn', 'kf', 'bendN', 'bendF', 'coat', 'arms'): out[k] = x + (y - x) * t
        else: out[k] = y if t >= .5 else x
        if out[k] is None: del out[k]
    return out


ease = lambda t: t * t * (3 - 2 * t)
wave = lambda i, n, a=1.0, ph=0.0: a * sin((i / n + ph) * 2 * pi)

STANCE = dict(hip=(-1, -47), lean=9, near=(14, 14), far=(17, 11), bendN=1, bendF=1, fn=(-19, 0), ff=(16, 0), mood='grit', sway=2)
SMOKE = dict(hip=(0, -53), lean=-4, fn=(-10, 0), ff=(12, 0), near=(1, 36), hn='pocket', bendN=1, far=(14, -3), bendF=1, hf='cig', angF=-62, mood='neutral')
TALK = {**SMOKE, 'far': (22, 18), 'angF': -40, 'mood': 'talk'}
CROUCH = dict(hip=(-6, -35), lean=30, near=(-9, 21), far=(8, 24), bendN=1, bendF=1, fn=(-25, 0), ff=(17, 0), mood='grit', head=-12, sway=4, fly=4)
CHARGE = dict(hip=(-4, -40), lean=52, near=(-24, 6), far=(22, 6), bendN=1, bendF=1, fn=(-36, -4), ff=(17, 0), an=38, mood='grit', head=-32, sway=26, fly=26, hn='fist', hf='claw')
GRAB = dict(hip=(3, -45), lean=18, near=(38, 10), far=(33, 0), bendN=1, bendF=1, fn=(-22, 0), ff=(19, 0), hn='claw', hf='claw', mood='grin', head=-8, sway=10, fly=6)
HOLD = dict(hip=(0, -50), lean=-6, near=(-16, 20), far=(28, -30), bendN=1, bendF=1, fn=(-18, 0), ff=(15, 0), hn='fist', hf='claw', mood='grin', head=-4)
SLAM = dict(hip=(5, -34), lean=44, near=(-16, 18), far=(24, 30), bendN=1, bendF=-1, fn=(-22, 0), ff=(22, 0), hf='claw', mood='grit', head=-26, sway=-3, fly=14)
TIRED = dict(hip=(-2, -42), lean=22, near=(8, 29), far=(7, 30), bendN=1, bendF=1, fn=(-17, 0), ff=(16, 0), mood='grit', head=2, sway=0)
RAISE = dict(hip=(-1, -50), lean=-5, near=(-14, 27), far=(12, -38), bendN=1, bendF=1, hf='open', fn=(-17, 0), ff=(15, 0), mood='smirk', head=-6, sway=4, fly=8)
RAISE2 = {**RAISE, 'near': (-17, -37), 'hn': 'open', 'angN': -105, 'bendN': -1, 'fly': 16, 'sway': 7, 'mood': 'grin'}
THROW = dict(hip=(3, -44), lean=22, near=(20, 22), far=(24, 14), hn='open', hf='open', angN=70, angF=62, fn=(-21, 0), ff=(18, 0), mood='grit', head=-10, sway=8, fly=2)
COIL = dict(hip=(-3, -31), lean=26, near=(-15, 20), far=(4, 26), fn=(-19, 0), ff=(16, 0), mood='grin', head=-20, sway=0, fly=0)
LEAP = dict(hip=(0, -56), lean=8, near=(-13, -26), far=(14, -34), bendN=-1, fn=(-10, 8), ff=(7, -6), an=52, af=34, mood='grin', head=-14, sway=-4, fly=-10)
TUCK = dict(hip=(0, -56), lean=18, near=(6, 22), far=(16, 14), fn=(-15, -20), ff=(12, -26), an=30, af=16, mood='smirk', sway=14, fly=30)
HOVER = dict(hip=(0, -58), lean=-4, near=(-24, 12), far=(23, 8), bendN=1, bendF=1, hn='open', hf='open', angN=120, angF=30, fn=(-9, 0), ff=(9, -10), an=34, af=26, mood='smirk', sway=8, fly=24)
DIVE = dict(hip=(0, -48), lean=14, near=(12, 30), far=(20, 26), bendN=-1, bendF=-1, fn=(-13, -9), ff=(13, -20), an=24, af=12, mood='grit', head=10, sway=-6, fly=78)
POUND = dict(hip=(0, -27), lean=40, near=(21, 32), far=(17, 30), bendN=-1, bendF=-1, fn=(-25, 0), ff=(20, 0), mood='grit', head=-16, sway=2, fly=26)
CEIL = dict(hip=(0, -56), lean=4, near=(5, -41), far=(7, -40), bendN=-1, bendF=1, fn=(-12, -2), ff=(10, -10), an=40, af=26, mood='grit', head=-26, sway=4, fly=0)
BURST = dict(hip=(0, -55), lean=-14, near=(-33, 6), far=(33, 4), bendN=1, bendF=-1, hn='open', hf='open', angN=170, angF=6, fn=(-16, 0), ff=(15, -5), an=22, af=14, mood='grin', head=-12, sway=16, fly=46)
FLOAT = dict(hip=(0, -57), lean=3, near=(-16, 25), far=(16, 22), hn='fist', hf='open', angF=40, fn=(-10, 2), ff=(8, -8), an=38, af=28, mood='smirk', sway=6, fly=18)
CMD = dict(hip=(0, -57), lean=-3, near=(-20, -16), far=(27, -14), bendN=-1, bendF=1, hn='open', hf='open', angN=-120, angF=-42, fn=(-12, 0), ff=(9, -10), an=36, af=26, mood='grin', sway=9, fly=28)
SHOOT = dict(hip=(2, -56), lean=16, near=(-20, 14), far=(38, -3), bendN=1, bendF=-1, hn='fist', hf='open', angF=-4, fn=(-17, 0), ff=(8, -12), an=46, af=20, mood='grit', head=-10, sway=12, fly=22)
AIRPREP = dict(hip=(-5, -52), lean=34, near=(-20, 12), far=(7, 18), fn=(-22, -8), ff=(4, -22), an=52, af=22, mood='grit', head=-26, sway=2, fly=20)
AIRDASH = dict(hip=(-4, -56), lean=12, rot=62, near=(-7, 32), far=(8, -36), bendN=1, bendF=1, fn=(-17, -4), ff=(4, 2), an=36, af=30, mood='grit', head=-56, sway=2, fly=2, hf='fist')
AIRTIRED = dict(hip=(0, -54), lean=24, near=(4, 32), far=(12, 28), bendN=1, bendF=1, hn='open', hf='open', angN=80, angF=80, fn=(-14, 0), ff=(4, -6), an=48, af=44, mood='grit', head=12, sway=-2, fly=4)
HIT = dict(hip=(-4, -47), lean=-15, near=(-19, 20), far=(20, 6), hf='open', angF=-30, fn=(-17, 0), ff=(16, 0), af=-10, mood='grit', head=-10, sway=-6, fly=12)
KNEEL = dict(hip=(-3, -27), lean=26, near=(13, 34), far=(17, 21), bendN=-1, bendF=1, hn='flat', angN=4, fn=(-27, 0), ff=(16, 0), an=44, mood='out', head=14, sway=0)
SIT = dict(hip=(-6, -20), lean=16, near=(-6, 34), far=(19, 21), bendN=1, bendF=1, hn='flat', angN=8, hf='fist', fn=(16, 0), ff=(22, 0), an=0, mood='out', head=20, sway=0, fly=30)


# after the fight: on one knee, out of breath; hands up; cut in two (two poses, one per half); what is left of him
WINDED = dict(KNEEL, near=(12, 33), far=(18, 20), mood='grit', head=10)
YIELD = dict(KNEEL, hip=(-3, -28), lean=8, near=(-14, -24), far=(22, -22), hn='open', hf='open', angN=-100, angF=-70, bendN=-1, bendF=1, mood='talk', head=-8, fly=4)
UP_LIE = dict(hip=(-12, -30), lean=0, rot=-90, near=(4, -33), far=(-14, 26), hn='open', hf='open', angN=170, angF=80, bendN=-1, bendF=1, mood='out', head=-6, coat=1, sway=-4, fly=26)
LOW_LIE = dict(arms=False, hip=(12, -13), lean=-72, near=(0, 0), far=(0, 0), fn=(50, -1), ff=(55, -2), an=-62, af=-56, kn=-1, kf=-1, coat=0, mood='out')


def cut_down():
    """He is cut through; the upper half slides off along the seam and falls on its back, the legs give way."""
    top, low, out = dict(YIELD, mood='surprise', coat=1), dict(YIELD, coat=0, arms=False), []
    for i in range(3): out.append(dict(upper=top, lower=low, glow=True))
    for i in range(1, 8):
        k = i / 7
        u = mixp(top, UP_LIE, k)
        u['hip'] = (top['hip'][0] + (UP_LIE['hip'][0] - top['hip'][0]) * k, top['hip'][1] - sin(min(1, k * 1.25) * pi) * 9 + (UP_LIE['hip'][1] - top['hip'][1]) * k)
        out.append(dict(upper=u, lower=mixp(low, LOW_LIE, ease(max(0, k - .25) / .75)), glow=i < 5))
    out.append(dict(upper={**UP_LIE, 'hip': (-13, -31.5)}, lower=LOW_LIE, glow=False))
    return out + [DEAD]


DEAD = dict(upper=UP_LIE, lower=LOW_LIE, glow=False)


def run(a, b, n, first=False): return [mixp(a, b, ease((i + (0 if first else 1)) / (n - (1 if first else 0)))) for i in range(n)]


def loop(p, n, hipA=0.0, handA=1.0, sway=2.0, fly=2.0, dy=0.0):
    out = []
    for i in range(n):
        q = {**BASE, **p}; s = sin(2 * pi * i / n); c = sin(2 * pi * i / n - .9)
        q['hip'] = (q['hip'][0], q['hip'][1] + hipA * s); q['dy'] = q['dy'] + dy * s
        q['near'] = (q['near'][0] + handA * .4 * c, q['near'][1] + handA * c); q['far'] = (q['far'][0] + handA * .4 * s, q['far'][1] + handA * s)
        q['sway'] += sway * c; q['fly'] += fly * s; q['lean'] += .6 * s; q['chest'] = .9 + .9 * sin(2 * pi * i / n + .5)
        out.append(q)
    return out


def walk(n=8):
    out = []
    for i in range(n):
        a = 2 * pi * i / n
        step = lambda ph: (round(sin(a + ph) * 17), -max(0, cos(a + ph)) * 8)
        fn, ff = step(0), step(pi)
        out.append({**STANCE, 'hip': (0, -49 + abs(sin(a)) * 1.8), 'lean': 8, 'fn': (fn[0] - 1, fn[1]), 'ff': (ff[0] + 3, ff[1]), 'an': max(0, -sin(a)) * 20, 'af': max(0, sin(a)) * 20,
                    'near': (5 - 9 * sin(a), 24 - 3 * abs(sin(a))), 'far': (10 + 9 * sin(a), 22 - 3 * abs(sin(a))), 'mood': 'smirk', 'sway': 5 + 2 * cos(2 * a), 'fly': 2})
    return out


def talk(p, n=4): return [{**q, 'mood': m} for q, m in zip(loop(p, n, .5, .8, 1, 1), ('talk', 'neutral', 'talk', 'smirk'))]


CLIPS = {
    # before the fight
    'smoke': (5, True, [*loop(SMOKE, 6, .6, .3, 1, 0), *run(SMOKE, TALK | {'mood': 'neutral'}, 3), *loop(TALK | {'mood': 'neutral'}, 4, .6, .5, 1, 0), *run(TALK | {'mood': 'neutral'}, SMOKE, 3)]),
    'smokeTalk': (7, True, talk(TALK)),
    'look': (5, True, loop({**TALK, 'mood': 'neutral', 'lean': 9, 'head': 9, 'hip': (2, -52), 'far': (19, 22)}, 6, .5, .5, 1, 0)),
    'smirk': (5, True, loop({**TALK, 'mood': 'grin', 'lean': -7, 'head': -9}, 6, .7, .6, 1, 0)),
    'surprise': (12, False, run(TALK, {**HIT, 'mood': 'surprise', 'near': (-22, 12), 'hn': 'open', 'angN': 160, 'hf': 'cig', 'angF': -30}, 2)),
    'leap': (12, False, run(COIL, LEAP, 3)),
    'over': (10, True, loop({**TUCK, 'mood': 'grin'}, 4, .5, 1, 4, 5)),
    'land': (12, False, [POUND | {'near': (-20, 16), 'mood': 'grin'}, *run(POUND | {'near': (-20, 16), 'mood': 'grin'}, {**BASE, 'mood': 'smirk'}, 4)]),
    'stand': (6, True, loop({**BASE, 'mood': 'smirk', 'near': (-1, 36), 'hn': 'pocket', 'far': (5, 37)}, 6, .7, .8, 1, 0)),
    'standTalk': (7, True, talk({**BASE, 'near': (-1, 36), 'hn': 'pocket', 'far': (20, 16), 'hf': 'open', 'angF': -20})),
    'fists': (10, False, [*run({**BASE, 'mood': 'smirk'}, {**STANCE, 'near': (8, 6), 'far': (10, 2), 'lean': 0, 'mood': 'grin'}, 4), *run({**STANCE, 'near': (8, 6), 'far': (10, 2), 'lean': 0, 'mood': 'grin'}, STANCE, 3)]),
    'stanceTalk': (7, True, [{**q, 'mood': m} for q, m in zip(loop(STANCE, 4, .8, 1, 1, 1), ('talk', 'grin', 'talk', 'grin'))]),
    # the fight, on the ground
    'idle': (8, True, loop(STANCE, 8, 1.2, 1.4, 1.6, 1.2)),
    'walk': (10, True, walk()),
    'hit': (14, False, [HIT, mixp(HIT, STANCE, .45)]),
    'stagger': (8, True, loop({**TIRED, 'lean': 14, 'head': 14}, 4, 1, 1.4, 2, 1)),
    'defeat': (8, False, [HIT, *run(HIT, KNEEL, 4), KNEEL, KNEEL, *run(KNEEL, SIT, 4)]),
    'defeated': (3, True, loop(SIT, 4, .5, 0, 0, 1)),
    # what follows the fight
    'kneel': (8, False, [HIT, *run(HIT, KNEEL, 4), KNEEL]),
    'pant': (6, True, [{**q, 'mood': m, 'head': 10 + 4 * sin(2 * pi * i / 8)} for i, (q, m) in enumerate(zip(loop({**WINDED}, 8, 2.2, 0, 1, 1), ('grit', 'grit', 'talk', 'talk', 'surprise', 'talk', 'grit', 'grit')))]),
    'pantTalk': (6, True, [{**q, 'mood': m, 'head': 4} for q, m in zip(loop({**WINDED}, 4, 1.6, 0, 1, 1), ('talk', 'grit', 'surprise', 'grit'))]),
    'yield': (10, False, run(WINDED, YIELD, 4)),
    'yieldTalk': (8, True, [{**q, 'mood': m} for q, m in zip(loop(YIELD, 4, .8, 1.4, 1, 1), ('talk', 'grit', 'surprise', 'grit'))]),
    'cut': (14, False, cut_down()),
    'dead': (1, True, [DEAD]),
    'lift': (12, False, run(STANCE, RAISE2, 5)),
    'liftHold': (10, True, loop(RAISE2, 4, .8, 1.2, 3, 4)),
    'drop': (16, False, run(RAISE2, THROW, 3)),
    'chargePrep': (12, False, run(STANCE, CROUCH, 4)),
    'chargeHold': (18, True, loop(CROUCH, 3, .7, .8, 2, 3)),
    'charge': (18, True, loop(CHARGE, 3, 1.2, 2.4, 5, 5)),
    'grab': (20, False, run(CHARGE, GRAB, 2)),
    'holdUp': (14, False, run(GRAB, HOLD, 4)),
    'slam': (24, False, run(HOLD, SLAM, 3)),
    'slamHold': (8, True, loop(SLAM, 2, .5, 0, 1, 1)),
    'recover': (7, True, loop(TIRED, 6, 1.4, 1.2, 1.2, .6)),
    'coil': (12, False, run(STANCE, COIL, 4)),
    'rise': (14, True, loop(LEAP, 3, .6, .8, 4, 5)),
    'hover': (8, True, loop(HOVER, 6, .8, 2, 4, 5)),
    'dive': (20, True, loop(DIVE, 3, .5, .5, 4, 6)),
    'pound': (18, False, [POUND, mixp(POUND, {**POUND, 'hip': (0, -30), 'lean': 34, 'fly': 4}, .6), {**POUND, 'hip': (0, -30), 'lean': 34, 'fly': 4}]),
    # the change, and the fight in the air
    'ceiling': (18, False, [mixp(LEAP, CEIL, .4), CEIL, mixp(CEIL, HOVER, .3)]),
    'burst': (12, False, [mixp(FLOAT, {**AIRPREP, 'lean': 10}, .8), *run({**AIRPREP, 'lean': 10}, BURST, 3), *loop(BURST, 3, .6, 1.4, 6, 8)]),
    'float': (8, True, loop(FLOAT, 8, .8, 1.8, 4, 5)),
    'command': (10, True, loop(CMD, 6, .9, 2.6, 4, 6)),
    'shoot': (24, False, [mixp(CMD, SHOOT, .7), SHOOT, SHOOT, mixp(SHOOT, CMD, .5)]),
    'airPrep': (12, False, run(FLOAT, AIRPREP, 4)),
    'airPrepHold': (18, True, loop(AIRPREP, 3, .7, .8, 3, 4)),
    'airDash': (20, True, loop(AIRDASH, 3, .5, 1, 2, 5)),
    'airRecover': (7, True, loop(AIRTIRED, 6, 1, 1.8, 2, 2)),
}


def paletted(a):
    im = Image.fromarray(a, 'P')
    im.putpalette([0, 0, 0] + [int(v) for v in RGB.reshape(-1)])
    im.info['transparency'] = 0
    return im


def main():
    poses, clips = [], {}
    for name, (fps, lp, ps) in CLIPS.items():
        clips[name] = {'fps': fps, 'loop': lp, 'frames': list(range(len(poses), len(poses) + len(ps)))}
        poses += ps
    with Pool(4) as pool: frames = [paletted(a) for a in pool.map(draw, poses, 8)]
    # trim and pack in rows
    cuts = [im.getbbox() for im in frames]
    order = sorted(range(len(frames)), key=lambda i: -(cuts[i][3] - cuts[i][1]))
    width, x, y, row, place = 1600, 0, 0, 0, {}
    for i in order:
        a, b, c, d = cuts[i]; w, h = c - a, d - b
        if x + w > width: x, y, row = 0, y + row + 1, 0
        place[i] = (x, y); x += w + 1; row = max(row, h)
    sheet = paletted(np.zeros((y + row, width), np.uint8))
    data = []
    for i, im in enumerate(frames):
        a, b, c, d = cuts[i]
        assert a > 0 and b > 0 and c < W and d < H, f'frame {i} is cut off'
        sheet.paste(im.crop(cuts[i]), place[i]); data.append([*place[i], c - a, d - b, a - OX, b - OY])
    sheet.save(OUT / 'victor.png', optimize=True, transparency=0)
    (OUT / 'victor.json').write_text(json.dumps({'src': 'victor.png', 'frames': data, 'clips': clips}, separators=(',', ':')) + '\n')
    names = [j[0] for j in RIG['joints'][1:]]
    turns = lambda p: [turns({**p['lower']}), turns({**p['upper']})] if 'upper' in p else [round(joints(p)[n][2]) for n in names]
    (SRC / 'animations/joints.json').write_text(json.dumps({'bones': names, 'clips': {n: {'fps': c['fps'], 'loop': c['loop'], 'degrees': [turns(poses[i]) for i in c['frames']]} for n, c in clips.items()}}, separators=(',', ':')) + '\n')
    print(len(frames), 'frames', sheet.size, (OUT / 'victor.png').stat().st_size // 1024, 'KB')
    if len(sys.argv) > 1:
        cols, k = 8, int(sys.argv[4]) if len(sys.argv) > 4 else 2
        names = sys.argv[2].split(',') if len(sys.argv) > 2 else list(CLIPS)
        cells = [(n, i) for n in names for i in ([clips[n]['frames'][0], clips[n]['frames'][len(clips[n]['frames']) // 2]] if len(sys.argv) < 4 or sys.argv[3] != 'all' else clips[n]['frames'])]
        cw, ch = 150, 160
        prev = Image.new('RGBA', (cols * cw * k, -(-len(cells) // cols) * ch * k), '#2b3552')
        d = ImageDraw.Draw(prev)
        for j, (n, i) in enumerate(cells):
            im = frames[i].convert('RGBA').crop((OX - cw // 2, OY - ch + 12, OX + cw // 2, OY + 12)).resize((cw * k, ch * k), 0)
            at = (j % cols * cw * k, j // cols * ch * k); prev.alpha_composite(im, at); d.text((at[0] + 4, at[1] + 4), n, '#fff')
        prev.save(sys.argv[1])


if __name__ == '__main__': main()
