"""Shared cellar set for both conversations. Run python3 scripts/build_scene_bar.py [preview.png]."""
import sys
from scene_pixels import Scene, new, wood, shaded, mix, cone, Random, pi, cos, sin, Image, ImageDraw, rgb

S = Scene('bar')
R = Random(122)
ink = '#100d1b'
brass = '#bb7950'
floor = 266
room, b = new(640, 360, '#221621')


def wash(im, x, y, w, h, color, strength):
    layer = Image.new('RGBA', im.size)
    d = ImageDraw.Draw(layer)
    for i in range(48, 0, -1):
        t = i / 48
        d.ellipse((x-w*t, y-h*t, x+w*t, y+h*t), rgb(color, round(strength*(1-t*t)**2)))
    im.alpha_composite(layer)


def ramp(p, x, y, w, h, a, z):
    for i in range(h):
        p.r(mix(a,z,i/(h-1)), x,y+i,w,1)


def moulding(p, x, y, w):
    for i,c in enumerate([ink,'#926046','#523036','#361d27',ink]):
        p.r(c,x,y+i,w,1)


def masonry():
    for y in range(0, floor, 10):
        for x in range(-14 if y%20 else 0,640,28):
            c = mix('#2c1925','#543039',R.random())
            b.r(c,x,y,27,9)
            b.r(mix(c,brass,.18),x+1,y,24,1)
            b.r('#291825',x,y+8,27,1)
            for _ in range(5):
                b.r(mix(c,ink,.27),x+R.randrange(23),y+R.randrange(1,8),R.randrange(1,4),1)
    wood(room,0,176,640,90,'#2e1822',along=False,plank=12)
    moulding(b,0,174,640)
    moulding(b,0,256,640)
    for y in (15,27):
        ramp(b,0,y,640,8,'#56404a',ink)
        for x in range(4,640,41):
            b.r(ink,x,y-1,5,11)
            b.r('#6a4851',x+1,y-1,2,9)
    wood(room,0,0,640,15,'#1b1220')
    for x in (93,211,439):
        shaded(b,x,0,17,floor,'#2e1926',.09)
        for y in (34,165,249):
            moulding(b,x-3,y,23)
            b.r('#643536',x,y+5,16,4)
    wash(room,33,83,129,153,'#375cc2',91)


def stairs():
    b.r(ink,0,22,89,244)
    ramp(b,0,24,88,86,'#151833','#424272')
    shaded(b,15,28,52,82,'#262138',.16)
    ramp(b,20,34,41,39,'#30428b','#fa80a6')
    for x in range(20,61,6):
        h=R.randrange(5,23)
        b.r('#262346',x,73-h,6,h)
        for j in range(4,h,4):
            b.r(R.choice(['#ef8eb7','#577ac6']),x+1,73-j,2,1)
    for x in (32,46): b.r('#17152c',x,34,2,39)
    b.r(ink,20,51,41,2)
    b.r(brass,55,84,5,2)
    b.r('#a097f9',14,107,55,2)
    wash(room,40,57,49,56,'#4770fc',58)
    for i in range(9):
        y=109+i*17
        w=66+i*5
        ramp(b,0,y,w,17,'#312744',ink)
        b.r('#504873',0,y,w,3)
        b.r('#8884ab',8,y,w-11,1)
        b.r('#413760',6,y+3,2,4)
        b.r('#524369',w-6,y+3,2,4)
    for i in range(5):
        x,y=55+12*i,69+34*i
        b.r(ink,x,y,4,62)
        b.r('#785969',x,y,1,61)
        b.r('#855164',x-1,y+12,6,2)
    b.l(ink,54,69,104,210,w=5)
    b.l('#d69586',53,69,103,210)
    b.r(ink,101,205,7,61)
    shaded(b,100,201,9,9,'#b56a51',.25,2)
    wash(room,23,117,65,130,'#465bc9',62)


def neon():
    # Continuous bent tubes, no lettering.
    for y in (75,111): b.r(ink,118,y,84,3)
    b.l(ink,147,113,147,133,142,140,142,173,w=2)
    wash(room,160,95,87,94,'#ff185f',102)
    wash(room,160,95,53,53,'#f52781',82)
    for w,c in [(5,'#ba2358'),(3,'#ff467e'),(1,'#fff2d7')]:
        b.l(c,128,77,160,110,192,77,128,77,w=w)
        b.l(c,160,110,160,133,w=w)
        b.l(c,146,134,174,134,w=w)
        b.l(c,142,89,177,89,w=w)
    for w,c in [(3,'#28cfd8'),(1,'#caffee')]:
        b.l(c,161,98,179,61,191,61,w=w)
        for x,y in [(123,60),(194,108)]:
            b.l(c,x,y-6,x,y+6,w=w)
            b.l(c,x-4,y,x+4,y,w=w)
    wash(room,181,66,31,23,'#4cdbff',65)


def alcove():
    # Brass fanlight over smoked glass, centred on the pendant.
    d=ImageDraw.Draw(room)
    for r,c in [(112,ink),(108,'#794330'),(106,'#dfa665'),(105,'#362034'),(101,'#93543d'),(100,'#101321')]:
        d.ellipse((322-r,143-r,322+r,143+r),c)
        b.r(c,322-r,143,2*r+1,98)
    for y in range(46,194):
        dx=round((98**2-min(y-143,0)**2)**.5)
        b.r(mix('#193345','#111120',(y-46)/148),322-dx,y,2*dx+1,1)
    for n in range(13):
        a=n*pi/12
        x,y=322+98*cos(a),143-98*sin(a)
        b.l('#735044',322,143,x,y)
        if n%2: b.l('#c18b57',322+86*cos(a),143-86*sin(a),x,y)
    for r in (43,46,80,94):
        d.arc((322-r,143-r,322+r,143+r),180,360,'#996144')
    for x in range(230,423,8):
        h=R.randrange(5,26)
        b.r('#181426',x,188-h,6,h)
        b.r('#221929',x+2,184-h,2,5)
    moulding(b,221,141,202)
    for side in (-1,1):
        for i in range(6):
            x=322+side*(108-5*i)
            b.p('#3d162a',x,38,x+side*6,38,x+side*5,192,x,192,x+side*4,124)
            b.l('#773047',x,38,x+side*4,124,x,192)
        for y in (115,118): b.l(brass,322+side*86,y,322+side*111,y+6,w=2)
    wash(room,322,93,99,86,'#06808c',46)
    # Burgundy leather with inset diamonds and brass buttons.
    shaded(b,190,188,264,78,'#481424',.12,5)
    ramp(b,194,191,256,45,'#892c42','#431127')
    for x in range(194,450,16):
        for y in (193,213):
            b.l('#501529',x,y,x+8,y+10,x,y+20)
            b.l('#501529',x+16,y,x+8,y+10,x+16,y+20)
            b.r('#361123',x+7,y+9,3,3)
            b.r('#b86655',x+8,y+9,1,1)
    b.r('#cd6060',194,191,256,1)
    shaded(b,189,237,266,12,'#6d2337',.21,3)
    b.r('#20111c',190,251,264,15)
    b.r('#7e4431',190,252,264,1)
    for x in (195,446):
        for y in range(197,238,6): b.r('#ca8853',x,y,2,2)


def shelves():
    shaded(b,459,31,190,181,'#482333',.12)
    for sy in (86,131,176):
        ramp(b,465,sy-41,175,41,'#231225','#d26b38')
        for start in (468,526,584):
            x=start
            for i in range(4):
                w=R.randrange(7,12)
                h=R.randrange(14,26)
                y=sy-h
                c=R.choice(['#104141','#422239','#6d3027','#754420','#1a3540'])
                mid=x+w//2
                b.r(ink,mid-2,y-8,5,11)
                b.r(c,mid-1,y-6,3,8)
                b.r('#e1a45b',mid-2,y-8,5,2)
                shaded(b,x,y,w,h,c,.15,2)
                b.r('#fdc782',x+2,y+2,1,4)
                b.r(R.choice(['#c58f61','#a78163','#907b70']),x+1,y+h-11,w-2,7)
                b.r(c,x+2,y+h-9,w-4,2)
                b.r('#d48449',x+2,sy-2,w-4,1)
                x+=13
        moulding(b,460,sy,180)
        b.r('#efad63',465,sy-1,175,1)
    for x in (461,519,577,635):
        b.r(ink,x,33,6,153)
        b.r('#855039',x+1,34,1,150)
    for x in range(478,640,14):
        b.r('#c9a187',x-3,181,7,1)
        b.r('#866877',x,182,1,7)
        b.l('#987585',x-4,196,x-4,192,x,188,x+4,192,x+4,196)
        b.r('#d39781',x-4,196,9,1)
    wood(room,456,209,184,57,'#502427',along=False,plank=9)
    for x in range(461,638,44):
        shaded(b,x,213,41,45,'#3b1821',.14)
    wood(room,454,201,186,9,'#914832')
    moulding(b,454,207,186)
    b.r('#ffbd70',456,202,184,1)
    b.r('#da7442',457,212,183,2)
    b.r('#ad6348',456,252,184,2)
    wash(room,541,212,144,25,'#ff712a',87)
    for x in (488,542,596):
        shaded(b,x-13,256,27,10,'#251526',.13,4)
        shaded(b,x-4,231,9,29,'#473040',.19)
        b.r('#ca8451',x-10,247,21,2)
        shaded(b,x-17,220,35,13,'#781f37',.22,4)
        b.r('#c36e53',x-14,230,29,1)
        b.r('#eb9384',x-12,222,19,1)


def lamp():
    b.r(ink,320,0,4,113)
    b.r('#825039',321,12,1,95)
    for y,w in [(12,22),(18,12),(99,8),(105,14),(110,23)]:
        shaded(b,322-w//2,y,w,6,'#79402e',.23)
    for side in (-1,1):
        for i,c in enumerate(['#ffce7f','#e9843b','#883639']):
            x=322+side*4*i
            b.p(c,x,114,x+side*4,114,322+side*10*(i+1),134,322+side*10*i,134)
            b.l('#552132',x,114,322+side*10*i,134)
    moulding(b,290,134,65)
    b.r('#ffda88',294,139,57,2)
    b.r('#ffffbc',300,139,44,1)
    cone(room,322,141,27,110,114,'#ffbc6e',63,24)
    wash(room,322,134,99,82,'#ff8536',94)
    wash(room,322,140,48,20,'#ffdf70',108)


def planks():
    # Break up the reflections into streaks along the grain.
    for y in range(floor,360,9):
        ramp(b,0,y,640,9,'#35202b','#1d1425')
        for x in range(R.randint(-100,0),640,98):
            b.r('#130f1b',x,y,1,9)
            b.r('#553044',x+2,y,1,1)
        b.r(ink,0,y,640,1)
    for x,c in [(35,'#5783d6'),(155,'#dd266e'),(322,'#ec7535'),(541,'#d96430')]:
        wash(room,x,267,86,86,c,51)
        for i in range(100):
            y=R.randrange(268,348)
            a=x+R.randrange(-55,56)
            b.r(mix('#211521',c,R.uniform(.08,.44)*(348-y)/80),a,y,R.randrange(3,29),1)
    for x,w in [(322,148),(488,22),(542,22),(596,22)]:
        wash(room,x,266,w,11,ink,226)


def table():
    im,p=new(212,26)
    wood(im,0,0,212,6,'#8e4830')
    ramp(p,0,6,212,20,'#27141d','#48202a')
    for x in (5,73,141):
        shaded(p,x,9,66,15,'#462029',.1,1)
        p.r('#80503d',x+5,12,56,1)
    p.r('#351326',0,5,212,1)
    p.r('#d07948',0,4,212,1)
    p.r('#ffb66c',16,0,180,1)
    wash(im,106,1,96,10,'#ffb64c',118)
    return im


masonry()
stairs()
neon()
alcove()
shelves()
lamp()
planks()
S.add('room',room,0,0)
S.add('table',table(),216,240,front=True)
S.done()
if len(sys.argv)>1:
    S.preview(640,360,sys.argv[1])
