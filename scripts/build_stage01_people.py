"""Bake the six human rigs into nearest-neighbour cels. Run from the repo root with Python + Pillow."""
from stage_pixels import Pen, canvas, outline, pack, OUT, ink, math, json
from math import sin, cos, pi

skin, light, shade, deep = '#e6a888','#ffe0b1','#b66b61','#764258'
white = ('#4a4664','#8586a2','#c5ccdf','#fff4e2')
suit = ('#181629','#2c2941','#464461','#747793')
navy = ('#17172b','#2b304a','#404f6c','#7687a5')
steel = ('#202138','#454b63','#76849b','#bacadd')
gold, mint, red = '#f4bb64','#76f6e5','#fc5636'
W,H,X,Y = 144,120,72,118

def segment(b,a,z,r,pal,far=False,boot=False):
    # Cloth folds or articulated boot greaves, highlights follow the leading edge.
    d,m,c,h = pal
    if far: h,c,m = c,m,d
    def shape(col,*coords):
        b.link(a,z,[v*r if i%2==0 else v for i,v in enumerate(coords)],col)
    shape(ink,-.85,-.13,.9,-.12,1.12,.23,.86,.64,1,.85,.75,1.08,-.69,1.08,-1,.7,-1.14,.21)
    shape(d,-.8,-.05,.78,-.04,.9,.25,.52,.7,.73,.96,-.5,1,-.88,.44)
    shape(m,-.69,.03,.79,.02,.87,.28,.39,.71,.72,.86,-.25,.93,-.64,.56)
    shape(c,-.45,.02,.65,0,.81,.25,.32,.68,-.55,.46,-.1,.37,-.5,.29)
    shape(h,.1,.02,.7,.01,.76,.2,.52,.26,.41,.12)
    shape(d,-.9,.61,.42,.72,-.72,.76)
    if boot:
        shape(steel[1],-.5,.14,.91,.15,.45,.72,.02,.87,-.48,.5)
        shape(steel[2],-.34,.12,.74,.12,.63,.24,-.29,.23)
        shape(suit[0],-.78,.35,.7,.36,.61,.46,-.67,.43)

def badge(b,x,y,c):
    b.l(c,x,y+3,x+3,y,x+5,y)
    b.l(c,x+1,y+4,x+4,y+1,x+6,y+1)
    b.l(c,x+3,y+4,x+5,y+3,x+6,y+3)

def face(b,who,mood,blink):
    # Three-quarter faces: brow, temple, jaw, pin lights and separate hair contours.
    doc,chief = who=='doctor', who=='chief'
    young = who=='researcher'
    fear = mood in ('turn','startled','cornered','backAway','grabbed')
    shut = blink or mood in ('limp','snap','hit','fall','dead','laugh')
    hair,mid,rim = (('#322336','#65404a','#ad6f62') if young else
                    ('#222030','#494458','#96909a') if chief else ('#302533','#5b4a54','#988188'))
    b.p(deep,-9,6,-4,2,6,3,10,7,9,13,10,15,9,16,8,21,5,23,-2,21,-8,17)
    b.p(shade,-7,8,8,4,9,13,10,15,8,16,7,21,3,21,-6,16)
    b.p(skin,-3,8,7,6,8,10,8,14,9,15,7,16,7,20,4,21,0,18,-2,14)
    b.p(light,0,8,7,7,8,10,6,11,1,10)
    b.l(light,6,12,6,14,8,15)
    b.p(hair,-10,14,-11,7,-8,3,-3,1,5,1,10,5,9,8,6,6,1,7,-2,11,-4,15,-4,20,-8,19)
    b.p(mid,-10,10,-9,5,-4,2,6,2,9,5,4,4,-1,6,-6,12,-6,16)
    b.l(rim,-8,7,-4,4,0,4,3,3,6,4)
    b.p(skin,-7,13,-4,12,-3,16,-5,17,-7,15)
    b.l(shade,-6,14,-5,14,-5,15)
    if chief:
        b.p(hair,-11,6,-7,1,3,0,8,1,10,4,8,7,4,5,-2,8)
        b.l(rim,-9,5,-1,2,6,2,8,4)
        b.l(mid,-7,8,1,4,5,4)
        b.p(rim,-8,10,-3,8,-5,12,-7,12)
        b.l(shade,2,9,6,9)
        b.l(deep,-3,16,0,20,4,22)
    if doc:
        b.p(mid,-7,7,-4,2,-6,1,1,1,6,3,9,6,3,5,0,7,-1,10,-3,12)
        b.l(rim,-8,10,-5,8,-3,9,-4,12)
        b.l(deep,0,16,3,16)
    if young:
        b.p(hair,-10,8,-8,3,-3,0,6,1,10,4,11,10,6,6,2,9,-2,13,-4,20,-10,23,-8,16)
        b.p(mid,-10,8,-5,2,4,2,8,4,3,4,-4,10,-6,15,-6,9)
        b.l(rim,-8,7,-6,5,-4,5,-2,4,1,4)
        b.l(rim,-4,17,-4,19)
    by=9 if fear else 11
    b.l(hair,-1,by,2,by-1,4,10,w=1 if young else 2)
    b.l(hair,7,10,9,by)
    for x in (0,7):
        w=4 if x==0 else 2
        if not shut:
            b.r('#ffefd9',x,12,w,3 if fear or young else 2)
            b.r(ink,x+w-2,12,2,3 if fear or young else 2)
            if young: b.r(mint,x+w-2,13,1,1)
        b.l(ink,x-1,12 if not shut else 14,x+w-1,12)
    if doc:
        b.l('#29233c',-5,11,5,11,5,14,4,15,0,15,-1,12)
        b.l('#29233c',5,12,10,11,10,14,8,15,7,14,7,12)
        b.l('#a7edf2',0,13,1,12)
        b.l('#a7edf2',7,13,8,12)
    b.l(deep,3,18,6,18)
    if fear or mood in ('phone','laugh'):
        b.r('#532637',4,17,3,3 if fear else 2)
        b.l('#fff1cf',4,17,6,17)
    if fear: b.l('#fbdfa9',-2,16,-2,17)

def helmet(b,elite,gun,alert):
    lens,shine = (red,'#ffe5ad') if alert else ('#298eaa',mint)
    edge = gold if gun else red if elite else '#6cacc7'
    b.p(ink,-10,17,-12,9,-9,3,-3,0,6,1,10,5,11,11,9,15,8,21,3,23,-5,21)
    b.p(navy[2],-10,13,-10,7,-6,2,4,1,9,5,9,9,-5,11)
    b.p(steel[2],-8,7,-5,3,3,2,7,4,1,4,-3,7)
    b.l(steel[3],-6,4,-3,2,3,2)
    b.p(navy[1],-11,9,-6,7,6,7,10,9,1,10,-7,15)
    b.p(shade,-2,13,8,12,9,16,7,21,3,21,-3,17)
    b.p(skin,3,14,8,14,9,16,6,16,7,19,4,20)
    b.p(ink,-6,10,11,8,10,14,2,16,-5,13)
    b.p(lens,-3,11,9,10,8,13,2,14)
    b.l(shine,1,12,8,11)
    b.r('#fff7de',6,11,2,1)
    if not elite:
        b.p(navy[1],-4,7,9,6,14,8,4,9,-4,9)
        b.l(edge,0,7,9,6,13,8)
        b.l(ink,4,18,7,18)
    if gun:
        b.l(ink,-10,10,-12,-1,w=2)
        b.r(gold,-12,-1,2,3)
        b.r(steel[2],3,7,6,6)
        b.r(ink,4,8,6,5)
        b.r(shine,5,9,4,2)
        b.l(ink,-6,16,-3,20,4,19,w=2)
    if elite:
        b.p(steel[1],-12,12,-12,5,-8,1,4,0,10,3,12,8,-2,10,-6,14)
        b.p(steel[2],-10,7,-7,2,4,1,9,4,-1,5,-5,8)
        b.l(white[2],-8,4,-6,2,3,1)
        b.l(edge,-3,8,0,6,10,5,w=2)
        b.p(navy[1],-4,15,4,17,10,14,9,21,5,23,-3,20)
        b.l(steel[2],-4,15,4,17,9,15,8,20)
        for i in range(3): b.l(ink,i*3,18,i*3+1,21)
    b.p(ink,-11,12,-6,9,-3,12,-4,18,-9,18)
    b.r(steel[1],-9,12,5,5)
    b.r(edge,-8,12,2,3)

def cel(who,pose,t,i):
    pose,_,angle=pose.partition('@')
    aim=math.radians(int(angle or '0'))
    im = canvas(W,H)
    b = Pen(im,X,Y)
    doc,chief,worker = who=='doctor',who=='chief',who=='researcher'
    guard = not (doc or chief or worker)
    elite, gun = who=='guardElite',who=='guardRanged'
    alert = pose in ('wind','strike','fire','aim')
    pal = navy if guard else suit if chief else white
    d,m,c,h = pal
    accent = red if elite else gold if gun else mint
    run = pose in ('run','escape')
    walk = run or pose in ('walk','backAway')
    scared = pose in ('startled','turn','cornered','backAway','grabbed')
    fold = pose in ('hit','knock','fall','dead')
    slump = pose in ('snap','limp')
    phase = t*pi*2
    stride = sin(phase)*(-1 if pose=='backAway' else 1) if walk else 0
    squash = {'land':(13,16,9,3)[i] if i<4 else 0,'drop':6,'turn':3,'knock':6,'aim':3,
              'strike':7,'fire':4,'hit':3,'cornered':3}.get(pose,0)
    if walk: squash += round(abs(stride)*3)
    if pose=='wind': squash += round(t*4)
    if pose=='recover': squash += round(6*(1-t))
    if pose=='idle' or pose=='phone' or pose=='listen': squash += round((1-cos(phase))*.6)
    if pose=='laugh': squash -= i%2*2
    if pose=='grabbed' or slump: squash = -1
    hip = -40 - 3*elite + squash
    lean = (6 if run else 1) + (-4 if scared else 0)
    if pose in ('grabbed','snap','limp'): lean = 0
    if pose=='wind': lean = -round(6*t)
    if pose=='strike': lean = 7
    if pose=='recover': lean = round(7*(1-t))
    if pose=='fire': lean = -3+i
    if pose=='aim': lean = 3
    if pose in ('hit','knock'): lean = -7+i
    if pose=='land': lean = round(9*(1-t))
    if pose=='turn': lean = -4+round(t*6)
    sy = hip-24-3*elite
    a = b.at(lean,sy)
    # Far then near. Opposed contacts and lifted trailing foot; the planted sole stays on row -1.
    for sign in (1,-1):
        far = sign==1
        x = sign*(7+3*guard+2*elite)
        y = -5
        if walk:
            x = sign*round(3+stride*(15 if run else 11))
            y -= round(max(0,sign*cos(phase))*(13 if run else 6))
        if pose=='drop': x,y = (13,-16-i*2) if far else (-9,-6)
        if pose in ('strike','land','recover','aim','fire'): x += sign*6
        if pose=='turn': x = sign*5
        kx,ky = round((x+sign*4)/2+2+(y*-1-5)*.7+squash*.57),round((hip+y)/2)
        segment(b,(sign*4,hip),(kx,ky),6+elite,suit if not guard else navy,far)
        segment(b,(kx,ky),(x,y),5+elite,suit if not guard else navy,far,guard)
        if guard:
            b.p(ink,kx-3,ky-5,kx+6,ky-6,kx+6,ky+1,kx+2,ky+5,kx-4,ky+1)
            b.p(steel[1],kx-2,ky-4,kx+5,ky-4,kx+4,ky+1,kx+1,ky+3,kx-2,ky)
            b.l(steel[2],kx-1,ky-3,kx+4,ky-3,kx+4,ky)
        b.p(ink,x-5,y-3,x+3,y-2,x+9,y+1,x+9,y+4,x-5,y+4)
        b.p(navy[1],x-4,y-3,x+1,y-3,x+7,y+1,x+1,y+2,x-4,y+1)
        b.l(steel[2],x+2,y-1,x+6,y,x+7,y+1)
        b.l(steel[1],x-4,y+3,x+8,y+3)
    # Elbows and wrists in shoulder space.
    farArm = ((13,14),(12,29))
    nearArm = ((-11,15),(-8,30))
    if walk:
        nearArm = ((-9+round(11*stride),13),(-4+round(14*stride),19 if run else 26))
        farArm = ((8-round(11*stride),13),(13-round(14*stride),18 if run else 25))
    if pose in ('phone','laugh','listen','startled'):
        nearArm = ((4,8),(-4,-9)) if not scared else ((8,12),(15,-3))
        farArm = ((13,14),(21,10+i*2)) if pose=='phone' else ((14,12),(6,18))
    elif scared:
        farArm = ((12,11),(17,-2))
        nearArm = ((-13,11),(-1,5)) if not worker else ((-9,14),(9,11))
    if pose=='grabbed':
        farArm = ((12,16),(17,9+i%2))
        nearArm = ((-14,13),(-4,6-i%2))
    if fold or pose in ('drop','land'):
        nearArm,farArm = ((-19,10),(-20,24)),((19,9),(25,2))
    if pose in ('dead','fall'):
        nearArm,farArm = ((-5,13),(4,27)),((11,14),(9,28))
    if worker and not run:
        nearArm = ((-9,16),(10,15))
    if gun and not fold:
        up = pose in ('aim','fire') or (pose=='recover' and t<.5)
        ox = -4+i if pose=='fire' else 0
        oy = -12 if up else 9
        if pose=='aim': oy += round(15*(1-t)**3)
        # The barrel passes through the actual projectile origin (+14,-73).
        if pose in ('aim','fire'):
            aim*=min(1,t*2) if pose=='aim' else 1
            ox += 14-lean-11
        def grip(u,v):
            return round(ox+11+cos(aim)*(u-11)-sin(aim)*v),round(oy+cos(aim)*v+sin(aim)*(u-11))
        nearArm,farArm = ((-8,8),grip(7,5)),((16,10),grip(21,4))
    elif guard and not fold:
        ang = 1.08
        if not walk: nearArm = ((-9,15),(8,14))
        else: nearArm = ((-10+round(4*stride),14),(7+round(4*stride),10))
        if pose=='wind':
            nearArm = ((-16,12-round(t*19)),(7-round(18*t),11-round(t*29)))
            ang = 1.1+1.6*t
            farArm = ((17,9),(24,3))
        if pose=='strike':
            nearArm = ((4,4),(19,(-8,4,12)[i]))
            ang = (.62,.04,-.56)[i]
        if pose=='recover':
            nearArm = ((4-round(13*t),10),(19-round(11*t),15))
            ang = -.55+1.63*t
        if pose=='drop': nearArm,ang = ((-17,8),(-24,15)),2.2
        if pose=='land': nearArm,ang = ((-12,11),(6,19)),.33
    def arm(far):
        elbow,hand = farArm if far else nearArm
        shoulder = ((8 if far else -8)*(1+.3*elite),2)
        segment(a,shoulder,elbow,5+elite,pal,far)
        segment(a,elbow,hand,4+elite,pal,far,elite)
        u,v = hand
        glove = guard or worker
        a.p(ink,u-3,v-3,u+2,v-4,u+4,v,u+2,v+4,u-3,v+3)
        a.r(navy[1] if glove else shade,u-2,v-2,5,5)
        a.r(steel[2] if glove else light,u,v-2,3,3)
        if not far and guard:
            x,y = shoulder
            j = a.at(x,y)
            if elite:
                j.p(ink,-12,-1,-6,-10,4,-10,9,-5,8,6,1,13,-11,10)
                j.p(steel[1],-10,0,-5,-8,3,-8,7,-4,6,5,1,10,-9,8)
                j.p(steel[2],-9,0,-4,-8,3,-8,6,-4,-2,-3,-5,1)
                j.l(steel[3],-8,-2,-4,-8,2,-8,5,-5)
                j.l(red,-9,6,0,8,6,3,w=2)
            else:
                j.p(navy[2],-6,1,-4,-5,2,-5,5,-1,3,5,-3,7)
                j.l(steel[2],-6,0,-4,-5,1,-5,4,-2)
            badge(j,-4,-2,white[2] if elite else accent)
    arm(True)
    # Jacket opening, lapels, vest webbing and independent coat tails.
    width = 10 + guard + elite*3 - worker
    off = -lean
    hem = 29 if chief or guard else 41
    a.p(ink,-width,-1,-4,-5,7,-4,width+2,1,width,13,width+off,hem,off-width-3,hem,-width+1+off,18)
    a.p(m,1,-3,width,0,width-1,13,width-1+off,hem-1,off-width-1,hem-1,-width+1,0)
    a.p(c,-width+2,0,0,-3,width,1,width-2,12,off+width-2,hem-3,off+1,hem-4,-4,12,-6,4)
    a.p(shade,-4,-8,5,-7,5,2,2,4,-3,0)
    if guard:
        a.p(ink,-9,-2,8,-4,width+2,1,width,17,off+7,22,off-9,20)
        a.p(steel[1],-7,0,9,-2,width,2,width-2,13,off+4,19,off-6,17)
        a.p(navy[1],-6,2,9,0,width-1,6,off+6,13,off-4,12)
        a.l(steel[2],-6,0,8,-2,width,1)
        if elite:
            for k in range(3):
                a.p(steel[1+k%2],-4,4+k*5,14,1+k*5,12,5+k*5,4,9+k*5,-5,7+k*5)
                a.l(steel[3],1,4+k*5,13,2+k*5)
        a.r(accent,4,4,6,2)
        a.r(ink,off-11,20,23,5)
        a.r(steel[2],off+2,21,5,3)
        for n in range(3 if gun else 2):
            u = off-11+5*n
            a.r(ink,u,16,5,10)
            a.r(steel[1],u,17,4,7)
            a.r(steel[2],u,17,4,2)
        if gun:
            a.l(steel[2],-8,-2,off+8,19,w=2)
            a.r(gold,off+6,14,3,3)
    else:
        a.p(white[2],-4,-2,3,1,8,-2,off+5,20)
        a.p('#8d3540' if chief else '#216171',2,1,5,1,off+6,15,off+4,19,off+2,15)
        a.p(h,-5,-3,-7,4,-3,5,-5,7,4+off,19,0,2)
        a.l(d,-6,0,-7,4,-3,5,-5,7,4+off,19,4+off,hem-2)
        a.p(h,7,-3,10,3,7,5,9,6,off+5,17)
        a.l(h,off-6,20,off-9,hem-3,off,hem-3)
        a.l(d,off+3,21,off+3,22)
        a.r(gold if chief else '#467585',-3,7,2,2)
        a.l(h,6,9,10,9)
        if pose in ('grabbed','snap','limp'):
            a.p(d,5,1,10,-5,14,-4,9,7)
            a.p(h,5,6,10,-4,13,-4,10,1)
            a.l(m,10,0,12,5,8,8)
        if worker:
            a.l('#317080',-6,-1,0,14,7,0)
            a.r('#2b5261',-3,13,7,8)
            a.r(mint,-2,14,5,4)
            a.r(white[2],-2,19,4,1)
            if not run:
                a.p(ink,7,17,14,4,23,5,17,19)
                a.p(steel[2],9,16,15,5,21,6,16,17)
                a.l(mint,16,7,19,7)
    head = canvas(40,40)
    hb = Pen(head,19,8)
    if guard: helmet(hb,elite,gun,alert)
    else: face(hb,who,pose,pose in ('idle','listen') and i==3)
    tilt = 0
    if pose=='listen': tilt = -i*3
    if pose=='laugh': tilt = 8+i%2*6
    if slump: tilt = -(48 if pose=='limp' else i*16)
    if fold or scared: tilt = 12
    if run or pose=='land': tilt = -9

    if tilt: head = head.rotate(tilt,center=(19,28))
    im.alpha_composite(head,(round(X+lean-18+run*2),Y+sy-34+2*slump))
    if guard and not fold:
        if gun:
            weapon=canvas(56,56)
            q=Pen(weapon,17,28)
            q.p(ink,-5,0,1,-3,16,-3,19,-5,24,-5,24,-2,32,-2,32,2,18,3,16,11,11,10,11,4,-5,5)
            q.r(steel[1],-3,0,25,3)
            q.r(steel[2],2,-2,17,2)
            q.r(steel[2],12,4,3,5)
            q.r(accent,19,-4,4,2)
            q.r(steel[2],29,-2,2,4)
            q.r(red if alert else mint,31,-1,2,2)
            im.alpha_composite(weapon.rotate(-math.degrees(aim)), (a.x+ox-17,a.y+oy-28))
        else:
            u,v=nearArm[1]
            length=40 if elite else 33
            end=(u+cos(ang)*length,v-sin(ang)*length)
            a.link((u,v),end,(-2,-.17,2,-.17,2,.27,3,.28,3,1,-3,1,-3,.27,-2,.27),ink)
            a.link((u,v),end,(-1,.24,2,.24,2,.98,-1,.98),steel[2])
            a.link((u,v),end,(0,.32,1,.32,1,.93,0,.93),'#fff2b4' if alert else steel[3])
            for k in (.27,.84):
                a.link((u,v),end,(-2,k,2,k,2,k+.08,-2,k+.08),red if alert else accent)
    if doc and pose in ('phone','listen','laugh','startled'):
        u,v=nearArm[1]
        a.p(ink,u-3,v-8,u+1,v-9,u+3,v+4,u-1,v+5)
        a.l(mint,u-2,v-7,u-2,v-3)
    arm(False)
    if doc and pose in ('phone','listen','laugh','startled'):
        a.r('#14202f',u-4,v-9,5,8)
        a.r('#5be3d5',u-3,v-8,2,3)
        a.l('#526081',u-4,v-9,u,v-9)
        a.l(light,u-2,v,u+1,v-1)
    if pose=='turn' and i==0: im=im.transpose(0)
    im = outline(im)
    im.paste((0,0,0,0), (0,Y,W,H))
    if pose in ('fall','dead'):
        k=1 if pose=='dead' else t
        im=im.rotate(88*k,center=(X,Y-39))
        box=im.getbbox()
        shifted=canvas(W,H)
        shifted.alpha_composite(im,(0,Y-box[3]))
        im=shifted
    return im

def build(who):
    clips,images={},[]
    def clip(key,durations,loop=False):
        ids=[]
        for i,_ in enumerate(durations):
            t=i/(len(durations) if loop else max(1,len(durations)-1))
            ids.append(len(images))
            images.append(cel(who,key,t,i))
        clips[key]=dict(frames=ids,ticks=durations,loop=loop)
    clip('idle',[18,16,24,4,18,16],True)
    if who=='doctor':
        clip('phone',[12,11,16,9],True)
        clip('listen',[24,16,24,4],True)
        clip('laugh',[5]*4,True)
        clip('startled',[4,7,8])
        clip('turn',[3,4,8])
    elif who=='chief':
        clip('backAway',[6]*8,True)
        clip('cornered',[7,9,8],True)
        clip('grabbed',[6,8,7,6],True)
        clip('snap',[3,3,4,17])
        clip('limp',[33])
    else:
        clip('walk',[7]*8,True)
        clip('run',[4]*8,True)
        if who=='researcher':
            clip('startled',[5,7,7])
            clip('escape',[4]*8,True)
        else:
            clip('turn',[3,3,3])
            clip('drop',[8,6,6])
            clip('land',[2,3,4,3])
            clip('knock',[3,5,6])
            if who=='guardRanged':
                for suffix in ('','@-60','@-30','@30','@60'):
                    clip('aim'+suffix,[6,8,9,9,14])
                    clip('fire'+suffix,[1,2,3,3])
                clip('recover',[7,7,8,10])
            else:
                elite=who=='guardElite'
                clip('wind',[5,5,5,5,6] if elite else [7,6,7,6,8])
                clip('strike',[2,2,2])
                clip('recover',[4,5,6,7] if elite else [6,7,8,9])
    if who!='researcher':
        clip('hit',[3,3,4])
        clip('fall',[3]*9 if who=='chief' else [2]*6)
        clip('dead',[1])
    return dict(**pack(who,images,8),anchor=[X,Y],mirror='feet',clips=clips)

if __name__=='__main__':
    manifest={who:build(who) for who in ['doctor','researcher','guard','guardRanged','guardElite','chief']}
    (OUT/'people.json').write_text(json.dumps(manifest,indent=2)+'\n')
