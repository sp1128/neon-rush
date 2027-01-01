from run import *
import shutil,subprocess as sp,base64,wave
import numpy as np
from scipy import signal
from scipy.io import wavfile
root=Path('build')
def setup(b):
    es=Path('node_modules/.bin/esbuild.cmd' if os.name=='nt' else 'node_modules/.bin/esbuild')
    sp.run([str(es.resolve()),'test/mixer.js','--bundle','--loader:.sfx=base64','--target=es2020','--outfile=build/render_sounds.js'],check=True)
    p=b.new_page()
    p.add_script_tag(path='build/render_sounds.js')
    return p
def mix(p,file,**params):
    rows=p.evaluate("data=>mix(data)",params)
    pcm=np.frombuffer(base64.b64decode(''.join(rows.pop('parts'))),dtype='<i2').reshape(-1,2)
    print(file.name,{k:round(v,4) if isinstance(v,float) else v for k,v in rows.items()},flush=True)
    wavfile.write(file,rows['rate'],pcm)
    assert rows['peak']<.92 and len(pcm)>2*rows['rate']
    return pcm/32768,rows['rate']
def db(x):
    return 10*np.log10(1e-15+np.mean(x*x))
def check():
    with sync_playwright() as pw:
       b=pw.chromium.launch(channel='chrome',headless=True)
       p=setup(b)
       a,rate=mix(p,root/'samples23.wav',mode='samples')
       mono=a.mean(axis=1)
       band=signal.sosfilt(signal.butter(3,[310,7700],btype='bandpass',fs=rate,output='sos'),mono)
       assert db(mono)>db(a)-1.1
       for x,y in [(.1,.48),(1.25,1.67),(2.28,2.68),(2.95,4.09),(5.4,6.3)]:
          sl=slice(round(x*rate),round(y*rate))
          power=db(mono[sl]);phone=db(band[sl])
          f,d=signal.welch(band[sl],fs=rate,nperseg=1024)
          mean=np.sum(f*d)/d.sum()
          print('  %4.2f–%4.2f s  mono %5.1f dB   mobile band %5.1f dB   centroid %4.0f Hz'%(x,y,power,phone,mean),flush=True)
          assert phone>-44 and phone>power-13
       assert db(mono[int(rate*.75):int(rate*.98)])<-75
       for sr in [44100,48000]:
          x,r=mix(p,root/('stress%d.wav'%sr),mode='stress',maximum=True,rate=sr)
          print('  stress true peak',round(20*np.log10(np.max(np.abs(signal.resample_poly(x,4,1,axis=0)))),2),'dBTP')
          assert db(x[-rate//3:])<-65
       x,r=mix(p,root/'cancel.wav',mode='stop')
       for start,end in [(1.17,1.55),(1.8,2.17),(2.4,3.9)]:
           val=db(x[int(start*r):int(end*r)])
           assert val<-73,(start,end,val)
       x,r=mix(p,root/'muted.wav',mode='samples',options={'boostVolume':0})
       assert abs(x).max()==0
       b.close()
if __name__=='__main__':check()

