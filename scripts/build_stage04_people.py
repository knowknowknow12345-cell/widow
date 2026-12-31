"""The three of STAGE 04's opening (명세 4) in full body, dots: 장윤지 and two researchers without names.

    python3 scripts/build_stage04_people.py [preview.png]      (Python 3 + Pillow)

Writes assets/characters/stage04/labPeople.png / labPeople.json. Poses: stand, talk (the same, speaking), alarm (turned round
from the desk, hands up), point (at the screens), type (at the desk, seen from the side), back (장윤지 looking up at the screens).
"""
from math import sin, pi
import json, sys
from PIL import Image
from stage_pixels import Pen, canvas, outline, ink
from build_stage01_people import segment
from biolab_pixels import OUT

W, H, X, Y = 112, 118, 52, 116
coat = ('#53635c', '#93a49b', '#cfd9d2', '#f6faf6')
dark = ('#0b0e10', '#171c1f', '#262e30', '#3f4b4a')
trouser = ('#12181a', '#232d2f', '#384647', '#5a6d6a')
PALE, PALES = '#eeeae6', '#b6b8c0'
FACES = {'researcherA': ('#d9a583', '#a06f58', '#2a2522', '#4d443c'), 'researcherB': ('#c99676', '#8f6250', '#4a3626', '#74583c')}
POSES = {'stand': 4, 'talk': 4, 'alarm': 4, 'point': 4, 'type': 4, 'back': 4}
TICKS = {'stand': [40, 26, 44, 26], 'talk': [8, 7, 9, 8], 'alarm': [8, 7, 8, 7], 'point': [8, 7, 9, 7], 'type': [6, 5, 7, 5], 'back': [44, 30, 46, 30]}


def head_man(who, i, open_, up):
    im = canvas(40, 40); b = Pen(im, 19, 8); skin, shade, hair, hair2 = FACES[who]
    b.p(ink, -10, 21, -12, 9, -10, 1, -4, -4, 4, -4, 10, 0, 11, 7, 13, 13, 11, 16, 10, 23, 4, 27, -4, 26)
    b.p(shade, -7, 20, -8, 9, -4, 3, 6, 2, 9, 7, 10, 14, 8, 22, 3, 25, -3, 24); b.p(skin, -3, 18, -3, 8, 2, 3, 7, 3, 9, 8, 11, 12, 9, 15, 8, 21, 4, 24, 0, 21)
    if who == 'researcherA':
        b.p(hair, -12, 16, -13, 6, -9, -2, -2, -6, 7, -5, 12, 0, 11, 6, 7, 3, 2, 5, -3, 4, -6, 10, -7, 17); b.l(hair2, -9, 2, -4, -3, 4, -3); b.l(hair2, -10, 9, -8, 4); b.p(hair, 4, 2, 8, 8, 10, 2)
        for x in (1, 7): b.r(ink, x - 1, 8, 6, 6); b.r('#cfe6de', x, 9, 4, 4); b.r(ink, x + (1 if up else 2), 10, 2, 2)
        b.l(ink, -5, 10, 0, 10)
    else:
        b.p(hair, -11, 15, -12, 5, -8, -2, 0, -5, 8, -3, 11, 3, 9, 6, 5, 2, -2, 3, -5, 9, -7, 15); b.l(hair2, -8, 1, -2, -3, 6, -2)
        for x in (2, 7): b.r(ink, x, 9, 3, 4); b.r('#ffffff', x, 9, 2, 2)
        b.l(hair, 1, 7, 5, 6 if up else 7); b.l(hair, 7, 6 if up else 7, 10, 7); b.p(hair2, 1, 21, 9, 20, 7, 25, 2, 25)
    b.p(shade, -7, 11, -4, 10, -3, 15, -6, 16)
    if open_: b.r(ink, 4, 17, 6, 5); b.r('#6d1f2a', 5, 18, 4, 3); b.r('#f2f7f8', 5, 18, 4, 1)
    else: b.l(ink, 4, 19, 9, 18)
    return im


def head_yunji(view, i, open_):
    """`view`: 'side' three quarters, 'back' the hair only."""
    im = canvas(56, 72); b = Pen(im, 27, 10); hair, sh, li = '#17191f', '#0c0d11', '#4b5a56'; s = [0, 1, 0, -1][i % 4]
    # the long hair behind
    if view == 'behind': b.p(sh, -12, 4, -15, 18, -18 + s, 34, -14, 32, -15 + s, 50, -10, 42, -8 + s, 57, -4, 40, 8, 40, 10, 30, 11, 6); b.l(li, -13, 20, -14, 34); return im
    if view == 'back': b.p(sh, -13, 4, -16, 18, -19 + s, 34, -14, 30, -16 + s, 50, -9, 42, -6 + s, 56, -2, 44, 3, 52, 5, 40, 12 - s, 50, 11, 34, 17, 40, 14, 18, 12, 4)
    if view == 'back':
        b.p(hair, -13, 22, -13, 6, -8, -4, 0, -7, 8, -4, 13, 6, 13, 24, 16, 38, 10, 32, 10 - s, 48, 4, 38, 1 + s, 54, -4, 40, -9 + s, 48, -10, 34, -17, 40)
        for x, y, z in ((-8, 2, 30), (-3, -2, 38), (3, -3, 40), (8, 3, 28)): b.l(sh, x, y + 6, x - 1 + s, z)
        for x, y in ((-6, 3), (0, 0), (6, 3)): b.l(li, x, y, x - 1, y + 7)
        return im
    b.p(ink, -9, 21, -10, 8, -6, 2, 6, 1, 10, 8, 11, 13, 9, 22, 4, 27, -3, 25)
    b.p(PALES, -7, 20, -8, 8, 6, 3, 9, 8, 10, 13, 8, 21, 4, 25, -2, 24); b.p(PALE, -2, 19, -3, 9, 6, 6, 9, 9, 10, 13, 8, 20, 4, 24, 0, 22)
    # white eyes in dark lids, the tired shadow under them
    for x, w in ((0, 5), (7, 3)): b.r(ink, x - 1, 10, w + 1, 2); b.r('#ffffff', x, 12, w - 1, 3); b.r('#9aa8a8', x + w // 2, 12, 1, 3); b.r('#a99fae', x, 15, w - 1, 1)
    if open_: b.r('#4a2a34', 4, 20, 3, 2)
    else: b.l('#6b565e', 4, 20, 7, 20)
    # fringe and side locks
    b.p(hair, -13, 14, -13, 4, -8, -5, 0, -8, 8, -5, 12, 3, 12, 10, 10, 13, 9, 6, 7, 12, 5, 5, 3, 13, 1, 5, -2, 14, -4, 7, -5, 18, -6 + s, 32, -9, 25, -11 + s, 36, -13, 22); b.p(hair, 10, 4, 13, 10, 13, 22, 11 - s, 31, 10, 18)
    for x, y in ((-7, 0), (-2, -3), (4, -3), (9, 1)): b.l(li, x, y, x - 2, y + 6)
    b.l(li, -9, 14, -9, 24); b.p(hair, -6, -5, -13, -5, -16, 1, -11, 0); b.p(hair, 7, -5, 13, -3, 16, 3, 11, 1)
    return im


def cel(who, pose, i):
    yun = who == 'jang_yunji'; im = canvas(W, H); b = Pen(im, X, Y); talk = pose in ('talk', 'alarm', 'point'); br = [0, 0, 1, 1][i] if pose in ('stand', 'back', 'talk') else i % 2
    lean = {'alarm': -3, 'point': 3, 'type': 7}.get(pose, 0); hip = -44 + (2 if pose == 'alarm' else 0); sy = hip - 26 + br; back = pose == 'back'
    if yun and not back: im.alpha_composite(head_yunji('behind', i, False), (X + lean - 27, Y + sy - 37))
    # legs
    for s in (1, -1):
        x = s * (9 if pose in ('alarm', 'point') else 5) + (2 if pose == 'type' else 0); k = ((s * 4 + x) / 2 + (0 if back else 2), (hip - 5) / 2)
        segment(b, (s * 4, hip), k, 6, dark if yun else trouser, s > 0); segment(b, k, (x, -6), 5, dark if yun else trouser, s > 0)
        d = 0 if back else 6
        b.p(ink, x - 5, -5, x + 4, -5, x + 4 + d, 0, x + 4 + d, 2, x - 5, 2); b.p('#2c3233', x - 4, -4, x + 3, -4, x + 2 + d, 1, x - 4, 1)
    a = b.at(lean, sy); off = -lean
    far, near = ((12, 13), (11, 27)), ((-12, 13), (-8, 27))
    if pose == 'talk' and not yun: far = ((13, 11), ([19, 21, 20, 18][i], [17, 12, 15, 10][i]))
    if pose == 'alarm': near, far = ((-15, 9), (-19, [-6, -9, -5, -8][i])), ((15, 8), (22, [-3, -7, -4, -9][i]))
    if pose == 'point': far = ((16, 3), (31, [-9, -10, -8, -11][i]))
    if pose == 'type': near, far = ((-3, 14), (17, [15, 17, 14, 16][i])), ((14, 12), (25, [16, 14, 17, 15][i]))
    if yun: near, far = ((-12, 13), (-6, 25)), ((12, 13), (9, 25))

    def arm(f):
        e, h = far if f else near; sh = ((9 if f else -9), 3)
        segment(a, sh, e, 5, coat, f); segment(a, e, h, 4, coat, f)
        if yun: return                                                                    # hands in the pockets of the coat
        u, v = h; sk, sd = FACES[who][:2]
        if pose == 'point' and f: a.p(ink, u, v - 3, u + 9, v - 5, u + 9, v - 2, u, v + 2); a.l(sk, u, v - 1, u + 8, v - 3, w=2)
        a.p(ink, u - 4, v - 4, u + 3, v - 4, u + 4, v, u + 2, v + 4, u - 3, v + 4); a.r(sd if f else sk, u - 3, v - 3, 5, 6); a.r(sk, u - 1, v - 3, 3, 2)

    if not back: arm(True)
    fl = 1 if i in (1, 2) else 0
    if back:                                                                              # the coat from behind: one long plane, a slit
        a.p(ink, -13, 1, -5, -5, 5, -5, 13, 1, 13, 26, 15 + fl, 58, -14 - fl, 58, -13, 26); a.p(coat[1], -12, 2, -5, -4, 5, -4, 12, 2, 12, 26, 14 + fl, 57, -13 - fl, 57, -12, 26); a.p(coat[2], -11, 2, -4, -4, 3, -4, 5, 24, 5, 56, -11, 56, -10, 24)
        a.l(coat[0], 0, 30, 0, 56); a.l(coat[0], -9, 23, 9, 23); a.r(coat[3], -10, 2, 1, 20)
        arm(True); arm(False)
        for sx in (-1, 1): a.l(ink, sx * 7, 26, sx * 11, 23, w=2)
    else:
        a.p(ink, -12, 0, -4, -5, 7, -4, 12, 1, 12, 14, 13 + off, 58 - lean // 2, off - 13 - fl, 58 - lean // 2, -12 + off, 18)
        a.p(dark[1] if yun else '#3a544a', -3, -4, 7, -3, 9, 14, 8 + off, 34, off - 2, 34); a.p(dark[2] if yun else '#5b7d6e', 1, -3, 6, -3, 8, 13, 6 + off, 30, off + 1, 28)
        a.p(trouser[0] if not yun else dark[0], off - 2, 28, 8 + off, 28, 7 + off, 57, off + 1, 57)
        a.r(ink, off - 3, 27, 12, 3); a.r('#8f9a94', off + 3, 27, 3, 3)
        a.p(coat[1], -11, 1, -4, -4, 0, -4, -1, 12, off - 1, 56 - fl, off - 12 - fl, 57, -11 + off, 18); a.p(coat[2], -9, 1, -4, -3, -2, -3, -3, 11, off - 3, 55 - fl, off - 8, 55, -6, 16); a.l(coat[3], -2, -3, -2, 11, off - 2, 54 - fl); a.l(coat[0], -8, 26, -8 + off, 54)
        a.p(coat[1], 8, -3, 12, 1, 11, 14, 12 + off, 57, 7 + off, 57, 8, 14); a.l(coat[3], 9, 0, 9, 14, 8 + off, 55)
        a.p(coat[2], -4, -4, -1, -4, 1, 6, -3, 9); a.p(coat[2], 7, -4, 9, -2, 9, 8, 6, 5)
        a.l('#3f7a5c', -2, -3, 2, 11); a.l('#3f7a5c', 6, -3, 4, 11); a.r(ink, 0, 11, 7, 8); a.r('#e6ece8', 1, 12, 5, 6); a.r('#4b8a69', 1, 12, 5, 2)
    if yun:
        h = head_yunji('back' if back else 'side', i, pose == 'talk' and i % 2 == 1)
        if not back: arm(False); a.l(ink, -11, 23, -2, 27, w=2)
        im.alpha_composite(h, (X + lean - 27, Y + sy - 37))
    else:
        h = head_man(who, i, talk and i % 2 == 0, pose in ('alarm', 'point')); t = {'type': -8, 'alarm': 3, 'point': 4}.get(pose, 0)
        if t: h = h.rotate(t, center=(19, 28))
        im.alpha_composite(h, (X + lean - 18, Y + sy - 34)); arm(False)
    im = outline(im); im.paste((0, 0, 0, 0), (0, Y + 1, W, H))
    return im


if __name__ == '__main__':
    images, people = [], {}
    for who in ('researcherA', 'researcherB', 'jang_yunji'):
        people[who] = {}
        for pose, n in POSES.items():
            people[who][pose] = dict(frames=list(range(len(images), len(images) + n)), ticks=TICKS[pose], loop=True); images += [cel(who, pose, i) for i in range(n)]
    cols = 12; sheet = canvas(W * cols, H * ((len(images) + cols - 1) // cols))
    for i, im in enumerate(images): sheet.paste(im, (W * (i % cols), H * (i // cols)))
    sheet.save(OUT / 'labPeople.png', optimize=True)
    (OUT / 'labPeople.json').write_text(json.dumps(dict(src='labPeople.png', cols=cols, w=W, h=H, anchor=[X, Y], people=people), separators=(',', ':')))
    if len(sys.argv) > 1:
        bg = Image.new('RGBA', sheet.size, '#33463f'); bg.alpha_composite(sheet); bg.resize((sheet.width, sheet.height)).save(sys.argv[1])
