"""Generate a wraparound district of luminous towers. All shapes are drawn here."""
from PIL import Image,ImageDraw,ImageFont
import os,math,random
import numpy as np, cv2 as cv
os.chdir(os.path.dirname(os.path.abspath(__file__)))
random.seed(732)
rng=np.random.default_rng(25)
uniform=random.uniform
choice=random.choice
ri=random.randint
r=random.random
cv.setNumThreads(3)
W,H=4096,1424
mid=1120
pad=380
def times(c,a):return tuple(min(255,int(v*a)) for v in c)
def plus(a,b):return tuple(min(255,int(x+y)) for x,y in zip(a,b))
def mix(a,b,t):return tuple(int(x+(y-x)*t) for x,y in zip(a,b))
neons=[(46,226,255),(79,127,255),(0,142,255),(200,246,255),(244,30,152),(255,20,95),(127,85,255),(255,141,95)]
blu=(88,174,255)
pink=(255,50,152)
w=W+2*pad
canvas=Image.new('RGB',(w,H))
ctx=ImageDraw.Draw(canvas)
mask=Image.new('L',(w,H))
mc=ImageDraw.Draw(mask)
def rect(x,y,x2,y2,color,body=False):
    if y2<y:y2,y=y,y2
    if x2<x:x2,x=x,x2
    ctx.rectangle((x,y,x2,y2),color)
    if body:mc.rectangle((x,y,x2,y2),255)
def ln(x,y,x2,y2,c,width=1):
    ctx.line((x,y,x2,y2),c,width)
def poly(points,c,body=False):
    ctx.polygon(points,c)
    if body:mc.polygon(points,255)
fonts={}
for i in range(10,115,4):
    f=ImageFont.truetype(os.getenv('NEON_HAN_FONT') or os.path.join(os.getenv('WINDIR',''), 'Fonts', 'NotoSansSC-VF.ttf'),i)
    f.set_variation_by_axes([900])
    fonts[i]=f
labels=['极夜','星港','航道','霓虹','零界','燃','赛道','光速','时空','极速','未来','电能','风驰','飞行','超频','雷霆','都市','明日','引擎','云城','速度','上升','流星','加速','光年']
def banner(x,y,b,h,c):
    fc=times(c,1.5)
    bg=times(c,.23)
    rect(x,y,x+b,y+h,bg,True)
    rect(x+1,y+1,x+b-1,y+h-1,c)
    rect(x+2,y+3,x+b-3,y+h-3,bg)
    if r()<.75 and b>=14:
        label=choice(labels)
        font=fonts[min(114,max(10,int((min(b,h/len(label))*.83-10)//4*4+10)))]
        for i,ch in enumerate(label):
            ctx.text((x+b*.48,y+(i+.5)*h/len(label)),ch,fill=fc,font=font,anchor='mm',stroke_width=0)
    else:
        for k in range(4):
            yc=y+(k+.48)*h/4
            poly([(x+b*.2,yc),(x+b*.5,yc-b*.3),(x+b*.8,yc),(x+b*.8,yc+b*.17),(x+b*.5,yc-b*.13),(x+b*.2,yc+b*.17)],fc)
def windows(X,Y,B,h,c,s,depth):
    bw=ri(2,5)*s
    ysep=max(2,ri(4,8)*s)
    win_h=ri(1,3)*s
    pane=uniform(.26,.84)
    light=times(choice([(140,219,255),(235,253,255),c,c,(131,145,255),(255,139,110)]),uniform(.55,1.05))
    for j,y in enumerate(np.arange(Y,Y+h,ysep)):
        if r()<.27: continue
        wide=r()<.18
        col=times(light,uniform(.29,.99))
        if wide and r()<.33:
            rect(X+1,y,X+B-2,y+win_h,times(col,.55))
            continue
        for x in np.arange(X+1,X+B-bw,bw):
            if r()<pane:rect(x,y,x+bw*(.81 if wide else .46),y+win_h,times(col,uniform(.28,1)))
def tower(x,y,b,c,shade,layer,hero=False):
    # two lit façades and structural details
    taper=r()<.24
    side=round(b*uniform(.13,.43))
    base=H+5
    core=times(shade,uniform(.74,1.16))
    rim=times(core,uniform(1.1,1.62))
    if taper:
        dy=int(b*uniform(.2,1.3))
        poly([(x,y+dy),(x+b,y),(x+b,y+dy+2),(x,y+dy+2)],core,True)
        ln(x,y+dy,x+b,y,c,3 if hero else 1)
        y+=dy
    if not taper:
        for i in range(ri(1,4)):
            u=x+r()*b*.7
            rect(u,y-b*r()*.37,u+r()*b*.24,y+3,times(core,.82),True)
        if r()<.73:
            u=x+int(b*uniform(.15,.8))
            top=y-b*uniform(.4,1.7)
            rect(u-1,top,u+1,y,core,True)
            rect(u-b*.03,top+(y-top)*.45,u+b*.03,y,core,True)
            rect(u-1,top-1,u+1,top+1,choice([(255,79,95),c]),True)
            if hero:
                rect(u-3,top+(y-top)*.3,u+2,y-b*.22,times(c,.27))
                ln(u,top,u,y,times(c,1.3),2)
    rect(x,y,x+b,base,core,True)
    rect(x+side,y,x+b,base,rim)
    if layer==0:return
    if layer==1:
        if r()<.67:ln(x+1,y,x+1,y+ri(1,16)*5,c)
        for j in range(ri(5,17)):
            u=x+uniform(.1,.88)*b
            v=y+uniform(.1,.9)*(mid+18-y)
            rect(u,v,u+2,v+2,times(c,r()))
        return
    s=max(.55,b/99)
    if b>116:s*=.77
    floor=ri(5,11)*s
    windows(x+side,y+5,b-side,H-y,c,s,layer)
    windows(x,y+2,side,H-y,times(c,.58),s,layer)
    if layer>=3:
        if r()<.54:
            for x0 in np.arange(x+side,x+b,4*s):
                ln(x0,y,x0,base,core,max(1,int(s)))
        height=b*uniform(.3,1.25)
        for i,y0 in enumerate(np.arange(y+3,H,height)):
            stripH=ri(2,6)*s
            rect(x,y0,x+b,y0+stripH,core)
            if r()<.42:rect(x+side,y0,x+b-2,y0+s,times(c,uniform(.2,1.1)))
            if r()<.26 and b>46:
                rect(x+side+2,y0+stripH,x+b-3,y0+stripH*2,times(c,.68))
            if r()<.5:
                rect(x-2,y0,x+side+1,y0+stripH+1,times(core,.68),True)
    for j in range(ri(1,4)):
        xx=x+choice([0,b,side,side+4,b-6])
        yy=y+ri(0,4)*s
        ln(xx,yy,xx,y+uniform(.21,1)*(base-y),times(c,uniform(.4,1.29)),max(1,round(s*uniform(.6,2.1))))
    if r()<.77 or hero:
        rect(x,y+1,x+b,y+max(1,s*3),c)
        if hero:rect(x+side,y+4,x+b,y+6,plus(c,(32,38,40)))
    if b>52 and (r()<.57 or hero):
        bh=b*uniform(.32,.72)
        banner(x+side+3,y+b*uniform(.21,1.62),bh,bh*uniform(2.23,3.65),choice([pink,blu,c,neons[0]]))
    if layer>=3 and r()<.73:
        for j in range(ri(2,6)):
            v=y+(base-y)*r()
            u=x+b*r()
            ln(u,v,u+ri(5,18),v,choice([c,blu,(243,104,120)]),1)
def atm(fog,amount):
    global canvas,ctx
    lay=Image.new('RGB',(w,H),fog)
    canvas=Image.blend(canvas,lay,amount)
    ctx=ImageDraw.Draw(canvas)
# Far horizon and successively darker towers
for layer,sz,sy in [(0,26,144),(1,21,198),(2,47,266),(3,68,337)]:
    x=0
    while x<w:
        b=int(sz*uniform(.52,1.56))
        center=(x-pad)/W
        phase=math.sin((center-.5)*math.pi*3.1)**2
        height=sy*uniform(.36,.98)*(.54+phase*.66)
        if r()<.12:height*=uniform(1.25,1.65)
        y=mid+14-int(height)+layer*36
        if layer<2:y-=45
        tower(x,y,b,choice(neons),(15,20,55) if layer<3 else (11,12,37),layer)
        x+=b*uniform(.74,1.15)
    atm([(77,74,211),(47,46,144),(30,31,114),(27,26,111)][layer],[.88,.48,.32,.025][layer])
for x,h,b,j in [(72,437,78,1),(314,574,125,2),(466,365,69,4),(692,404,62,0),(793,595,111,6),(876,754,105,4),(1012,511,73,0),(1166,664,91,0),(1280,438,65,5),(1424,484,94,5),(1498,617,86,6),(1612,368,69,4),(1720,319,40,0),(1801,386,55,0),(1938,269,34,5),(2090,211,48,3),(2167,262,44,4),(2282,417,69,0),(2360,613,88,0),(2476,724,93,1),(2562,417,88,4),(2636,495,54,6),(2778,805,123,1),(2866,354,82,3),(3021,732,62,5),(3254,574,122,6),(3530,630,90,4),(3623,644,80,3),(3921,538,86,0)]:
    tower(x+pad,mid+130-h,b,neons[j],(10,13,41),4,True)
# Short foreground blocks and rooftop silhouettes.
for j in range(75):
    tower(ri(0,w-62),mid+ri(-51,147),ri(34,130),choice(neons),(6,12,32),3)
a=np.asarray(canvas).astype(np.float32)/255
m=np.asarray(mask).astype(np.float32)/255
Y,X=np.mgrid[:H,:w].astype(np.float32)
# Soft pools of haze in the streets and around signs
for xx,yy,radius,c in [(890,981,350,6),(1520,915,352,5),(1800,1130,274,2),(2200,1005,249,4),(2500,913,434,2),(3060,874,357,4),(3500,1010,318,1),(378,1030,277,2)]:
    glow=np.exp(-((X-pad-xx)**2+(Y-yy)**2)/(radius**2))
    a+=glow[:,:,None]*np.array(neons[c],np.float32)*.00068
a*=m[:,:,None]
def blur(a,s):
    if s>5:
        small=cv.resize(a,(w//5,H//5),interpolation=cv.INTER_AREA)
        return cv.resize(cv.GaussianBlur(small,(0,0),s/5),(w,H))
    return cv.GaussianBlur(a,(0,0),s)
hot=np.clip(a-.23,0,1.2)
a=a+blur(hot,1.8)*.88+blur(hot,6)*.8+blur(hot,19)*.91+blur(hot,55)*.61
m+=np.minimum(1-m,blur(m,5)*.19)
a+=np.array([.039,.062,.165],np.float32)*np.exp(-((Y-mid)*.0068)**2)[:,:,None]*m[:,:,None]
# seamless overlap
a=np.concatenate((a,m[:,:,None]),axis=2)
t=np.linspace(0,1,2*pad)[None,:,None]
seam=a[:,:pad*2]*t+a[:,W:]*(1-t)
a[:,:pad*2]=seam
a[:,W:]=seam
a=a[:,pad:pad+W]
out=Image.fromarray(np.uint8(np.clip(a,0,1)*255))
out.save('../assets/city.webp',quality=89,method=5)
prev=Image.new('RGB',out.size,'#543ca3')
prev.paste(out,mask=out.getchannel(3))
prev.resize((2048,H//2)).save('city_ref.jpg',quality=94)
