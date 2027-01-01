"""Design the original one-shot effects and motor loops used by Neon Rush.
Recorded vehicle layers from the CC0 excerpts in field/CREDITS.md.
Rebuild offline with NumPy and SciPy.
The packed bank is included in assets, so ordinary builds need no Python.
"""
import numpy as np
from scipy import signal
from scipy.io import wavfile
from pathlib import Path
import json,sys
root=Path(__file__).resolve().parents[1]
rate=32000
rng=np.random.default_rng(300156)
tau=2*np.pi
mix={}
def timeline(length):return np.arange(round(length*rate))/rate
def rms(x):return np.sqrt(np.mean(x*x))
def sweep(t,frequency,phi=0):
    return np.sin(np.cumsum(tau*np.broadcast_to(frequency,t.shape)/rate)+phi)
def filt(x,lo,hi,n=2):
    if lo==0:return signal.sosfilt(signal.butter(n,hi,fs=rate,output='sos'),x)
    return signal.sosfilt(signal.butter(n,[lo,hi],fs=rate,btype='bandpass',output='sos'),x)
def noise(t,lo,hi,n=2):
    x=filt(rng.standard_normal(len(t)),lo,hi,n)
    return x/(rms(x)+1e-8)
def move(t,f,q=1.45):
    # Time-varying state-variable filter with a trapezoidal integrator.
    g=np.tan(np.pi*np.clip(f,34,12000)/rate)
    invq=1/q
    h=1/(1+g*(g+invq))
    x=rng.standard_normal(len(t))
    a=b=0.
    y=np.zeros_like(x)
    for i in range(len(t)):
        u=(a+g[i]*(x[i]-b))*h[i]
        v=b+g[i]*u
        a,b=2*u-a,2*v-b
        y[i]=u/np.sqrt(g[i])
    return y/(rms(y)+1e-8)
def fade(x):
    return .5-.5*np.cos(np.pi*np.clip(x,0,1))
def burst(t,at,attack,fall):
    t=np.maximum(t-at,0.)
    return (1-np.exp(-t/attack))*np.exp(-t/fall)
def delay(x,s):
    n=int(rate*s)
    return np.pad(x,(n,0))[:len(x)]
def send(x,room,wet=.11):
    # Early reflections and short, diffuse tail, all below the direct sound.
    t=timeline(room)
    h=noise(t,300,6100)*np.exp(-t*6.1/room)*fade((t-.012)/.028)
    h*=wet/np.sqrt((h*h).sum())
    return signal.fftconvolve(x,h)[:len(x)]
def save(key,x,peak=.91,drive=1.1,room=0,stereo=0,loop=False):
    t=timeline(len(x)/rate)
    if not loop:
        x=filt(x,40,11800)
        if room:x=x+send(x,room,.155)
        x=x*fade(t/.0013)*fade((t[-1]-t)/min(.058,t[-1]*.14))
    if stereo:
        side=filt(x,420,10900)
        side=send(side,.31,.37)+delay(side,.011)*.35-delay(side,.023)*.19
        side*=stereo
        x=np.stack([x+side,x-side],axis=0)
    else:x=x[None,:]
    x=np.tanh(x*drive/np.percentile(np.abs(x),99.7))
    x*=peak/np.max(np.abs(x))
    mix[key]=np.asarray(x*32766,dtype='<i2')
    print('%-10s  %.3f s   %dch   %5.1f dB RMS  %5.1f dB peak'%(key,t[-1],len(x),20*np.log10(rms(x)),20*np.log10(peak)))
    if '--wav' in sys.argv:
        (root/'build'/'sfx').mkdir(parents=True,exist_ok=True)
        wavfile.write(root/'build'/'sfx'/(key+'.wav'),rate,mix[key].T)
def crack(t,s=0,k=1.):
    # Two counter-moving mechanical edges of a pressure valve.
    x=burst(t,s,.00045,.012)*(noise(t,1200*k,6290*k)*.54+noise(t,690*k,960*k)*.68)
    x+=burst(t,s+.016/k,.0007,.009)*(.74*noise(t,2020*k,7800*k)+.37*noise(t,375*k,492*k))
    x+=burst(t,s,.00038,.02)*.49*sweep(t,k*2630+730*np.exp(-t*37))
    return x
def slam(t,at,top,base,tau,fall):
    f=base+(top-base)*np.exp(-np.maximum(t-at,0)/tau)
    phase=np.cumsum(f*2*np.pi/rate)
    x=np.sin(phase)+.39*np.sin(phase*2+.31)+.33*np.sin(phase*3)+.16*np.sin(phase*5+.21)
    return np.tanh(x*1.3)*burst(t,at,.002,fall)
def insert(key,channels):
    pair=np.atleast_2d(channels)
    assert np.max(abs(pair))<=1
    mix[key]=np.asarray(pair*32766,dtype='<i2')
    print('%-10s  %.3f s   %dch   %5.1f dB RMS  %5.1f dB peak'%(key,pair.shape[-1]/rate,len(pair),20*np.log10(rms(pair)),20*np.log10(np.max(abs(pair)))))
    if '--wav' in sys.argv:
        (root/'build'/'sfx').mkdir(parents=True,exist_ok=True)
        wavfile.write(root/'build'/'sfx'/(key+'.wav'),rate,mix[key].T)
import turbo
for name,cue in turbo.boosts().items():insert(name,cue)

def surfaces():
    t=timeline(.7)
    x=noise(t,90,486)*burst(t,.008,.017,.185)+.38*move(t,285+3110*fade(t/.43))*burst(t,.021,.079,.17)
    save('lift',x,.84,1,.28)
    t=timeline(.412)
    x=slam(t,0,176,54,.027,.091)+noise(t,78,317)*burst(t,.001,.003,.071)*.67
    x+=noise(t,504,3103)*burst(t,.004,.002,.068)*.31+slam(t,.062,184,77,.017,.086)*.52
    save('down',x,.92,1.41,.24)
    t=timeline(.56)
    x=slam(t,.004,216,51,.03,.132)*1.23+noise(t,72,379)*burst(t,0,.002,.109)
    x+=burst(t,.009,.01,.12)*(.43*noise(t,542,2087)+.17*noise(t,1310,8320))
    for hz,at,v in [(143,.0,.41),(486,.018,.4),(924,.012,.19),(1473,.026,.123),(2352,.006,.11)]:
        x+=v*burst(t,at,.001,.061)*sweep(t,hz*(1+.17*np.exp(-t/.042)))
    for i in range(12):
        x+=noise(t,1630,6320)*burst(t,.013+rng.random()**2*.281,.0009,.016)*(.029+rng.random()*.086)
    save('rail',x,.91,1.35,.27)
def garage():
    t=timeline(.125)
    x=crack(t,0,1.28)*.28+slam(t,0,851,281,.006,.021)*.54
    save('tick',x,.91,1.15)
    t=timeline(.342)
    # Grid lamp ping. No melodic material.
    for key,frequency in [('beep',734),('go',1325)]:
        gate=fade(t/.004)*(1-fade((t-(.155 if key=='go' else .069))/.035))
        x=gate*(sweep(t,frequency)+.159*sweep(t,frequency*2.012)+.223*sweep(t,frequency*.5))
        x+=.46*crack(t,0,1.2)
        save(key,x,.84,1,.29)
    t=timeline(.37)
    x=burst(t,0,.005,.129)*(.71*sweep(t,1212+62*fade(t/.079))+.34*sweep(t,2436+91*fade(t/.079)))
    x+=burst(t,.013,.024,.071)*.39*noise(t,2670,6720)
    save('ready',x,.76,.92,.226)
def tyres():
    t=timeline(1.254)
    x=noise(t,582,4670)*.39+noise(t,230,976)*.48
    # Modulate rubber chatter instead of repeating a high oscillator.
    hz=958+38*noise(t,4,16)+22*noise(t,20,60)
    x+=(.54*move(t,hz,14)+.27*move(t,hz*1.53,10)+.16*sweep(t,hz))*(1+noise(t,6,21)*.16)
    n=round(.129*rate)
    ramp=fade(np.arange(n)/n)
    x[:n]=x[:n]*ramp+x[-n:]*(1-ramp)
    save('rubber',x[:-n],.87,1.12,loop=True)
surfaces()
garage()
import drivetrain
for name,cue in drivetrain.driving().items():insert(name,cue)
for name,cue in drivetrain.engines().items():insert(name,cue)
tyres()
buf=bytearray()
index={}
for key,sample in mix.items():
    index[key]=[len(buf)//2,*sample.shape]
    buf.extend(sample.tobytes())
dest=root/'assets'/'drive.sfx'
dest.write_bytes(buf)
(root/'assets'/'drive.json').write_text(json.dumps({'rate':rate,'clips':index},separators=(',',':'))+'\n',encoding='utf8')
print(len(mix),'cues and loops,',len(buf),'bytes')

