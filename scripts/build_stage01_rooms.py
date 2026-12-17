"""Layered scenery strips. Keep platform lips and warning colours out of the backdrop."""
from stage_pixels import Pen, canvas, pack, OUT, math, json
from random import Random
rng=Random(101)
D,A,B,C,E,F,G = '#0d1321','#141d30','#1d2940','#2c3953','#40516b','#586c83','#8496aa'
sea,glow,brass,ochre = '#306279','#70bcc4','#a97a45','#735545'
W,H=512,288
images,rooms=[],{}
def room(name,bg):
    im=canvas(W,H)
    rooms[name]=len(images)
    images.append(im)
    b=Pen(im)
    b.r(bg,0,0,W,H)
    return b

def pipe(b,path,size=5,color=E):
    b.l(D,*path,w=size+2)
    b.l(color,*path,w=size)
    b.at(-1,-1).l(C,*path,w=size-2)

def panel(b,x,y,w,h,c=C,edge=E):
    b.r(D,x,y,w,h)
    b.r(c,x+1,y+1,w-2,h-3)
    b.r(edge,x+1,y+1,w-2,1)
    b.r(A,x+1,y+h-4,w-2,2)

def lamp(b,x,y,w,col):
    b.r(D,x-4,y-3,w+8,8)
    b.r(sea,x-1,y,w+2,4)
    b.r(col,x,y,w,2)
    for h,alpha in [(182,9),(110,12),(42,14)]:
        over=canvas(W,H)
        q=Pen(over,x,y+4)
        q.p('#9ce8ff%02x'%alpha,0,0,w,0,w+h//3,h,-h//3,h)
        b.image.alpha_composite(over)

def fan(b,x,y,r):
    a=b.at(x,y)
    for radius,c in ((r,D),(r-2,E),(r-4,A)):
        b.draw.ellipse((b.x+x-radius,b.y+y-radius,b.x+x+radius,b.y+y+radius),fill=c)
    for i in range(7):
        def point(k,u):
            ang=(i+u)*2*math.pi/7
            return k*r*math.cos(ang), k*r*math.sin(ang)
        a.p(C,0,0,*point(.62,0),*point(.78,.25),*point(.65,.72),*point(.43,.5))
    a.r(E,-3,-3,7,7)
    for j in range(-r+5,r-2,6):
        w=int(math.sqrt((r-2)**2-j*j))
        a.l(D,-w,j,w,j)

def monitor(b,x,y,w=28,h=17):
    panel(b,x,y,w,h,A,E)
    b.r('#1d4356',x+3,y+3,w-6,h-7)
    for i in range(4,h-5,3):
        b.r('#51909f',x+5,y+i,rng.randrange(3,w-10),1)
    b.r(glow,x+w-6,y+h-4,2,1)

def city(b):
    for i,c in enumerate(['#10182f','#182743','#213755','#2e4f6b','#456878','#796478']):
        b.r(c,0,i*14,W,98)
    for z in range(3):
        x=-2
        while x<W:
            width=rng.randrange(10,29)+5*z
            top=rng.randrange(16+z*20,65+z*17)
            c=['#273958','#182943','#111b30'][z]
            b.r(c,x,top,width,122-top)
            b.r(c,x+4,top-4,width//2,5)
            if rng.random()>.63:
                b.r(c,x+6,top-15,1,16)
                b.r('#cf6972',x+6,top-16,2,2)
            b.r('#405172',x+1,top,1,120-top)
            for yy in range(top+3,118,5):
                if rng.random()>.68: continue
                for xx in range(x+4,x+width-3,5):
                    lc=rng.choice(['#395670','#30506a','#538399','#d4a980'])
                    if rng.random()>.32: b.r(lc,xx,yy,3,1 if z<2 else 2)
            x+=width+rng.randrange(0,4)
    for x in (51,221,455):
        b.p('#284261',x-6,2,x+2,2,x-43,118,x-51,118)

city(room('skyline',D))

# Corporate offices. Frosted glazing, shelves of files, desktop clusters, hanging wayfinding panels.
b=room('office','#465777')
for x in range(0,W,64):
    b.r('#667995',x+1,0,62,218)
    b.r('#8799ac',x+2,3,60,171)
    b.r('#768da1',x+3,7,58,165)
    b.r('#40516b',x+2,110,60,2)
    b.r('#a2a9b6',x+3,113,58,2)
    for y in range(32,96,5): b.r('#637792',x+3,y,58,1)
    b.r('#2f3d58',x,209,63,74)
    b.r('#27354e',x,236,64,4)
    b.r('#5d788c',x,226,64,3)
for x in (4,325):
    panel(b,x,138,76,147,C,F)
    for n in range(3):
        q=b.at(x+4,143+n*46)
        panel(q,0,0,68,42,E,F)
        q.r(A,25,8,16,4); q.r(G,27,9,12,1)
        q.r('#95a2b3',5,6,11,6)
        q.r(C,6,8,7,1)
for x in (96,234,415):
    panel(b,x,170,91,115,'#344764',F)
    b.r(A,x+2,209,86,2)
    monitor(b,x+16,198,49,29)
    b.r(A,x+36,224,6,9)
    b.r(A,x+27,231,24,2)
    for k in range(5):
        b.r('#64768e',x+70+k%2,231-k*2,14,1)
    panel(b,x-3,233,94,7,C,G)
    for u in (x+4,x+75): b.r(A,u,240,6,48)
    b.r(A,x+32,251,8,37)
    panel(b,x+16,221,37,38,B,E)
    b.r(C,x+18,226,33,12)
    b.r(D,x+16,261,40,5)
for x in (40,335): lamp(b,x,33,92,'#ccd9dc')

# SMT line. Overhead conduits and two articulated pick-and-place stations.
b=room('factory',A)
for x in range(0,W,64):
    panel(b,x,4,64,H,B,C)
    b.r(A,x+9,24,46,120)
    for y in range(30,144,6): b.r(C,x+12,y,40,2)
for i in range(3): pipe(b,(-5,77+i*8,116,77+i*8,136,98+i*8,350,98+i*8,370,77+i*8,520,77+i*8),5)
for x in (8,262):
    panel(b,x,132,237,143,A,C)
    b.r('#243850',x+7,140,220,80)
    for s in range(0,217,18): b.r('#294057',x+s+7,140,4,80)
    for u in (x+15,x+210):
        b.r(A,u,122,9,141); b.r(E,u+1,122,2,141)
    for i in range(10):
        j=b.at(x+16+19*i,212)
        j.r('#24504e',0,0,16,8)
        j.r(D,3,2,8,4); j.r('#7a9478',3,1,8,1)
    panel(b,x,220,236,12,C,E)
    for u in range(7,227,14): b.r(A,x+u,224,7,5)
    for u in range(4,201,49): panel(b,x+u,234,46,40,B,C)
    monitor(b,x+181,164,30,41)
    lamp(b,x+48,133,98,'#9ac0c6')

def robot(b,x,flip):
    def line(c,a,w): b.l(c,*[v if i%2 else v*flip+x for i,v in enumerate(a)],w=w)
    path=(0,217,-9,156,37,102,115,149,122,181)
    line(D,path,23);line(ochre,path,17);line(brass,path,12)
    line(E,(-12,212,-22,144,21,99,36,92,127,137,133,168),3)
    line(A,(42,105,102,141),3)
    for dx,y,r in [(-9,156,12),(37,102,16),(115,149,11),(122,181,8)]:
        u=x+dx*flip
        for sz,col in ((r,D),(r-2,E),(r-5,B)):
            b.draw.ellipse((u-sz,y-sz,u+sz,y+sz),fill=col)
        b.r(G,u-2,y-2,4,4)
    panel(b,x-21,201,43,18,C,E)
    b.r(D,x+122*flip-3,187,6,20)
    b.r('#ad996d',x+122*flip-1,206,2,4)
robot(b,52,1); robot(b,436,-1)
for x in (16,255,488): b.r(C,x,0,6,87)
for y in (20,48): b.r(D,0,y,512,12); b.r(E,0,y+1,512,2)

b=room('warehouse',D)
for x in range(0,W,128):
    b.l(B,x,42,x+127,139,x,238,w=6)
    b.r(C,x,0,7,H); b.r('#6f5848',x+1,10,3,H)
    for y in (70,135,200,265):
        b.r(ochre,x,y,128,7); b.r('#917152',x+2,y,123,2)
        for k in range(3):
            q=b.at(x+10+39*k,y)
            h=rng.randrange(23,52)
            panel(q,0,-h,37,h,rng.choice(['#594639','#4f4341','#263654','#333848']), '#746356')
            q.r('#393443',4,-h+2,4,h-4); q.r('#393443',29,-h+2,3,h-4)
            q.r('#9a8d79',16,-h+7,11,6); q.r('#51434a',18,-h+8,6,1)
            q.r(D,0,-4,38,4); q.r(ochre,2,-4,31,2)
    lamp(b,x+42,5,32,'#c8ac87')
panel(b,0,21,W,14,C,E)
for x,y in ((77,94),(341,68)):
    panel(b,x,14,47,25,ochre,brass)
    for u in (9,32): b.r(A,x+u,39,3,y)
    panel(b,x+3,36+y,40,14,E,G)
    b.l(F,x+21,y+50,x+21,y+64,x+27,y+69,x+33,y+64,w=4)

b=room('power','#111925')
for x in (0,256):
    for i in range(3):
        pipe(b,(x+22+i*11,0,x+22+i*11,45,x+93+i*11,98,x+93+i*11,128),6)
    panel(b,x+13,110,174,156,B,E)
    for u in (27,79,131):
        a=b.at(x+u,108)
        a.r(C,11,-41,14,43)
        for j in range(-34,0,8): panel(a,5,j,29,6,E,F)
        a.r(D,0,12,39,122)
        for j in range(18,131,7):
            a.r('#633c38',3,j,33,5); a.r('#995940',8,j,9,4); a.r('#ad7954',5,j,22,1)
        a.r(C,19,15,3,117)
    panel(b,x+193,81,56,189,C,F)
    for u in (108,156,204): fan(b,x+221,u,21)
    panel(b,x+54,159,87,51,B,E)
    monitor(b,x+61,167,39,31)
    b.p('#b59650',x+118,169,x+103,194,x+133,194)
    b.p(A,x+118,174,x+113,184,x+118,184,x+116,191,x+123,181,x+118,181)
    lamp(b,x+57,46,111,'#e0bd76')

b=room('research','#132139')
for x in (0,256):
    for k in range(4):
        pipe(b,(x+20+8*k,0,x+20+8*k,27,x+92+8*k,71,x+92+8*k,101),5)
    panel(b,x+14,57,227,215,C,E)
    panel(b,x+23,73,206,174,A,C)
    for i in (30,172):
        panel(b,x+i,93,54,118,B,E)
        monitor(b,x+i+4,98,45,45)
        for h in range(151,198,8):
            b.r(A,x+i+6,h,37,5); b.r(sea,x+i+7,h+1,18+h%15,2)
    q=b.at(x+87,74)
    q.r('#204559',0,0,82,161)
    for u in (6,64): q.r('#497887',u,0,6,161)
    for k in range(6):
        y=20+k*20
        q.p(D,8,y,27,y-7,57,y-7,74,y,74,y+9,56,y+13,27,y+13,8,y+8)
        q.l(E,8,y,28,y+6,56,y+6,74,y,w=2)
        q.l('#579fa6',11,y+5,27,y+10,56,y+10,71,y+5)
    for y in (0,140): panel(q,-4,y,90,20,B,F)
    for u in (73,151): b.r('#385870',x+u,66,2,176)
    lamp(b,x+82,62,93,'#6ee0d4')
    panel(b,x+13,249,224,21,B,E)
    for j in range(20,224,6): b.r(A,x+j,253,3,12)

b=room('hangar',A)
for x in range(0,512,128):
    panel(b,x,0,128,288,B,C)
    for j in range(12,263,22):
        b.r(A,x+9,j,112,3); b.r(C,x+9,j+3,111,2)
    for u in (x+7,x+116):
        b.r(D,u,0,5,288)
        for y in range(6,288,22): b.r(E,u+1,y,3,3)
for x in (27,409):
    b.p(A,x,0,x+76,0,x+76,40,x+51,96,x+51,205,x+76,245,x+76,285,x,285,x,238,x+23,195,x+23,91,x,51)
    for u in (26,42):
        pipe(b,(x+u,0,x+u,48,x+37,99,x+37,198,x+u,238,x+u,282),9)
    for y in (23,171,242):
        panel(b,x+10,y,56,29,C,E)
        b.r('#954449',x+17,y+7,40,4)
        for k in range(7): b.r(A,x+17+k*6,y+14,3,9)
for x in (128,296): lamp(b,x,22,86,'#bed4e6')
for x in (0,512):
    for k in range(3):
        points=[]
        for j in range(31):
            points.extend((x+j*(6 if x==0 else -6),int(42+math.sin(j*.104)*(55+12*k)-j)))
        b.l(D,*points,w=5)
        b.l(C,*points,w=1)

b=room('executive','#1c1e34')
for x in range(0,512,64):
    panel(b,x,0,64,288,'#3e2930','#775042')
    b.r('#533439',x+7,5,49,283)
    b.r('#795048',x+10,7,1,259)
    b.r('#342632',x+50,10,3,278)
    b.r('#977454',x+1,216,62,2)
for x in (12,424):
    panel(b,x,92,77,179,'#2e2330',ochre)
    for y in (134,175,217,258):
        for i in range(9):
            h=rng.randrange(15,34)
            b.r(rng.choice([C,ochre,'#60424a']),x+7+i*7,y-h,5,h)
            b.r('#a27b56',x+7+i*7,y-h+4,5,1)
        b.r('#815440',x+5,y,67,3)
    lamp(b,x+6,80,66,'#ecbd82')

b=room('dataroom','#0c1222')
for x in range(0,512,64):
    panel(b,x,30,63,257,A,C)
    if x%256==64:
        for y in (67,136,202): fan(b,x+31,y,27)
        continue
    for j in range(18):
        q=b.at(x,43+j*13)
        panel(q,6,0,51,13,B,C)
        for k in range(6): q.r(D,10+4*k,3,2,6)
        q.r(sea,38,5,4,2)
        q.r(rng.choice([sea,glow,C]),45,5,3,2)
    b.r('#254c64',x+4,32,2,233)
for x in range(0,512,128):
    pipe(b,(x+12,0,x+12,17,x+35,30,x+35,45),6)
    lamp(b,x+22,24,76,'#6bbed2')
for i in range(3):
    b.r(C,0,2+i*6,512,4)
    b.r(E,0,2+i*6,512,1)

# Underfloor service bay, cut to existing solid widths.
b=room('deck',D)
for x in range(0,512,64):
    panel(b,x,0,64,12,B,E)
    for j in (5,56): b.r(F,x+j,4,2,2)
    for j in range(15,47,4): b.r(A,x+j,4,2,4)
    b.r(A,x,15,64,4)
    b.r(B,x,19,64,3)
    for y in range(26,112,11): b.r(A,x,y,64,5)
    b.l(B,x,23,x+54,76,w=6)
    b.l(C,x,22,x+54,75,w=1)
    panel(b,x,13,12,70,B,C)
    b.r(A,x+4,24,4,44)
    b.r(C,x+1,17,10,3)
meta=dict(**pack('rooms',images,2),rooms=rooms)
(OUT/'rooms.json').write_text(json.dumps(meta,indent=2)+'\n')
