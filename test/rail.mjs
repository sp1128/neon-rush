import assert from 'node:assert/strict'
import {Race,idleInput} from '../src/race.js'
import {response} from './response.mjs'
// Brake and handbrake must not get jammed by wall contact. Holding against
// a rail is a continuous scrape. No forced return to the middle on release.
let cases=0
for(const type of [0,1,2])for(const v of [26,48,76,94])for(const sign of [-1,1])for(const drift of [false,true])for(const exit of [0,1]){
   const r=new Race({type,mode:1,laps:1}),p=r.p
   r.road=Object.assign(Object.create(r.road),{curve:()=>0,half:()=>9.3,pads:[],split:()=>null})
   const input={...idleInput(),turn:sign,drift}
   Object.assign(p,{v,s:42,x:sign*5.7})
   let frame=-1,wall=null
   for(let j=0;j<360;j++){
      const old={...p}
      if(frame>=0&&j-frame>6)input.turn=-exit*sign
      if(frame>=0&&j-frame>8)input.drift=false
      r.step(input)
      assert.ok(!r.events.some(e=>e.name==='reset'))
      assert.ok(p.s>old.s&&Math.abs(p.x-old.x)<.53)
      if(frame<0&&p.wall>0){
          frame=j;wall=p.x*sign
          assert.ok(wall>7)
          assert.ok(old.angle*sign>0&&p.angle*sign>=0)
          assert.equal(p.drifting,drift)
          assert.ok(p.v<old.v&&p.v>old.v*.36)
          assert.ok(Math.abs(p.angle-old.angle)<.061&&Math.abs(p.slip-old.slip)<.04)
       }
       if(frame>=0&&j-frame>44){
         if(exit)assert.ok(p.x*sign<wall-.35,[sign,type,v,drift,wall,p.x,p.angle])
         else assert.ok(p.x*sign>wall-.14,[sign,type,v,drift,wall,p.x,p.angle])
         assert.ok(r.stats.bumps===1&&p.v>=14,[sign,type,v,drift,exit,wall,p.x,p.angle,r.stats.bumps,p.v])
         break
       }
   }
   assert.ok(frame>=0)
   r.step({...idleInput(),reset:true})
   assert.ok(r.events.some(e=>e.name==='reset'))
   assert.ok(Math.abs(p.x)<.01&&Math.abs(p.angle)<.001)
   cases++
}
for(const speed of [38,60,80,94]){
 for(const drift of [true,false]){
    const g=response(speed,drift,20)
    assert.ok(g.reverse<=42&&g.stop<75&&g.x<1.85&&g.held>.36,JSON.stringify(g))
    assert.ok(g.x-g.held<1)
 }
}
// Releasing only the steering thumb, a common input on hairpins, should
// no longer steer deep into the inside wall. Test across all speed bands.
for(const v of [38,60,80,94]){
   const distance=(style,keep)=>{
     const a=response(v,true,30,1,keep,style)
     return a.x-a.held
   }
   const free=distance(0,false),soft=distance(0,true)
   assert.ok(soft<1.65&&soft-free<.34,[v,soft,free])
   assert.ok(soft<distance(1,true)&&distance(1,true)<distance(2,true))
}
for(const style of [0,1,2]){
 const r=new Race({mode:1,driftStyle:style})
 r.road=Object.assign(Object.create(r.road),{curve:()=>0,half:()=>32,pads:[],split:()=>null})
 Object.assign(r.p,{s:39,v:70})
 let axis=0
 for(let i=0;i<61;i++){
    r.step({...idleInput(),turn:1,drift:true})
    if(i===12)axis=r.p.slip
 }
 assert.ok(r.p.slip>.389)
 if(style===0)assert.ok(axis<.097)
 if(style===1)assert.ok(axis>.107&&axis<.22)
 if(style===2)assert.ok(axis>.23)
}
console.log('OK ·',cases,'wall entries and releases, manual reset, 8 steering impulses, 4 drift-release speeds, 3 drift profiles.')

