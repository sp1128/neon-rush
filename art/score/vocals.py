"""Edit speech into notes. Time stretches favour vowel centres.
The dry speech and per-syllable timing are included with the project.
"""
import numpy as np, parselmouth as pm, pyworld as pw
from scipy import ndimage as ndi, signal, interpolate as it
from scipy.io import wavfile
from pathlib import Path
from functools import lru_cache
import sys
from lines import lines
root=Path(__file__).resolve().parent
out=Path('build/voice')
out.mkdir(exist_ok=True,parents=True)
fs=22050
step=.004
bpms={'a':160,'b':150,'c':172}
def envelope(y,sec=.025):
    return np.sqrt(np.maximum(1e-9,ndi.uniform_filter1d(y*y,max(1,round(sec*fs)))))
@lru_cache(maxsize=2)
def read(k):
    obj=pm.Sound(str(root/'takes'/(k+'.flac')))
    x=obj.values[0].copy()
    t=np.arange(int(len(x)/(step*fs))+1)*step
    pitch=obj.to_pitch_ac(time_step=step,pitch_floor=67 if k.startswith('b') else 110,pitch_ceiling=480)
    f=pitch.selected_array['frequency']
    f=np.interp(t,pitch.xs(),f,left=0,right=0)
    f[f<70]=0
    f=ndi.median_filter(f,3)
    spec=pw.cheaptrick(x,f,t,fs)
    ap=pw.d4c(x,f,t,fs,threshold=.4,fft_size=(spec.shape[1]-1)*2)
    return x,t,f,spec,ap
def ramp(x):return np.clip(x,0,1)
def osc(hz,t):return np.sin(2*np.pi*hz*t)
def map_notes(k,div,legato=.0):
    v,b,n,end,added=lines[k]
    y,t,f,_,_=read(k)
    v=np.array(v)*.01
    b=np.array(b)*div
    end*=div
    froms=[]
    tos=[]
    active=np.flatnonzero(envelope(y,.008)>.015)
    start=max(0,active[0]/fs-.011)
    finish=min(len(y)/fs,active[-1]/fs+.015,v[-1]+.48)
    # Preserve attacks and consonants between stretched vowel nuclei.
    init=max(.036,min(.15,v[0]-start-.021))
    froms.append(start);tos.append(-init)
    parts=[]
    for j,(pos,beat) in enumerate(zip(v,b)):
        nxt=v[j+1] if j+1<len(v) else finish+.046
        nextbeat=b[j+1] if j+1<len(b) else end
        prev=v[j-1] if j else start-.05
        span=nextbeat-beat
        w1=min(.039,(pos-prev)*.29,(pos-start)*.5)
        w2=min(.053,(nxt-pos)*.285,(finish-pos)*.72)
        if j+1==len(v): w2=min(w2,.046)
        l=pos-w1;r=pos+w2
        # The long part of a note lives in stable voicing. Don't hold
        # breath, trailing consonants or falling creak at the end.
        loc=np.flatnonzero((t>pos-.055)&(t<pos+.055)&(f>0))
        if len(loc) and f[round(pos/step)]>0:
            steady=round(pos/step)
            low=high=steady
            while low>0 and f[low-1]:low-=1
            while high+1<len(f) and f[high+1]:high+=1
            l=max(l,t[low]+.002);r=min(r,t[high]-.002)
        if r<=l+.008:l=pos-.006;r=pos+.006
        # A momentary consonant before a new syllable must remain clear.
        gap=(min(.26,nxt-pos-min((nxt-pos)*.29,.039)-w2) if j+1<len(b) else max(.01,finish-r))
        transition=min(span*.77,max(.029,gap*.93))
        if f[round(pos/step)]<70:transition=max(transition,.74*span)
        froms.extend([l,r]);tos.extend([beat,nextbeat-transition])
        parts.append((l,pos,r))
    froms.append(finish);tos.append(end)
    assert np.all(np.diff(froms)>0) and np.all(np.diff(tos)>0),(k,froms,tos)
    grid=np.arange(tos[0],tos[-1],step)
    x=np.interp(grid,tos,froms)
    return grid,x,list(sorted(list(zip(b,n))+[(q*div,p) for q,p in added])),end,init
def warp(spec,times):
    a=np.array(times)/step
    indices=np.clip(a.astype(int),0,len(spec)-2)
    return spec[indices]+(spec[indices+1]-spec[indices])*(a-indices)[:,None]
def line(k,variant=0,offset=0,form=1.,drift=1.):
    div=15/bpms[k[0]]
    y,t,f,spec,ap=read(k)
    grid,x,melody,end,initial=map_notes(k,div)
    rng=np.random.default_rng(sum(ord(z) for z in k)+11*variant)
    # Slightly different humanisations for the backing voices.
    ft=np.interp(x,t,f)
    vf=np.flatnonzero(f>0)
    old=np.interp(x,t[vf],f[vf])
    a=melody[0][1]+np.zeros(len(grid))
    motion=0
    prev=melody[0][1]
    for j,(b,n) in enumerate(melody):
        gap=(melody[j+1][0] if j+1<len(melody) else end)-b
        speed=(.042 if k.startswith('b') else .068)*rng.uniform(.75,1.09)
        a+=.5*(n-prev)*(1+np.tanh((grid-b+.028)/(.48*speed)))
        motion+=rng.uniform(.04,.15)*np.exp(-((grid-b-.052)/.038)**2)
        if gap>.235:
            motion+=.225*ramp((grid-b-.094)/.21)*ramp((b+gap-grid)/.062)*osc(rng.uniform(4.9,6.6),grid-b+rng.random())
        prev=n
    # Keep the onset, soften long tails. Most of the syllable is pitched.
    variation=12*np.log2(old/ndi.gaussian_filter1d(old,.08/step))
    a+=rng.normal(0,.042)+motion*drift+np.clip(variation,-2,2)*(.19 if k[0]!='b' else .55)*drift
    a-=1.15*(1-ramp((grid+.047)/.118))+.95*ramp((grid-end+.132)/.101)**2
    f0=440*2**((a+offset-69)/12)
    f0[ft<65]=0
    spec=warp(spec,x);ap=warp(ap,x)
    if abs(form-1)>.0001:
        bins=np.arange(spec.shape[1])
        idx=np.minimum(bins/form,len(bins)-1.01)
        i=idx.astype(int)
        spec=spec[:,i]+(spec[:,i+1]-spec[:,i])*(idx-i)[None,:]
    # Bring focus to the middle of long vowels without raising the hiss.
    energy=np.sqrt(np.sum(spec,axis=1))
    ratio=(np.quantile(energy,.77)/np.maximum(1e-6,energy))**.51
    spec*=np.clip(ndi.gaussian_filter1d(ratio,2),.58,2.15)[:,None]**2
    y=pw.synthesize(f0.copy(),np.ascontiguousarray(spec),np.ascontiguousarray(ap),fs,step*1000)
    t=np.arange(len(y))/fs
    y*=ramp(t/.009)*ramp((t[-1]-t)/.037)
    y=signal.sosfilt(signal.butter(2,91 if k[0]=='b' else 135,fs=fs,btype='highpass',output='sos'),y)
    y/=np.sqrt(np.mean(y*y))+1e-8
    return np.tanh(y*.217),-initial
if __name__=='__main__':
 seq=sys.argv[1:] or ['a1','a2','a3','a4']
 buf=np.zeros(round(fs*(3+len(seq)*3.75)))
 at=.23
 for k in seq:
    y,pre=line(k)
    i=round(fs*(at+pre));buf[i:i+len(y)]+=y
    at+=15/bpms[k[0]]*(16 if lines[k][3]<16 else 32)
 wavfile.write(out/'demo.wav',fs,buf[:round((at+.2)*fs)].astype('f4'))

