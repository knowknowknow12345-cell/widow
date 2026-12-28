"""INTERLUDE 02, the hospital room (STAGE 02 클리어 후 시나리오 명세 34): bright, clean, in colour again.

    python3 scripts/build_scene_hospital.py [previewDir]

Writes assets/scenes/hospital/*.png + hospital.json. `front` things are drawn over the people in the room (the cover).
"""
import sys
from scene_pixels import *

W, H, FL = 640, 360, 232
S = Scene('hospital')
WALL, MINT, STEEL = '#e9f1ef', '#bcd8d2', '#aebbc4'


def room():
    im, b = new(W, H, WALL)
    b.r('#f7fbfa', 0, 0, W, 14); b.r('#c6d5d3', 0, 14, W, 2)
    for x in (96, 330, 520): b.r('#cfdcda', x, 3, 74, 9); b.r('#ffffff', x + 2, 4, 70, 7)           # ceiling lights
    b.r(MINT, 0, 150, W, FL - 150); b.r('#a4c6bf', 0, 150, W, 2); b.r('#f7fbfa', 0, 147, W, 3); b.r('#cfe4df', 0, 153, W, 1)
    for x in range(0, W, 80): b.r('#aecdc7', x, 154, 1, FL - 166); b.r('#cbe2dd', x + 1, 154, 1, FL - 166)
    b.r('#8fb0aa', 0, FL - 12, W, 12); b.r('#b9d3ce', 0, FL - 12, W, 1)
    bands(im, FL, H, ['#c9d3d3', '#d6dfde', '#c2cdcd'])
    for x in range(-200, W + 200, 64): b.l('#b4c0c0', 320 + (x - 320) * .82, FL, 320 + (x - 320) * 1.5, H)
    for y in (246, 266, 296, 336): b.r('#b4c0c0', 0, y, W, 1)
    b.r('#7f9d98', 0, FL, W, 1)
    for i in range(3):                                       # the window's light on the floor
        l = Image.new('RGBA', im.size); ImageDraw.Draw(l).polygon([(214 + i * 4, FL), (372 - i * 3, FL), (470 - i * 8, H), (240 + i * 8, H)], (255, 255, 240, 34)); im.alpha_composite(l)
    return im


def window():
    w, h = 176, 112
    im, b = new(w, h); shaded(b, 0, 0, w, h, '#f7fafa', .08)
    sky = canvas(w - 16, h - 18); bands(sky, 0, h - 18, ['#a9d5ee', '#c6e5f3', '#e9f6f8', '#fdfdf0']); q = Pen(sky, 0, 0); r = Random(9)
    for cx, cy in ((36, 22), (118, 34)): q.p('#ffffff', cx - 22, cy + 6, cx - 13, cy - 3, cx, cy - 8, cx + 12, cy - 3, cx + 22, cy + 6)
    for x in range(0, w, 11): hh = r.randrange(16, 40); q.r('#b7cdd4', x, h - 18 - hh, 10, hh); [q.r('#e2eef0', x + 2 + (k % 2) * 4, h - 14 - hh + k // 2 * 6, 2, 3) for k in range(6)]
    for i in range(90): q.r(r.choice(['#8dbb8a', '#a9d09f', '#79a87a']), r.randrange(0, w), h - 18 - r.randrange(0, 14), 5, 4)
    im.alpha_composite(sky, (8, 8)); b.r('#8fa3a8', 8, 8, w - 16, 1)
    b.r('#e8eeee', w // 2 - 3, 8, 6, h - 18); b.r('#b2bfc2', w // 2 + 3, 8, 1, h - 18); b.r('#c9d4d5', w // 2 + 8, 56, 3, 10)
    shaded(b, 0, h - 10, w, 10, '#f7fafa', .14)
    b.p(INK, 140, h - 10, 138, h - 24, 152, h - 24, 150, h - 10); b.p('#8fb9c9', 141, h - 11, 139, h - 23, 151, h - 23, 149, h - 11); b.r('#d3eaf0', 141, h - 22, 2, 10)
    for a, c in ((-8, '#f2c14e'), (0, '#f7f0e4'), (8, '#f2c14e')): b.l('#6fa262', 145, h - 24, 145 + a, h - 36 + abs(a) // 2); b.r(INK, 145 + a - 3, h - 41 + abs(a) // 2, 7, 7); b.r(c, 145 + a - 2, h - 40 + abs(a) // 2, 5, 5); b.r('#c98a2c', 145 + a, h - 38 + abs(a) // 2, 1, 1)
    return im


def monitor():
    """A monitor on its stand; the screen (8, 6, 34 x 24) is drawn live."""
    im, b = new(52, 176)
    b.r(INK, 22, 36, 7, 132); b.r(STEEL, 23, 36, 5, 132); b.r('#dfe7ec', 23, 36, 1, 132)
    shaded(b, 0, 0, 51, 38, '#e3e9ec', .16, 2); b.r(INK, 6, 4, 38, 28); b.r('#0d2630', 7, 5, 36, 26)
    for i, c in enumerate(('#d9635a', '#e3b552', '#6fae78')): b.r(c, 8 + i * 6, 34, 3, 2)
    shaded(b, 8, 62, 36, 28, '#cfd9de', .16, 1); b.r('#5b7f8c', 12, 67, 16, 8); b.r('#9fd3c7', 13, 68, 12, 2); [b.r('#7b8a93', 32, 67 + i * 5, 7, 3) for i in range(4)]
    b.p(INK, 8, 175, 12, 167, 39, 167, 43, 175); b.p(STEEL, 10, 174, 13, 168, 38, 168, 41, 174)
    return im


def iv():
    im, b = new(34, 192)
    b.r(INK, 15, 4, 4, 180); b.r(STEEL, 16, 4, 2, 180); b.r('#eef3f6', 16, 4, 1, 180); b.l(INK, 3, 6, 3, 3, 31, 3, 31, 6, w=2)
    b.p(INK, 0, 9, 13, 9, 13, 36, 8, 42, 5, 42, 0, 36); b.p('#d9eef4', 1, 10, 12, 10, 12, 35, 8, 41, 5, 41, 1, 35); b.p('#a9d6e4', 1, 20, 12, 20, 12, 35, 8, 41, 5, 41, 1, 35); b.r('#ffffff', 3, 12, 2, 20); b.r('#7a97a5', 7, 13, 4, 1); b.r('#7a97a5', 7, 15, 4, 1)
    b.l(INK, 2, 188, 16, 180, 32, 188, w=3); b.l(STEEL, 3, 187, 16, 181, 31, 187); b.r(INK, 0, 187, 5, 5); b.r(INK, 29, 187, 5, 5)
    return im


def bed():
    """Frame, mattress, pillow. Its left edge is x 0; the top of the mattress y 50."""
    w, h = 214, 96
    im, b = new(w, h)
    for x in (16, 192): b.r(INK, x, 72, 6, 18); b.r(STEEL, x + 1, 72, 4, 17); b.r(INK, x - 2, 88, 10, 8); b.r('#5a666e', x - 1, 89, 8, 6); b.r('#9fb0b8', x + 1, 91, 3, 2)
    shaded(b, 0, 8, 12, 72, '#dfe7e9', .16, 3); b.r('#a7bcc0', 3, 18, 6, 40); shaded(b, w - 11, 30, 11, 50, '#dfe7e9', .16, 3)
    shaded(b, 8, 64, w - 16, 12, STEEL, .2)
    shaded(b, 10, 50, w - 20, 16, '#f7fafb', .06, 2); b.r('#d3dfe3', 12, 62, w - 24, 2)
    b.p(INK, 12, 50, 13, 38, 20, 32, 52, 32, 60, 38, 62, 50); b.p('#ffffff', 14, 49, 15, 39, 21, 34, 51, 34, 58, 39, 60, 49); b.p('#dbe6ea', 14, 49, 16, 44, 40, 46, 60, 44, 60, 49); b.l('#eaf1f3', 24, 38, 46, 37)
    return im


def cover():
    """The white cover, over her: folds falling over the front edge, the sheet turned back at the top."""
    w, h = 142, 48
    im, b = new(w, h)
    b.p(INK, 0, 14, 5, 9, 30, 8, 58, 3, 84, 6, 118, 8, 140, 13, 141, 42, 120, 44, 96, 42, 70, 45, 44, 42, 20, 45, 1, 42)
    b.p('#f4f8f9', 1, 15, 6, 10, 30, 9, 58, 4, 84, 7, 118, 9, 139, 14, 140, 41, 120, 43, 96, 41, 70, 44, 44, 41, 20, 44, 2, 41)
    b.p('#dce7eb', 2, 28, 30, 25, 70, 27, 110, 24, 139, 27, 140, 41, 120, 43, 96, 41, 70, 44, 44, 41, 20, 44, 2, 41)
    for x, a in ((24, 2), (50, -3), (76, 3), (103, -2), (124, 2)): b.l('#bccdd4', x, 26, x + a, 41); b.l('#ffffff', x + 2, 26, x + a + 2, 40)
    b.l('#c9d8de', 34, 12, 58, 8, 80, 12); b.l('#c9d8de', 60, 14, 96, 12, 116, 15)
    b.p(INK, 0, 14, 5, 9, 17, 8, 14, 42, 1, 42); b.p('#cfe3ea', 1, 15, 6, 10, 15, 9, 13, 41, 2, 41); b.r('#eaf5f8', 3, 14, 3, 25)
    return im


def cabinet():
    """What she came in with: the coat folded, the boots below, her ribbon. All in order."""
    im, b = new(54, 86)
    shaded(b, 2, 32, 50, 52, '#e6ddcb', .16, 1); b.r('#b9ad97', 5, 56, 44, 1)
    for y in (36, 59): b.r('#f3ecdd', 6, y, 42, 18); b.r('#cabda3', 6, y + 17, 42, 1); b.r(INK, 23, y + 8, 9, 3); b.r('#a9b3bd', 24, y + 8, 7, 1)
    b.r(INK, 0, 29, 54, 5); b.r('#f7f1e4', 1, 30, 52, 3)
    b.p(INK, 5, 29, 4, 20, 8, 15, 36, 15, 40, 20, 40, 29); b.p('#e95d8b', 6, 28, 5, 21, 9, 16, 35, 16, 38, 20, 38, 28); b.r('#a8375f', 6, 24, 33, 1); b.r('#ff9cbb', 9, 17, 25, 1); b.r('#3a2a4a', 7, 26, 31, 2); b.r('#f4edf2', 13, 16, 10, 2); b.p('#a8375f', 25, 17, 33, 17, 30, 23, 27, 23)
    for x in (42, 47): b.r(INK, x, 14, 6, 15); b.r('#3c3352', x + 1, 15, 4, 12); b.r('#6a5d85', x + 1, 15, 1, 10); b.r(INK, x, 27, 7, 3)
    return im


def chair():
    """For whoever sits with her; turned to the bed (left)."""
    im, b = new(44, 56)
    for x in (4, 34): b.r(INK, x, 28, 5, 28); b.r('#8a6a4a', x + 1, 28, 3, 27)
    b.r(INK, 2, 43, 38, 3); b.r('#8a6a4a', 3, 44, 36, 1)
    shaded(b, 0, 22, 42, 10, '#6f9aa0', .2, 2); b.p(INK, 34, 24, 36, 0, 43, 0, 42, 26); b.p('#6f9aa0', 36, 24, 37, 2, 41, 2, 40, 25); b.r('#a4c6c9', 37, 3, 1, 19)
    return im


def door():
    im, b = new(78, 176)
    shaded(b, 0, 0, 78, 178, '#cfdcda', .14); b.r('#8fa39f', 7, 7, 64, 170); wood(im, 8, 8, 62, 168, '#d2b48c', 6, along=False); b.r('#ecd6b4', 8, 8, 1, 168)
    shaded(b, 26, 22, 14, 60, '#bfe0ea', .3); b.l('#ffffff', 29, 60, 36, 30)
    b.r(INK, 56, 84, 5, 26); b.r('#dfe7ec', 57, 85, 3, 24); b.r('#c0a078', 8, 148, 62, 1); b.r('#bcc8cc', 8, 150, 62, 24)
    return im


def rail():
    im, b = new(150, 6); b.r(INK, 0, 0, 150, 5); b.r('#cfdadd', 1, 1, 148, 3); b.r('#ffffff', 1, 1, 148, 1); return im


def tray():
    """A wash basin and a small sign without words."""
    im, b = new(70, 92)
    b.r(INK, 14, 0, 42, 46); b.r('#cfe6ea', 15, 1, 40, 44); b.l('#ffffff', 22, 36, 40, 8); b.l('#ffffff', 28, 38, 46, 12)
    b.r(INK, 32, 52, 5, 12); b.r(STEEL, 33, 52, 3, 12); b.r(INK, 32, 52, 12, 4); b.r(STEEL, 33, 53, 10, 2)
    b.p(INK, 4, 64, 66, 64, 60, 82, 10, 82); b.p('#ffffff', 6, 65, 64, 65, 59, 81, 11, 81); b.p('#d3dfe3', 8, 72, 62, 72, 59, 81, 11, 81); b.r('#ffffff', 4, 64, 62, 2); b.r(INK, 31, 82, 8, 10); b.r('#dfe7e9', 32, 82, 6, 10)
    return im


S.add('room', room(), 0, 0); S.add('window', window(), 206, 30); S.add('tray', tray(), 442, 92)
S.add('rail', rail(), 0, 20); c = curtain(60, 190, '#dfeee9', 4); S.add('curtain', c, 4, 25); S.add('door', door(), 552, 56)
S.add('monitor', monitor(), 82, 86); S.add('iv', iv(), 128, 70); S.add('bed', bed(), 152, 178); S.add('cabinet', cabinet(), 376, 174); S.add('chair', chair(), 440, 211)
S.add('cover', cover(), 218, 214, front=True)
S.done()
if len(sys.argv) > 1: S.preview(W, H, sys.argv[1] + '/hospital.png')
