import numpy as np, cv2 as cv, os, math
from PIL import Image
from scipy.ndimage import gaussian_filter as gf
os.chdir(os.path.dirname(os.path.abspath(__file__)))
rng=np.random.default_rng(14408)
r=rng.random
cv.setNumThreads(3)
W,H=4096,800
def noise(size,w,h,wrap=True):
    nx,ny=size if type(size)==tuple else (size,size)
    m=rng.standard_normal((max(2,int(h/ny)),max(2,int(w/nx))),dtype=np.float32)
    if wrap:
        return cv.resize(np.pad(m,2,'wrap'),(w+4*nx,h+4*ny),interpolation=cv.INTER_CUBIC)[2*ny:-2*ny,2*nx:-2*nx]
    return cv.resize(m,(w,h),interpolation=cv.INTER_CUBIC)
def clip(a):return np.minimum(1,np.maximum(0,a))
def smooth(a,b,v):
    v=clip((v-a)/(b-a))
    return v*v*(3-2*v)
def write(fn,a,**kw): Image.fromarray((clip(a)*255+.5).astype(np.uint8)).save(fn,**kw)
def clouds():
    w,h=W,H
    y,x=np.mgrid[:h,:w].astype(np.float32)
    T=h-62-y
    distort=lambda:sum(noise(k,w,h)*s for k,s in [(46,6),(15,3.7),(7,1.65),(4,.9),(2,.52),(1,.26)])
    X,Y=x+distort(),y+distort()
    detail=distort()
    def warp(field,amt=1):
        return cv.remap(field,x+(X-x)*amt,y+(Y-y)*amt,cv.INTER_LINEAR,borderMode=cv.BORDER_WRAP)
    cover=np.zeros_like(T)
    light=np.zeros_like(T)
    for layer in range(3):
        z=np.zeros_like(T)-1
        def sphere(cx,cy,rx,ry,dz):
            for ox in (0,-w,w):
                px=cx+ox
                if px+rx<0 or px-rx>w:continue
                I=np.s_[max(0,int(cy-ry)):max(0,int(cy+ry+1)),max(0,int(px-rx)):max(0,int(px+rx+1))]
                d=1-((x[I]-px)/rx)**2-((y[I]-cy)/ry)**2
                val=np.where(d>0,np.sqrt(np.maximum(0,d))*ry+dz,-1)
                np.maximum(z[I],val,out=z[I])
        for j in range([90,26,10][layer]):
            cx=r()*w if layer!=2 else j*406+58+float(r()*145)
            a=[16+45*r(),34+125*r(),55+r()*242][layer]
            if layer==2 and j in (0,4,7):a=378 if j==4 else 308
            if layer==2 and j in (2,5,8):a=72
            cy=h-62-a*.21-[2,8,30][layer]
            for i in range(22):
                u=(r()*2-1)
                ra=(.06+r()*.27)*a
                px=cx+a*u*1.3
                py=cy-a*((1-abs(u))**1.8*.79*r()**.47+.02*r())
                dz=(.26-abs(u)*.12)*a*r()
                sphere(px,py,ra*1.45,ra,dz)
                for k in range(10):
                    v=(r()-.5)*math.pi*1.62
                    rr=ra*(.12+r()*.45)
                    sphere(px+math.sin(v)*ra*1.17,py-math.cos(v)*ra*.94,rr*1.25,rr,dz+ra*r()*.75)
        S=warp(z,.43+layer*.32)
        A=clip(S*.37)*smooth(-10+layer*20,12+layer*28,T+detail*.38)
        base=gf(np.maximum(S,0),1.8)
        sn=(np.roll(base,2,0)-np.roll(base,-2,0))*.25
        se=(np.roll(base,2,1)-np.roll(base,-2,1))*.25
        l=(sn+se*.43+.5)/np.sqrt(1.2+sn*sn+se*se)
        soft=gf(A,4.2)
        shadow=gf(np.roll(soft,(19+layer*8,6+layer*5),(0,1)),11)
        L=clip(.27+.2*l+.37*smooth(.03,.72,l)-shadow*.23+(.45+.15*layer)*(1-shadow)+.25*clip(T/(55+110*layer))+.18*(1-soft)+detail*.006)
        L=gf(L,1.15)
        L=clip(.38*L+.17*smooth(.22,.33,L)+.19*smooth(.41,.5,L)+.26*smooth(.63,.79,L))
        L=.10+L*.9
        if layer==0:L=.48+.52*L
        A=gf(A,1.0 if layer<2 else .65)
        light=light*(1-A)+L*A
        cover=cover+(1-cover)*A
    streaks=sum(noise((s*6,s),w,h)*s**.42 for s in [36,16,6,3,1])/9
    wisps=smooth(.5,2,cv.remap(streaks,x,y+np.sin(x*math.pi/512)*30+detail*.17,cv.INTER_LINEAR,borderMode=cv.BORDER_WRAP))*.42
    wisps*=smooth(100,280,T)*smooth(730,460,T)
    wisps+=np.exp(-np.abs(T-390-174*np.sin(x*math.pi/1024))**1.5/10)*smooth(.22,.94,np.cos(x*math.pi/512))*.6
    light+=wisps*(1-cover)
    cover+=wisps*(1-cover)
    write('../assets/clouds.webp',np.stack([cover,light,.75*light+.25*cover],axis=2),quality=91,method=5)
    c1=np.array([.69,.91,.995],np.float32)
    c2=np.array([.03,.42,.95],np.float32)
    sky=c1+(c2-c1)*smooth(-150,510,T)[:,:,None]
    dark=np.array([.57,.76,.99],np.float32)
    col=sky*(1-cover)[:,:,None]+dark*cover[:,:,None]+(1-dark)*light[:,:,None]
    write('sky_ref.jpg',cv.resize(col,(2048,400),interpolation=cv.INTER_AREA),quality=92)
def ground():
    n=1024
    g=lambda a:noise(a,n,n)
    A=sum(g(k)*s for k,s in [(128,.016),(64,.019),(32,.009),(12,.009),(6,.013),(2,.031),(1,.053)])
    A+=g((3,49))*.012+g((16,128))*.021+g((2,13))*.019+g((6,63))*.015
    A-=smooth(.84,1.7,g(2))*.094
    A+=smooth(1.1,1.9,g(2))*.16
    write('../assets/asphalt.webp',A+.515,quality=78,method=6)
    m=512
    g=lambda a:noise(a,m,m)
    A=sum(g(k)*s for k,s in [(128,.14),(64,.09),(32,.08),(16,.07),(8,.047),(4,.042),(2,.04),(1,.03)])
    write('../assets/noise.webp',A+.5,quality=88,method=6)
if __name__=='__main__':
    ground()
    clouds()
