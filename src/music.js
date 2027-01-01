import light from '../assets/mix-a.sfx'
import red from '../assets/mix-b.sfx'
import fall from '../assets/mix-c.sfx'
import info from '../assets/score.json'

// Three original full vocal mixes. The second group of courses enters at
// the second refrain, exactly on a bar line. Manual selection starts at 0.
export const album=[
 {title:'光痕',style:'电子摇滚',singer:'女声',bpm:160},
 {title:'红区',style:'电子说唱',singer:'男声',bpm:150},
 {title:'失重',style:'鼓打贝斯',singer:'女声',bpm:172}
]
const mixes=[light,red,fall]
const opening=[0,0,0,28,20,32]
export const pickSong=(track,selection)=>selection?selection-1:[0,1,2,1,0,2,1,0,2][track]??0
const barOffset=(track,selection,id)=>selection?0:240*(opening[track]||0)/album[id].bpm
function packed(id){
   const src=atob(mixes[id])
   const bytes=new Uint8Array(src.length)
   for(let i=0;i<src.length;i++)bytes[i]=src.charCodeAt(i)
   return bytes.buffer
}
function decode(ctx,id){
   // Older WebKit only exposes the callback form. On recent engines the
   // same call also returns a promise. Settle once in either case.
   return new Promise((ok,fail)=>{
       const p=ctx.decodeAudioData(packed(id),ok,fail)
       p?.catch?.(fail)
   })
}
export class Score{
 constructor(ctx,bus){
   this.ctx=ctx
   this.channel=ctx.createGain()
   this.channel.connect(bus)
   this.channel.gain.value=1
   this.playing=false;this.i=0;this.zone=0
   this.cache=null;this.source=null;this.pending=null
   this.paused=null;this.request=null;this.decoder=null
 }
 async unpack(id){
   // The game never pre-decodes the whole album. Decode one stereo song
   // at 32 kHz (~20 MiB) outside the render loop, after the first gesture.
   const WorkerContext=window.OfflineAudioContext||window.webkitOfflineAudioContext
   let buffer
   try{
      if(WorkerContext&&!this.decoder)this.decoder=new WorkerContext(2,1,32000)
      if(this.decoder)buffer=await decode(this.decoder,id)
   }catch{}
   if(!buffer)buffer=await decode(this.ctx,id)
   const length=info.frames[id]/info.rate
   const excess=buffer.duration-length-2*info.guard/info.rate
   // MP3 readers with gapless metadata have no extra delay. Otherwise
   // skip the encoder/decoder delay and, where present, the header frame.
   const skip=excess>.064?2257:excess>.026?1105:0
   const trim=Math.max(0,Math.min(buffer.duration-length,(info.guard+skip)/info.rate))
   if(buffer.numberOfChannels!==2||buffer.duration<length-.005)throw Error('音乐解码不完整')
   return {id,buffer,trim,length}
 }
 // Coalesce duplicate taps and serialize different decodes. A superseded
 // request cannot overwrite the new choice or start after leaving the menu.
 prepare(id){
    this.desired=id
    if(this.cache?.id===id)return Promise.resolve(this.cache)
    if(this.pending?.id===id)return this.pending.promise
    const before=this.pending?.promise
    this.cache=null
    const task={id}
    task.promise=(async()=>{
       if(before)await before.catch(()=>{})
       if(this.desired!==id)return null
       const asset=await this.unpack(id)
       if(this.desired===id)this.cache=asset
       return asset
    })().finally(()=>{if(this.pending===task)this.pending=null})
    this.pending=task
    return task.promise
 }
 reset(){
    this.stop()
    this.paused=null;this.i=0
 }
 position(){
    if(!this.source)return 0
    return (this.offset+Math.max(0,this.ctx.currentTime-this.when))%this.duration
 }
 stop(){
    if(this.source){
       if(!this.request?.preview)this.paused={id:this.id,zone:this.zone,offset:this.position()}
       const t=this.ctx.currentTime
       this.amp.gain.setTargetAtTime(0,t,.014)
       try{this.source.stop(t+.094)}catch{}
    }
    const notify=!!this.request?.preview
    this.source=null;this.amp=null;this.request=null;this.playing=false
    if(notify)this.onState?.('off')
 }
 get preview(){return !!this.request?.preview}
 run(enable,zone=0,selection=0,preview=false){
    if(!enable){
       if(this.request)this.stop()
       return
    }
    const id=pickSong(zone,selection)
    const prev=this.request
    if(prev&&prev.zone===zone&&prev.id===id&&prev.preview===preview&&prev.selection===selection)return
    this.stop()
    const request=this.request={id,zone,selection,preview}
    const fail=()=>{
       if(this.request!==request)return
       this.stop()
       this.onState?.('error')
    }
    if(this.cache?.id===id){
       try{this.start(request,this.cache)}catch{fail()}
    }else{
       if(preview)this.onState?.('loading')
       this.prepare(id).then(clip=>{
          if(this.request===request&&clip)this.start(request,clip)
       }).catch(fail)
    }
 }
 start(request,clip){
    const {id,zone,selection,preview}=request
    const c=this.ctx,t=c.currentTime+.008
    const source=c.createBufferSource()
    const amp=c.createGain()
    source.buffer=clip.buffer
    source.loop=true
    source.loopStart=clip.trim
    source.loopEnd=Math.min(clip.buffer.duration,clip.trim+clip.length)
    source.connect(amp)
    amp.connect(this.channel)
    amp.gain.setValueAtTime(0,t)
    amp.gain.linearRampToValueAtTime(1,t+(preview?.053:.064))
    source.onended=()=>{source.disconnect();amp.disconnect()}
    const resume=!preview&&this.paused?.id===id&&this.paused?.zone===zone
    const offset=resume?this.paused.offset:barOffset(zone,selection,id)
    source.start(t,clip.trim+offset)
    this.when=t;this.offset=offset;this.duration=clip.length
    this.zone=zone;this.id=id;this.source=source;this.amp=amp
    this.i=0;this.playing=true
    if(preview)this.onState?.('playing')
    else this.paused=null
 }
 update(){
    if(this.playing)this.i=Math.floor(this.position()*album[this.id].bpm/15)
 }
}
