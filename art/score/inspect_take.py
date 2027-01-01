from speech import TAKES
import parselmouth as pm
import numpy as np, json, sys
def inspect(k):
 d=json.loads((TAKES/(k+'.json')).read_text('utf8'))
 s=pm.Sound(str(TAKES/(k+'.flac')))
 y=s.values[0]
 pitch=s.to_pitch_ac(.005,pitch_floor=70,pitch_ceiling=440)
 t=0
 for p,n in d['phones']:
    a=y[t:t+n];b=np.array_split(a,max(1,n//256))
    print('%1.3f'%(t/22050), '%2s'%p,''.join('.-~!*#@'[np.clip(round((20*np.log10(.0001+np.mean(x*x)**.5)+46)/6),0,6)] for x in b).ljust(17),end=' ')
    print(' '.join('%3.0f'%pitch.get_value_at_time((t+i+128)/22050) for i in range(0,n,512)))
    t+=n
if __name__=='__main__':
 for k in sys.argv[1:]:inspect(k)

