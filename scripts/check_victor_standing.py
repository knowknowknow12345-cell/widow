#!/usr/bin/env python3
"""
Puts Victor's five faces together the way the game does it, checks them and draws the review sheets (not used by the
game):   python3 scripts/check_victor_standing.py [outDir]     default: assets/portraits/victor_cross/preview
Exit code 1 when a check fails.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

import build_victor_standing as V

ROOT, OUT = V.ROOT, Path(sys.argv[1]) if len(sys.argv) > 1 else V.ROOT / 'preview'
CONF = json.loads((ROOT / 'portrait_config.json').read_text())
ERA = CONF['eras'][V.ERA]
PARTS = json.loads((ROOT / V.ERA / 'expression_config.json').read_text())
bad = []


def check(ok, what):
    print(('ok   ' if ok else 'FAIL ') + what)
    if not ok: bad.append(what)


def head(name, only=None):
    im = Image.open(ROOT / ERA['base']).convert('RGBA')
    for p in sorted(PARTS.get(name, []), key=lambda p: p['z']):
        if only is None or p['part'] in only: im.alpha_composite(Image.open(ROOT / p['file']).convert('RGBA'), (p['x'], p['y']))
    return im


def figure(name, k=.74, size=(1200, 936), left=0, top=18):
    """Body and head on the neck joint, 1080p px."""
    b = CONF['bodies']['default']; hs = ERA['scale'] * k
    im = Image.new('RGBA', size, (52, 60, 82, 255))
    body = Image.open(ROOT / b['file']).convert('RGBA'); body = body.resize((round(body.width * k), round(body.height * k)), Image.Resampling.LANCZOS)
    h = head(name); h = h.resize((round(h.width * hs), round(h.height * hs)), Image.Resampling.LANCZOS)
    nx, ny = left + b['neck'][0] * k, top + ERA['neck'][1] * hs
    for pic, (x, y) in ((body, (nx - b['neck'][0] * k, ny - b['neck'][1] * k)), (h, (nx - ERA['neck'][0] * hs, ny - ERA['neck'][1] * hs))):
        x, y = round(x), round(y); im.alpha_composite(pic, (max(0, x), max(0, y)), (max(0, -x), max(0, -y)))
    return im


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    check(set(PARTS) == set(V.PICTURES), 'five expressions: ' + ', '.join(PARTS))
    faces = {n: np.asarray(head(n)).astype(int) for n in PARTS}
    shape = faces['default'].shape[:2]
    big = V.poly((V.H, V.W), V.FACE)
    face = V.cv2.resize(big.astype(np.float32), shape[::-1], interpolation=V.cv2.INTER_AREA) > 0
    drops = V.poly((V.H, V.W), *[[(x0, y0), (x1, y0), (x1, y1), (x0, y1)] for b in V.DROPS.values() for x0, y0, x1, y1 in b], *V.BLUSH)
    face |= V.cv2.resize(drops.astype(np.float32), shape[::-1], interpolation=V.cv2.INTER_AREA) > 0
    for n, f in faces.items():
        d = np.abs(f - faces['default']).max(-1)
        check(not d[~face].any(), f'{n}: nothing outside the face area differs from the default (hair, ear, earring, jaw, neck, outline)')
        names = [p['part'] for p in PARTS[n]]
        want = ['eyes', 'mouth', 'nose'] + (['sweat'] if n in V.DROPS else []) + (['blush'] if n == 'lecherous' else [])
        check(names == want, f'{n}: parts {names}')
    src = V.small(V.load(ROOT / 'source/head_default.webp')[:V.H, :V.W])
    d = np.abs(faces['default'] - src)
    d = (d[..., :3].max(-1) * (src[..., 3] / 255))[face]
    check(np.percentile(d, 99.5) <= 6, f'default face put together again = the original ({np.percentile(d, 99.5):.1f} of 255 at the 99.5th percentile)')
    cover = {n: head(n) for n in PARTS}
    # sheets
    w, h = shape[1], shape[0]
    base = Image.new('RGBA', (w * 3, h * 2), (52, 60, 82, 255))
    for i, n in enumerate(('base', *PARTS)):
        base.alpha_composite(head(n), (i % 3 * w, i // 3 * h)); ImageDraw.Draw(base).text((i % 3 * w + 8, i // 3 * h + 8), n, 'white', font_size=28)
    base.convert('RGB').save(OUT / 'heads.png')
    keys = ('eyes', 'nose', 'mouth', 'sweat', 'blush'); cw, ch = 380, 330
    sheet = Image.new('RGBA', (cw * 5, ch * 5), (96, 110, 140, 255)); g = ImageDraw.Draw(sheet)
    for r, n in enumerate(PARTS):
        for p in PARTS[n]:
            im = Image.open(ROOT / p['file']).convert('RGBA'); c = keys.index(p['part']); im.thumbnail((cw - 16, ch - 40))
            sheet.alpha_composite(im, (c * cw + (cw - im.width) // 2, r * ch + 32 + (ch - 40 - im.height) // 2))
        for c, k in enumerate(keys): g.rectangle((c * cw, r * ch, (c + 1) * cw - 1, (r + 1) * ch - 1), outline=(52, 60, 82)); g.text((c * cw + 6, r * ch + 4), f'{n} / {k}', 'white', font_size=18)
    sheet.convert('RGB').save(OUT / 'expression_parts.png')
    figure('default').convert('RGB').save(OUT / 'body_and_face.png')
    five = Image.new('RGB', (640 * 5, 620))
    for i, n in enumerate(PARTS):
        five.paste(figure(n).convert('RGB').crop((200, 0, 1040, 814)).resize((640, 620), Image.Resampling.LANCZOS), (i * 640, 0)); ImageDraw.Draw(five).text((i * 640 + 10, 8), n, 'white', font_size=30)
    five.save(OUT / 'five_expressions.png')
    sys.exit(1 if bad else 0)


if __name__ == '__main__': main()
