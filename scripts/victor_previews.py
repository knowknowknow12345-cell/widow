"""Review pictures of Victor's combat rig (not used by the game) -> assets/characters/victor/previews:
joints.png (the parts with their pivots), idle_pose.png (original | parts in game pixels | first idle frame), clips.png.

    python3 scripts/victor_previews.py
"""
from PIL import Image, ImageDraw
import build_victor as V

OUT = V.SRC / 'previews'
BG = '#3d4a6b'


def cel(frame, k, w=170, h=150):
    im = V.paletted(frame).convert('RGBA').crop((V.OX - w // 2, V.OY - h + 14, V.OX + w // 2, V.OY + 14))
    return im.resize((w * k, h * k), 0)


def joints():
    names = [l[0] for l in V.RIG['layers']]
    sheet = Image.new('RGBA', (5 * 300, 4 * 330), BG); d = ImageDraw.Draw(sheet)
    for i, n in enumerate(names):
        p = V.PARTS[n]; im = Image.open(V.SRC / p['file']).convert('RGBA'); k = min(270 / im.width, 270 / im.height, 1.6)
        x, y = i % 5 * 300 + 150 - im.width * k / 2, i // 5 * 330 + 168 - im.height * k / 2
        sheet.alpha_composite(im.resize((round(im.width * k), round(im.height * k)), 0), (round(x), round(y)))
        a, b = x + p['localPivot'][0] * k, y + p['localPivot'][1] * k
        d.line((a - 12, b, a + 12, b), '#40ffd0', 3); d.line((a, b - 12, a, b + 12), '#40ffd0', 3); d.ellipse((a - 7, b - 7, a + 7, b + 7), outline='#40ffd0', width=2)
        d.text((i % 5 * 300 + 10, i // 5 * 330 + 6), f"{n}  <- {p['bone']}  z{p['z']}", 'white', font_size=17)
    sheet.convert('RGB').save(OUT / 'joints.png')


def idle():
    src = Image.open(V.SRC / 'source/original.webp').convert('RGBA'); k = 5 * V.K
    a = src.resize((round(src.width * k), round(src.height * k)), Image.Resampling.LANCZOS)
    im = Image.new('RGBA', (850 * 3, 750), BG)
    im.alpha_composite(a, (round(425 - V.RIG['reference']['feet'][0] * k), round((150 - 14) * 5 - 1370 * k)))
    im.alpha_composite(cel(V.draw({}), 5), (850, 0)); im.alpha_composite(cel(V.draw(V.CLIPS['idle'][2][0]), 5), (1700, 0))
    d = ImageDraw.Draw(im)
    for i, t in enumerate(('original picture', 'the 19 parts, rest pose', 'idle, frame 1')): d.text((850 * i + 12, 8), t, 'white', font_size=26)
    im.convert('RGB').save(OUT / 'idle_pose.png')


def clips():
    show = ['idle', 'walk', 'chargePrep', 'charge', 'grab', 'holdUp', 'slam', 'recover', 'lift', 'liftHold', 'drop', 'coil', 'rise', 'hover', 'dive', 'pound', 'hit', 'stagger', 'ceiling', 'burst', 'float', 'command', 'shoot', 'airPrep', 'airDash', 'airRecover', 'defeat', 'kneel', 'yield', 'defeated']
    im = Image.new('RGBA', (6 * 510, 5 * 450), BG); d = ImageDraw.Draw(im)
    for i, n in enumerate(show):
        ps = V.CLIPS[n][2]; im.alpha_composite(cel(V.draw(ps[-1] if not V.CLIPS[n][1] else ps[len(ps) // 3]), 3), (i % 6 * 510, i // 6 * 450)); d.text((i % 6 * 510 + 8, i // 6 * 450 + 6), n, 'white', font_size=22)
    im.convert('RGB').save(OUT / 'clips.png')


if __name__ == '__main__': joints(); idle(); clips()
