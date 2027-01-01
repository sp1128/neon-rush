import {Sound} from '../src/sound.js'
import {pickSong} from '../src/music.js'
import {prefs} from '../src/store.js'
// Time in the schedule is expressed in display frames. Use the same mixer,
// ducking, cue routing, Web Audio filters and score as the playable build.
window.mix=async ({log,mode='game',rate=48000,maximum=false,options={},track=4})=>{
   const race=mode==='game',examples=mode==='samples',stress=mode==='stress'
   const length=race?log.length/60:examples?8.4:stress?7:4
   const c=new OfflineAudioContext(2,Math.ceil(length*rate),rate)
   let stamp=0
   Object.defineProperty(c,'currentTime',{get:()=>stamp})
   const a=new Sound()
   Object.assign(prefs,{sound:true,music:true,volume:.6,musicVolume:.56,effectsVolume:.92,boostVolume:.75,boostTone:0,song:0,motorVolume:.79,track,type:0},
     maximum?{volume:1,musicVolume:1,effectsVolume:1,boostVolume:1,motorVolume:1}:{},options)
   const start=performance.now()
   a.setup(c)
   const prepare=performance.now()-start
   const k={p:{v:0,type:0,boost:0,smoke:0,brake:0,slip:0,kick:0,nitro:0,jump:0,wall:0},road:{tunnel:()=>k.p.tunnel||0},auto:true}
   const count={}
   if(race||stress){
      if(a.musicEnabled())await a.score.prepare(pickSong(track,prefs.song))
      a.setDrive(true,track)
   }
   const cue=(name,v=0,aux='')=>{
      count[name]=(count[name]||0)+1
      a.cue(name,v,aux)
   }
   if(race){
       log.forEach((row,i)=>{
          stamp=i/60
          const [t,v,boost,smoke,brake,cues,s,x,drifting,bumps,ww,nitro,slip,kick,jump,wall,tunnel]=row
          Object.assign(k.p,{v,boost,smoke,brake,s,x,drifting,nitro,slip,kick,jump,wall,tunnel})
          for(const e of cues)cue(...e)
          a.update(k,t,false)
       })
   }else if(examples){
       stamp=.1;cue('autoMini',1,'小喷')
       stamp=1;cue('mini',1,'小喷')
       stamp=1.23;cue('mini',2,'双喷')
       stamp=2.28;cue('nitro')
       stamp=5.08;cue('autoMini',1,'小喷')
       stamp=5.31;cue('nitro')
       stamp=5.56;cue('mini',2,'WCW')
   }else if(stress){
       for(let i=0;i<6*60;i++){
          stamp=i/60
          Object.assign(k.p,{v:64+29*Math.sin(stamp*9),boost:.91,smoke:.98,slip:.31,brake:.84,tunnel:1})
          if(i%120===0)cue('nitro')
          if(i%47===0)cue('pad')
          if(i%49===0)cue('drift')
          if(i%32===0)cue('mini',1,'小喷')
          if(i%32===6)cue('mini',2,'CWW')
          if(i%47===1)cue('charged')
          if(i%53===0)cue('land')
          if(i%113===112)cue('wall',-1)
          a.update(k,stamp)
       }
       a.setDrive(false)
   }else{
       stamp=.1;cue('nitro')
       stamp=.532;cue('wall',1)
       stamp=1.57;cue('mini',1,'小喷')
       stamp=1.619;a.setDrive(false)
       stamp=2.2;a.preview(1);stamp=2.24;a.endPreview()
   }
   const out=await c.startRendering()
   const left=out.getChannelData(0),right=out.getChannelData(1)
   const file=new Int16Array(out.length*2)
   let peak=0,sum=0,side=0
   for(let k=0;k<out.length;k++){
      peak=Math.max(peak,Math.abs(left[k]),Math.abs(right[k]))
      sum+=left[k]*left[k];side+=Math.abs(left[k]-right[k])
      file[k*2]=Math.round(Math.max(-1,Math.min(1,left[k]))*32766)
      file[k*2+1]=Math.round(Math.max(-1,Math.min(1,right[k]))*32766)
   }
   const bytes=new Uint8Array(file.buffer)
   let parts=[]
   for(let k=0;k<bytes.length;k+=32766)parts.push(btoa(String.fromCharCode(...bytes.subarray(k,k+32766))))
   return {parts,peak,rms:20*Math.log10(Math.max(1e-9,Math.sqrt(sum/out.length))),length,count,prepare,side:side/out.length,rate}
}

