import {machines,axleZ} from './lineup.js'
import {icon,iconButton} from './icons.js'
import {cars,paints} from './catalog.js'
import {prefs,remember} from './store.js'
import {PI,TAU,clamp,damp,mod,lerp} from './util.js'

const el=id=>document.getElementById(id)
const labels=['整车','车头','轮圈','核心','尾翼','喷口']
const features=['','front','rim','core','fin','back']
const btn=(action,label,content)=>'<button type="button" data-do="'+action+'" aria-label="'+label+'" title="'+label+'">'+content+'</button>'

export function studioMarkup(){
 return `
 <button id="showCar" type="button" data-do="studio" aria-label="进入赏车模式" aria-expanded="false" aria-controls="studio">${icon('camera')}赏车</button>
 <section id="studio" aria-label="赏车模式" hidden>
   <div class="show-top">
     <button type="button" data-do="dismissStudio" aria-label="返回车库">${icon('back')}<span>车库</span></button>
     <div class="show-name">
       ${iconButton('modelPrev','back','上一辆')}
       <strong id="showName" aria-live="polite"></strong>
       ${iconButton('modelNext','next','下一辆')}
     </div>
     <div class="show-tools">
       ${btn('nextPaint','切换涂装','<i></i>'+icon('paint'))}
       ${btn('zoomOut','缩小赛车','−')}${btn('zoomIn','放大赛车','+')}
     </div>
   </div>
   <div class="show-bottom">
     <div class="show-notes">
       <b id="showPart" aria-live="polite"></b>
       <span>${icon('rotate')}拖动旋转</span>
     </div>
     <div class="show-bar">
       <div class="show-views" role="group" aria-label="选择观察部位">
         ${labels.map((s,i)=>'<button type="button" data-do="shot" data-idx="'+i+'">'+s+'</button>').join('')}
       </div>
       <div class="show-tests" role="group" aria-label="车辆动作演示">
         ${btn('brakeTest','制动演示',icon('brake')+'制动')}
         ${btn('powerTest','氮气演示',icon('nitro')+'氮气')}
       </div>
     </div>
   </div>
 </section>`
}

// Each preset stores an orbit pivot in chassis coordinates, a viewing angle,
// camera elevation and a target rectangle. The wheel follows the real axle.
function pose(type,part,power,lite){
 const h=machines[type].wing[3]
 const center=[1.136,1.207,1.091,1.374,1.061,1.1][type]
 const models=[
   [0,.807,power?.31:.05,.207,power?6.97:6.18,3.06,.674],
   [0,.497,-1.986,.157,3.33,1.675,2.877],
   [-1.115,.456,axleZ[type][0],.124,1.778,1.43,1.796],
   [0,center,[1.116,1.196,1.049,1.362,1.006,1.126][type],1.041,2.179,2.016,.177],
   [0,h+(power?.321:.152)+(type===4?.192:type===2?.086:0),1.936,.287,3.711,2.13,.443],
   [0,.469,power?2.56:2.219,.183,power?3.348:3.146,power?1.58:1.45,power?.394:.189]
 ]
 const values=models[part]
 if(lite)values[6]=[.844,3.202,1.632,.026,.602,.169][part]
 if(part===3&&type===5)values[6]=.52
 return values
}
export class Studio{
 constructor(game){
    this.game=game
    this.g=game.garage
    this.lite=!!game.pipe.lite
    this.open=false
    this.zoom=1;this.part=0;this.test=''
    el('scrub').addEventListener('wheel',e=>{
       if(!this.open||e.ctrlKey||e.metaKey)return
       e.preventDefault()
       this.zoomBy(clamp(-e.deltaY*.0016,-.177,.177))
    },{passive:false})
 }
 focus(id){
    el('home').querySelector('[data-do="'+id+'"]')?.focus({preventScroll:true})
 }
 enter(){
    if(this.open)return
    const g=this.g
    this.saveAngle=g.angle
    this.open=true;this.test='';this.part=0
    this.game.controls.clear()
    el('home').classList.add('in-studio')
    el('studio').hidden=false
    el('showCar').setAttribute('aria-expanded','true')
    this.focus('dismissStudio')
    g.shot={x:0,y:.694,z:0,elevation:.125,width:7.659,height:3.644,scale:1,part:0,test:''}
    this.aim(0)
 }
 close(){
    this.open=false
    this.game.controls.clear()
    this.game.audio.endJetPreview()
    el('home').classList.remove('in-studio')
    el('studio').hidden=true
    el('showCar').setAttribute('aria-expanded','false')
    Object.assign(this.g,{angle:this.saveAngle,offset:0,velocity:0,previewPower:0,previewBrake:0,shot:null})
    this.focus('studio')
    this.game.redraw()
 }
 aim(part,reset=true){
    this.part=clamp(part,0,5)
    const g=this.g
    if(reset){
       this.zoom=1;this.orbit=0;this.pitch=0
       g.velocity=g.offset=0
    }
    this.target=pose(prefs.type,this.part,this.test==='power',this.lite)
    this.update()
    this.moving=true
    this.step(prefs.motion&&!this.lite?.001:1)
 }
 drag(dx,dy){
    const a=dx*(this.part?3.46:5.91)
    if(this.lite){
       if(this.part||this.test){
          this.part=0;this.test='';this.game.audio.endJetPreview();this.aim(0)
       }
       this.orbit+=a
    }else{
       const limit=[Infinity,.858,.784,Infinity,1.126,.913][this.part]
       this.orbit=clamp(this.orbit+a,-limit,limit)
       this.pitch=clamp(this.pitch+dy*1.63,.023-this.target[3],1.29-this.target[3])
    }
    this.moving=true
 }
 zoomBy(n){
    this.zoom=clamp(this.zoom*Math.exp(n),.772,this.lite?1.37:1.74)
    this.moving=true;this.update()
 }
 step(dt){
   const g=this.g,f=g.shot,t=this.target
   if(!this.open)return false
   const jump=!prefs.motion||this.lite
   let distance=0
   const tune=(v,end,rate=12)=>{
      if(jump||Math.abs(end-v)<.00038)return end
      const a=damp(v,end,rate,dt)
      distance+=Math.abs(end-a);return a
   }
   const yaw=t[6]-2.417+this.orbit
   const delta=mod(yaw-g.angle+PI,TAU)-PI
   g.angle=tune(g.angle,g.angle+delta,this.game.controls.drag?30:10.45)
   const change=Math.abs(delta)
   // Pull back before crossing the roof so the camera never travels through
   // a tyre or a panel when jumping from the front to the exhaust.
   const lag=jump?0:Math.min(1,change*.971)
   for(let [i,key] of ['x','y','z','elevation','width','height'].entries()){
      const goal=t[i]+(i===3?this.pitch:0)
      f[key]=tune(f[key],i===4?lerp(goal,6.73,lag):i===5?lerp(goal,3.15,lag):goal)
   }
   f.scale=tune(f.scale,this.zoom)
   f.part=this.part;f.test=this.test
   g.previewPower=Number(this.test==='power')
   g.previewBrake=Number(this.test==='brake')
   if(!jump&&g.car&&Math.abs(g.car.heat-g.previewPower)>.004)distance+=.1
   if(!jump&&g.car&&Math.abs(g.car.angle-(g.previewBrake*.31+Math.max(g.previewPower,g.previewBrake*.67)*.072))>.001)distance+=.1
   const active=this.moving||distance>.0005
   this.moving=distance>.0005
   return active
 }
 update(){
   const type=prefs.type,model=cars[type],paint=paints[prefs.paints[type]]
   const box=el('studio'),spec=machines[type]
   box.style.setProperty('--ion','#'+spec.ion.toString(16).padStart(6,'0'))
   box.style.setProperty('--show-paint','#'+paint.hex.toString(16).padStart(6,'0'))
   el('showName').innerHTML=model.name+' <b>'+model.tag+'</b>'
   const suffix=this.test==='power'?'氮气展开':this.test==='brake'?'制动抬升':paint.name
   el('showPart').textContent=(this.part?spec[features[this.part]]:model.series+' '+model.tag)+' · '+suffix
   box.querySelectorAll('[data-do="shot"]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===this.part)))
   for(let a of ['power','brake'])box.querySelector('[data-do="'+a+'Test"]').setAttribute('aria-pressed',String(this.test===a))
   box.querySelector('[data-do="zoomOut"]').disabled=this.zoom<=.773
   box.querySelector('[data-do="zoomIn"]').disabled=this.zoom>=(this.lite?1.369:1.739)
   box.querySelector('[data-do="nextPaint"]').title=paint.name+' · 切换涂装'
 }
 handle(action,i){
   if(action==='studio'){this.enter();return true}
   if(!this.open)return false
   if(action==='dismissStudio')this.close()
   else if(action==='shot'){
       if(this.lite&&[1,2,3].includes(i)){this.game.audio.endJetPreview();this.test=''}
       this.aim(i)
   }
   else if(action==='zoomOut'||action==='zoomIn')this.zoomBy(action==='zoomIn'?.194:-.194)
   else if(action==='nextPaint'){
      const p=prefs.paints[prefs.type]=mod(prefs.paints[prefs.type]+1,paints.length)
      this.g.car.recolor(p)
      this.update();remember();this.moving=true
   }else if(action==='powerTest'||action==='brakeTest'){
       const name=action==='powerTest'?'power':'brake'
       this.test=this.test===name?'':name
       if(this.test==='power'&&this.game.audio.ctx)this.game.audio.preview(2)
       else this.game.audio.endJetPreview()
       const rearView=this.part===1||this.part===2||this.lite&&this.part===3
       if(rearView||this.part===0&&Math.cos(this.g.angle+2.417)<.23)this.aim(0)
       else this.aim(this.part,false)
   }else return false
   return true
 }
}
