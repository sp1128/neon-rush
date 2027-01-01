import {Race,idleInput,STEP} from '../src/race.js'
import {approach} from '../src/guide.js'
import {courses} from '../src/course.js'
import {rand} from '../src/util.js'
export function driveByFeel(track,idx,speed,lead,tail=4,style=1,offset=-1.8,trace=false){
 const race=new Race({mode:1,track,laps:1})
 const {p,road:r}=race,t=r.turns[idx]
 race.road=Object.assign(Object.create(r),{pads:[]})
 p.v=speed;p.s=t.start-29;p.x=offset*t.sign
 // Human-like input with finite timing error, constant lock until exit.
 let prev=-1,near=10,far=-10
 for(let i=0;i<1200&&p.s<t.end+15&&!race.result;i++){
   const x=p.x*t.sign
   near=Math.min(near,x);far=Math.max(far,x)
   const down=p.s>=t.start-lead&&p.s<t.end-tail
   const turn=down?t.sign:0
   race.step({...idleInput(),turn,drift:style>=1&&down,brake:style===2&&p.s<t.start+2&&p.s>=t.start-22&&p.v>54})
   if(trace&&(prev!==race.stats.bumps||i%10===0)){
     console.log(race.time.toFixed(2),(p.s-t.start).toFixed(1),Math.round(p.v*3.6),Math.round(r.curve(p.s)*1000),x.toFixed(2),p.angle.toFixed(2),p.steerVel.toFixed(2),turn,prev>=0&&prev!==race.stats.bumps?'HIT':'')
     prev=race.stats.bumps
   }
 }
 return {ok:!race.stats.bumps&&(style?race.stats.drifts>0:true),bumps:race.stats.bumps,near,far,speed:Math.round(p.v*3.6)}
}
export function measure(){
 let rows=[]
 for(let t of courses){
  let total=0,hits=[0,0,0]
  for(const [idx,k] of t.turns.entries()){
   if(k.degrees<60||k.cut)continue
   for(let v of [56,70,81])for(let lead of [0,4,8,12,16]){
     total++
     for(let style=0;style<=2;style++)if(driveByFeel(t.index,idx,v,lead,4,style).ok)hits[style]++
   }
  }
  rows.push({track:t.index,total,turn:hits[0],drift:hits[1],brakeDrift:hits[2]})
 }
 console.table(rows)
 return rows
}
if(process.argv[1]?.endsWith('assist.mjs')){
 if(process.argv.length>2)console.log(driveByFeel(...process.argv.slice(2).map(Number),true))
 else measure()
}
