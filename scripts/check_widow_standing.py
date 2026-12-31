#!/usr/bin/env python3
"""
Checks the nine faces of build_widow_standing.py and draws the review sheets (not used by the game):

    python3 scripts/check_widow_standing.py [outDir]   # default: assets/portraits/widow_v3/preview

Every face is put together here the way the game does it (base, then the parts of expression_config.json by z) and
compared with the others pixel by pixel. Exit code 1 when a check fails.
"""
import hashlib
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1] / 'assets/portraits/widow_v3'
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'preview'
CONF = json.loads((ROOT / 'portrait_config.json').read_text())
KO = {'gentle': '유함', 'surprised': '놀람', 'playful': '장난', 'confident': '자신만만', 'laughing': '웃김', 'pout': '뾰루퉁',
      'neutral': '기본', 'irritated': '짜증', 'rage': '분노'}
MARK = {'past': (796.7, 489.9), 'present': (817.7, 710.1)}
# what may change at all: brows and eyes with their lashes and tears, cheeks; the mouth (px of the head base)
FACE = {'past': [(690, 250, 1125, 562), (840, 575, 990, 668)], 'present': [(712, 470, 1140, 805), (868, 810, 996, 890)]}
FONT = next((p for p in ('/usr/share/fonts/truetype/nanum/NanumGothic.ttf', '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
                         '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc') if Path(p).exists()), None)
bad = []


def check(ok, what):
    print(('ok   ' if ok else 'FAIL ') + what)
    if not ok:
        bad.append(what)


def rgba(path):
    return Image.open(path).convert('RGBA')


def label(img, xy, text, size=26, fill=(60, 50, 70)):
    d = ImageDraw.Draw(img)
    f = ImageFont.truetype(FONT, size) if FONT else ImageFont.load_default(size)
    d.text(xy, text, font=f, fill=fill)


def pieces(era):
    f = ROOT / era / 'head_layers.json'
    return json.loads(f.read_text()) if f.exists() else []


def base_of(era, behind=None):
    """The head without an expression: its one picture, or its pieces (behind: only those behind or before the body)."""
    if not pieces(era):
        return rgba(ROOT / era / 'head_base.png')
    img = Image.new('RGBA', (CONF['eras'][era]['width'], CONF['eras'][era]['height']))
    for p in sorted(pieces(era), key=lambda p: (not p.get('behind'), p['z'])):
        if behind is None or bool(p.get('behind')) == behind:
            img.alpha_composite(rgba(ROOT / p['file']), (p['x'], p['y']))
    return img


def face(era, parts):
    img = base_of(era)
    for p in sorted(parts, key=lambda p: p['z']):
        if p['visible']:
            img.alpha_composite(rgba(ROOT / p['file']), (p['x'], p['y']))
    return img


def standing(era, head, box, z):
    """Body and head joined at the neck, box in body px, z output px per body px."""
    h = CONF['eras'][era]
    b = CONF['bodies'][h.get('body', CONF['defaultBody'])]
    w, t = round((box[2] - box[0]) * z), round((box[3] - box[1]) * z)
    out = Image.new('RGBA', (w, t), (236, 234, 240, 255))

    def put(img, k, neck):
        s = img.resize((round(img.width * k * z), round(img.height * k * z)), Image.LANCZOS)
        x, y = (b['neck'][i] - neck[i] * k - box[i] for i in (0, 1))
        layer = Image.new('RGBA', out.size)
        layer.paste(s, (round(x * z), round(y * z)))
        out.alpha_composite(layer)
    if pieces(era):
        front, back = np.array(head), np.array(base_of(era, False))
        put(base_of(era, True), h['scale'], h['neck'])
        front[back[..., 3] == 0] = 0                                # the pieces before the body, with the expression on them
        head = Image.fromarray(front)
    put(rgba(ROOT / b['file']), 1, b['neck'])
    put(head, h['scale'], h['neck'])
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    faces, table = {}, {}
    for era in CONF['eras']:
        table[era] = json.loads((ROOT / era / 'expression_config.json').read_text())
        faces[era] = {n: face(era, ps) for n, ps in table[era].items()}
    names = [(era, n) for era in table for n in table[era]]
    check(len(names) == 9, f'nine expressions: {[n for _, n in names]}')

    for era in table:
        base = np.array(base_of(era)).astype(int)
        h, w = base.shape[:2]
        allowed = np.zeros((h, w), bool)
        for x0, y0, x1, y1 in FACE[era]:
            allowed[y0:y1, x0:x1] = True
        lum = base[..., :3].mean(-1)
        # lilac, against the warm skin and its rosy shade under the bangs; the black lines are nobody's
        hair = (base[..., 2] - base[..., 1] > 7) & (base[..., 0] - base[..., 2] < 30) & (lum > 60) & (base[..., 3] > 0)
        y, x = np.mgrid[:h, :w]
        mark = np.hypot(x - MARK[era][0], y - MARK[era][1]) < 8
        arr = {n: np.array(f).astype(int) for n, f in faces[era].items()}
        for n, ps in table[era].items():
            for p in ps:
                im = rgba(ROOT / p['file'])
                if im.size != (p['w'], p['h']) or p['x'] < 0 or p['y'] < 0 or p['x'] + p['w'] > w or p['y'] + p['h'] > h:
                    check(False, f'{era}/{n}/{p["part"]}: size and place as configured')
            off = (np.abs(arr[n] - base).max(-1) > 0) & ~allowed
            check(not off.any(), f'{era}/{n}: 0 px differ from the base outside eyes, brows, cheeks and mouth ({off.sum()})')
            # under the rage shadow the skin around the mark is darker, the mark itself is not
            m = mark & (lum < 60) if any(p['part'] == 'face_shadow' for p in ps) else mark
            check(m.sum() > 60 and (arr[n][m] == base[m]).all(), f'{era}/{n}: beauty mark identical ({m.sum()} px)')
            check((arr[n][..., 3] == base[..., 3]).all(), f'{era}/{n}: outline (alpha) identical')
            for p in ps:
                if p['part'] == 'face_shadow':
                    a = np.zeros((h, w), int)
                    a[p['y']:p['y'] + p['h'], p['x']:p['x'] + p['w']] = np.array(rgba(ROOT / p['file']))[..., 3]
                    check(not (hair & (a > 0)).any(), f'{era}/{n}: shadow stays off the hair ({(hair & (a > 0)).sum()})')
        first = next(iter(arr))
        for n in arr:
            d = (np.abs(arr[n] - arr[first]).max(-1) > 0) & ~allowed
            if d.any():
                check(False, f'{era}: {first} and {n} differ outside the face')
        check(True, f'{era}: all expressions compared with one another')
    files = [hashlib.sha1(base_of(e).tobytes()).hexdigest() for e in table]
    check(len(set(files)) == len(files), 'one head base per era, two different ones')

    # ---- sheets
    crops = {'past': (330, 60, 1230, 960), 'present': (330, 280, 1230, 1180)}
    for era, n in names:
        im = Image.new('RGBA', faces[era][n].size, (255, 255, 255, 255))
        im.alpha_composite(faces[era][n])
        im.convert('RGB').save(OUT / f'face_{era}_{n}.webp', quality=90, method=4)
    for title, want, cols in (('faces_past', ['past'], 3), ('faces_present', ['present'], 3), ('faces_all', ['past', 'present'], 3)):
        items = [(e, n) for e, n in names if e in want]
        c = 520
        sheet = Image.new('RGB', (cols * c, -(-len(items) // cols) * (c + 44)), 'white')
        for i, (e, n) in enumerate(items):
            f = faces[e][n].crop(crops[e]).resize((c, c), Image.LANCZOS)
            sheet.paste(f, (i % cols * c, i // cols * (c + 44) + 44), f)
            label(sheet, (i % cols * c + 12, i // cols * (c + 44) + 6), f'{"과거" if e == "past" else "현재"} {KO[n]} / {n}')
        sheet.save(OUT / f'{title}.png')
    keys = ['face_shadow', 'blush_left', 'blush_right', 'eye_left', 'eye_right', 'eyebrow_left', 'eyebrow_right', 'mouth', 'tear_left', 'tear_right']
    cw, ch = 250, 190
    sheet = Image.new('RGB', (150 + cw * len(keys), 40 + ch * len(names)), (222, 214, 226))
    for j, k in enumerate(keys):
        label(sheet, (156 + j * cw, 8), k, 22)
    for i, (e, n) in enumerate(names):
        label(sheet, (8, 40 + i * ch + 80), f'{KO[n]}', 24)
        for p in table[e][n]:
            im = rgba(ROOT / p['file'])
            k = min(1, (cw - 16) / im.width, (ch - 16) / im.height)
            im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
            sheet.paste(im, (150 + keys.index(p['part']) * cw + (cw - im.width) // 2, 40 + i * ch + (ch - im.height) // 2), im)
    sheet.save(OUT / 'parts.png')
    for era in table:
        frames = [Image.new('RGB', (480, 480), 'white') for _ in table[era]]
        for fr, f in zip(frames, faces[era].values()):
            f = f.crop(crops[era]).resize((480, 480), Image.LANCZOS)
            fr.paste(f, (0, 0), f)
        frames[0].save(OUT / f'switch_{era}.gif', save_all=True, append_images=frames[1:], duration=700, loop=0)
    box, z = (110, -250, 910, 560), 0.75
    w, h = round((box[2] - box[0]) * z), round((box[3] - box[1]) * z)
    sheet = Image.new('RGB', (3 * w, 3 * (h + 40)), 'white')
    for i, (e, n) in enumerate(names):
        sheet.paste(standing(e, faces[e][n], box, z).convert('RGB'), (i % 3 * w, i // 3 * (h + 40) + 40))
        label(sheet, (i % 3 * w + 10, i // 3 * (h + 40) + 6), f'{"과거" if e == "past" else "현재"} {KO[n]}')
    sheet.save(OUT / 'standing_all.png')
    box = (110, -260, 910, 1536)
    pair = [standing(e, faces[e][CONF['eras'][e]['defaultExpression']], box, 0.7).convert('RGB') for e in ('present', 'past')]
    sheet = Image.new('RGB', (pair[0].width * 2, pair[0].height))
    sheet.paste(pair[0], (0, 0))
    sheet.paste(pair[1], (pair[0].width, 0))
    sheet.save(OUT / 'standing_eras.png')
    print(f'{len(bad)} failed; sheets in {OUT}')
    sys.exit(bool(bad))


if __name__ == '__main__':
    main()
