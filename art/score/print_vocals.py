"""Render dry pitched vocals. Regenerate with: python art/score/print_vocals.py"""
from vocals import *
from studio import OUT,F,peak,env,lp,hp
import json
stems=OUT/'v'
stems.mkdir(exist_ok=True)
def render(k):
    # Lead / spread double / optional interval harmony.
    group=k[0]
    timeline=[]
    for part,(pitch,form,expressiveness) in enumerate([(0,1.018 if group!='b' else .96,1),(-.067,1.07 if group!='b' else 1.035,1.21)]):
        y,off=line(k,part,pitch,form,expressiveness)
        a=signal.resample_poly(y,2,1)
        # Rebalance consonants and attenuate pinched high vowels.
        a=hp(a,89 if group=='b' else 131)
        a=a/(.53+np.sqrt(.6+3.48*env(a,.047)))
        # The voice is saved dry, room and echoes are added on the bus.
        timeline.append(a)
    wavfile.write(stems/(k+'.wav'),F,np.column_stack(timeline).astype('f4'))
    (stems/(k+'.txt')).write_text(str(off))
    print(k,round(len(a)/F,3),flush=True)
if __name__=='__main__':
    for k in sys.argv[1:] or lines:
        render(k)

