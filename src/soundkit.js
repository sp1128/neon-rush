import bytes from '../assets/drive.sfx'
import bank from '../assets/drive.json'
// Planar 16-bit PCM, baked at build time. No network, codec, worker, or
// AudioWorklet requirement on a local Wi-Fi page or a file: URL.
const clips=Object.create(null),entries=Object.entries(bank.clips)
let raw,index=0
function fill(create){
   if(index===entries.length)return
   const [key,[offset,channels,n]]=entries[index]
   if(!raw)raw=atob(bytes)
   const buffer=create(channels,n,bank.rate)
   let j=offset*2
   for(let ch=0;ch<channels;ch++){
      const pcm=buffer.getChannelData(ch)
      for(let i=0;i<n;i++,j+=2){
         const v=raw.charCodeAt(j)|(raw.charCodeAt(j+1)<<8)
         pcm[i]=(v<<16>>16)/32768
      }
   }
   clips[key]=buffer
   if(++index===entries.length)raw=null
}
// Precompute PCM during the idle time in the garage. A user can start
// immediately. AudioContext creation and playback always wait for a gesture.
export function prepareSound(){
   if(typeof AudioBuffer!=='function'||!(window.AudioContext||window.webkitAudioContext))return
   const schedule=cb=>window.requestIdleCallback?window.requestIdleCallback(cb,{timeout:267}):setTimeout(cb,23)
   const step=()=>{
      if(index>=entries.length)return
      try{
         const start=performance.now()
         do{fill((numberOfChannels,length,sampleRate)=>new AudioBuffer({numberOfChannels,length,sampleRate}))}
         while(index<entries.length&&performance.now()-start<3)
         if(index<entries.length)schedule(step)
      }catch{} // Older WebKit can create buffers only through an audio context.
   }
   schedule(step)
}
export function unpack(c){
   while(index<entries.length)fill((...args)=>c.createBuffer(...args))
   return clips
}
export function channel(c,target,level=1){
  const bus=c.createGain()
  bus.gain.value=level
  bus.connect(target)
  return bus
}
export function steady(c,src,bus,kind,hz,q=.68){
  const out=channel(c,bus,0)
  const f=c.createBiquadFilter()
  f.type=kind;f.frequency.value=hz;f.Q.value=q
  f.connect(out);src.connect(f)
  return {f,gain:out.gain}
}
export function loop(c,clip,bus,hz=6500){
  const src=c.createBufferSource()
  src.buffer=clip;src.loop=true
  const layer=steady(c,src,bus,'lowpass',hz)
  src.start()
  return {...layer,rate:src.playbackRate,source:src}
}
export function output(c){
  // Short attack tames spray + engine crests. The last soft knee also
  // catches simultaneous bursts when all four user faders are at maximum.
  const master=c.createGain(),comp=c.createDynamicsCompressor()
  comp.threshold.value=-9;comp.ratio.value=3.6;comp.knee.value=8.5
  comp.attack.value=.004;comp.release.value=.142
  const soft=c.createWaveShaper(),curve=new Float32Array(4097)
  for(let k=0;k<curve.length;k++){
     const x=k/2048-1,v=Math.abs(x)
     curve[k]=v<.63?x:Math.sign(x)*(.63+.282*Math.tanh((v-.63)/.282))
  }
  soft.curve=curve
  master.connect(comp);comp.connect(soft);soft.connect(c.destination)
  return {master,soft}
}
export function tunnelSend(c,from,to){
   const feed=channel(c,to,0)
   const tone=c.createBiquadFilter()
   tone.type='lowpass';tone.frequency.value=3650
   for(const bus of from)bus.connect(tone)
   for(const [time,amount] of [[.057,.68],[.099,.38],[.158,.21]]){
      const delay=c.createDelay(.21)
      tone.connect(delay);delay.delayTime.value=time
      const tap=channel(c,feed,amount)
      delay.connect(tap)
   }
   return feed.gain
}

