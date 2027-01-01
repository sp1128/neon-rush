import {Studio} from './studio.js'
import {newFallback,LiteGarage,LiteRace} from './lite.js'
import {Garage} from './garage.js'
import {Pipeline} from './render.js'
import {uniforms,prepareScenery,setZone,Probe} from './sky.js'
import {Race,STEP} from './race.js'
import {toughest} from './debrief.js'
import {demonstration} from './demo.js'
import {RaceView} from './viewrace.js'
import {Controls} from './input.js'
import {protectDrivingSurface,bindTurnedMenu} from './gestures.js'
import {Hud} from './hud.js'
import {Sound} from './sound.js'
import {prepareSound} from './soundkit.js'
import {RoomLink} from './room-link.js'
import {waiting,runningMenu,scoreboard} from './room-ui.js'
import {prefs,remember,fetchGhost,recordRun} from './store.js'
import {install,syncLobby,$,chooseRace,settings,help,records,pause,results,updateSound,showMusic} from './layout.js'
import {icon,wordmark} from './icons.js'
import {tracks,cars,linked,validSeries} from './catalog.js'
import {presets} from './itinerary.js'
import {guidePanel} from './routes.js'
import {clamp,mod,damp,smooth,PI} from './util.js'

const display=window.raceScreen
function prefSection(index){
   const title=$('section'+index),body=title?.closest('.scroller')
   if(!body)return
   // In a turned stage, scrollIntoView may scroll the physical page sideways.
   // Both offsets are local to the same card and ignore its opening animation.
   body.scrollTop=title.offsetTop-body.offsetTop
}
const raf=()=>new Promise(ok=>requestAnimationFrame(ok))
async function withTimeout(task,ms){
 let timer
 try{
   return await Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('加载超时')),ms)})])
 }finally{clearTimeout(timer)}
}
const moving=['race','count','resume']
function restartGraphics(lite){
   prefs.lite=lite
   remember()
   const next=lite?'#lite':'#3d'
   if(location.hash!==next)location.hash=next
   location.reload()
}
// Auto first drops multi-sampling, then reduces the number of shaded pixels.
// Explicit presets never change while racing. High-DPI touch screens have
// separate memory limits to keep iOS and Android GPU allocations predictable.
const palettes=[
 {q:3,scale:3.66,limit:9400000,ss:1.35},
 {q:2,scale:3.17,limit:6280000,ss:1.11},
 {q:2,scale:3,limit:4380000},
 {q:1,scale:2.62,limit:4380000},
 {q:1,scale:2.37,limit:3140000},
 {q:1,scale:2.21,limit:2210000},
 {q:0,scale:1.97,limit:1680000},
 {q:0,scale:1.71,limit:1250000},
 {q:0,scale:1.47,limit:942000},
 {q:0,scale:1.21,limit:738000}
]
class Game{
 constructor(){
   this.demoRate=.5;this.phase='boot';this.modal='';this.time=0;this.last=0;this.lastDraw=-1;this.drawRemainder=0
   this.frameT=0;this.count=0;this.acc=0;this.gameOverT=0
   this.audio=new Sound()
   this.audio.onMusicState=state=>{
      if(this.modal==='settings')showMusic(state)
      if(state==='error')this.toast('当前浏览器暂时无法播放配乐')
   }
   this.level=2;this.fastWindows=0;this.lastDrop=-20;this.cooldowns=new Map();this.measureTime=0;this.samples=0;this.prev='';this.focus=null
   this.ctxLost=false
 }
 async init(){
   $('brand').innerHTML=wordmark
   if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)prefs.motion=false
   document.body.classList.toggle('reduce',!prefs.motion)
   if(location.hash==='#pass')Object.assign(prefs,{track:4,downhill:true,mode:0,series:null,precision:false})
   if(location.hash==='#peak')Object.assign(prefs,{track:6,series:presets[2].series.slice(),precision:true,mode:0})
   install()
   display.fit(prefs.landscape)
   this.hud=new Hud()
   this.controls=new Controls(this)
   this.protect=protectDrivingSurface()
   bindTurnedMenu()
   const entry=document.querySelector('meta[name="local-racing"]')?.content
   if(entry&&/^\/[0-9a-f]{12}\/race$/.test(entry)&&location.protocol==='http:')this.link=new RoomLink(this,entry)
   else if(location.protocol==='http:'||location.protocol==='https:')this.link=new RoomLink(this)
   const fonts=Promise.resolve().then(()=>document.fonts?.load&&Promise.all([document.fonts.load('900 49px Dash'),document.fonts.load('800 47px Tech'),document.fonts.load('900 44px Han','极夜竞速'),document.fonts.load('600 16px Han','转向')])).catch(()=>{})
   const low=(navigator.deviceMemory||8)<4||(navigator.hardwareConcurrency||8)<5
   this.level=low?(this.controls.touch?6:4):2
   const canvas=$('screen')
   let u
   const lite=location.hash==='#lite'||(prefs.lite&&location.hash!=='#3d')
   try{
      if(lite)throw new Error('lite')
      this.loading('准备 3D 车库')
      const opts={alpha:false,antialias:false,powerPreference:'high-performance',stencil:false,preserveDrawingBuffer:false}
      const context=canvas.getContext('webgl2',opts)||canvas.getContext('webgl',opts)
      if(!context)throw new Error('lite')
      this.pipe=new Pipeline(canvas,context)
      u=this.u=await withTimeout(uniforms(),6800)
      this.probe=new Probe(u,this.controls.touch?256:512)
      this.garage=new Garage(u,this.pipe,this.probe,prefs.type,prefs.paints[prefs.type])
      if(context.isContextLost())throw new Error('context')
   }catch{
      this.loading('准备轻量车库')
      try{this.pipe?.r.dispose();this.pipe?.r.forceContextLoss()}catch{}
      this.probe=null
      const fresh=canvas.cloneNode(false)
      canvas.replaceWith(fresh)
      this.pipe=await withTimeout(newFallback(fresh,prefs.type),8000)
      u=this.u={size:{value:{set(){}}},maxVis:{},pulse:{},tunnel:{}}
      this.garage=new LiteGarage(u,this.pipe,null,prefs.type,prefs.paints[prefs.type])
      document.body.classList.add('lite')
   }
   await Promise.race([fonts,new Promise(done=>setTimeout(done,400))])
   this.garage.velocity=0
   this.studio=new Studio(this)
   this.bind()
   this.toLobby()
   setTimeout(()=>this.link?.autoJoin(),0)
   if(prefs.sound)prepareSound()
   if(location.hash==='#sound'||location.hash==='#music'){
      this.redraw()
      this.openPanel('settings')
      prefSection(location.hash==='#music'?3:1)
   }
   if(this.pipe.lite)$('paintName').title='轻量模式'
   requestAnimationFrame(t=>this.loop(t))
 }
 fail(note,err){
   if(err)console.error(err)
   this.protect?.(false);window.watchStart?.(0);this.phase='error';this.audio.setDrive(false)
   $('liteRetry').hidden=!!this.pipe?.lite||location.hash==='#lite'
   $('error').hidden=false;$('loader').hidden=true;$('reason').textContent=note
 }
 bind(){
   let resizeFrame,settle
   const onResize=()=>{
      if(display.fit(prefs.landscape))this.controls.clear()
      clearTimeout(settle)
      if(resizeFrame)cancelAnimationFrame(resizeFrame)
      resizeFrame=requestAnimationFrame(()=>{
        this.resize();this.redraw()
        // When paused, WebKit may still present its pre-rotation back buffer.
        if(this.pipe?.keepOrientation){
           const repaint=()=>{if(!moving.includes(this.phase)&&!this.ctxLost)this.redraw()}
           resizeFrame=requestAnimationFrame(()=>{repaint();resizeFrame=requestAnimationFrame(repaint)})
           // If WebKit presents the old frame after a busy rotation,
           // repaint a stationary race once the viewport has settled.
           if(this.view&&!moving.includes(this.phase))settle=setTimeout(()=>{
              if(!document.hidden&&this.view)repaint()
           },330)
        }
      })
   }
   display.ready()
   window.addEventListener('resize',onResize)
   window.addEventListener('orientationchange',onResize)
   window.screen.orientation?.addEventListener?.('change',onResize)
   window.visualViewport?.addEventListener('resize',()=>{if(window.visualViewport.scale<=1.001)onResize()})
   document.addEventListener('fullscreenchange',()=>{
      let active=!!document.fullscreenElement
      let btn=document.querySelector('[data-do=expand]')
      btn.innerHTML=icon(active?'shrink':'expand');btn.title=active?'退出全屏':'全屏'
      btn.setAttribute('aria-label',btn.title)
      if(active)display.request()
      else display.release()
      onResize()
   })
   document.addEventListener('click',e=>{
      const b=e.target.closest('button[data-do]')
      if(!b||b.disabled)return
      if(e.detail)b.blur()
      this.action(b.dataset.do,b)
   })
   document.addEventListener('input',e=>{
      const key=e.target.id
      if(!['volume','boostVolume','effectsVolume','motorVolume','musicVolume','keyOpacity'].includes(key))return
      prefs[key]=+e.target.value/100
      if(key==='keyOpacity')this.hud.layout()
      else{
        if(key==='volume')prefs.sound=prefs.volume>0
        this.audio.enable();this.audio.updateVolume();updateSound()
      }
      $(key+'Text').textContent=e.target.value+'%'
      remember()
   })
   $('modal').addEventListener('click',e=>{
      if(e.target===$('modal')&&!['pause','results'].includes(this.modal))this.action('close')
   })
   $('screen').addEventListener('webglcontextlost',e=>{
      e.preventDefault();this.ctxLost=true;this.background()
      this.loading('正在恢复画面')
      this.restoreTimer=setTimeout(()=>{
         if(this.ctxLost)this.fail('图形设备暂未恢复。可以切换至轻量模式继续游戏。')
      },7600)
   })
   $('screen').addEventListener('webglcontextrestored',()=>{
      this.ctxLost=false
      clearTimeout(this.restoreTimer)
      if(this.phase==='error')return
      try{
         if(this.link?.match){
            this.link.leave('画面已恢复，请重新加入房间')
            return
         }
         this.resize()
         if(this.view)this.view.light();else this.garage.light()
         this.redraw();window.watchStart?.(0);$('loader').hidden=true
      }catch{this.fail('画面恢复失败，请重新加载。')}
   })
   window.addEventListener('pageshow',e=>{if(e.persisted)onResize()})
 }
 redraw(){
   if(!this.pipe||this.ctxLost)return
   if(this.view){
      this.view.frame(0,this.introVal(),this.gameOverT?clamp(this.gameOverT/1.45):0)
      this.hud.resize()
   }else if(this.garage)this.garage.draw(prefs.motion?this.time:0,0)
 }
 resetTimer(){
   this.last=performance.now()
   this.samples=0;this.measureTime=0
 }
 resize(){
   if(!this.pipe||!this.u)return
   if(display.fit(prefs.landscape))this.controls?.clear()
   const menu=!this.view,w=display.width,h=display.height
   const automatic=prefs.quality==='auto'
   // Dense screens already have enough physical samples for native edges.
   // Start those races with native shading. Keep MSAA on explicit presets.
   const dense=w*h*devicePixelRatio**2>1780000||devicePixelRatio>1.76
   this.qualityCeiling=dense?3:2
   if(automatic&&!menu)this.level=Math.max(this.level,this.qualityCeiling)
   const n=automatic?(menu?(this.controls.touch&&dense?3:2):this.level):[7,5,1,0][prefs.quality]??2
   const {q,scale,limit,ss=1}=palettes[n]
   const touch=this.controls.touch
   const cap=touch?Math.min(limit,[5400000,4350000,2700000,2490000,2070000,1830000,1430000,1090000,810000,652000][n]):limit
   let density=(devicePixelRatio||1)*ss
   if(!this.pipe.lite&&!this.pipe.r.capabilities.isWebGL2&&q>1)density*=1.13
   const ratio=clamp(Math.min(density,scale,Math.sqrt(cap/(w*h))),.24,4)
   this.pipe.resize(w,h,ratio,q,menu)
   this.u.size.value.set(this.pipe.w,this.pipe.h)
   this.u.maxVis.value=q===0?306:q===1?399:q===2?465:535
   if(this.view){this.view.touch=this.controls.touch;this.view.far=touch?prefs.camera:prefs.camera===1?1:0;this.view.resize(w,h);this.hud.resize()}
   this.garage.resize(w,h)
   if($('resolution'))$('resolution').textContent=this.pipe.w+' × '+this.pipe.h
   this.resetTimer()
 }
 adapt(dt){
   if(prefs.quality!=='auto'||this.pipe.lite||dt<.001)return
   // Slow frames carry information too. Bound their weight so a single
   // shader compile or viewport change never forces a quality drop.
   dt=Math.min(dt,.24)
   const grid=this.phase==='count'
   if(grid){
      if(this.count>(this.race.lesson?1.63:2.71)||this.count<.53)return
   }else if(this.phase!=='race'||this.race.time<.32)return
   this.measureTime+=dt;this.samples++
   if(this.samples<3||this.measureTime<(grid?.67:1.92))return
   const fps=this.samples/this.measureTime
   let n=this.level
   const now=performance.now()*.001
   if(fps<(grid?48:45)||n===2&&fps<50){
     if(fps<10)n=Math.min(9,n+3)
     else if(n===2)n=3
     else n=Math.min(9,n+(fps<28?2:1))
     this.lastDrop=now
     this.fastWindows=0
     const cost=this.level===2?72:24
     this.cooldowns.set(this.level,now+cost)
   }else if(!grid){
      this.fastWindows=fps>57.2?this.fastWindows+1:0
      if(this.fastWindows>=5&&n>this.qualityCeiling&&now-this.lastDrop>14&&now>(this.cooldowns.get(n-1)||0)){
         n--;this.fastWindows=0
      }
   }
   if(n!==this.level){this.level=n;this.resize()}
   this.samples=0;this.measureTime=0
 }
 loading(note,timeout=23000){
   window.watchStart?.(timeout)
   $('loadingNote').textContent=note
   $('loader').hidden=false
 }
 reveal(){
   window.watchStart?.(0)
   $('error').hidden=true
   $('loader').hidden=true
   $('transition').style.transition='none'
   $('transition').style.opacity='.89'
   requestAnimationFrame(()=>{requestAnimationFrame(()=>{
      $('transition').style.removeProperty('transition')
      $('transition').style.opacity='0'
   })})
 }
 toast(label){
   let toast=$('toast')
   toast.textContent=label;toast.classList.add('visible')
   clearTimeout(this.toastTimer)
   this.toastTimer=setTimeout(()=>toast.classList.remove('visible'),1530)
 }
 trapFocus(e){
   const all=[...$('card').querySelectorAll('button:not(:disabled),input')].filter(el=>el.offsetWidth>0)
   if(!all.length)return
   if(e.shiftKey&&[all[0],$('card')].includes(document.activeElement)){all[all.length-1].focus();e.preventDefault()}
   else if(!e.shiftKey&&document.activeElement===all[all.length-1]){all[0].focus();e.preventDefault()}
 }
 closePanel(){
   $('card').innerHTML=''
   $('modal').hidden=true
   $('home').inert=false;$('hud').inert=false
   this.modal=''
   this.protect(!!this.race&&!$('hud').hidden)
   if(this.focus?.isConnected)this.focus.focus({preventScroll:true})
   this.focus=null
 }
 openPanel(name,refresh=false){
   if(!this.modal)this.focus=document.activeElement?.tagName==='BUTTON'?document.activeElement:null
   this.modal=name
   this.protect(false)
   const render={
     setup:()=>chooseRace(this.draft,this.roomEditing),route:()=>guidePanel(this.draft,this.previewStage),guide:help,record:records,settings:()=>settings(!!this.view,this.pipe),
     pause:()=>pause(this.race),results:()=>results(this.race,this.record),
     room:()=>waiting(this.link),runningMenu,scoreboard:()=>scoreboard(this.link)
   }[name]
   if(!render)return
   let old=$('card').querySelector('.scroller')?.scrollTop||0
   let prev=document.activeElement?.dataset||{}
   $('card').innerHTML=render()
   if(name==='settings')showMusic(this.audio.score?.preview?(this.audio.score.playing?'playing':'loading'):'off')
   $('card').className=name==='pause'?'pauseBox':name
   $('modal').hidden=false;$('home').inert=true;$('hud').inert=true
   $('card').setAttribute('aria-label',$('card').querySelector('h2')?.textContent||'')
   $('card').focus({preventScroll:true})
   if(refresh){
      const scroller=$('card').querySelector('.scroller')
      if(scroller)scroller.scrollTop=old
      if(prev.do){
        const next=[...$('card').querySelectorAll('button')].find(b=>b.dataset.do===prev.do&&b.dataset.idx===prev.idx&&b.dataset.key===prev.key)
        next?.focus({preventScroll:true})
      }
   }
 }
 updatePrefs(){
   document.body.classList.toggle('reduce',!prefs.motion)
   this.audio.updateVolume()
   if(this.view){
     const r=this.race
     r.sensitivity=prefs.sensitivity;r.auto=prefs.auto;r.assist=prefs.assist
     r.driftStyle=prefs.driftStyle;r.manualMini=prefs.manualMini
     this.hud.layout()
     this.view.world.surface.signals.value=+prefs.hints
     this.hud.controls.classList.toggle('manual',!r.auto);this.hud.autoGas.hidden=r.auto
     this.view.far=this.controls.touch?prefs.camera:prefs.camera===1?1:0
     this.view.strength=prefs.motion?1:0
   }
   remember()
 }
 async action(id,b){
   if(['loading','boot','error','finish'].includes(this.phase))return
   const i=Number(b?.dataset.idx)
   if(id==='modelPrev'||id==='modelNext')id=id==='modelPrev'?'prev':'next'
   if(id!=='sound')this.audio.enable()
   if(!['sound','prev','next','start','restart','listen','listenMusic','song','boostTone'].includes(id))this.audio.cue('click')
   if(this.phase==='home'&&!this.modal){
      if(this.studio.handle(id,i)){
         if(id==='dismissStudio'||id==='nextPaint')syncLobby()
         return
      }
      if(this.studio.open&&!['prev','next'].includes(id))return
   }
   if(this.link?.handle(id,b))return
   if(this.modal==='settings'&&id==='prefJump'){
      prefSection(i);return
   }
   if(id==='orientation'||id==='displayMode'){
      const next=id==='orientation'?!prefs.landscape:i===0
      prefs.landscape=next
      remember()
      this.resize();this.redraw()
      if(next)display.request()
      if(this.modal==='settings'){
         this.openPanel('settings',true)
         prefSection(2)
      }
      this.toast(next?'已开启自动横屏':'已跟随设备方向')
      return
   }
   if(this.modal==='settings'&&id==='song'){
      if(!Number.isInteger(i)||i<0||i>3)return
      prefs.song=i
      remember()
      this.audio.updateVolume()
      showMusic(this.audio.score?.preview?(this.audio.score.playing?'playing':'loading'):'off')
      return
   }
   if(this.modal==='settings'&&id==='listenMusic'){
      if(!prefs.sound||!prefs.volume)return this.toast('请先调高总音量')
      if(!prefs.music)return this.toast('请先开启比赛音乐')
      if(!prefs.musicVolume)return this.toast('请先调高音乐音量')
      if(!this.audio.ctx)return this.toast('当前浏览器无法播放声音')
      this.audio.previewMusic()
      return
   }
   if(this.modal==='settings'&&id==='boostTone'){
      this.audio.endJetPreview()
      prefs.boostTone=i===1?1:0
      remember()
      for(const el of $('card').querySelectorAll('[data-do="boostTone"]')){
         el.setAttribute('aria-pressed',String(Number(el.dataset.idx)===prefs.boostTone))
      }
      // A/B the same manoeuvre if the player has recently auditioned one.
      if(this.previewIndex!=null&&prefs.sound&&prefs.boostVolume&&prefs.volume&&this.audio.ctx){
         this.audio.preview(this.previewIndex)
      }
      return
   }
   if(this.modal==='settings'&&id==='listen'){
      if(!prefs.sound||!prefs.volume)return this.toast('请先调高总音量')
      if(!prefs.boostVolume)return this.toast('请先调高喷射声')
      if(!this.audio.ctx)return this.toast('当前浏览器无法播放声音')
      this.previewIndex=i
      this.audio.preview(i)
      return
   }
   if(this.modal==='settings'&&(id==='close'||id==='home')){this.audio.endPreview();this.previewIndex=null}
   if(id==='close'){
     if(this.modal==='setup'&&this.roomEditing){
        this.roomEditing=false;this.openPanel('room');return
     }
     if(this.modal==='route'){
        this.openPanel('setup')
        $('card').querySelector('.scroller').scrollTop=this.setupScroll||0
        $('card').querySelector('[data-do=route]').focus({preventScroll:true})
        return
     }
     if(this.modal==='pause')return this.resume()
     if(this.modal==='results')return this.toLobby()
     if(this.phase==='paused')this.openPanel('pause')
     else this.closePanel()
     return
   }
   if(id==='prev'||id==='next'){
      if(this.phase!=='home'||this.modal)return
      prefs.type=mod(prefs.type+(id==='prev'?-1:1),cars.length)
      const change=this.garage.select(prefs.type,prefs.paints[prefs.type])
      if(this.pipe.lite&&change)change.catch(()=>this.fail('车辆预览未能加载，请重新打开完整网页。'))
      this.garage.offset=!prefs.motion||this.studio.open?0:id==='prev'?-.21:.21
      if(this.studio.open)this.studio.aim(this.studio.part,false)
      this.audio.cue('car');remember();syncLobby()
      $('carName').classList.remove('swapping')
      void $('carName').offsetWidth
      $('carName').classList.add('swapping')
   }else if(id==='paint'){
      let paint=Number(b.dataset.paint)
      prefs.paints[prefs.type]=paint
      this.garage.car.recolor(paint)
      syncLobby();remember()
   }else if(id==='sound'){
      prefs.sound=!prefs.sound
      if(prefs.sound&&prefs.volume===0)prefs.volume=.6
      this.audio.enable();this.audio.updateVolume();this.audio.cue('click')
      updateSound();remember();this.toast(prefs.sound?'音效已开启':'已静音')
   }else if(id==='expand'){
      try{
        if(document.fullscreenElement||document.webkitFullscreenElement){
           await (document.exitFullscreen||document.webkitExitFullscreen).call(document)
        }else{
           let el=document.documentElement
           await (el.requestFullscreen||el.webkitRequestFullscreen).call(el)
        }
      }catch{this.toast('当前浏览器未允许全屏')}
   }else if(id==='raceSetup'||id==='editSeries'){
      if(id==='editSeries')this.toLobby()
      this.roomEditing=false
      this.draft={...prefs,series:prefs.series?.slice()||null};this.openPanel('setup')
   }else if(this.modal==='setup'&&['format','precision','clearSeries','earlier','itinerary'].includes(id)){
      const d=this.draft
      if(id==='format'){
         if(i===1&&!d.series){d.series=[d.track];if(d.mode===2)d.mode=0}
         if(i===0)d.series=null
      }else if(id==='precision')d.precision=!d.precision
      else if(id==='clearSeries')d.series=[]
      else if(id==='itinerary')d.series=presets[i].series.slice()
      else if(id==='earlier'&&i>0&&i<d.series.length){
         const x=d.series.splice(i,1)[0];d.series.splice(i-1,0,x)
      }
      if(d.series?.length)d.track=d.series[0]
      this.openPanel('setup',true)
   }else if(id==='course'&&this.modal==='setup'&&this.draft.series){
      const d=this.draft,arr=d.series
      const k=arr.indexOf(i)
      if(k>=0)arr.splice(k,1)
      else if(arr.length<4)arr.push(i)
      else return this.toast('最多串联 4 张地图，先点已选地图移除')
      if(arr.length)d.track=arr[0]
      this.openPanel('setup',true)
   }else if(id==='length'&&this.modal==='setup'){
      this.draft.downhill=i===0
      if(i)this.draft.laps=i
      this.openPanel('setup',true)
   }else if(['course','mode','level','laps','ghost','exercise'].includes(id)){
      let prop={course:'track',level:'difficulty'}[id]||id
      this.draft[prop]=id==='laps'?i+1:id==='ghost'?!!i:i
      this.openPanel('setup',true)
   }else if(id==='route'&&this.modal==='setup'){
      this.previewStage=this.draft.mode===2?this.draft.exercise:0
      this.setupScroll=$('card').querySelector('.scroller').scrollTop
      this.openPanel('route')
   }else if(id==='previewStage'&&this.modal==='route'){
      this.previewStage=i;this.openPanel('route',true)
   }else if((id==='tryStage'||id==='showDemo')&&this.modal==='route'){
      Object.assign(prefs,this.draft,{mode:2,exercise:this.previewStage});remember();syncLobby()
      await this.start(id==='showDemo')
   }else if(id==='showDemo'&&this.race?.lesson&&['results','pause'].includes(this.modal)){
      await this.start(true)
   }else if(id==='demoSpeed'&&this.race?.demo){
      this.demoRate=this.demoRate>=1 ? .5 : this.demoRate+.25
      this.race.demo.rate=this.demoRate
      this.hud.demoSpeed.textContent=this.demoRate+'×'
      this.hud.demoSpeed.setAttribute('aria-label','示范速度 '+this.demoRate+' 倍，点击切换')
   }else if(id==='apply'){
      const d=this.draft
      if(d.series&&!validSeries(d.series))return this.toast('请选 2 到 4 张不同地图')
      if(this.roomEditing){
          this.roomEditing=false
          this.link.send('set',{track:d.track,laps:d.series?1:d.laps,precision:!!d.precision,series:d.series})
          this.openPanel('room');return
      }
      Object.assign(prefs,this.draft);remember();syncLobby();this.closePanel()
   }else if(['guide','settings','record'].includes(id))this.openPanel(id)
   else if(['quality','sensitivity','cameraPref','toggle','driftStyle','buttonSize','padStyle','miniMode'].includes(id)){
      if(id==='quality')prefs.quality=['auto',0,1,2,3][i]
      else if(id==='sensitivity')prefs.sensitivity=[.81,1,1.21][i]
      else if(id==='cameraPref')prefs.camera=i
      else if(id==='miniMode')prefs.manualMini=!!i
      else if(id==='buttonSize'||id==='driftStyle'||id==='padStyle')prefs[id]=i
      else prefs[b.dataset.key]=!prefs[b.dataset.key]
      this.updatePrefs();this.openPanel('settings',true)
      if(id==='quality'||id==='cameraPref'){this.resize();this.redraw()}
   }else if(id==='recover'&&this.modal==='pause'&&!this.race?.demo){
      this.resume();this.controls.input.reset=true
   }else if(id==='retryStage'&&this.race?.lesson)await this.start()
   else if(id==='camera'){
      prefs.camera=(prefs.camera+1)%(this.controls.touch?3:2);this.updatePrefs()
      this.toast([this.controls.touch?'竞速视角':'标准视角','远景视角','近景视角'][prefs.camera])
   }else if(id==='renderer'&&!this.view)restartGraphics(!this.pipe.lite)
   else if(id==='nextRace'&&this.modal==='results'){
      prefs.track=mod(prefs.track+1,tracks.length);remember()
      await this.start()
   }else if(id==='trainMistake'&&this.modal==='results'){
      const target=toughest(this.race)
      if(!target)return
      prefs.mode=2;prefs.exercise=target.idx;remember()
      await this.start()
   }else if(id==='nextLesson'&&this.modal==='results'){
      prefs.exercise=mod(prefs.exercise+1,3)
      if(!prefs.exercise)prefs.track=mod(prefs.track+1,tracks.length)
      remember()
      await this.start()
   }else if(id==='start'||id==='restart')await this.start()
   else if(id==='pause')this.pause()
   else if(id==='resume')this.resume()
   else if(id==='home')this.toLobby()
 }
 toLobby(){
   this.closePanel();this.controls.clear();this.audio.setDrive(false)
   this.protect(false);this.roomEditing=false;this.phase='home';this.gameOverT=0
   if(this.view){
      const reuse=!this.race.series&&!this.race.precision
      this.cached=reuse?this.view.world:null
      this.view.dispose(!reuse);this.view=null
   }
   this.race=null
   this.u.pulse.value=0;this.u.tunnel.value=0
   if(!this.pipe.lite)setZone(this.u,0,true)
   $('hud').hidden=true;$('home').hidden=false
   syncLobby()
   this.resize()
   this.garage.light()
   this.garage.draw(prefs.motion?this.time:0,0)
   this.reveal();this.resetTimer()
 }
 async start(demo=false){
   if(this.phase==='loading')return
   display.request()
   this.phase='loading';this.closePanel();this.controls.clear()
   this.audio.cue('car')
   const match=this.link?.match,setup=match||prefs
   const series=linked(setup)?setup.series:null,track=series?.[0]??setup.track
   this.audio.newRace(track)
   this.loading(series?'准备串联赛 · '+series.length+' 张地图':'进入'+tracks[track].name)
   await raf();await raf()
   if(this.phase!=='loading'||match!==this.link?.match)return
   try{
      await withTimeout(this.pipe.lite?this.pipe.prepare(track,series):prepareScenery(this.u,track,series),8800)
      if(this.phase!=='loading'||match!==this.link?.match)return
      const race=this.race=match?this.link.launch():demo?demonstration(track,prefs.exercise,this.demoRate):new Race({...prefs,paint:prefs.paints[prefs.type],ghost:fetchGhost()})
      if(this.cached&&(race.series||race.precision||this.cached.index!==track)){this.cached.dispose();this.cached=null}
      if(this.view&&(race.series||this.view.race.series||race.precision||this.view.race.precision||this.view.world.index!==track)){this.view.dispose();this.view=null}
      if(this.view)this.view.reset(race)
      else this.view=new (this.pipe.lite?LiteRace:RaceView)(this.u,this.pipe,this.probe,race,this.cached)
      this.cached=null
      this.view.strength=prefs.motion?1:0;this.view.far=this.controls.touch?prefs.camera:prefs.camera===1?1:0
      this.view.world.surface.signals.value=+prefs.hints
      this.view.dist=prefs.camera
      this.count=race.demo?1:race.lesson?1.8:3;this.prevCount=Math.ceil(this.count);this.gameOverT=0
      this.acc=0
      $('home').hidden=true
      this.hud.attach(race);this.protect(true)
      this.resize();this.view.light();this.view.frame(0,this.introVal(true))
      await raf()
      if(this.phase!=='loading'||match!==this.link?.match)return
      if(match){this.link.loaded();return}
      this.phase='count';this.audio.setDrive(true);this.audio.cue('count')
      this.reveal()
      this.resetTimer()
      if(document.hidden)this.pause()
   }catch(err){this.link?.disconnect();this.fail('赛道加载失败，请重新加载游戏。',err)}
 }
 introVal(start=false){return !this.link?.match&&!this.race?.lesson&&prefs.motion&&(start||this.phase==='count'||this.phase==='paused'&&this.prev==='count')?smooth(.81,3,this.count):0}
 pause(){
   if(!moving.includes(this.phase))return
   this.prev=this.phase;this.phase='paused';this.controls.clear()
   this.audio.setDrive(false)
   this.openPanel('pause')
 }
 background(){
   this.audio.endPreview()
   if(this.link?.match){
      if(this.ctxLost){this.audio.setDrive(false);this.link.disconnect();return}
      if(document.hidden)this.audio.setDrive(false)
      return
   }
   if(moving.includes(this.phase))this.pause()
   else if(this.phase==='finish')this.complete()
 }
 resume(){
   if(this.phase!=='paused')return
   this.closePanel();this.controls.clear()
   this.phase=this.prev==='count'?'count':'resume'
   if(this.phase==='resume'){this.count=.91;this.prevCount=1;this.audio.cue('count')}
   this.hud.lastCount=null;this.audio.setDrive(true)
   this.resetTimer()
 }
 onFinish(){
    if(this.link?.match)this.closePanel()
    else this.record=this.race.demo?null:recordRun(this.race)
    this.protect(false);this.phase='finish';this.gameOverT=0
    this.controls.clear();this.audio.setDrive(false)
    $('hud').hidden=true
 }
 complete(){
   this.phase='results';this.openPanel(this.link?.match?'scoreboard':'results')
 }
 dispatch(){
    for(let e of this.race.events){
       this.hud.event(e)
       this.audio.cue(e.name,e.value,e.aux)
       if(e.name==='land')this.view.shake=.089
       if(e.name==='contact')this.view.shake=.045
       if(prefs.vibration&&this.controls.touch&&navigator.vibrate&&(e.name==='wall'||e.name==='nitro'))navigator.vibrate(e.name==='wall'?28:16)
       if(e.name==='finish')this.onFinish()
    }
    this.race.events.length=0
 }
 advance(dt,elapsed=dt){
   if(this.race?.demo&&this.phase==='race')dt*=this.race.demo.rate
   if(this.link?.match){
      this.link.tick(dt)
      if(!this.view)return
   }else if(this.phase==='count'||this.phase==='resume'){
      // Use elapsed time for a stationary countdown even on a slow phone.
      // The first physics frame remains bounded, so the car does not jump.
      this.count-=Math.min(.46,elapsed)
      if(this.count<=0){
         this.phase='race'
         this.acc=clamp(-this.count,0,.095);this.count=0;this.samples=this.measureTime=0;this.audio.cue('go')
      }else if(this.prevCount!==Math.ceil(this.count)){
         this.prevCount=Math.ceil(this.count);this.audio.cue('count')
      }
   }else{
      this.acc+=dt
      const steps=Math.floor(this.acc/STEP)
      if(steps){
         this.controls.consume(steps,(input,n)=>{
            for(let i=0;i<n&&!this.race.result;i++)this.race.step(this.race.demo?.next()||input)
         })
         this.acc-=steps*STEP
      }
      this.dispatch()
   }
   if(this.phase!=='finish'){
     this.hud.frame(dt,this.phase,this.count)
     this.audio.update(this.race,this.time,this.phase!=='race')
   }
   this.view.frame(dt,this.introVal(),0,clamp(this.acc/STEP))
   if(this.race.peers)this.hud.identify(this.view)
 }
 coast(dt){
    this.gameOverT+=dt
    let t=clamp(this.gameOverT/(this.race.lesson ? .57 : 1.52))
    for(let a of this.race.all){
      a.v*=Math.exp(-dt*2.23);a.s+=a.v*dt*.34
      a.air*=Math.exp(-dt*6)
      a.slip*=Math.exp(-dt*6);a.angle*=Math.exp(-dt*4)
      a.boost*=Math.exp(-dt*5);a.flash=0;a.smoke=0
      a.hit=0
    }
    this.view.frame(dt,0,prefs.motion&&!this.race.lesson?t:0)
    if(t===1)this.complete()
 }
 loop(t){
   let delta=Math.max(0,(t-this.last)*.001)
   this.last=t
   const dt=Math.min(delta,.13)
   if(!document.hidden&&!this.ctxLost){
      this.time+=dt
      if(this.phase==='home'&&!this.modal){
         const g=this.garage,drag=this.controls.drag
         const adjusting=this.studio.step(dt)
         const rotating=drag||adjusting||Math.abs(g.velocity)>.012||Math.abs(g.offset)>.001
         if(!drag){
            g.angle+=g.velocity*dt
            g.velocity=damp(g.velocity,0,5.72,dt)
         }
         g.offset=damp(g.offset,0,9.64,dt)
         if(rotating||t-this.lastDraw>=(prefs.motion?39:250)){
            this.lastDraw=t
            g.draw(prefs.motion?this.time:0,Math.min(.13,delta+this.drawRemainder),!!rotating||this.frameT%5===0)
            this.drawRemainder=0
            this.frameT++
         }else this.drawRemainder+=dt
      }else if(moving.includes(this.phase)){
         this.advance(dt,delta)
         this.adapt(delta)
      }else if(this.phase==='finish')this.coast(dt)
   }
   requestAnimationFrame(v=>this.loop(v))
 }
}

const game=new Game()
$('retry').onclick=()=>location.reload()
$('liteRetry').onclick=()=>restartGraphics(true)
game.init().catch(e=>{
   if(game.pipe&&!game.pipe.lite&&location.hash!=='#lite')return restartGraphics(true)
   game.fail('未能打开游戏。请用 iPhone 相机扫描电脑上的二维码，在 Safari 中打开。若已在浏览器中，请重新加载完整网页。',e)
})
if(typeof __TEST__!=='undefined'&&__TEST__)window.testGame=game
