"""Manual, documented part fixes for the protagonist sheet (called by extract_sprites.py).

Every change is returned as a line for parts/EDITS.md. Coordinates are in reduced
(game) pixels of the auto-reduced source piece.
"""
import numpy as np


def _remove_white(a, rect):
    """Clear near-white (cuff) cells inside rect; returns count."""
    x0, y0, x1, y1 = rect
    sub = a[y0:y1, x0:x1]
    white = (sub[:, :, 3] > 0) & (sub[:, :, :3].astype(int).min(axis=2) > 170)
    sub[white, 3] = 0
    return int(white.sum())


def _remove_sleeve(a, side):
    """The sleeve runs along one edge of each jacket piece, separated from the body by
    the dark fold line. Cells on the sleeve side of that line are cleared."""
    n = 0
    h = a.shape[0]
    for r in range(h):
        if side == 'near':  # sleeve on the right edge, fold line from (r5,x7) to (r17,x10)
            if r < 2 or r > 17:
                continue
            sep = int(round(7 + max(0, r - 5) * 3 / 12))
            sl = a[r, sep + 1:]
        else:  # far piece: sleeve on the left edge, fold line from (r3,x4) to (r16,x6)
            if r < 3 or r > 19:
                continue
            sep = int(round(4 + (r - 3) * 2 / 13))
            if r >= 14:
                sep = 5  # bottom border of the cuff
            sl = a[r, :sep]
        n += int((sl[:, 3] > 0).sum())
        sl[:, 3] = 0
    return n


def apply(raw, save, manifest, split_rows, clear, trim):
    doc = []
    # Ponytail: the sheet has one continuous ponytail (knob + body + split ends). Cut into 3
    # joints with a 2px overlap so rotation never opens a gap.
    root, mid, tip = split_rows(raw['ponytail_full'], [10, 20], 2)
    save('ponytail_root', root, manifest)
    save('ponytail_middle', mid, manifest)
    save('ponytail_tip', tip, manifest)
    doc.append('ponytail_full (15x30) split at rows 10/20 into ponytail_root/middle/tip, 2px overlap. '
               'ponytail_alt_strand / ponytail_alt_upper kept as unused alternates.')
    # Head: the neck is drawn as part of the head piece -> rows 16.. become `neck`.
    h = raw['head_full']
    head = h[:17].copy()
    # The neck strip in head_full is mixed with hair strands at this scale, so the neck
    # is rebuilt from the head's own skin / outline colours (5x5, outline left & right).
    px = head[:, :, :3].astype(int)
    opaque = head[:, :, 3] > 0
    skin_mask = opaque & (px[:, :, 0] > 200) & (px[:, :, 0] - px[:, :, 2] > 25)
    dark_mask = opaque & (px.sum(axis=2) < 200)
    skin = np.median(head[skin_mask][:, :3], axis=0).astype(np.uint8)
    dark = head[dark_mask][0, :3]
    neck = np.zeros((5, 5, 4), np.uint8)
    neck[:, :, :3] = skin
    neck[:, :, 3] = 255
    neck[:, 0, :3] = dark
    neck[:, 4, :3] = dark
    save('head_base', head, manifest)
    save('neck', neck, manifest)
    doc.append('head_full (18x19): no separate neck on the sheet; rows 0-16 -> head_base (ears included), '
               'neck rebuilt as a 5x5 skin column with outline in the head\'s own colours '
               '(the sheet neck is mixed with hair strands at game scale). Top is hidden under the head.')
    # Jackets: each piece contains a sleeve end with a white cuff -> cuff cells removed
    # (arms are separate parts). Bottom = coat tail (own spring joint).
    for src, side, cuff, cut in (('jacket_src_b', 'near', (11, 13, 15, 18), 17),
                                 ('jacket_src_a', 'far', (0, 14, 4, 19), 18)):
        a = raw[src].copy()
        n = _remove_white(a, cuff)
        n += _remove_sleeve(a, side)
        body, tail = split_rows(a, [cut], 2)
        save(f'jacket_{side}', body, manifest)
        save(f'jacket_tail_{side}', tail, manifest)
        doc.append(f'{src} -> jacket_{side} (rows 0-{cut - 1}) + jacket_tail_{side} (rows {cut - 2}-, 2px overlap); '
                   f'{n} cuff + sleeve cells removed along the dark fold line (arms are separate parts).')
    # Face detail scale: the sheet draws the eyes for a much larger face. At the shared
    # pixel scale both eyes together are 15px wide but the face is ~9px. Parts are NOT
    # resized; instead the 3/4 view is kept by cropping: the near eye keeps iris + upper
    # lash (outer lash wing dropped), the far eye keeps only its iris side (foreshortened).
    crops = {'eye_near': (2, 8), 'eye_far': (3, 7), 'eye_closed': (1, 6),
             'eyebrow_near': (1, 7), 'eyebrow_far': (3, 6)}
    for n, (c0, c1) in crops.items():
        save(n, raw[n][:, c0:c1].copy(), manifest)
    doc.append('eye_near / eye_far / eye_closed / eyebrow_near / eyebrow_far cropped (columns '
               + ', '.join(f'{n} {c0}-{c1 - 1}' for n, (c0, c1) in crops.items())
               + ') because at the shared scale the sheet eyes (8+7px) are wider than the face (~9px). '
               'No resizing; the far eye shows only its iris side (3/4 view).')
    doc.append('collar (shirt collar) kept as an extra torso detail part.')
    return doc
