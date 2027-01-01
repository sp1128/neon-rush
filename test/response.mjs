// Measure normal tap travel, initial lock, reversal and release on a flat road.
import {Race,idleInput,STEP} from '../src/race.js'
export function response(v=80,slide=false,length=20,sensitivity=1,keep=false,driftStyle=0){
 const r=new Race({mode:1,assist:true,sensitivity,driftStyle}),p=r.p
 p.v=v;p.s=0
 r.road=Object.assign(Object.create(r.road),{curve:()=>0,pads:[],half:()=>100,split:()=>null})
 const i=idleInput()
 const out={v,slide,length}
 for(let j=0;j<length+260;j++){
    i.turn=j<length?1:0
    i.drift=slide&&(j<length||keep)
    r.step(i)
    if(j===5)out.yaw50=+p.steerVel.toFixed(3)
    if(j===length-1){out.held=+p.x.toFixed(2);out.peak=+p.steerVel.toFixed(3)}
    if(j>=length&&out.stop==null&&Math.abs(p.steerVel)<out.peak*.1)out.stop=Math.round((j-length+1)*1000*STEP)
    if(j>=length&&out.trail==null&&Math.abs(p.angle)<.016)out.trail=Math.round((j-length+1)*1000*STEP)
 }
 out.x=+p.x.toFixed(2)
 const k=new Race({mode:1,sensitivity,driftStyle})
 k.p.v=v;k.p.s=0;k.road=r.road
 for(let j=0;j<30;j++)k.step({...i,turn:1,drift:slide})
 for(let j=0;j<36;j++){
    k.step({...i,turn:-1,drift:slide})
    if(k.p.steerVel<0){out.reverse=Math.round((j+1)*1000*STEP);break}
 }
 return out
}
if(process.argv[1]?.endsWith('response.mjs')){
 let rows=[]
 for(let speed of [38,80])for(let slide of [false,true])for(let n of [9,14,20,30,42])rows.push(response(speed,slide,n))
 console.table(rows)
}
