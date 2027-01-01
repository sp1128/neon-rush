import json,math,sys
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from scipy.optimize import minimize,LinearConstraint
from PIL import Image,ImageDraw,ImageFont
r=math.radians
def track(a): # a: [first, (theta,r,D) ...]
    A=[a[0]]
    for t,R,L in a[1:]:
        A.extend([[t,R],L])
    return A
def geometry(A,L=None):
    x=z=0;theta=0.0
    P=[];S=[];E=[];angles=[0];c=0
    for j,b in enumerate(A):
        if j%2==1:
            l=abs(r(b[0]))*b[1]
            R=math.copysign(b[1],b[0]);d=r(b[0])
        else:
            l=b if L is None else L[j//2]
            R=0;d=0
        n=max(2,round(l/1.75))
        ls=np.linspace(0,l,n,endpoint=False)
        a=theta
        if R:
            X=x+R*(math.cos(a)-np.cos(a+ls/R));Z=z+R*(np.sin(a+ls/R)-math.sin(a))
            x+=R*(math.cos(a)-math.cos(a+d));z+=R*(math.sin(a+d)-math.sin(a));theta+=d
            angles.append(theta)
        else:
            X=x+math.sin(a)*ls;Z=z+math.cos(a)*ls
            x+=math.sin(a)*l;z+=math.cos(a)*l
        P.extend(zip(X.tolist(),Z.tolist()));S.extend((c+ls).tolist());E.extend((j+ls/l).tolist())
        c+=l
    return np.array([x,z]),np.array(angles),np.array(P),np.array(S),np.array(E),c
def close(a,lock=[],mov={},stiff={}):
    A=track(a)
    p,an,*_=geometry(A)
    print('raw',p.round(1),round(math.degrees(an[-1]),3))
    assert abs(math.cos(an[-1])-1)<1e-6
    M=np.array([np.sin(an),np.cos(an)])
    y=np.asarray(A[::2],float)
    weights=np.array([stiff.get(j,1.) for j in range(len(y))])
    b=[mov.get(i,((f,f) if i in lock else (max(16.,f*.45),min(222.,f*1.61)))) for i,f in enumerate(y)]
    f=lambda d:np.dot((d-y)**2,weights)
    sol=minimize(f,y,jac=lambda d:2*(d-y)*weights,method='SLSQP',constraints=LinearConstraint(M,M@y-p,M@y-p),bounds=b,options=dict(maxiter=500,ftol=1e-8))
    print(sol.message, round(f(sol.x),3))
    A[::2]=[float(round(g,6)) for g in sol.x]
    return A
def report(A,key,show=True,annotate=True):
    p,an,P,S,E,c=geometry(A)
    print('end',p.round(5),'total length',round(c,2),'corners',len(an)-1)
    print(json.dumps(A,separators=(',',':')))
    print(' '.join('%d=%d°'%(2*j+1,round(math.degrees(f))) for j,f in enumerate(an[1:])))
    print(' '.join('%02d.%d'%(j,round(S[np.searchsorted(E,j)])) for j in range(len(A))))
    B=cKDTree(P)
    near=B.query_pairs(55,output_type='ndarray')
    L,H=near.T
    dg=np.abs(S[H]-S[L])
    I=np.minimum(dg,c-dg)>65
    L=L[I];H=H[I]
    ds=np.linalg.norm(P[H]-P[L],axis=1)
    order=np.argsort(ds)
    pairs=[]
    for i in order:
        v,w=S[L[i]],S[H[i]]
        if any(abs(g-v)<45 and abs(h-w)<45 for g,h in pairs):continue
        pairs.append((v,w))
        print('gap %5.1fm'%ds[i],'sections %5.2f x %5.2f'%(E[L[i]],E[H[i]]))
        if ds[i]>42 or len(pairs)>20:break
    low=P.min(axis=0);span=P.max(axis=0)-low
    s=min(1190/span[0],885/span[1]);w,h=np.ceil(s*span+95).astype(int)
    im=Image.new('RGB',(w,h),'#101329');g=ImageDraw.Draw(im)
    Q=[(int(45+x*s),int(h-45-z*s)) for x,z in P-low]
    for j in range(1,len(P)):
        t=int(E[j])
        col=(35+int(210*E[j]/len(A)),102,210) if t%2 else (79,190,186)
        g.line([Q[j-1],Q[j]],fill=col,width=max(3,round(18*s)))
    try:font=ImageFont.truetype('arialbd.ttf',17)
    except OSError:font=ImageFont.load_default()
    for j,v in enumerate(E):
        if j and int(v*2)==int(E[j-1]*2):continue
        if v%1<.5:continue
        g.text(Q[j],str(int(v)),font=font,fill='#ffffff' if int(v)%2 else '#64ffcf',anchor='mm',stroke_width=2,stroke_fill='#000000')
    x,y=Q[0];g.ellipse((x-9,y-9,x+9,y+9),fill='#ffff00')
    im.save('test/geo'+key+'.png')
    Path('test/geo'+key+'.json').write_text(json.dumps(A,separators=(',',':')))
if __name__=='__main__':
    a=[116,(61,39,66),(-142,30,93),(161,28,64),(-137,30,24),(150,25,111),(-181,26,82),(166,28,31),(-113,31,36),(102,32,142),(56,53,79),(109,29,18),(-152,26,102),(118,31,89),(-110,31,57),(163,26,91),(-121,37,93),(83,37,67),(-91,37,16),(87,35,96),(-58,46,110),(119,29,121),(-85,35,71),(158,28,75),(-95,31,114),(112,38,88)]
    if '5' not in sys.argv:report(close(a,lock=[*range(0,10),11,18],mov={25:(64,97),21:(98,126)}), '4')



    b=[162,(-100,36,37),(143,30,99),(-135,32,118),(-86,38,49),(90,40,82),(-185,30,120),(107,34,50),(-104,37,227),(112,40,38),(-152,31,91),(133,32,61),(-74,44,66),(146,32,49),(-125,30,38),(143,31,106),(98,40,129),(-95,30,83),(84,38,136)]
    if '4' not in sys.argv:report(close(b,lock=[0,8],mov={2:(90,141),7:(31,64),16:(98,205),18:(121,165)}),'5')

