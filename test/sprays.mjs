import assert from 'node:assert/strict'
import {Race,STEP,idleInput} from '../src/race.js'
import {makeTrial,encodeInput,move} from '../src/grid.js'
import {demonstration} from '../src/demo.js'

const idle=(r,n=1,opts={})=>{for(let i=0;i<n;i++)r.step({...idleInput(),...opts})}
function turn(manualMini=true){
 const ref=demonstration(0,0)
 const r=new Race({track:0,mode:2,exercise:0,manualMini})
 let i=0
 while(!r.events.some(e=>e.name==='slide')&&i++<420)r.step({...ref.demo.next()})
 assert.ok(r.stats.drifts===1&&r.stats.bumps===0)
 return r
}
for(const manual of [false,true]){
 const r=turn(manual)
 assert.equal(r.spray.left,manual?2:1)
 assert.equal(r.stats.minis,manual?0:1)
 if(manual)assert.equal(r.p.kick,0)
 for(let i=0;i<2;i++){
   r.step({...idleInput(),mini:1});idle(r,2)
 }
 idle(r,16)
 assert.equal(r.stats.doubles,1)
 assert.equal(r.stats.minis,2)
 assert.equal(r.spray.left,0)
 assert.ok(r.p.surge>0)
 idle(r,15,{mini:1})
 assert.equal(r.stats.minis,2)
}
for(const combo of ['WCW','CWW','WW','W','C','CW','']){
  const r=turn()
  for(const k of combo){r.step({...idleInput(),mini:Number(k==='W'),nitro:k==='C'});idle(r,14)}
  let boost=r.events.filter(e=>e.name==='mini').at(-1)
  assert.equal(r.stats.doubles,Number(combo.match(/W.*W/)!==null))
  if(combo.length===3){
     assert.equal(r.stats.combos,1)
     assert.equal(boost.aux,combo)
     assert.ok(r.p.surge>.52&&r.p.kick>.7)
  }
  if(combo==='WW')assert.equal(boost.aux,'双喷')
  if(combo==='')assert.ok(!r.p.kick)
}
for(const reason of ['release','wall','reset']){
   const r=turn(true)
   if(reason==='release'){
      // Isolate expiry from subsequent corners.
      r.road=Object.assign(Object.create(r.road),{pads:[],curve:()=>0,split:()=>null,half:()=>20})
      idle(r,150)
   }else if(reason==='wall'){
      r.p.x=19
      idle(r)
   }else r.resetCar()
   assert.equal(r.spray.left,0)
   idle(r,1,{mini:1});assert.equal(r.stats.minis,0)
}
for(const manualMini of [true,false]){
   const r=new Race({mode:1,manualMini})
   const pad=r.road.pads.find(b=>b.jump)
   Object.assign(r.p,{x:pad.x,s:pad.s,v:61})
   idle(r)
   assert.equal(r.spray.kind,'air')
   assert.equal(r.spray.left,+manualMini)
   idle(r,1,{mini:1})
   assert.equal(r.stats.minis,1)
   while(r.p.jump>0)idle(r)
   assert.equal(r.spray.kind,'land')
   idle(r,1,{mini:1})
   assert.equal(r.stats.minis,2)
}
for(const manualMini of [true,false])for(const driftStyle of [0,1,2]){
 const seats=[{id:1,paint:1,type:0,x:0,auto:true,assist:true,manualMini,driftStyle,sensitivity:1}]
 const o={track:0,laps:1},client=makeTrial(o,seats,1,true),server=makeTrial(o,seats,1)
 for(const r of [client,server]){
    Object.assign(r.p,{x:-1.81,s:135,v:69})
 }
 for(let i=0;i<24;i++){
    const b=i<15
    const input={...idleInput(),drift:b,turn:+b,mini:i===16?2:0,nitro:i===15}
    const bits=encodeInput(input)
    for(let k=0;k<10;k++)client.step(input)
    move(server,10,bits)
    assert.deepEqual(client.p,server.p)
    assert.deepEqual(client.stats,server.stats)
    assert.deepEqual(client.spray,server.spray)
 }
 assert.ok(server.stats.combos===1&&server.stats.doubles===1)
}
console.log('OK · Automatic + manual mini boost, cooldown, CWW, WCW, airtime, landing, expiration, walls, reset, six synchronized input profiles.')

