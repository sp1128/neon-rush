import assert from 'node:assert/strict'
import {Race,idleInput} from '../src/race.js'
import {encodeInput,move} from '../src/grid.js'
const controls=(turn=0,drift=false,quick=false)=>({...idleInput(),turn,drift,quick})
function setup(style,manual){
    const r=new Race({mode:1,track:0,manualMini:manual,driftStyle:style})
    Object.assign(r.p,{s:r.road.turns[0].start-6,x:-1.8,v:60})
    const drive=controls(1,true)
    for(let j=0;j<74;j++)r.step(drive)
    assert.ok(r.p.drifting&&!r.grazed)
    return r
}
const run=(r,input,n)=>{for(let i=0;i<n;i++)r.step(input)}
let count=0
for(const style of [0,1,2])for(const manual of [true,false]){
  for(const hold of [true,false]){
     const r=setup(style,manual)
     const plain=setup(style,manual)
     const before=[r.p.s,r.p.x]
     const input=controls(0,hold,true)
     run(r,input,8);run(plain,controls(),8)
     assert.ok(!input.quick&&!r.p.drifting)
     assert.equal(r.events.filter(e=>e.name==='quick').length,1)
     assert.equal(r.stats.minis,plain.stats.minis)
     assert.equal(r.spray.left,plain.spray.left)
     assert.ok(Math.abs(r.p.slip)<Math.abs(plain.p.slip)*.31)
     assert.ok(r.p.s>before[0]&&Math.abs(r.p.x-before[1])<2.6)
     assert.ok(!r.events.some(e=>e.name==='reset'))
     if(hold){
        run(r,controls(1,true),20);assert.ok(!r.p.drifting)
        run(r,controls(),1)
        run(r,controls(1,true),1);assert.ok(r.p.drifting)
     }
     count++
  }
  for(const delay of [1,6,18,32,48,73]){
     const a=setup(style,manual),b=setup(style,manual)
     for(const [n,input] of [[delay,controls()],[1,{...controls(0,true,true),mini:2,nitro:true}],[18,controls()]]){
         const bits=encodeInput(input)
         move(b,n,bits);run(a,input,n)
         assert.deepEqual(a.p,b.p);assert.deepEqual(a.stats,b.stats)
         assert.deepEqual(a.events,b.events);assert.deepEqual(a.spray,b.spray)
     }
     assert.equal(a.events.some(e=>e.name==='quick'),delay<=48)
     assert.equal(a.stats.minis,2)
     count++
  }
  for(const phase of ['straight','wall','jump','reset','opposite']){
     const r=phase==='straight'?new Race({mode:1}):setup(style,manual)
     if(phase==='straight')r.p.v=67
     if(phase==='wall')r.p.wall=.1
     if(phase==='jump'){r.p.duration=1;r.p.jump=.7}
     if(phase==='reset')r.resetCar()
     r.step(controls(phase==='opposite'?-1:0,true,true))
     assert.ok(!r.events.some(e=>e.name==='quick'),phase)
     count++
  }
}
console.log('Quick exit OK:',count,'cases with release, re-entry, neutral, recovery prevention, both boost modes and identical room inputs.')

