"""The soldiers of STAGE 02's harbour (명세 21-25): four silhouettes and a diver, baked into cels.

    python3 scripts/build_stage02_people.py     (Python 3 + Pillow, about ten seconds)

Same size, joints and limb drawing as the Seungsa guards (build_stage01_people.py), other people: black and
navy work clothes, plate vests, orange reflective tape, the sail of the company as a small mark.
  portMelee   hood, crowbar            portRifle   helmet, headset, radio with aerial, long rifle
  portShotgun wide armour, gas mask    portBomber  yellow hard hat, respirator, box of grenades on the back
  portDiver   mask, twin tanks, fins (the crowbar man under water)
Writes assets/characters/stage02/<kind>.png and people.json (clips, and the parts a blade leaves).
"""
from math import cos, sin, pi, radians, degrees, ceil
from pathlib import Path
import json
from PIL import Image
from stage_pixels import Pen, canvas, outline, ink
from build_stage01_people import segment

OUT = Path(__file__).resolve().parents[1] / 'assets' / 'characters' / 'stage02'
W, H, X, Y = 144, 120, 72, 118
KINDS = ('portMelee', 'portRifle', 'portShotgun', 'portBomber', 'portDiver')
ANGLES = (-60, -40, -20, 0, 20, 40, 60)

black = ('#10121b', '#242a38', '#3f495a', '#8593a8')
navy = ('#0f1629', '#1f2c49', '#36496d', '#7290b8')
plate = ('#141924', '#2d3848', '#4d5c70', '#9db1c5')
wet = ('#0a131b', '#16262f', '#28505c', '#72b9bf')
OR, OR2, YE, YE2 = '#f0801f', '#ffb95e', '#f2b92c', '#ffe487'
TEAL, RED, SKIN, SHADE = '#8ff0e6', '#ff4a3c', '#d99c7c', '#8a5148'
FLESH, FLESH2 = '#a01838', '#e0486a'


def sail(b, x, y, c=TEAL):
    b.r(c, x + 2, y, 1, 5); b.r(c, x + 3, y + 1, 1, 3); b.r(c, x + 4, y + 2, 1, 2); b.r(c, x, y + 5, 6, 1); b.r(c, x + 1, y + 2, 1, 2)


# ------------------------------------------------------------------ pose

def pose_of(kind, pose, t, i, ang):
    """Joint positions: legs from the feet, arms from the shoulders."""
    heavy, gun, bomber = kind == 'portShotgun', kind in ('portRifle', 'portShotgun'), kind == 'portBomber'
    walk = pose in ('walk', 'run')
    run = pose == 'run'
    phase = t * pi * 2
    stride = sin(phase) if walk else 0
    squash = {'turn': 3, 'knock': 5, 'hit': 3, 'aim': 3, 'fire': 4, 'raise': 2, 'strike': 7, 'reload': 3, 'throw': (4, 6, 5, 3)[min(i, 3)] if pose == 'throw' else 0}.get(pose, 0)
    if walk: squash += round(abs(stride) * 3)
    if pose == 'wind': squash += round(t * 4)
    if pose == 'ready': squash += round(t * 3)
    if pose == 'recover': squash += round(6 * (1 - t))
    if pose == 'idle': squash += round((1 - cos(phase)) * .6)
    hip = -40 - 3 * heavy + squash
    sy = hip - 24 - 3 * heavy
    lean = 6 if run else 2 if walk else 1
    if pose == 'wind': lean = -round(6 * t)
    if pose == 'strike': lean = 7
    if pose == 'recover': lean = round(7 * (1 - t))
    if pose in ('aim', 'raise', 'reload'): lean = 3
    if pose == 'fire': lean = (0 if heavy else 1) + i * 2
    if pose in ('hit', 'knock'): lean = -7 + i
    if pose == 'turn': lean = -4 + round(t * 6)
    if pose == 'ready': lean = -round(5 * t)
    if pose == 'throw': lean = (5, 8, 6, 3)[i]
    feet = []
    for s in (1, -1):  # far foot first
        x, y = s * (9 + 2 * heavy), -5
        if walk:
            x = s * round(3 + stride * (15 if run else 11))
            y -= round(max(0, s * cos(phase)) * (13 if run else 6))
        if pose in ('strike', 'recover', 'aim', 'fire', 'raise', 'reload', 'ready', 'throw'): x += s * 6
        if pose == 'turn': x = s * 5
        feet.append((s, x, y))
    # arms (elbow, hand) from the shoulders, and what they hold: (kind, x, y, angle)
    near, far, hold = ((-10, 14), (-6, 28)), ((13, 13), (13, 27)), None
    if walk:
        near = ((-9 + round(9 * stride), 13), (-4 + round(12 * stride), 20 if run else 26))
        far = ((9 - round(9 * stride), 13), (13 - round(12 * stride), 19 if run else 26))
    loose = pose in ('hit', 'knock')
    if loose: near, far = ((-17, 9), (-21, 22)), ((18, 7), (26, 2))
    if gun:
        # the barrel runs through the point the shots start from (26 px ahead, 62 px up) at every angle
        a = 0
        gx, gy, tilt = 3, 17, 24                                         # low ready
        if walk: gx, gy, tilt = 4 + round(2 * stride), 15, 14 if run else 20
        if pose in ('aim', 'fire'):
            a = ang; gx, gy, tilt = 20 - lean, -62 - sy, a
            if pose == 'fire' and i == 0: gx -= 3 + heavy * 2; tilt = a - (4 + heavy * 5)
        if pose == 'raise': k = (.35, .8)[i]; gx, gy, tilt = round(3 + (17 - lean + 0) * k), round(17 + (-62 - sy - 17) * k), round(24 * (1 - k))
        if pose == 'reload': gx, gy, tilt = 6, 11 + (i % 2 if heavy else 0), (-34 if heavy else -22) + (6 if i in (1, 5) else 0)
        if loose: gx, gy, tilt = 6, 16, 52
        c, s_ = cos(radians(tilt)), sin(radians(tilt))
        grip = lambda u, v: (round(gx + c * u - s_ * v), round(gy + s_ * u + c * v))
        g1, g2 = grip(-8, 5), grip(9 if heavy else 11, 3)
        near = ((-10, 13), g1); far = ((15, 11), g2)
        if pose in ('aim', 'fire', 'raise'): near = ((-9, 9), g1); far = ((15, 9), g2)
        if pose == 'reload':                                             # near hand: belt -> gun, and again
            spot = [(-6, 21), (2, 17), grip(1, 8), grip(1, 5), (-6, 21), (2, 17), grip(1, 8), grip(-6, 2)][i % 8]
            near = ((-12, 13), spot)
        if loose: far = ((18, 7), (24, 0))
        hold = ('gun', gx, gy, tilt)
    elif bomber:
        hand = (8, 11)
        near = ((-9, 14), hand)
        if walk: near = ((-9 + round(5 * stride), 13), (6 + round(5 * stride), 13))
        if pose == 'ready':
            k = (0, .4, .8, 1)[i]
            hand = (round(8 - 25 * k), round(11 - 27 * k)); near = ((round(-9 - 9 * k), round(14 - 18 * k)), hand); far = ((16, 6), (26, round(6 - 9 * k)))
        if pose == 'throw':
            hand = [(8 - lean, -20), (22, -6), (20, 8), (12, 16)][i]; near = [((-1, -11), hand), ((9, -4), hand), ((6, 6), hand), ((-4, 12), hand)][i]
            far = ((10, 13), (4, 24)) if i < 3 else ((13, 13), (12, 26))
        if pose == 'reload':
            hand = [(-14, 9), (-17, 2), (-15, 6), (-4, 14), (8, 11), (8, 10)][i]; near = ((-15, 13) if i < 3 else (-10, 14), hand)
        if loose: near = ((-17, 9), (-21, 22)); hand = near[1]
        if not (pose == 'throw' or (pose == 'reload' and i < 2)): hold = ('nade', hand[0], hand[1], 0)
    else:
        a, hand = -.75, (4, 22)
        near = ((-10, 13), hand)
        if walk: hand = (4 + round(5 * stride), 21 if not run else 17); near = ((-10 + round(5 * stride), 13), hand); a = -.62
        if pose == 'wind':
            k = t; hand = (round(4 - 18 * k), round(22 - 41 * k)); near = ((-13 - round(3 * k), round(13 - 20 * k)), hand); a = -.75 + 3.3 * k; far = ((17, 8), (25, 2))
        if pose == 'strike': hand = (19, (-8, 4, 12)[i]); near = ((5, 4), hand); a = (.62, .04, -.56)[i]; far = ((6, 13), (0, 22))
        if pose == 'recover': hand = (round(19 - 15 * t), round(12 + 10 * t)); near = ((round(5 - 15 * t), round(6 + 7 * t)), hand); a = -.56 - .19 * t
        if loose: hand = near[1]; a = -2.2
        hold = ('bar', hand[0], hand[1], a)
    tilt = {'run': -9, 'walk': -2, 'hit': 12, 'knock': 14, 'fire': 3 if heavy else 2, 'throw': -8, 'ready': 6 if i else 0, 'reload': -12 if i in (1, 2, 3) else -6}.get(pose, 0)
    return dict(hip=hip, sy=sy, lean=lean, squash=squash, feet=feet, near=near, far=far, hold=hold, tilt=tilt, run=run, ang=ang)


# ------------------------------------------------------------------ heads (40 x 40, the neck at 19, 28; b's origin 19, 8)

def head(kind, alert, blink):
    im = canvas(40, 40)
    b = Pen(im, 19, 8)
    if kind == 'portMelee':      # hood pulled over a mask
        b.p(ink, -13, 24, -14, 10, -10, 1, -3, -5, 5, -4, 11, 1, 14, 9, 11, 15, 12, 22, 5, 27, -8, 27)
        b.p(black[1], -11, 23, -12, 10, -8, 2, -2, -3, 4, -2, 9, 2, 5, 4, 2, 9, 3, 18, 6, 23, -4, 25)
        b.p(black[2], -9, 12, -7, 4, -2, -1, 3, -1, 1, 4, -3, 9, -3, 17, -6, 21)
        b.l(black[3], -9, 6, -7, 2, -2, -3, 4, -2, 9, 2); b.l(black[3], -11, 12, -11, 8)
        b.p('#06080e', 3, 8, 6, 4, 11, 4, 12, 9, 10, 15, 10, 21, 5, 21, 3, 16)
        b.p(SHADE, 5, 9, 11, 8, 11, 12, 6, 13); b.r(SKIN, 7, 9, 4, 2)
        b.l(ink, 5, 8, 11, 7)
        b.r('#ffe9c8' if not alert else RED, 7, 11, 1, 1); b.r('#ffe9c8' if not alert else RED, 10, 10, 1, 1)
        b.l(black[2], 5, 17, 10, 16); b.l(black[1], 5, 19, 10, 18)
        b.l(OR, -7, 24, 4, 26); b.l(OR2, -2, 25, 3, 26)
    elif kind == 'portRifle':    # high-cut helmet, headset, wide lens
        b.p(ink, -12, 18, -13, 7, -9, 0, -2, -4, 6, -3, 11, 2, 12, 8, 12, 14, 9, 23, 2, 25, -6, 23)
        b.p(plate[1], -11, 9, -10, 5, -7, 0, -1, -3, 5, -2, 10, 2, 11, 7, -3, 10)
        b.p(plate[2], -8, 5, -5, 0, 0, -2, 5, -1, 8, 3, 0, 3, -5, 8)
        b.l(plate[3], -7, 1, -2, -3, 4, -2, 8, 1); b.r(ink, 4, -1, 5, 4); b.r(plate[2], 5, 0, 3, 2)
        b.p(black[1], -5, 12, 4, 15, 11, 12, 9, 22, 3, 24, -5, 21); b.l(black[2], 4, 17, 10, 15); b.l(black[2], 3, 20, 9, 18)
        lens, shine = (RED, '#ffd9c0') if alert else ('#1f8f9c', TEAL)
        b.p(ink, -4, 9, 12, 7, 13, 13, 4, 15, -4, 13); b.p(lens, -1, 10, 11, 8, 11, 12, 3, 13); b.l(shine, 3, 10, 9, 9)
        b.p(ink, -12, 9, -5, 8, -4, 18, -11, 18); b.r(black[2], -10, 10, 5, 6); b.r(OR, -9, 12, 3, 2)
        b.l(ink, -6, 17, 0, 20, 5, 20, w=2); b.l(plate[2], -5, 18, 0, 20, 4, 20)
    elif kind == 'portShotgun':  # full helmet with a brow guard, gas mask
        b.p(ink, -14, 20, -15, 7, -10, -2, -2, -6, 7, -5, 13, 1, 14, 9, 13, 17, 10, 25, 2, 28, -8, 26)
        b.p(plate[1], -13, 18, -13, 7, -9, -1, -2, -5, 6, -4, 11, 1, 12, 6, 0, 8, -3, 20, -8, 24)
        b.p(plate[2], -11, 8, -8, 0, -2, -4, 5, -3, 9, 1, 0, 2, -5, 7, -6, 16)
        b.l(plate[3], -9, 1, -3, -4, 5, -4, 9, -1); b.p(ink, -4, 5, 13, 3, 14, 7, -3, 9); b.p(plate[2], -3, 6, 12, 4, 12, 5, -2, 7)
        b.p(black[1], -3, 9, 12, 7, 12, 17, 9, 24, 2, 26, -4, 22)
        lens = RED if alert else OR
        for x, y in ((0, 10), (8, 9)): b.r(ink, x - 1, y - 1, 6, 6); b.r(lens, x, y, 4, 4); b.r('#ffe9c0', x + 1, y, 2, 1)
        b.p(ink, 5, 16, 13, 15, 15, 21, 8, 24); b.r(plate[2], 8, 17, 5, 4); b.r(plate[3], 8, 17, 5, 1); b.l(ink, 9, 19, 12, 19)
        b.l(plate[2], -4, 17, 4, 19)
    elif kind == 'portBomber':   # hard hat with a lamp, goggles, half mask
        b.p(ink, -11, 20, -12, 8, -9, 3, 10, 2, 12, 9, 11, 16, 9, 24, 2, 26, -6, 23)
        b.p(black[1], -10, 18, -10, 9, 2, 8, 2, 14, -2, 23, -6, 21); b.l(black[2], -8, 16, -4, 12)
        b.p(SHADE, 0, 9, 10, 8, 10, 13, 1, 14); b.r(SKIN, 4, 9, 5, 2)
        b.p(ink, -3, 9, 12, 7, 12, 13, -2, 14); b.r('#1f8f9c' if not alert else RED, 0, 9, 4, 4); b.r('#1f8f9c' if not alert else RED, 6, 8, 5, 4); b.r(TEAL if not alert else '#ffd9c0', 1, 9, 2, 1); b.r(TEAL if not alert else '#ffd9c0', 7, 8, 2, 1)
        b.p(ink, 0, 15, 11, 14, 13, 20, 6, 25, 0, 23); b.p(plate[1], 2, 16, 10, 15, 10, 20, 5, 23, 1, 21)
        b.r(ink, 8, 16, 7, 6); b.r(plate[2], 9, 17, 5, 4); b.r(plate[3], 9, 17, 5, 1); b.r(ink, -1, 18, 6, 6); b.r(plate[2], 0, 19, 4, 4); b.r(plate[3], 0, 19, 4, 1)
        b.p(ink, -14, 7, -12, -1, -5, -6, 5, -6, 11, -2, 13, 3, 18, 5, 18, 7, -14, 9)
        b.p('#a86f14', -12, 6, -11, 0, -4, -5, 5, -5, 10, -1, 12, 4, -11, 7); b.p(YE, -10, 3, -8, -1, -3, -4, 5, -4, 9, 0, 10, 2); b.p(YE2, -7, 0, -3, -3, 3, -4, 5, -2, -2, -1)
        b.r('#a86f14', -1, -5, 2, 9); b.l(YE, 2, 5, 16, 6); b.l(YE2, 8, 5, 16, 5)
        b.r(ink, 7, -3, 7, 6); b.r('#dfe9ee', 9, -2, 4, 4); b.r('#ffffff', 11, -1, 2, 2); b.l('#8c5a10', -11, 6, 1, 6)
    else:                         # diver: rubber hood, wide mask, hose
        b.p(ink, -12, 21, -13, 8, -9, 0, -2, -4, 5, -3, 10, 1, 12, 9, 12, 16, 9, 23, 2, 26, -7, 24)
        b.p(wet[1], -11, 19, -11, 8, -7, 1, -1, -3, 5, -2, 9, 2, 10, 7, 0, 9, -2, 23, -7, 22)
        b.p(wet[2], -9, 10, -6, 3, -1, -1, 4, -1, 2, 3, -4, 7, -5, 14); b.l(wet[3], -8, 4, -3, -2, 4, -2, 8, 1)
        lens = RED if alert else '#2fb3b8'
        b.p(ink, -4, 7, 13, 5, 14, 14, 9, 17, 0, 17, -4, 14); b.p(lens, -1, 8, 11, 7, 12, 13, 8, 15, 1, 15); b.p('#d9fffa' if not alert else '#ffd9c0', 1, 9, 7, 8, 4, 12, 1, 13)
        b.r(ink, 3, 17, 10, 6); b.r(plate[2], 5, 18, 7, 4); b.r(plate[3], 5, 18, 7, 1); b.r(OR, 7, 20, 3, 1)
        b.l(ink, 2, 20, -7, 24, -13, 22, w=3); b.l(plate[2], 2, 20, -7, 24, -12, 22)
        b.r(ink, -7, -7, 9, 6); b.r(YE, -6, -6, 7, 4); b.r('#fff8d8', -1, -6, 3, 4)
    return im


# ------------------------------------------------------------------ bodies (a: the shoulder line; y grows down to the hip at 24)

def back_gear(kind, a, off):
    if kind == 'portRifle':
        a.p(ink, -20, -3, -8, -5, -7, 20, -19 + off // 2, 19); a.p(black[1], -18, -1, -9, -3, -9, 17, -17, 17); a.p(black[2], -17, 0, -12, -2, -12, 15, -16, 15)
        a.r(ink, -18, 4, 8, 7); a.r(plate[2], -17, 5, 6, 5); a.r(TEAL, -16, 6, 2, 1); a.r(OR, -13, 6, 1, 1)
        a.l(ink, -16, -2, -20, -38, w=3); a.l(plate[3], -16, -2, -20, -37); a.r(OR, -21, -39, 3, 3)
    if kind == 'portBomber':
        a.p(ink, -25, -7, -8, -9, -6, 22, -23, 23); a.p('#5a3a10', -23, -5, -9, -7, -8, 20, -21, 21); a.p('#8c5a18', -22, -4, -13, -6, -12, 19, -20, 20)
        for k, y in enumerate((-1, 7, 15)): a.r(ink, -23, y - 1, 13, 7); a.r(('#3f5a4a', '#5a6d48', '#3f5a4a')[k], -22, y, 11, 5); a.r('#a9c08a', -22, y, 11, 1); a.r(YE, -14, y + 1, 2, 3)
        for k in range(3): a.r(ink, -23 + k * 5, -13, 5, 7); a.r('#5a6d48', -22 + k * 5, -12, 3, 5); a.r(RED, -21 + k * 5, -13, 1, 2)
    if kind == 'portDiver':
        for x in (-22, -14): a.p(ink, x - 1, -8, x + 1, -11, x + 6, -11, x + 8, -8, x + 8, 20, x + 6, 22, x, 22, x - 1, 20); a.r('#b08a1c', x, -7, 7, 27); a.r(YE, x, -7, 4, 27); a.r(YE2, x + 1, -7, 1, 27); a.r(ink, x, 2, 7, 2); a.r(plate[2], x + 1, -10, 5, 2)
        a.l(ink, -18, -11, -10, -15, w=3); a.l(plate[2], -18, -11, -10, -15)


def torso(kind, a, off, cut):
    heavy = kind == 'portShotgun'
    d, m, c, h = {'portMelee': black, 'portRifle': navy, 'portShotgun': black, 'portBomber': navy, 'portDiver': wet}[kind]
    w = 11 + 4 * heavy - (kind == 'portDiver')
    hem = 32 if kind == 'portMelee' else 28 + 3 * heavy
    a.p(ink, -w, -1, -4, -5, 7, -4, w + 2, 1, w, 13, w + off, hem, off - w - 3, hem, -w + 1 + off, 18)
    a.p(m, 1, -3, w, 0, w - 1, 13, w - 1 + off, hem - 1, off - w - 1, hem - 1, -w + 1, 0)
    a.p(c, -w + 2, 0, 0, -3, w, 1, w - 2, 12, off + w - 2, hem - 3, off + 1, hem - 4, -4, 12, -6, 4)
    if kind == 'portMelee':        # short jacket, reflective harness, tool belt
        a.l(d, 5, -2, 5 + off, hem - 2, w=1); a.l(h, w - 1, 2, w - 2 + off, hem - 4)
        for x in (-5, 8): a.p(OR, x, -3, x + 3, -3, x + 3 + off * .5, 16, x + off * .5, 16); a.l(OR2, x + 1, -2, x + 1 + off * .5, 15)
        a.p(OR, -w + 2, 13, w - 1, 11, w - 1, 15, -w + 2, 17); a.l(YE2, -w + 3, 14, w - 2, 12)
        a.r(ink, off - 12, 21, 25, 5); a.r(plate[2], off + 1, 22, 5, 3); a.r(ink, off - 11, 24, 6, 8); a.r(plate[1], off - 10, 25, 4, 5); a.r(plate[3], off - 10, 25, 4, 1)
        sail(a, -3, 5)
    if kind == 'portRifle':        # plate carrier, three magazines
        a.p(ink, -9, -2, 9, -4, w + 2, 1, w + 1, 17, off + 8, 22, off - 9, 20); a.p(plate[1], -7, 0, 9, -2, w, 2, w - 1, 15, off + 6, 19, off - 6, 17); a.p(plate[2], -5, 2, 8, 0, w - 1, 4, w - 2, 9, -4, 11)
        a.l(plate[3], -6, 0, 8, -2, w, 1)
        for k in range(3): u = off - 8 + 6 * k; a.r(ink, u, 13, 6, 11); a.r(black[2], u + 1, 14, 4, 8); a.r(OR if k == 1 else plate[3], u + 1, 14, 4, 1)
        a.r(ink, off - 12, 21, 25, 4); a.r(plate[2], off + 3, 22, 4, 2); sail(a, 2, 4)
        a.r(OR, -8, -3, 5, 3); a.r(YE2, -8, -3, 5, 1)
    if kind == 'portShotgun':      # layered chest plates, a belt of shells across
        a.p(ink, -13, -3, 10, -6, w + 3, 1, w + 2, 20, off + 11, 25, off - 13, 23); a.p(plate[1], -11, -1, 10, -4, w + 1, 2, w, 18, off + 9, 22, off - 10, 20)
        for k in range(3): a.p(plate[2], -8, 2 + k * 6, w - 1, 0 + k * 6, w - 2, 4 + k * 6, -7, 6 + k * 6); a.l(plate[3], -7, 2 + k * 6, w - 2, 0 + k * 6)
        for k in range(8): x, y = -10 + k * 3.2, -2 + k * 2.9; a.r(ink, x - 1, y - 1, 5, 6); a.r(OR if k % 2 else RED, x, y, 3, 4); a.r(YE2, x, y, 3, 1)
        a.r(ink, off - 14, 24, 29, 5); a.r(plate[2], off + 2, 25, 5, 3); sail(a, 8, 9)
    if kind == 'portBomber':       # work vest with tape, strap of the box
        a.p(ink, -9, -2, 9, -4, w + 2, 1, w, 18, off + 7, 23, off - 9, 21); a.p(black[1], -7, 0, 9, -2, w, 2, w - 2, 16, off + 5, 20, off - 6, 18)
        a.p(YE, -7, 6, w - 1, 4, w - 1, 8, -7, 10); a.l(YE2, -6, 7, w - 2, 5); a.p(YE, -5 + off, 16, w - 2 + off, 14, w - 2 + off, 17, -5 + off, 19)
        a.l('#8c5a18', -8, -3, 6 + off, 19, w=2); a.l('#c98a2e', -7, -3, 7 + off, 19); a.r(ink, off - 12, 21, 25, 5); a.r(plate[2], off + 2, 22, 5, 3)
        for k in range(2): a.r(ink, off - 10 + k * 7, 23, 6, 8); a.r('#5a6d48', off - 9 + k * 7, 24, 4, 6); a.r('#a9c08a', off - 9 + k * 7, 24, 4, 1); a.r(RED, off - 8 + k * 7, 22, 2, 2)
        sail(a, 4, 9)
    if kind == 'portDiver':        # rubber suit, harness, weights
        a.l(h, w - 1, 2, w - 3, 13, w - 3 + off, hem - 4); a.l(wet[3], -3, -2, 3 + off, hem - 3)
        for x in (-6, 6): a.l(ink, x, -4, x + off, 20, w=3); a.l(plate[1], x, -4, x + off, 20)
        a.r(ink, -w + 1, 9, w * 2, 4); a.r(plate[2], -w + 2, 10, w * 2 - 2, 2); a.r(YE, 1, 9, 4, 4)
        a.r(ink, off - 11, 21, 23, 5)
        for k in range(4): a.r(plate[2], off - 10 + k * 6, 22, 4, 3); a.r(plate[3], off - 10 + k * 6, 22, 4, 1)
        sail(a, -4, 2)
    if cut:                         # where the parts came off
        for x, y, w2, h2 in ((-6, -5, 12, 2), (-w - 1, 0, 2, 8), (w, 0, 2, 8), (off - 10, hem - 2, 9, 2), (off + 1, hem - 2, 9, 2)): a.r(FLESH, x, y, w2, h2); a.r(FLESH2, x + 1, y, max(1, w2 // 3), max(1, h2 // 3))


def pauldron(kind, j):
    if kind == 'portShotgun':
        j.p(ink, -13, 1, -8, -11, 5, -11, 10, -5, 9, 8, 0, 14, -12, 11); j.p(plate[1], -11, 1, -6, -9, 4, -9, 8, -4, 7, 7, 0, 11, -10, 9); j.p(plate[2], -9, 0, -5, -8, 3, -8, 6, -3, -2, -2, -6, 4)
        j.l(plate[3], -8, -2, -5, -8, 3, -8, 6, -5); j.p(OR, -9, 6, 0, 8, 7, 3, 7, 5, 0, 10, -9, 8); sail(j, -4, -4)
    elif kind == 'portDiver':
        j.l(wet[3], -5, 0, -3, -5, 2, -5)
    else:
        pal = black if kind == 'portMelee' else navy
        j.p(pal[2], -6, 2, -4, -5, 2, -5, 5, -1, 3, 6, -3, 8); j.l(pal[3], -6, 0, -4, -5, 1, -5, 4, -2)
        tape = OR if kind != 'portBomber' else YE
        j.p(tape, -7, 6, 3, 8, 3, 11, -7, 9); j.l(YE2, -6, 7, 2, 9)


# ------------------------------------------------------------------ weapons

def rifle(alert, mag=True):
    im = canvas(96, 96); q = Pen(im, 48, 48)
    q.p(ink, -25, -3, -12, -4, -12, 4, -17, 4, -20, 8, -25, 8); q.p(black[1], -24, -2, -13, -3, -13, 2, -19, 3, -21, 6, -24, 6); q.l(black[3], -23, -2, -14, -3)
    q.r(ink, -13, -5, 23, 9); q.r(plate[1], -12, -4, 21, 7); q.r(plate[2], -12, -4, 21, 2); q.r(plate[3], -10, -4, 15, 1)
    q.r(ink, 9, -3, 17, 5); q.r(plate[2], 9, -2, 15, 2); q.r(plate[3], 10, -2, 13, 1); q.r(ink, 22, -4, 5, 7); q.r(plate[2], 23, -2, 3, 2)
    q.r(ink, 7, 1, 11, 4); q.r(black[2], 8, 1, 9, 2)
    q.p(ink, -11, 3, -5, 3, -7, 11, -12, 10); q.p(black[2], -9, 4, -6, 4, -8, 9, -11, 9)
    if mag: q.p(ink, -3, 3, 5, 3, 9, 13, 3, 16, -1, 10); q.p(OR, -1, 4, 4, 4, 7, 12, 4, 14, 0, 9); q.l(OR2, 0, 5, 4, 12)
    q.r(ink, -9, -10, 13, 6); q.r(plate[1], -8, -9, 11, 4); q.r(RED if alert else TEAL, 1, -9, 2, 3); q.r(ink, -6, -5, 2, 2); q.r(ink, 0, -5, 2, 2)
    q.r(OR, 15, -3, 3, 1)
    return im


def shotgun(alert):
    im = canvas(96, 96); q = Pen(im, 48, 48)
    q.p(ink, -22, -2, -10, -5, -10, 5, -15, 5, -18, 9, -23, 8); q.p('#5a3a1c', -21, -1, -11, -3, -11, 3, -17, 4, -19, 7, -21, 6); q.l('#a8713a', -20, -1, -12, -3)
    q.r(ink, -11, -6, 18, 11); q.r(plate[1], -10, -5, 16, 9); q.r(plate[2], -10, -5, 16, 3); q.r(plate[3], -9, -5, 12, 1)
    q.r(ink, 5, -6, 20, 10); q.r(plate[2], 5, -5, 19, 3); q.r(plate[3], 6, -5, 17, 1); q.r(black[1], 5, -1, 19, 1); q.r(plate[1], 5, 0, 17, 3)
    q.r(ink, 21, -7, 5, 12); q.r(plate[2], 22, -6, 3, 10); q.r('#07090f', 24, -4, 2, 3)
    q.r(ink, 6, 2, 13, 6); q.r('#7a4d24', 7, 3, 11, 4); q.l('#b8804a', 7, 3, 17, 3)
    for k in range(3): q.r(ink, 8 + k * 3, 4, 1, 3)
    q.p(ink, -9, 4, -3, 4, -5, 12, -10, 11); q.p(black[2], -7, 5, -4, 5, -6, 10, -9, 10)
    q.r(ink, -7, -2, 9, 4); q.r(OR, -6, -1, 7, 2); q.r(RED if alert else YE, 1, -4, 2, 2)
    return im


def crowbar(a, u, v, ang, alert):
    """`ang`: where the hooked end points, up from ahead (rad)."""
    c, s = cos(ang), -sin(ang)
    at = lambda k, q=0: (u + c * k - s * q, v + s * k + c * q)
    def bar(k0, k1, r, col, o=0): a.p(col, *at(k0, -r + o), *at(k1, -r + o), *at(k1, r + o), *at(k0, r + o))
    bar(-9, 36, 3, ink); a.p(ink, *at(31, 3), *at(39, 3), *at(44, -8), *at(39, -10), *at(35, -3), *at(31, -3))
    bar(-8, 35, 1.6, '#8f3322' if not alert else '#c9402a'); bar(-7, 34, .6, '#e0694a' if not alert else '#ff8f66', -1)
    a.p('#c3d3dd', *at(32, 1.5), *at(38, 1.5), *at(42, -8), *at(40, -8.5), *at(35, -1.5)); a.p('#ffffff', *at(38, -1), *at(41, -7), *at(40, -8))
    bar(-9, -5, 1.6, '#c3d3dd')


def grenade(a, u, v, alert):
    a.p(ink, u - 5, v - 1, u - 3, v - 6, u + 4, v - 6, u + 6, v - 1, u + 5, v + 5, u, v + 7, u - 4, v + 5); a.p('#5a6d48', u - 3, v - 1, u - 2, v - 4, u + 3, v - 4, u + 4, v, u + 3, v + 4, u, v + 5, u - 3, v + 3)
    a.r('#a9c08a', u - 2, v - 4, 3, 2); a.r(ink, u - 1, v - 9, 4, 4); a.r(plate[3], u, v - 8, 2, 2); a.r(RED if alert else OR, u + 1, v - 1, 2, 2)


# ------------------------------------------------------------------ one cel

def cel(kind, pose, t, i, ang=0, only=None):
    """`only`: a single part (head, torso, armB, armF, legB, legF) with its cut face, for a body taken apart."""
    im = canvas(W, H)
    b = Pen(im, X, Y)
    heavy = kind == 'portShotgun'
    J = pose_of(kind, pose, t, i, ang)
    lean, sy, hip = J['lean'], J['sy'], J['hip']
    a = b.at(lean, sy)
    alert = pose in ('wind', 'strike', 'aim', 'fire', 'ready')
    trousers = {'portMelee': navy, 'portRifle': navy, 'portShotgun': black, 'portBomber': black, 'portDiver': wet}[kind]
    sleeve = {'portMelee': black, 'portRifle': navy, 'portShotgun': black, 'portBomber': navy, 'portDiver': wet}[kind]
    off = -lean
    parts = lambda name: only is None or only == name

    for s, x, y in J['feet']:
        if not parts('legF' if s > 0 else 'legB'): continue
        far = s > 0
        kx, ky = round((x + s * 4) / 2 + 2 + (-y - 5) * .7 + J['squash'] * .57), round((hip + y) / 2)
        segment(b, (s * 4, hip), (kx, ky), 6 + heavy, trousers, far); segment(b, (kx, ky), (x, y), 5 + heavy, trousers, far, kind != 'portDiver')
        if kind != 'portDiver':
            b.p(ink, kx - 3, ky - 5, kx + 6, ky - 6, kx + 6, ky + 1, kx + 2, ky + 5, kx - 4, ky + 1); b.p(plate[1 if far else 2], kx - 2, ky - 4, kx + 5, ky - 4, kx + 4, ky + 1, kx + 1, ky + 3, kx - 2, ky); b.l(plate[2 if far else 3], kx - 1, ky - 4, kx + 4, ky - 4)
            if kind == 'portMelee': b.r(OR if not far else '#9c4f14', x - 4, y - 9, 8, 2)
            b.p(ink, x - 6, y - 4, x + 3, y - 3, x + 10, y + 1, x + 10, y + 5, x - 6, y + 5); b.p(black[1], x - 5, y - 3, x + 1, y - 3, x + 8, y + 1, x + 8, y + 2, x - 5, y + 2); b.l(plate[2], x + 2, y - 2, x + 7, y, x + 8, y + 1); b.l(plate[1], x - 5, y + 4, x + 9, y + 4)
        else:                       # fins
            b.p(ink, x - 5, y - 4, x + 4, y - 3, x + 19, y + 2, x + 20, y + 5, x - 5, y + 5); b.p('#c98a1c' if far else YE, x - 3, y - 2, x + 3, y - 1, x + 17, y + 3, x + 17, y + 4, x - 3, y + 4); b.l(YE2, x, y - 1, x + 15, y + 3)
        if only: b.r(FLESH, s * 4 - 5, hip - 3, 11, 3); b.r(FLESH2, s * 4 - 3, hip - 3, 4, 1)

    def arm(far):
        elbow, hand = J['far' if far else 'near']
        shoulder = ((9 if far else -9) + (2 if far else -2) * heavy, 2)
        segment(a, shoulder, elbow, 5 + heavy, sleeve, far); segment(a, elbow, hand, 4 + heavy, sleeve, far)
        u, v = hand
        glove = {'portMelee': (OR, OR2), 'portBomber': ('#c98a2e', YE2), 'portDiver': (wet[2], wet[3])}.get(kind, (black[2], plate[3]))
        a.p(ink, u - 4, v - 4, u + 3, v - 4, u + 5, v, u + 3, v + 5, u - 3, v + 4); a.r(glove[0], u - 3, v - 3, 6, 6); a.r(glove[1], u - 1, v - 3, 4, 2)
        if not far: pauldron(kind, a.at(*shoulder))
        if only: a.r(FLESH, shoulder[0] - 3, shoulder[1] - 6, 7, 3); a.r(FLESH2, shoulder[0] - 1, shoulder[1] - 6, 3, 1)

    if parts('torso') and only is None: back_gear(kind, a, off)
    if parts('armF'): arm(True)
    if parts('torso'):
        if only: back_gear(kind, a, off)
        torso(kind, a, off, only is not None)
    if parts('head'):
        h = head(kind, alert, False)
        if only: hb = Pen(h, 19, 8); hb.r(FLESH, -5, 24, 9, 3); hb.r(FLESH2, -3, 26, 4, 1)
        if J['tilt']: h = h.rotate(J['tilt'], center=(19, 28))
        im.alpha_composite(h, (round(X + lean - 18 + J['run'] * 2), Y + sy - 34))
    hold = J['hold']
    if only is None and hold and hold[0] == 'gun':
        art = shotgun(alert) if heavy else rifle(alert, not (pose == 'reload' and i in (2, 4, 5)))
        im.alpha_composite(art.rotate(-hold[3], center=(48, 48)), (a.x + hold[1] - 48, a.y + hold[2] - 48))
    if only is None and hold and hold[0] == 'bar': crowbar(a, hold[1], hold[2], hold[3], alert)
    if parts('armB'): arm(False)
    if only is None and hold and hold[0] == 'nade': grenade(a, hold[1] + 2, hold[2] - 3, alert)
    if pose == 'turn' and i == 0: im = im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    im = outline(im)
    im.paste((0, 0, 0, 0), (0, Y, W, H))
    return im


def fallen(kind, k):
    """Going down on the back; the weapon is on the ground beside."""
    base = cel(kind, 'hit', 1, 2)
    im = base.rotate(88 * k, center=(X, Y - 39))
    box = im.getbbox()
    out = canvas(W, H)
    out.alpha_composite(im, (0, Y - box[3]))
    return out


# ------------------------------------------------------------------ sheets

def build(kind):
    clips, images = {}, []
    gun, bomber = kind in ('portRifle', 'portShotgun'), kind == 'portBomber'

    def clip(key, ticks, loop=False, pose=None, ang=0, only=None):
        ids = []
        for i in range(len(ticks)):
            t = i / (len(ticks) if loop else max(1, len(ticks) - 1))
            ids.append(len(images)); images.append(cel(kind, pose or key, t, i, ang))
        clips[key] = dict(frames=ids, ticks=ticks, loop=loop)

    clip('idle', [18, 16, 24, 14, 18, 16], True)
    clip('walk', [7] * 8, True)
    clip('run', [4] * 8, True)
    clip('turn', [3, 3, 3])
    if gun:
        clip('raise', [5, 5])
        for ang in ANGLES:
            clip('aim@%d' % ang, [30], ang=ang, pose='aim')
            clip('fire@%d' % ang, [2, 2, 2] if kind == 'portRifle' else [4, 5, 5], ang=ang, pose='fire')
        clip('reload', [1] * 8)
    elif bomber:
        clip('ready', [7, 7, 8, 16])
        clip('throw', [2, 4, 7, 9])
        clip('reload', [1] * 6)
    else:
        clip('wind', [5, 6, 6, 6, 7])
        clip('strike', [2, 2, 2])
        clip('recover', [6, 7, 7, 8])
    clip('hit', [3, 3, 4])
    clip('knock', [3, 5, 6])
    ids = []
    for k in (.12, .3, .52, .74, .92, 1.0): ids.append(len(images)); images.append(fallen(kind, k))
    clips['fall'] = dict(frames=ids, ticks=[2] * 6, loop=False)
    ids = [len(images)]; images.append(fallen(kind, 1)); clips['dead'] = dict(frames=ids, ticks=[1], loop=False)
    parts = {}
    for name in ('armF', 'legF', 'torso', 'legB', 'head', 'armB'):
        im = cel(kind, 'hit', 0, 0, only=name); x0, y0, x1, y1 = im.getbbox()
        parts[name] = dict(cel=len(images), box=[x0 - X, y0 - Y, x1 - X, y1 - Y]); images.append(im)
    cols = 10
    sheet = canvas(W * cols, H * ceil(len(images) / cols))
    for i, im in enumerate(images): sheet.paste(im, (W * (i % cols), H * (i // cols)))
    q = sheet.quantize(255, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    (q if ImageSame(q, sheet) else sheet).save(OUT / (kind + '.png'), optimize=True)
    return dict(src=kind + '.png', cols=cols, w=W, h=H, anchor=[X, Y], mirror='feet', clips=clips, parts=parts)


def ImageSame(q, im):
    from PIL import ImageChops
    return ImageChops.difference(q.convert('RGBA'), im).getbbox() is None


if __name__ == '__main__':
    manifest = {kind: build(kind) for kind in KINDS}
    (OUT / 'people.json').write_text(json.dumps(manifest, separators=(',', ':')) + '\n')
    print({k: (sum(len(c['frames']) for c in v['clips'].values()) + 6, (OUT / v['src']).stat().st_size) for k, v in manifest.items()})
