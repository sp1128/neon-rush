"""Record original spoken lyrics for subsequent editing. Development only.
Run at repository root in a separate environment. See NOTES.md for sources.
The exported model already computes durations. Read them alongside each take
so vowel stretches can spare stops and fricatives. No singing model is used.
"""
from pathlib import Path
import json,os,sys
import numpy as np
import subprocess as sp
ROOT=Path(__file__).resolve().parent
TAKES=ROOT/'takes'
TAKES.mkdir(exist_ok=True)
MODELS=Path(os.environ.get("SPOKEN_MODELS","build/voice"))
def voice(name):
    import onnx,onnxruntime as ort
    from piper_tts import PiperVoice
    path=MODELS/(name+'.onnx')
    g=onnx.load(str(path))
    duration=next(n.output[0] for n in g.graph.node if n.name=='/Ceil' and n.op_type=='Ceil')
    if len(g.graph.output)==1:
        g.graph.output.append(onnx.helper.make_tensor_value_info(duration,onnx.TensorProto.FLOAT,[1,1,'phones']))
    aligned=MODELS/(name+'-time.onnx')
    onnx.save(g,str(aligned))
    ort.set_seed(2138)
    return PiperVoice.load(aligned,config_path=str(path)+'.json')
def take(v,key,text,speed=1.05):
    from piper_tts import SynthesisConfig
    config=SynthesisConfig(length_scale=speed,noise_scale=.52,noise_w_scale=.17)
    a,=v.synthesize(text,syn_config=config,include_alignments=True)
    sr=a.sample_rate
    assert sr==22050
    y=a.audio_float_array
    if not a.phoneme_alignments:raise ValueError(a)
    clips=[]
    for phone in a.phoneme_alignments:
        clips.append([phone.phoneme,int(phone.num_samples)])
    assert sum(l for p,l in clips)==len(y)
    path=TAKES/key
    sp.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ac','1','-ar',str(sr),'-i','-','-compression_level','8',str(path.with_suffix('.flac'))],input=np.round(y*32000).astype('<i2').tobytes(),check=True)
    path.with_suffix('.json').write_text(json.dumps({'words':text,'phones':clips},ensure_ascii=False),encoding='utf8')
    print(key,text,'|',''.join(x for x,d in clips),round(len(y)/sr,3),flush=True)
def record(name,lines):
    v=None
    for key,t in lines.items():
        if (TAKES/(key+'.json')).exists() and json.loads((TAKES/(key+'.json')).read_text(encoding='utf8'))['words']==t:continue
        if v is None:v=voice(name)
        take(v,key,t)
if __name__=='__main__':
    v=voice('lj')
    take(v,'test','Leave a light across the sky!')
    print((TAKES/'test.json').read_text(encoding='utf8'))

