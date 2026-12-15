#!/usr/bin/env python3
"""
Protagonist 4-head parts (stage 4H).

Inputs (originals, never modified):
  source/parts_sheet_4head.webp  - separated parts (the part images)
  source/reference_4head.webp    - assembled idle pose (the assembly target)

The images are soft, unevenly upscaled pixel art (no clean native grid), so both are
reduced straight to game pixels with ONE scale each:
  SHEET_CELL source px per game px for every part (one pixel density for all parts)
  REF_CELL   for the reference, chosen so the standing figure (head top without the
             ponytail -> soles) is STAND_H game px.
Reduction per game pixel: alpha >= 128 cells, coverage >= COVER -> opaque; colour = most
frequent colour of a small palette fitted to the whole sheet (no blending, no AA), dark
outline colours get a tie bonus so 1-native-px outlines survive.
Clean-up: isolated specks (<= 2 px components) and fringe pixels (light / red / magenta
cells on the silhouette edge that touch no other opaque neighbour in 3 directions) are
removed. Then documented manual edits (sleeves out of the jackets, ponytail 3 joints,
face crops) - see EDITS below; all of it is written to parts/EDITS.md.

Run: superseded by scripts/build_4head_ref.py (this module provides the reduction and the sheet face parts).
     python3 scripts/build_4head.py --sheet-parts rebuilds the old sheet-based parts (overwrites parts/ and rig.json).
Requires Pillow, numpy, scipy.
"""
from __future__ import annotations

import json
import os

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.path.join(ROOT, 'assets/characters/protagonist')
SHEET = os.path.join(BASE, 'source/parts_sheet_4head.webp')
REF = os.path.join(BASE, 'source/reference_4head.webp')
OUT = os.path.join(BASE, 'parts')
SHOT = os.path.join(ROOT, 'screenshots')

STAND_H = 96          # game px, head top (no ponytail) -> soles
SHEET_CELL = 9.2      # sheet source px per game px (all parts)
REF_HEAD_TOP = 62     # reference source row of the head top (ponytail excluded)
REF_SOLE = 1331       # reference source row of the soles
REF_CELL = (REF_SOLE - REF_HEAD_TOP + 1) / STAND_H
COVER = 0.45
# thin line art (brows, closed eye, smile line) survives only with a lower coverage threshold
THIN = {'eyebrow_near': 0.12, 'eyebrow_far': 0.12, 'eyebrow_alt': 0.12, 'eye_closed': 0.15, 'mouth_smile': 0.12}
PALETTE = 40

# sheet boxes (x0, y0, x1, y1) from connected components of the sheet
BOXES = {
    'ponytail_full': (60, 9, 303, 425),
    'ponytail_alt_b': (271, 48, 424, 391),
    'ponytail_alt_c': (428, 9, 590, 307),
    'hair_front': (576, 44, 847, 327),
    'head_base': (856, 53, 1089, 311),
    'eyebrow_near': (1157, 83, 1238, 110),
    'eyebrow_far': (1291, 83, 1371, 110),
    'eyebrow_alt': (1417, 96, 1489, 119),
    'eye_near': (1138, 147, 1242, 202),
    'eye_far': (1273, 147, 1372, 202),
    'eye_closed': (1412, 161, 1489, 188),
    'mouth_smile': (1175, 244, 1214, 263),
    'mouth_idle': (1251, 238, 1291, 266),
    'mouth_open': (1322, 237, 1367, 270),
    'collar': (479, 387, 610, 478),
    'upper_arm_near': (938, 390, 1046, 548),
    'upper_arm_far': (1127, 390, 1232, 542),
    'jacket_src_near': (54, 436, 225, 774),
    'jacket_src_far': (264, 436, 463, 758),
    'torso': (714, 475, 880, 659),
    'bust': (498, 492, 675, 618),
    'forearm_near': (949, 565, 1038, 705),
    'forearm_far': (1114, 565, 1201, 705),
    'hand_near': (1267, 626, 1334, 695),
    'hand_far': (1374, 626, 1444, 695),
    'thigh_near': (409, 782, 494, 950),
    'thigh_far': (555, 775, 634, 950),
    'shin_near': (687, 775, 800, 985),
    'shin_far': (827, 775, 932, 976),
    'pelvis': (155, 799, 325, 944),
    'foot_far': (1010, 811, 1094, 936),
    'foot_near': (1145, 812, 1256, 934),
}


def load(path):
    a = np.array(Image.open(path).convert('RGBA')).astype(int)
    a[..., 3] = np.where(a[..., 3] >= 128, 255, 0)
    return a


def fit_palette(a, n):
    op = a[..., 3] > 0
    px = a[op][:, :3].astype(np.uint8)
    img = Image.fromarray(px.reshape(-1, 1, 3))
    q = img.quantize(colors=n, method=Image.Quantize.MEDIANCUT)
    pal = np.array(q.getpalette()[:n * 3]).reshape(-1, 3)
    return pal


def quantize(a, pal):
    out = np.full(a.shape[:2], -1, int)
    op = a[..., 3] > 0
    px = a[op][:, :3]
    d = ((px[:, None, :] - pal[None, :, :]) ** 2).sum(2)
    out[op] = d.argmin(1)
    return out


def reduce(idx, pal, cell, cover=COVER):
    H0, W0 = idx.shape
    H = int(np.ceil(H0 / cell)); W = int(np.ceil(W0 / cell))
    out = np.zeros((H, W, 4), np.uint8)
    lum = pal.sum(1)
    bonus = np.where(lum < 200, 1.5, 1.0)
    for j in range(H):
        for i in range(W):
            y0, y1 = int(round(j * cell)), min(H0, int(round((j + 1) * cell)))
            x0, x1 = int(round(i * cell)), min(W0, int(round((i + 1) * cell)))
            blk = idx[y0:y1, x0:x1].ravel()
            if blk.size == 0:
                continue
            op = blk[blk >= 0]
            if op.size < cover * blk.size:
                continue
            cnt = np.bincount(op, minlength=len(pal)) * bonus
            c = cnt.argmax()
            out[j, i, :3] = pal[c]; out[j, i, 3] = 255
    return out


def clean(img):
    """drop specks and edge fringe; returns (img, removed count)."""
    a = img.copy()
    op = a[..., 3] > 0
    lab, n = ndimage.label(op)
    removed = 0
    if n > 1:
        sizes = ndimage.sum(op, lab, range(1, n + 1))
        for k, s in enumerate(sizes, 1):
            if s <= 2:
                a[lab == k, 3] = 0; removed += int(s)
    op = a[..., 3] > 0
    H, W = op.shape
    for y in range(H):
        for x in range(W):
            if not op[y, x]:
                continue
            r, g, b = (int(v) for v in a[y, x, :3])
            nb = sum(1 for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0))
                     if 0 <= y + dy < H and 0 <= x + dx < W and op[y + dy, x + dx])
            fringe = (r + g + b > 690) or (r - g > 90 and r - b > 30 and r + g + b > 420)
            if nb <= 1 and fringe:
                a[y, x, 3] = 0; removed += 1
    return a, removed


def trim(a):
    ys, xs = np.nonzero(a[..., 3])
    if ys.size == 0:
        return a, 0, 0
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1], int(xs.min()), int(ys.min())


def sheet_parts():
    sheet = load(SHEET)
    pal = fit_palette(sheet, PALETTE)
    parts, log = {}, []
    for name, (x0, y0, x1, y1) in BOXES.items():
        sub = sheet[y0:y1, x0:x1].copy()
        # only the box's main component(s): mask other parts' pixels that poke into the box
        op = sub[..., 3] > 0
        lab, n = ndimage.label(ndimage.binary_dilation(op, iterations=3))
        if n > 1:
            sizes = ndimage.sum(op, lab, range(1, n + 1))
            keep = lab == (int(np.argmax(sizes)) + 1)
            sub[~keep, 3] = 0
        idx = quantize(sub, pal)
        small = reduce(idx, pal, SHEET_CELL, THIN.get(name, 0.3 if (y1 - y0) < 40 else COVER))
        small, rm = clean(small)
        small, _, _ = trim(small)
        parts[name] = small
        if rm:
            log.append(f'{name}: {rm} speck/fringe px removed')
    return parts, pal, log


def reference(pal):
    ref = load(REF)
    idx = quantize(ref, pal)
    y0 = REF_HEAD_TOP - int(round(REF_CELL * 6))  # keep the ponytail knob above the head
    idx = idx[max(0, y0):REF_SOLE + 1]
    small = reduce(idx, pal, REF_CELL)
    small, _ = clean(small)
    return small


# ----------------------------------------------------------------- manual edits
DARK = np.array([38, 22, 34, 255], np.uint8)


def line_side(a, p0, p1, side, rows):
    """clear pixels on one side (-1 left / +1 right) of the line p0-p1 for rows in range."""
    out = a.copy(); n = 0
    (x0, y0), (x1, y1) = p0, p1
    for y in range(*rows):
        if y >= a.shape[0]:
            break
        t = (y - y0) / (y1 - y0) if y1 != y0 else 0
        xl = x0 + (x1 - x0) * t
        for x in range(a.shape[1]):
            if out[y, x, 3] and ((side < 0 and x < xl) or (side > 0 and x > xl)):
                out[y, x, 3] = 0; n += 1
    return out, n


def outline_cut(a, before):
    """pixels that became an edge because of a cut get the dark outline colour."""
    out = a.copy()
    op = out[..., 3] > 0
    removed = (before[..., 3] > 0) & ~op
    near = ndimage.binary_dilation(removed) & op
    out[near] = DARK
    return out


def edits(P):
    log = []
    # jackets: the sheet jackets are drawn with their sleeves; arms are separate parts
    for side, (p0, p1, rows, d) in {
        'near': ((9.5, 0), (8.5, 24), (0, 24), -1),
        'far': ((10.5, 2), (13.5, 24), (0, 24), +1),
    }.items():
        src = P.pop('jacket_src_' + side)
        cut, n = line_side(src, p0, p1, d, rows)
        cut = outline_cut(cut, src)
        cut, _ = clean(cut)
        G['jacket_' + side] = cut
        body, tail = cut[:20 + 2], cut[20:]
        b, bx, by = trim(body); t, tx, ty = trim(tail)
        P['jacket_' + side], P['jacket_tail_' + side] = b, t
        OFF['jacket_' + side] = ('jacket_' + side, bx, by)
        OFF['jacket_tail_' + side] = ('jacket_' + side, tx, ty + 20)
        log.append(f'jacket_{side}: sleeve + cuff removed ({n} px, {"left" if d < 0 else "right"} of the fold line {p0}->{p1}, rows {rows}), cut edge outlined; split at row 20 into body / tail (2px overlap)')
    # ponytail: one continuous strand cut into 3 joints with 2px overlaps
    pt = P.pop('ponytail_full'); P.pop('ponytail_alt_b'); P.pop('ponytail_alt_c')
    h = pt.shape[0]
    cuts = {'ponytail_root': (0, 16), 'ponytail_middle': (14, 31), 'ponytail_tip': (29, h)}
    G['ponytail'] = pt
    for n, (a, b) in cuts.items():
        P[n], ox, oy = trim(pt[a:b])
        OFF[n] = ('ponytail', ox, oy + a)
    PONY_CUTS.update(cuts)
    log.append(f'ponytail_full ({pt.shape[1]}x{h}) split into root/middle/tip rows {cuts} (2px overlap); the two alternate ponytails on the sheet are not used')
    # neck out of the head (rows from NECK_ROW, 2px overlap under the chin)
    hb = P['head_base']
    G['head'] = hb
    P['neck'], nx, ny = trim(hb[NECK_ROW - 2:])
    OFF['neck'] = ('head', nx, ny + NECK_ROW - 2)
    P['head_base'], hx, hy = trim(hb[:NECK_ROW])
    OFF['head_base'] = ('head', hx, hy)
    log.append(f'head_base rows {NECK_ROW}- -> neck (2px overlap under the chin)')
    # hair_front: the ear is part of head_base -> drop the duplicate ear
    hf = P['hair_front'].copy()
    x0, x1, y0, y1 = HF_EAR
    hf[y0:y1 + 1, x0:x1 + 1, 3] = 0
    hf, _ = clean(hf)
    log.append(f'hair_front: duplicate ear cleared (cols {x0}-{x1}, rows {y0}-{y1}); the ear stays in head_base')
    P['hair_front'], fx, fy = trim(hf)
    ox, oy = fx + HF_IN_HEAD[0], fy + HF_IN_HEAD[1]
    OFF['hair_front'] = ('head', ox, oy)
    # strands over the eyes / cheeks would hide the face parts (the reference shows the face there)
    x0, x1, y0, y1 = HF_FACE_CLEAR
    hf = P['hair_front'].copy()
    n = 0
    for y in range(max(0, y0 - oy), min(hf.shape[0], y1 - oy + 1)):
        for x in range(max(0, x0 - ox), min(hf.shape[1], x1 - ox + 1)):
            n += int(hf[y, x, 3] > 0); hf[y, x, 3] = 0
    P['hair_front'] = hf
    log.append(f'hair_front: {n} px over the eyes / cheeks cleared (head cols {x0}-{x1}, rows {y0}-{y1}) so the face parts are not hidden')
    # eyes: at the shared scale the sheet eyes (10 / 9 px) are wider than the face (~12 px)
    for n, (c0, c1) in EYE_CROP.items():
        P[n], ex, ey = trim(P[n][:, c0:c1 + 1])
        CROP[n] = (c0 + ex, ey)
    log.append(f'eyes cropped to columns {EYE_CROP} (no resizing): the long outer lash wing is cut so both eyes fit the 3/4 face')
    # beauty mark: the sheet dot is a light speck at this scale; the reference shows a dark mole
    bm = np.zeros((1, 1, 4), np.uint8); bm[0, 0] = DARK
    P['beauty_mark'] = bm
    log.append('beauty_mark: 1px dark mole (the sheet dot is pale; colour taken from the reference)')
    P.pop('eyebrow_alt')
    return log


PONY_CUTS: dict = {}
G: dict = {}      # composite images (group) the split parts came from
OFF: dict = {}    # part -> (group, x, y) top-left inside its group
CROP: dict = {}   # face crops: part -> (x, y) offset of the crop inside the sheet part
HF_IN_HEAD = (1, -1)
HF_FACE_CLEAR = (9, 19, 14, 26)  # hair_front top-left in head_base coordinates (aligned on the ear)
NECK_ROW = 25
CHIN_ROW = 23  # head_base row of the chin outline (screenshots/4head-sheet-parts.png)
HF_EAR = (3, 8, 15, 23)
EYE_CROP = {'eye_near': (4, 9), 'eye_far': (4, 8), 'eye_closed': (0, 5)}


# ----------------------------------------------------------------- assembly on the reference
# placement units: a part or a group (all its split parts move together); guessed centre on
# the 96px reference (ref grid coordinates) and a search radius; best offset = least colour
# difference over the unit's opaque pixels (transparent reference under them costs 1).
UNITS = {
    'ponytail': ((26, 26), 6), 'head': ((46, 17), 5), 'collar': ((45, 30), 4), 'bust': ((50, 35), 4),
    'torso': ((49, 43), 4), 'pelvis': ((47, 55), 5), 'jacket_near': ((35, 52), 6), 'jacket_far': ((54, 55), 6),
    'upper_arm_near': ((38, 39), 5), 'forearm_near': ((35, 50), 5), 'hand_near': ((33, 57), 4),
    'upper_arm_far': ((55, 42), 5), 'forearm_far': ((57, 50), 5), 'hand_far': ((58, 58), 4),
    'thigh_near': ((40, 67), 5), 'thigh_far': ((50, 67), 5), 'shin_near': ((34, 82), 5), 'shin_far': ((51, 82), 5),
    'foot_near': ((31, 94), 5), 'foot_far': ((53, 94), 5),
}
# Rest pose by construction (ref grid top-left of each unit). The reference idle has the legs
# apart and slightly bent arms; the rest pose keeps the sheet limbs straight under the joints
# and the idle clip adds the angles. The match cost against the reference is still reported.
PLACE_FIX: dict = {
    'ponytail': (14, 0), 'head': (34, 5), 'collar': (41, 29), 'bust': (40, 30), 'torso': (41, 33),
    'pelvis': (38, 48), 'jacket_near': (27, 29), 'jacket_far': (45, 29),
    'upper_arm_near': (31, 31), 'forearm_near': (31, 43), 'hand_near': (31, 56),
    'upper_arm_far': (47, 31), 'forearm_far': (51, 44), 'hand_far': (53, 57),
    'thigh_near': (39, 56), 'thigh_far': (47, 56), 'shin_near': (37, 70), 'shin_far': (45, 70),
    'foot_near': (35, 88), 'foot_far': (45, 88),
}
# face parts: top-left in head_base coordinates (from the reference face)
FACE_POS = {'eye_near': (9, 15), 'eye_far': (16, 15), 'eye_closed_near': (9, 17), 'eye_closed_far': (16, 17), 'eye_closed': (9, 17),
            'eyebrow_near': (9, 12), 'eyebrow_far': (16, 12), 'mouth_smile': (13, 21), 'mouth_idle': (13, 21),
            'mouth_open': (13, 21), 'beauty_mark': (10, 20)}


def match(unit, ref, centre, rad):
    h, w = unit.shape[:2]
    m = unit[..., 3] > 0
    best = None
    cx, cy = centre
    for dy in range(-rad, rad + 1):
        for dx in range(-rad, rad + 1):
            x0, y0 = int(cx - w / 2) + dx, int(cy - h / 2) + dy
            cost = 0.0
            for y, x in zip(*np.nonzero(m)):
                yy, xx = y0 + y, x0 + x
                if 0 <= yy < ref.shape[0] and 0 <= xx < ref.shape[1] and ref[yy, xx, 3]:
                    cost += min(1.0, np.abs(unit[y, x, :3].astype(int) - ref[yy, xx, :3].astype(int)).sum() / 300)
                else:
                    cost += 1.0
            cost /= m.sum()
            if best is None or cost < best[0]:
                best = (cost, x0, y0)
    return best


def assemble(P, ref):
    units = {}
    for u in UNITS:
        units[u] = G[u] if u in G else P[u]
    place, log = {}, []
    for u, (c, r) in UNITS.items():
        cost, x, y = match(units[u], ref, c, r)
        if u in PLACE_FIX:
            x, y = PLACE_FIX[u]; log.append(f'placement {u}: fixed at {x},{y} (match was {cost:.2f})')
        place[u] = (x, y, cost)
    pos = {}
    for n in P:
        if n in OFF:
            g, ox, oy = OFF[n]
            gx, gy, _ = place[g]
            pos[n] = (gx + ox, gy + oy)
        elif n in place:
            pos[n] = place[n][:2]
    hx, hy = pos['head_base']
    for n, (fx, fy) in FACE_POS.items():
        pos[n] = (hx + fx, hy + fy)
    return place, pos, log


def compose(P, pos, order, shape):
    out = np.zeros(shape, np.uint8)
    im = Image.fromarray(out)
    for n in order:
        if n in pos and n in P:
            im.alpha_composite(Image.fromarray(P[n]), (int(pos[n][0]), int(pos[n][1])))
    return np.array(im)


# ----------------------------------------------------------------- rig
REF_SOLE_ROW = 100     # last row of the soles in the ref grid -> rig y = row - 101
ORIGIN_X = 47          # ref grid column of the pelvis (rig x = 0, the body rotates around it)
# joint positions in ref grid coordinates (pixel corners), read off screenshots/4head-compare.png
JOINTS = {
    'Pelvis': (47, 55), 'Spine': (47, 50), 'Torso': (47, 50), 'Bust': (49, 35),
    'Neck': (46, 31), 'Head': (46, 29),
    'ShoulderNear': (38, 32), 'UpperArmNear': (38, 32), 'ForearmNear': (35, 44), 'HandNear': (34, 56),
    'ShoulderFar': (53, 32), 'UpperArmFar': (53, 32), 'ForearmFar': (55, 45), 'HandFar': (56, 57),
    'ThighNear': (43, 57), 'ShinNear': (42, 71), 'FootNear': (41, 89),
    'ThighFar': (51, 57), 'ShinFar': (50, 71), 'FootFar': (49, 89),
    'JacketNear': (39, 30), 'JacketTailNear': (37, 49), 'JacketFar': (53, 30), 'JacketTailFar': (55, 49),
}
# bone ends for angle / length (joint name or explicit point)
ENDS = {
    'Pelvis': 'Spine', 'Spine': 'Neck', 'Neck': 'Head', 'Head': (46, 5),
    'UpperArmNear': 'ForearmNear', 'ForearmNear': 'HandNear', 'HandNear': (34, 62),
    'UpperArmFar': 'ForearmFar', 'ForearmFar': 'HandFar', 'HandFar': (56, 63),
    'ThighNear': 'ShinNear', 'ShinNear': 'FootNear', 'ThighFar': 'ShinFar', 'ShinFar': 'FootFar',
    'JacketNear': 'JacketTailNear', 'JacketFar': 'JacketTailFar', 'JacketTailNear': (34, 64), 'JacketTailFar': (56, 62),
    'PonytailRoot': 'PonytailMiddle', 'PonytailMiddle': 'PonytailTip',
}
UPRIGHT = {'Pelvis', 'Spine', 'Torso', 'Neck', 'Head', 'Bust'}
PARENT = {
    'Root': None, 'Pelvis': 'Root', 'Spine': 'Pelvis', 'Torso': 'Spine', 'Bust': 'Spine',
    'JacketNear': 'Spine', 'JacketTailNear': 'JacketNear', 'JacketFar': 'Spine', 'JacketTailFar': 'JacketFar',
    'Neck': 'Spine', 'Head': 'Neck', 'Eyes': 'Head', 'Eyebrows': 'Head', 'Mouth': 'Head', 'FrontHair': 'Head',
    'PonytailRoot': 'Head', 'PonytailMiddle': 'PonytailRoot', 'PonytailTip': 'PonytailMiddle',
    'ShoulderFar': 'Spine', 'UpperArmFar': 'ShoulderFar', 'ForearmFar': 'UpperArmFar', 'HandFar': 'ForearmFar',
    'ShoulderNear': 'Spine', 'UpperArmNear': 'ShoulderNear', 'ForearmNear': 'UpperArmNear', 'HandNear': 'ForearmNear',
    'ThighFar': 'Pelvis', 'ShinFar': 'ThighFar', 'FootFar': 'ShinFar',
    'ThighNear': 'Pelvis', 'ShinNear': 'ThighNear', 'FootNear': 'ShinNear',
}
# part -> (bone, z). z = default draw order (dynamic overrides live in animations.json)
PART_BONE = {
    'ponytail_tip': ('PonytailTip', 1), 'ponytail_middle': ('PonytailMiddle', 2), 'ponytail_root': ('PonytailRoot', 3),
    'jacket_tail_far': ('JacketTailFar', 10), 'upper_arm_far': ('UpperArmFar', 20), 'forearm_far': ('ForearmFar', 21),
    'hand_far': ('HandFar', 22), 'thigh_far': ('ThighFar', 30), 'shin_far': ('ShinFar', 31), 'foot_far': ('FootFar', 32),
    'jacket_far': ('JacketFar', 35), 'pelvis': ('Pelvis', 40), 'torso': ('Torso', 50), 'collar': ('Torso', 52),
    'bust': ('Bust', 60), 'jacket_near': ('JacketNear', 70), 'thigh_near': ('ThighNear', 80), 'shin_near': ('ShinNear', 81),
    'foot_near': ('FootNear', 82), 'jacket_tail_near': ('JacketTailNear', 90), 'upper_arm_near': ('UpperArmNear', 100),
    'forearm_near': ('ForearmNear', 101), 'hand_near': ('HandNear', 102), 'neck': ('Neck', 105), 'head_base': ('Head', 110),
    'eye_far': ('Eyes', 120), 'eye_near': ('Eyes', 121), 'eye_closed_far': ('Eyes', 121.5), 'eye_closed_near': ('Eyes', 121.6),
    'eyebrow_far': ('Eyebrows', 122), 'eyebrow_near': ('Eyebrows', 123), 'mouth': ('Mouth', 124),
    'beauty_mark': ('Head', 125), 'hair_front': ('FrontHair', 130),
}


def ponytail_joint(P, pos, row_in_group):
    """centre of the ponytail strand at a cut row (ref grid)."""
    pt = G['ponytail']
    xs = np.nonzero(pt[row_in_group, :, 3])[0]
    gx, gy = pos['ponytail_root'][0] - OFF['ponytail_root'][1], pos['ponytail_root'][1] - OFF['ponytail_root'][2]
    return (gx + float(xs.mean()) + 0.5, gy + row_in_group + 0.5)


def build_rig(P, pos):
    J = dict(JOINTS)
    J['PonytailRoot'] = PONY_ROOT
    J['PonytailMiddle'] = ponytail_joint(P, pos, PONY_CUTS['ponytail_middle'][0] + 1)
    J['PonytailTip'] = ponytail_joint(P, pos, PONY_CUTS['ponytail_tip'][0] + 1)
    hx, hy = pos['head_base']
    J['Eyes'] = (hx + 14, hy + 17); J['Eyebrows'] = (hx + 14, hy + 13); J['Mouth'] = (hx + 15, hy + 21)
    J['FrontHair'] = J['Head']
    tip_end = (J['PonytailTip'][0] - 4, pos['ponytail_tip'][1] + P['ponytail_tip'].shape[0])
    ENDS['PonytailTip'] = tip_end

    def rig_xy(p):
        return int(round(p[0] - ORIGIN_X)), int(round(p[1] - (REF_SOLE_ROW + 1)))

    bones = []
    for name, parent in PARENT.items():
        if name == 'Root':
            bones.append({'name': 'Root', 'parent': None, 'x': 0, 'y': 0, 'angle': 0, 'length': 0}); continue
        x, y = rig_xy(J[name])
        angle, length = 90, 0
        e = ENDS.get(name)
        if e is not None:
            ex, ey = rig_xy(J[e] if isinstance(e, str) else e)
            length = int(round(float(np.hypot(ex - x, ey - y))))
            angle = int(round(float(np.degrees(np.arctan2(ey - y, ex - x)))))
        if name in UPRIGHT:
            angle = -90
        if name.startswith('Foot'):
            angle, length = 0, 6
        if name.startswith('Shoulder') or name in ('Torso', 'Bust', 'Eyes', 'Eyebrows', 'Mouth', 'FrontHair'):
            length = 0
        bones.append({'name': name, 'parent': parent, 'x': x, 'y': y, 'angle': angle, 'length': length})
    parts = []
    for name, (bone, z) in PART_BONE.items():
        img = {'mouth': 'mouth_smile', 'eye_closed_near': 'eye_closed', 'eye_closed_far': 'eye_closed'}.get(name, name)
        key = 'mouth_smile' if name == 'mouth' else name
        x, y = pos[key]
        rx, ry = rig_xy((x, y))
        d = {'name': name, 'image': img, 'bone': bone, 'x': rx, 'y': ry, 'z': z}
        if name.startswith('eye_closed'):
            d['visible'] = False
        parts.append(d)
    return bones, parts


PONY_ROOT = (36, 7)


def contact(parts, path, z=6):
    names = list(parts)
    cols = 8
    cw = max(p.shape[1] for p in parts.values()) * z + 10
    ch = max(p.shape[0] for p in parts.values()) * z + 16
    out = Image.new('RGBA', (cols * cw, ((len(names) + cols - 1) // cols) * ch), (60, 170, 90, 255))
    d = ImageDraw.Draw(out)
    for i, n in enumerate(names):
        im = Image.fromarray(parts[n])
        x, y = (i % cols) * cw, (i // cols) * ch
        out.alpha_composite(im.resize((im.width * z, im.height * z), Image.NEAREST), (x + 4, y + 14))
        d.text((x + 4, y + 2), f'{n} {im.width}x{im.height}', fill=(0, 0, 0))
    out.save(path)


def main():
    os.makedirs(SHOT, exist_ok=True)
    parts, pal, log = sheet_parts()
    log += edits(parts)
    ref = reference(pal)
    contact(parts, os.path.join(SHOT, '4head-sheet-parts.png'))
    place, pos, alog = assemble(parts, ref)
    for u, (x, y, c) in place.items():
        print('place', u, x, y, round(c, 2))
    order = ['ponytail_tip', 'ponytail_middle', 'ponytail_root', 'jacket_tail_far', 'upper_arm_far', 'forearm_far', 'hand_far',
             'thigh_far', 'shin_far', 'foot_far', 'jacket_far', 'pelvis', 'torso', 'collar', 'bust', 'jacket_near', 'thigh_near',
             'shin_near', 'foot_near', 'jacket_tail_near', 'upper_arm_near', 'forearm_near', 'hand_near', 'neck', 'head_base', 'eye_far', 'eye_near', 'eyebrow_far', 'eyebrow_near', 'mouth_smile', 'beauty_mark', 'hair_front']
    comp = compose(parts, pos, order, ref.shape)
    z = 6
    side = Image.new('RGBA', (ref.shape[1] * z * 2 + 20, ref.shape[0] * z), (60, 170, 90, 255))
    side.alpha_composite(Image.fromarray(ref).resize((ref.shape[1] * z, ref.shape[0] * z), Image.NEAREST))
    side.alpha_composite(Image.fromarray(comp).resize((ref.shape[1] * z, ref.shape[0] * z), Image.NEAREST), (ref.shape[1] * z + 20, 0))
    side.save(os.path.join(SHOT, '4head-compare.png'))
    pos['eye_closed_near'] = pos['eye_closed']
    pos['eye_closed_far'] = (pos['head_base'][0] + FACE_POS['eye_closed_far'][0], pos['head_base'][1] + FACE_POS['eye_closed_far'][1])
    bones, rparts = build_rig(parts, pos)
    # write parts (the previous set is backed up in backup/v2_2.8head/)
    for f in os.listdir(OUT):
        if f.endswith('.png'):
            os.remove(os.path.join(OUT, f))
    manifest = {'source': 'source/parts_sheet_4head.webp', 'reference': 'source/reference_4head.webp',
                'sheetCell': SHEET_CELL, 'refCell': round(REF_CELL, 4), 'standHeight': STAND_H, 'parts': {}}
    for n, a in sorted(parts.items()):
        Image.fromarray(a).save(os.path.join(OUT, n + '.png'))
        manifest['parts'][n] = {'w': int(a.shape[1]), 'h': int(a.shape[0])}
    json.dump(manifest, open(os.path.join(OUT, 'manifest.json'), 'w'), indent=1, sort_keys=True)
    # reference at game scale for the debug side-by-side preview
    Image.fromarray(ref).save(os.path.join(BASE, 'source/reference_4head_game.png'))
    rp = os.path.join(BASE, 'rig.json')
    rig = json.load(open(rp))
    head = pos['head_base']
    chin = head[1] + CHIN_ROW  # chin outline row of head_base (the neck starts below it)
    rig.update({
        '_doc': 'Rest pose in rig space: origin under the pelvis on the ground line, +x = facing (right), y down, 1 unit = 1 game pixel. '
                'bones: absolute rest joint position + world rest angle (deg); converted to local at load. parts: image (parts/<image>.png) '
                'top-left at rest (x,y), attached to bone, z = default draw order (dynamic overrides in animations). '
                'Generated by scripts/build_4head.py from source/parts_sheet_4head.webp (parts) and source/reference_4head.webp (target).',
        'version': 2, 'height': STAND_H, 'headTop': head[1] - (REF_SOLE_ROW + 1), 'chinY': chin - (REF_SOLE_ROW + 1),
        'headHeight': chin - head[1] + 1, 'bones': bones, 'parts': rparts,
        'reference': {'image': 'reference_4head_game.png', 'x': -ORIGIN_X, 'y': -(REF_SOLE_ROW + 1)},
    })
    open(rp, 'w').write(json.dumps(rig, indent=1, ensure_ascii=False) + '\n')
    with open(os.path.join(OUT, 'EDITS.md'), 'w') as f:
        f.write('# Part processing (generated by scripts/build_4head.py)\n\n')
        f.write(f'- parts: source/parts_sheet_4head.webp, one scale for every part: {SHEET_CELL} sheet px per game px; '
                f'reference: source/reference_4head.webp at {REF_CELL:.3f} px per game px (standing {STAND_H}px). Originals untouched; '
                'the previous 2.8-head parts / rig / clips are in backup/v2_2.8head/.\n')
        f.write(f'- reduction: alpha >= 128, {PALETTE}-colour median-cut palette of the sheet, most frequent colour per cell (dark outline x1.5), '
                f'opaque at >= {COVER:.0%} coverage (thin line art {THIN}). No blending / anti-aliasing.\n')
        f.write('- clean-up: specks <= 2 px and edge fringe (light / red-magenta cells with <= 1 opaque neighbour) removed.\n')
        for l in log + alog:
            f.write('- ' + l + '\n')
        f.write('- rest pose: parts placed by construction (PLACE_FIX); limbs straight under the joints. The reference idle (legs apart) is the idle clip.\n')
    print('rig height', STAND_H, 'head', chin - head[1] + 1)
    Image.fromarray(ref).resize((ref.shape[1] * 6, ref.shape[0] * 6), Image.NEAREST).save(os.path.join(SHOT, '4head-reference.png'))
    np.save('/tmp/claude-0/s/237835440629/scratchpad/ref96.npy', ref)
    print('ref', ref.shape, 'REF_CELL', round(REF_CELL, 3))
    for n, p in parts.items():
        print(n, p.shape[1], 'x', p.shape[0])
    print('\n'.join(log))


if __name__ == '__main__':
    import sys
    if '--sheet-parts' not in sys.argv:
        sys.exit('build_4head.py is now a helper module (reduction + sheet face parts) for scripts/build_4head_ref.py.\n'
                 'The current parts are cut from the assembled original: run  python3 scripts/build_4head_ref.py\n'
                 '(--sheet-parts rebuilds the OLD sheet-based parts and overwrites parts/ and rig.json)')
    main()
