"""MEMORY 01 — 사격장: an indoor range, seen from the waiting side. The lanes run away from us behind the booths.

    python3 scripts/build_memory_shooting_range.py [previewDir]
"""
import sys
from memory_pixels import *

W, FL, F = 1560, 286, .5                       # floor line under the wall; how much slower the hall of the lanes moves
BOOTH0, STEP, N = 880, 128, 5                  # first booth (middle), distance, number
P = Place('shooting_range', W)
INK, STEEL = '#0b0f1a', ['#141b2a', '#202a3d', '#2f3d53', '#46586f', '#6b8098', '#a4b8c8']
ORG = ['#6a3418', '#c96a26', '#ff9d45', '#ffd29a']
lane_x = lambda wx: 320 + (wx - 320) * F       # a thing of the lanes that stands behind `wx` when she is there


def paper(b, s, holes=()):
    """Target on its hanger: a figure in rings."""
    w, h = round(18 * s), round(26 * s)
    b.r(INK, -w / 2 - 1, -1, w + 2, h + 2); b.r('#dfe7ea', -w / 2, 0, w, h); b.r('#aebcc6', -w / 2, h - 2, w, 2); b.r('#aebcc6', w / 2 - 1, 0, 1, h)
    d = b.draw; cx, cy = b.x, b.y + h * .5
    for r, c in ((.42, '#39465a'), (.31, '#dfe7ea'), (.22, '#39465a'), (.1, '#ff8a3c')):
        q = w * r; d.ellipse((cx - q, cy - q * 1.15, cx + q, cy + q * 1.15), rgb(c))
    for x, y in holes: b.r(INK, x * s, h * .5 + y * s, max(1, s * 1.5), max(1, s * 1.5))


def hall():
    w = P.width(F); im, b = new(w, 236, '#0e1624')
    back0, back1 = 112, 158                                    # the bullet trap at the far end
    im.paste(vertical(w, back0, ['#0a101c', '#111a2a', '#1b2739', '#263548']), (0, 0))
    for i in range(7):                                         # baffles under the ceiling, nearer = higher and wider
        y = round(18 + 92 * (1 - .72 ** i)); hh = max(3, round(15 * .72 ** i))
        c = mix('#33445a', '#1c2739', i / 7)
        b.r(INK, 0, y - 1, w, hh + 2); b.r(c, 0, y, w, hh); b.r(mix(c, '#cfe2ee', .3), 0, y + hh - 1, w, 1)
        n = max(10, round(64 * .72 ** i))
        for x in range(0, w, n): b.r(mix(c, '#000000', .35), x, y, 1, hh)
    im.paste(vertical(w, back1 - back0, ['#3d5067', '#506479', '#5a6f83', '#46586c']), (0, back0))
    for x in range(0, w, 7): b.r('#34455a', x, back0, 2, back1 - back0); b.r('#6d8296', x + 2, back0, 1, back1 - back0)
    b.r(ORG[1], 0, back1 - 9, w, 2); b.r('#22304a', 0, back1 - 1, w, 2)
    im.paste(vertical(w, 236 - back1, ['#53677b', '#4a5d72', '#3b4c61', '#2d3b50', '#202c40']), (0, back1 + 1))
    for k in range(-9, N + 5):                                 # each lane narrows towards its own end
        cx = lane_x(BOOTH0 + STEP * k)
        for s in (-1, 1): b.l('#8ba0b0' if s < 0 else '#26344a', cx + s * 15, back1 + 1, cx + s * 31, 236); b.l('#c98a4e', cx + s * 12, back1 + 1, cx + s * 26, 236)
        for y, q in ((170, .2), (184, .4), (204, .7)): b.r(ORG[2] if y != 184 else '#a4b8c8', cx - 12 - 14 * q, y, 24 + 28 * q, 1)
        for s in (-1, 1):                                       # acoustic divider far down
            b.p(mix('#26344a', '#0e1624', .2), cx + s * 32, 92, cx + s * 27, 108, cx + s * 27, back1 + 2, cx + s * 32, back1 + 22)
        b.l('#0e1624', cx - 9, 20, cx - 3, back0); b.l('#0e1624', cx + 9, 20, cx + 3, back0)                          # rails of the carriers
        for y in (30, 52, 74): over(im, '#dff4ff', (round(cx) - (18 - (y - 30) // 8), y, 2 * (18 - (y - 30) // 8), 3), 230); glow(im, cx, y + 2, 26 - (y - 30) // 4, '#bfe6ff', 26, 3)
        for s in (-1, 1):                                       # small ones at the back
            q = b.at(cx + s * 12, 118); q.l(INK, 0, -10, 0, 0); paper(q, .5)
    return im


def targets():
    """The near targets, one per lane, drawn apart: they sway a little on their carriers."""
    out = []
    holes = {0: [(-3, 2), (4, 5)], 1: [(1, -4), (-5, 4), (5, 1)], 2: [(0, 0), (1, 1), (-1, 1), (1, -1)], 3: [(3, 6)], 4: [(-4, -5), (2, 3)]}
    for k in range(-3, N + 3):
        im, b = new(30, 60); q = b.at(15, 26); q.l(INK, -7, -2, -4, -14); q.l(INK, 7, -2, 4, -14); q.r(INK, -7, -24, 14, 11); q.r('#46586f', -6, -23, 12, 9); q.r('#ff9d45' if k == 2 else '#6b8098', -4, -20, 3, 2)
        paper(q, 1.1, holes.get(k, [])); out.append(im)
    return out


def foam(b, x, y, w, h, c='#1c2536'):
    """Soundproof wall: wedges in a chequer."""
    s = 8
    for j in range(0, h, s):
        for i in range(0, w, s):
            ww, hh = min(s, w - i), min(s, h - j)
            if (i // s + j // s) % 2:
                for k in range(0, ww, 2): b.r(mix(c, '#5f7690', .32 if k % 4 else .1), x + i + k, y + j, 1, hh)
            else:
                for k in range(0, hh, 2): b.r(mix(c, '#5f7690', .26 if k % 4 else .06), x + i, y + j + k, ww, 1)


def wall():
    im, b = new(W, VH, '#1e2738')
    im.paste(vertical(W, 60, ['#080c15', '#0e1420', '#151d2c']), (0, 0))
    for x in range(0, W, 104):                                 # beams and ducts under the ceiling
        b.r(INK, x, 0, 10, 46); b.r('#243044', x + 1, 0, 8, 45); b.r('#3b4c62', x + 1, 0, 1, 45)
    b.r(INK, 0, 18, W, 18); b.r('#2f3d53', 0, 19, W, 16); b.r('#4f637a', 0, 20, W, 2); b.r('#1b2536', 0, 31, W, 3)
    for x in range(30, W, 72): b.r('#1b2536', x, 18, 3, 18); b.r('#5b7088', x + 3, 19, 1, 16)
    b.r(INK, 0, 44, W, 3); b.r('#46586f', 0, 47, W, 1)
    im.paste(vertical(W, FL - 48, ['#1b2434', '#232e41', '#2a374b', '#2f3d52', '#334258']), (0, 48))
    # ---- 1. way in (0–250)
    foam(b, 0, 60, 252, 90)
    b.r(INK, 0, 150, 252, 3); b.r(ORG[1], 0, 153, 252, 3); b.r('#3b4b61', 0, 156, 252, FL - 156)
    for x in range(0, 252, 42): b.r('#2c394d', x, 157, 1, FL - 170); b.r('#4f627a', x + 1, 157, 1, FL - 170)
    shaded(b, 38, 128, 96, FL - 126, '#6b7f94', .2); b.r(INK, 44, 134, 84, FL - 132)
    for i in range(2):                                          # double glass door onto the evening outside
        x = 46 + i * 41
        im.paste(vertical(39, FL - 136, ['#2a3c56', '#3a5270', '#4f6a88', '#38506c', '#26374e']), (x, 136)); b.l('#8fb0c8', x + 6, 200, x + 26, 150); b.l('#6d8fa9', x + 12, 206, x + 32, 156); b.r('#4b5d72', x, 136, 39, 3); b.r('#4b5d72', x, FL - 24, 39, 24); b.r('#73879b', x, FL - 24, 39, 1); b.r('#73879b', x + (36 if i == 0 else 0), 136, 3, 150)
    b.r(ORG[2], 81, 200, 3, 26); b.r(ORG[2], 90, 200, 3, 26)
    shaded(b, 40, 96, 92, 26, '#16202f', .2); b.r(ORG[2], 44, 118, 84, 1)
    b.r(INK, 156, 172, 50, 62); b.r('#dfe7ea', 158, 174, 46, 58); b.r(ORG[2], 158, 174, 46, 14)          # house rules
    for i in range(7): b.r('#8fa0af', 164, 193 + i * 5, 34 - (i * 7) % 13, 2); b.r(ORG[1], 160, 193 + i * 5, 2, 2)
    b.r(INK, 216, 190, 22, 32); b.r('#c8483a', 218, 192, 18, 28); b.r('#f0e6dc', 222, 196, 10, 10); b.r('#c8483a', 226, 198, 2, 6)    # extinguisher box
    # ---- 2. reception (252–520)
    im.paste(vertical(268, FL - 60, ['#232d3e', '#2c394c', '#35445a', '#3b4b62']), (252, 60))
    for x in range(252, 520, 20): b.r('#28344a', x, 60, 2, FL - 60); b.r('#44566c', x + 2, 60, 1, FL - 60)
    shaded(b, 292, 74, 188, 26, '#16202f', .22); b.r(ORG[2], 297, 96, 178, 1)
    shaded(b, 282, 112, 208, 74, '#141c2a', .25)                 # shelves behind the desk
    r = Random(4)
    for j in range(3):
        y = 116 + j * 23; b.r('#2a374b', 285, y, 202, 20); b.r('#4f637a', 285, y + 20, 202, 2); x = 288
        while x < 478:
            k = r.randrange(4)
            if k == 0: b.r(INK, x, y + 6, 17, 14); b.r(r.choice(['#7a5a3c', '#8a6a42']), x + 1, y + 7, 15, 13); b.r('#c9a56a', x + 1, y + 7, 15, 1); b.r('#e8e0d0', x + 4, y + 11, 8, 4); x += 20
            elif k == 1:                                         # ear protectors
                b.draw.arc((x, y + 4, x + 14, y + 20), 180, 360, rgb(INK), 2); b.r(r.choice(['#c8483a', '#ff9d45', '#46708a']), x, y + 11, 5, 8); b.r('#c8483a' if x % 2 else '#46708a', x + 10, y + 11, 5, 8); x += 20
            elif k == 2:
                for i in range(4): b.r(r.choice(['#46586f', '#6b8098', '#8a4a34', '#39506a']), x + i * 4, y + 5 + r.randrange(0, 3), 3, 15)
                x += 20
            else: b.r(INK, x, y + 10, 15, 10); b.r('#a4b8c8', x + 1, y + 11, 13, 9); b.r('#6b8098', x + 1, y + 16, 13, 4); x += 19
    shaded(b, 268, 220, 236, FL - 214, '#4a5c72', .2); b.r('#33445a', 272, 232, 228, FL - 230)      # desk
    for x in range(276, 490, 44): shaded(b, x, 236, 38, FL - 240, '#3b4c62', .14)
    b.r(INK, 262, 212, 248, 10); b.r('#8a9fb2', 263, 213, 246, 7); b.r('#d4e2ea', 263, 213, 246, 1); b.r('#566a80', 263, 218, 246, 2); b.r(ORG[2], 272, 229, 228, 2)
    b.r(INK, 322, 178, 46, 30); b.r('#2b6a86', 324, 180, 42, 26); b.r('#5fb2c8', 326, 182, 24, 2); [b.r('#3f8ea6', 326, 187 + i * 4, 34 - i * 5, 2) for i in range(4)]; b.r(INK, 342, 208, 6, 4)
    b.r(INK, 408, 200, 32, 12); b.r('#dfe7ea', 410, 202, 28, 9); b.r('#9fb0bd', 410, 206, 28, 1); b.r(INK, 456, 196, 14, 16); b.r('#c8483a', 458, 198, 10, 14); b.l('#e8e0d0', 461, 198, 459, 188); b.l('#ff9d45', 464, 198, 466, 187)
    # ---- 3. lockers and chairs (520–800)
    foam(b, 520, 60, 290, 80)
    b.r(INK, 520, 140, 290, 3); b.r(ORG[1], 520, 143, 290, 3); b.r('#3b4b61', 520, 146, 290, FL - 146)
    for i in range(5):
        x = 532 + i * 25; shaded(b, x, 156, 25, FL - 154, ['#4f6b86', '#466079'][i % 2], .2); [b.r('#26374e', x + 6, 164 + k * 4, 13, 2) for k in range(4)]; b.r(INK, x + 18, 212, 3, 9); b.r('#d4e2ea', x + 18, 212, 1, 8); b.r('#dfe7ea', x + 7, 186, 11, 7); b.r('#46586f', x + 9, 189, 7, 1)
    b.r(INK, 520, 150, 2, FL - 150)
    b.r(INK, 684, 160, 104, 46); b.r('#0f1724', 686, 162, 100, 42)                  # score board: two columns of rings
    for i in range(2):
        for k in range(5): b.r(ORG[2] if i else '#8fd0e6', 694 + i * 48, 167 + k * 7, [30, 34, 26, 35, 32][k] - i * [3, -1, -6, 1, -2][k], 3); b.r('#33445a', 690 + i * 48, 167 + k * 7, 2, 3)
    # ---- 4. glass and booths (800–1560)
    b.r('#26334a', 800, 48, W - 800, FL - 48)
    clear = np.zeros((VH, W), bool)
    b.r(INK, 804, 60, 6, FL - 60); b.r('#6b8098', 805, 60, 2, FL - 60)
    left, right = BOOTH0 - STEP // 2, BOOTH0 + STEP * N - STEP // 2
    foam(b, right, 60, W - right, 150)
    shaded(b, left - 6, 62, right - left + 12, 30, '#2b394f', .22)                    # header over the booths
    b.r(ORG[2], left, 88, right - left, 2)
    for k in range(N):
        cx = BOOTH0 + STEP * k; x0, x1 = cx - 55, cx + 55
        clear[92:236, x0:x1] = True
        b.r('#43566c', x0 - 9, 92, 9, FL - 92); b.r('#8fa5b6', x0 - 9, 92, 1, FL - 92); b.r(INK, x0 - 1, 92, 1, 144)
        b.r('#2c3a50', x1, 92, 9, FL - 92); b.r(INK, x1, 92, 1, 144); b.r('#5b7088', x1 + 8, 92, 1, FL - 92)
        for y in range(100, 230, 12): b.r('#33445a', x0 - 7, y, 5, 7); b.r('#1f2b3f', x1 + 2, y, 5, 7)
        shaded(b, cx - 15, 66, 30, 20, ORG[1] if k == 2 else '#16202f', .3)             # plate; the number is written by the game
        b.r('#33445a', x0, 236, 110, FL - 236); shaded(b, x0 + 6, 246, 98, FL - 246, '#3b4c62', .16)
        b.r(INK, x0 - 4, 226, 118, 12); b.r('#7f95a8', x0 - 3, 227, 116, 8); b.r('#cfdee7', x0 - 3, 227, 116, 1); b.r('#4b5f75', x0 - 3, 233, 116, 2)   # shelf
        b.r(INK, x0 + 6, 250, 16, 20); b.r('#22304a', x0 + 8, 252, 12, 16); b.r('#ff9d45' if k == 2 else '#5fd08a', x0 + 11, 255, 6, 3); b.r('#8fa5b6', x0 + 11, 261, 6, 4)
        if k in (1, 2, 4): # ear protectors left on the shelf
            q = x1 - 24; b.draw.arc((q, 212, q + 14, 230), 180, 360, rgb(INK), 2); b.r('#ff9d45' if k == 2 else '#46708a', q, 219, 5, 8); b.r('#ff9d45' if k == 2 else '#46708a', q + 10, 219, 5, 8)
        if k == 2: q = x0 + 14; b.draw.arc((q, 212, q + 14, 230), 180, 360, rgb(INK), 2); b.r('#a4b8c8', q, 219, 5, 8); b.r('#a4b8c8', q + 10, 219, 5, 8)
        if k in (0, 2): b.r(INK, cx - 12, 218, 22, 9); b.r('#8a6a42', cx - 11, 219, 20, 8); b.r('#c9a56a', cx - 11, 219, 20, 1)
    # door out at the end of the room
    shaded(b, W - 66, 132, 46, FL - 130, '#54687e', .2); shaded(b, W - 60, 140, 34, 40, '#22304a', .2); b.r(INK, W - 30, 212, 4, 12); b.r('#d4e2ea', W - 30, 212, 2, 11)
    shaded(b, W - 68, 108, 50, 16, '#1c6a52', .3); b.p('#c9ffe6', W - 48, 112, W - 38, 116, W - 48, 120); b.r('#c9ffe6', W - 58, 115, 11, 2)
    # ---- floor
    im.paste(vertical(W, VH - FL, ['#46566a', '#516378', '#47586d', '#39495e', '#2b394d', '#1e2a3c']), (0, FL)); b.r(INK, 0, FL - 2, W, 3); b.r('#7c91a4', 0, FL - 3, W, 1); b.r('#1b2536', 0, FL + 1, W, 2)
    for i in range(-40, 80):                                   # tiles in perspective
        x = i * 40; b.l('#33435a', x, FL + 1, x - 30, VH); b.l('#5d7186', x + 1, FL + 1, x - 29, VH)
    for y in (FL + 14, FL + 34): b.r('#33435a', 0, y, W, 1); b.r('#5d7186', 0, y + 1, W, 1)
    b.p(ORG[1], left - 14, FL + 5, right + 6, FL + 5, right + 3, FL + 10, left - 17, FL + 10); b.r(ORG[3], left - 14, FL + 5, right - left + 20, 1)    # safety line
    for i in range(left - 10, right, 14): b.p('#3a2a22', i, FL + 6, i + 6, FL + 6, i + 3, FL + 9, i - 3, FL + 9)
    r = Random(8)
    for i in range(260): x, y = r.randrange(0, W), r.randrange(FL + 3, VH); b.r(r.choice(['#5f7389', '#33435a']), x, y, r.choice([1, 2, 3]), 1)
    for x in [90, 386, 660] + [BOOTH0 + STEP * k for k in range(N)]:             # light lying on the floor
        l = canvas(W, VH); ImageDraw.Draw(l).polygon([(x - 44, FL + 3), (x + 44, FL + 3), (x + 62, VH), (x - 74, VH)], (200, 232, 250, 22)); im.alpha_composite(l)
    a = np.array(im); a[clear] = 0
    im = Image.fromarray(a, 'RGBA'); b = Pen(im, 0, 0)
    for k in range(N):                                          # the glass between us and the lanes: just its edge and two gleams
        cx = BOOTH0 + STEP * k; x0 = cx - 55
        for i, a0 in ((0, 34), (13, 20)):
            l = canvas(110, 144); ImageDraw.Draw(l).polygon([(20 + i, 143), (26 + i + i // 3, 143), (74 + i + i // 3, 0), (68 + i, 0)], (214, 236, 250, a0)); im.alpha_composite(l, (x0, 92))
        b.r('#7f95a8', x0, 92, 110, 2); b.r(INK, x0, 94, 110, 1)
    return im


def lamp():
    im, b = new(92, 12)
    b.r(INK, 0, 0, 92, 9); b.r('#6b8098', 1, 1, 90, 3); b.r('#eaf7ff', 4, 4, 84, 4); b.r('#ffffff', 8, 5, 76, 2); b.r('#46586f', 1, 4, 3, 4); b.r('#46586f', 88, 4, 3, 4)
    return im


def fan():
    """Six cells of the ventilator behind its grille."""
    im, b = new(46 * 6, 46)
    for i in range(6):
        q = b.at(46 * i, 0); shaded(q, 0, 0, 46, 46, '#46586f', .22, 3); d = q.draw
        d.ellipse((q.x + 5, 5, q.x + 40, 40), rgb('#070b14'))
        for k in range(4):
            a = i / 6 * pi / 2 + k * pi / 2; q.p('#5b7088', 23, 23, 23 + cos(a) * 16, 23 + sin(a) * 16, 23 + cos(a + .62) * 16, 23 + sin(a + .62) * 16); q.l('#a4b8c8', 23, 23, 23 + cos(a) * 15, 23 + sin(a) * 15)
        d.ellipse((q.x + 19, 19, q.x + 26, 26), rgb('#8fa5b6'))
        for k in range(9, 40, 6): q.r('#1b2536', 4, k, 38, 1); q.r('#2f3d53', 4, k + 1, 38, 1)
        d.ellipse((q.x + 5, 5, q.x + 40, 40), None, rgb(INK), 2)
    return im


def chairs():
    im, b = new(126, 54)
    b.r(INK, 4, 44, 118, 4); b.r('#8fa5b6', 5, 45, 116, 1)
    for x in (14, 60, 108): b.r(INK, x, 44, 5, 10); b.r('#6b8098', x + 1, 45, 3, 8)
    for i in range(3):
        q = b.at(4 + i * 40, 0); q.p(INK, 3, 2, 32, 2, 35, 30, 1, 30); q.p('#3f6a86', 5, 4, 30, 4, 33, 28, 3, 28); q.p('#6f9ab2', 5, 4, 30, 4, 30, 6, 5, 6); q.p('#2f5068', 4, 20, 32, 20, 33, 28, 3, 28)
        q.r(INK, 0, 29, 38, 16); q.r('#4a7894', 1, 30, 36, 8); q.r('#86b0c4', 1, 30, 36, 2); q.r('#2f5068', 1, 38, 36, 5)
    return im


def front():
    f = 1.25; w = P.width(f); im, b = new(w, 150)
    for x in (30, 210, 1500, 1730):                                         # posts of the barrier, dark and out of focus
        if x > w: continue
        b.r('#05070d', x - 7, 72, 14, 78); b.r('#0f1522', x - 5, 72, 3, 78); b.p('#05070d', x - 11, 74, x - 7, 66, x + 7, 66, x + 11, 74); b.r('#6a3418', x - 7, 84, 14, 5)
    pts = [(30, 82), (150, 112), (270, 82)]
    for x0, x1 in ((30, 210), (1500, 1730)):
        for x in range(x0, min(x1, w)): u = (x - x0) / (x1 - x0); y = 88 + sin(u * pi) * 26; b.r('#0a0e18', x, y, 1, 7); b.r('#1b2536', x, y, 1, 1)
    r = Random(6)                                                            # a big plant by the reception
    for i in range(38):
        a = r.uniform(-pi * .95, -pi * .05); n = r.uniform(40, 92); x0, y0 = 610, 132; px, py = x0, y0
        for k in range(1, 9):
            u = k / 8; x, y = x0 + cos(a) * n * u, y0 + sin(a) * n * u + u * u * 26; ww = 7 * sin(u * pi) + 1; b.l(['#060a10', '#0a1118', '#101b22'][i % 3], px, py, x, y, w=max(1, round(ww))); px, py = x, y
    b.p('#05070d', 584, 126, 636, 126, 630, 150, 590, 150); b.r('#141c2a', 586, 128, 48, 2)
    return im


P.layer('hall', hall(), F)
P.layer('main', wall(), 1)
P.layer('front', front(), 1.25, VH - 150, folder='foregrounds', front=True)
for k, im in enumerate(targets(), -3): P.thing(f'target{k + 3}', im, lane_x(BOOTH0 + STEP * k), 166, F, 'hall', swing=round(1 + k * .13, 2), **(dict(mark=1) if k == 2 else {}))
for x in (90, 386, 660): P.thing('lamp', lamp(), x, 60, light=[0, 0], flicker=1 if x == 660 else 0)
for k in range(N): P.thing('lamp', lamp(), BOOTH0 + STEP * k, 60, light=[0, 0], warm=1 if k == 2 else 0)
P.thing('fan', fan(), 738, 118, cell=46, spin=14); P.thing('fan', fan(), W - 90, 110, cell=46, spin=14)
P.thing('chairs', chairs(), 734, FL + 7)
P.label('실내 사격장', 86, 102, '#f2f7fa', True); P.label('접수', 386, 80, '#f2f7fa', True); P.label('수칙', 181, 175, '#2a1a10')
for k in range(N): P.label(str(k + 1), BOOTH0 + STEP * k, 70, '#ffffff', True)
P.done((BOOTH0 + STEP * 2 - 320, 0, (132, 62, 376, 176)), sys.argv[1] if len(sys.argv) > 1 else None, ((0, 0), (430, 0), (BOOTH0 + STEP * 2 - 320, 0)))
