#!/usr/bin/env python3
"""Assemble the protagonist rest pose from rig.json (review tool, stage 2).

Writes screenshots/rig-rest.png: the rest pose at 1x and 8x with a head-height
(head) guide and the bone joints. Usage: python3 scripts/compose_rig.py
"""
import json
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.path.join(ROOT, 'assets/characters/protagonist')


def compose(rig, hidden=()):
    W, H, OX, OY = 110, 120, 55, 112
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for p in sorted(rig['parts'], key=lambda p: p['z']):
        if p['name'] in hidden or not p.get('visible', True):
            continue
        part = Image.open(os.path.join(BASE, 'parts', p['image'] + '.png')).convert('RGBA')
        im.alpha_composite(part, (OX + p['x'], OY + p['y']))
    return im, OX, OY


def main():
    rig = json.load(open(os.path.join(BASE, 'rig.json')))
    im, OX, OY = compose(rig)
    z = 8
    big = Image.new('RGBA', (im.width * z, im.height * z), (60, 60, 84, 255))
    big.alpha_composite(im.resize((im.width * z, im.height * z), Image.NEAREST))
    d = ImageDraw.Draw(big)
    for k in range(5):
        y = (OY - rig['headHeight'] * k) * z
        d.line([(0, y), (big.width, y)], fill=(255, 255, 0, 120))
    for b in rig['bones']:
        x, y = (OX + b['x']) * z, (OY + b['y']) * z
        d.ellipse([x - 4, y - 4, x + 4, y + 4], outline=(0, 255, 255, 255))
    ys = [y for y in range(im.height) if any(im.getpixel((x, y))[3] for x in range(im.width))]
    print('figure rows', ys[0] - OY, '..', ys[-1] - OY, 'height', ys[-1] - ys[0] + 1)
    out = Image.new('RGBA', (big.width + im.width * 2 + 20, big.height), (60, 60, 84, 255))
    out.alpha_composite(big, (0, 0))
    out.alpha_composite(im.resize((im.width * 2, im.height * 2), Image.NEAREST), (big.width + 10, 10))
    os.makedirs(os.path.join(ROOT, 'screenshots'), exist_ok=True)
    out.save(os.path.join(ROOT, 'screenshots', 'rig-rest.png'))


if __name__ == '__main__':
    main()
