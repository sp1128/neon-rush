import {Race,STEP,idleInput} from '../src/race.js'
import {clamp} from '../src/util.js'
import assert from 'node:assert/strict'
import {driver} from './pilot.js'
const pilot=(race,style)=>driver(race,style,14/120)
export function run(track=0,d=1,style=2,type=0,laps=2,mode=0){
 const race=new Race({track,type,laps,mode,difficulty:d})
 let input, maxOffset=0,n=0,taps=0,places=[],last=6
 while(!race.result&&race.time<200){
   if(n%14===0){
      let newKeys=pilot(race,style,n)
      taps+=input!=null&&input.turn!==newKeys.turn?1:0;input=newKeys
   }
   race.step(input,STEP)
   maxOffset=Math.max(maxOffset,Math.abs(race.p.x))
   if(race.place!==last){last=race.place;places.push(last)}
   n++
   assert(Number.isFinite(race.p.s))
   assert(Math.abs(race.p.x)<race.road.half(race.p.s))
 }
 let s=race.stats
 if(!race.result)throw new Error("race timeout")
 assert(race.result.laps.length===laps)
 return [track,d,style,type,+race.time.toFixed(2),race.place,...[s.bumps,s.drifts,s.nitro,s.pads,s.air],+(maxOffset).toFixed(1),taps,Math.round(race.p.s-race.bots[0]?.s)]
}
let rows=[]
for(let i=0;i<6;i++)for(let d=0;d<3;d++)for(let s of [0,1,2,3])rows.push(run(i,d,s))
console.log('map diff skill car time rank bumps drifts nitro pads jumps maxX keys gap')
for(let row of rows)console.log(row.join(' '))
