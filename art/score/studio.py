"""Small stereo studio for the three original NEON RUSH songs.
All percussion, effects, leads, guitars and chords are made here from
oscillators, delays and seeded noise. No loops or sample packs.
"""
from pathlib import Path
import sys,math
import numpy as np
from scipy import signal as sig, ndimage as nd
from scipy.io import wavfile
from functools import lru_cache
F=44100
OUT=Path('build/score')
OUT.mkdir(exist_ok=True,parents=True)
TWO=2*np.pi
def hz(n):return 440.*2**((n-69)/12.)
def db(v):return 10**(v/20.)
def sec(d):return np.arange(round(F*d),dtype='f8')/F
def phase(f):return np.cumsum(f)/F
def sin(p):return np.sin(TWO*p)
def tri(p):return 1-4*np.abs(p%1-.5)
def saw(p):return 2*(p%1)-1
def pulse(p,w=.35):return (p%1<w)*2.-1
def clip(x):return np.clip(x,0,1)
def edge(t,a=.002,r=.01):return clip(t/a)*clip((t[-1]-t)/r)
def swell(t,times,values):return np.interp(t,times,values)
def filt(x,f,kind='lowpass',n=2):
    return sig.sosfilt(sig.butter(n,f,fs=F,btype=kind,output='sos'),x,axis=0).astype('f4')
def lp(x,hz,n=2):return filt(x,hz,n=n)
def hp(x,hz,n=2):return filt(x,hz,'highpass',n=n)
def bp(x,f1,f2,n=2):return filt(x,[f1,f2],'bandpass',n=n)
def peak(x):return np.max(np.abs(x))+1e-9
def rms(x):return np.mean(x*x)**.5+1e-8
def norm(x):return (x/peak(x)).astype('f4')
def bell(x,f,q,g):
    return (x+(db(g)-1)*sig.lfilter(*sig.iirpeak(f,q,F),x,axis=0)).astype('f4')
def stereo(a,b):return np.stack([a,b],axis=-1).astype('f4')
def widen(y):return np.column_stack([y,y]) if y.ndim==1 else y
def delay(x,dt):
    out=np.zeros_like(x);i=round(dt*F)
    if i>0:out[i:]=x[:-i]
    if i<0:out[:i]=x[-i:]
    if not i:return x
    return out
def reverb(x,t60,predelay=.026,lo=240,hi=8000,diff=.3):
    t=sec(t60*1.13)
    rand=np.random.default_rng(247+round(t60*100))
    res=[]
    for c in [0,1]:
        ir=rand.standard_normal(len(t))*(1-np.exp(-135*t))*np.exp(-6.91*t/t60)
        ir=bp(ir,lo,hi,1)
        ir/=np.sqrt(np.sum(ir*ir))
        for tap,gain in zip([.012,.025,.037,.05,.061],[.38,-.32,.26,.23,-.17]):
            ir[round((tap+rand.uniform(-.005,.005))*F)]+=gain
        ii=x[:,c]*(1-diff)+x[:,1-c]*diff if x.ndim==2 else x
        res.append(delay(sig.oaconvolve(ii,ir,mode='full')[:len(x)],predelay))
    return stereo(*res)
def chorus(x,delay_ms=16,depth=2.4,f=.91):
    t=np.arange(len(x))/F
    channels=[]
    for c in [0,1]:
        y=x if x.ndim==1 else x[:,c]
        when=t-.001*(delay_ms+depth*sin(t*f*(1.08 if c else .93)+.5*c)+depth*.49*sin(t*1.78*f+.22*c)+4*c)
        channels.append(np.interp(when,t,y,left=0))
    return stereo(*channels)
def env(x,width=.03):
    if x.ndim==2:x=np.mean(x**2,axis=1)
    else:x=x*x
    return np.sqrt(np.maximum(1e-10,nd.uniform_filter1d(x,round(width*F))))
def compress(x,threshold=-13,ratio=2.7,width=.026):
    level=env(x,width)
    gain=np.minimum(1,(db(threshold)/level)**(1-1/ratio))
    gain=nd.uniform_filter1d(gain,round(F*.012))
    return x*(gain if x.ndim==1 else gain[:,None])
def drumkit(kind):
    # Medium punch kick with a separate beater, head and a mildly clipped tail.
    drums={}
    g=np.random.default_rng(762+kind)
    noise=lambda t:g.standard_normal(len(t))
    t=sec(.47)
    fund=[50.3,44.15,53.4][kind]
    p=fund*t+1.8*(1-np.exp(-34*t))+1.14*(1-np.exp(-149*t))
    body=sin(p)*np.exp(-[9.8,7.9,14.2][kind]*t)
    attack=.66*sin(p*2.023+.02)*np.exp(-40*t)+.39*sin(p*4.02)*np.exp(-118*t)
    attack+=bp(noise(t),1200,12100)*np.exp(-230*t)*.56
    kick=np.tanh((body+attack)*1.83)*edge(t,.0009,.033)
    drums['k']=norm(hp(kick,26))
    # Body modes of a snare. Short noise bursts form the two spread claps.
    t=sec(.49)
    base=[190,172,209][kind]
    p=base*t+1.4*(1-np.exp(-52*t))
    ring=sin(p)+.39*sin(1.51*p-.127)+.31*sin(2.24*p+.48)
    ring=ring*np.exp(-22*t)+.2*sin(p*2.71)*np.exp(-14*t)
    grate=bp(noise(t),1170,12800)
    snap=bp(noise(t),640,3460)*1.45
    grate=(grate+snap)*np.exp(-[13,11.9,16][kind]*t)
    snare=np.tanh((ring*1.32+grate*.84+bp(noise(t),2500,10800)*np.exp(-119*t)*1.1)*1.21)*edge(t,.0008,.036)
    drums['s']=norm(hp(snare,138))
    claps=[]
    for k in range(2):
        y=0
        for at in [0,.008,.016,.027]:
            b=t-at+g.uniform(-.003,.003)
            y=y+(np.exp(-np.maximum(0,b)*(133 if at<.02 else 18))*(b>0))*(bp(noise(t),720,4810)+.68*bp(noise(t),2000,8750))
        claps.append(np.tanh(y*1.92)*edge(t))
    drums['cl']=norm(stereo(*claps))
    for title,d in [('h',.106),('o',.342),('r',.491),('crash',1.72),('shake',.165)]:
        t=sec(d)
        sides=[]
        for _ in [0,1]:
            metal=sum(pulse(t*z*.99+g.random(),.51) for z in [407,808,1103,1442,1832,3181])
            met=hp(metal,6970,3)/2.5
            air=bp(noise(t),6500,16800)
            if title=='r':
                met=met*.49+.11*sum(sin(z*t) for z in [3580,5337,6851,7905,9825])
                air+=.26*bp(noise(t),2600,6200)
            if title=='crash':
                met=met*.12+.05*sum(sin(z*t+g.random()) for z in g.uniform(2531,14000,26))
                air+=bp(noise(t),1970,5780)*.81
            body=met+air*1.4
            if title=='shake':
                body=bp(noise(t),5500,15000)
                body=body*clip(t/.023)
            sides.append(np.tanh(body*1.16)*edge(t,.00048,d*.2)*np.exp(-4.13*t/d))
        drums[title]=norm(stereo(*sides) if title in ['crash','r','o'] else sides[0])
    for i,n in enumerate([57,52,47,40]):
        t=sec(.49)
        p=hz(n)*t+.87*(1-np.exp(-37*t))
        y=sin(p)+.39*sin(p*1.49)+.22*sin(p*1.785)+.51*lp(noise(t),8000)*np.exp(-89*t)
        drums['t'+str(i)]=norm(np.tanh(y*1.51)*edge(t)*np.exp(-10*t))
    drums['rev']=norm(drums['crash'][::-1])
    t=sec(.41)
    drums['zap']=norm(np.tanh(1.7*sin(81*t+8.3*(1-np.exp(-69*t))))*np.exp(-11*t)*edge(t))
    return drums
@lru_cache(240)
def synth(sound,n,d):
    # Pitched instruments, durations include a small release past note-off.
    f=hz(n)
    release={'bass':.023,'reese':.026,'muted':.033,'gtr':.083,'pad':.227,
             'spark':.25,'lead':.12,'stab':.069,'growl':.044,'pluck':.185,'bell':.64,'keys':.368}.get(sound,.025)
    t=sec(d+release)
    attack=.003
    tone=0
    if sound=='bass':
        p=f*t+.11*(1-np.exp(-103*t))
        tone=np.tanh(1.39*sin(p)+.59*tri(p*2)+.27*saw(p*3)+.15*tri(p*4))
        tone=lp(tone,742)+.28*lp(saw(p*2)+.3*pulse(p*4),2860)*np.exp(-21*t)
        tone*=.78+.22*np.exp(-6.5*t)
    elif sound=='reese' or sound=='growl':
        p=f*t+.052*(1-np.exp(-81*t))
        thick=saw(p*1.992+.36)+saw(p*2.012)+.86*saw(p*3.985+.32)+.5*pulse(p)
        thick=lp(np.tanh(thick*2),1270)
        high=hp(np.tanh((saw(p*4.01)+saw(p*3.98)+.54*sin(p*3))*3.1),550)
        color=.6 if sound=='growl' else .2
        tone=sin(p)*.96+thick*.55+high*color*clip(.59+.53*sin(2.74*t-.24))
        tone=lp(np.tanh(tone*1.72),1980,3)
    elif sound=='muted' or sound=='gtr':
        # Twin runs of the same power chord. String inharmonicity, pick
        # transients, cabinet resonances and tail damping differ per side.
        damp=sound=='muted'
        stereo_take=[]
        for side,fine in enumerate([-.007,.0053]):
            rng=np.random.default_rng(480+side*25+n)
            y=0
            for j,scale in enumerate([1,1.498,2.007]):
                delay0=(j*.0036)+.002*side
                s=np.maximum(0,t-delay0)
                p=f*scale*(1+fine)*s+.046*(1-np.exp(-122*s))+.009*sin(5.87*s)
                a=0.
                for h in range(1,16):
                    a+=np.sin(TWO*p*h*(1+.000019*h*h)+rng.random()*.76)*math.sin(h*.61+.25)/(h**.81)*np.exp(-.5*h*s)
                y=y+a*np.exp(-(17.7 if damp else 2.01)*s)*clip(s/.0016)
            y+=.15*rng.standard_normal(len(t))*np.exp(-115*t)
            z=hp(y,104)
            cabinet=hp(np.tanh((z+.49*z*z)*5.7),105)
            cabinet=bell(bell(bell(cabinet,135,1,3),462,1.32,-3.9),2013,.75,2.5)
            cabinet=lp(cabinet,4880,4)+.25*lp(cabinet,1890)
            stereo_take.append(cabinet)
        tone=stereo(*stereo_take)
    elif sound=='pad' or sound=='stab':
        pad=sound=='pad'
        attack=.042 if pad else .0031
        p=f*t+.008*sin(t*3.08)
        arr=[]
        for side in [0,1]:
            osc=sum(saw(p*(1+detune*.001)+(.39*idx+.17*side)%1) for idx,detune in enumerate([0,-4.1,7.4,-11.4] if not side else [1.1,-7.8,4.8,11.7]))
            y=osc+.41*tri(p*.5)+.41*sin(p*2.003)
            z=.71*lp(y,2890 if pad else 3550)+.6*lp(y,1310)
            arr.append(z*(.83+.17*sin(.42*t+.24) if pad else .29+.71*np.exp(-13*t)))
        tone=stereo(*arr)
    elif sound=='lead':
        p=f*t+.015*sin(t*6)*clip((t-.06)/.18)-.067*(1-np.exp(-102*t))
        x=.42*saw(p*2.003+.3)+.81*pulse(p,.455+.1*sin(t*4))
        tone=stereo(*[lp(np.tanh(x+.71*saw(p*i+.4)+.7*saw(p*j+.11)),5300,3) for i,j in [(.991,1.003),(1.008,.997)]])
    elif sound in ['spark','pluck','bell','keys']:
        p=f*t
        if sound=='spark':
            tone=.67*tri(p)+.52*sin(p+.21*np.exp(-19*t)*sin(3*p))+.36*tri(p*2.01)
            tone=lp(tone,6820)*np.exp(-7.2*t)
        elif sound=='bell':
            tone=(sin(p+.33*np.exp(-7*t)*sin(3.004*p))+.34*sin(2.008*p)*np.exp(-3.94*t))*np.exp(-3.4*t)
        elif sound=='keys':
            tone=(sin(p+.32*sin(2.013*p)*np.exp(-12*t))+.35*sin(p*2)*np.exp(-5*t)+.18*tri(p*.5))*np.exp(-3.9*t)
        else:
            tone=lp(pulse(p,.26)+.71*tri(p*2.016),4010)*np.exp(-14*t)+.77*tri(p)*np.exp(-8*t)
    else: raise ValueError(sound)
    a=edge(t,attack,release)
    return norm(tone*(a if tone.ndim==1 else a[:,None]))

