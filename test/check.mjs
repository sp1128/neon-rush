import assert from 'node:assert/strict'
import {Race,idleInput,STEP} from '../src/race.js'
import {courses,roadPoint} from '../src/course.js'
import {makeTrial,encodeInput,move} from '../src/grid.js'
import {timeText} from '../src/util.js'

import {driver} from './pilot.js'
function control(r,style=3){return driver(r,style,14/120)}
function finish(r){
   const stats=r.stats
   let frame=0,i
   while(!r.result&&r.time<245){
     if(frame++%14===0)i=control(r)
     r.step(i)
     const p=r.p
     assert.ok(Math.abs(p.x)<=r.road.half(p.s)&&p.energy>=0&&p.energy<=100)
     assert.ok(p.v<=111&&p.v>=0&&Number.isFinite(p.s)&&Number.isFinite(p.air))
     assert.ok(1<=r.place&&r.place<=r.all.length)
     r.events.length=0
   }
   assert.ok(r.result)
   assert.equal(r.result.laps.length,r.laps)
   assert.ok(stats.drifts>1&&stats.nitro>0&&stats.air>0)
   assert.ok(Math.abs(r.result.laps.reduce((s,t)=>s+t,0)-r.time)<1e-7)
   return r.result
}
assert.equal(timeText(65.436,3),'01:05.436')
for(const c of courses){
   for(let x of [-6,0,6])assert.ok(roadPoint(c,0,x).every((q,i)=>Math.abs(q-roadPoint(c,c.length,x)[i])<1e-4))
   assert.ok(c.turns.length>=8&&c.pads.some(p=>p.jump))
   for(let i=0;i<c.count;i++){
      const f=c.frames[i]
      assert.ok(f.up[1]>.89&&Math.abs(f.bank)<.296)
      assert.ok(Math.abs(c.frames[(i+1)%c.count].bank-f.bank)<.03)
   }
}
let count=0
for(const type of [0,1,2,3,4,5])for(const difficulty of [0,1,2])for(const track of courses.keys()){
   const r=new Race({track,type,difficulty,laps:1+(track+difficulty+type)%3})
   finish(r);count++
}
for(const track of courses.keys()){
   const r=new Race({track,laps:1,mode:1})
   finish(r)
   const next=new Race({track,laps:1,mode:1,ghost:{type:0,paint:0,frames:r.replay}})
   assert.ok(r.replay.length>180)
   finish(next)
   assert.equal(next.time,r.time)
   assert.deepEqual(next.replay,r.replay)
}
const manual=new Race({auto:false,mode:1})
for(let j=0;j<120;j++)manual.step(idleInput())
assert.equal(manual.p.v,0)
for(let j=0;j<180;j++)manual.step({...idleInput(),gas:true})
assert.ok(manual.p.v>12)
manual.step({...idleInput(),nitro:true})
assert.ok(manual.p.nitro>1&&manual.p.energy===0)
manual.step({...idleInput(),reset:true})
assert.ok(Math.abs(manual.p.x)<.01&&manual.p.nitro===0)
for(let j=0;j<260;j++)manual.step({...idleInput(),brake:true})
assert.equal(manual.p.v,0)
const seats=Array.from({length:6},(_,i)=>({id:i+1,x:2.85*(i-2.5),type:i,paint:i,auto:i%2===0,assist:true,sensitivity:1}))
for(const {id} of seats){
  let options={track:id%courses.length,laps:1}
  const client=makeTrial(options,seats,id,true),host=makeTrial(options,seats,id)
  assert.equal(client.all.length,6)
  while(!client.result&&client.time<100){
     let i=control(client),n=14,m=encodeInput(i)
     for(let k=0;k<n;k++)client.step(i)
     move(host,n,m)
     assert.equal(client.time,host.time);assert.equal(client.p.s,host.p.s)
  }
  assert.ok(client.result)
  assert.equal(client.result.time,host.result.time)
}
console.log('OK · '+count+' solo races, 9 recorded time trials, manual controls and 6 synchronized local drivers.')


// Mountain sprint should reuse the loop without driving into the return climb.
for(const mode of [0,1]){
   for(const type of [0,1,2,3,4,5]){
      const r=new Race({track:4,mode,laps:3,type,downhill:true})
      assert.ok(r.downhill&&r.pointToPoint)
      assert.equal(r.laps,1)
      assert.equal(r.road.turns.filter(t=>t.end<r.goal).length,16)
      assert.ok(r.goal>2198&&r.goal<2199)
      const result=finish(r)
      assert.ok(Math.abs(result.sectors.reduce((sum,x)=>sum+x,0)-r.time)<1e-7)
      assert.ok(result.sectors.length===3&&result.sectors.every(n=>n>1))
      assert.ok(r.p.s>=r.road.valley&&r.p.s<r.goal+1.23)
      assert.ok(r.order.slice(0,r.place).every(p=>p.finished&&p.finished<=r.time))
   }
}
for(const track of [0,1,2,3,5]){
   const r=new Race({track,laps:3,downhill:true})
   assert.equal(r.goal,r.road.length*3)
   assert.ok(!r.downhill)
}
assert.ok(!new Race({track:4,downhill:true,mode:2}).downhill)
assert.ok(!new Race({track:4,downhill:true,mode:3}).downhill)
console.log('OK · 12 downhill sprints. Sector timing, finish order and loop isolation.')
