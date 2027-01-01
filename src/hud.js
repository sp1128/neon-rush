import {icon,iconButton,arrows} from './icons.js'
import {prefs,best} from './store.js'
import {tracks,paints} from './catalog.js'
import {approach} from './guide.js'
import {clamp,lerp,smooth,mod,pad,timeText,PI,TAU} from './util.js'
import {$,hintKeys} from './layout.js'
const idList='placeNo lapNo raceClock progress turnArrow turnName turnAction turnNext turnDistance turnHint driftBar raceCount countValue countNote raceTag speedNum speedRim sprayButton sprayText sprayPips sprayClock boostTip charges cell0 cell1 fuelButton eventWord eventText callout demoSpeed demoKeys mini controls autoGas hotkeys splitTime'.split(' ')
function routeIcon(type){
 const path=['M5 21V13Q5 7 11 7H21M16 2L21 7L16 12','M5 21V10a6.6 6.6 0 0 1 13.2 0v6.5M13.9 13L18.2 18L22.5 13','M4 21v-10a8 8 0 1 1 8 8h-1.6m3.8-4.1-4 4 4 3.9','M3 13H21M14 6L21 13L14 20'][type]
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 25" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'
}
function dial(){
 let ticks=''
 for(let i=0;i<=40;i++){
   let a=(i/40*202-191)*PI/180,c=Math.cos(a),s=Math.sin(a)
   let inner=i%5===0?81:85
   ticks+='<path d="M'+(105+inner*c)+' '+(106+inner*s)+'L'+(105+92*c)+' '+(106+92*s)+'" stroke="'+(i>=34?'#ff488d':'#b2cced')+'" stroke-width="'+(i%5===0?2.41:1.67)+'" />'
 }
 return `<svg viewBox="0 0 210 133" fill="none" class="dial" aria-hidden="true">
 <defs><linearGradient id="speedGradient" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#3667ff"/><stop offset=".65" stop-color="#17fcff"/><stop offset="1" stop-color="#edfbff"/></linearGradient></defs>
 <path d="M7.8 124.89A99 99 0 1 1 202.2 124.89" stroke="#0b1834c2" stroke-width="8"/>
 <path d="M7.8 124.89A99 99 0 1 1 202.2 124.89" stroke="#a5b4dc69" stroke-width="4"/>
 <path id="speedRim" d="M7.8 124.89A99 99 0 1 1 202.2 124.89" pathLength="100" stroke="url(#speedGradient)" stroke-width="6.5" stroke-dasharray="0 100"/>
 ${ticks}</svg>`
}
const driveKey=(id,text,svg)=>`<button type="button" data-drive="${id}" aria-label="${text}">${icon(svg||id)}<span>${text}</span></button>`
function touchpad(){
 return `<div id="controls" aria-label="驾驶控制">
   <div class="directions">${driveKey('left','向左')}${driveKey('right','向右')}${driveKey('brake','刹车')}</div>
   <div class="powers">
     <button type="button" data-drive="mini" id="sprayButton" aria-label="小喷"><svg class="timer-arc" viewBox="0 0 60 60" aria-hidden="true"><circle id="sprayClock" cx="30" cy="30" r="27.5" pathLength="100" stroke-dasharray="0 100"/></svg>${icon('mini')}<span id="sprayText">小喷</span><i id="sprayPips"><b></b><b></b></i></button>
     <button type="button" data-drive="nitro" id="fuelButton" aria-label="氮气加速">${icon('nitro')}<span>氮气</span><b id="charges"></b></button>
     <button type="button" data-drive="drift" aria-label="漂移">${icon('drift')}<span>漂移</span><i>漂移刹车</i></button><span class="swipe-tip"><span>↑ 点刹</span><b>松刹 ↓</b></span><span id="autoGas">${driveKey('gas','油门')}</span>
   </div>
 </div>`
}
export class Hud{
 constructor(){
   this.el=$('hud')
   this.el.innerHTML=`
   <div id="rivalTags" aria-hidden="true"></div>
   <div class="counter"><div id="placeNo"></div><div id="lapNo"></div><div id="carID" hidden></div></div>
   <div class="timing"><div id="raceClock">00:00.00</div>
   <div class="progress"><i id="progress"></i></div>
   <div id="splitTime"></div></div>
   <div class="demo-tools"><div id="demoKeys"><span>左</span><span>右</span><span>刹车</span><span>漂移</span></div><button type="button" data-do="restart" class="try-it">我来练${icon('next')}</button></div>
   <div class="race-actions"><button type="button" id="demoSpeed" data-do="demoSpeed"></button>${iconButton('retryStage','reset','重练本段 (R)')}${iconButton('camera','camera','切换视角 (C)')}${iconButton('pause','pause','暂停 (Esc)')}</div>
   <canvas id="mini" aria-label="路线图"></canvas>
   <div class="readout">
     <div class="speed">${dial()}<b id="speedNum">0</b><span>KM/H</span></div>
     <div id="energy"><div id="cell0"><i></i></div><div id="cell1"><i></i></div></div>
     <div id="chargeHint">${icon('nitro')}N₂O <kbd>Shift</kbd></div>
   </div>
   <div id="turnHint"><span id="turnArrow"></span><b id="turnName"></b><i></i><span id="turnDistance"></span><strong id="turnAction"></strong><em id="turnNext"></em></div>
   <div id="raceCount" role="status"><span id="raceTag"></span><b id="countValue"></b><span id="countNote"></span></div>
   <div id="callout"><b id="eventWord"></b><small id="eventText"></small><span id="driftBar"><i></i></span></div>
   <div id="boostTip" hidden><kbd>V</kbd><b></b><span></span></div>
   <div id="hotkeys">${hintKeys()}<span class="hotkey"><kbd>S</kbd>刹车</span></div>
   ${touchpad()}`
   for(let id of idList)this[id]=$(id)
   this.ctx=this.mini.getContext('2d')
   this.tanks=[this.cell0.firstElementChild,this.cell1.firstElementChild]
   this.noteTime=0;this.quickAt=-99
 }
 layout(){
    const modern=prefs.padStyle===0
    this.el.dataset.keys=prefs.buttonSize
    this.el.dataset.pad=modern?'race':'original'
    this.el.style.setProperty('--key-alpha',prefs.keyOpacity)
    const left=this.controls.querySelector('.directions'),right=this.controls.querySelector('.powers')
    const brake=this.controls.querySelector('[data-drive=brake]')
    const pedals=modern?right:left,gas=modern?left:right
    if(brake.parentNode!==pedals)pedals.appendChild(brake)
    if(this.autoGas.parentNode!==gas)gas.appendChild(this.autoGas)
 }
 attach(race){
    this.race=race
    this.el.classList.toggle('practice',!!race.lesson)
    this.el.classList.toggle('demo',!!race.demo)
    this.el.querySelector('[data-do=retryStage]').hidden=!race.lesson||!!race.demo
    this.demoSpeed.hidden=!race.demo
    if(race.demo){
       this.demoSpeed.textContent=race.demo.rate+'×'
       this.demoSpeed.setAttribute('aria-label','示范速度 '+race.demo.rate+' 倍，点击切换')
    }
    this.el.querySelector('[data-do=camera]').hidden=!!race.lesson
    $('carID').hidden=!race.peers
    $('carID').textContent=race.peers?'你 · '+pad(race.number)+' 号':''
    $('rivalTags').textContent=''
    this.labels=(race.peers||[]).map(o=>{
       const tag=document.createElement('span')
       tag.textContent=pad(o.id)
       tag.hidden=true
       $('rivalTags').appendChild(tag)
       return tag
    })
    this.best=race.peers?null:best(prefs)?.time
    this.bestSplits=race.peers?null:best(prefs)?.splits
    this.lapNo.className=''
    this.el.hidden=false
    this.quickAt=-99;this.activeEvent=null;this.routeKind=-1;this.routeStatus=null;this.notice=0;this.lastCount=null;this.lastPlace=0;this.lastLap=0;this.slideTime=0
    this.callout.hidden=true;this.turnHint.hidden=true;this.lastMap=-10
    this.autoGas.hidden=race.auto
    this.controls.classList.toggle('manual',!race.auto)
    this.layout()
    this.lastSpray=null;this.lastArc=-1
    this.splitTime.textContent=''
    this.el.classList.toggle('linked',!!race.series)
    const bar=this.progress.parentElement
    for(const tick of bar.querySelectorAll('b,em'))tick.remove()
    this.dots=(race.series?race.peers||[]:[]).map(car=>{
       const dot=document.createElement('em')
       dot.style.background='#'+paints[car.paint].hex.toString(16).padStart(6,'0')
       bar.appendChild(dot)
       return {dot,car}
    })
    if(race.series)for(const leg of race.road.sectors.slice(0,-1)){
       const tick=document.createElement('b')
       tick.style.left=(100*leg.end/race.goal)+'%'
       bar.appendChild(tick)
    }
    this.setMap()
    this.frame(0,'count',race.demo?1:race.lesson?1.8:3)
 }
 setMap(){
    const race=this.race
    this.leg=race.series?race.road.stage(race.p.s):null
    const road=this.mapRoad=this.leg?.road||race.road
    const frames=this.mapFrames=race.pointToPoint&&!race.series?road.frames.slice(Math.floor(race.start/road.step),Math.ceil(race.goal/road.step)+1):road.frames
    let xs=frames.map(f=>f.p[0]),ys=frames.map(f=>f.p[2])
    let l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys)
    this.extent={l,t,w:r-l,h:b-t}
    this.resize()
 }
 resize(){
    let rect=window.raceScreen.rect(this.mini)
    let ratio=clamp(devicePixelRatio,1.4,2.3)
    if(!rect.width||!this.race)return
    this.mini.width=Math.round(rect.width*ratio);this.mini.height=Math.round(rect.height*ratio)
    const {l,t,w,h}=this.extent
    const W=this.mini.width,H=this.mini.height
    let k=Math.min(W*.82/w,H*.81/h)
    this.map=(x,z)=>[(W-k*w)*.5+(x-l)*k,(H-k*h)*.5+(z-t)*k]
    const path=this.path=new Path2D()
    const lesson=this.race.lesson
    for(let j=0;j<this.mapFrames.length;j+=lesson?2:5){
       let p=this.mapFrames[j].p
       path.lineTo(...this.map(p[0],p[2]))
    }
    if(!this.race.pointToPoint||this.leg)path.closePath()
    this.pins=(lesson?lesson.turns:this.mapRoad.turns.filter(t=>t.start<this.race.goal&&(t.degrees>=141||t.cut))).map(t=>{
       const route=new Path2D()
       for(let d=t.start;d<=t.end;d+=4){
          const f=this.mapRoad.frames[Math.round(d/this.mapRoad.step)]
          route.lineTo(...this.map(f.p[0],f.p[2]))
       }
       return {route,cut:t.cut,section:t.section}
    })
    this.lastMap=-1
 }
 drawMap(){
   if(!this.path)return
   const c=this.ctx,w=this.mini.width,h=this.mini.height,sz=w/184
   c.clearRect(0,0,w,h)
   c.lineWidth=8.4*sz;c.lineJoin='round';c.strokeStyle='#030a21cf';c.stroke(this.path)
   c.lineWidth=3.24*sz;c.strokeStyle='#d4e6ffcf';c.stroke(this.path)
   for(let t of this.pins){
      c.lineWidth=3.8*sz;c.strokeStyle=this.race.mastery.has(t.section)?'#00ffee':t.cut?'#baff64':'#ffbc5b';c.stroke(t.route)
   }
   let road=this.mapRoad
   for(const gate of road.gates||[]){
      if(this.race.downhill&&gate.s>this.race.goal)continue
      const f=road.at(gate.s)
      const [a,b]=this.map(f.p[0],f.p[2])
      c.fillStyle='#ff4157';c.fillRect(a-2.52*sz,b-2.52*sz,5.04*sz,5.04*sz)
   }
   const goal=this.race.pointToPoint&&!this.leg?road.at(this.race.goal):road.at(0)
   let [x,y]=this.map(goal.p[0],goal.p[2])
   c.save();c.translate(x,y);c.rotate(Math.atan2(goal.f[0],-goal.f[2]))
   c.fillStyle='#eef7ff';c.fillRect(-5*sz,-1.89*sz,10*sz,3.78*sz)
   if(this.race.pointToPoint){
      c.fillStyle='#0e0c25'
      for(let j=0;j<5;j++)c.fillRect((j*2-5)*sz,(j%2-1)*1.89*sz,2*sz,1.89*sz)
   }
   c.restore()
   for(let j=this.race.all.length-1;j>=0;j--){
     let p=this.race.all[j]
     if(p.withdrawn)continue
     if(this.leg&&this.race.road.stage(p.s)!==this.leg)continue
     let f=road.at((p.finished?this.race.goal:p.s)-(this.leg?.start||0)),[x,y]=this.map(f.p[0]+p.x*f.right[0],f.p[2]+p.x*f.right[2])
     c.beginPath();c.lineWidth=sz*1.46;c.strokeStyle='#1e0c33'
     if(!j){
        c.save();c.translate(x,y);c.scale(sz,sz);c.rotate(Math.atan2(f.f[0],-f.f[2])+p.angle)
        c.moveTo(0,-11);c.lineTo(7.4,7.7);c.lineTo(0,4.1);c.lineTo(-7.4,7.7);c.closePath()
        c.fillStyle='#1bfaff';c.strokeStyle='#031a32';c.lineWidth=2.2
        c.stroke();c.fill();c.restore()
     }else{
        c.fillStyle='#ff2778';c.arc(x,y,3.9*sz,0,TAU);c.fill();c.stroke()
     }
   }
 }
 identify(view){
   if(!view.cam)return
   const tags=[],road=this.race.road
   for(let i=0;i<this.labels.length;i++){
     const o=this.race.peers[i],label=this.labels[i]
     const vehicle=view.vehicles[i+1]
     const delta=this.race.series?o.s-this.race.p.s:mod(o.s-this.race.p.s+road.length*.5,road.length)-road.length*.5
     if(!vehicle.visible||delta<2||delta>78||o.finished){label.hidden=true;continue}
     const v=vehicle.position.clone()
     v.y+=1.96
     v.project(view.cam)
     if(v.z<0||v.z>1||Math.abs(v.x)>.954||Math.abs(v.y)>.74){label.hidden=true;continue}
     let x=(v.x+1)*.5*window.raceScreen.width,y=(1-v.y)*.5*window.raceScreen.height
     if(tags.some(a=>Math.abs(a.x-x)<35&&Math.abs(a.y-y)<23)||Math.abs(v.x)<.16&&v.y>.22&&!this.callout.hidden){label.hidden=true;continue}
     tags.push({x,y})
     label.hidden=false
     label.style.transform='translate3d('+x.toFixed(1)+'px,'+y.toFixed(1)+'px,0) translate(-50%,-100%) skewX(-8deg)'
   }
 }
 show(word,detail='',tone='',length=.84,priority=1){
   if(this.notice>.15&&priority<this.priority)return
   this.eventWord.textContent=word;this.eventText.textContent=detail
   this.callout.className=tone
   this.callout.hidden=false
   this.priority=priority;this.notice=length
 }
 event(e){
    switch(e.name){
      case 'quick':this.quickAt=this.race.time;this.show('快速出弯',this.race.spray.left?'可接小喷':'','lime',.54,3);break
      case 'nitro':this.show('氮气爆发','NITRO','blue',.81,3);break
      case 'slide':{
         const text=e.aux.counter?'反打出弯':e.aux.clean?'完美漂移':this.race.manualMini?'漂移完成':'漂移小喷'
         const combo=e.aux.link?'连漂 ×'+e.aux.link+'   ':''
         const hint=e.aux.double?(this.race.manualMini?'连点两次小喷':'再点小喷'):(this.race.manualMini?'点小喷':'')
         this.show(text,combo+(hint||e.value.toFixed(2)+' s'),'pink',.65,2)
         break
      }
      case 'mini':{
         const chain=e.aux==='WCW'||e.aux==='CWW'
         this.show(chain?e.aux+' 喷':e.aux,chain?'氮气 + 双喷':this.race.time-this.quickAt<.48?'快速出弯':e.value===2?'二段加速':this.race.spray.left?'再点小喷':'',chain?'lime':'yellow',e.value===2?.81:.46,e.value===2?4:3)
         break
      }
      case 'cut':this.show('近道突破','+14  N₂O','lime',.89,3);break
      case 'empty':this.show('能量不足','漂移可充能','',.88,1);break
      case 'charged':this.show('氮气就绪','','blue',.57,1);break
      case 'pad':this.show('加速带','','blue',.54,1);break
      case 'jump':this.show('凌空飞跃','','pink',.77,2);break
      case 'land':this.show(this.race.manualMini?'落地':'落地小喷',this.race.manualMini?'点小喷':'','blue',.46,1);break
      case 'transfer':{
        const split=e.aux-(this.race.sectorTimes[e.value-1]||0)
        const label=this.race.road.sectors[e.value+1].name
        const rival=this.race.peers?.filter(p=>!p.withdrawn&&p.splits?.length>e.value)
         const ref=rival?.length?Math.min(...rival.map(p=>p.splits[e.value])):null
         const prev=this.bestSplits
         const bestTime=prev?.[e.value]?prev[e.value]-(prev[e.value-1]||0):null
         const delta=ref||bestTime?split-(ref||bestTime):null
         const gap=delta===null?'':(delta>0?'  +':'  −')+Math.abs(delta).toFixed(2)+' s'
         this.show(label,'上一段  '+timeText(split,2)+gap,delta!==null&&delta<0?'lime':'blue',1.15,5)
        break
      }
      case 'sector':{
        const prev=this.bestSplits?.[e.value]
        const delta=Number.isFinite(prev)?e.aux-prev:null
        this.show(this.race.road.sectors[e.value].name,delta===null?timeText(e.aux,3):(delta<=0?'快 ':'慢 ')+Math.abs(delta).toFixed(2)+' s',delta===null?'blue':delta<=0?'lime':'yellow',1.15,4)
        break
      }
      case 'lap':
        this.show(e.value===this.race.laps?'最后一圈':'第 '+e.value+' 圈',timeText(this.race.lapTimes[this.race.lapTimes.length-1],3),'yellow',1.64,5);break
      case 'reset':this.show('已复位','','',.76,3);break
    }
 }
 count(n,resume=false){
    if(n===this.lastCount)return
    this.lastCount=n
    this.raceCount.hidden=false
    const lesson=this.race.lesson
    this.raceTag.textContent=n===0?'':resume?'准备继续':this.race.demo?'走线示范   /   '+lesson.name:lesson?'漂移练习   /   '+lesson.name:tracks[this.race.road.index].name+'   /   '+((this.race.precision?'窄门 · ':'')+(this.race.series?this.race.series.length+' 图串联':this.race.downhill?'单程下山':this.race.laps+' 圈'))
    this.countValue.textContent=n===0?'GO!':String(n)
    this.countNote.textContent=n===0||resume?'':this.race.demo?'看下方亮起的按键':lesson&&this.race.auto?(lesson.cut?'走绿色近道，避免碰栏':'无碰撞漂过 '+lesson.turns.length+' 个弯道'):this.race.auto?'自动加速已开启':document.body.classList.contains('touch')?'按住油门起步':'按住 W 或 ↑ 起步'
    this.countValue.className=n===0?'go':''
    if(!document.body.classList.contains('reduce'))this.countValue.animate?.([{opacity:0,scale:'1.4'},{offset:.09,opacity:1,scale:'1'},{opacity:1,scale:'.94'}],{duration:598,easing:'ease-out'})
 }
 turnGuide(p,racing){
   const race=this.race
   const t=prefs.hints&&racing&&race.time>(race.lesson ? .12 : .69)?approach(race):null
   if(race.demo){
      const k=race.demo.input
      const active=[k.turn<0,k.turn>0,k.brake,k.drift]
      for(let i=0;i<4;i++)this.demoKeys.children[i].classList.toggle('active',active[i]&&racing)
      if(t){
         t.action=k.brake?'点刹':k.drift?(k.turn?'漂移':'松方向'):p.kick>.1?'出弯':''
         t.kind=k.brake?'brake':k.drift?'initiate':t.kind==='brake'||t.kind==='initiate'?'':t.kind
      }
   }
   const kind=t?.kind
   this.turnHint.hidden=!t
   if(t){
      const {symbol:icon,action,name,detail,next}=t
      if(this.routeKind!==icon){
         this.routeKind=icon;this.turnArrow.innerHTML=routeIcon(icon)
      }
      this.turnArrow.style.transform=t.sign<0?'scaleX(-1)':''
      if(this.turnName.textContent!==name)this.turnName.textContent=name
      if(this.turnDistance.textContent!==detail)this.turnDistance.textContent=detail
      if(this.turnAction.textContent!==action)this.turnAction.textContent=action
      this.turnAction.hidden=!action
      if(this.turnNext.textContent!==next)this.turnNext.textContent=next
      this.turnNext.hidden=!next
      if(this.turnHint.className!==kind)this.turnHint.className=kind
   }
   const actionKey=kind==='brake'?'brake':kind==='initiate'?'drift':''
   if(this.routeStatus!==actionKey){
     this.routeStatus=actionKey
     this.controls.dataset.prompt=actionKey
   }
 }
 updateMini(race,racing){
    const s=race.spray
    const ready=racing&&!race.demo&&s.left>0&&!race.p.drifting
    const next=ready&&s.fired===1,air=ready&&s.kind==='air',land=ready&&s.kind==='land'
    const label=next?'双喷':air?'空喷':land?'落地喷':'小喷'
    const status=ready?label+s.left:''
    if(status!==this.lastSpray){
       this.el.classList.toggle('spray-ready',ready)
       this.sprayButton.classList.toggle('double',!!next)
       this.sprayText.textContent=label
       this.sprayButton.setAttribute('aria-label',label)
       this.sprayPips.lastElementChild.hidden=s.left<2
       this.boostTip.hidden=!ready
       this.boostTip.children[1].textContent=label+(s.left>1?' ×2':'')
       this.lastSpray=status
    }
    if(ready){
       const value=clamp(s.life/s.window)
       const progress=Math.round(value*100)
       if(progress!==this.lastArc){
          this.sprayClock.setAttribute('stroke-dasharray',progress+' 100')
          this.boostTip.lastElementChild.style.transform='scaleX('+value+')'
          this.lastArc=progress
       }
    }
 }
 frame(dt,state,count=0){
   const race=this.race,p=race.p,racing=state==='race'
   let start=state==='count'||state==='resume'
   if(start)this.count(Math.ceil(count),state==='resume')
   else if(racing&&race.time<(race.lesson ? .27 : .67))this.count(0)
   else this.raceCount.hidden=true
   if(this.lastPlace!==race.place){
     this.placeNo.innerHTML=race.lesson?'<span class="tt">'+icon('drift')+race.lesson.name+'</span>':race.mode===1?'<span class="tt">'+icon('timer')+'计时赛</span>':'<b>'+race.place+'</b><span>/ '+race.all.length+'</span>'
     this.lastPlace=race.place
   }
   if(race.lesson){
      const t=race.lesson,n=t.cut?race.stats.shortcuts:race.mastery.size
      const key=[n,race.stats.bumps].join('.')
      if(this.lastLap!==key){
        this.lapNo.innerHTML=icon(t.cut?'map':'drift')+'<span>'+(t.cut?'近道':'过弯')+'</span><b>'+n+'</b><span>/ '+t.turns.length+'</span>'
        this.lapNo.classList.toggle('completed',n>=t.turns.length&&!race.stats.bumps)
        this.lapNo.classList.toggle('missed',!!race.stats.bumps)
        this.lastLap=key
      }
   }else if(race.series){
      if(race.road.stage(p.s)!==this.leg)this.setMap()
      const leg=this.leg
      if(this.lastLap!==leg.n+1){
        this.lastLap=leg.n+1
        this.lapNo.innerHTML='<b>'+(leg.n+1)+'</b><span>/ '+race.series.length+'</span><strong>'+leg.name+'</strong>'
        this.lapNo.style.setProperty('--map-color',tracks[leg.index].color)
      }
   }else if(race.downhill){
      const left=Math.max(0,Math.ceil(race.goal-Math.max(0,p.s)))
      if(this.lastLap!==left){
        if(!this.lapNo.classList.contains('descent')){
           this.lapNo.className='descent'
           this.lapNo.innerHTML=icon('flag')+'<b></b><span>m</span>'
        }
        this.lapNo.querySelector('b').textContent=left
        this.lastLap=left
      }
   }else if(this.lastLap!==race.lap){
      this.lapNo.className=''
      this.lapNo.innerHTML=icon('flag')+'<b>'+race.lap+'</b><span>/ '+race.laps+' 圈</span>'
      this.lastLap=race.lap
   }
   this.raceClock.textContent=timeText(race.time)
   this.progress.style.width=clamp((p.s-race.start)/(race.goal-race.start))*100+'%'
   for(const {dot,car} of this.dots){
      dot.hidden=!!car.withdrawn
      dot.style.left=(clamp(car.s/race.goal)*100).toFixed(2)+'%'
   }
   if(race.lesson){
      this.splitTime.textContent=race.demo?'赤隼 R7 · 走线示范':race.stats.bumps?'碰栏 × '+race.stats.bumps:this.best?'最佳 '+timeText(this.best):'剩余 '+Math.max(0,Math.ceil(race.goal-p.s))+' m'
   }else if(race.series){
      const left=Math.ceil(Math.max(0,this.leg.end-Math.max(0,p.s)))
      const next=race.road.sectors[this.leg.n+1]
      const label=next?(left<310?'下一站 '+next.name+' · ':'本段剩余 '):'距终点 '
      this.splitTime.textContent=label+left+' m'
   }else if(race.mode===1&&this.best)this.splitTime.textContent='最佳 '+timeText(this.best)
   else if(race.downhill)this.splitTime.textContent='海拔 '+Math.round(race.road.at(p.s).p[1])+' m'
   else if(race.lap>1)this.splitTime.textContent='上一圈 '+timeText(race.lapTimes[race.lapTimes.length-1])
   let v=Math.round(p.v*3.6)
   if(this.speedNum.textContent!==String(v)){
      this.speedNum.textContent=v
      this.speedRim.setAttribute('stroke-dasharray',(100*clamp(v/390)).toFixed(1)+' 100')
   }
   this.el.classList.toggle('boosting',p.nitro>.05)
   this.el.classList.toggle('has-boost',p.energy>=50)
   this.charges.textContent=Math.floor(p.energy/50)
   for(let i=0;i<2;i++){
     let unit=clamp((p.energy-50*i)/50)
     this.tanks[i].style.width=unit*100+'%'
     this.tanks[i].parentElement.classList.toggle('full',unit>=1)
   }
   this.turnGuide(p,racing)
   this.updateMini(race,racing)
   this.hotkeys.classList.toggle('dim',race.time>8)
   this.notice=Math.max(0,this.notice-dt)
   if(this.notice<=0){
     if(racing&&p.drifting&&race.driftTime>.15){
         this.show(race.links>1?'连漂 ×'+race.links:'漂移集气',race.driftTime.toFixed(1)+' s','charging',.021,0)
         this.driftBar.firstElementChild.style.transform='scaleX('+clamp(race.cleanAngle/.72)+')'
      }
     else if(racing&&race.draft>.93&&!p.drifting)this.show('跟车蓄能','','blue',.08,0)
     else this.callout.hidden=true
   }
   if(race.time-this.lastMap>.038||this.lastMap===-1){this.drawMap();this.lastMap=race.time}
 }
}
