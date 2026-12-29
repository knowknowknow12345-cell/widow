"""Informant sprite: split the supplied full figure into articulated parts.

    python3 scripts/build_informant.py

Same cutter as Han Soyul's (`build_han_soyul.py`: every visible pixel of the original is owned by exactly one part,
only what another part hides is filled in, the result is put together again and compared). Only the data differs:
the cut lines along the drawn outlines, what lies hidden behind them, and the colours it is filled with.
Coordinates are px of source/original.webp (1122 x 1402). Left and right are the character's own.
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image
import build_han_soyul as B

B.ROOT = Path(__file__).resolve().parents[1] / 'assets/characters/informant'
B.RIG = json.loads((B.ROOT / 'rig/rig_config.json').read_text())
B.LAYERS = B.RIG['layers']
B.INDEX = {layer[0]: i + 1 for i, layer in enumerate(B.LAYERS)}
B.JOINT = {j[0]: j[2:4] for j in B.RIG['joints']}

# Later cuts win.
CUTS = [
    # the inside of the coat (dark, with its lining) is what is left when all the rest is taken
    ('coat_back', 0,0, 1121,0, 1121,1401, 0,1401),
    ('coat_tail_right', 230,690, 340,712, 344,690, 362,650, 377,650, 378,700, 376,760, 360,805, 358,870, 350,905, 348,960, 342,1000, 340,1060, 345,1110, 346,1250, 230,1250),
    ('coat_tail_left', 722,690, 840,690, 840,1250, 674,1250, 674,1000, 664,985, 664,935, 672,890, 682,845, 692,800, 698,745, 708,712),
    ('coat_sleeve', 738,664, 800,664, 835,750, 835,888, 784,912, 758,910, 748,896, 720,850, 714,798, 740,786),
    # legs
    ('boot_right', 350,1240, 485,1240, 485,1380, 350,1380),
    ('boot_left', 540,1215, 648,1222, 740,1240, 740,1380, 540,1380),
    ('shin_right', 424,1008, 514,1008, 511,1060, 494,1092, 492,1130, 484,1168, 482,1244, 474,1252, 440,1244, 400,1248, 372,1262, 368,1225, 376,1170, 388,1125, 400,1060, 416,1034),
    ('shin_left', 554,1002, 643,1002, 637,1060, 635,1125, 636,1192, 648,1194, 648,1216, 620,1222, 600,1230, 578,1236, 558,1246, 534,1240, 534,1205, 548,1180, 548,1100, 550,1050),
    ('thigh_right', 462,725, 520,700, 565,780, 558,850, 547,900, 530,950, 514,1000, 514,1012, 422,1012, 424,985, 434,950, 442,925, 450,896, 466,880, 472,840),
    ('thigh_left', 562,780, 600,765, 692,735, 690,780, 664,850, 654,900, 650,960, 644,1006, 553,1006, 566,975, 576,940, 582,890, 574,850),
    # trunk
    ('pelvis', 505,690, 668,688, 684,725, 692,735, 678,776, 662,792, 640,786, 600,770, 562,790, 540,800, 522,772, 504,740),
    ('belt', 474,650, 560,650, 670,655, 668,700, 560,703, 520,712, 494,742, 472,776, 460,776, 460,725, 474,712),
    ('belt_strap', 520,712, 552,696, 550,745, 541,782, 536,832, 522,862, 512,878, 480,878, 464,862, 464,836, 488,840, 504,828, 510,780, 516,742),
    ('torso', 512,352, 660,352, 668,470, 670,560, 668,652, 640,660, 626,674, 612,668, 590,657, 572,655, 560,672, 550,668, 528,656, 492,652, 498,600, 504,560, 503,520, 520,500, 518,445),
    ('neck', 518,300, 655,330, 650,362, 625,372, 607,382, 607,398, 613,412, 604,428, 594,416, 578,394, 565,374, 562,358, 520,358),
    ('tie', 592,421, 617,419, 624,438, 618,449, 636,480, 632,497, 616,514, 601,500, 597,455, 588,440),
    # the watch arm, the hand in the pocket
    ('upper_arm_left', 661,480, 675,480, 680,528, 690,558, 700,583, 714,594, 726,618, 728,642, 712,638, 706,620, 666,620, 658,632, 656,596, 662,560, 664,530, 661,515),
    ('forearm_left', 664,618, 708,618, 713,640, 710,660, 690,668, 664,668),
    ('hand_left', 655,680, 684,680, 700,704, 692,724, 682,736, 670,724, 655,704),
    ('wristwatch', 658,662, 690,664, 700,660, 715,674, 714,694, 702,707, 690,704, 682,684, 658,680),
    # the bandaged arm
    ('hand_right', 384,784, 460,784, 474,794, 474,850, 462,852, 466,890, 440,884, 416,876, 398,862, 390,842, 384,842),
    ('forearm_right', 402,596, 456,596, 466,628, 464,660, 454,696, 448,720, 450,762, 460,786, 384,786, 390,740, 386,700, 382,694, 382,630, 396,614),
    ('upper_arm_right', 505,446, 522,460, 522,508, 500,540, 489,550, 488,604, 474,626, 463,620, 452,600, 410,600, 404,612, 388,614, 388,590, 396,570, 440,500, 470,460),
    # the coat over the shoulders with its collar
    ('coat_top', 516,352, 514,420, 520,438, 512,452, 490,470, 472,487, 458,508, 440,532, 420,558, 400,590, 380,636, 360,664, 344,692, 340,714, 300,714, 300,560, 370,400, 410,380, 440,340, 505,340),
    ('coat_top', 636,352, 650,380, 648,404, 660,440, 672,470, 680,500, 688,526, 700,556, 710,582, 724,602, 732,640, 738,668, 738,692, 800,692, 800,560, 730,400, 710,350),
    # head
    ('hair_right', 398,262, 432,246, 470,262, 500,258, 492,268, 492,292, 508,304, 526,312, 527,352, 522,356, 398,350),
    ('head', 418,165, 752,165, 752,250, 675,318, 664,335, 648,362, 622,367, 606,358, 582,350, 560,339, 545,326, 530,312, 508,304, 490,294, 490,268, 500,256, 470,262, 432,250),
    ('hair_left', 676,196, 692,194, 708,218, 748,228, 748,252, 714,260, 708,292, 696,306, 692,324, 672,314, 664,298, 668,268, 672,236),
    ('fedora', 350,10, 770,10, 770,185, 746,206, 730,216, 712,222, 704,212, 690,201, 676,180, 655,165, 632,167, 620,175, 600,176, 582,184, 560,190, 540,194, 505,199, 480,210, 454,211, 474,224, 455,234, 422,235, 428,247, 416,264, 404,268, 380,266, 350,250),
]

def cut_layers(a):
    m = np.zeros(a.shape[:2], np.uint8)
    for name, *p in CUTS:
        m[B.polygon(*zip(p[::2], p[1::2]))] = B.INDEX[name]
    visible = a[:, :, 3] >= 128
    # tiny slivers a straight cut leaves behind go to the neighbour they touch
    keep = np.zeros_like(visible)
    for name, i in B.INDEX.items():
        lab, n = B.nd.label((m == i) & visible, np.ones((3, 3)))
        if not n:
            raise ValueError('No visible pixels: ' + name)
        size = np.bincount(lab.ravel())[1:]
        keep |= np.isin(lab, np.where(size >= min(400, size.max()))[0] + 1)
    y, x = B.nd.distance_transform_edt(~keep, return_distances=False, return_indices=True)
    m = m[y, x]
    m[a[:, :, 3] == 0] = 0
    return m

B.cut_layers = cut_layers
B.PALETTE = {
    'ink': (430, 900), 'coat': (290, 1000), 'lining': (380, 1000), 'trousers': (480, 930), 'vest': (560, 600),
    'shirt': (540, 385), 'skin': (600, 290), 'skinShade': (605, 405), 'bandage': (420, 670), 'hair': (490, 225),
    'hat': (520, 100), 'boot': (425, 1260), 'belt': (510, 665),
}
B.PADS = {
    # the whole inside of the coat goes on behind him
    'coat_back': [('ink', 380,440, 720,440, 740,700, 720,900, 690,1130, 640,1130, 560,1080, 500,1080, 395,1105, 345,1120, 340,960, 350,700)],
    'coat_tail_left': [('coat', 730,640, 790,640, 800,760, 800,900, 770,930, 700,900, 700,720)],
    'coat_tail_right': [('coat', 320,640, 372,630, 380,700, 372,760, 320,760)],
    'coat_sleeve': [('coat', 745,630, 775,630, 790,690, 740,700)],
    'torso': [('vest', 500,440, 540,420, 660,420, 690,520, 680,640, 640,690, 540,690, 494,650),
              ('shirt', 520,350, 640,350, 650,400, 630,480, 614,505, 560,440, 520,410)],
    'pelvis': [('trousers', 500,640, 680,640, 700,720, 690,770, 650,830, 540,830, 490,770, 490,680)],
    'belt': [('belt', 480,655, 664,645, 664,690, 480,700)],
    'belt_strap': [('belt', 520,680, 548,680, 548,720, 518,720)],
    'neck': [('skin', 535,300, 620,320, 625,360, 606,420, 560,380, 530,360)],
    'head': [('hair', 450,170, 700,110, 730,200, 700,260, 660,290, 600,300, 480,300, 440,260)],
    'hair_right': [('hair', 440,230, 520,230, 535,300, 520,330, 470,330)],
    'hair_left': [('hair', 660,190, 710,170, 720,230, 690,270, 664,280)],
    'thigh_right': [('trousers', 478,700, 575,690, 590,760, 575,880, 545,960, 470,960, 470,800)],
    'thigh_left': [('trousers', 580,690, 685,690, 690,770, 660,870, 640,960, 580,960, 575,800)],
    'forearm_left': [('skin', 670,590, 706,590, 708,690, 672,700)],
    'hand_left': [('skin', 664,664, 696,664, 692,700, 664,700)],
    'upper_arm_left': [('shirt', 665,450, 700,450, 712,560, 712,600, 668,600)],
    'upper_arm_right': [('shirt', 470,440, 515,440, 520,500, 470,520, 420,570, 400,570, 430,510)],
    'forearm_right': [('skin', 405,580, 455,580, 458,620, 402,620)],
}
B.JOINS = {
    'hand_right': [('HandNear', 26, 'bandage')],
    'forearm_right': [('ForearmNear', 30, 'skin'), ('HandNear', 24, 'bandage')],
    'shin_right': [('ShinNear', 44, 'trousers')], 'shin_left': [('ShinFar', 42, 'trousers')],
    'thigh_right': [('ThighNear', 50, 'trousers')], 'thigh_left': [('ThighFar', 50, 'trousers')],
    'boot_right': [('FootNear', 36, 'boot')], 'boot_left': [('FootFar', 32, 'boot')],
    'upper_arm_right': [('UpperArmNear', 34, 'shirt')], 'neck': [('Head', 38, 'skin')],
}

if __name__ == '__main__':
    B.main()
    # the preview of the original without its colour-profile block, so that the two files can be compared byte for byte
    p = B.ROOT / 'previews/original.png'
    clean = Image.open(p)
    clean.info.pop('icc_profile', None)
    clean.save(p)
