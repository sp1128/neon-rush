import {clamp,mix3,lerp,damp,smooth,mod,PI,TAU,rand} from './util.js'
import {inspectCorner,noteImpact} from './debrief.js'
import {raceRoad,barrierAt} from './itinerary.js'
import {Spray} from './spray.js'
import {cars,pilots,isDownhill,validSeries} from './catalog.js'

export const STEP=1/120
export const idleInput=()=>({turn:0,brake:false,gas:false,drift:false,quick:false,nitro:false,mini:0,reset:false})
const HOLD=50
export function chassis(id,s,x,type,paint){
 return {id,s,x,type,paint,v:0,turn:0,angle:0,slip:0,air:0,jump:0,lift:0,pitch:0,
   nitro:0,kick:0,surge:0,boost:0,flash:0,finished:0,brake:0,wall:0,hit:0,contact:0,drifting:false,smoke:0,
   prevV:0,prevX:x,prevS:s,pad:-999,steerVel:0,scrape:0,cutLane:0,cutClean:false,wallSign:0,drag:0,name:id===0?'你':pilots[id-1]}
}
function advanceTimers(p,dt){
 p.prevX=p.x;p.prevS=p.s;p.prevV=p.v
 for(let name of ['nitro','kick','surge','wall','scrape','hit','contact','flash','drag'])p[name]=Math.max(0,p[name]-dt)
 p.boost=damp(p.boost,p.surge>0?1:p.nitro>0?1:p.kick>0?.68:0,p.surge>0?16:8,dt)
 if(p.jump>0){
    p.jump=Math.max(0,p.jump-dt)
    let t=p.jump/p.duration
    p.air=p.lift*4*t*(1-t)
    p.pitch=(t-.5)*.26
 }else {
    p.air=0
    p.pitch=damp(p.pitch,clamp((p.brake*.038-p.boost*.027),-.04,.04),8,dt)
 }
}
// The arcade model uses speed and the direction of travel as independent
// state. Tyre slip is the angle between the body and that velocity vector.
// A friction limit converts full steering lock into a turn radius at speed.
export function maxYaw(v,spec,slide=false){
   const grip=spec.grip
   const gripYaw=Math.min(v/15.5,1.78,65/Math.max(v,32))*(.17+.83*grip)
   if(!slide)return gripYaw
   const handbrake=Math.min(v/15.05,2.45,2.57-.0117*v)
   return handbrake*(.64+.36*grip)
}
function impact(p,sign,dt,divider=false){
   // Only the velocity component normal to the rail is blocked by the
   // position constraint. Dissipate it over time, without ever reflecting
   // it or rotating the vehicle to an imposed heading. Keep throttle and
   // steering live, including the moment of contact.
   const lateral=Math.max(0,Math.sin(p.angle)*sign)
   const impactSpeed=p.v*lateral
   const first=p.scrape<=0||p.wallSign!==sign||p.divider!==divider
   if(first){
      const drag=clamp(.949-impactSpeed*.0148-(divider?.114:0),.414,.95)
      p.drag=(.185+.43*smooth(5,27,impactSpeed))*smooth(14,47,p.v)
      p.v*=lerp(.99,drag,smooth(13,38,p.v))
      p.hit=.34
      p.nitro=p.kick=p.surge=0
   }
   p.wall=.128;p.scrape=.39;p.wallSign=sign;p.divider=divider
   p.v=Math.max(0,p.v-dt*(14+41*smooth(.018,.14,lateral))*smooth(15,42,p.v))
   if(p.angle*sign>0)p.angle=damp(p.angle,0,11,dt)
   p.cutClean=false
   return true
}
function limitCar(p,road,dt){
 const clearance=1.16+.7*Math.abs(Math.sin(p.angle+p.slip))
 const limit=road.half(p.s)-clearance
 const block=barrierAt(road,p.s)
 if(block&&p.x*block.side>block.edge-clearance){
    p.x=block.side*(block.edge-clearance)
    return impact(p,block.side,dt)
 }
 const sign=Math.sign(p.x)
 if(Math.abs(p.x)>limit){
    p.x=sign*limit
    return impact(p,sign,dt)
 }
 return false
}
// A splitter is solid throughout its length. Lane choice is latched at its
// nose, so an impact or car-to-car contact can never teleport across it.
function divide(p,road,dt){
 const c=road.split(p.s)
 if(!c){p.cutLane=0;return false}
 const x=p.x*c.sign,offset=x-c.x
 if(!p.cutLane){
    p.cutLane=offset>0?1:-1
    p.cutClean=p.cutLane===1&&p.wall<=0
 }
 const gap=c.w+1.09+.36*Math.abs(Math.sin(p.angle+p.slip))
 if(offset*p.cutLane>=gap)return false
 p.x=c.sign*(c.x+p.cutLane*gap)
 return impact(p,-c.sign*p.cutLane,dt,true)
}
function margins(p,road,clearance=1.17){
    const bound=road.half(p.s)-clearance
    const c=road.split(p.s)
    if(!c){
       const b=barrierAt(road,p.s)
       if(b)return b.side===1?[-bound,b.edge-clearance]:[clearance-b.edge,bound]
       return [-bound,bound]
    }
    const sign=c.sign*(p.cutLane||-1)
    const inner=c.sign*c.x+sign*(c.w+clearance)
    return sign>0?[inner,bound]:[-bound,inner]
}
export class Race {
 constructor({track=0,series=null,precision=false,type=0,paint=0,mode=0,laps=2,downhill=false,exercise=0,difficulty=1,assist=true,auto=true,manualMini=false,driftStyle=0,sensitivity=1,ghost=null}={}){
   this.series=mode!==2&&validSeries(series)?series.slice():null
   this.precision=mode!==2&&precision===true
   this.road=raceRoad(track,this.series,this.precision)
   this.laps=this.series?1:laps;this.mode=mode;this.difficulty=difficulty
   this.assist=assist;this.auto=auto;this.sensitivity=sensitivity
   this.manualMini=manualMini;this.driftStyle=driftStyle;this.spray=new Spray()
   this.exercise=exercise
   this.impacts=[];this.entrySpeeds=new Map()
   this.mastery=new Set();this.scores=new Map();this.attempt=new Map()
   this.lesson=mode===2?this.road.practice[exercise]:null
   this.start=this.lesson?.begin||0
   this.downhill=isDownhill({track,mode,downhill,series:this.series})
   this.pointToPoint=!!this.lesson||this.downhill||!!this.series
   this.sectorTimes=[]
   this.goal=this.lesson?.end||(this.downhill?this.road.valley:this.road.length*this.laps)
   if(this.pointToPoint)this.laps=1
   this.spec=cars[type]
   this.p=chassis(0,mode===0?-22:-4,mode===0?-2.56:0,type,paint)
   this.p.energy=50
   if(this.lesson){
     const p=this.p
     p.s=p.prevS=this.start
     p.x=p.prevX=(this.lesson.cut?3.38:-2.55)*this.lesson.dir
     p.v=p.prevV=48
     p.pad=this.start
   }
   this.all=[this.p];this.bots=[]
   const colors=[3,5,1,4,2,0,6].filter(x=>x!==paint)
   if(mode===0)for(let i=0;i<5;i++){
      const bot=chassis(i+1,-4-9*Math.floor(i/2),i%2?-2.56:2.56,(i+1+type)%cars.length,colors[i])
      bot.skill=[.996,.944,.981,.916,.958][i]
      bot.lane=bot.x
      bot.boostGate=4.6+i*1.63
      this.all.push(bot);this.bots.push(bot)
   }
   this.ghost=mode===1&&ghost?.frames?.length>1?{...chassis(-1,-4,0,ghost.type,ghost.paint),frames:ghost.frames}:null
   this.replay=[];this.nextSample=0
   this.time=0;this.lap=1;this.split=0;this.lapTimes=[]
   this.place=this.all.length
   this.result=null
   this.events=[]
   this.driftTime=0;this.release=0;this.driftDir=0;this.draft=0
   this.counterTime=0;this.flick=0;this.cleanAngle=0;this.links=0;this.lastSlide=-100;this.lastDir=0
   this.stats={nitro:0,minis:0,doubles:0,combos:0,drifts:0,longest:0,max:0,pads:0,bumps:0,air:0,shortcuts:0,chains:0,perfect:0}
   this.order=this.all.slice().sort((a,b)=>b.s-a.s)
   this.resetWait=0;this.steerAge=2
   this.quickUntil=this.quickTime=this.quickDir=0;this.quickHeld=false
   this.syncGhost()
 }
 tell(name,value=0,aux=0){this.events.push({name,value,aux})}
 resetCar(){
   const p=this.p
   if(this.resetWait>0)return
   this.resetWait=1.2
   this.quickUntil=this.quickTime=this.quickDir=0;this.quickHeld=false
   const gate=barrierAt(this.road,p.s)
   p.x=gate?gate.side*(gate.edge-this.road.half(p.s))*.5:0
   p.angle=p.turn=p.slip=p.jump=p.air=p.pitch=p.steerVel=0;p.v=Math.min(p.v,26)
   p.cutLane=0;p.cutClean=false;p.pad=p.s
   p.hit=p.nitro=p.kick=p.surge=p.drag=p.scrape=0;p.wall=.5;this.spray.clear()
   this.stopDrift(false);this.tell('reset')
 }
 useBoost(){
   let p=this.p
   if(p.nitro>.23)return
   if(p.energy>=HOLD){
     p.energy-=HOLD
     p.nitro=1.92;p.flash=.27
     this.stats.nitro++;this.spray.nitro=this.time
     this.tell('nitro')
   }else this.tell('empty')
 }
 energy(gain){
   const p=this.p,old=Math.floor(p.energy/HOLD)
   p.energy=clamp(p.energy+gain,0,100)
   if(Math.floor(p.energy/HOLD)>old)this.tell('charged')
 }
 startDrift(dir){
    const p=this.p
    p.drifting=true;this.driftDir=dir;this.driftTime=0
    this.flick=this.release=this.counterTime=this.cleanAngle=0
    this.grazed=p.wall>0
    this.attempt.clear()
    if(this.lastDir!==dir&&this.time-this.lastSlide<1.54)this.links++
    else this.links=1
    this.tell('drift')
 }
 stopDrift(burst=true){
   const p=this.p
   if(p.drifting&&burst&&this.driftTime>=.29&&this.cleanAngle>.27){
     this.stats.drifts++
     if(this.lesson&&!this.lesson.cut){
        // Measure turning in the correct direction *inside* each exercise
        // corner. Only completed slides contribute. Repeats count once.
        for(const [turn,rad] of this.attempt){
           const total=(this.scores.get(turn)||0)+rad
           this.scores.set(turn,total)
           if(total>=Math.max(.26,turn.degrees*PI/180*.23))this.mastery.add(turn.section)
        }
     }
     this.stats.longest=Math.max(this.stats.longest,this.driftTime)
     // A clean exit or a timed countersteer gives a longer mini boost.
     const clean=this.cleanAngle>.72&&Math.abs(p.angle)<.228&&p.wall<=0
     const link=this.links>1
     if(clean)this.stats.perfect++
     if(link)this.stats.chains++
     const counter=clean&&this.flick>0&&this.counterTime<.246
     const kick=(clean?.73:.38)+(link?.12:0)+(counter?.19:0)
     const double=this.cleanAngle>=.55&&this.driftTime>=.34
     this.spray.award(this,kick,double)
     this.energy((clean?9:3)+(link?4:0))
     this.lastSlide=this.time;this.lastDir=this.driftDir
     this.tell('slide',this.driftTime,{clean,link:link?this.links:0,counter,double})
   }else if(p.drifting&&!burst){
     this.lastSlide=-100;this.links=0
   }
   p.drifting=false;this.driftTime=this.counterTime=this.release=this.cleanAngle=0
 }
 testPad(p){
   for(let pad of this.road.pads){
     let d=this.series?p.s-pad.s:mod(p.s-pad.s+10,this.road.length)-10
     if(d< -7||d>8||Math.abs(p.x-pad.x)>pad.w+.28||p.air>.13||Math.abs(p.s-p.pad)<15)continue
     p.pad=p.s
     p.kick=Math.max(p.kick,pad.jump?.96:1.04)
     p.flash=Math.max(p.flash,.14)
     if(pad.jump){
       p.duration=.69+clamp(p.v/105)*.27;p.lift=1.07+1.61*clamp(p.v/95)
       p.jump=p.duration
     }
     if(!p.id){
       this.stats.pads++
       if(pad.jump){this.stats.air++;this.spray.flight(this,false)}
       this.energy(7)
       this.tell(pad.jump?'jump':'pad')
     }
   }
 }
 drive(input,dt){
   const p=this.p,car=this.spec,road=this.road
   let flying=p.jump>0
   advanceTimers(p,dt)
   this.resetWait=Math.max(0,this.resetWait-dt)
   if(flying&&p.jump<=0){this.tell('land');this.spray.flight(this,true);p.flash=.089}
   if(input.reset){this.resetCar();input.reset=false}
   if(input.nitro){this.useBoost();input.nitro=false}
   const steer=clamp(input.turn,-1,1)
   this.steerAge=steer?0:Math.min(2,this.steerAge+dt)
   const reversing=steer*p.turn<0
   const counter=p.drifting&&steer*this.driftDir<0
   const rate=reversing?68:steer===0?72:30*this.sensitivity
   p.turn=damp(p.turn,steer,rate,dt)
   p.brake=input.brake?1:0
   const base=car.vmax/3.6
   const k=road.curve(p.s+.5*p.v*dt)
   // The input edge is consumed once. A normal release still exits on the
   // very first tick. A second tap can also straighten a recently released
   // slide, without waiting to decide whether a release was a double tap.
   if(!input.drift)this.quickHeld=false
   this.quickTime=Math.max(0,this.quickTime-dt)
   if(p.drifting&&this.driftTime>=.10&&!this.quickTime&&!this.grazed){
      this.quickUntil=this.time+.54
      this.quickDir=this.driftDir
   }
   if(input.quick){
      input.quick=false
      if(this.time<this.quickUntil&&p.v>13&&p.jump<=0&&p.wall<=0&&(!steer||steer===this.quickDir)){
         this.quickHeld=!!input.drift
         this.quickUntil=0;this.quickTime=.165
         this.tell('quick')
      }
   }
   const intent=input.drift&&!this.quickHeld&&p.jump<=0
   if(intent&&!p.drifting&&!this.quickHeld&&steer)this.quickTime=0
   const soft=this.driftStyle===0,sharp=this.driftStyle===2
   const reverseTime=soft?.244:sharp?.158:.202
   if(p.drifting){
      this.driftTime+=dt
      this.release=steer?0:this.release+dt
      this.counterTime=counter?this.counterTime+dt:0
      this.flick=this.counterTime>.024?.147:Math.max(0,this.flick-dt)
      if(!intent||p.v<13||this.release>.42||this.counterTime>reverseTime){
        this.stopDrift(!this.grazed&&p.wall<=0&&p.v>=13)
      }
   }
   if(!p.drifting&&intent&&steer&&p.turn*steer>0&&p.v>16){
      this.startDrift(Math.sign(steer))
   }
   if(p.drifting&&p.wall<=0){
     const bend=clamp(k*this.driftDir*48,0,1)
     const turnWork=Math.max(0,p.steerVel*this.driftDir)*(.11+.89*bend)
     this.cleanAngle+=turnWork*dt
     if(this.lesson&&!this.lesson.cut){
       const t=this.lesson.turns.find(t=>p.s>=t.start&&p.s<t.end&&t.sign===this.driftDir)
       if(t)this.attempt.set(t,(this.attempt.get(t)||0)+turnWork*dt)
     }
     this.energy(dt*bend*(3.6+12.2*turnWork)*car.drift*clamp(p.v/48))
   }
   this.spray.tick(this,input,dt)
   p.smoke=damp(p.smoke,p.drifting&&p.jump<=0?1:0,p.drifting?15.6:this.quickTime?48:22,dt)
   // Keep fine steering independent of the rear tyre breakaway. A tap
   // starts turning straight away. The driver has to hold to build slip.
   const windup=smooth(.014,soft?.31:sharp?.115:.215,this.driftTime)
   const bite=p.drifting?lerp(soft?.095:.29,1,windup):1
   const slide=p.smoke*bite
   const swing=(soft?.70:sharp?1:.86)*lerp(.23,1,windup)
   const slipTarget=p.drifting?this.driftDir*(.21+.31*Math.max(0,p.turn*this.driftDir)+.127*clamp(p.v/84)-.18*clamp(this.counterTime/.128))*swing*(p.wall>0?.53:1):0
   p.slip=damp(p.slip,slipTarget,p.drifting?(counter?23:soft?11:14.3):this.quickTime?51:23.4,dt)
   const nitro=p.nitro>0,pad=p.kick>0
   const motor=this.auto||input.gas||pad||nitro
   const boost=(nitro?21+(car.overdrive||0):pad?10.5:0)+(p.surge>0?6.1:0)
   const target=base+boost+this.draft*3.36
   const rr=clamp(p.v/base,0,1.21)
   let accel=(22.5-14.7*rr*rr)*car.accel+this.draft*3.47
   if(nitro)accel+=38
   else if(pad)accel+=28
   if(p.surge>0)accel+=23
   const angleLoad=Math.abs(p.turn)
   const load=angleLoad**2*rr**2*5.6
   const driftLoss=p.smoke*(.51+.49*angleLoad)
   // Pulling the handbrake unloads the rear axle. Boost cannot cancel tyre
   // scrub in a sustained slide. A brake tap can tighten the line further.
   if(input.brake&&p.jump<=0)p.v-=dt*(50.5+driftLoss*9.7)
   else if(!motor)p.v-=dt*(9.7+rr*5.28+driftLoss*7)
   else {
      let force=p.v>target?-17.4:Math.min((target-p.v)/dt,accel-load)
      const scrub=Math.min(accel,(58.9+3.3*(car.grip-1)-p.v)*2.97)
      if(p.drifting||slide>.01)force=lerp(force,scrub,driftLoss)
      p.v+=force*dt*(force>0&&p.drag>0?.16:1)
   }
   // Gravity acts along the road on the long downhill and submarine routes.
   if(road.layout.grade&&!flying&&p.v>1.2)p.v-=9.81*road.grade(p.s)*dt
   if(p.wall>0&&p.v>15&&steer*p.wallSign>0)p.v-=dt*16*smooth(17,42,p.v)
   p.v=clamp(p.v,0,111)
   // A thumb steering away from a rail needs the available grip now,
   // even during the soft wind-up or when crossing from one drift to
   // another. No steering input means no course correction.
   // Give tyres time to re-engage on a tight outside rail. The short
   // reserve only becomes available under deliberate opposite steering.
   const away=p.scrape>0&&p.wallSign*steer<0
   const releaseGrip=away?smooth(.04,.28,p.scrape):0
   const yawBlend=Math.max(slide,releaseGrip)
   const lock=lerp(maxYaw(p.v,car,false),maxYaw(p.v,car,true),yawBlend)*(p.brake?1.086:1)*(1+.085*releaseGrip)
   const steerGain=1+(this.sensitivity-1)*(p.drifting?.33:.67)
   // Respond on the first physics tick. The wheel still eases into full
   // lock, but releasing it immediately unloads most of the turning force.
   const wheel=steer?lerp(p.turn,steer,reversing?.56:.32):p.turn*.22
   let demand=lock*wheel*steerGain
   if(p.drifting&&!steer){
      // Let go of the arrow while still holding drift. Keep the drift
      // available for the next tap without continuing to pull into the rail.
      const carry=soft?.22*smooth(.195,.02,this.release):sharp?.49*smooth(.305,.04,this.release):.34*smooth(.25,.03,this.release)
      demand=lock*this.driftDir*carry
   }
   if(p.drifting&&counter&&!away)demand*=soft?lerp(.36,.89,smooth(.025,.21,this.counterTime)):.89
   // Yaw and lateral momentum survive a direction change. Neither the
   // curvature of the next turn nor the proximity of a wall supply steering.
   p.steerVel=damp(p.steerVel,demand,reversing||counter?55:steer?36:57,dt)
   let traction=p.jump>0?.27:1
   // Unwind travel separately from the visual tail slide. A brief tap
   // returns to neutral faster than a held drift. No preview of the road.
   const recover=lerp(12.8,4.65,smooth(.105,.34,this.steerAge))
   const align=this.assist?(steer?lerp(1.25,5.45,slide):recover):(steer?.66:2.44)
   const old=p.angle
   const denom=1-clamp(p.x*k,-.43,.43)
   const trackYaw=p.v*k*Math.cos(old)/denom
   const yaw=p.steerVel*traction-trackYaw
   const catchGrip=this.quickTime>0?lerp(align,26,smooth(0,.093,this.quickTime)):align
   const relaxation=(p.v<7?6:away&&p.angle*p.wallSign>0?15:catchGrip)*traction
   p.angle=clamp(old+(yaw-relaxation*old)*dt,-1.21,1.21)
   const mid=(old+p.angle)*.5
   p.x+=p.v*Math.sin(mid)*dt
   p.s+=p.v*Math.cos(mid)*dt/denom
   if(this.lesson)inspectCorner(this)
   const inside=p.cutLane===1&&p.cutClean
   const wallHit=limitCar(p,road,dt),dividerHit=divide(p,road,dt)
   if(wallHit||dividerHit){
      this.spray.clear();p.surge=0;this.grazed=true;this.quickUntil=this.quickTime=0
      if(p.hit===.34){
        this.stats.bumps++
        noteImpact(this,dividerHit)
        this.tell('wall',p.wallSign)
      }
      this.lastSlide=-100;this.links=0
   }else if(inside&&!p.cutLane){
      this.stats.shortcuts++
      p.kick=Math.max(p.kick,.82);p.flash=.103
      this.energy(14);this.tell('cut')
   }
   this.testPad(p)
   this.stats.max=Math.max(this.stats.max,p.v*3.6)
 }
 ai(bot,dt){
    let b=bot,road=this.road
    advanceTimers(b,dt)
    if(b.finished){
       b.v=damp(b.v,67,2.65,dt)
       b.s+=dt*b.v
       b.x=damp(b.x,(b.id-3)*3.09,2.3,dt)
       b.angle=damp(b.angle,0,4,dt);b.slip=damp(b.slip,0,4,dt);b.smoke=0
       return
    }
    const k=road.curve(b.s+4),d=this.difficulty
    const info=road.nextTurn(b.s,138)
    let radius=999,bend=0,inside=false
    const section=mod(b.s,road.length)
    let exit=road.turns.find(t=>section>=t.start&&section<t.end)
    const t=exit||info
    const lead=exit?0:info?.d||0
    const angle=road.curve(b.s+9)
    const guard=road.split(b.s)
    if(t?.cut&&lead<83){
      // Each AI driver commits to one lane before the nose of an island.
      inside=(b.id+t.section+Math.floor(b.s/road.length))%5<d
      if(guard&&b.cutLane)inside=b.cutLane>0
    }
    let lane=Math.sin(b.s*.0072+b.id*2.24)*2.61+Math.sin(b.s*.017+b.id)*1.13
    const entry=t?smooth(62,0,lead):0
    if(t){
      const progress=exit?(section-t.start)/(t.end-t.start):0
      const apex=entry*smooth(1,.67,progress)
      const bite=lerp(-2.33,2.65,smooth(-.15,.39,progress-lead/70))
      lane+=t.sign*bite*apex
      if(t.cut&&lead<83){
        const point=inside?7.18:Math.min(-1.14,lane*t.sign-1.1)
        lane=lerp(lane,t.sign*point,smooth(83,22,lead))
      }
      radius=t.radius
      bend=entry*clamp((1/t.radius-.007)*55)
    }
    if(this.precision){
       const gate=road.gates.find(g=>g.s>section-21&&g.s<section+93)
       if(gate)lane=lerp(lane,-gate.side*3.74,smooth(93,42,gate.s-section)*smooth(-21,1,gate.s-section))
    }
    let protect=1
    for(let a of this.all){
       if(a===b||a.finished)continue
       let diff=a.s-b.s
       if(diff<-1.8||diff>22)continue
       if(guard&&b.cutLane!==a.cutLane)continue
       if(Math.abs(a.x-b.x)<2.98){
         let sign=Math.abs(a.x-b.x)<.06?(b.id%2?-1:1):Math.sign(b.x-a.x)
         if(Math.abs(b.x)>road.half(b.s)-3.38&&Math.sign(b.x)===sign)sign=-sign
         if(!(t?.cut&&inside&&lead<46))lane=b.x+sign*3.16
         if(diff<5.5&&Math.abs(a.x-b.x)<2.11&&a.v>25)protect=.918
       }
    }
    if(guard){
       if(!b.cutLane)b.cutLane=b.x*guard.sign>guard.x?1:-1
    }else b.cutLane=0
    const [l,h]=margins(b,road,1.46)
    lane=clamp(lane,l+.41,h-.41)
    b.lane=damp(b.lane,lane,this.time<1.5?.6:4.33,dt)
    b.x=clamp(damp(b.x,b.lane,3.04,dt),l,h)
    b.angle=damp(b.angle,Math.atan2((b.x-b.prevX)/dt,Math.max(b.v,14)),9,dt)
    const top=[67,81.4,92.1][d]*b.skill
    const gap=clamp((this.p.s-b.s)/160,-1,1)
    const pace=(1+.044*gap)*(d===2?[.982,1.012,1.024,1.011,1.004,1.013,1.012,1.014,1.015][this.series?road.stage(b.s).index:road.index]:1)
    const braking=[33,40.8,46][d]
    let target=(top+b.boost*14.46)*protect
    if(t){
       const r=radius-(t.cut&&inside?5.6:0)
       const limit=(2.57*r)/(1+.0117*r)*[.77,.949,1.075][d]*b.skill
       target=Math.min(target,Math.sqrt(limit*limit+braking*1.82*Math.max(0,lead-5)))
    }
    let desired=target*pace
    b.brake=desired<b.v-2.4?1:0
    let ratio=b.v/top
    let accel=([16.6,20.58,23.65][d]-9.6*ratio*ratio)*b.skill+b.boost*25
    b.v=clamp(desired,b.v-braking*dt,b.v+Math.max(1,accel)*dt)
    if(road.layout.grade&&!b.jump)b.v-=9.81*road.grade(b.s)*dt
    b.s+=b.v*dt*Math.cos(b.angle)/(1-clamp(k*b.x,-.32,.37))
    b.turn=damp(b.turn,clamp(angle*41,-1,1),8.5,dt)
    b.drifting=Math.abs(angle)>.0145&&b.v>32&&b.jump<=0
    b.slip=damp(b.slip,b.drifting?clamp(angle*18,-.57,.57):0,9,dt)
    b.smoke=damp(b.smoke,b.drifting?.62:0,8,dt)
    this.testPad(b)
    if(this.time>b.boostGate&&bend<.41&&b.kick<=0){
       b.nitro=1.42
       b.boostGate=this.time+[17.49,12.16,9.14][this.difficulty]+3*Math.sin(b.s*.002+b.id)
    }
 }
 contact(dt){
   let p=this.p,draft=false
   for(let a of this.bots){
     let d=this.series?a.s-p.s:mod(a.s-p.s+this.road.length*.5,this.road.length)-this.road.length*.5
     let x=p.x-a.x
     if(!a.finished&&d>4.8&&d<20&&Math.abs(x)<2.22&&p.v>32)draft=true
   }
   // Project overlapping rounded footprints apart along their shallowest axis.
   // Road-relative positions stay continuous even across the finish seam.
   for(let pass=0;pass<3;pass++)for(let j=0;j<this.all.length-1;j++){
     const a=this.all[j]
     if(a.s>this.goal+100)continue
     for(let k=j+1;k<this.all.length;k++){
       const b=this.all[k]
       if(b.s>this.goal+100||Math.abs(a.air-b.air)>1.03)continue
       let ds=b.s-a.s
       if(!this.series&&Math.abs(ds)>this.road.length*.5)ds=mod(ds+this.road.length*.5,this.road.length)-this.road.length*.5
       let dx=b.x-a.x,z=Math.abs(ds),x=Math.abs(dx)
       if(z>4.62||x>2.23)continue
       let sideDepth=2.23-x-.76*smooth(3.52,4.63,z)
       let longDepth=4.62-z-.69*smooth(1.23,2.23,x)
       if(sideDepth<=0||longDepth<=0)continue
       let sign=x>.023?Math.sign(dx):a.x<0?1:-1
       const player=a.id===0
       const lateral=sideDepth<longDepth*1.47||z<3.54
       if(lateral){
         const [al,ah]=margins(a,this.road,1.2),[bl,bh]=margins(b,this.road,1.2)
         let aa=a.x,bb=b.x
         a.x=clamp(aa-sign*sideDepth*(player?.32:.5),al,ah)
         b.x=clamp(bb+sign*(sideDepth-Math.abs(a.x-aa)),bl,bh)
         a.x=clamp(a.x-sign*Math.max(0,sideDepth-Math.abs(a.x-aa)-Math.abs(b.x-bb)),al,ah)
         if(!player)a.lane=clamp(a.lane-sign*.08,al,ah)
         b.lane=clamp(b.lane+sign*.08,bl,bh)
       }else{
         let trail=ds>0?a:b,lead=ds>0?b:a
         // A rear tap transfers some speed while leaving the leading car in control.
         const over=Math.max(0,trail.v-lead.v)
         trail.s-=longDepth
         if(over>0){
           lead.v+=over*(lead.id===0?.08:.16)
           trail.v-=over*(trail.id===0?.7:.86)
         }
         const other=trail.id===0?lead:trail
         let prefer=other===b?sign:-sign
         if(other.x*prefer>5.82)prefer*=-1
         other.lane=clamp(other.lane+prefer*dt*11.4,-7.58,7.58)
       }
       if(player&&a.contact<=0&&b.contact<=0&&a.v>6){
         a.contact=.48;b.contact=.51
         a.angle-=sign*(lateral?.052:.022)
         this.tell('contact',-sign)
       }
     }
   }
   this.draft=damp(this.draft,draft?1:0,5,dt)
   if(draft)this.energy(6*dt)
 }
 syncGhost(){
   const g=this.ghost
   if(!g)return
   let t=this.time*12,i=Math.floor(t)
   const a=g.frames[i],b=g.frames[i+1]||a
   g.hidden=!a
   if(!a)return
   let f=k=>lerp(a[k],b[k],t-i)
   g.s=f(0)/100;g.x=f(1)/100;g.angle=f(2)/1000;g.slip=f(3)/1000;g.air=f(4)/100
   g.v=(b[0]-a[0])*.12;g.turn=f(5)/100;g.boost=f(6)/100
 }
 step(input,dt=STEP){
   if(this.result)return
   const p=this.p
   if(this.mode===1&&this.time>=this.nextSample&&this.replay.length<7200){
     this.replay.push([p.s*100,p.x*100,p.angle*1000,p.slip*1000,p.air*100,p.turn*100,p.boost*100].map(Math.round))
     this.nextSample=this.replay.length/12
   }
   this.time+=dt
   this.drive(input,dt)
   for(let bot of this.bots)this.ai(bot,dt)
   if(this.bots.length)this.contact(dt)
   this.syncGhost()
   const now=(a,s)=>this.time-dt+dt*clamp((s-a.prevS)/Math.max(.000001,a.s-a.prevS))
   for(let a of this.all)if(a.s>=this.goal&&!a.finished&&(this.mode!==3||a===p))a.finished=now(a,this.goal)
   this.order.sort((a,b)=>(a.finished&&b.finished?a.finished-b.finished:a.finished?-1:b.finished?1:b.s-a.s))
   this.place=this.order.indexOf(p)+1
   if(this.downhill||this.series){
     const idx=this.sectorTimes.length,sector=this.road.sectors[idx]
     if(sector&&p.s>=sector.end){
       const at=now(p,sector.end)
       this.sectorTimes.push(at)
       if(sector.end<this.goal)this.tell(this.series?'transfer':'sector',idx,at)
     }
   }
   const stripe=this.pointToPoint?this.goal:this.lap*this.road.length
   if(p.s>=stripe){
     let crossing=now(p,stripe)
     this.lapTimes.push(crossing-this.split);this.split=crossing
     if(this.lap<this.laps){this.lap++;this.tell('lap',this.lap)}
     else {
       if(this.lesson&&p.drifting)this.stopDrift(!p.wall&&!this.grazed)
       this.result={time:p.finished,place:this.place,stats:{...this.stats},laps:[...this.lapTimes]}
       if(this.downhill||this.series)this.result.sectors=this.sectorTimes.map((value,i)=>value-(this.sectorTimes[i-1]||0))
       if(this.lesson)this.result.passed=!this.stats.bumps&&(this.lesson.cut?this.stats.shortcuts>0:this.mastery.size===this.lesson.turns.length)
       this.time=p.finished
       this.tell('finish',this.place)
     }
   }
 }
}
