import {Race,idleInput} from '../src/race.js'
import {driver} from './pilot.js'
import {rand} from '../src/util.js'
export function run({track=0,type=0,style=2,delay=.133,settings={},mode=1,laps=1,downhill=false,difficulty=1,trace=0,seed=1,assist=true}={}){
 const r=new Race({track,type,mode,laps,downhill,difficulty,assist}),p=r.p,q=rand(seed)
 let t=0,i,changes=0,seconds=0,dur=0,latest=0,hits=[],perf=[],boosts=[]
 while(!r.result&&r.time<300){
   let print=false
   if(r.time>=t){
      let b=driver(r,style,delay,settings)
      if(i&&(b.turn!==i.turn||b.drift!==i.drift||b.brake!==i.brake))changes++
      i=b;t=r.time+delay*(seed>0?.8+q()*.4:1);print=true
   }
   if(i.turn)seconds+=1/120
   if(i.drift)dur+=1/120
   r.step(i)
   const hit=r.events.some(a=>a.name==='wall')
   if(hit)hits.push(Math.round(p.s))
   if(r.events.some(a=>a.name==='slide'))perf.push(Math.round(p.s))
   if(r.events.some(a=>a.name==='nitro'))boosts.push(Math.round(p.s))
   if(trace&&(print||hit)&&p.s>=Number(process.env.MIN||0)&&p.s<=(trace>1?trace:4000)){
      console.log([r.time.toFixed(2),Math.round(p.s),p.x.toFixed(1),p.angle.toFixed(2),p.steerVel.toFixed(2),~~(r.road.curve(p.s)*1000),~~(p.v*3.6),['L','-','R'][i.turn+1],i.drift?'D':'-',i.brake?'B':'-',p.drifting?'slide':'',hit?'HIT':''].join('\t'))
   }
   r.events=[]
 }
 const {drifts,chains,bumps,pads,air,shortcuts,nitro}=r.stats
 if(trace)console.log({hits,perf,boosts})
 return {track,type,style,delay,place:r.place,time:+r.time.toFixed(2),bumps,drifts,chains,pads,air,shortcuts,nitro,changes,seconds:~~seconds,dur:~~dur,hits}
}
const options=JSON.parse(process.env.OPT||'{}')
if(process.argv[1]?.endsWith('trials.mjs')&&process.argv.length>2){
 console.log(run({trace:1,...JSON.parse(process.argv[2]),settings:options}))
}else if(process.argv[1]?.endsWith('trials.mjs')){
 const rows=[]
 for(let track of [0,1,2,3,4,5])for(let delay of [.1,.17,.24])for(let style of [0,1,2,3]){
    let b=run({track,delay,style,settings:options,mode:+(process.env.M??1)})
    if(!rows.length)console.log('map car sty step rank sec bumps drifts chains pads air cuts N keys held drift hits')
    rows.push(b)
    console.log(Object.values(b).join(' '))
 }
}
