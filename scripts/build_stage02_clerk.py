"""The man on the telephone in STAGE 02's opening (AT 파츠 명세 47-52): the company's smuggling clerk. Nobody
high up, no name. After the fight he is packing in his office (클리어 후 시나리오 명세 8): the same man without the telephone.

    python3 scripts/build_stage02_clerk.py      (Python 3 + Pillow)

Same size, joints and limb drawing as the harbour soldiers (build_stage02_people.py): open raincoat over
shirt and tie, pass on a strap, spectacles, thinning hair. Writes assets/characters/stage02/clerk.png / clerk.json.
"""
from math import cos, sin, pi, ceil
import json
from PIL import Image
from stage_pixels import Pen, canvas, outline, ink
from build_stage01_people import segment
from build_stage02_people import OUT, SKIN, SHADE, YE, YE2, TEAL

W, H, X, Y = 128, 112, 64, 110
coat = ('#241c1c', '#4a3a30', '#75604a', '#b39a74')
trouser = ('#12131c', '#262a3a', '#3d4358', '#6d7690')
shirt = ('#4a5566', '#93a3b4', '#cbd6de', '#f2f7f8')
HAIR, HAIR2, TIE, TIE2 = '#2a2226', '#54464a', '#8c2f3a', '#d0586a'
RATE = {'listen': [26, 22, 30, 20], 'talk': [8, 9, 8, 10], 'shock': [4, 5, 60], 'back': [6] * 6, 'gape': [12, 12], 'turn': [4, 4], 'run': [4] * 8, 'shout': [4] * 8,
        'pack': [9, 7, 8, 10, 7, 8], 'packTalk': [8, 7, 8, 7, 8, 7], 'lookBack': [60], 'startle': [4, 4, 60], 'speak': [6, 7, 6, 8], 'afraid': [5, 6, 5, 7], 'retreat': [6] * 6,
        'flinch': [4, 5, 6, 6], 'point': [8, 9], 'pointTalk': [7, 8], 'plead': [6, 7, 6, 7], 'fear': [4, 5, 4, 6], 'dead': [60]}
ONCE = ('shock', 'turn', 'startle')
OFFICE = ('pack', 'packTalk', 'lookBack', 'startle', 'speak', 'afraid', 'retreat', 'flinch', 'point', 'pointTalk', 'plead', 'fear', 'dead')


def head(mood, i):
    im = canvas(40, 40)
    b = Pen(im, 19, 8)
    b.p(ink, -10, 21, -12, 9, -10, 1, -4, -4, 4, -4, 10, 0, 11, 7, 13, 13, 11, 16, 10, 23, 4, 27, -4, 26)
    b.p(SHADE, -7, 20, -8, 9, -4, 3, 6, 2, 9, 7, 10, 14, 8, 22, 3, 25, -3, 24)
    b.p(SKIN, -3, 18, -3, 8, 2, 3, 7, 3, 9, 8, 11, 12, 9, 15, 8, 21, 4, 24, 0, 21)
    b.p(HAIR, -11, 14, -11, 6, -8, 0, -2, -3, 5, -3, 9, 0, 6, 3, -1, 2, -4, 8, -6, 15); b.l(HAIR2, -8, 3, -4, -1, 3, -2); b.l(HAIR2, -9, 9, -7, 5)
    b.p(SHADE, -7, 10, -4, 9, -3, 14, -6, 15); b.r(ink, -5, 11, 1, 2)                       # ear
    wide = mood in ('shock', 'gape', 'shout', 'afraid')
    for x in (1, 7):
        if mood == 'dead': b.r(ink, x - 1, 7, 6, 6); b.r('#c3d8de', x, 8, 4, 4); b.l(ink, x, 10, x + 3, 10); continue
        b.r(ink, x - 1, 7, 6, 6); b.r('#c3d8de', x, 8, 4, 4); b.r(ink, x + (1 if wide else 2), 9, 2 if not wide else 1, 2 if not wide else 1); b.r('#ffffff', x, 8, 1, 1)
    b.l(ink, -4, 10, 0, 9)
    b.l(HAIR, 0, 5 - 2 * wide, 4, 6 - 2 * wide); b.l(HAIR, 7, 6 - 2 * wide, 11, 4 - (2 * wide))
    if mood == 'afraid': b.r(ink, 4, 17, 6, 3); b.r('#f2f7f8', 5, 18, 4, 1)                   # teeth clenched
    elif mood == 'dead': b.l(ink, 5, 18, 8, 18)
    elif wide: b.r(ink, 4, 17, 6, 6 if mood != 'gape' or i else 4); b.r('#6d1f2a', 5, 18, 4, 3); b.r('#f2f7f8', 5, 18, 4, 1)
    elif mood == 'talk' and i % 2: b.r(ink, 4, 17, 6, 4); b.r('#6d1f2a', 5, 18, 4, 2)
    else: b.l(ink, 4, 18, 9, 18 - (mood == 'listen'))
    b.l(HAIR2, 4, 16, 9, 15)                                                              # thin moustache
    b.l('#cfeef2', -3, 4, -4, 7) if wide else None                                        # sweat
    return im


def cel(pose, t, i):
    im = canvas(W, H)
    b = Pen(im, X, Y)
    run, back = pose in ('run', 'shout'), pose in ('back', 'retreat')
    ph = t * 2 * pi
    stride = sin(ph) if run or back else 0
    squash = round(abs(stride) * 3) + {'shock': 4, 'gape': 3, 'turn': 3, 'startle': [6, 0, 3][min(i, 2)], 'speak': 3, 'afraid': 4 + i % 2, 'flinch': 7, 'point': 4, 'pointTalk': 4, 'plead': 9, 'fear': 12 + i % 2, 'pack': 1, 'packTalk': 1}.get(pose, 0) + (round((1 - cos(ph)) * .6) if pose == 'listen' else 0)
    hip, lean = -40 + squash, 8 if run else -5 if back else {'shock': -5 - min(i, 1), 'gape': -6, 'turn': 3, 'talk': 2 + i % 2,
        'pack': 6 + (i in (1, 4)), 'packTalk': 6, 'lookBack': 4, 'startle': -6, 'speak': -3 + i % 2, 'afraid': -4, 'flinch': -9, 'point': -4, 'pointTalk': -4 + i % 2, 'plead': 3, 'fear': -7, 'dead': 0}.get(pose, 1)
    sy = hip - 24
    a, off = b.at(lean, sy), -lean
    feet = []
    for s in (1, -1):
        x, y = s * 8, -5
        if run: x = s * round(3 + stride * 16); y -= round(max(0, s * cos(ph)) * 14)
        if back: x = s * round(4 - stride * 9); y -= round(max(0, -s * cos(ph)) * 4)
        if pose in ('shock', 'gape', 'startle', 'flinch', 'fear'): x = s * 11 - 2
        feet.append((s, x, y))
    for s, x, y in feet:
        far = s > 0
        kx, ky = round((x + s * 4) / 2 + 2 + (-y - 5) * .7 + squash * .5), round((hip + y) / 2)
        segment(b, (s * 4, hip), (kx, ky), 6, trouser, far); segment(b, (kx, ky), (x, y), 5, trouser, far)
        b.p(ink, x - 6, y - 3, x + 3, y - 3, x + 10, y + 2, x + 10, y + 5, x - 6, y + 5); b.p('#3a2620', x - 5, y - 2, x + 2, y - 2, x + 8, y + 2, x + 8, y + 3, x - 5, y + 3); b.l('#7a5644', x + 1, y - 1, x + 6, y + 1)

    phone = pose in ('listen', 'talk', 'shock', 'back')
    notes = False
    near = ((-16, 7), (-6, -10)) if phone else ((-9, 13), (-3, 27))                       # the near hand holds the telephone to the ear
    far = ((13, 12), (14, 26))
    if pose == 'talk': far = [((14, 11), (20, 18)), ((15, 9), (24, 6)), ((14, 10), (22, 12)), ((15, 7), (25, 1))][i]
    if pose == 'shock': far = ((15, 9), (22, 0 - i))
    if back: far = ((14, 9), (22, 3 + round(stride)))
    if pose == 'gape': near = ((-14, 9), (-12, 23)); far = ((15, 9), (22, 1 + i))
    if run: near = ((-9 + round(10 * stride), 12), (-2 + round(14 * stride), 17)); far = ((9 - round(10 * stride), 12), (14 - round(14 * stride), 15))
    if pose == 'shout' and i % 8 < 8: far = ((14, 4), (24, -8))                            # waves them over

    if pose in ('pack', 'packTalk'):                                                       # from the desk into the bag, out again
        near = [((-2, 12), (16, 8)), ((2, 13), (21, 12)), ((0, 12), (19, 7)), ((-6, 12), (6, 16)), ((-4, 12), (10, 10)), ((-2, 11), (15, 4))][i]
        far = [((16, 9), (25, 12)), ((16, 7), (25, 3)), ((15, 8), (24, 0)), ((16, 9), (26, 8)), ((16, 10), (26, 13)), ((16, 9), (25, 10))][i]
        notes = i in (0, 4, 5)
    if pose == 'lookBack': near, far = ((-3, 12), (13, 10)), ((16, 9), (25, 12))
    if pose == 'startle': near, far = [(((-15, 6), (-13, -8)), ((16, 5), (22, -8))), (((-16, 4), (-15, -13)), ((17, 3), (22, -13))), (((-14, 8), (-9, 16)), ((15, 8), (21, 0)))][min(i, 2)]
    if pose == 'speak': near, far = ((-12, 11), (-3, 17 - i % 2)), ((14, 9), (23, [3, 0, 4, -2][i]))
    if pose in ('afraid', 'retreat'): near, far = ((-11, 11), (2, 12 + i % 2)), ((14, 10), (20, 1 + i % 2))
    if pose == 'flinch': near, far = ((-6, 7), (8, -6 + i % 2)), ((15, 4), (18, -14 + i % 2))
    if pose in ('point', 'pointTalk'): near, far = ((-12, 11), (0, 15)), ((16, 3), (31, 0 - i % 2))
    if pose == 'plead': near, far = ((-3, 12), (15, 3 - i % 2)), ((15, 11), (18, 2 - i % 2))
    if pose == 'fear': near, far = ((-4, 8), (11, -4 + i % 2)), ((15, 5), (19, -11 - i % 2))
    if pose == 'dead': near, far = ((-15, 10), (-21, 22)), ((12, 13), (9, 27))

    def arm(is_far):
        elbow, hand = far if is_far else near
        sh = ((9 if is_far else -9), 2)
        segment(a, sh, elbow, 5, coat, is_far); segment(a, elbow, hand, 4, coat, is_far)
        u, v = hand
        if notes and not is_far: a.r(ink, u - 1, v - 9, 12, 8); a.r('#6f9a72', u, v - 8, 10, 6); a.r('#a9cda2', u, v - 8, 10, 1); a.r('#e9dcc0', u + 4, v - 8, 3, 6)
        if is_far and pose in ('point', 'pointTalk'): a.p(ink, u, v - 3, u + 9, v - 3, u + 9, v + 1, u, v + 1); a.r(SKIN, u, v - 2, 8, 2)
        a.p(ink, u - 4, v - 4, u + 3, v - 4, u + 4, v, u + 2, v + 4, u - 3, v + 4); a.r(SHADE if is_far else SKIN, u - 3, v - 3, 5, 6); a.r(SKIN, u - 1, v - 3, 3, 2)

    flap = round(6 * abs(stride)) if run else 0
    a.p(ink, -11 + off, 18, -14 + off - flap, 44 - flap // 2, off + 2 - flap, 43, off + 4, 20); a.p(coat[0], -10 + off, 18, -12 + off - flap, 42 - flap // 2, off - flap, 41, off + 2, 20)
    arm(True)
    a.p(ink, -11, -1, -4, -5, 7, -4, 12, 1, 11, 14, 11 + off, 30, off - 12, 30, -10 + off, 18)
    a.p(shirt[1], -2, -4, 7, -3, 9, 14, 7 + off, 28, off - 2, 28); a.p(shirt[2], 1, -3, 7, -2, 8, 13, 5 + off, 27, off + 1, 26); a.l(shirt[3], 7, 0, 8, 12)
    a.p(ink, 2, -3, 6, -3, 7, 15, 5, 19, 3, 15); a.p(TIE, 3, -2, 5, -2, 6, 14, 5, 17, 4, 14); a.l(TIE2, 4, 0, 5, 12)
    a.p(coat[1], -10, 0, -4, -4, 0, -4, -1, 10, off - 1, 40 - flap // 3, off - 12 - flap // 2, 41 - flap // 2, -9 + off, 18); a.p(coat[2], -8, 1, -4, -3, -2, -3, -3, 9, off - 4, 37 - flap // 3, off - 8, 37 - flap // 3, -5, 14); a.l(coat[3], -2, -3, -2, 9, off - 2, 36 - flap // 3)
    a.p(coat[1], 8, -3, 12, 1, 11, 14, 12 + off, 38, 7 + off, 38, 8, 12); a.l(coat[2], 9, 0, 9, 13, 8 + off, 36)
    a.r(ink, off - 10, 21, 20, 4); a.r('#6b4a2c', off - 1, 22, 9, 2); a.r(YE, off + 4, 22, 2, 2)
    a.l(TEAL, -3, -3, 1, 13); a.r(ink, 0, 13, 7, 8); a.r('#dfe9ee', 1, 14, 5, 6); a.r('#1f8f9c', 1, 14, 5, 2); a.r(SHADE, 2, 17, 2, 2)
    mood = {'run': 'gape', 'back': 'shock', 'turn': 'gape', 'pack': 'listen', 'packTalk': 'talk', 'lookBack': 'listen', 'startle': 'gape', 'speak': 'gape', 'retreat': 'afraid', 'flinch': 'afraid', 'point': 'afraid', 'pointTalk': 'gape', 'plead': 'gape', 'fear': 'afraid'}.get(pose, pose)
    h = head(mood, i % 2 if pose in OFFICE else i)
    if pose == 'lookBack': h = h.transpose(Image.FLIP_LEFT_RIGHT)
    tilt = {'run': -8, 'shout': 6, 'listen': -3, 'shock': 7, 'back': 5, 'pack': -7, 'packTalk': -3, 'startle': 7, 'retreat': 5, 'flinch': 10, 'fear': 4, 'plead': 5, 'dead': 4}.get(pose, 0)
    if tilt: h = h.rotate(tilt, center=(19, 28))
    im.alpha_composite(h, (round(X + lean - 18 + (2 if run else 0)), Y + sy - 34))
    if phone:
        u, v = near[1]
        a.p(ink, u - 3, v - 12, u + 2, v - 12, u + 5, v + 2, u, v + 3); a.p('#232c3a', u - 2, v - 11, u + 1, v - 11, u + 3, v, u + 1, v + 1); a.l('#6f8296', u - 1, v - 11, u + 1, v - 2)
    arm(False)
    if pose == 'dead':                                                                    # on his back, knees a little bent: the standing drawing laid down
        body = im.crop((X - 40, Y - 104, X + 40, Y + 6)).rotate(90, expand=True)
        low = body.getbbox()[3]
        im = canvas(W, H); im.alpha_composite(body, (X - 56, Y - low))
    im = outline(im)
    im.paste((0, 0, 0, 0), (0, Y, W, H))
    return im


if __name__ == '__main__':
    images, clips = [], {}
    for pose, ticks in RATE.items():
        n = len(ticks)
        clips[pose] = dict(frames=list(range(len(images), len(images) + n)), ticks=ticks, loop=pose not in ONCE)
        images += [cel(pose, k / n, k) for k in range(n)]
    cols = 8
    sheet = canvas(W * cols, H * ceil(len(images) / cols))
    for k, im in enumerate(images): sheet.paste(im, (W * (k % cols), H * (k // cols)))
    sheet.save(OUT / 'clerk.png', optimize=True)
    (OUT / 'clerk.json').write_text(json.dumps(dict(src='clerk.png', cols=cols, w=W, h=H, anchor=[X, Y], clips=clips), separators=(',', ':')) + '\n')
    print(len(images), sheet.size)
