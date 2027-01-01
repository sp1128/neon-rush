import {Race,idleInput} from '../src/race.js'
import {courses} from '../src/course.js'
import assert from 'node:assert/strict'
// Enter both guardrails on each non-split bend of 70 degrees or more.
// Test keeping drift held, releasing it on countersteer and plain steering.
// The exit time includes the full 128 ms collision indicator tail.
for(const mode of ['hold','lift','grip']){
const stats={inner:[],outer:[]}
for(const c of courses)for(const t of c.turns){
 if(t.cut||t.degrees<70)continue
 for(const type of [0,1,2,3,4,5])for(const v of [46,66,85])for(const side of [1,-1]){
    const r=new Race({track:c.index,type,mode:1}),p=r.p,sgn=t.sign*side
    const road=r.road
    const position=t.start+(t.end-t.start)*.21
    Object.assign(p,{s:position,x:sgn*(road.half(position)-1.355),v,angle:.182*sgn,turn:sgn,steerVel:sgn*.77})
    const inp={...idleInput(),turn:sgn,drift:mode!=="grip"}
    let hit=null,delta=0
    for(let j=0;j<190;j++){
       const old={...p}
       if(hit!==null&&j>=hit+8){inp.turn=-sgn;inp.drift=mode==="hold"}
       r.step(inp)
       assert.ok(!r.events.some(e=>e.name==='reset'))
       assert.ok(p.s>old.s)
       if(hit===null&&p.wall>0){
          hit=j
          assert.ok(hit<7&&p.drifting===inp.drift,[c.index,t.section,side,v,type,hit,delta,position,p.s,p.jump,p.v])
          assert.ok(sgn*p.x>3.6)
          assert.ok(Math.abs(p.angle-old.angle)<.062)
          assert.ok(Math.abs(p.slip-old.slip)<.04)
          assert.ok(p.angle*sgn>=-.012)
       }
       assert.ok(Math.abs(p.x-old.x)<.52)
       if(hit!==null&&j>hit+8&&p.wall===0){
           delta=(j-hit-8)/120
           break
       }
    }
    assert.ok(hit!==null&&delta>0&&delta<=.45,[c.index,t.section,side,v,type,hit,delta])
    stats[side===1?'inner':'outer'].push(delta)
 }
}
for(const key of Object.keys(stats)){
    const arr=stats[key].sort((a,b)=>a-b)
    assert.equal(arr.length,18*courses.reduce((n,c)=>n+c.turns.filter(t=>!t.cut&&t.degrees>=70).length,0))
    assert.ok(arr[Math.floor(arr.length*.95)]<.32)
    console.log(mode,key,arr.length,'median',arr[Math.floor(arr.length*.5)].toFixed(3),'p95',arr[Math.floor(arr.length*.95)].toFixed(3),'max',arr.at(-1).toFixed(3))
}
}

