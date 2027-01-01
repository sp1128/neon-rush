"""Procedural dusk ridgelines, a second coastal panorama and a canopy atlas."""
import math,random
from pathlib import Path
import numpy as np,cv2
from PIL import Image,ImageDraw,ImageFilter
A=Path(__file__).resolve().parent.parent/'assets'
rng=np.random.default_rng(79793)
r=random.Random(788)
W=4096;H=512
def wrap(count,smooth=True):
    a=rng.normal(size=(1,count)).astype('float32')
    return cv2.remap(a,np.linspace(0,count,W,endpoint=False,dtype='float32')[None],np.zeros((1,W),'float32'),cv2.INTER_CUBIC if smooth else cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)[0]
def fractal(n,amp=1):
    return sum(wrap(n*2**j)*amp/(2.11**j) for j in range(7))
def skyline(sea=False):
    im=Image.new('RGBA',(W,H))
    x=np.linspace(-math.pi,math.pi,W,endpoint=False)
    light=np.exp(-np.abs(x+.17)*1.57)
    waterline=369 if sea else 352
    def tint(c,t):return tuple(min(255,int(k*t)) for k in c)
    if sea:
        colors=[[92,159,188],[65,126,155],[46,103,131],[29,76,108]]
        peaks=[(.062,135),(-.24,110),(.38,167),(-.49,82),(-.84,117)]
    else:
        colors=[[178,105,130],[120,74,116],[71,53,93],[48,39,74]]
        peaks=[(.015,124),(-.057,171),(.22,146),(-.292,182),(-.463,132)]
    for layer in range(4):
        col=np.array(colors[layer])
        base=(41-layer*16+24*np.sin(x*(4+layer)+1+layer)) if sea else 113-layer*24+34*np.sin(x*(3+layer)+2.4)
        h=base+fractal(15+layer*5,20 if sea else 22)
        for k,amp in peaks:
            h+=(amp+13*layer)*np.maximum(0,1-np.abs(x/np.pi-(k+.14*layer))*(12 if sea else 9))**1.4*(.76**layer)
        h+=rng.normal(0,layer*.84+.36,W)
        y=np.clip(waterline-h,0,H).astype(int)
        front=Image.new('RGBA',im.size)
        d=ImageDraw.Draw(front)
        for j in range(W):
            if sea and y[j]>waterline:continue
            slope=sum((y[(j+q)%W]-y[j-q])/(2*q)*.25 for q in (3,6,13,25))
            lightness=.915-.149*np.tanh(slope)+.21*light[j]
            if sea:lightness+=.055
            c=tint(col,lightness)
            y1=int(y[j]);last=waterline+6 if sea else H
            d.line((j,y1,j,last),fill=(*c,255))
            if not sea and layer==0 and h[j]>201+10*math.sin(x[j]*42)+r.random()*11:
                length=(h[j]-190)*(.12+.28*np.clip(.2-slope,0,1))*(.58+.7*r.random())
                d.line((j,y1,j,y1+int(length)),fill=(*tint([246,157,149],lightness),255))
            if layer>1 and r.random()<.33:
                height=r.randint(2,7)
                d.polygon([(j-1,y1+2),(j,y1-height),(j+1,y1+2)],(*tint(col,lightness*.8),255))
        if layer>0:
            for j in range(300):
                m=r.randrange(20,W-20)
                if sea and y[m]>waterline:continue
                if layer==2 and r.random()<.117:
                    yh=int(y[m])-r.randint(18,54)
                    d.line((m,yh,m,y[m]+2),fill=(*tint(col,.7),255),width=2)
                    d.line((m-3,yh+13,m+3,yh+13),fill=(*col,255))
                    d.ellipse((m-1,yh-1,m+1,yh+1),fill=(255,221,199,255))
                wh=r.randint(6,28)
                floor=int(max(y[m],waterline-r.randint(0,43)))
                if sea:floor=waterline-1
                if r.random()>.34:continue
                for xx in range(m-wh//2,m+wh//2,3):
                    if sea:
                        hh=r.randint(3,72) if r.random()<.16 else r.randint(1,33)
                        d.rectangle([xx,floor-hh,xx+2,floor],fill=(*tint(col,1.17),255))
                        d.line((xx,floor-hh,xx,floor),fill=(104,212,223,255))
                    elif y[xx]<=floor:
                        for yy in range(r.randint(1,4)):
                            d.point((xx+r.choice([0,1]),floor-yy*2+r.randint(-10,10)),fill=r.choice([(255,161,75,255),(255,176,109,255),(108,200,255,255)]))
        im.alpha_composite(front)
        if layer<3:
            a=np.asarray(im).copy()
            f=.24*(np.exp(-np.abs(np.arange(H)-waterline+55-layer*15)/44))[:,None,None].astype('float32')
            a[:,:,:3]=a[:,:,:3]*(1-f)+np.array([182,212,253] if sea else [251,140,180])[None,None,:]*f
            im=Image.fromarray(a)
    if sea:
        d=ImageDraw.Draw(im);d.rectangle((0,waterline+1,W,H),fill=(37,126,156,255))
        for j in range(4200):
            x1=r.randrange(W);y1=r.randint(waterline+2,H-1)
            d.line((x1,y1,x1+r.randint(1,14),y1),fill=r.choice([(146,236,250,255),(41,185,201,255),(19,101,141,255)]))
    return im

def canopy(j):
    N=1024
    img=Image.new('RGBA',(N,N));d=ImageDraw.Draw(img)
    def pt(x,y):
        return (int(x*N),int(y*N))
    dark,mid,pale=[
        ((72,16,51),(217,33,52),(255,131,71)),
        ((79,21,43),(237,68,27),(255,182,52)),
        ((79,27,30),(248,127,28),(255,225,86)),
        ((41,10,49),(161,20,61),(247,78,71))
    ][j]
    def polygon(o,a,s,col):
        pp=[(1,0),(.35,.24),(.61,.71),(.012,.52),(-.26,.92),(-.46,.16),(-.84,.11),(-.55,-.27),(-.46,-.81),(.14,-.42),(.64,-.74),(.42,-.16)]
        co=math.cos(a)*s;si=math.sin(a)*s
        d.polygon([(o[0]+co*x-si*y,o[1]+si*x+co*y) for x,y in pp],col)
    def blend(a,b,u):
        return tuple(int(max(0,min(255,x+(y-x)*u))) for x,y in zip(a,b))
    nodes=[]
    def branch(o,end,w,level):
        a,b=pt(*o),pt(*end)
        f=level*.14
        col=blend((29,16,33),(67,28,45),f)
        if level>1 and (end[1]<.18 or end[1]>.51):return
        d.line((a,b),width=max(2,int(w*N)),fill=col)
        if w>.004:d.line((a[0]-int(w*N*.32),a[1],b[0]-int(w*N*.32),b[1]),width=int(w*N*.13)+1,fill=(132,62,54))
        if level>1:nodes.append((end[0],end[1],.046+.046*r.random()))
        if level==3:return
        for s in [-1,1,0]:
            ux=(end[0]-o[0])*.4+r.uniform(-.035,.035)
            uy=(end[1]-o[1])*.4+r.uniform(-.038,.008)
            tx=end[0]+ux+.117*s/(level+1);ty=end[1]+uy-r.uniform(.005,.055)
            branch(end,(max(.107,min(.89,tx)),max(.15+r.uniform(-.027,.027),min(.59,ty))),w*.52,level+1)
    d.polygon([pt(.44,1),pt(.489,.94),pt(.473,.71),pt(.52,.73),pt(.519,.94),pt(.547,1)],fill=(37,20,36))
    for i in range(8):
        o=(.5-.016*(i%3),.89-i*.046)
        end=(.51+(-1 if i%2 else 1)*r.uniform(.07,.27)*(1-i/17),o[1]-r.uniform(.13,.26))
        branch(o,end,.024-i*.0015,0)
    branch((.488,.79),(.472,.432),.034,0)
    m=[]
    for x,y,w in nodes:
        u=x-.49
        x=.49+u*(.88-.12*math.cos(y*13+j)+.057*math.sin(u*31+2*j))
        y+=.79*u*u+.032*math.cos(17*u+j)+.031*math.sin(28*x+3*j)+r.uniform(-.02,.024)
        if (x-.49)**2/.225+(y-.336)**2/.102>1.08+r.uniform(-.16,.09) or y>.589:continue
        if j%2 and y>.45 and x>.42 and x<.61:continue
        m.append((x,y,w*(.82+.13*math.sin(9*x+2*y))))
    nodes=sorted(m,key=lambda a:a[1],reverse=True)
    for layer in range(3):
        for x,y,radius in nodes:
            radius*=.94-.079*layer
            y-=layer*.012
            if y>.52 and layer==0:continue
            value=r.uniform(-.23,.16)+.39+.34*layer-y*.44+.16*x
            for k in range(53 if layer==0 else 31):
                theta=r.random()*math.tau
                rad=math.sqrt(r.random())
                dx,dy=math.cos(theta)*rad,math.sin(theta)*rad*.65
                o=pt(x+radius*dx,y+radius*dy)
                u=value+r.uniform(-.24,.19)-.4*dy
                if layer==0:u*=.42
                if layer==2 and dy>-.12:continue
                col=blend(dark,mid,max(.01,u)) if u<1 else blend(mid,pale,min(1.2,(u-1)*1.45))
                polygon(o,r.random()*math.tau,r.uniform(5,22)*(1-layer*.167),col)
    return img.resize((512,512),Image.Resampling.LANCZOS)
if __name__=='__main__':
    sky=Image.new('RGBA',(W,H*2))
    sky.paste(skyline(False),(0,0));sky.paste(skyline(True),(0,H))
    sky.save(A/'horizons.webp',quality=91,method=5)
    atlas=Image.new('RGBA',(1024,1024))
    for j in range(4):atlas.paste(canopy(j),(512*(j%2),512*(j//2)))
    atlas.save(A/'maples.webp',quality=90,method=5)
    stage=Image.new('RGB',(1380,938),(44,45,89))
    for im,y in [(atlas.resize((540,540)),361),(sky.resize((1380,345)),0)]:
        stage.paste(im,((1380-im.width)//2,y),im)
    stage.save('test/atlasart.jpg',quality=93)

