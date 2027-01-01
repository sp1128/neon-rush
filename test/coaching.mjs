import {Race,idleInput} from '../src/race.js'
import {approach} from '../src/guide.js'
import {courses} from '../src/course.js'
function turnTest(track,t,v0,response,trace=false){
   const r=new Race({mode:1,track,laps:2}),c=r.road,p=r.p
   r.road=Object.assign(Object.create(c),{pads:[]})
   const prev=c.turns.find(z=>z.section===t.section-2)
   p.v=v0;p.s=t.start-Math.min(99,.94*(t.start-(prev?.end||0)));p.x=-2.55*t.sign
   let i=0,queue=[],holding=false,finished=false
   while(p.s<t.end+10&&r.time<14){
      let a=approach(r)
      if(i%3===0)queue.push(a)
      let command=queue[Math.floor((i-response*120)/3)],cue=command?.action||''
      if(cue==='起漂'&&!finished)holding=true
      if(cue==='回正'&&holding){holding=false;finished=true}
      const turn=cue==='反打'?-t.sign:cue==='松方向'?0:holding?t.sign:0
      r.step({...idleInput(),turn,brake:cue==='点刹',drift:holding})
      if(trace&&(i%9===0||p.hit===.34)){
          console.log([~~(p.s-t.start),~~(p.v*3.6),p.x.toFixed(1),p.angle.toFixed(2),~~(t.end-p.s),turn,cue,p.drifting?'drift':'',p.hit===.34?'WALL':''].join(' '))
      }
      i++
   }
   return [r.stats.bumps,r.stats.drifts,Math.round(p.v*3.6)]
}
let args=process.argv.slice(2).map(Number)
if(args.length)console.log(turnTest(args[0],courses[args[0]].turns[args[1]],args[2],args[3],true))
else for(let track of [0,1,2,3,4,5]){
 const turns=courses[track].turns.filter(t=>t.degrees>=60&&!t.cut)
 for(let v of [53,68,81]){
    let hits=turns.map(t=>[.116,.166,.216,.266].map(tick=>turnTest(track,t,v,tick)))
    console.log(track,v,turns.length,'counts',hits.map(h=>h.reduce((a,b)=>a+(b[0]===0&&b[1]>0),0)).join(' '),'clean',hits.flat().filter(a=>!a[0]&&a[1]).length)
 }
}

