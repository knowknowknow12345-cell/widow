"""Seungsa defence rig. Attachment points in native game pixels, +Y down."""
from stage_pixels import Pen, canvas, pack, OUT, ink, math, json
from build_stage01_people import badge

D,A,B,C,E,F,G,H = '#11121f','#1e2437','#303b55','#495979','#7889a3','#a4b7c9','#d6dfe6','#fffbeb'
nav,blue,red,rust,gold = '#1e3055','#385387','#fa5237','#74313a','#f8ad4d'
images, parts = [], {}
def part(name):
    im=canvas(160,160)
    parts[name]=len(images)
    images.append(im)
    return Pen(im,80,80)

def bevel(b,x,y,w,h,r,fill,lit,shade):
    a=b.at(x,y)
    a.p(D,0,r,r,0,w-r,0,w,r,w,h-r,w-r,h,r,h,0,h-r)
    a.p(shade,1,r,r,1,w-r,1,w-1,r,w-1,h-r,w-r,h-1,r,h-1,1,h-r)
    a.p(fill,2,r,r,1,w-r,1,w-3,r,w-3,h-r-2,w-r-1,h-4,r,h-4,2,h-r-1)
    a.l(lit,1,r+1,r,1,w-r,1,w-2,r-1)
    a.l(lit,r,2,w-r-2,2)

def cog(b,x,y,r,c,offset=0):
    b.p(c,*[v for i in range(12) for v in (x+math.cos((i+.5)*math.pi/6+offset)*r,y+math.sin((i+.5)*math.pi/6+offset)*r)])

def axle(b,x,y,r):
    for k,c in [(1,D),(.88,C),(.74,A),(.57,D),(.43,E),(.29,B)]: cog(b,x,y,r*k,c)
    b.l(F,x-r+2,y-3,x-r*.61,y-r*.64,x-2,y-r+2)
    b.l(A,x-1,y+1,x+2,y-1)

def vent(b,x,y,n):
    for i in range(n):
        a=b.at(x,y+i*4)
        a.p(D,0,0,14,0,12,2,-2,2)
        a.l(E,-1,3,11,3)

def bolt(b,x,y):
    b.r(A,x-1,y-1,3,3)
    b.r(G,x-1,y-1,2,1)

def tape(b,x,y,n):
    for i in range(n):
        a=b.at(x+6*i,y)
        a.p(gold,0,0,3,0,0,5,-3,5)

for t in range(3):
    b=part('track'+str(t))
    bevel(b,-49,-26,98,25,10,B,E,D)
    for i in range(4): axle(b,-33+i*22,-13,10)
    for x in range(-40+t*2,39,6):
        b.r(C,x,-4,5,3); b.r(E,x,-4,4,1)
        b.r(E,x,-25,5,1)
    bevel(b,-45,-32,90,13,5,nav,C,A)
    b.l(F,-39,-30,30,-30)
    tape(b,20,-27,4)
    for x in (-35,-28,-21): b.r(A,x,-27,4,5)
    b.r(G,37,-25,6,2)

# Paired hydraulic legs; the actuator slides under the hip.
b=part('lift')
for x in (-26,24):
    bevel(b,x-10,-5,22,50,5,C,E,A)
    b.r(F,x-5,6,6,33); b.r(H,x-4,9,2,25)
    bevel(b,x-13,25,26,19,4,blue,E,nav)
    b.r(D,x-8,31,17,4); b.r(gold,x-7,32,10,1)
bevel(b,-40,-7,79,22,7,B,E,A)
bevel(b,-19,-3,39,23,6,nav,C,A)
vent(b,-6,1,4)
for x in (-27,26): axle(b,x,3,9)

for damage in (0,1):
    b=part('body'+str(damage))
    # back-mounted power reservoirs, thick feed hoses
    for x in (-52,-44):
        bevel(b,x,-40,12,65,4,B,E,A)
        for y in range(-34,22,7): b.r(D,x+1,y,10,2)
    for i in range(2):
        j=b.at(i*6,i*2)
        j.l(D,-46,-15,-58,9,-54,28,-30,45,-11,35,w=6)
        j.l(C,-47,-15,-59,9,-55,28,-31,45,-12,35,w=2)
    bevel(b,-42,-37,86,81,14,nav,C,D)
    bevel(b,-34,12,68,39,9,B,E,A)
    for i in range(3):
        j=b.at(0,6*i)
        j.p(A,-30,25,6,30,31,23,29,29,6,36,-27,31)
        j.l(C,-27,25,6,30,31,23)
    # Overlapping breast plates with undercut navy fins
    b.p(D,-53,-24,-38,-43,31,-43,49,-26,42,1,26,21,-9,28,-45,10)
    b.p(E,-50,-24,-37,-41,30,-41,46,-26,39,0,25,19,-10,25,-43,8)
    b.p(G,-49,-25,-36,-41,25,-41,42,-28,22,-18,-2,-18,-18,3,-40,-3)
    b.p(F,-42,-3,-18,3,-6,21,-39,7)
    b.l(H,-49,-24,-36,-40,27,-40,41,-28,w=2)
    b.p(C,-36,-39,-17,-39,-26,-29,-38,-31)
    b.l(A,-44,-19,-34,-25,-19,-24,-12,-31)
    b.p(nav,-50,-22,-35,-27,-17,-26,-22,-18,-42,-15)
    b.l(blue,-46,-20,-34,-25,-19,-24)
    b.p(nav,21,-18,45,-27,43,-14,25,-7)
    b.l(G,30,-3,40,-8,37,2,27,14,w=2)
    b.p(B,-41,9,-21,19,-12,36,-28,31)
    b.l(F,-38,13,-23,20,-17,30)
    vent(b,-35,-14,3)
    for x,y in [(-38,-28),(-20,-28),(-39,3),(-15,13),(33,-21),(27,11)]: bolt(b,x,y)
    if damage:
        b.p(D,-42,-9,-23,-17,-17,-13,-9,0,-12,18,-25,16,-38,8)
        for i in range(4):
            b.l(C,-36+i*5,-9,-31+i*5,5,-27+i*5,9,w=3)
            b.l(gold if i==1 else E,-36+i*5,-9,-31+i*5,5)
        b.l(rust,-36,0,-23,-9,-18,-9,-10,4,w=3)
        b.l(A,-39,-7,-31,-21,-34,-22,-26,-37)
        b.l(D,25,-20,33,-32,38,-31,36,-38,w=2)
    # turbine aperture, concentric retaining rings
    for r,c in [(23,D),(21,C),(19,nav),(17,E),(16,A),(13,D)]: cog(b,6,0,r,c)
    for i in range(8):
        angle=i*math.pi/4
        x,y=round(19*math.cos(angle))+6,round(19*math.sin(angle))
        bolt(b,x,y)
        b.l(F,x,y,6+round(15*math.cos(angle+.14)),round(15*math.sin(angle+.14)))
    b.l(G,-9,-14,1,-20,11,-20,20,-14)
    cog(b,6,0,10,B)
    cog(b,6,0,7,D)

b=part('optic')
bevel(b,-22,-12,46,29,8,C,E,A)
b.p(D,-16,-12,11,-17,26,-9,30,0,19,11,-13,9)
b.p(G,-15,-11,10,-15,24,-8,27,-4,-10,-1,-17,-4)
b.l(H,-14,-10,10,-14,23,-8,w=2)
b.p(blue,-7,-11,4,-13,14,-8,2,-7)
b.p(B,-11,4,23,3,18,11,2,14,-10,10)
b.l(E,-8,6,22,5)
axle(b,-13,0,9)
vent(b,0,8,1)
b.r(rust,3,-2,21,4)
b.r(C,-17,-21,3,13); b.r(red,-17,-22,3,3)

b=part('glow')
for r,c in [(12,'#bddeef'),(10,'#819cb3'),(8,H),(6,'#ffffff')]: cog(b,0,0,r,c)
for x in (-2,1): b.r('#d0ecff',x,-5,1,11)
b=part('sensor')
b.p(red,-1,0,21,-2,19,3,3,4)
b.r('#ffecac',8,0,10,2)

b=part('link')
bevel(b,-12,-7,24,60,6,B,E,D)
b.r(E,-8,7,7,37); b.r(G,-7,9,2,32)
b.r(D,4,4,5,40); b.r(rust,5,7,2,36)
for y in (6,16,32): bevel(b,-13,y,26,7,2,nav,C,A)
axle(b,0,49,13)
b=part('ram')
bevel(b,-10,-8,20,76,6,C,F,D)
b.r(F,2,10,5,50); b.r(G,3,10,2,50)
for y in range(12,65,7): b.r(A,-8,y,7,3)

for damage in (0,1):
    b=part('shoulder'+str(damage))
    bevel(b,-23,-23,48,45,10,nav,C,A)
    axle(b,0,0,18)
    b.p(D,-28,-8,-15,-26,12,-24,27,-11,24,4,13,12,0,-1,-18,6,-28,3)
    b.p(E,-26,-8,-14,-24,11,-22,25,-11,22,3,13,9,0,-4,-18,4,-26,1)
    b.p(G,-25,-9,-13,-24,11,-22,22,-12,8,-15,-19,0)
    b.l(H,-25,-8,-13,-23,10,-21,21,-13,w=2)
    b.p(blue,-11,-21,-3,-21,-18,-6,-25,-5)
    b.l(A,-3,-5,7,-16,22,-12)
    b.r(nav,-13,-16,12,9); badge(b,-11,-14,G)
    bolt(b,-21,-3); bolt(b,14,-11)
    if damage:
        b.p(D,-26,-8,-15,-22,-7,-16,-8,-6,-14,1,-26,1)
        axle(b,-16,-9,7)
        b.l(rust,-18,-6,-11,-3,-6,-10,w=2)
    b=part('hammer'+str(damage))
    bevel(b,-18,-37,36,58,7,B,E,D)
    b.p(D,-22,-32,-13,-41,12,-40,21,-29,18,6,9,20,-10,18,-22,4)
    b.p(E,-20,-31,-12,-39,11,-38,19,-28,16,5,7,17,-10,16,-20,4)
    b.p(G,-19,-31,-12,-39,10,-38,15,-30,10,-3,-6,12,-16,5)
    b.l(H,-19,-30,-11,-38,9,-37,14,-31,w=2)
    b.p(nav,-19,-21,18,-22,17,-11,-18,-9)
    b.l(blue,-18,-19,17,-20,w=2)
    b.r(A,-14,-34,23,7)
    tape(b,-10,-33,3)
    vent(b,-8,0,2)
    bolt(b,-14,-5); bolt(b,12,-6)
    if damage: b.l(D,0,-38,-4,-27,5,-23,-2,-9,5,-3,w=2)
    for x in (-15,-4,7):
        bevel(b,x,12,10,16,3,C,E,A)
        b.r(A,x+1,21,9,3)
b=part('shard')
b.p(D,-9,-6,4,-8,9,0,4,7,-8,4)
b.p(E,-8,-5,4,-6,6,-1,3,5,-6,3)
b.l(G,-8,-5,3,-6,6,-1)
b.l(nav,-4,-3,-1,4,w=3)
b=part('smoke')
for x,y,r,col in [(0,0,10,B),(8,1,6,C),(-6,-5,6,C),(1,-8,6,E),(-9,5,5,B)]:
    cog(b,x,y,r,col)
meta=dict(**pack('defence',images,5),anchor=[80,80],parts=parts)
(OUT/'defence.json').write_text(json.dumps(meta,indent=2)+'\n')
