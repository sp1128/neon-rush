import {Score,pickSong} from './music.js'
import {prefs} from './store.js'
import {clamp,lerp,smooth,rand} from './util.js'
import {unpack,channel,steady,loop,output,tunnelSend} from './soundkit.js'

const jets=new Set(['nitro','pop','follow'])
const sprayLevels={pop:.462,follow:.492,nitro:.57}
const inPair=.93
const airLevels={pop:.35,follow:.38,nitro:.428}
const menus=new Set(['tick','ignition','finish'])
const limits=[0,22,39,56,73,90,113]
const engineKey=['v8','six','v10','six','v8','v10']
const volume=(param,value,time,constant=.039)=>param.setTargetAtTime(value,time,constant)
export class Sound{
 constructor(){
    this.ctx=null;this.active=false;this.forward=false;this.gear=0;this.last=-1
    this.voices=new Set();this.variant=0;this.shifted=-99;this.boostStart=-99;this.lastDrift=-99
    this.lastJet=-99;this.lastBody=-99;this.duckUntil=-99;this.type=-1
 }
 enable(){
    if(!prefs.sound)return
    if(!this.ctx){
       try{
         const Audio=window.AudioContext||window.webkitAudioContext
         if(!Audio)return
         let c
         try{c=new Audio({latencyHint:'interactive'})}catch{c=new Audio()}
         this.setup(c)
       }catch(error){
         this.ctx?.close?.()?.catch(()=>{})
         this.ctx=null
         console.warn('声音暂时不可用',error?.message)
         return
       }
    }
    if(this.ctx.state!=='running')this.ctx.resume()?.catch(()=>{})
 }
 setup(c){
    this.ctx=c
    this.clips=unpack(c)
    const {master,soft}=output(c)
    this.master=master;this.output=soft
    const effects=this.fx=channel(c,master)
    const soundscape=this.drive=channel(c,master,this.active?1:0)
    this.motorBus=channel(c,soundscape)
    this.roadBus=channel(c,soundscape)
    this.scoreBus=channel(c,master)
    this.scoreLevel=channel(c,this.scoreBus)
    this.raceFx=channel(c,effects)
    this.boostBus=channel(c,master)
    this.jets=channel(c,this.boostBus)
    this.previewBus=channel(c,this.boostBus)
    this.echo=tunnelSend(c,[this.motorBus,this.roadBus,this.raceFx,this.jets],master)
    const noise=c.createBuffer(1,Math.floor(c.sampleRate*1.79),c.sampleRate)
    const data=noise.getChannelData(0),random=rand(230013)
    for(let j=0;j<data.length;j++)data[j]=random()*2-1
    this.score=new Score(c,this.scoreLevel)
    this.score.onState=state=>this.onMusicState?.(state)
    const src=c.createBufferSource();src.buffer=noise;src.loop=true
    this.wind=steady(c,src,this.roadBus,'lowpass',810,.56)
    this.asphalt=steady(c,src,this.roadBus,'bandpass',170,1.33)
    this.scrape=steady(c,src,this.roadBus,'bandpass',1720,.72)
    this.air=steady(c,src,this.roadBus,'bandpass',1440,1)
    this.tyres=loop(c,this.clips.rubber,this.roadBus,3850)
    this.charge=loop(c,this.clips.charge,this.motorBus,1700)
    this.selectEngine(prefs.type)
    src.start()
    this.updateVolume(true)
 }
 selectEngine(type){
    if(type===this.type&&this.motor)return
    const c=this.ctx,t=c.currentTime
    if(this.motor){
       volume(this.motor.gain,0,t,.012)
       this.motor.source.stop(t+.09)
    }
    this.motor=loop(c,this.clips[engineKey[type]||'v8'],this.motorBus,1460)
    this.type=type
 }
 updateVolume(immediate=false){
    if(!this.ctx)return
    const t=this.ctx.currentTime
    const set=(node,v)=>immediate?node.gain.setValueAtTime(v,t):volume(node.gain,v,t,.023)
    set(this.master,prefs.sound?prefs.volume*.94:0)
    set(this.fx,prefs.effectsVolume)
    set(this.boostBus,prefs.boostVolume)
    set(this.roadBus,prefs.effectsVolume)
    set(this.motorBus,prefs.motorVolume)
    set(this.scoreBus,prefs.musicVolume)
    if(!this.musicEnabled())this.score.stop()
    else if(this.active&&this.racing)this.score.run(true,this.currentTrack??prefs.track,prefs.song)
    else if(this.score.preview)this.score.run(true,prefs.track,prefs.song,true)
    if(!prefs.sound||!prefs.volume)this.silence(()=>true)
    else if(!prefs.boostVolume)this.silence(v=>jets.has(v.key))
    if(!prefs.boostVolume||!prefs.volume||!prefs.sound){
       this.duckUntil=this.boostStart=this.lastJet=-99
       volume(this.scoreLevel.gain,1,t,.069)
    }
 }
 musicEnabled(){
    return !!(prefs.sound&&prefs.volume&&prefs.music&&prefs.musicVolume)
 }
 newRace(track){
    this.currentTrack=track
    this.racing=false
    this.score?.reset()
    if(this.score&&this.musicEnabled())this.score.prepare(pickSong(track,prefs.song)).catch(()=>{})
 }
 setDrive(active,track=prefs.track){
    this.racing=false
    this.active=active
    if(active)this.currentTrack=track
    if(!this.ctx)return
    const t=this.ctx.currentTime
    if(!active){
       this.silence(v=>!v.menu)
       volume(this.echo,0,t,.018)
       this.duckUntil=this.boostStart=this.lastJet=this.lastBody=-99
       volume(this.scoreLevel.gain,1,t)
    }else{
       this.endPreview()
       this.gear=0;this.last=-1;this.shifted=-99
       this.selectEngine(prefs.type)
    }
    if(!active)this.score.stop()
    else if(this.musicEnabled())this.score.prepare(pickSong(track,prefs.song)).catch(()=>{})
    volume(this.drive.gain,active?1:0,t,active?.069:.024)
 }
 silence(match,constant=.009){
    if(!this.ctx)return
    const t=this.ctx.currentTime
    for(const v of this.voices){
       if(v.done||!match(v))continue
       v.done=true
       v.amp.gain.cancelScheduledValues(t)
       volume(v.amp.gain,0,t,constant)
       try{v.source.stop(t+constant*6)}catch{}
    }
 }
 play(key,level,rate=1,options={}){
    const c=this.ctx,clip=this.clips?.[options.air?key+'Air':key]
    if(!clip||!prefs.sound)return
    const {preview=false,menu=menus.has(key),delay=0,pan=0,motor=false}=options
    const time=c.currentTime+delay
    const dest=preview?this.previewBus:jets.has(key)?this.jets:menu?this.fx:motor?this.motorBus:this.raceFx
    const amp=channel(c,dest,level),source=c.createBufferSource()
    source.buffer=clip;source.playbackRate.value=rate
    let stereo
    if(pan&&c.createStereoPanner){
       stereo=c.createStereoPanner();stereo.pan.value=pan
       source.connect(stereo);stereo.connect(amp)
    }else source.connect(amp)
    const v={amp,source,preview,menu,key,time,done:false}
    this.voices.add(v)
    source.onended=()=>{
       this.voices.delete(v);amp.disconnect();stereo?.disconnect();source.disconnect()
    }
    source.start(time)
    return v
 }
 boost(key,power=1,rate=1,options={}){
    if(!prefs.boostVolume||!prefs.volume||!prefs.sound)return
    const air=!!prefs.boostTone
    return this.play(key,power*(air?airLevels:sprayLevels)[key],rate,{...options,air})
 }
 endJetPreview(){this.silence(v=>v.preview,.011)}
 endPreview(){
    this.endJetPreview()
    if(this.score?.preview)this.score.stop()
 }
 previewMusic(){
    if(!this.score||!this.musicEnabled()||this.active)return
    if(this.score.preview)this.score.stop()
    else this.score.run(true,prefs.track,prefs.song,true)
 }
 preview(which){
    this.endJetPreview()
    if(!prefs.sound||!prefs.volume||!prefs.boostVolume)return
    if(which===2)this.boost('nitro',1,1,{preview:true})
    else{
       const first=this.boost('pop',1,1,{preview:true})
       if(which===1&&first){
          volume(first.amp.gain,0,first.time+.224,.076)
          this.boost('follow',inPair,.971,{preview:true,delay:.224})
       }
    }
 }
 focus(length){
    const t=this.ctx.currentTime
    this.duckUntil=Math.max(this.duckUntil,t+length)
    volume(this.scoreLevel.gain,.857,t,.026)
 }


 cue(name,value=0,aux=''){
    if(!prefs.sound||!this.ctx)return
    const t=this.ctx.currentTime
    const fire=(...args)=>this.play(...args)
    switch(name){
       case 'click':fire('tick',.21);break
       case 'car':fire('ignition',.31,[1,1.085,.93,1.12,1.04,.87][prefs.type]);break
       case 'count':fire('beep',.216);break
       case 'go':fire('go',.216);fire('ignition',.225,1.071,{menu:false});break
       case 'charged':fire('ready',.073,.919);break
       case 'empty':
          if(t>(this.lastEmpty??-9)+.27)fire('tick',.18,.59)
          this.lastEmpty=t
          break
       case 'mini':case 'autoMini':{
          if(!prefs.boostVolume||!prefs.volume)break
          const second=value===2,key=second?'follow':'pop'
          const pitch=aux==='空喷'?1.053:aux==='落地喷'?.962:1
          const spacing=t-this.lastJet
          const rate=pitch*[1,.971,1.025,.949,1.013][this.variant++%5]
          const weight=spacing<.16?.86:spacing<.32?inPair:1
          const power=weight*(t-this.boostStart<.63?.83:1)
          this.silence(v=>!v.preview&&(v.key==='pop'||v.key==='follow'),spacing<.17?.032:.076)
          this.boost(key,power,rate)
          this.focus(.244)
          this.lastJet=t
          break
       }
       case 'nitro':
          if(!prefs.boostVolume||!prefs.volume)break
          this.silence(v=>v.key==='nitro'&&!v.preview,.03)
          this.boost('nitro',t-this.lastJet<.275?.895:1)
          this.focus(.516)
          this.boostStart=t
          break
       case 'pad':case 'cut':
          fire('strip',t-this.lastJet<.41||t-this.boostStart<1.92?.122:.267,name==='pad'?1:1.075)
          break
       case 'jump':fire('lift',.412);break
       case 'drift':
          if(t-this.lastDrift>.21)fire('slip',.184,.94+.041*Math.sin(t*7))
          this.lastDrift=t
          break
       case 'quick':fire('catch',.161,.966);break
       case 'wall':case 'reset':
          this.silence(v=>(jets.has(v.key)||v.key==='strip')&&!v.preview,.016)
          this.boostStart=-99
          if(name==='wall'){
             if(t-this.lastBody>.095)fire('rail',.537,.99+.048*Math.sin(t*19),{pan:.33*value})
             this.lastBody=t
          }else fire('tick',.22,.92)
          break
       case 'land':fire('down',.498);break
       case 'contact':
          if(t-this.lastBody>.11)fire('down',.427,1.13,{pan:.32*value})
          this.lastBody=t
          break
       case 'finish':
          fire('strip',.45,.921,{menu:true});fire('ready',.297,1.17,{menu:true,delay:.079})
          break
       case 'lap':case 'sector':fire('ready',.159,.85);break
    }
 }
 update(race,now,waiting=false){
   if(!this.ctx||!this.active||!prefs.sound)return
   const t=this.ctx.currentTime
   if(!waiting){
      if(!this.racing){
         this.racing=true
         this.score.run(this.musicEnabled(),this.currentTrack??prefs.track,prefs.song)
      }
      this.score.update()
   }
   if(t-this.last<.017)return
   this.last=t
   const p=race.p,v=p.v
   this.selectEngine(p.type||0)
   // Hysteresis prevents repeated shifts near a gear boundary.
   let gear=this.gear
   while(gear<5&&v>=limits[gear+1])gear++
   while(gear>0&&v<limits[gear]-3.7)gear--
   if(!waiting&&gear===this.gear+1&&t-this.shifted>.21){
      this.play('shift',.129,.936,{motor:true})
      this.shifted=t
   }
   this.gear=gear
   const ratio=clamp((v-limits[gear])/(limits[gear+1]-limits[gear]))
   const busy=smooth(.002,.117,t-this.shifted)
   const speed=clamp(v/100),pushed=race.auto||this.forward||p.nitro>0
   const load=p.brake?.47:pushed?1:.65
   const lit=t<this.duckUntil
   const rel=waiting?.418+.23*Math.max(0,Math.sin(now*6.3))**3:
     (gear?.855+.423*ratio:.391+.849*ratio)+.064*p.smoke+.091*p.boost+.041*Number(p.jump>0)
   const rpm=rel*(.96+.045*load)*(.919+busy*.081)+.0039*Math.sin(now*27)+.003*Math.sin(now*11)
   const set=(param,value,dt=.066)=>volume(param,value,t,dt)
   set(this.motor.rate,rpm,.056)
   // A second recording follows throttle and charge rather than duplicating
   // the entire boost at a fixed pitch. Its firing order tracks the crank.
   const charge=waiting?0:Math.max(0,p.boost||0)*prefs.boostVolume
   set(this.charge.rate,rpm*[1.1024,.9895,1.3404,1.24,1.14,1.29][this.type],.076)
   set(this.charge.f.frequency,1100+950*speed,.09)
   set(this.charge.gain,(prefs.boostTone?.012:.048)*charge*load*busy,.076)
   set(this.motor.f.frequency,340+rpm*1000+480*load,.078)
   const backing=this.score.playing?1-.17*clamp(prefs.musicVolume/.56):1
   set(this.motor.gain,(waiting?.092:.146+.064*speed)*load*(.795+.205*busy)*(lit?.87:1)*backing,.041)
   set(this.scoreLevel.gain,lit?.857:1,lit?.026:.15)
   const onFloor=p.jump>0?.067:1
   set(this.wind.gain,.015+speed*speed*.151)
   set(this.wind.f.frequency,331+938*speed)
   set(this.asphalt.gain,Math.min(.187,speed*.295)*onFloor)
   set(this.air.gain,(p.jump>0?.099:.016)*speed+.014*p.boost*prefs.boostVolume)
   set(this.air.f.frequency,1270+speed*1030)
   set(this.scrape.gain,p.wall>0?.258*speed:0,.031)
   set(this.scrape.f.frequency,1060+717*speed+180*Math.sin(now*43))
   const slip=clamp(Math.abs(p.slip||0)*1.8)
   set(this.tyres.gain,onFloor*(p.smoke*(.066+.064*slip)+p.brake*.071*speed),.032)
   set(this.tyres.rate,.757+.25*speed+.128*slip+.028*Math.sin(now*12),.035)
   set(this.tyres.f.frequency,2460+950*slip)
   const tunnel=race.road?.tunnel?.(p.s)||0
   set(this.echo,.26*tunnel,.112)
 }
}

