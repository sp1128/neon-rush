"""Write the album for the offline build and the three-song demo."""
from pathlib import Path
from scipy.io import wavfile
import numpy as np, subprocess as sp, json
OUT=Path('build/score')
pub=Path('../outputs')
asset=Path('assets')
parts=[]; length=[]
for k,title in zip('abc',['光痕 · Light Trails','红区 · Red Sector','失重 · Freefall']):
    path=OUT/(k+'.wav')
    stereo=asset/('mix-'+k+'.sfx')
    sr,x=wavfile.read(path)
    assert sr==44100 and x.shape[1]==2
    length.append(len(x))
    # A wrap guard at each end keeps MP3 padding out of the actual loop.
    # Browsers may respect the encoder's trim or retain it. music.js checks
    # the decoded duration before choosing the start and end offsets.
    guard=4410
    pcm=np.concatenate([x[-guard:],x,x[:guard]])
    sp.run(['ffmpeg','-nostdin','-hide_banner','-y','-loglevel','error','-f','s16le','-ar',str(sr),'-ac','2','-i','-','-c:a','libmp3lame','-b:a','128k','-write_xing','1','-map_metadata','-1','-f','mp3',str(stereo)],input=pcm.tobytes(),check=True)
    print(k,len(x)/sr,stereo.stat().st_size,'bytes')
    frames=round(sr*12)
    y=x[:frames].astype(float)
    y[:265]*=np.linspace(0,1,265)[:,None]
    y[-round(sr*.5):]*=np.linspace(1,0,round(sr*.5))[:,None]
    parts.append(y)
    if pub.exists():
       (pub/'比赛原声').mkdir(exist_ok=True)
       sp.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(path),'-c:a','aac','-b:a','192k','-af','afade=t=out:st='+str(len(x)/sr-1.5)+':d=1.5','-movflags','+faststart','-metadata','title='+title,'-metadata','album=极夜竞速 · NEON RUSH',str(pub/'比赛原声'/(title.split(' · ')[0]+'.m4a'))],check=True)
(asset/'score.json').write_text(json.dumps(dict(frames=length,rate=sr,guard=guard)),encoding='utf8')
wavfile.write(OUT/'demo.wav',sr,np.concatenate(parts).astype(np.int16))
if pub.exists():
    sp.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(OUT/'demo.wav'),'-c:a','aac','-b:a','192k','-metadata','title=极夜竞速 · 光痕 / 红区 / 失重','-movflags','+faststart',str(pub/'极夜竞速-三首人声试听.m4a')],check=True)

