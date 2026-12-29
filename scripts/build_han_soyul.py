"""Split the supplied full figure. No tracing of RGB, no scaling of the archival layers.
Run from anywhere with Python 3, numpy, Pillow and scipy. The original file is read only.
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[1] / 'assets/characters/han_soyul'
RIG = json.loads((ROOT/'rig/rig_config.json').read_text())
LAYERS = RIG['layers']  # back to front, independent of cut priority
INDEX = {layer[0]: i + 1 for i, layer in enumerate(LAYERS)}
JOINT = {j[0]: j[2:4] for j in RIG['joints']}
SIZE = (1122, 1402)
# Coordinates refer to the original 1122 x 1402 image. Left and right are anatomical.
# Later cuts win. A covering piece intentionally cuts through the polygon behind it.
def polygon(*coords):
    im = Image.new('1', SIZE)
    ImageDraw.Draw(im).polygon(coords, fill=1)
    return np.asarray(im)

def cut_layers(a):
    h,w = a.shape[:2]
    m = np.zeros((h,w), np.uint8)
    def cut(name,*coords):
        m[polygon(*coords)] = INDEX[name]
    # Lining and the two flared hems behind the legs. Split under the buckle.
    cut('coat_tail_left', 570,595, 813,590, 830,1197, 634,1096, 589,1049)
    cut('coat_tail_right', 214,600, 569,607, 604,984, 496,1164, 195,1164)
    cut('boot_left', 566,1130, 717,1146, 819,1396, 571,1396)
    cut('boot_right', 406,1130, 555,1130, 569,1396, 377,1396)
    cut('shin_left', 632,966, 699,978, 688,1021, 674,1060, 669,1100, 709,1159,
        681,1186, 649,1189, 597,1193, 565,1166, 571,1048, 617,1005)
    cut('shin_right', 485,961, 551,968, 583,1002, 557,1039, 544,1110, 563,1207,
        528,1206, 493,1188, 451,1187, 392,1190, 446,1120, 450,1063)
    cut('thigh_left', 620,705, 706,684, 744,779, 736,850, 706,953, 690,964,
        688,1016, 636,995, 631,950, 642,945, 631,914, 629,820)
    cut('thigh_right', 552,690, 655,724, 667,792, 642,851, 605,919, 591,964,
        575,1008, 528,979, 489,1010, 503,948, 493,889, 510,781)
    cut('pelvis', 524,655, 714,644, 727,739, 734,791, 695,775, 659,792, 617,765,
        584,786, 540,775, 528,742)
    cut('holster', 536,779, 554,788, 554,805, 568,807, 569,825, 638,839, 630,864,
        565,853, 549,856, 548,873, 620,887, 615,915, 546,902, 540,911, 525,912,
        517,938, 455,922, 467,852, 489,813, 499,812, 504,785)
    # Rear sleeve behind the lapel. Watch stays on the far (left) wrist.
    cut('hand_left', 729,784, 799,785, 806,902, 735,886, 728,837)
    cut('forearm_left', 699,670, 764,680, 776,805, 732,805, 719,766)
    cut('wristwatch', 729,784, 765,778, 773,772, 793,778, 790,811, 745,807, 731,812)
    cut('upper_arm_left', 649,479, 705,494, 752,583, 786,659, 786,730,
        750,734, 722,748, 695,707, 679,584)
    cut('coat_body_back', 431,537, 486,478, 573,452, 623,498, 577,652, 548,737,
        534,769, 490,821, 477,833, 414,762)
    cut('torso_lower', 537,563, 704,563, 713,667, 697,679, 573,678, 545,654)
    cut('torso_upper', 521,463, 612,438, 675,470, 716,544, 691,614, 617,607, 536,604)
    cut('chest', 575,524, 638,507, 689,510, 710,539, 703,596, 691,627,
        649,640, 591,657, 556,626)
    cut('neck', 541,402, 634,426, 633,473, 657,512, 607,486, 551,468)
    # Narrow open V inside the ID lanyard. The only dark cord is the one in the original.
    cut('tie', 598,473, 618,489, 653,507, 663,512, 659,545, 638,520, 615,507)
    cut('harness', 567,477, 597,480, 609,531, 610,565, 620,613, 622,647, 550,668,
        545,636, 578,608, 581,574)
    cut('police_id', 598,486, 621,490, 659,537, 663,518, 668,501, 682,507,
        681,545, 672,585, 678,604, 691,608, 693,673, 642,674, 641,607, 653,606,
        653,567, 637,539, 597,504)
    cut('coat_body_front', 462,495, 477,465, 530,458, 571,474, 579,539, 566,604, 548,647,
        542,661, 527,641, 512,561)
    cut('coat_body_front', 662,482, 696,496, 741,539, 723,605, 710,652, 699,632,
        694,578, 701,549, 682,520)
    cut('shirt_collar', 532,432, 569,436, 584,436, 617,458, 623,486, 656,514,
        643,488, 630,484, 632,449, 671,463, 692,511, 660,497, 665,538, 649,520,
        610,494, 605,477, 568,507, 538,468)
    # Near arm owns the police insignia and the turned-up cuff.
    cut('hand_right', 418,789, 467,790, 482,803, 481,854, 470,878, 444,876, 404,854, 410,813)
    cut('forearm_right', 419,675, 486,681, 480,734, 468,775, 469,800, 417,804)
    cut('upper_arm_right', 451,473, 484,486, 510,499, 535,528, 552,560, 544,627,
        531,647, 536,664, 503,732, 494,742, 465,717, 438,714, 423,739,
        381,729, 382,612, 442,581)
    # Three distinct masses of the ponytail. The large yellow bow covers the binding.
    cut('ponytail_tip', 176,350, 339,300, 421,323, 449,381, 459,545, 401,576, 199,571)
    cut('ponytail_middle', 224,140, 364,142, 452,177, 447,388, 386,373, 353,388,
        318,398, 220,421)
    cut('ponytail_root', 296,9, 653,0, 662,147, 561,194, 464,208, 360,210, 331,185,
        244,232, 254,64)
    cut('hair_back', 431,314, 465,202, 517,151, 612,149, 639,142, 702,147,
        807,254, 795,428, 736,492, 687,502, 686,463, 638,451, 581,438, 588,470,
        558,453, 536,441, 465,454, 452,426, 446,385)
    cut('head_base', 503,346, 552,275, 661,237, 723,260, 733,342, 709,399,
        704,417, 664,453, 620,449, 585,422, 576,407, 541,390, 541,400, 508,389)
    cut('hair_front', 429,298, 470,206, 511,156, 626,149, 645,138, 699,153,
        746,171, 798,255, 794,382, 759,406, 731,399, 705,403, 721,371, 726,326,
        719,293, 705,332, 691,352, 673,368, 637,376, 653,350, 654,278, 607,319,
        582,332, 593,382, 611,410, 578,403, 595,473, 573,460, 549,435, 541,369,
        536,353, 521,341, 498,363, 463,363, 426,344)
    # Keep the visible lashes with their eyes. The fringe sits on top at the inner corners.
    cut('eye_right', 557,327, 591,333, 610,326, 647,341, 655,355, 644,367,
        638,387, 620,389, 595,381, 577,351)
    cut('eye_left', 683,365, 697,350, 713,339, 730,345, 744,335, 736,356,
        717,368, 705,392, 687,392)
    cut('eyebrow_right', 593,319, 617,303, 652,314, 656,331, 630,316, 613,314)
    cut('eyebrow_left', 704,322, 717,312, 728,312, 729,321, 719,320, 704,332)
    cut('mouth', 639,405, 658,414, 678,411, 677,419, 665,424, 642,418)
    cut('hair_ribbon', 353,194, 411,166, 464,157, 491,132, 513,139, 548,83,
        572,68, 621,77, 632,153, 585,155, 536,155, 501,180, 488,201,
        472,202, 450,276, 439,327, 437,398, 362,354, 391,275, 375,248)
    # Follow the actual silhouette at the rolled sleeves, cuffs, knee seams and collar.
    cut('coat_tail_right',393,1079,437,1085,439,1137,433,1152,389,1146)
    cut('coat_tail_left',593,948,640,957,632,983,586,968)
    cut('shin_left',639,986,684,999,679,1025,623,1022)
    cut('thigh_left',641,813,661,813,661,952,647,948,647,919,637,882)
    cut('coat_tail_left',622,878,631,855,635,884,640,920,645,924,645,942,636,950,637,964,602,951)
    cut('thigh_right',508,924,534,915,518,981,487,997)
    cut('coat_tail_right',534,707,536,666,503,774,464,805,487,827,530,792)
    cut('forearm_right',428,713,477,725,468,771,461,796,424,795)
    cut('hand_right',420,797,457,792,477,804,476,850,460,871,431,857,410,851)
    cut('hand_left',735,806,785,805,791,875,751,888,736,869)
    cut('forearm_left',722,744,753,732,765,782,733,787)
    cut('thigh_left',699,740,718,733,729,766,732,821,730,859,710,886)
    cut('coat_tail_left',727,857,745,886,734,928,717,926)
    cut('torso_upper',601,501,625,515,649,545,651,562,606,585,603,557,610,552,609,532)
    cut('torso_upper',674,520,691,527,702,554,701,568,676,575)
    cut('torso_lower',615,656,643,642,648,679,614,677)
    # The art has one V strap. Separate the neckband from the short clasp and card.
    m[m==INDEX['tie']]=INDEX['shirt_collar']
    yy,xx=np.ogrid[:h,:w]
    m[(m==INDEX['police_id']) & (yy<584)]=INDEX['tie']
    cut('tie',597,491,619,498,658,538,665,551,665,520,672,507,
        679,522,678,553,671,585,655,585,653,570,637,539,599,504)
    cut('chest',621,583,650,573,654,592,652,606,643,610,642,635,622,640)
    cut('police_id',653,584,676,584,676,606,690,607,690,668,676,669,676,676,657,676,657,670,643,669,643,607,653,607)
    # The combed-back section behind the bangs ends at the ear.
    cut('hair_back',439,268,465,212,508,161,578,149,631,157,591,193,557,199,
        528,238,496,271,461,279,443,297)
    cut('hair_back',444,284,470,292,503,288,547,260,510,315,497,334,461,337,438,319)
    cut('ponytail_middle',317,192,353,173,378,227,386,274,347,287,308,248)
    cut('ponytail_tip',254,409,292,411,345,395,361,381,404,391,437,411,446,438,429,450,269,448)
    cut('hair_ribbon',363,198,403,172,459,159,470,156,499,138,514,143,516,160,498,178,490,197,
        469,202,450,253,436,343,432,391,370,353,395,275)
    cut('harness',542,622,565,600,596,596,611,634,561,654,542,650)
    cut('coat_body_front',519,607,543,602,575,571,555,636,542,658,536,644)
    cut('upper_arm_right',504,535,537,540,545,559,542,618,535,641,524,666,487,691,449,604)
    cut('coat_tail_right',398,806,423,784,418,811,389,845)
    cut('coat_tail_right',399,852,413,852,427,865,443,879,420,905,389,879)
    cut('hand_right',411,838,440,840,464,863,462,875,432,869,409,852)
    cut('pelvis',548,662,573,655,575,684,550,721)
    # Trim white shirt pixels around the lower badge and its cord.
    cut('torso_lower',689,623,698,650,694,672,688,669)
    cut('torso_lower',643,671,657,670,657,676,644,676)
    cut('torso_lower',676,671,689,666,689,676,676,676)
    # Lanyard: keep dark trim with the V and the light shirt on its own layer.
    strap=polygon(595,490,610,488,658,535,661,537,667,506,684,510,678,552,671,584,655,584,652,566,637,539,595,503)
    m[strap & (a[:,:,0]<137)]=INDEX['tie']
    m[(m==INDEX['tie']) & (a[:,:,0]>=137)]=INDEX['torso_upper']
    cut('torso_upper',659,517,664,518,661,539,658,536)
    m[(m==INDEX['chest'])&(xx<574)]=INDEX['harness']
    m[(m==INDEX['torso_lower'])&(xx>690)&(yy<648)]=INDEX['coat_body_front']
    cut('forearm_left',729,781,749,780,743,789,732,790)
    # Remove tiny slivers that a straight cut can leave on the neighbouring contour.
    keep=np.zeros_like(m,dtype=bool)
    for name,i in INDEX.items():
        components,n=nd.label((m==i)&(a[:,:,3]>=128),np.ones((3,3)))
        if n==0:
            raise ValueError('No visible pixels: '+name)
        sizes=np.bincount(components.ravel())[1:]
        keep |= np.isin(components,np.where(sizes>=min(180,sizes.max()))[0]+1)
    m[~keep]=0
    # Fill only any missed boundary pixels from the closest labelled visible neighbour.
    visible = a[:,:,3] >= 128
    gaps = (m == 0) & visible
    if gaps.any():
        y,x = nd.distance_transform_edt((m==0)|~visible, return_distances=False, return_indices=True)
        m[gaps] = m[y[gaps],x[gaps]]
    m[~visible] = 0
    y,x = nd.distance_transform_edt(~visible, return_distances=False, return_indices=True)
    fringe = (a[:,:,3]>0) & ~visible
    m[fringe] = m[y[fringe],x[fringe]]
    return m

def overview(imgs,path):
    sheet = Image.new('RGB',(1200,8*212),(39,46,59))
    d=ImageDraw.Draw(sheet)
    for i,(name,img) in enumerate(imgs.items()):
        x,y=i%5*240,i//5*212
        d.rectangle((x+2,y+2,x+237,y+209),(67,79,94))
        img = img.crop(img.getchannel('A').point(lambda v:255 if v>=128 else 0).getbbox())
        k=min(216/img.width,164/img.height,3)
        tile=img.resize((round(img.width*k),round(img.height*k)),Image.Resampling.NEAREST)
        sheet.paste(tile,(x+120-tile.width//2,y+90-tile.height//2),tile)
        d.text((x+12,y+180),name,fill='#fff5dc',font_size=17)
    sheet.save(path)

# Art behind the visible cuts. Paint with palette samples from this exact image.
# Pixels are clipped to the OPAQUE GAME silhouette of a layer drawn later, even at joints.
PADS = {
    'coat_tail_left': [('coat', 549,665,714,687,727,883,746,975,596,947,559,832),
                       ('lining',590,854,731,895,726,1020,600,944)],
    'coat_tail_right': [('coat',485,682,578,661,584,878,431,999,364,909,410,812),
                        ('lining',478,820,566,804,533,938,429,985)],
    'coat_body_back': [('coat',480,493,555,469,673,487,707,615,708,762,511,813,474,764,524,643)],
    'forearm_left': [('skinShade',706,685,748,687,762,802,733,808,715,745)],
    'upper_arm_left': [('coat',659,510,680,503,706,522,726,564,722,603,746,636,
                        741,682,714,698,692,650,671,598,655,548)],
    'torso_upper': [('shirt',533,489,576,471,645,481,692,521,700,593,666,630,564,626)],
    'torso_lower': [('shirt',551,558,677,567,703,593,708,674,675,698,566,684)],
    'chest': [('shirt',567,545,623,539,687,527,700,557,694,622,649,634,562,644),
              ('shirtShade',598,589,694,568,689,599,633,621,611,627)],
    'neck': [('skinShade',556,385,620,407,633,464,627,484,574,462)],
    'head_base': [('skin',503,337,549,245,665,207,722,264,726,360,704,399,668,442,623,436,546,387)],
    'hair_back': [('hairDark',457,243,524,176,620,156,711,211,742,342,725,423,709,459,704,406,572,394,547,428,497,398,459,349)],
    'ponytail_root': [('hair',443,103,516,143,504,192,386,206,345,163)],
    'ponytail_middle': [('hair',311,235,337,163,398,147,452,176,388,339,345,395,293,349)],
    'ponytail_tip': [('hair',307,401,301,363,338,322,376,332,416,382,418,436)],
    'thigh_right': [('trousers',495,805,550,719,611,713,652,769,624,869,585,956,511,996,476,893)],
    'thigh_left': [('trousers',634,735,699,700,721,743,724,850,688,978,647,964)],
    'harness': [('belt',552,488,574,474,587,501,587,604,571,650,557,640)],
}
PALETTE = {
    'ink':(499,643),'hair':(314,312),'hairDark':(368,490),'trousers':(581,770),
    'skin':(616,388),'skinShade':(440,759),'shirt':(630,563),'shirtShade':(625,593),
    'coat':(385,965),'lining':(703,1009),'belt':(590,510),'boot':(462,1291)
}
# Rounded hidden ends. Local radius is chosen from the narrower of the two adjoining pieces.
JOINS = {
    'ponytail_tip':[('PonytailTip',57,'hair')], 'ponytail_middle':[('PonytailMiddle',59,'hair')],
    'ponytail_root':[('PonytailRoot',40,'hair')],
    'forearm_right':[('ForearmNear',38,'skinShade')], 'forearm_left':[('ForearmFar',31,'skinShade'),('HandFar',18,'skinShade')],
    'hand_right':[('HandNear',24,'skinShade')], 'hand_left':[('HandFar',22,'skinShade')],
    'shin_right':[('ShinNear',39,'trousers')], 'shin_left':[('ShinFar',34,'trousers')],
    'boot_right':[('FootNear',39,'boot')], 'boot_left':[('FootFar',31,'boot')],
    'thigh_right':[('ThighNear',55,'trousers')], 'thigh_left':[('ThighFar',47,'trousers')],
    'neck':[('Head',40,'skinShade')], 'coat_body_back':[('UpperArmNear',45,'coat')],
    'torso_lower':[('Torso',56,'shirt')], 'upper_arm_left':[('UpperArmFar',36,'coat')]
}

def complete(name,a,m):
    i=INDEX[name]
    visible=(m==i)
    layer=np.zeros_like(a)
    palette={k:[*a[y,x,:3],253] for k,(x,y) in PALETTE.items()}
    hidden=(m>i)&(a[:,:,3]>=128)
    # Slight overlap for adjacent cuts that are allowed to move relative to one another.
    under=np.zeros_like(visible)
    for color,*pts in PADS.get(name,[]):
        region=polygon(*pts)
        layer[region & hidden]=palette[color]
        under |= region
    for joint,r,color in JOINS.get(name,[]):
        cx,cy=JOINT[joint]
        disk=Image.new('1',SIZE)
        ImageDraw.Draw(disk).ellipse((cx-r,cy-r,cx+r,cy+r),fill=1)
        region=np.asarray(disk)
        layer[region & hidden]=palette[color]
        under |= region
    # Bridge the narrow valleys directly behind straps and layered fabric.
    if name in {'thigh_right','thigh_left','forearm_left','forearm_right','hand_left','hand_right',
                'coat_tail_right','coat_tail_left','chest','neck','hair_back','upper_arm_left','shin_left','shin_right'}:
        own=visible & (a[:,:,3]>=128)
        merged=own|(hidden&under)
        join=nd.binary_fill_holes(nd.minimum_filter(nd.maximum_filter(merged,size=35),size=35))
        extra=join&~merged&hidden
        if np.any(extra):
            color=('trousers' if name.startswith(('shin','thigh')) else 'hairDark' if name=='hair_back' else
                   'shirt' if name=='chest' else 'coat' if name.startswith(('coat','upper_arm')) else 'skinShade')
            layer[extra]=palette[color]
            under |= extra
    # Ink only the newly exposed outer contour. Don't run a new line through the cut.
    solid=visible&(a[:,:,3]>=128)
    shape=(under&hidden)|solid
    edge=shape&~nd.minimum_filter(shape, size=15)
    layer[edge&under&hidden&~nd.maximum_filter(solid,size=13)]=palette['ink']
    layer[visible]=a[visible]
    return layer, int((under&hidden).sum())

def check_atlas(original):
    """Reconstruct the hard-alpha game source from the shipped files and their recorded offsets."""
    sheet = np.asarray(Image.open(ROOT/'rig/parts.png'))
    data = json.loads((ROOT/'rig/parts.json').read_text())
    assembled = np.zeros_like(original)
    for part in data['parts']:
        x,y,w,h = part['atlas']
        left,top = part['source']
        tile = sheet[y:y+h,x:x+w]
        mask = tile[:,:,3] != 0
        assembled[top:top+h,left:left+w][mask] = tile[mask]
    expected = original.copy()
    visible = original[:,:,3] >= data['alphaThreshold']
    expected[~visible] = 0
    expected[visible,3] = 255
    count = int((expected != assembled).any(axis=2).sum())
    print('atlas at source scale:', int(visible.sum()), 'solid pixels;', count, 'mismatches')
    assert count == 0

def main():
    original=Image.open(ROOT/'source/original.webp')
    if original.size!=SIZE or original.mode!='RGBA':
        raise ValueError("Expected the supplied RGBA canvas. Recalibrate cuts for other dimensions.")
    a=np.asarray(original)
    m=cut_layers(a)
    out=ROOT/'previews'
    for f in (out,ROOT/'parts',ROOT/'rig'):
        f.mkdir(exist_ok=True)
    original.save(out/'original.png')
    images={}
    manifest=[]
    # Preserve only invisible RGB bytes on the clear background. Every pixel with alpha>0
    # must be recovered from the saved PNG parts alone, including the very faint fringe.
    rebuilt=np.where((a[:,:,3]==0)[:,:,None],a,0).astype('uint8')
    atlas=Image.new('RGBA',(1024,3072))
    row=x=y=0
    for z,(name,bone,*pivot) in enumerate(LAYERS):
        rgba, padded=complete(name,a,m)
        layer=Image.fromarray(rgba)
        l,t,r,b=layer.getbbox()
        file='parts/'+name+'.png'
        layer.crop((l,t,r,b)).save(ROOT/file)
        tile=Image.open(ROOT/file).convert('RGBA')
        images[name]=tile
        # Replace using nonzero-alpha coverage instead of repeatedly over-blending
        # the source's nearly-opaque alpha=253. A higher cut owns its exact RGBA.
        patch=np.array(tile)
        live=patch[:,:,3]>0
        rebuilt[t:b,l:r][live]=patch[live]
        # Runtime sheet only: the same hard alpha cut as CharacterRenderer.postProcess.
        # Preserve every RGB sample. No resampling or palette conversion.
        patch[patch[:,:,3]<128]=0
        patch[:,:,3]=np.where(patch[:,:,3]>=128,255,0)
        ink=Image.fromarray(patch)
        il,it,ir,ib=ink.getbbox()
        src=ink.crop((il,it,ir,ib))
        if x+src.width>atlas.width:
            y+=row+2
            x=row=0
        assert src.height+y<=atlas.height
        atlas.paste(src,(x,y))
        pivot=pivot or JOINT[bone]
        manifest.append(dict(name=name,bone=bone,file=file,z=z,
            bounds=[l,t,r-l,b-t],pivot=pivot,localPivot=[pivot[0]-l,pivot[1]-t],
            atlas=[x,y,src.width,src.height],source=[l+il,t+it],
            visiblePixels=int((m==z+1).sum()),hiddenPixels=padded))
        x+=src.width+2
        row=max(row,src.height)
    atlas=atlas.crop((0,0,atlas.width,y+row))
    atlas.save(ROOT/'rig'/'parts.png')
    data=dict(size=list(SIZE),alphaThreshold=128,parts=manifest)
    (ROOT/'rig'/'parts.json').write_text(json.dumps(data,indent=2)+'\n')
    assembled=Image.fromarray(rebuilt)
    assembled.save(out/'reassembled.png')
    Image.blend(original,assembled,0.5).save(out/'overlay_comparison.png')
    diff=(a!=rebuilt).any(axis=2)
    Image.fromarray(np.where(diff[:,:,None],[255,40,90],[0,0,0]).astype('uint8')).save(out/'pixel_difference.png')
    pair=Image.new('RGBA',(SIZE[0]*2,SIZE[1]))
    pair.paste(original);pair.paste(assembled,(SIZE[0],0))
    pair.save(out/'side_by_side.png')
    overview(images,out/'parts_preview.png')
    print(len(images),'parts; atlas',atlas.size,'; original',a.shape,
          '; visible',int((a[:,:,3]>0).sum()),'; padding',sum(p['hiddenPixels'] for p in manifest),
          '; mismatched RGBA pixels',int(diff.sum()))
    assert not diff.any()
    assert sum(p['visiblePixels'] for p in manifest)==int((a[:,:,3]>0).sum())
    check_atlas(a)

if __name__=='__main__':
    main()
