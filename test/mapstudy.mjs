import {Race} from '../src/race.js'
import {courses} from '../src/course.js'
import {run} from './trials.mjs'
import {driver} from './pilot.js'
for (const c of courses.slice(6)){
 const track=c.index
 let heights=c.frames.map(f=>f.p[1]),feet=c.frames.map(f=>f.f[1]),low=Math.min(...heights)
 console.log(track,'L=',c.length.toFixed(1),'Min=',low,'Max=',Math.max(...heights),'drop length',heights.indexOf(low)*c.step,'incline',Math.min(...feet),Math.max(...feet))
 console.log(c.turns.map(t=>Math.round(t.start)+' '+t.section+'@'+c.at(t.start).p[1].toFixed(1)).join(' / '))
 for(let style of [0,1,2,3]){
    let a=run({mode:0,difficulty:1,delay:.17,track,style,seed:1})
    console.log('driving',style,'rank',a.place,a.time+'s',a.bumps,'hits',a.drifts,'drifts',a.chains,'chains',a.nitro,'nitro',a.air,'air',a.hits.join(','))
 }
 for(let exercise=0;exercise<c.practice.length;exercise++){
    for(let style of [1,2]){
     let r=new Race({track,mode:2,exercise}),i,last='',keys=[]
     for(let f=0;!r.result&&f<4000;f++){
       if(f%12===0){
        i=driver(r,style,.1,{cut:style===2&&r.lesson.cut})
        let code=(i.turn<0?'L':i.turn>0?'R':'')+(i.drift?'D':'')+(i.brake?'B':'')
        if(code!==last){keys.push(f/12+code);last=code}
       }
       r.step(i)
     }
     console.log(r.lesson.name,style,r.time.toFixed(2),r.result?.passed,r.stats.bumps,r.stats.perfect+' / '+r.lesson.turns.length,'chains',r.stats.chains,r.impacts.map(a=>a.s.toFixed(1)))
     if(style===2)console.log("'"+keys.join(' ')+"',")
    }
 }
}

