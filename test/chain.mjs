import assert from 'node:assert/strict'
import {Race,STEP,idleInput} from '../src/race.js'
import {driver} from './pilot.js'
import {makeTrial,encodeInput,move} from '../src/grid.js'
import {cars,tracks,validSeries} from '../src/catalog.js'
import {courses} from '../src/course.js'
import {raceRoad,gateSet,barrierAt,totalBends,presets} from '../src/itinerary.js'
import {recordId} from '../src/store.js'

const eq=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,[a,b])
const sum=arr=>arr.reduce((x,y)=>x+y,0)
assert.equal(cars.length,6)
assert.equal(tracks.length,9)
assert.equal(totalBends(presets[2].series),68)
for(const bad of [null,{},0,[],[1],[0,0],[0,1,2,3,4],['0',1],[0,1.1],[1,9],[-1,1]]){
   assert.ok(!validSeries(bad))
   assert.equal(new Race({track:3,series:bad}).road,courses[3])
}
const old={track:4,mode:1,laps:2,precision:false}
const keys=new Set([old,{...old,downhill:true},{...old,laps:1},{...old,precision:true},
   {...old,series:[4,5]},{...old,series:[5,4]},{...old,series:[4,5],precision:true}].map(recordId))
assert.equal(keys.size,7)
assert.equal(recordId(old),'4.1.2.0')
let joints=0,gates=0
for(const c of courses){
 const gateRoad=raceRoad(c.index,null,true)
 assert.ok(!c.gates&&!c.junction)
 assert.equal(c.frames.length,gateRoad.frames.length)
 assert.ok(gateRoad.gates.length>=5)
 for(const [j,g] of gateRoad.gates.entries()){
    gates++
    if(j>0)assert.equal(g.side,-gateRoad.gates[j-1].side)
    for(let s=g.start+.01;s<g.end;s+=.26){
       const edge=barrierAt(gateRoad,s).edge
       assert.ok(edge+gateRoad.half(s)>=5.549)
       assert.ok(!gateRoad.split(s))
       if(Math.abs(s-g.s)<12){
         const f=gateRoad.frames[Math.round(s/gateRoad.step)]
         assert.ok(f.line*g.side<edge-1.92,'unsafe guide')
       }
    }
    const race=new Race({mode:1,track:c.index,precision:true,laps:1})
    const p=race.p
    Object.assign(p,{x:2*g.side,s:g.start-3,v:55})
    let hit=false
    for(let i=0;i<480&&p.s<g.end+12;i++){
       const inp=idleInput()
       if(hit&&p.x*g.side>-3.08)inp.turn=-g.side
       const last=p.s
       race.step(inp)
       const b=barrierAt(race.road,p.s)
       if(b)assert.ok(p.x*g.side<=b.edge-1.159)
       hit=hit||p.wall>0
       assert.ok(!race.events.some(e=>e.name==='reset'))
       assert.ok(p.s>last&&p.v>0)
    }
    assert.ok(hit&&p.s>=g.end,[c.index,g.s,p.s])
    p.s=g.s;p.x=0;p.v=0
    race.resetCar()
    assert.ok(p.x*g.side<-2.5)
    assert.ok(p.x*g.side<barrierAt(race.road,p.s).edge-1.8)
    // Independently drive through every narrow section with steering
    // and throttle controls only. Starting in the approach lane is legal.
    const test=new Race({mode:1,track:c.index,precision:true,laps:1})
    const k=test.p
    Object.assign(k,{x:-g.side*gateRoad.half(g.start)*.48,s:g.start-3,v:30})
    for(let i=0;i<510&&k.s<g.end;i++){
       const input=driver(test,3,STEP,{gateSpeed:31,width:.55,align:.94,trim:.22,look:.032})
       if(k.v>31)input.brake=true
       input.nitro=false
       test.step(input)
    }
    assert.ok(k.s>=g.end&&test.stats.bumps===0,[c.index,g.s,test.stats.bumps,k.s,k.x])
 }
 const lesson=new Race({track:c.index,mode:2,series:[2,4],precision:true})
 assert.equal(lesson.series,null);assert.ok(!lesson.precision&&lesson.lesson)
 for(const other of courses){
    if(other===c)continue
    joints++
    const r=new Race({track:c.index,series:[c.index,other.index],mode:1,laps:3,precision:true,downhill:true})
    const road=r.road,mark=c.length
    assert.equal(r.laps,1);assert.equal(r.downhill,false)
    eq(r.goal,c.length+other.length)
    for(const delta of [-9,0,9]){
       eq(road.half(mark+delta),10)
       eq(road.curve(mark+delta),0)
       eq(road.grade(mark+delta),0)
       const f=road.at(mark+delta)
       eq(f.p[0],0);eq(f.p[2],-delta)
    }
    Object.assign(r.p,{s:mark-.37,v:82,energy:100,x:1.33})
    r.time=31.75
    r.step({...idleInput(),nitro:true})
    assert.equal(road.stage(r.p.s).index,other.index)
    assert.ok(r.p.nitro>1.9&&r.p.energy===50&&r.p.v>=82)
    eq(r.p.x,1.33)
    assert.equal(r.sectorTimes.length,1)
    assert.ok(r.sectorTimes[0]>=31.75&&r.sectorTimes[0]<r.time)
    assert.equal(r.events.filter(e=>e.name==='transfer').length,1)
    assert.ok(!r.result)
 }
}
console.log('OK ·',joints,'ordered joins and',gates,'narrow gates. Collision, guide, deliberate reset, clean exit and record isolation.')
const seats=cars.map((_,type)=>({id:type+1,x:(type-2.5)*2.65,type,paint:type,auto:true,assist:true,sensitivity:1}))
const paths=[[6,8],[4,5,3],[0,7,2,1],[3,8,7,4],[7,5],[6,7,8]]
function finish(client,host=null){
    let moves=0,changes=0
    const physical=client.mode===3
    while(!client.result&&client.time<440){
       const steps=12,input=driver(client,3,steps*STEP),mask=encodeInput(input)
       if(host)move(host,steps,mask)
       for(let f=0;f<steps;f++)client.step(input)
       const p=client.p
       assert.ok(Number.isFinite(p.v)&&Number.isFinite(p.s)&&p.energy>=0&&p.energy<=100)
       assert.ok(!client.events.some(e=>e.name==='reset'))
       changes+=client.events.filter(e=>e.name==='transfer').length
       client.events.length=0
       if(host){
          assert.equal(host.time,client.time)
          for(const key of ['v','s','x','nitro','energy','angle'])assert.equal(p[key],host.p[key])
          host.events.length=0
       }
       if(!physical)for(const a of client.bots)assert.ok(Number.isFinite(a.s+a.v+a.x))
       moves++
    }
    assert.ok(moves>100&&client.result)
    assert.equal(changes,client.series.length-1)
    assert.equal(client.result.sectors.length,client.series.length)
    assert.ok(client.result.sectors.every(t=>t>10))
    eq(sum(client.result.sectors),client.result.time)
    eq(sum(client.result.laps),client.result.time)
    assert.equal(client.result.laps.length,1)
    if(host)assert.deepEqual(host.result.sectors,client.result.sectors)
}
for(const {id,type} of seats){
  const series=paths[type]
  for(const precision of [false,true]){
     const o={track:series[0],series,precision,laps:1}
     const client=makeTrial(o,seats,id,true),host=makeTrial(o,seats,id)
     assert.equal(client.all.length,6)
     finish(client,host)
     const trial=new Race({...o,type,mode:1})
     finish(trial)
     assert.ok(trial.replay.length>850)
  }
  for(const difficulty of [0,1,2]){
     const simulation=new Race({type,series,precision:true,difficulty,mode:0})
     finish(simulation)
     assert.equal(simulation.bots.length,5)
     assert.equal(simulation.result.place,simulation.order.indexOf(simulation.p)+1)
  }
}
console.log('OK · 12 LAN client/host simulations, 12 time trials and 18 full AI races across 2–4 maps.')
