import assert from 'node:assert/strict'
import {Race,STEP,idleInput,maxYaw} from '../src/race.js'
import {courses} from '../src/course.js'
import {tracks} from '../src/catalog.js'
import {driver} from './pilot.js'
import {run} from './trials.mjs'
import {report,toughest} from '../src/debrief.js'
import {demonstration} from '../src/demo.js'

const keys=(turn=0,drift=false,brake=false)=>({...idleInput(),turn,drift,brake})
function drive(r,frames,input){
   for(let j=0;j<frames;j++)r.step({...input})
}
const sample=(track=0)=>new Race({track,mode:1,laps:1})
const rows=[]
let lessons=0,cuts=0
for(const c of courses){
   const track=c.index
   // Matched runs, no teleportation or analog steering. All use the same
   // default car, opponents, key-decision seed and nominal 170 ms interval.
   const styles=[0,1,2,3].map(style=>run({mode:0,difficulty:1,delay:.17,track,style,seed:1}))
   const [straight,braked,drift,boost]=styles
   rows.push({track:tracks[track].name,...Object.fromEntries(styles.map((b,i)=>[
      ['steer','brake','drift','nitro'][i],b.time.toFixed(2)+'s / '+b.bumps+' / P'+b.place
   ]))})
   assert.ok(straight.bumps>=Math.floor(.7*c.turns.length)&&straight.place>=5)
   assert.ok(braked.bumps<=1&&braked.drifts===0)
   assert.ok(drift.time<.87*braked.time&&drift.time<.87*straight.time)
   assert.ok(drift.nitro===0&&drift.drifts>=c.turns.length-2&&drift.chains>=4)
   assert.ok(boost.nitro>1&&boost.time<drift.time&&boost.place<=2)
   // Hands off the wheel. Even with stability assistance the car cannot follow
   // the first bend unaided. There is no automatic steering on approach.
   for(const assist of [true,false]){
      const r=new Race({track,mode:1,assist})
      while(r.p.s<c.turns[0].end&&r.time<8&&!r.stats.bumps){
         r.step(keys());assert.equal(r.p.steerVel,0)
      }
      assert.ok(r.stats.bumps>0)
      const start=r.p.s
      for(let j=0;j<210;j++)r.step(driver(r,2,STEP))
      assert.ok(r.p.s>start+20&&r.p.v>14)
   }
   const check=sample(track)
   const lesson=c.practice[2]
   const turn=lesson.turns[0]
   Object.assign(check.p,{x:turn.sign*c.half(turn.start),s:turn.start,v:50})
   check.step(keys())
   assert.deepEqual(toughest(check),{idx:2,hits:1,name:lesson.name})
   for(const cut of c.cuts){
      // Commit to each side, touch the splitter, then exit. A poor entry
      // must not trigger a shortcut reward. Recentring cancels the bonus.
      for(const side of [-1,1]){
         const r=sample(track),p=r.p
         Object.assign(p,{s:cut.a,x:cut.sign*(cut.x+side*.05),v:54})
         r.step(keys())
         assert.equal(p.cutLane,side)
         assert.ok(r.stats.bumps===1&&p.v<50&&!p.cutClean)
         assert.ok((p.x*cut.sign-cut.x)*side>cut.w+1.08)
         p.s=cut.b+1.34;r.step(keys())
         assert.equal(r.stats.shortcuts,0)
      }
      for(const lap of [0,1]){
         const r=new Race({track,mode:1,laps:2}),p=r.p
         const at=lap*c.length+cut.a
         Object.assign(p,{s:at,x:cut.sign*7.21,v:55})
         r.step(keys());assert.ok(p.cutClean&&p.cutLane===1)
         if(lap===1){
            r.resetCar()
            r.step(keys())
            assert.equal(p.cutLane,-1)
            assert.ok(!p.cutClean&&Math.abs(p.x)<.1)
         }
         p.s=lap*c.length+cut.b+1.35
         r.step(keys())
         assert.equal(r.stats.shortcuts,1-lap)
         assert.equal(p.cutLane,0)
      }
      cuts++
   }
   for(let exercise=0;exercise<c.practice.length;exercise++){
      for(const style of [1,2]){
         const r=new Race({track,mode:2,exercise})
         let k,i=0
         while(!r.result&&r.time<22){
            if(i++%12===0)k=driver(r,style,.1,{cut:style===2&&r.lesson.cut})
            r.step(k)
         }
         assert.equal(r.result?.passed,style===2,r.lesson.name)
         assert.ok(r.p.s>=r.goal&&r.time>2)
         assert.ok(report(r).cells.every(c=>c.speed>0&&c.done===(style===2)))
         if(style===2){
            assert.equal(r.stats.bumps,0)
            if(r.lesson.cut)assert.equal(r.stats.shortcuts,1)
            else assert.equal(r.mastery.size,r.lesson.turns.length)
            if(r.lesson.turns.length>1)assert.ok(r.stats.chains>=1)
         }
      }
      for(const rate of [.5,.75,1]){
         const d=demonstration(track,exercise,rate)
         while(!d.result&&d.time<20)d.step(d.demo.next())
         assert.ok(d.result?.passed&&d.stats.bumps===0&&d.stats.perfect===d.lesson.turns.length,d.lesson.name)
      }
      lessons++
   }
}
// Steering has immediate response and reverses quickly. Test at speed away
// from a pad, holding a short slide on a straight must not generate energy.
for(const d of [-1,1])for(const driftStyle of [0,1,2]){
   const r=new Race({mode:1,laps:1,driftStyle}),p=r.p
   Object.assign(p,{s:75,v:60,energy:0})
   assert.ok(maxYaw(p.v,r.spec,true)>maxYaw(p.v,r.spec)*1.45)
   drive(r,4,keys(d,true));assert.ok(p.turn*d>.3&&p.steerVel*d>.08&&p.drifting)
   drive(r,27,keys(d,true));assert.ok(p.x*d>.45)
   if(driftStyle===0)assert.ok(p.slip*d>.20&&p.slip*d<.31,'soft setting avoids a sudden tail swing')
   else assert.ok(p.slip*d>.38)
   drive(r,12,keys(-d,true));assert.ok(p.turn*d<-.4&&p.steerVel*d<0)
   drive(r,3,keys());assert.ok(!p.drifting&&p.energy===0&&p.kick===0)
}
// A short countersteer just before releasing the handbrake earns an
// extended boost. It must not count as a second corner.
let kicks=[]
for(const counter of [false,true]){
   const r=new Race({track:0,mode:2,exercise:0})
   for(let i=0;i<25;i++)drive(r,12,driver(r,2,.1))
   if(counter)drive(r,5,keys(-1,true))
   r.step(keys())
   const burst=r.events.find(e=>e.name==='slide')
   assert.ok(burst.aux.clean)
   assert.equal(burst.aux.counter,counter)
   assert.equal(r.mastery.size,1)
   assert.equal(r.stats.drifts,1)
   kicks.push(r.p.kick)
}
assert.ok(kicks[1]>kicks[0]+.15)
assert.equal(lessons,27)
assert.equal(cuts,22)
console.log('Single lap simulated. Each column shows time / rail hits / finishing position.')
console.table(rows)
console.log('OK · 36 benchmark races, 27 exercises and their recorded demonstrations, 22 splitters, steering and countersteer.')

