"""Neon Rush. Mix real car recordings with filtered intake turbulence.
See field/CREDITS.md for CC0 source clips and sample boundaries.
"""
from pathlib import Path
from functools import lru_cache
import numpy as np
from scipy import signal
from scipy.io import wavfile
from scipy.interpolate import PchipInterpolator
rate=32000
root=Path(__file__).resolve().parent
def time(length):return np.arange(round(rate*length))/rate
def unit(x):return x/(1e-10+np.sqrt(np.mean(x*x)))
def fade(u):return .5-.5*np.cos(np.pi*np.clip(u,0,1))
def curve(t,*points):
    knots,amplitude=zip(*points)
    return PchipInterpolator(knots,amplitude)(np.clip(t,knots[0],knots[-1]))
def band(x,lo,hi,n=3):
    return signal.sosfiltfilt(signal.butter(n,[lo,hi],fs=rate,btype='bandpass',output='sos'),x)
@lru_cache(None)
def field(key):
    r,a=wavfile.read(root/'field'/(key+'.wav'))
    assert r==rate and a.ndim==1
    return a/32768.
def take(t,key,begin,speed,lo,hi,at=0,finish=None,attack=.014,decay=.079):
    raw=field(key)
    finish=min(t[-1],at+(len(raw)/rate-begin)/speed,finish if finish else 100)
    x=np.interp((begin+(t-at)*speed)*rate,np.arange(len(raw)),raw,left=0,right=0)
    x=band(x,lo,hi)
    focus=(t>=at)&(t<=finish)
    x/=np.sqrt(np.mean(x[focus]**2)+1e-12)
    return x*fade((t-at)/attack)*fade((finish-t)/decay)
def air(t,rng,lo,hi):
    return unit(band(rng.normal(0,1,len(t)),lo,hi,2))
def join(t,x,side,seed=51):
    # No bright transient enhancement. Reject DC and retain headroom on phones.
    gen=np.random.default_rng(seed)
    x=band(x,49,7050)
    side=band(side,309,4670)
    tail=time(.175)
    h=band(gen.normal(size=len(tail)),360,3350,2)*np.exp(-tail*37)*fade((tail-.009)/.019)
    h/=np.sqrt((h*h).sum())
    early=signal.fftconvolve(x,h)[:len(t)]
    x=x+.063*early
    side=.13*early+.19*side
    pair=np.stack([x+side,x-side])
    pair*=fade(t/.006)*fade((t[-1]-t)/.044)
    pair=np.tanh(pair*(.81/np.percentile(abs(pair),99.7)))
    return pair*(.891/np.max(abs(pair)))
def short(second=False,soft=False):
    # The near-field roar and pressurised intake arrive together. The second
    # event opens the throttle for longer instead of introducing a higher note.
    t=time(.769 if second else .576)
    g=np.random.default_rng(871+second)
    def layer(*a,**kw):return take(t,*a,**kw)
    u=t/(1.426 if second else 1.)
    press=curve(u,(0,0),(.024,.44),(.06,.86),(.119,1),(.200,.67),(.335,.31),(.516,0))
    breath=curve(u,(0,0),(.012,.271),(.047,.77),(.103,1),(.165,.832),(.259,.416),(.492,0))
    body=layer('induct' if second else 'growl',.047 if second else .046,.882 if second else .943,86,1350,attack=.01)
    motor=layer('piston',.038 if second else .058,1.018 if second else 1.078,85,697,attack=.013)
    jet=layer('spool',.078 if second else .232,.927 if second else .896,262,2120,attack=.007)
    flush=layer('valve',1.174 if second else 1.112,.719 if second else .757,752,3610,attack=.012)
    airlow=air(t,g,88,356)*.263+air(t,g,243,662)*.156
    resonance=jet*.212+flush*.144+air(t,g,418,1110)*.088+air(t,g,1227,3120)*.046
    rpm=layer('boost',1.465 if second else .81,.947 if second else 1.014,134,1554,attack=.029)
    blend=curve(u,(0,0),(.031,.47),(.113,1),(.198,.71),(.305,.19),(.482,0))
    x=press*(body*.232+motor*.264+airlow)+breath*resonance+blend*rpm*(.111 if second else .104)
    tail=layer('valve',1.042,.76,834,4180,at=.104 if second else .074,attack=.087,decay=.18)
    x+=tail*curve(u,(0,0),(.086,0),(.168,.103),(.267,.071),(.489,0))
    side=breath*(air(t,g,320,1480)*.42+air(t,g,1460,3500)*.16)
    # Softer alternative recorded through the intake. Leave the low end
    # to the running car. The two shots still read separately on small speakers.
    if soft:
        flow=curve(u,(0,0),(.023,.37),(.072,1),(.14,.74),(.259,.3),(.422,.06),(.5,0))
        x=flow*(airlow*.83+jet*.076+motor*.059+air(t,g,330,755)*.096)
        x+=breath*(flush*.091+air(t,g,1240,2700)*.054+air(t,g,560,1490)*.08)
        x+=tail*curve(u,(0,0),(.094,0),(.186,.147),(.266,.097),(.46,0))
        return join(t,x,side,36+second).mean(axis=0)
    return join(t,x,side,36+second)
def full(soft=False):
    t=time(2.295)
    g=np.random.default_rng(119)
    def layer(*a,**kw):return take(t,*a,**kw)
    # Intake opens under load, reaches boost, then coasts down through the
    # wastegate. Set the end of high pressure to the physics duration of 1.92 s.
    surge=curve(t,(0,0),(.024,.332),(.086,.868),(.142,1),(.362,.752),(.571,.562),(.811,.445),(1.49,.39),(1.74,.34),(1.91,.289),(2.06,0))
    airgate=curve(t,(0,0),(.031,.474),(.101,.886),(.23,1),(.568,.76),(.927,.78),(1.5,.83),(1.8,.682),(1.99,.06),(2.11,0))
    depth=air(t,g,69,206)*.302+air(t,g,165,391)*.186+air(t,g,390,690)*.123
    initial=layer('growl',.061,.856,87,1167,attack=.034,decay=.243)*.326
    initial+=layer('induct',.014,.751,106,1170,at=.034,attack=.136,decay=.296)*.149
    onset=layer('spool',.112,.79,282,1750,attack=.026,finish=.645,decay=.229)
    shaft=layer('boost',.041,.974,121,1475,attack=.147,finish=2.036,decay=.252)
    hiss=layer('valve',1.09,.827,849,3990,attack=.022,decay=.348)
    vent=layer('boost',.104,.94,1450,4890,attack=.038,finish=2.051,decay=.181)
    airbed=air(t,g,440,1250)*.155+air(t,g,1240,2950)*.081+air(t,g,2630,4890)*.026
    body=(depth+initial)*surge
    x=body+airgate*(onset*.177+shaft*.227+airbed*.668+hiss*.133+vent*.076)
    # A much quieter bypass flutter as the pedal lifts. No snap at either end.
    off=curve(t,(0,0),(1.784,0),(1.867,.33),(1.932,.95),(2.009,.64),(2.117,.28),(2.28,0))
    release=layer('spool',.661,.813,353,2530,at=1.855,attack=.091,decay=.18)
    airout=layer('valve',1.135,.802,878,4300,at=1.78,attack=.085,decay=.136)
    x+=off*(release*.027+airout*.103+air(t,g,257,761)*.086+air(t,g,967,3615)*.036)
    whistle=layer('valve',.085,1.038,626,1730,at=.388,attack=.561,decay=.184)
    x+=airgate*whistle*.082
    side=airgate*(air(t,g,328,1070)*.34+air(t,g,1140,3750)*.13)+off*air(t,g,510,2500)*.12
    if soft:
        gate=curve(t,(0,0),(.047,.64),(.176,1),(.393,.87),(.854,.51),(1.343,.43),(1.844,.356),(2.1,0))
        x=gate*(depth*.9+initial*.243+onset*.114+airbed*.682+shaft*.066)
        x+=airgate*(whistle*.042+hiss*.094+vent*.071)+off*(release*.022+airout*.068)
        return join(t,x,side,78).mean(axis=0)
    return join(t,x,side,78)
def boosts():
    return {'pop':short(False),'follow':short(True),'nitro':full(),
            'popAir':short(False,True),'followAir':short(True,True),'nitroAir':full(True)}
if __name__=='__main__':
    d=root.parent/'build'
    samples=boosts()
    y=np.zeros((2,round(rate*8.4)))
    for offset,name,vol in [(.1,'pop',.7),(1,'pop',.7),(1.23,'follow',.72),(2.28,'nitro',.8),(5.08,'pop',.7),(5.31,'nitro',.8),(5.56,'follow',.65)]:
        a=samples[name]
        start=round(offset*rate)
        y[:,start:start+a.shape[1]]+=a*vol
    wavfile.write(d/'model.wav',rate,np.array(y.T*24576,dtype='<i2'))

