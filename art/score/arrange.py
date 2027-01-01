"""The NEON RUSH race album. Run from the project root.
Usage: python art/score/arrange.py [a b c] [--bars 8] [--stems]
"""
from studio import *
from lines import lines
import json,argparse,subprocess as sp
from functools import cached_property
from pathlib import Path
TEMPO={'a':160,'b':150,'c':172}
def interpol(data,steps,levels):
    data[:]=np.interp(np.arange(len(data)),steps,levels)
class Session:
 def __init__(self,key,bars,stems=False):
    self.key=key;self.stems=stems
    self.kind='abc'.index(key)
    self.bpm=TEMPO[key]
    self.dt=15/self.bpm
    self.end=round(F*bars*16*self.dt)
    self.length=self.end+F*3
    self.bars=bars
    self.events={n:[] for n in ('beats','tops','sub','chord','mel','guitar','lead','harm','noise')}
    self.kicks=[]
    self.duck=np.ones(self.length,dtype='f4')
    self.rng=np.random.default_rng(791+self.kind)
    self.drums=drumkit(self.kind)
    self.phrases=[]
 def time(self,step):return round(F*(step*self.dt))
 def push(self,bus,step,clip,vol,pan=0,off=0):
    p=self.time(step)+round(off*F)
    self.events[bus].append((p,clip,vol,pan))
 def hit(self,step,name,vol=1,pan=0,off=0):
    if name=='k':
        self.kicks.append(step)
        j=self.time(step)
        d=round(self.dt*F*2.4)
        t=np.arange(d)/F
        pulse=clip(1-(1+6*t)*np.exp(-t*19))
        self.duck[j:j+d]=np.minimum(self.duck[j:j+d],.35+.65*pulse)
    v={'k':.703,'s':.76,'cl':.34,'h':.184,'o':.218,'r':.178,'crash':.243,'rev':.184,
        'shake':.151,'zap':.45}.get(name,.428)
    self.push('tops' if name in ('h','o','r','crash','rev','shake') else 'beats',
              step,self.drums[name],vol*v,pan,off)
 def note(self,bus,step,inst,n,length,vol=1,pan=0,off=0):
    self.push(bus,step,(inst,n,round(length*self.dt,4)),vol,pan,off)
 def sing(self,step,idx,vol=1,double=.26,octave=0,radio=False):
    key=self.key+str(idx)
    base=OUT/'v'
    rate,take=wavfile.read(base/(key+'.wav'))
    off=float((base/(key+'.txt')).read_text())
    assert rate==F
    main=take[:,0].copy()
    if radio:
       main=np.tanh(bp(main,480,5100)*10)*.21
    self.push('lead',step,main,vol,off=off)
    if double:
        pair=stereo(take[:,1],delay(take[:,1],.017))
        self.push('harm',step,pair,double*vol,off=off+.021)
    if octave:
        y=take[:,1]
        # Tightly gated octave doubles made by overlapping 80 ms grains.
        n=round(F*.074);win=np.hanning(n)
        z=np.zeros(len(y)+n)
        for j in range(0,len(y)-n,n//4):
            a=np.interp(np.arange(n)*.5+n//4,np.arange(n),y[j:j+n])
            z[j:j+n]+=win*a
        self.push('harm',step,z[:len(y)]*.55,octave*vol,off=off+.008)
    self.phrases.append((round(step*self.dt,3),key))
 def lift(self,step,steps=16,strength=1):
    t=sec(steps*self.dt)
    noise=self.rng.standard_normal(len(t))
    v=t/t[-1]
    f=lp(noise,1630)*.68+bp(noise,1350,6780)*v**2
    y=(f+sin(phase(hz([54,53,57][self.kind])*2**(v*1.98)))*.13)*edge(t,.42,.02)*v**1.47
    self.push('noise',step,norm(y),.28*strength)
 def down(self,step,strength=1):
    t=sec(1.49)
    y=bp(self.rng.standard_normal(len(t)),368,7100)*edge(t,.018,.08)*np.exp(-3.18*t)
    self.push('noise',step,norm(y),.235*strength)
 def groove(self,b,energy='full'):
    # Different drum arrangements for rock, half-time and two-step.
    kind=self.kind
    i=b*16
    q=b%4
    r=self.rng
    light=energy in ['bridge','intro']
    half=energy=='half'
    verse=energy=='verse'
    build=energy=='rise'
    breakbar=energy=='break'
    full=energy=='full'
    fill=b%8==7 or b in [11,19,23,31,39,43]
    if breakbar:return
    if q==0 and not light:
        self.hit(i,'crash',1 if not verse else .51)
        self.down(i,.82)
    if light:
        if b%2==0:self.hit(i,'k',.74)
        for slot in [2,6,10,14]:self.hit(i+slot,'h',.42)
        if q in [1,3]:
           self.hit(i+8,'cl',.88)
        return
    if kind==0:
        kicks=([0,6,10],[0,3,8,10],[0,6,8,14],[0,2,6,9,10])[q] if verse else ([0,3,6,8,10],[0,6,8,11,14],[0,2,6,8,10],[0,6,8,11])[q]
        snares=[4,12]
        if half:kicks=[0,6,11];snares=[8]
    elif kind==1:
        kicks=([0,3,6,11,14],[0,5,7,10,13],[0,6,11,14,15],[0,3,7,10,14])[q]
        snares=[8];half=True
        if full and b>=24:
            kicks=[[0,4,7,10,14],[0,4,8,12],[0,3,6,10,13],[0,4,8,11]][q]
            snares=[4,12];half=False
    elif kind==2:
        kicks=([0,10],[0,10,15],[0,7,10],[0,2,10])[q]
        snares=[4,12]
        if half:kicks=[0,10];snares=[8]
    if build:
        kicks=[0,4,8,12];snares=[4,12] if q<2 else [0,4,8,12]
    for s in kicks:
        if fill and s>10:continue
        self.hit(i+s,'k',1.05 if s%4==0 else .79)
    for s in snares:
        if fill and s>=12:continue
        self.hit(i+s,'s',1 if kind!=1 else .87,off=.002)
        self.hit(i+s,'cl',.93 if kind==1 else .68,off=.007)
    if kind==2 and not half:
        for s in [3,7,9,13]:
            if s==13 and fill:continue
            if (q+s)%4!=0:self.hit(i+s,'s',.107 if s==9 else .176,r.uniform(-.29,.28),.004)
        for s in range(16):
            if fill and s>=11:continue
            self.hit(i+s,'shake',(.72 if s%2 else .41)*(.78+.18*r.random()),.35 if s%2 else -.26,.009 if s%2 else -.006)
    for s in range(0,16,2):
        if fill and s>=12:continue
        level=(.94 if s%4 else .67)*(1 if full else .77)
        name='o' if s%4==2 and (full or build or s==14) else 'h'
        self.hit(i+s,name,level*(-.06+r.random()*.21+.92),-.24+r.uniform(-.09,.12),r.uniform(-.003,.003))
        if kind==0 and full:
            if s%4==0:self.hit(i+s,'r',.89,.33)
            self.hit(i+s+1,'shake',.62 if s%4==0 else .73,.43,.0033)
        if kind==1:
            if s in [4,10] or q%2 and s==2:self.hit(i+s+1,'h',.43,.24,.009)
            if s==14 and q%2 and not fill:
                for k in range(3):self.hit(i+s+(k+1)*.5,'h',.37+.12*k,.15+.14*k)
    if fill:
        if build:
            for s in range(8,14):self.hit(i+s,'s',.39+.09*(s-8))
        elif q==3 and kind==0:
            for j,s in enumerate([11,12,13,14]):
                self.hit(i+s,'t'+str(j),.91,(-.39+.26*j))
            self.hit(i+12,'s',.79)
        elif kind==1:
            self.hit(i+11,'s',.29);self.hit(i+12,'s',.7)
            for j in range(3):self.hit(i+13+j*2/3,'s',.46+.14*j,.22*j)
        else:
            for j,s in enumerate([11,12,14,15]):self.hit(i+s,'s',[.26,1,.66,.39][j],j*.16-.22)
            self.hit(i+14,'k',.82)
    elif build and q>=1:
        for s in range(2,16,4):self.hit(i+s,'s',.37+.12*q)
 def assemble(self,bus):
    a=np.zeros((self.length,2),'f4')
    for j,source,gain,pan in self.events[bus]:
        y=synth(*source) if isinstance(source,tuple) else source
        if y.ndim==1:y=y[:,None]
        p=max(0,j);q=min(self.length,j+len(y))
        if q<=p:continue
        a[p:q]+=y[p-j:q-j]*np.array([gain*np.sqrt(1-pan),gain*np.sqrt(1+pan)],'f4')
    if self.stems:wavfile.write(OUT/(self.key+'_'+bus+'.wav'),F,a)
    return a
 def mix(self):
    mix=np.zeros((self.length,2),'f4')
    duck=self.duck[:,None]
    for bus in ['beats','tops','sub','chord','guitar','mel','noise','harm','lead']:
        a=self.assemble(bus)
        if not peak(a)>.001:continue
        if bus=='beats':
            a=hp(a,26)
            a=bell(a,334,1,-1.31)
            a+=reverb(bp(a,480,10100),.49,.014)*.131
            a=np.tanh(a*1.22)*.905
        elif bus=='tops':
            a=hp(a,720)
            a=bell(a,8780,1,-2.7)
            a=a*.84+reverb(a,.78,.012,2200,12100)*.113
        elif bus=='sub':
            a=hp(a,31,3)
            a=a*duck
        elif bus=='chord':
            a=hp(a,172,3)
            a=bell(a,1980,1.1,-3.35)
            a=a+.26*chorus(a)+.26*reverb(a,1.58,.024)
            a*=(.14+.86*duck)
        elif bus=='guitar':
            a=lp(hp(a,144),6520)
            a=bell(a,2991,1.23,-2.98)
            a=(a+reverb(a,.52,.013)*.134)*(.46+.54*duck)
        elif bus=='mel':
            a=hp(a,348)
            a=bell(a,3330,.88,-3.8)
            echo=lp(a,3600)
            a+=delay(echo[:,::-1],self.dt*3)*.31+delay(echo,self.dt*6)*.167
            a=(a+reverb(a,1.62,.026)*.27)*(.31+.69*duck)
        elif bus=='noise':
            a*=.61+.39*duck
        elif bus=='lead' or bus=='harm':
            islead=bus=='lead'
            a=hp(a,102 if self.key=='b' else 171)
            a=bell(a,499,.91,-2.2)
            a=bell(a,2750,.72,2.46)
            if self.key!='b':a=bell(a,910,1.72,-1.82)
            a=compress(a,-24,3,.024)
            a=np.tanh(a*4.6)*.65
            a=lp(a,10320)
            a=bell(a,6720,.78,1.13)
            if islead:
                # Ping-pong delay throws, short doubling and plate.
                echo=bp(a,645,4890)
                a+=delay(echo,self.dt*3)*np.array([.193,.082],'f4')
                a+=delay(echo,self.dt*6)*np.array([.057,.148],'f4')
                a+=delay(echo,self.dt*9)*.071
                a+=chorus(a,15,1.76)*.143
                a+=reverb(a,1.34 if self.key!='b' else .92,.048,410,6460)*(.226 if self.key!='b' else .145)
            else:
                a=hp(a,186)
                a+=reverb(a,1.71,.024)*.35
            a*=.91+.09*duck
        weights={
         'beats':[1.,.987,1.09][self.kind],'tops':[.96,1.14,1.03][self.kind],'sub':[.864,.664,.681][self.kind],'chord':1.24,'mel':1.22,'guitar':1.66,
         'noise':.96,'lead':[.624,.697,.69][self.kind],'harm':[.274,.245,.282][self.kind]}
        a*=weights[bus]
        print(self.key,bus,'RMS %.1f pk %.2f'%(20*np.log10(rms(a)),peak(a)),flush=True)
        if self.stems:wavfile.write(OUT/(self.key+'_'+bus+'_fx.wav'),F,a)
        mix+=a
        del a
    # Wrap tails into the beginning for continuous laps. Match peaks across
    # the boundary before encoding to avoid an audible envelope restart.
    mix[:self.length-self.end]+=mix[self.end:]
    mix=mix[:self.end]
    mix=hp(mix,27)
    mix=bell(mix,240,.95,-.88)
    mix=bell(mix,9800,.76,1.32)
    mix=compress(mix,-12.7,1.82,.042)
    target=db(-13.2)
    mix*=target/rms(mix)
    mix=.952*np.tanh(mix/.952)
    peaks=np.max(np.abs(mix),axis=1)
    atten=.889/np.maximum(.889,nd.maximum_filter1d(peaks,round(F*.029)))
    mix*=nd.uniform_filter1d(atten,round(F*.013))[:,None]
    mix*=min(.891/peak(mix),db(-12.8)/rms(mix))
    # A two millisecond boundary window handles very short MP3/AAC trims.
    for n in [round(.002*F)]:
        mix[:n]*=np.linspace(0,1,n)[:,None]
        mix[-n:]*=np.linspace(1,0,n)[:,None]
    print('Album',self.key,'bars',self.bars,'duration',len(mix)/F,'RMS',round(20*np.log10(rms(mix)),2),'Peak',peak(mix),flush=True)
    path=OUT/(self.key+'.wav')
    wavfile.write(path,F,np.clip(mix*32767,-32767,32767).astype('<i2'))
    (OUT/(self.key+'.json')).write_text(json.dumps(self.phrases),encoding='utf8')
    synth.cache_clear()
    return path

def trails(s):
    # Light Trails. Power chords chase the singer, then take the response.
    CH={30:[54,57,61,68],26:[54,57,62,64],33:[52,57,61,66],28:[52,56,59,64],
        35:[54,59,62,66],37:[52,56,61,68]}
    A=[30,26,33,28,26,33,35,30]
    V=[30,33,37,30,33,35,26,28]
    P=[26,28,30,28]
    song=['full']*8+['verse']*8+['rise']*4+['full']*8+['solo']*4+['bridge']*4+['rise']*4+['full']*8+['solo']*8
    for b in range(s.bars):
        tag=song[b%len(song)]
        i=b*16;j=b%4
        if tag=='full':
            idx=((b-20 if b>=20 and b<28 else b)%8)
            root=A[idx]
            if idx%2==0:s.sing(i+1,idx//2+1,1,.33,.11)
        elif tag=='verse':
            root=V[b%8]
            if b%2==0:s.sing(i+1,5+(b%8)//2,.94,.16)
        elif tag in ['bridge','rise']:
            root=P[j]
            if tag=='rise':s.sing(i+.5,9+j,.99,.26,.08)
            if tag=='bridge' and j in [0,2]:s.sing(i+1,13 if not j else 14,.78,.22,radio=not j)
        else:
            root=[30,26,33,28][j]
            if j==3:s.sing(i+1,13,.77,.24,radio=True)
            elif b>=52 and j==1:s.sing(i+1,14,.73,.22,radio=True)
        chord=CH[root]
        s.groove(b,'full' if tag=='solo' else tag)
        if tag=='rise' and j==2:s.lift(i,31)
        if b%8==7 or tag=='rise' and j==3:s.hit(i+15,'rev',.48,off=-1.53)
        if tag in ['verse','bridge']:
            for dx,pitch in zip([0,6,10],[0,2,3]):
                for k,n in enumerate(chord[:3]):
                    s.note('chord',i+dx,'keys',n,5,.126,(-.48,.06,.52)[k],k*.008)
                s.note('mel',i+dx,'bell',chord[pitch]+12,3,.083,-.31 if dx==6 else .44)
            if tag=='bridge':continue
        if tag in ['rise','solo','full']:
            for k,n in enumerate(chord):
                s.note('chord',i,'pad',n,14 if j==3 else 15.35,.089,[-.34,.27,.43,-.42][k])
            if tag!='rise':
                for dx in [2,5,10,14]:
                    for k,n in enumerate(chord[:3]):
                        s.note('chord',i+dx,'stab',n+12,1.29,.057,(-.28,.39,-.15)[k])
        guitar=root+12 if root<33 else root
        if tag in ['full','solo']:
            for start,length in ([(0,5.55),(6,2.97),(10,3.63),(14,1.76)] if b%2==0 else [(0,5.28),(6,1.2),(8,5.21),(14,1.05)]):
                s.note('guitar',i+start,'gtr' if length>2 else 'muted',guitar,length,.224)
        elif tag=='verse':
            for off in [0,3,6,10,11,14]:
                s.note('guitar',i+off,'muted',guitar,1,.126)
        elif tag=='rise':
            for off in range(0,14 if j==3 else 16,2):
                s.note('guitar',i+off,'muted',guitar,1.6,.11+.031*j)
        seq=[(0,3,0),(3,2,0),(6,2,12),(8,2,0),(10,3,0),(14,2,12)]
        if b%2:seq=[(0,3,0),(4,2,0),(6,2,12),(8,3,0),(11,2,12),(14,2,7)]
        if tag=='verse':seq=[(0,4,0),(6,2,12),(8,5,0),(14,1,7)]
        if tag=='rise':seq=[(off,2,12 if off%4 else 0) for off in range(0,14 if j==3 else 16,2)]
        for dx,w,up in seq:
            s.note('sub',i+dx,'bass',root+up,w-.21,.43 if up==0 else .33)
        if tag=='solo':
            phrases=[[(0,73,3),(3,69,2),(6,66,3),(10,68,2),(12,69,2),(14,73,2)],
                     [(0,76,6),(6,73,3),(10,69,2),(12,66,3)],
                     [(0,73,3),(3,69,2),(6,64,3),(10,66,2),(12,69,2),(14,71,2)],
                     [(0,68,6),(6,66,3),(10,64,3),(14,61,2)]]
            for dx,n,w in phrases[j]:
                s.note('mel',i+dx,'lead',n,w-.25,.258)
                s.note('mel',i+dx,'spark',n+12,w-.2,.129)
        elif tag=='full':
            # A short high reply at the end of each vocal line.
            if b%2:
                for dx,v in zip([10,12,14],[1,2,3]):
                    s.note('mel',i+dx,'spark',chord[v]+12,2,.14 if b%4==1 else .12,.3 if v%2 else -.31)
            else:
                s.note('mel',i+6,'bell',chord[2]+12,3,.071,.42)
    return s

def sector(s):
    # Red Sector. A tight half-time groove opens out to a faster second drop.
    stabs={29:[53,56,60,63],25:[53,56,61,65],32:[51,56,60,63],27:[51,55,58,65],
           34:[53,58,61,65],36:[55,60,63,67]}
    sections=['full']*8+['verse']*8+['verse']*8+['rise']*4+['full']*8+['bridge']*4+['full']*8
    motif=[[(0,77),(3,72),(6,68),(9,72),(11,75),(14,72)],[(0,68),(6,65),(10,68),(12,72),(15,75)],
           [(0,77),(3,72),(6,68),(9,72),(12,79),(14,77)],[(0,75),(6,70),(9,68),(11,67),(14,63)]]
    for b in range(s.bars):
        tag=sections[b%48]
        i=b*16;j=b%4
        full=tag=='full'
        base=b if b<28 else b-28 if b<40 else b-40
        if full:
            root=[29,29,25,32,29,29,25,27][base%8]
            if not b%2:
                idx=base%8//2+1
                s.sing(i+1,idx,1,.28,.24)
            elif base%8<7:
                s.sing(i+11,[13,17,13][base%8//2],.63,.2,radio=True)
        elif tag=='verse':
            root=[29,29,25,27,29,29,32,27][b%8]
            if not b%2:s.sing(i+1,5+(b-8)//2,.93,.12,.07)
        elif tag=='rise':
            root=[25,27,29,36][j]
            s.sing(i+1,[14,16,14,13][j],.86,.21,.08,radio=j<2)
        else:
            root=[29,32,25,27][j]
            if j in [0,2]:s.sing(i+2,16 if j==0 else 14,.76,.14,radio=True)
        chord=stabs[root]
        s.groove(b,tag)
        if tag=='bridge':
            for k,n in enumerate(chord):
                s.note('chord',i+k*.06,'keys',n,11,.18)
            for dx,n in motif[j]:
                s.note('mel',i+dx,'pluck',n-12,1.86,.13)
            if j==2:s.lift(i,31)
            continue
        if tag=='rise' and j==1:s.lift(i,46)
        if b%4==3:
            s.hit(i+14,'rev',.63,off=-1.44)
            s.hit(i+14,'zap',.42)
        for k,n in enumerate(chord):
            s.note('chord',i,'pad',n,14.9,.089 if full else .051,-.43 if k%2 else .47)
        # Mid register stabs with space for the vocal backbeat.
        if full or tag=='rise':
            for x in [0,6,11]:
                for k,n in enumerate(chord[:3]):
                    s.note('chord',i+x,'stab',n+(12 if x==6 else 0),2,.108,.41 if k%2 else -.43,k*.005)
        if tag=='verse':
            for dx,n in motif[j][1::2]:
                s.note('mel',i+dx,'bell',n,2,.084,-.34 if dx%2 else .34)
            if b>=16:
                for dx in [0,3,6,11]:
                    s.note('guitar',i+dx,'muted',root+12 if root<32 else root,1.92,.122)
        elif tag=='rise':
            for dx in range(0,13,2 if j>1 else 4):s.note('mel',i+dx,'pluck',chord[(dx//2)%4]+12,1.62,.174)
        else:
            for dx,n in motif[j]:
                s.note('mel',i+dx,'pluck',n-12,2,.169 if b<24 else .205,.18 if dx%3 else -.19)
                s.note('mel',i+dx,'bell',n,2,.116 if b<24 else .131)
            if b>=28:
                for dx,d in [(0,5.8),(6,3.8),(10,2.9),(14,1.5)]:
                    s.note('guitar',i+dx,'gtr',root+12 if root<32 else root,d,.168)
        seq=[[(0,5.8,0),(6,3.5,0),(11,2.8,12),(14,1.8,0)],[(0,4.7,0),(5,2,7),(7,2.8,12),(10,3,0),(13,2.9,7)],
             [(0,5.76,0),(6,4,0),(11,2.75,12),(14,1.9,0)],[(0,2.76,0),(3,3.65,7),(7,2.25,0),(10,3.6,12),(14,1.87,7)]][j]
        if tag=='rise':seq=[(dx,2.8,0) for dx in [0,4,8,12]]
        for dx,width,octave in seq:
            s.note('sub',i+dx,'growl' if full else 'reese',root+octave,width,.38 if octave else .429)
            if full and octave==12:s.hit(i+dx,'zap',.26,.31)
    return s

def freefall(s):
    # Freefall. Airy suspended chords over fast two-step drums and a deep bass.
    ch={29:[53,57,60,67],36:[52,55,60,64],31:[55,59,62,69],33:[52,57,60,67],26:[53,57,62,64],28:[52,55,59,62]}
    roots=[29,29,36,36,31,31,33,33,29,29,36,36,31,31,33,33]
    sections=['full']*16+['half']*4+['verse']*4+['bridge']*4+['rise']*4+['full']*16+['solo']*8
    for b in range(s.bars):
        tag=sections[b%56]
        j=b%4;i=b*16
        if tag=='full':
            root=roots[b%16]
            if not b%2:s.sing(i+1,1+(b%16)//2,1,.31,.103)
        elif tag in ['half','verse']:
            root=[33,29,36,31,33,29,26,31][b%8]
            if not b%2:s.sing(i+1,9+(b%8)//2,.93,.16)
        elif tag in ['bridge','rise']:
            root=[26,29,33,31][j]
            if j in [0,2]:s.sing(i+1,[13,14][j//2],.86,.21,.08,radio=tag=='bridge')
            elif j==3:s.sing(i+1,15,.96,.21,.05)
        else:
            root=[29,31,33,33][j]
            if j in [0,2]:s.sing(i+1,16,.7,.28,.14)
        chord=ch[root];hot=tag in ['solo','full']
        s.groove(b,'full' if hot else tag)
        if b%8==7:
            s.hit(i+15.4,'rev',.69,off=-1.56)
        if tag=='rise' and j==1:s.lift(i,47,.93)
        for k,n in enumerate(chord):
            s.note('chord',i,'pad',n,15.5,.104 if hot else .076,.44 if k%2 else -.44)
            if not hot or b%2==0:
                s.note('chord',i+k*.12,'keys',n,8,.12)
        if tag in ['bridge','half','verse']:
            for dk,n in enumerate([chord[0],chord[1],chord[2],chord[1],chord[3],chord[2]]):
                s.note('mel',i+[0,3,6,9,11,14][dk],'bell',n+12,3,.113,.44 if dk%2 else -.41)
            if tag=='bridge':continue
        if hot:
            for dx in [2,6,10,14]:
                for k,n in enumerate(chord[:3]):
                    s.note('chord',i+dx,'stab',n+12,1.19,.075,.32 if k%2 else -.29)
            line=[[76,72,69,67,69],[72,76,74,72,69],[79,76,74,71,67],[76,72,69,67,64]][j]
            for k,(dx,n) in enumerate(zip([0,3,6,10,13],line)):
                s.note('mel',i+dx,'spark',n,2.7,.164 if b%2 else .107,.37 if dx%2 else -.32)
                if tag=='solo':
                    s.note('mel',i+dx,'lead',n-12,2.41,.198)
                if b>=32 and b%2==1:s.note('mel',i+dx,'bell',n+12,2.7,.059,-.24 if dx%2 else .24)
        elif tag=='rise':
            for dx in range(0,15,2):s.note('mel',i+dx,'pluck',chord[(dx//2)%4]+12,1.57,.187)
        for x,d,v in [[(0,6.4,0),(7,2.6,12),(10,5.64,0)],[(0,3.5,0),(4,5.7,0),(10,3.4,0),(14,1.75,7)],
                      [(0,5.4,0),(6,3.6,12),(10,5.47,0)],[(0,7,0),(8,1.78,12),(10,3.35,0),(14,1.52,7)]][j]:
            s.note('sub',i+x,'reese' if hot else 'bass',root+v,d,.387 if v else .445)
    return s

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('songs',nargs='*',default=list('abc'))
    parser.add_argument('--bars',type=int)
    parser.add_argument('--stems',action='store_true')
    options=parser.parse_args()
    for k in options.songs:
        fn,n={'a':(trails,56),'b':(sector,48),'c':(freefall,56)}[k]
        fn(Session(k,options.bars or n,options.stems)).mix()

