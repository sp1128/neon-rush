import {Race,STEP,idleInput} from '../src/race.js'
import {clamp} from '../src/util.js'
import {driver} from './pilot.js'
function sim(track,difficulty,policy){
 const r=new Race({track,laps:2,mode:0,difficulty})
 let frames=0,time=0,max=0,penetration=0,worst=0
 let botFrames=0,botMax=0
 let k=0
 const input=idleInput()
 while(r.time<280&&!r.result){
    const p=r.p,c=r.road
    if(k%17===0&&policy){
       Object.assign(input,driver(r,policy===2?3:0,17/120))
    }
    r.step(input)
    let min=0
    for(let j=0;j<r.all.length;j++)for(let l=j+1;l<r.all.length;l++){
       const a=r.all[j],b=r.all[l]
       let dx=Math.abs(a.x-b.x),dz=Math.abs(a.s-b.s),dy=Math.abs(a.air-b.air)
       if(dy>.88||dx>=2.06||dz>=4.56)continue
       let overlap=(2.06-dx)*(4.56-dz)/9.394
       if(j===0)min=Math.max(min,overlap)
       else {botFrames++;botMax=Math.max(botMax,overlap)}
    }
    if(min>.04){frames++;time+=STEP}
    else time=0
    max=Math.max(max,time)
    if(min>penetration){penetration=min;worst=r.time}
    r.events=[]
    k++
 }
 console.log([track,difficulty,policy,r.place,r.time.toFixed(1),(frames*STEP).toFixed(2),max.toFixed(2),Math.floor(penetration*100)+'%',Math.floor(worst),Math.floor(botFrames/120),Math.floor(100*botMax)+'%'].join(' '))
}
for(let t=0;t<4;t++)for(let d=0;d<3;d++)for(let i=0;i<3;i++)sim(t,d,i)
