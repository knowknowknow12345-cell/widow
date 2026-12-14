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
    neck = h[15:].copy()
    save('head_base', head, manifest)
    save('neck', neck, manifest)
    doc.append('head_full (18x19): no separate neck on the sheet; rows 0-16 -> head_base (ears included), '
               'rows 15-18 -> neck (2px overlap, hidden under the head).')
    # Jackets: each piece contains a sleeve end with a white cuff -> cuff cells removed
    # (arms are separate parts). Bottom = coat tail (own spring joint).
    for src, side, cuff, cut in (('jacket_src_b', 'near', (11, 13, 15, 18), 17),
                                 ('jacket_src_a', 'far', (0, 14, 4, 19), 18)):
        a = raw[src].copy()
        n = _remove_white(a, cuff)
        body, tail = split_rows(a, [cut], 2)
        save(f'jacket_{side}', body, manifest)
        save(f'jacket_tail_{side}', tail, manifest)
        doc.append(f'{src} -> jacket_{side} (rows 0-{cut - 1}) + jacket_tail_{side} (rows {cut - 2}-, 2px overlap); '
                   f'{n} white cuff cells removed (sleeve cuff belongs to the arm).')
    doc.append('collar (shirt collar) kept as an extra torso detail part.')
    return doc
