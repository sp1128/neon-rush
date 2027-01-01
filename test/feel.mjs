import {Race,idleInput,STEP} from '../src/race.js'
import {clamp,rand} from '../src/util.js'
const slot=process.argv[2] || 'current'
console.log(slot)
function impulse(startSpeed,press,slide,steer=1){
    let r=new Race({mode:1,assist:true}),p=r.p
    p.v=startSpeed;p.s=0
    r.road=Object.assign(Object.create(r.road),{curve:()=>0,pads:[]})
    const i=idleInput()
    let hit=-1,mx=0
    for(let j=0;j<190;j++){
       i.turn=j/120<press?steer:0
       i.drift=slide&&j/120<press
       r.step(i)
       mx=Math.max(mx,p.x)
       if(hit<0&&p.hit>0)hit=j/120
    }
    return +(hit>0?-hit:mx).toFixed(2)
}
for(let slide of [false,true])for(let v of [38,80,100]){
  console.log('speed',v,'drift',slide,[.07,.12,.17,.25,.35,.45,.54,.64,.76,.89,1.04].map(n=>impulse(v,n,slide)).join(' '))
}
function pilot(d,id,style,reaction,seed){
    let r=new Race({track:id,difficulty:d}),k=rand(seed)
    let command=idleInput(),next=0,actions=0,pressTime=0
    let meanOffset=0,n=0
    while(!r.result&&r.time<150){
       if(r.time>=next){
         let p=r.p,v=p.v
         let a=r.road.curve(p.s+v*(.24+k()*.182)),b=r.road.curve(p.s+v*(.31+.237*k()))
         let effort=(.49*a+.51*b)*v*.62-.118*p.x-.92*p.angle
         if(style===0)effort=(.62*a+.38*b)*v*.70-.095*p.x
         let turn=Math.abs(effort)> .29+(k()-.5)*.159 ?Math.sign(effort):0
         if(turn!==command.turn)actions++
         command.turn=turn
         command.drift=style>0&&Math.abs(a)>.0064&&p.v>30&&!!turn
         command.nitro=style>0&&p.nitro<=0&&p.energy>=50&&Math.abs(a)<.007&&k()>.3
         next=r.time+reaction*(.80+.45*k())
       }
       r.step(command)
       if(command.turn)pressTime+=STEP
       meanOffset+=Math.abs(r.p.x)
       n++
    }
    return [r.time,r.place,r.stats.bumps,r.stats.drifts,actions,pressTime,meanOffset/n]
}
for(let d of [0,1,2])for(let style of [0,1])for(let delay of [.24,.32,.41]){
   let all=[]
   for(let id=0;id<4;id++)for(let n=1;n<=3;n++)all.push(pilot(d,id,style,delay,n*73))
   let mean=all[0].map((_,i)=>+(all.reduce((s,v)=>s+v[i],0)/all.length).toFixed(1))
   console.log(d,style,delay,'time, rank, bumps, drift, transitions, held, offset',mean.join(' '))
}
