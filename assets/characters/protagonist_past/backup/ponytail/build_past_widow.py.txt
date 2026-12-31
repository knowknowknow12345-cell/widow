#!/usr/bin/env python3
"""
Widow of the past, in-game parts (과거 위도우 인게임 도트): cut from ONE picture of the user's,
assets/characters/protagonist_past/source/reference_4head.webp (never written to), onto the joints of the present Widow
(same bone names, same part names, same draw order: scripts/build_4head*.py), so that every clip in animations.json plays.

    python3 scripts/build_past_widow.py [--map]

  1. the picture is reduced once to 96 px standing, like the present one: one cell = one game pixel, the most frequent colour
     of a small palette read off the picture. Each region only knows its own colours, which takes out the pink fringe,
     the grey residue around the hair and the compression noise.
  2. EDITS: the few pixels that are smaller than a cell in the picture (beauty mark, mouth, buttons, buckles, the ribs of
     the turtleneck and cuffs) are put where they sit in the picture.
  3. labels: every opaque pixel belongs to exactly one part (LABEL RULES follow the outlines), so the parts at rest give
     the picture back pixel for pixel.
  4. HIDDEN: what the cardigan, the arm and the hair cover is completed under them with the colours beside it (whole thigh,
     hips, jumper, sleeve ends ...). Hidden at rest; no joint opens when it turns.
  5. from behind (recollections): BACK parts, made of the same pixels: hair over the face, cardigan over the front.

Outputs: parts/*.png, rig.json, parts/manifest.json, source/reference_4head_game.png, source/reference_4head_back.png,
screenshots/past-widow-parts.png.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_4head as b4  # noqa: E402
import build_4head_ref as r4  # noqa: E402

BASE = os.path.join(b4.ROOT, 'assets/characters/protagonist_past')
SRC, OUT = os.path.join(BASE, 'source/reference_4head.webp'), os.path.join(BASE, 'parts')
HEAD_TOP, SOLE, LEFT = 191, 1397, 4          # source px: top of the head without the ponytail, soles, first column
CELL = (SOLE - HEAD_TOP + 1) / 96
TOP = HEAD_TOP - int(round(CELL * 5))        # five rows for the ponytail above the head
SOLE_ROW, ORIGIN_X = 100, 46                 # as the present Widow: rig = (column - 46, row - 101)

PAL = {'#': (38, 28, 38), '%': (63, 46, 64), 'p': (98, 76, 98), 'q': (165, 138, 160), 'u': (203, 176, 196), 'W': (249, 226, 240),
       'x': (222, 196, 206), 'k': (168, 137, 115), 'K': (118, 95, 82), 'i': (71, 56, 49), 'j': (74, 63, 94), 'J': (50, 40, 62),
       's': (252, 212, 202), 'S': (240, 170, 160), 'e': (227, 64, 118), 'E': (150, 25, 75), 'M': (115, 46, 65),
       'b': (104, 86, 101), 'm': (150, 122, 124), 'z': (253, 251, 253)}
KEYS, COL = list(PAL), np.array(list(PAL.values()))

# (row, column, pixels). ' ' keeps what is there.
EDITS = [
    # hair ends and the nape: hair, not skin or denim
    (44, 33, 'k'), (45, 28, 'uW'), (46, 28, 'WW'), (47, 28, 'W%'), (33, 34, 'p'), (34, 34, 'p'),
    # far eye, beauty mark, mouth
    (24, 51, 'ee'), (25, 44, '#'), (27, 48, 'MM'),
    # chin line, then the turtleneck
    (30, 44, 'WxWx#'), (31, 43, '#WxWx#'), (32, 43, '#WxWx#'), (33, 43, '##uWu#'),
    # ribs of the jumper
    (35, 47, 'x'), (36, 47, 'x'), (37, 48, 'x'), (38, 48, 'x'), (34, 48, 'x'), (35, 50, 'x'), (36, 51, 'x'), (37, 51, 'x'), (38, 51, 'x'),
    (43, 46, 'WWxWW'), (44, 46, 'WWxWW'), (45, 46, 'WWxWW'), (46, 46, 'WWxWu'), (47, 45, 'WWWxWWW'), (48, 46, 'uWxWuW'), (49, 46, 'WuuuuWW'), (50, 45, 'WWWxWWxW'), (51, 46, 'WWxWW'),
    # the lining between her legs is one pixel wide here: shade
    (66, 45, '#'), (67, 45, '#'),
    # buttons down the front edge of the cardigan
    (39, 38, 'k'), (39, 41, 'kk#'), (40, 41, '#Kkk'), (41, 42, 'kk'), (45, 42, 'kKk'), (46, 42, 'kkk'), (51, 41, 'kkKk'), (52, 42, 'kk'), (56, 40, 'kkKk'), (60, 41, 'k'), (61, 40, 'kKk'), (57, 41, 'kkk'),
    # cuff, pocket and hem
    (55, 30, 'kKkKk'), (56, 30, 'kKkKk'), (58, 37, 'KKKK'), (58, 41, 'kk'), (61, 37, 'Kkk'), (62, 38, 'k'),
    (64, 36, 'KKKKKK'), (65, 35, 'kKkKkKkk'), (66, 37, 'KkKkKk'),
    # far sleeve, cuff and hand: one outline
    (53, 56, '#kk#'), (54, 56, '#kkk#'), (55, 56, '#kkk#'), (56, 56, 'kKkK#'), (57, 56, 'kKkK#'), (58, 56, 'k###'), (59, 56, 'k#ss#'), (60, 56, 'k#sss#'), (61, 56, 'k#s#s#'), (62, 56, 'k#sss#'), (63, 56, 'k#ss#.'), (64, 56, 'k###.'), (65, 56, 'k#.'), (66, 56, 'k#.'),
    # seam down the back of the jeans
    (71, 36, 'm'), (72, 36, 'm'), (73, 35, 'm'), (74, 35, 'm'), (75, 34, 'm'), (76, 33, 'm'), (77, 34, 'm'), (78, 33, 'm'), (79, 33, 'm'), (80, 33, 'm'), (81, 33, 'm'), (82, 33, 'm'), (83, 32, 'm'), (84, 31, 'm'), (85, 30, 'm'),
    (75, 47, 'm'), (77, 46, 'm'), (78, 46, 'm'), (79, 46, 'm'), (80, 46, 'm'), (81, 46, 'm'), (54, 49, 'j'), (55, 49, 'J'),
    # boots: buckles, shine
    (86, 30, '#j'), (88, 28, '%qqq'), (89, 28, '%q#q#b#'), (90, 28, '%qqq'), (92, 29, '#'), (96, 29, '#'), (95, 33, '#'), (94, 32, 'b'), (93, 32, 'b'), (92, 32, 'b'),
    (88, 48, 'qqq'), (89, 48, 'q#q'), (90, 48, 'qqq#'), (93, 47, 'b'), (94, 47, 'b'),
]


def poly(*pts):
    im = Image.new('L', (W, H), 0)
    ImageDraw.Draw(im).polygon(pts, fill=1, outline=1)
    return np.array(im) > 0


W, H = 84, 101


def picture():
    """Character map of the reduced picture ('.' = nothing)."""
    a = b4.load(SRC)
    op = a[..., 3] > 0
    lab, n = ndimage.label(op)
    a[lab != 1 + int(np.argmax(ndimage.sum(op, lab, range(1, n + 1)))), 3] = 0      # loose residue around her
    Y, X = np.mgrid[0:a.shape[0], 0:a.shape[1]]

    def only(chars):
        sub = [KEYS.index(c) for c in chars]
        i = b4.quantize(a, COL[sub])
        return np.where(i >= 0, np.array(sub)[i], -1)
    idx = only('#%jJbkKisW')
    for m, chars in (
        ((X > 555) & (X < 700) & (Y >= 505) & (Y < 785), '#%Wuk'),                     # jumper
        ((Y > 850) & (Y < 985) & ((X < 440) | (X > 722)), '#%sSkKi'),                  # hands
        ((Y >= 985) & (Y < 1205), '#%jJki'), (Y > 1205, '#%bqj'),                      # jeans, boots
        (((X < 430) & (Y < 830) & ~((X >= 355) & (Y >= 690))) | ((Y < 545) & (X < 500)) | (Y < 400), '#%pquW'),  # hair
        ((Y >= 500) & (Y < 600) & (X >= 640) & (X < 700), '#%pquWk'),
        (((X >= 470) & (Y >= 330) & (Y < 520)) | ((X > 465) & (X < 510) & (Y > 390) & (Y < 470)), '#%pquWsSeEz'),  # face, ear
    ):
        idx = np.where(m, only(chars), idx)
    r, _ = b4.clean(b4.reduce(idx[TOP:SOLE + 1, LEFT:], COL, CELL))
    inv = {v: k for k, v in PAL.items()}
    C = np.array([[inv[tuple(int(v) for v in p[:3])] if p[3] else '.' for p in row] for row in r])[:H, :W]
    for y, x, s in EDITS:
        for i, c in enumerate(s):
            if c != ' ':
                C[y, x + i] = c
    C[69:87][C[69:87] == 'k'] = 'm'                                  # the seam of the jeans, not khaki
    return C


# ----------------------------------------------------------------- LABEL RULES (columns / rows of the map, --map)
def label(C):
    arm = poly((34, 33), (40, 33), (41, 38), (39, 43), (37, 48), (37, 52), (35, 57), (35, 58), (33, 65), (27, 65), (27, 50), (31, 44), (33, 38))
    far = poly((53, 35), (55, 36), (57, 46), (60, 52), (62, 64), (57, 64), (57, 60), (57, 53), (53, 50), (53, 42))
    col, row = np.arange(W)[None, :], np.arange(H)[:, None]
    far = (far | ((col == 56) & (row >= 53) & (row <= 57))) & ~((col == 56) & (row >= 58))
    pony_x = [(6, 38), (8, 36), (9, 34), (10, 33), (12, 32), (13, 31), (17, 30), (21, 29), (27, 30), (34, 32), (39, 33), (43, 31), (46, 30), (50, 29), (60, 27)]
    L = np.full((H, W), '', object)
    for y, x in zip(*np.nonzero(C != '.')):
        c, px = C[y, x], next((v for r, v in pony_x if y <= r), -1)
        if y <= 54 and x <= px: n = 'ponytail'
        elif y <= 29 or (y <= 34 and x <= 34 and c in '%pquJ') or (y <= 34 and 39 <= x <= 43 and c in 'W%pq#' and x <= 43 and not (y >= 33 and x >= 43) and not (y >= 31 and x == 43)) or (y <= 36 and x >= 51 and c in 'W%pqu'): n = 'head_base'
        elif y <= 32 and 43 <= x <= 49: n = 'neck'
        elif y <= 34 and 43 <= x <= 50: n = 'collar'
        elif arm[y, x]: n = 'upper_arm_near' if y <= 46 else 'forearm_near' if y <= 57 else 'hand_near'
        elif far[y, x]: n = 'upper_arm_far' if y <= 47 else 'forearm_far' if y <= 58 else 'hand_far'
        elif 35 <= y <= 41 and x >= 44: n = 'bust'
        elif y <= 52 and x <= 45: n = 'jacket_near'
        elif y <= 52 and x <= 51: n = 'torso'
        elif y <= 52: n = 'jacket_far'
        elif x >= 57 and 58 <= y <= 64: n = 'hand_far'
        elif x >= 55 and y <= 68: n = 'jacket_tail_far'
        elif c in 'ki' and x >= 45 and 60 <= y <= 68: n = 'jacket_tail_far'
        elif x <= 43 and y <= 68 and (c in 'kKi' or x <= [44, 44, 44, 44, 44, 43, 43, 42, 42, 42, 42, 42, 42, 41, 41, 41][y - 53]): n = 'jacket_tail_near'
        elif y <= 58 and x <= 54: n = 'pelvis'
        elif y <= 76: n = 'thigh_near' if x <= 44 or (x <= 46 and y <= 64) else 'thigh_far'
        elif y <= 91: n = 'shin_near' if x <= 42 else 'shin_far'
        else: n = 'foot_near' if x <= 42 else 'foot_far'
        L[y, x] = n
    return L


PONY_CUTS = {'ponytail_root': (0, 19), 'ponytail_middle': (18, 35), 'ponytail_tip': (34, 60)}
EYES = {'eye_near': (40, 21, 48, 24), 'eye_far': (51, 21, 55, 24)}
FACE_SKIN = 's'

# (part, outline?, colour, polygon): goes under every part drawn above it, never over the part's own or lower pixels
HIDDEN = [
    ('thigh_near', 1, 'j', [(39, 56), (48, 56), (48, 62), (45, 67), (42, 71), (39, 78), (34, 78), (35, 70), (37, 63)]),
    ('thigh_far', 1, 'j', [(46, 55), (56, 55), (56, 63), (53, 70), (51, 78), (46, 78), (46, 70)]),
    ('pelvis', 1, 'j', [(38, 51), (55, 51), (55, 62), (52, 64), (41, 64), (38, 60)]),
    ('torso', 1, 'u', [(40, 33), (52, 33), (55, 37), (53, 44), (53, 53), (39, 53), (39, 42)]),
    ('jacket_near', 1, 'k', [(36, 32), (44, 32), (44, 54), (35, 54), (35, 38)]),
    ('jacket_far', 1, 'i', [(48, 34), (56, 37), (56, 55), (49, 55)]),
    ('jacket_tail_near', 1, 'k', [(34, 50), (44, 50), (43, 60), (41, 67), (33, 67), (33, 60)]),
    ('jacket_tail_far', 1, 'i', [(50, 51), (57, 51), (57, 68), (52, 68)]),
    ('upper_arm_near', 1, 'k', [(34, 33), (41, 33), (41, 38), (39, 44), (38, 49), (31, 49), (31, 44), (33, 38)]),
    ('forearm_near', 1, 'k', [(31, 43), (38, 43), (38, 50), (36, 57), (30, 57), (28, 51)]),
    ('hand_near', 0, 's', [(30, 54), (34, 54), (34, 60), (30, 60)]),
    ('upper_arm_far', 1, 'k', [(50, 35), (56, 36), (58, 45), (59, 50), (54, 50), (51, 43)]),
    ('forearm_far', 1, 'k', [(53, 45), (58, 45), (60, 51), (60, 58), (56, 58), (54, 50)]),
    ('hand_far', 0, 's', [(57, 56), (59, 56), (60, 62), (57, 62)]),
    ('shin_near', 1, 'j', [(33, 74), (39, 74), (38, 79), (36, 86), (32, 86)]),
    ('shin_far', 1, 'j', [(46, 74), (52, 74), (52, 80), (51, 86), (46, 86)]),
    ('foot_near', 0, '#', [(29, 88), (34, 88), (34, 94), (29, 94)]),
    ('foot_far', 0, '#', [(46, 88), (52, 88), (53, 94), (46, 94)]),
    ('neck', 0, 's', [(43, 25), (48, 25), (48, 30), (43, 30)]),
    ('neck', 0, 'W', [(44, 29), (47, 29), (47, 33), (44, 33)]),
    ('collar', 0, 'W', [(43, 31), (50, 31), (51, 36), (43, 36)]),
    ('bust', 1, 'W', [(43, 33), (52, 33), (54, 37), (54, 41), (43, 41)]),
]
FILL = {'ponytail_root': 3, 'ponytail_middle': 3, 'ponytail_tip': 2, 'head_base': 2, 'neck': 0, 'collar': 1, 'bust': 1, 'hand_far': 0, 'forearm_far': 0, 'thigh_near': 1, 'thigh_far': 1, 'shin_near': 1, 'shin_far': 1}

JOINTS = {
    'Pelvis': (46, 56), 'Spine': (46, 50), 'Torso': (46, 50), 'Bust': (47, 35),
    'Neck': (46, 33), 'Head': (46, 29),
    'ShoulderNear': (37, 36), 'UpperArmNear': (37, 36), 'ForearmNear': (34, 47), 'HandNear': (32, 57),
    'ShoulderFar': (54, 38), 'UpperArmFar': (54, 38), 'ForearmFar': (56, 48), 'HandFar': (58, 58),
    'ThighNear': (43, 59), 'ShinNear': (36, 77), 'FootNear': (31, 92),
    'ThighFar': (51, 59), 'ShinFar': (49, 77), 'FootFar': (49, 92),
    'JacketNear': (40, 33), 'JacketTailNear': (39, 52), 'JacketFar': (53, 37), 'JacketTailFar': (55, 53),
    'PonytailRoot': (36, 9), 'Eyes': (48, 23), 'Eyebrows': (48, 20), 'Mouth': (49, 27),
}
ENDS = {**r4.ENDS, 'Head': (46, 5), 'HandNear': (31, 63), 'HandFar': (59, 63), 'JacketTailNear': (37, 67), 'JacketTailFar': (56, 67)}


def rgba(C):
    out = np.zeros((H, W, 4), np.uint8)
    for c, v in PAL.items():
        out[C == c] = (*v, 255)
    return out


def complete(masks, C, z):
    """Every part with its hidden pixels, as character maps."""
    top = np.full((H, W), -1.)
    for n, m in masks.items():
        top[m] = np.maximum(top[m], z[n])
    out = {}
    for n, m in masks.items():
        P = np.full((H, W), '.', object)
        P[m] = C[m]
        free = top > z[n]                                            # covered at rest
        for name, edge, c, pts in HIDDEN:
            if name != n:
                continue
            s = poly(*pts)
            # outlined at the sides and the lower end (the next part lies over it), open at the top: no line across a joint
            rim = s & ~ndimage.binary_erosion(s, np.array([[0, 0, 0], [1, 1, 1], [0, 1, 0]])) if edge else np.zeros_like(s)
            put = s & free & (P == '.')
            P[put] = c
            P[put & rim & ~ndimage.binary_dilation(m, iterations=1)] = '#'
        k = FILL.get(n, 3)
        own = P != '.'
        if k and own.any():
            core = own & ~np.isin(P, list('#%MeEmKxqb' if n[:4] in ('shin', 'thig', 'jack', 'uppe', 'fore', 'pelv') else '#%MeE'))
            if not core.any():
                core = own
            _, (iy, ix) = ndimage.distance_transform_edt(~core, return_indices=True)
            cand = ndimage.binary_dilation(m, iterations=k) & free & ~own
            P[cand] = P[iy[cand], ix[cand]]
            if n.startswith(('shin', 'foot')): P[cand & (np.arange(H)[:, None] >= 87)] = '#'     # boot shaft
        out[n] = P
    return out


def behind(C, L):
    """Seen from behind: the crown's hair turned down over the face, the cardigan's near front laid over the open one."""
    out = {}
    head = np.where(L == 'head_base', C, '.')
    head[(L == 'neck') | (L == 'collar')] = '%'
    nape = (np.arange(H)[:, None] >= 27) & (np.arange(H)[:, None] <= 34) & (np.arange(W)[None, :] >= 34) & (np.arange(W)[None, :] <= 43)
    head[nape & (head == '.')] = 'p'
    head[np.isin(head, list('sSeEzM'))] = 'W'
    head[14:20, 44:50][np.isin(head[14:20, 44:50], list('p%#'))] = 'W'
    face = (np.arange(H)[:, None] >= 18) & (np.arange(W)[None, :] >= 38) & (head != '.')
    inside = ndimage.binary_erosion(face | (head != '.'), iterations=1)
    for y, x in zip(*np.nonzero(face & inside)):
        c = next((C[q, x] for q in (36 - y, 35 - y, 14, 13) if 7 <= q < 19 and C[q, x] in 'Wuqp%'), 'W')
        c = {'%': 'u', 'p': 'u'}.get(c, c)                           # strands, softer: no line may look like a face
        if y >= 27 and c == 'W': c = 'u'                             # the nape lies in shade
        head[y, x] = c
    out['head_back'] = head
    # cardigan: one width from shoulder to shoulder, its own cloth and its own mirror image, a seam in the middle
    for name, y0, y1 in (('jacket_back', 32, 53), ('jacket_tail_back', 50, 68)):
        P = np.full((H, W), '.', object)
        for y in range(y0, y1 + 1):
            a, b = (np.interp(y, [32, 34, 37, 50, 53, 68], v) for v in ([43, 38, 36, 36, 35, 34], [48, 54, 56, 56, 57, 58]))
            a, b = int(round(a)), int(round(b)); mid = (a + b) // 2
            for x in range(a, b + 1):
                q = min(x - a, b - x)
                src = 'k' if 45 <= y <= 52 and q > 6 else C[max(y, 35), min(43, 36 + q)] if y < 53 else C[y, 34 + q] if q < 10 else 'k'
                P[y, x] = '#' if q == 0 else src if src in 'kK' and q > 0 else 'k' if src not in '#i' or q < 3 else 'K'
            if y > 35: P[y, mid] = 'K'
        if name == 'jacket_tail_back':
            for x in range(W):
                ys = np.nonzero(P[:, x] != '.')[0]
                if len(ys): P[ys[-1], x] = '#'
        out[name] = P
    # ear protectors of the shooting range (a thing, not her)
    P = np.full((H, W), '.', object)
    for x in range(37, 56):
        y = int(round(18 - 13.5 * np.sqrt(max(0, 1 - ((x - 46) / 10.5) ** 2)))); P[y - 1:y + 1, x] = '%'
    P[17:26, 35:40] = '#'; P[18:25, 36:39] = 'b'; P[17:26, 54:58] = '#'; P[18:25, 55:57] = 'b'
    out['ear_protectors'] = P
    return out


BACK = {'image': {'head_base': 'head_back', 'jacket_near': 'jacket_back', 'jacket_tail_near': 'jacket_tail_back', 'collar': 'ear_protectors'},
        'hide': ['hair_front', 'eye_near', 'eye_far', 'mouth', 'beauty_mark', 'bust', 'neck', 'torso', 'jacket_far', 'jacket_tail_far'],
        # hair in front of the coat, both arms beside it
        'z': {'ponytail_tip': 140, 'ponytail_middle': 141, 'ponytail_root': 142, 'upper_arm_far': 86, 'forearm_far': 87, 'hand_far': 88}}


def crop(P):
    ys, xs = np.nonzero(P != '.')
    y, x = ys.min(), xs.min()
    return rgba_part(P)[y:ys.max() + 1, x:xs.max() + 1], (int(x), int(y))


def rgba_part(P):
    out = np.zeros((*P.shape, 4), np.uint8)
    for c, v in PAL.items():
        out[P == c] = (*v, 255)
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    C = picture()
    if '--map' in sys.argv:
        print('    ' + ''.join(str(i // 10) for i in range(W)) + '\n    ' + ''.join(str(i % 10) for i in range(W)))
        for y in range(H):
            print(f'{y:3d} ' + ''.join(C[y]))
        return
    z = {n: v for n, (_, v) in b4.PART_BONE.items()}
    L = label(C)
    masks = {n: L == n for n in sorted(set(L[L != ''].ravel()))}
    pony = masks.pop('ponytail')
    names = list(PONY_CUTS)
    for i, n in enumerate(names):
        r0, r1 = PONY_CUTS[n][0], (PONY_CUTS[names[i + 1]][0] - 1 if i < 2 else 99)
        masks[n] = pony & (np.arange(H)[:, None] >= r0) & (np.arange(H)[:, None] <= r1)
    head = masks['head_base']
    face = {}
    for n, (x0, y0, x1, y1) in EYES.items():
        box = np.zeros((H, W), bool); box[y0:y1 + 1, x0:x1 + 1] = True
        face[n] = box & head & np.isin(C, list('#%zeES'))
    face['eye_near'][:, 40:42] &= C[:, 40:42] == '#'
    front = np.zeros((H, W), bool)
    for (x0, y0, x1, y1) in EYES.values():
        front[y0:y1 + 1, x0:x1 + 1] = True
    front &= head & np.isin(C, list('Wpqu'))
    face['mouth'] = C == 'M'
    mole = np.zeros((H, W), bool); mole[25, 44] = True
    face['beauty_mark'] = mole
    P = complete(masks, C, z)
    for n, m in face.items():                                        # the face goes on under them
        P['head_base'][m] = FACE_SKIN
        Q = np.full((H, W), '.', object); Q[m] = C[m]; P[n] = Q
    for (y, x) in zip(*np.nonzero(face['eye_near'] | face['eye_far'])):   # ... and the hair where the lash lies on hair
        if (x <= 41 and y <= 22) or (x >= 53 and y <= 24):
            P['head_base'][y, x] = 'W' if x <= 41 else '%' if x == 53 else 'W'
    Q = np.full((H, W), '.', object); Q[front] = C[front]; P['hair_front'] = Q

    B = behind(C, L)
    P.update(B)

    parts, pos = {}, {}
    for n, p in P.items():
        parts[n], pos[n] = crop(p)
    # shut eyes, the other mouths and the brows are the present Widow's own (the picture has none), in this palette
    old = os.path.join(b4.OUT, '')
    for n, src in (('eye_closed', 'eye_closed'), ('mouth_idle', 'mouth_idle'), ('mouth_open', 'mouth_open'), ('mouth_grin', 'mouth_smile'), ('eyebrow_near', 'eyebrow_near'), ('eyebrow_far', 'eyebrow_far')):
        a = np.array(Image.open(old + src + '.png').convert('RGBA'))
        o = a[..., 3] > 0
        few = COL[[KEYS.index(c) for c in '#%pquWsSeEM']]
        a[o, :3] = few[((a[o][:, None, :3].astype(int) - few[None]) ** 2).sum(2).argmin(1)]
        parts[n] = a
    parts['mouth_smile'] = parts.pop('mouth'); pos['mouth_smile'] = pos.pop('mouth')   # her mouth in the picture = the resting one
    pos['eye_closed_near'], pos['eye_closed_far'] = (43, 23), (50, 23)
    pos['eyebrow_near'], pos['eyebrow_far'] = (42, 18), (50, 18)

    def rxy(p): return int(round(p[0] - ORIGIN_X)), int(round(p[1] - (SOLE_ROW + 1)))
    J = dict(JOINTS)

    def strand(row):
        xs = np.nonzero(pony[row])[0]
        return float(xs.mean()) + .5, row + .5
    J['PonytailMiddle'], J['PonytailTip'] = strand(19), strand(35)
    ENDS['PonytailTip'] = strand(52)
    J['FrontHair'] = J['Head']
    bones = []
    for name, parent in b4.PARENT.items():
        if name == 'Root':
            bones.append({'name': 'Root', 'parent': None, 'x': 0, 'y': 0, 'angle': 0, 'length': 0}); continue
        x, y = rxy(J[name]); angle, length, e = 90, 0, ENDS.get(name)
        if e is not None:
            ex, ey = rxy(J[e] if isinstance(e, str) else e)
            length, angle = int(round(float(np.hypot(ex - x, ey - y)))), int(round(float(np.degrees(np.arctan2(ey - y, ex - x)))))
        if name in b4.UPRIGHT: angle = -90
        if name.startswith('Foot'): angle, length = 0, 6
        if name.startswith('Shoulder') or name in ('Torso', 'Bust', 'Eyes', 'Eyebrows', 'Mouth', 'FrontHair'): length = 0
        bones.append({'name': name, 'parent': parent, 'x': x, 'y': y, 'angle': angle, 'length': length})
    rparts = []
    for name, (bone, zz) in b4.PART_BONE.items():
        img = {'mouth': 'mouth_smile', 'eye_closed_near': 'eye_closed', 'eye_closed_far': 'eye_closed'}.get(name, name)
        x, y = rxy(pos['mouth_smile' if name == 'mouth' else name])
        d = {'name': name, 'image': img, 'bone': bone, 'x': x, 'y': y, 'z': zz}
        if name.startswith('eye_closed') or name.startswith('eyebrow'): d['visible'] = False
        rparts.append(d)

    PB = {n: (b, v) for n, (b, v) in b4.PART_BONE.items()}
    back = dict(BACK, parts=[])
    for name, img in BACK['image'].items():
        x, y = rxy(pos[img])
        back['parts'].append({'name': name, 'image': img, 'bone': 'Head' if img == 'ear_protectors' else PB[name][0], 'x': x, 'y': y, 'z': 145 if img == 'ear_protectors' else PB[name][1]})
    del back['image']
    for f in os.listdir(OUT):
        if f.endswith('.png'): os.remove(os.path.join(OUT, f))
    for n, a in sorted(parts.items()): Image.fromarray(a).save(os.path.join(OUT, n + '.png'))
    json.dump({'source': 'source/reference_4head.webp', 'refCell': CELL, 'parts': {n: {'w': int(a.shape[1]), 'h': int(a.shape[0])} for n, a in sorted(parts.items())}}, open(os.path.join(OUT, 'manifest.json'), 'w'), indent=1)
    Image.fromarray(rgba(C)).save(os.path.join(BASE, 'source/reference_4head_game.png'))
    rig = {'_doc': 'Widow of the past on the joints of the present one (see ../protagonist/rig.json for the fields). Generated by scripts/build_past_widow.py.',
           'version': 1, 'height': 96, 'headHeight': 25, 'headTop': -96, 'chinY': -72, 'bones': bones, 'parts': rparts,
           'back': back,
           'reference': {'image': 'reference_4head_game.png', 'x': -ORIGIN_X, 'y': -(SOLE_ROW + 1)}}
    open(os.path.join(BASE, 'rig.json'), 'w').write(json.dumps(rig, indent=1, ensure_ascii=False) + '\n')

    # at rest the parts must give the picture back
    comp = Image.new('RGBA', (W, H))
    for p in sorted(rparts, key=lambda p: p['z']):
        if p.get('visible', True): comp.alpha_composite(Image.fromarray(parts[p['image']]), (p['x'] + ORIGIN_X, p['y'] + SOLE_ROW + 1))
    ref, comp = rgba(C), np.array(comp)
    bad = (ref[..., 3] != comp[..., 3]) | ((ref != comp).any(2) & (ref[..., 3] > 0))
    print('rest pose vs picture: differing pixels =', int(bad.sum()), list(zip(*np.nonzero(bad)))[:12])
    # from behind, at rest
    comp = Image.new('RGBA', (W, H))
    seen = [{**p, 'z': BACK['z'].get(p['name'], p['z'])} for p in rparts if p.get('visible', True) and p['name'] not in BACK['hide'] and p['name'] not in BACK['image']]
    for p in sorted(seen + [q for q in back['parts'] if q['image'] != 'ear_protectors'], key=lambda p: p['z']):
        comp.alpha_composite(Image.fromarray(parts[p['image']]), (p['x'] + ORIGIN_X, p['y'] + SOLE_ROW + 1))
    comp.save(os.path.join(BASE, 'source/reference_4head_back.png'))
    review(ref, L, masks, parts)


def review(ref, L, masks, parts):
    s = 7
    bg = (96, 140, 110, 255)
    rng = np.random.RandomState(5)
    lab = np.zeros((H, W, 4), np.uint8)
    for n, m in masks.items(): lab[m] = (*[int(v) for v in rng.randint(50, 255, 3)], 255)
    out = Image.new('RGBA', (W * s * 2 + 900, H * s), bg)
    for i, a in enumerate((ref, lab)):
        im = Image.fromarray(a).resize((W * s, H * s), 0); out.alpha_composite(im, (i * W * s, 0))
    x, y, row = W * s * 2 + 8, 6, 0
    d = ImageDraw.Draw(out)
    for n, a in sorted(parts.items()):
        im = Image.fromarray(a).resize((a.shape[1] * 4, a.shape[0] * 4), 0)
        w = max(im.width, 90)
        if x + w > out.width: x, y, row = W * s * 2 + 8, y + row + 16, 0
        out.alpha_composite(im, (x, y + 11)); d.text((x, y), n, fill=(255, 255, 255)); x += w + 6; row = max(row, im.height)
    out.save(os.path.join(b4.SHOT, 'past-widow-parts.png'))


if __name__ == '__main__':
    main()
