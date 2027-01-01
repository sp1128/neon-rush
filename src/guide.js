import {clamp,mod} from './util.js'

// Advisory only. No call to this module occurs inside the physics simulation.
export function approach(race){
   const p=race.p,c=race.road,s=mod(p.s,c.length),speed=p.v
   if(speed<7)return
   const gate=c.gates?.find(a=>a.s>=s-5&&a.s-s<Math.min(139,Math.max(61,speed*1.72))&&p.s+a.s-s<race.goal)
   const live=c.turns.find(a=>a.degrees>=33&&s>=a.start&&s<a.end-1)
   const t=live||c.nextTurn(p.s)
   if(!t||p.s+(live?0:t.d)>race.goal)return
   const d=live?0:Math.max(0,t.d)
   const symbol=t.degrees>=215?2:t.degrees>=141?1:0
   let kind=t.cut?'cut':symbol>0||t.radius<35?'sharp':''
   let name=(t.sign<0?'左':'右')+(t.cut?'近道':['弯','发卡','回旋'][symbol])
   const detail=live?t.degrees+'°':Math.max(0,Math.round(d/5)*5)+' m'
   const inner=t.cut&&p.x*t.sign>3
   const radius=t.radius-(inner?5.4:0)
   const steer=(.64+.36*race.spec.grip)*(1+(race.sensitivity-1)*.42)
   const target=clamp(2.57*steer*radius/(1+.0117*steer*radius)*1.07,44,96)
   const braking=(speed*speed-target*target)/(99+19.62*c.grade(p.s))+speed*.34+3
   const lead=clamp(.342+(speed-76)*.0033-(radius-43)*.0091,.20,.415)
   const drift=clamp(speed*lead,9,33)
   let action='',next=''
   if(live){
      const left=t.end-s
      const after=c.turns.find(a=>a.start>=t.end&&a.degrees>=33)
      if(after&&after.start-t.end<82&&after.start-s<Math.max(82,speed*1.63)&&p.s+after.start-s<race.goal){
          next=after.sign<0?'接左':'接右'
      }
      const projected=(p.x+speed*Math.sin(p.angle)*.337)*t.sign
      const half=c.half(p.s)-1.82
      if(p.drifting&&left<speed*(p.angle*t.sign>.086?.392:.27)){
          action='回正';kind='exit'
      }else if(p.drifting&&projected>half-.89&&p.angle*t.sign>.094){
          action='反打';kind='exit'
      }else if(p.drifting&&t.degrees>=215&&p.turn*t.sign>.42&&left>speed*.48&&projected>half-1.78&&p.angle*t.sign>.013){
          // Sustained lock on a long spiral slowly eats up the inside lane.
          // Ask for a short lift while the handbrake is still held.
          action='松方向';kind='exit'
      }else if(p.drifting&&speed>target+3.2&&projected<-half*.4&&left>speed*.36){
          action='点刹';kind='brake'
      }else if(!p.drifting&&speed>17&&t.radius<=59&&s-t.start<12){
          action='起漂';kind='initiate'
      }
   }else if(d<Math.min(112,braking)&&speed>target+4&&d>speed*.33){
      action='点刹';kind='brake'
   }else if(!p.drifting&&speed>17&&t.radius<=59&&d<drift){
      action='起漂';kind='initiate'
   }else if(d<84&&t.radius<40&&!t.cut&&!p.drifting){
      action='准备漂移'
   }
   if(gate&&p.s>=0&&t.start<=gate.s&&t.end>=gate.s){
      const side=-gate.side,label=side===1?'靠右':'靠左'
      const distance=gate.s-s
      const priority=action==='点刹'||action==='起漂'||kind==='exit'
      // A gate can ask for the opposite side of a bend. Distinguish the
      // lane to occupy from the direction in which to initiate the drift.
      if(priority||live)return {sign:t.sign,symbol,kind,name,detail,action,next:'窄门'+label,target}
      return {sign:side,symbol:3,kind:'narrow',name:'窄门',detail:Math.max(0,Math.round(distance/5)*5)+' m',action:label,next:name,target}
   }
   return {sign:t.sign,symbol,kind,name,detail,action,next,target}
}

