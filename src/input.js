import {idleInput,STEP} from './race.js'
import {$,isTouch} from './layout.js'
import {clamp} from './util.js'
const keys={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyW:'gas',ArrowUp:'gas',KeyS:'brake',ArrowDown:'brake',Space:'drift',KeyX:'drift',ShiftLeft:'nitro',ShiftRight:'nitro',KeyN:'nitro',KeyR:'reset',KeyV:'mini',KeyJ:'mini'}
const raceStates=['count','resume','race']
export class Controls{
 constructor(game){
   this.game=game;this.pressed=new Map();this.swipes=new Map();this.surfaces=[...document.querySelectorAll('[data-drive]')]
   this.input=idleInput()
   this.touch=isTouch()
   document.body.classList.toggle('touch',this.touch)
   window.addEventListener('keydown',e=>this.key(e,true))
   window.addEventListener('keyup',e=>this.key(e,false))
   window.addEventListener('pointerdown',e=>{
      if(e.pointerType==='touch'&&!this.touch){
        document.body.classList.add('touch')
        this.touch=true;game.resize()
      }
   },{passive:true,capture:true})
   // Work in the stage's unscaled axes. Each finger owns its starting cluster,
   // and the geometry is captured before press animations can move it.
   window.addEventListener('pointerdown',e=>{
      if(!this.touch||e.button!==0||game.modal||game.race?.demo||!raceStates.includes(game.phase)||e.target.closest('[data-do]'))return
      const map=window.raceScreen.snapshot(),{x,y}=window.raceScreen.point(e,map)
      const boxes={}
      let key=e.target.closest('[data-drive]')?.dataset.drive||'',score=Infinity
      for(const surface of this.surfaces){
         const b=window.raceScreen.rect(surface,map),id=surface.dataset.drive
         if(!b.width)continue
         boxes[id]=b
         if(e.pointerType==='mouse'||e.target.closest('[data-drive]'))continue
         const dist=Math.max(b.left-x,x-b.right,b.top-y,y-b.bottom)
         const slop=id==='left'||id==='right'?Math.min(18,b.width*.21):Math.min(10,b.height*.14)
         if(dist<slop&&dist<score){key=id;score=dist}
      }
      if(!key||!boxes[key])return
      const target=this.surfaces.find(v=>v.dataset.drive===key)
      e.preventDefault()
      try{target.setPointerCapture(e.pointerId)}catch{}
      this.swipes.set(e.pointerId,{key,x,y,map,boxes,size:boxes[key].height})
      this.press(e.pointerId,key,e.timeStamp)
      if(!game.audio.ctx||game.audio.ctx.state!=='running')game.audio.enable()
   },{passive:false})
   window.addEventListener('pointermove',e=>{
      const swipe=this.swipes.get(e.pointerId)
      if(!swipe)return
      const {boxes:b,key,size}=swipe
      const modern=game.hud.el.dataset.pad==='race'
      const old=this.pressed.get(e.pointerId)
      const {x,y}=window.raceScreen.point(e,swipe.map)
      const within=(rect,gap=0)=>rect&&x>=rect.left-gap&&x<=rect.right+gap&&y>=rect.top-gap&&y<=rect.bottom+gap
      let next=old
      if(key==='left'||key==='right'){
         // No blank strip between the arrows and no vertical slip into brake.
         const edge=(b.left.right+b.right.left)*.5
         const threshold=Math.min(4,size*.046)
         if(x<b.left.left-size*.62||x>b.right.right+size*.65||y<b.left.top-size*.78||y>b.left.bottom+size*.75)next=''
         else if(x<edge-threshold||x>edge+threshold||!old)next=x<edge?'left':'right'
      }else if(key==='drift'){
         const up=(swipe.y-y)/size,dx=(swipe.x-x)/size
         if(modern&&within(b.nitro,-size*.093)&&up>.35){
            next='nitro'
         }else if(modern&&old==='nitro'){
            if(within(b.mini,-size*.06))next='mini'
         }else if(within(b.mini,-size*.071)&&dx>.33){
            // Slide directly from the handbrake into a small boost.
            next='mini'
         }else if(old==='mini'&&!within(b.drift,-size*.1)){
            if(within(b.nitro,-size*.085))next='nitro'
         }else if(modern&&within(b.brake,-size*.025)&&dx>.32)next='trail'
         else if(Math.abs(dx)<1.02&&up>-.83&&up<1.85){
            // In the racing layout, going up crosses the N2O button. Never
            // add a frame of brake on the way there. Brake is to the left.
            next=!modern&&up>(old==='trail'?.31:.58)&&Math.abs(dx)<.72?'trail':'drift'
         }else next=''
      }else if(key==='nitro'||key==='mini'){
         // A swipe between N2O and a small boost is intentional. Passing
         // through a gap or oscillating at the edge cannot double-fire.
         for(let id of ['mini','nitro'])if(id!==old&&within(b[id],-size*.09))next=id
      }else if(modern&&key==='brake'&&within(b.drift))next='drift'
      else if(key==='brake'&&(within(b.left)||within(b.right))){
         next=within(b.left)?'left':'right'
      }else next=within(b[key],size*.38)?key:''
      this.press(e.pointerId,next,e.timeStamp)
   },{passive:true})
   const up=e=>{
     this.swipes.delete(e.pointerId)
     if(e.type==='pointercancel')this.lastDriftPress=null
     if(this.pressed.delete(e.pointerId))this.sync(e.timeStamp,e.type!=='pointerup')
   }
   for(const t of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(t,up,true)
   // An interrupted iOS gesture can end without a matching pointerup.
   for(const t of ['touchend','touchcancel'])window.addEventListener(t,e=>{
      if(!e.touches||e.touches.length||!this.swipes.size)return
      for(const id of this.swipes.keys())this.pressed.delete(id)
      this.swipes.clear();this.sync(e.timeStamp,e.type==='touchcancel')
   },{capture:true,passive:true})
   window.addEventListener('pagehide',()=>this.clear())
   window.addEventListener('orientationchange',()=>this.clear())
   const scrub=$('scrub')
   scrub.addEventListener('pointerdown',e=>{
      if(game.phase!=='home'||this.drag||e.button!==0)return
      const t=performance.now()
      const map=window.raceScreen.snapshot()
      const pt=window.raceScreen.point(e,map)
      this.drag={id:e.pointerId,x:pt.x,y:pt.y,t,map}
      game.garage.velocity=0
      $('home').classList.add('turning')
      try{scrub.setPointerCapture(e.pointerId)}catch{}
   })
   scrub.addEventListener('pointermove',e=>{
      let d=this.drag,g=game.garage
      if(!d||d.id!==e.pointerId||!g)return
      let t=performance.now(),{x,y}=window.raceScreen.point(e,d.map),dx=x-d.x
      if(game.studio?.open){
         game.studio.drag(dx/window.raceScreen.width,(y-d.y)/window.raceScreen.height)
         d.x=x;d.y=y;d.t=t
         return
      }
      let a=dx/window.raceScreen.width*(this.touch?5.22:6.42)
      g.angle+=a;g.velocity=clamp(a*1000/Math.max(4,t-d.t),-5.24,5.24)
      d.x=x;d.t=t
   })
   const done=e=>{
     if(this.drag?.id===e.pointerId){
       if(performance.now()-this.drag.t>74)game.garage.velocity=0
       this.drag=null
       $('home').classList.remove('turning')
     }
   }
   for(let t of ['lostpointercapture','pointerup','pointercancel'])scrub.addEventListener(t,done)
   window.addEventListener('contextmenu',e=>{if(e.target.closest('#home,#hud,#screen'))e.preventDefault()})
   window.addEventListener('blur',()=>{this.clear();game.background()})
   document.addEventListener('visibilitychange',()=>{if(document.hidden){this.clear();game.background()}})
 }
 key(e,down){
   const g=this.game,k=e.code
   if(!down){
      if(this.pressed.delete(k))this.sync(e.timeStamp)
      return
   }
   if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return
   if(this.touch&&keys[k]&&matchMedia('(pointer:fine)').matches&&![...this.pressed.keys()].some(id=>typeof id==='number')){
      this.touch=false
      document.body.classList.remove('touch')
      g.resize()
   }
   if(g.modal){
      if(k==='Escape'||k==='KeyP'&&['pause','runningMenu'].includes(g.modal)){
         e.preventDefault()
         if(!e.repeat)g.action('close')
      }else if(k==='Enter'&&e.target===$('card')&&!e.repeat){
         if(g.modal==='pause')g.action('resume')
         else if(g.modal==='setup')g.action('apply')
         else if(g.modal==='route')g.action('tryStage')
         else if(g.modal==='results')g.action('restart')
         else if(g.modal==='room')$('card').querySelector('button.primary:enabled')?.click()
         else if(g.modal==='scoreboard')$('card').querySelector('button.primary:enabled')?.click()
         else g.action('close')
      }else if(k==='Tab')g.trapFocus(e)
      return
   }
   if(g.phase==='home'){
      if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(k)){
         e.preventDefault()
         if(!e.repeat)g.action(['ArrowLeft','KeyA'].includes(k)?'prev':'next')
      }else if(g.studio?.open){
         if(k==='Escape'||k==='KeyC'){e.preventDefault();if(!e.repeat)g.action('dismissStudio')}
         else if(k==='Equal'||k==='Minus'){e.preventDefault();g.action(k==='Equal'?'zoomIn':'zoomOut')}
         else if(/^Digit[1-6]$/.test(k)){e.preventDefault();if(!e.repeat)g.action('shot',{dataset:{idx:+k.slice(-1)-1}})}
         else if((k==='KeyN'||k==='KeyB')&&!e.repeat){e.preventDefault();g.action(k==='KeyN'?'powerTest':'brakeTest')}
         else if((k==='Space'||k==='Enter')&&e.target.tagName!=='BUTTON')e.preventDefault()
      }else if(k==='KeyC'&&!e.repeat){
         e.preventDefault();g.action('studio')
      }else if((k==='Enter'||k==='Space')&&e.target.tagName!=='BUTTON'){
         e.preventDefault();if(!e.repeat)g.action('start')
      }else if(k==='KeyH'&&!e.repeat)g.action('guide')
      return
   }
   if(!raceStates.includes(g.phase))return
   if(k==='KeyR'&&g.race?.lesson&&!e.repeat){
     e.preventDefault();g.action('restart');return
   }
   if(g.race?.demo&&keys[k]){
     e.preventDefault()
     if(!e.repeat&&k==='Space')g.action('demoSpeed')
     return
   }
   if(keys[k]){
     e.preventDefault()
     if(!e.repeat)this.press(k,keys[k],e.timeStamp)
   }else if(!e.repeat&&['Escape','KeyP','KeyC'].includes(k)){
      e.preventDefault();g.action(k==='KeyC'?'camera':'pause')
   }
 }
 press(id,key,stamp){
   const old=this.pressed.get(id)
   if(old===key)return
   if(this.pressed.has(id))this.pressed.delete(id)
   this.pressed.set(id,key)
   if(key==='drift'&&old===undefined&&this.game.phase==='race'){
      const time=stamp??performance.now(),last=this.lastDriftPress
      // Never count pointermove, key repeat or a slide back from braking.
      const race=this.game.race
      if(!race.p.drifting&&race.time>=race.quickUntil)this.lastDriftPress=null
      else if(last&&time-last.time>=0&&time-last.time<=285&&last.family===typeof id&&
         (!last.turn||!this.input.turn||last.turn===this.input.turn)){
         this.input.quick=true;this.lastDriftPress=null
      }else this.lastDriftPress={time,turn:this.input.turn,family:typeof id}
   }
   if(key==='reset')this.input.reset=true
   if(key==='nitro')this.input.nitro=true
   if(key==='mini')this.input.mini=Math.min(2,this.input.mini+1)
   this.sync(stamp)
 }
 sync(stamp=performance.now(),cancel=false){
   const held=[...this.pressed.values()]
   if(held.includes('trail'))held.push('drift','brake')
   $('controls').classList.toggle('trail',held.includes('trail'))
   const turns=held.filter(s=>s==='left'||s==='right'),dir=turns[turns.length-1]
   const axis=dir==='left'?-1:dir==='right'?1:0
   if(this.input.turn!==axis){
      // A quick tap can start AND end before the next display refresh.
      // Only retain an arrow that no physics step has sampled yet.
      const active=this.game.phase==='race'&&!this.game.modal
      const delta=this.edge?stamp-this.edge.time:Infinity
      this.tap=active&&!axis&&!cancel&&delta>=0&&delta<=132
         ?{turn:this.edge.turn,steps:clamp(Math.round(delta/(1000*STEP)),1,12),end:performance.now()}:null
      this.edge=active&&axis?{turn:axis,time:stamp}:null
      this.input.turn=axis
   }
   for(let k of ['brake','gas','drift'])this.input[k]=held.includes(k)
   this.game.audio.forward=this.input.gas
   for(let b of this.surfaces)b.classList.toggle('held',held.includes(b.dataset.drive))
 }
 consume(steps,drive){
   if(!steps)return
   const tap=this.tap,i=this.input
   this.tap=this.edge=null
   if(tap&&!i.turn&&!i.reset&&performance.now()-tap.end<138){
      // Never carry the tap into another rendering frame. The rest of this
      // frame runs in neutral and already gets the normal release damping.
      const n=Math.min(steps,tap.steps)
      i.turn=tap.turn
      try{drive(i,n)}finally{i.turn=0}
      steps-=n
   }
   if(steps)drive(i,steps)
 }
 clear(){
   this.tap=this.edge=null
   this.lastDriftPress=null
   this.drag=null;this.pressed.clear();this.swipes.clear()
   this.input=idleInput()
   this.sync();$('home').classList.remove('turning')
 }
}
