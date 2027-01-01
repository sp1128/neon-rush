import {tracks,linked} from './catalog.js'
import {prefs} from './store.js'
import {barrierAt} from './itinerary.js'
import {makeTrial,encodeInput,move,poseKeys,Hz} from './grid.js'
import {mod,lerp,clamp,damp} from './util.js'

const messages={busy:'房间里正在比赛，请等本场结束后再加入。',full:'房间已有 6 位车手，暂时没有空位。',invalid:'车辆设置不可用，返回车库再试一次。'}
const unavailable='连接已断开，请检查网络后重试。'
const now=()=>performance.now()
const roomAlphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function readRoomCode(){
   const code=(new URLSearchParams(location.search).get('room')||'').toUpperCase()
   return /^[A-Z0-9]{6,10}$/.test(code)?code:''
}
function makeRoomCode(){
   const bytes=crypto.getRandomValues(new Uint8Array(8))
   return Array.from(bytes,n=>roomAlphabet[n%roomAlphabet.length]).join('')
}
export class RoomLink{
 constructor(g,legacyPath=null){
   this.g=g;this.path=legacyPath;this.match=null
   this.legacy=legacyPath!==null;this.code='';this.shareUrl=''
   this.people=[];this.error=''
   window.addEventListener('pagehide',()=>this.disconnect())
   window.addEventListener('pageshow',e=>{
     if(e.persisted&&(this.match||g.modal==='room'||g.roomEditing))this.leave()
   })
   document.addEventListener('visibilitychange',()=>{
     if(!this.match||!['count','race'].includes(this.g.phase))return
     if(!document.hidden)this.g.audio.setDrive(true,this.match.track)
   })
 }
 send(...m){
    if(this.sock?.readyState===1)this.sock.send(JSON.stringify(m))
 }
 disconnect(){
    clearInterval(this.heartbeat);clearTimeout(this.connectTimer)
    const sock=this.sock
    if(sock){sock.onclose=sock.onmessage=sock.onopen=null;sock.close()}
    this.sock=null
 }
 leave(message=''){
    this.disconnect()
    this.match=null
    this.g.toLobby()
    if(message)this.g.toast(message)
 }
 autoJoin(){
    if(this.legacy||!readRoomCode())return false
    this.join()
    return true
 }
 async shareRoom(){
    const {code,shareUrl}=this
    if(this.legacy||!code||!shareUrl||this.id==null||this.sock?.readyState!==1)return
    if(typeof navigator.share==='function'){
       try{
          await navigator.share({
             title:'极夜竞速 · 好友对战',
             text:'来和我一起赛车，房间码 '+code,
             url:shareUrl
          })
          return
       }catch{}
    }
    try{
       await navigator.clipboard.writeText(shareUrl)
       this.g.toast('邀请链接已复制，发给好友即可')
    }catch{
       this.g.toast(shareUrl)
    }
 }
 join(){
   this.disconnect()
   this.people=[];this.config=null;this.id=null;this.error=''
   this.g.openPanel('room')
   this.offset=null;this.bestRtt=Infinity
   const problem=reason=>{
      this.disconnect()
      this.error=messages[reason]||unavailable
      if(this.match){
         if(this.final&&this.g.modal==='scoreboard')this.g.toast('连接已断开')
         else this.leave('联机中断，已返回车库')
      }else if(this.g.modal==='room'||this.g.roomEditing){this.g.roomEditing=false;this.g.openPanel('room',true)}
   }
   let s
   try{
      let socketUrl
      if(this.legacy){
         socketUrl='ws://'+location.host+this.path
      }else{
         const code=readRoomCode()||makeRoomCode()
         this.code=code
         this.shareUrl=location.origin+location.pathname+'?room='+code
         const url=new URL(location.href)
         url.searchParams.set('room',code)
         history.replaceState(history.state,'',url.href)
         socketUrl=(location.protocol==='https:'?'wss://':'ws://')+location.host+location.pathname.replace(/index\.html$/,'')+'room?code='+code
      }
      s=this.sock=new WebSocket(socketUrl)
   }catch{return problem('')}
   this.connectTimer=setTimeout(()=>problem(''),8500)
   s.onopen=()=>{
      const {track,laps,type,paints,auto,assist,sensitivity,manualMini,driftStyle}=prefs
      this.send('hello',{track,laps:linked(prefs)?1:laps,series:linked(prefs)?prefs.series:null,precision:prefs.mode!==2&&prefs.precision,type,paint:paints[type],auto,assist,sensitivity,manualMini,driftStyle})
      const ping=()=>{if(s===this.sock)this.send('ping',now())}
      ping();setTimeout(ping,100);setTimeout(ping,390)
      this.heartbeat=setInterval(ping,2200)
   }
   s.onmessage=e=>{
      try{this.receive(...JSON.parse(e.data))}catch(err){console.error(err);problem('')}
   }
   s.onclose=e=>problem(e.reason)
 }
 receive(kind,a,b){
    const g=this.g
    if(kind==='pong'){
       const t=now(),rtt=t-a
       if(rtt<this.bestRtt){this.offset=b-(t+a)*.5;this.bestRtt=rtt}
    }else if(kind==='id'){
       clearTimeout(this.connectTimer);this.id=a
       if(!this.legacy&&g.modal==='room')g.openPanel('room',true)
    }else if(kind==='room'){
       this.config=a;this.people=b
       if(g.modal==='room')g.openPanel('room',true)
    }else if(kind==='load'){
       this.board=null;this.final=false
       this.match={...a,seats:b};this.goAt=0
       this.queue=[];this.pending=0;this.frames=0
       g.start()
    }else if(kind==='abort'){
       this.match=null
       g.toLobby();g.openPanel('room')
       g.toast('有车手未能就位，请重新准备')
    }else if(kind==='go'&&this.match){
       this.goAt=this.offset===null?now()+3230:a-this.offset
       g.count=3;g.phase='count';g.prevCount=3
       g.audio.setDrive(!document.hidden,this.match.track);g.audio.cue('count')
       g.reveal();g.resetTimer()
    }else if(kind==='pose'&&this.match&&!this.final){
       const car=g.race?.peers?.find(o=>o.id===a)
       if(!car||car.finished||car.withdrawn)return
       car.samples.push(b)
       if(car.samples.length>10)car.samples.shift()
    }else if(kind==='scores'&&this.match){
       this.board=a;this.final=b
       const race=g.race
       for(let car of race.peers){
          const [,finish,withdrawn,splits]=a.find(q=>q[0]===car.id)
          if(splits)car.splits=splits
          if(finish&&!car.finished){
             car.finished=finish;car.s=race.goal;car.v=65
          }else if(withdrawn){
             car.withdrawn=true;car.hidden=true;car.s=-1e7
          }
       }
       if(b&&!race.result){
          g.controls.clear();g.audio.setDrive(false)
          g.gameOverT=0;g.phase='results'
          document.getElementById('hud').hidden=true;g.openPanel('scoreboard')
       }else if(g.modal==='scoreboard')g.openPanel('scoreboard',true)
    }
 }
 launch(){
    return makeTrial(this.match,this.match.seats,this.id,true)
 }
 loaded(){
    this.g.phase='staging'
    this.g.loading('正在等待其他车手',37000)
    this.send('ping',now());this.send('loaded')
 }
 handle(name,b){
    const g=this.g
    if(name==='join'){this.join();return true}
    if(name==='close'&&['room','scoreboard'].includes(g.modal)||name==='quitRace'){
       this.leave();return true
    }
    if(g.modal==='room'){
       if(name==='shareRoom'){this.shareRoom();return true}
       const me=this.people.find(o=>o.id===this.id)
       if(!me)return true
       if(name==='editRoom'||name==='roomSeries'){
          if(this.people[0].id!==this.id)return true
          g.roomEditing=true
          g.draft={mode:0,exercise:0,precision:false,...this.config,series:this.config.series?.slice()||(name==='roomSeries'?[this.config.track]:null)}
          g.openPanel('setup')
          return true
       }
       if(name==='afterMap'||name==='priorMap')this.send('set',{...this.config,track:mod(this.config.track+(name==='afterMap'?1:-1),tracks.length),laps:this.config.laps})
       if(name==='roomLaps')this.send('set',{...this.config,track:this.config.track,laps:+b.dataset.idx+1})
       if(name==='ready')this.send('ready',!me.ready,this.config)
       if(name==='begin')this.send('begin',this.config)
       return true
    }
    if(!this.match)return false
    if(name==='pause'){
       g.controls.clear();g.openPanel('runningMenu');return true
    }
    if(g.modal==='runningMenu'&&(name==='close'||name==='keepRacing')){
       g.closePanel();return true
    }
    if(name==='again'&&this.final){
       if(!this.sock){this.leave('连接已断开');return true}
       this.match=null;g.toLobby();g.openPanel('room')
       this.send('back');return true
    }
    return name!=='camera'
 }
 tick(dt){
    const g=this.g,race=g.race,ms=now()-this.goAt
    if(ms<0){
       g.count=Math.min(3,-ms*.001)
       const n=Math.ceil(g.count)
       if(n!==g.prevCount){g.prevCount=n;g.audio.cue('count')}
       return
    }
    if(g.phase==='count'){
       g.phase='race';g.count=0;g.audio.cue('go')
    }
    const tick=Math.max(0,ms*.001*Hz),steps=Math.floor(tick)-this.frames
    if(steps>Hz*8){
       this.leave('离开时间过长，已退出本场')
       return
    }
    if(steps>0){
       g.controls.consume(steps,(buttons,n)=>{
          const mask=encodeInput(buttons)
          buttons.quick=buttons.nitro=buttons.reset=false;buttons.mini=0
          move(race,n,mask)
          this.queue.push(n,mask)
       })
       this.frames+=steps;this.pending+=steps
       if(this.pending>=6||race.result){
          this.send('cmd',this.queue)
          this.queue=[];this.pending=0
       }
    }
    g.acc=(tick-this.frames)/Hz
    // Remote frames have a short interpolation window, followed by a bounded
    // velocity estimate. Input and display on the local car never wait for Wi-Fi.
    for(const car of race.peers){
       if(car.withdrawn)continue
       if(car.finished){
          car.s+=car.v*dt
          car.slip=damp(car.slip,0,6,dt);car.smoke=0
          continue
       }
       const q=car.samples
       if(!q.length)continue
       const sample=tick-10
       while(q.length>2&&q[1][0]<sample)q.shift()
       const a=q[0],b=q[1]||a
       const ratio=clamp((sample-a[0])/Math.max(.001,b[0]-a[0]))
       for(let j=0;j<poseKeys.length;j++)car[poseKeys[j]]=lerp(a[j+1],b[j+1],ratio)
       const lag=clamp((tick-Math.max(a[0],Math.min(b[0],sample)))/Hz,0,.178)
       const factor=1-clamp(race.road.curve(car.s)*car.x,-.43,.43)
       car.s=Math.min(race.goal-.1,car.s+car.v*Math.cos(car.angle)*lag/factor)
       car.x=clamp(car.x+Math.sin(car.angle)*car.v*lag*.65,1.2-race.road.half(car.s),race.road.half(car.s)-1.2)
       const bnd=barrierAt(race.road,car.s)
       if(bnd)car.x=bnd.side*Math.min(bnd.edge-1.16,car.x*bnd.side)
    }
    g.dispatch()
 }
}
