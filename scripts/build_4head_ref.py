#!/usr/bin/env python3
"""
Protagonist parts cut from the assembled 4-head original (stage 4H-R, "assembly fix").

The separated parts sheet (parts_sheet_4head.webp) does not match the assembled original
(reference_4head.webp) in shape: wider head, shorter arms / neck, jacket tails and the
ponytail drawn differently. Rotating / stretching those parts cannot fix that, so every
body part is now cut from ONE image: the original reduced to game pixels (96px standing,
the same reduction as before, scripts/build_4head.py `reference()`).

  1. labels: every opaque pixel of the reduced original gets exactly one part
     (ordered region rules below, LABEL RULES). Because the parts tile the original,
     the rest pose reproduces it pixel for pixel.
  2. hidden fill: each part is extended (FILL radius) only into pixels that, at rest, are
     covered by a part drawn above it (higher z), coloured with its own nearest interior
     colour. Joints can rotate without opening gaps and the rest pose is unchanged.
  3. face: eye boxes / mouth box are cut out of the head as their own parts and the head
     under them is painted with skin (blink / expressions). Closed eyes, idle / open mouth
     and the eyebrows (hidden by the bangs in the original) still come from the sheet.
  4. rig.json: joint pivots read off the original (JOINTS), rest angles from the original
     pose (limbs are no longer straight at rest: the original stands with the legs apart).

Outputs: parts/*.png, parts/manifest.json, parts/EDITS.md, rig.json (bones + parts),
screenshots/4head-labels.png, 4head-compare.png (original | assembled | overlay | diff).
Run:  python3 scripts/build_4head_ref.py      (requires Pillow, numpy, scipy)
"""
from __future__ import annotations

import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_4head as b4  # noqa: E402  (reduction helpers + sheet face parts)

BASE, OUT, SHOT = b4.BASE, b4.OUT, b4.SHOT
STAND_H = b4.STAND_H
SOLE_ROW = 100        # last sole row of the reduced original -> rig y = row - 101
ORIGIN_X = 46         # column of the pelvis centre (rig x = 0, the body turns around it)


# ----------------------------------------------------------------- colour classes
def cls(p) -> str:
    if p[3] == 0:
        return '.'
    r, g, b = (int(v) for v in p[:3])
    s = r + g + b
    if r > 240 and 200 < g < 235 and b < 230 and r - b > 20:
        return 's'          # skin
    if r > 200 and g < 130:
        return 'P'          # jacket pink
    if r - g > 40 and s < 500:
        return 'm'          # jacket maroon shade
    if s < 200:
        return '#'          # outline / darkest
    if s < 380:
        return 'n'          # purple (pants, hair shadow)
    if s < 600:
        return 'g'          # grey lavender (hair / shirt shade)
    return 'w'              # white / pale lavender (hair, shirt)


HAIR = set('wgn#')
JACKET = set('Pm#')


def poly(points, W, H):
    im = Image.new('L', (W, H), 0)
    ImageDraw.Draw(im).polygon(points, fill=1, outline=1)
    return np.array(im).astype(bool)


# ----------------------------------------------------------------- LABEL RULES
# Coordinates are pixel columns / rows of the reduced original (85 x 101), read off the
# class map printed by `python3 scripts/build_4head_ref.py --map`. First matching rule wins.
NEAR_ARM = [(34, 31), (40, 31), (40, 37), (38, 44), (38, 51), (37, 52), (37, 59), (29, 59), (28, 50), (28, 45), (31, 40), (33, 33)]
FAR_ARM = [(53, 36), (56, 36), (58, 45), (60, 53), (61, 61), (54, 61), (54, 53), (53, 46)]
JACKET_NEAR = [(36, 28), (45, 28), (45, 30), (44, 52), (38, 52), (38, 44), (40, 37), (41, 31), (36, 31)]
TAIL_NEAR = [(19, 52), (39, 52), (39, 61), (36, 62), (36, 67), (30, 68), (27, 70), (27, 77), (19, 77)]
TAIL_FAR = [(53, 61), (61, 61), (61, 77), (54, 77), (53, 70)]
THIGH_NEAR = [(37, 58), (46, 58), (45, 66), (41, 70), (40, 77), (30, 77), (31, 70), (33, 64)]
THIGH_FAR = [(46, 58), (56, 58), (54, 66), (54, 78), (45, 78), (45, 66)]
SHIN_NEAR = [(30, 77), (40, 77), (38, 86), (37, 92), (26, 92), (27, 84)]
SHIN_FAR = [(44, 78), (55, 78), (56, 92), (44, 92)]
EYE_NEAR = (43, 19, 48, 22)   # x0, y0, x1, y1 inclusive
EYE_FAR = (50, 19, 54, 22)
MOUTH = (45, 25, 47, 26)
MOLE = (44, 25)
SKIN_FILL = (251, 222, 211, 255)


# ---------------------------------------------------------------- BUST (가슴 파츠 교체)
# The plain 96px reduction keeps the bust's size but loses its drawing: the cleavage crease,
# the shirt-opening edge, the right breast's round outline and the under-bust shading all
# average out into one flat skin blob. These rows are the bust read cell by cell off the
# original (reference_4head.webp, one cell = REF_CELL source px), at the same size: the same
# rows, never fewer columns than the reduction, one more outline pixel where the original's
# round outline crosses col 56 (rows 34, 36). Colours are sampled from the original's pixels
# (median of the cells they stand for, area-averaged; the crease and the shirt edge use their darker pixels so the 1px lines still read). The grid replaces the reduction inside the bust region
# before labelling, so the rest pose = this game-scale original and the bust part is cut from it.
# '.' is not bust. Enlarged on request ("가슴 크기 더 크게"): 15x9 px (was 13x7 = the reduction),
# grown to the right, down and up-right at the same pixel density (redrawn, not scaled). Where a
# higher part (head, neck, jacket, arm) owns a pixel the bust goes under it; where a lower part
# (torso, collar, far arm) owns it, that part keeps its pixel hidden under the bust.
BUST_X0 = 44
BUST_ROWS = {
    30: '.........###...',
    31: '..skrksSSsss#..',
    32: '#wesskrsSSsss#.',
    33: '#wweeskrsSssew#',
    34: '#wwwleskrsseww#',
    35: '#llllleerkkewl#',
    36: '#ggllgg#ekellg#',
    37: '#gggggh#hgggg#.',
    38: '.#####gg#####..',
}
BUST_KEY = {
    '#': (38, 28, 42),      # outline (sheet palette)
    's': (250, 222, 210),   # skin
    'S': (247, 226, 224),   # skin highlight (sheet palette)
    'k': (237, 192, 189),   # skin shadow beside the cleavage / under the breast
    'r': (207, 147, 151),   # cleavage crease (darker quartile of the crease pixels)
    'e': (110, 77, 93),     # shirt-opening edge (median of the edge cell at col 46, row 32)
    'w': (251, 237, 245),   # shirt white
    'l': (236, 222, 233),   # shirt light lavender
    'g': (197, 175, 198),   # shirt shade under the bust
    'h': (178, 154, 169),   # deeper shirt shade, button
}


def bust_grid():
    """{(x, y): rgba} of BUST_ROWS."""
    out = {}
    for y, row in BUST_ROWS.items():
        assert len(row) == 15, (y, row)
        for i, ch in enumerate(row):
            if ch != '.':
                out[(BUST_X0 + i, y)] = (*BUST_KEY[ch], 255)
    return out


def label(img: np.ndarray) -> np.ndarray:
    H, W = img.shape[:2]
    C = np.array([[cls(img[y, x]) for x in range(W)] for y in range(H)])
    L = np.full((H, W), '', object)
    masks = {k: poly(v, W, H) for k, v in {
        'arm_near': NEAR_ARM, 'arm_far': FAR_ARM, 'jacket_near': JACKET_NEAR, 'tail_near': TAIL_NEAR,
        'tail_far': TAIL_FAR, 'thigh_near': THIGH_NEAR, 'thigh_far': THIGH_FAR, 'shin_near': SHIN_NEAR,
        'shin_far': SHIN_FAR}.items()}
    for y in range(H):
        for x in range(W):
            c = C[y, x]
            if c == '.':
                continue
            m = {k: v[y, x] for k, v in masks.items()}
            hair = c in HAIR
            if hair and ((y <= 6 and x <= 39) or (7 <= y <= 12 and x <= 37) or (13 <= y <= 43 and x <= 32) or (44 <= y <= 55 and x <= 28)):
                part = 'ponytail'
            elif y <= 27 and x >= 33:
                part = 'head_base'
            elif 28 <= y <= 31 and x >= 50 and c in 'wgn#' and x <= 54:
                part = 'head_base'           # right hair lock
            elif y == 28 and x >= 48:
                part = 'head_base'
            elif 28 <= y <= 31 and 41 <= x <= 45 and c != 's':
                part = 'collar'
            elif 28 <= y <= 30 and 46 <= x <= 49:
                part = 'neck'
            elif m['jacket_near'] and y <= 31:
                part = 'jacket_near'          # collar / shoulder of the jacket
            elif 30 <= y <= 37 and 44 <= x <= 56 and not (m['arm_far'] and c in 'Pm'):
                part = 'bust'
            elif m['arm_near']:
                part = 'upper_arm_near' if y <= 43 else 'forearm_near' if y <= 51 else 'hand_near'
            elif m['arm_far'] and (c in 'Pm#s' or y >= 54):
                part = 'upper_arm_far' if y <= 45 else 'forearm_far' if y <= 54 else 'hand_far'
            elif m['jacket_near']:
                part = 'jacket_near'
            elif 38 <= y <= 50 and 44 <= x <= 55 and c in 'wg#':
                part = 'torso'
            elif 36 <= y <= 53 and 50 <= x <= 56 and c in 'Pm#':
                part = 'jacket_far'
            elif m['tail_near']:
                part = 'jacket_tail_near'
            elif m['tail_far']:
                part = 'jacket_tail_far'
            elif y >= 93:
                part = 'foot_near' if x <= 40 else 'foot_far'
            elif m['shin_near']:
                part = 'shin_near'
            elif m['shin_far']:
                part = 'shin_far'
            elif m['thigh_near'] and y >= 59:
                part = 'thigh_near'
            elif m['thigh_far'] and y >= 59:
                part = 'thigh_far'
            elif 44 <= y <= 62 and 37 <= x <= 57:
                part = 'pelvis'
            else:
                part = ''
            L[y, x] = part
    # anything unassigned joins the nearest labelled neighbour
    un = (C != '.') & (L == '')
    if un.any():
        lab = (L != '')
        _, (iy, ix) = ndimage.distance_transform_edt(~lab, return_indices=True)
        for y, x in zip(*np.nonzero(un)):
            L[y, x] = L[iy[y, x], ix[y, x]]
    return L


PONY_CUTS = {'ponytail_root': (0, 19), 'ponytail_middle': (18, 35), 'ponytail_tip': (34, 60)}  # rows, 2px overlap


# ----------------------------------------------------------------- rig
JOINTS = {
    'Pelvis': (46, 56), 'Spine': (46, 50), 'Torso': (46, 50), 'Bust': (50, 33),
    'Neck': (47, 30), 'Head': (47, 28),
    'ShoulderNear': (38, 32), 'UpperArmNear': (38, 32), 'ForearmNear': (35, 44), 'HandNear': (33, 52),
    'ShoulderFar': (53, 35), 'UpperArmFar': (53, 35), 'ForearmFar': (56, 46), 'HandFar': (57, 55),
    'ThighNear': (41, 60), 'ShinNear': (35, 77), 'FootNear': (31, 93),
    'ThighFar': (50, 60), 'ShinFar': (49, 79), 'FootFar': (50, 93),
    'JacketNear': (40, 30), 'JacketTailNear': (37, 52), 'JacketFar': (53, 36), 'JacketTailFar': (56, 61),
    'PonytailRoot': (36, 9),
}
ENDS = {
    'Pelvis': 'Spine', 'Spine': 'Neck', 'Neck': 'Head', 'Head': (47, 5),
    'UpperArmNear': 'ForearmNear', 'ForearmNear': 'HandNear', 'HandNear': (33, 58),
    'UpperArmFar': 'ForearmFar', 'ForearmFar': 'HandFar', 'HandFar': (57, 60),
    'ThighNear': 'ShinNear', 'ShinNear': 'FootNear', 'ThighFar': 'ShinFar', 'ShinFar': 'FootFar',
    'JacketNear': 'JacketTailNear', 'JacketFar': 'JacketTailFar', 'JacketTailNear': (24, 75), 'JacketTailFar': (57, 75),
    'PonytailRoot': 'PonytailMiddle', 'PonytailMiddle': 'PonytailTip',
}
FILL = {'default': 3, 'torso': 4, 'pelvis': 4, 'bust': 2, 'head_base': 2, 'neck': 3, 'collar': 1,
        'ponytail_root': 2, 'ponytail_middle': 2, 'ponytail_tip': 2, 'jacket_far': 4, 'jacket_near': 3}


def fill_hidden(parts_mask, img, zof):
    """extend each part under higher-z owners; returns {part: rgba full-size image}."""
    H, W = img.shape[:2]
    owner_z = np.full((H, W), -1.0)
    for n, m in parts_mask.items():
        owner_z[m] = np.maximum(owner_z[m], zof[n])   # a pixel shared with the bust: the upper one
    out, log = {}, []
    for n, m in parts_mask.items():
        a = np.zeros((H, W, 4), np.uint8)
        a[m] = img[m]
        R = FILL.get(n, FILL['default'])
        if R > 0 and m.any():
            cand = ndimage.binary_dilation(m, iterations=R) & ~m & (owner_z > zof[n])
            interior = m & (img[..., :3].astype(int).sum(2) >= 200)
            src = interior if interior.any() else m
            _, (iy, ix) = ndimage.distance_transform_edt(~src, return_indices=True)
            ys, xs = np.nonzero(cand)
            a[ys, xs] = img[iy[ys, xs], ix[ys, xs]]
            a[ys, xs, 3] = 255
            if ys.size:
                log.append(f'{n}: {ys.size} hidden px filled (radius {R})')
        out[n] = a
    return out, log


def bust_underlay(torso: np.ndarray, torso_m: np.ndarray, bust_m: np.ndarray, img: np.ndarray) -> str:
    """The torso continues under the whole bust (hidden at rest: the bust is drawn above it).
    When the bust springs (up to maxX / maxY + breathing / maxRotation) nothing behind it opens
    up, so it never looks detached from the neck, the shirt or the waist. Colour = the bust's
    own base colours (skin / shirt) with its inner lines (crease, shirt edge, button, shading)
    flattened to the nearest base pixel, so no second crease shows when the bust moves; the
    outer outline stays."""
    base_cols = {BUST_KEY[c] for c in 'swlg'} | {(247, 226, 224), (251, 222, 211)}
    rgb = [[tuple(int(v) for v in img[y, x, :3]) for x in range(img.shape[1])] for y in range(img.shape[0])]
    base = bust_m & np.array([[rgb[y][x] in base_cols for x in range(img.shape[1])] for y in range(img.shape[0])])
    opaque = img[..., 3] > 0
    edge = bust_m & ndimage.binary_dilation(~opaque)          # silhouette outline
    _, (iy, ix) = ndimage.distance_transform_edt(~base, return_indices=True)
    cand = bust_m & ~torso_m
    n = 0
    for y, x in zip(*np.nonzero(cand)):
        torso[y, x, :3] = img[y, x, :3] if (base[y, x] or edge[y, x]) else img[iy[y, x], ix[y, x], :3]
        torso[y, x, 3] = 255
        n += 1
    return f'torso: {n} px underlay under the bust (bust spring never opens a hole)'


def crop(a):
    ys, xs = np.nonzero(a[..., 3])
    if ys.size == 0:
        return np.zeros((1, 1, 4), np.uint8), (0, 0)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy(), (int(xs.min()), int(ys.min()))


def main():
    os.makedirs(SHOT, exist_ok=True)
    sheet, pal, slog = b4.sheet_parts()
    slog += b4.edits(sheet)
    ref = b4.reference(pal)
    H, W = ref.shape[:2]
    if '--map' in sys.argv:
        print('    ' + ''.join(str(x % 10) for x in range(W)))
        for y in range(H):
            print(f'{y:3d} ' + ''.join(cls(ref[y, x]) for x in range(W)))
        return
    L = label(ref)
    old_bust = L == 'bust'
    # bust (z 60): take free pixels and its own; go under higher parts; cover lower parts
    zb = b4.PART_BONE['bust'][1]
    pz = lambda n: b4.PART_BONE[n][1] if n in b4.PART_BONE else (0 if n == 'ponytail' else 999)
    bust_px = bust_grid()
    under_lower = {}
    for (x, y), c in bust_px.items():
        o = L[y, x]
        if o in ('', 'bust'):
            ref[y, x] = c
            L[y, x] = 'bust'
        elif pz(o) < zb:
            under_lower[(x, y)] = c
    assert (old_bust <= (L == 'bust')).all(), 'bust became smaller'
    slog.append(f'bust: BUST_ROWS {len(bust_px)} px (15x9, enlarged from the 13x7 reduction; crease, shirt-opening '
                f'edge, round outline, under-bust shading), {len(under_lower)} px over lower parts')
    names = sorted(set(L[L != ''].ravel()))
    masks = {n: (L == n) for n in names}
    for (x, y) in under_lower:
        masks['bust'][y, x] = True
    # ponytail -> 3 joints (2px overlap: the lower piece owns the overlap rows at rest)
    pm = masks.pop('ponytail')
    for n, (r0, r1) in PONY_CUTS.items():
        m = np.zeros_like(pm)
        m[r0:r1 + 1] = pm[r0:r1 + 1]
        masks[n] = m
    for n in ('ponytail_root', 'ponytail_middle'):   # overlap rows belong to the piece below
        nxt = {'ponytail_root': 'ponytail_middle', 'ponytail_middle': 'ponytail_tip'}[n]
        masks[n] &= ~masks[nxt]
    # face parts out of the head
    head = masks['head_base']
    face = {}
    for n, (x0, y0, x1, y1) in {'eye_near': EYE_NEAR, 'eye_far': EYE_FAR}.items():
        m = np.zeros_like(head)
        m[y0:y1 + 1, x0:x1 + 1] = True
        m &= head
        face[n] = m
    m = np.zeros_like(head)
    x0, y0, x1, y1 = MOUTH
    m[y0:y1 + 1, x0:x1 + 1] = True
    m &= head
    mouth_px = m & np.array([[cls(ref[y, x]) not in 's' for x in range(W)] for y in range(H)])
    face['mouth_smile'] = mouth_px
    mole = np.zeros_like(head)
    mole[MOLE[1], MOLE[0]] = True
    face['beauty_mark'] = mole
    # bangs over the eyes stay on top (hair_front): hair-coloured pixels of the eye boxes
    hair_px = np.array([[cls(ref[y, x]) in 'wg' for x in range(W)] for y in range(H)])
    hf = (face['eye_near'] | face['eye_far']) & hair_px
    face['eye_near'] &= ~hf
    face['eye_far'] &= ~hf
    masks.update(face)
    masks['hair_front'] = hf
    zof = {n: z for n, (_, z) in b4.PART_BONE.items()}
    zof['mouth_smile'] = zof['mouth']
    for n in masks:
        assert n in zof, n
    # head under the face parts = skin (blink / mouth swap), at rest they cover it
    base_img = ref.copy()
    for n in ('eye_near', 'eye_far', 'mouth_smile', 'beauty_mark'):
        base_img[face[n]] = SKIN_FILL
    fullimgs, flog = fill_hidden({n: m for n, m in masks.items() if n not in face and n != 'hair_front'}, ref, zof)
    for (x, y), c in under_lower.items():       # bust over the lower parts' (now hidden) pixels
        ref[y, x] = c
        fullimgs['bust'][y, x] = c
    flog.append(bust_underlay(fullimgs['torso'], masks['torso'], masks['bust'], ref))
    # head_base keeps the full face box: original pixels + skin where the face parts sit
    hb = np.zeros((H, W, 4), np.uint8)
    hm = head | hf | face['eye_near'] | face['eye_far'] | face['mouth_smile'] | face['beauty_mark']
    hb[hm] = base_img[hm]
    hb[hf] = ref[hf]
    extra = fullimgs['head_base'][..., 3] > 0
    hb[extra & ~hm] = fullimgs['head_base'][extra & ~hm]
    fullimgs['head_base'] = hb
    for n in list(face) + ['hair_front']:
        a = np.zeros((H, W, 4), np.uint8)
        a[masks[n]] = ref[masks[n]]
        fullimgs[n] = a
    parts, pos = {}, {}
    for n, a in fullimgs.items():
        parts[n], pos[n] = crop(a)
    # face parts that still come from the sheet (no closed eye / other mouths in the original)
    ex, ey = pos['eye_near']
    fx, fy = pos['eye_far']
    parts['eye_closed'] = sheet['eye_closed']
    ecw = sheet['eye_closed'].shape[1]
    pos['eye_closed_near'] = (ex + (parts['eye_near'].shape[1] - ecw) // 2, ey + parts['eye_near'].shape[0] - 2)
    pos['eye_closed_far'] = (fx + (parts['eye_far'].shape[1] - ecw) // 2, fy + parts['eye_far'].shape[0] - 2)
    mx, my = pos['mouth_smile']
    mw = parts['mouth_smile'].shape[1]
    for n in ('mouth_idle', 'mouth_open'):
        parts[n] = sheet[n]
    for n in ('eyebrow_near', 'eyebrow_far'):
        parts[n] = sheet[n]
    pos['eyebrow_near'] = (ex, ey - 3)
    pos['eyebrow_far'] = (fx, fy - 3)

    # ---------------------------------------------------------------- verification
    order = sorted([n for n in fullimgs], key=lambda n: zof[n])
    comp = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for n in order:
        comp.alpha_composite(Image.fromarray(parts[n]), pos[n])
    comp = np.array(comp)
    diff = int(((comp[..., 3] > 0) != (ref[..., 3] > 0)).sum() + (np.abs(comp[..., :3].astype(int) - ref[..., :3].astype(int)).sum(2)[ref[..., 3] > 0] > 0).sum())
    print('rest pose vs original: differing pixels =', diff)
    review(ref, comp, L, masks)

    # ---------------------------------------------------------------- rig
    J = dict(JOINTS)
    pt = masks['ponytail_middle'] | masks['ponytail_root'] | masks['ponytail_tip']

    def strand(row):
        xs = np.nonzero(pt[row])[0]
        return (float(xs.mean()) + 0.5, row + 0.5)
    J['PonytailMiddle'] = strand(PONY_CUTS['ponytail_middle'][0] + 1)
    J['PonytailTip'] = strand(PONY_CUTS['ponytail_tip'][0] + 1)
    ys = np.nonzero(pt.any(1))[0]
    rows = [y for y in ys if pt[y].sum() >= 3]
    ENDS['PonytailTip'] = strand(int(max(rows)))
    hx, hy = pos['head_base']
    J['Eyes'] = ((EYE_NEAR[0] + EYE_FAR[2]) / 2, EYE_NEAR[1] + 2)
    J['Eyebrows'] = (J['Eyes'][0], J['Eyes'][1] - 3)
    J['Mouth'] = (mx + mw / 2, my)
    J['FrontHair'] = J['Head']

    def rxy(p):
        return int(round(p[0] - ORIGIN_X)), int(round(p[1] - (SOLE_ROW + 1)))

    bones = []
    for name, parent in b4.PARENT.items():
        if name == 'Root':
            bones.append({'name': 'Root', 'parent': None, 'x': 0, 'y': 0, 'angle': 0, 'length': 0})
            continue
        x, y = rxy(J[name])
        angle, length = 90, 0
        e = ENDS.get(name)
        if e is not None:
            ex2, ey2 = rxy(J[e] if isinstance(e, str) else e)
            length = int(round(float(np.hypot(ex2 - x, ey2 - y))))
            angle = int(round(float(np.degrees(np.arctan2(ey2 - y, ex2 - x)))))
        if name in b4.UPRIGHT:
            angle = -90
        if name.startswith('Foot'):
            angle, length = 0, 6
        if name.startswith('Shoulder') or name in ('Torso', 'Bust', 'Eyes', 'Eyebrows', 'Mouth', 'FrontHair'):
            length = 0
        bones.append({'name': name, 'parent': parent, 'x': x, 'y': y, 'angle': angle, 'length': length})
    rparts = []
    for name, (bone, z) in b4.PART_BONE.items():
        img = {'mouth': 'mouth_smile', 'eye_closed_near': 'eye_closed', 'eye_closed_far': 'eye_closed'}.get(name, name)
        key = 'mouth_smile' if name == 'mouth' else name
        x, y = rxy(pos[key])
        d = {'name': name, 'image': img, 'bone': bone, 'x': x, 'y': y, 'z': z}
        if name.startswith('eye_closed') or name.startswith('eyebrow'):
            d['visible'] = False   # closed eyes: blink only; brows: hidden under the bangs in the original
        rparts.append(d)

    # ---------------------------------------------------------------- write
    for f in os.listdir(OUT):
        if f.endswith('.png'):
            os.remove(os.path.join(OUT, f))
    manifest = {'source': 'source/reference_4head.webp (body, head, face) + source/parts_sheet_4head.webp (closed eye, idle/open mouth, brows)',
                'refCell': round(b4.REF_CELL, 4), 'sheetCell': b4.SHEET_CELL, 'standHeight': STAND_H, 'parts': {}}
    for n, a in sorted(parts.items()):
        Image.fromarray(a).save(os.path.join(OUT, n + '.png'))
        manifest['parts'][n] = {'w': int(a.shape[1]), 'h': int(a.shape[0])}
    json.dump(manifest, open(os.path.join(OUT, 'manifest.json'), 'w'), indent=1, sort_keys=True)
    Image.fromarray(ref).save(os.path.join(BASE, 'source/reference_4head_game.png'))
    rp = os.path.join(BASE, 'rig.json')
    rig = json.load(open(rp))
    head_top = int(np.nonzero((L == 'head_base').any(1))[0].min())
    chin = 28  # jaw outline row under the chin
    rig.update({
        '_doc': 'Rest pose in rig space: origin under the pelvis on the ground line, +x = facing (right), y down, 1 unit = 1 game pixel. '
                'bones: absolute rest joint position + world rest angle (deg); converted to local at load. parts: image (parts/<image>.png) '
                'top-left at rest (x,y), attached to bone, z = default draw order (dynamic overrides in animations). '
                'Generated by scripts/build_4head_ref.py: every body part is cut from source/reference_4head.webp reduced to 96px, '
                'so the rest pose reproduces the original.',
        'version': 3, 'height': SOLE_ROW + 1 - head_top, 'headTop': head_top - (SOLE_ROW + 1), 'chinY': chin - (SOLE_ROW + 1),
        'headHeight': chin - head_top + 1, 'bones': bones, 'parts': rparts,
        'reference': {'image': 'reference_4head_game.png', 'x': -ORIGIN_X, 'y': -(SOLE_ROW + 1)},
    })
    open(rp, 'w').write(json.dumps(rig, indent=1, ensure_ascii=False) + '\n')
    with open(os.path.join(OUT, 'EDITS.md'), 'w') as f:
        f.write('# Part processing (generated by scripts/build_4head_ref.py)\n\n')
        f.write(f'- body parts: cut from source/reference_4head.webp reduced once to game px ({b4.REF_CELL:.3f} source px per game px, '
                f'standing {STAND_H}px; the same reduction as before: {b4.PALETTE}-colour palette, most frequent colour per cell, dark outline x1.5, no blending). '
                'One image -> one pixel density; no part is resized, stretched or rotated to fit.\n')
        f.write('- labels: ordered region rules (LABEL RULES in the script); every opaque pixel belongs to exactly one part, '
                'so the rest pose reproduces the original (checked: differing pixels = %d). Review: screenshots/4head-labels.png.\n' % diff)
        f.write('- ponytail: one strand split into root / middle / tip at rows %s (pieces overlap by 2 rows).\n' % PONY_CUTS)
        f.write('- face: eye boxes %s / %s and mouth box %s cut out of the head; the head under them is skin. '
                'Hair pixels inside the eye boxes are hair_front (drawn over the eyes). beauty_mark = the original pixel %s.\n'
                % (EYE_NEAR, EYE_FAR, MOUTH, MOLE))
        f.write('- from the sheet (not visible in the original): eye_closed, mouth_idle, mouth_open, eyebrow_near/far '
                '(eyebrows hidden by default: the bangs cover them in the original).\n')
        f.write('- hidden fill (only where a higher part covers it at rest, nearest own interior colour): '
                + '; '.join(flog) + '\n')
        f.write('- sheet processing kept for the face parts above:\n')
        for l in slog:
            f.write('  - ' + l + '\n')
    print('parts', len(parts), 'height', SOLE_ROW + 1 - head_top, 'head', chin - head_top + 1)


def review(ref, comp, L, masks):
    H, W = ref.shape[:2]
    z = 6
    names = sorted(masks)
    rng = np.random.RandomState(3)
    colors = {n: tuple(int(v) for v in rng.randint(40, 255, 3)) for n in names}
    lab = np.zeros((H, W, 4), np.uint8)
    for n in names:
        lab[masks[n]] = colors[n] + (255,)
    bg = (60, 170, 90, 255)

    def big(a):
        im = Image.new('RGBA', (W, H), bg)
        im.alpha_composite(Image.fromarray(a))
        return im.resize((W * z, H * z), Image.NEAREST)
    sheet = Image.new('RGBA', (W * z * 2 + 20 + 150, H * z), bg)
    sheet.paste(big(ref), (0, 0))
    sheet.paste(big(lab), (W * z + 20, 0))
    d = ImageDraw.Draw(sheet)
    for i, n in enumerate(names):
        d.rectangle([W * z * 2 + 30, 10 + i * 16, W * z * 2 + 42, 22 + i * 16], fill=colors[n])
        d.text((W * z * 2 + 46, 10 + i * 16), n, fill=(255, 255, 255))
    sheet.save(os.path.join(SHOT, '4head-labels.png'))
    over = Image.new('RGBA', (W, H), bg)
    over.alpha_composite(Image.fromarray(ref))
    c2 = comp.copy()
    c2[..., 3] = (c2[..., 3] * 0.5).astype(np.uint8)
    over.alpha_composite(Image.fromarray(c2))
    dif = np.zeros((H, W, 4), np.uint8)
    bad = ((comp[..., 3] > 0) != (ref[..., 3] > 0)) | ((np.abs(comp[..., :3].astype(int) - ref[..., :3].astype(int)).sum(2) > 0) & (ref[..., 3] > 0))
    dif[ref[..., 3] > 0] = (90, 90, 90, 255)
    dif[bad] = (255, 0, 0, 255)
    out = Image.new('RGBA', (W * z * 4 + 60, H * z), bg)
    for i, a in enumerate([big(ref), big(comp), over.resize((W * z, H * z), Image.NEAREST), big(dif)]):
        out.paste(a, (i * (W * z + 20), 0))
    out.save(os.path.join(SHOT, '4head-compare.png'))


if __name__ == '__main__':
    main()
