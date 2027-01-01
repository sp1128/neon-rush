import {Race,idleInput} from '../src/race.js'
import {courses} from '../src/course.js'
function attempt(track,turnIndex,lead,release,v0,drift=true,trace=false,opts={}){
 let r=new Race({mode:1,track,laps:2,...opts})
 const {road:c,p}=r,t=c.turns[turnIndex]
 p.s=t.start-24;p.v=v0;p.x=-3.1*t.sign
 let time=0,mx=-4,mi=10,ang
 let prev=0,pre=r.time
 const rows=[]
 while(p.s<t.end+20&&r.time<8){
    const turn=p.s>=t.start-lead&&p.s<t.end-release?t.sign:0
    const i={...idleInput(),turn,drift:turn&&drift}
    r.step(i)
    if(turn)time+=1/120
    mx=Math.max(mx,t.sign*p.x);mi=Math.min(mi,t.sign*p.x)
    if(prev!==r.stats.bumps||r.time-pre>=.094){
       pre=r.time
       rows.push([r.time.toFixed(2),~~(p.s-t.start),~~(p.v*3.6),turn,~~(r.road.curve(p.s)*1000),p.steerVel.toFixed(2),p.angle.toFixed(2),p.slip.toFixed(2),p.x.toFixed(1),r.stats.bumps>prev?'HIT':''].join('\t'))
       prev=r.stats.bumps
    }
 }
 if(trace)console.log(' t     m      km/h    turn    k      yaw     velA    slip    line\n'+rows.join('\n'))
 return [t.degrees,t.radius,v0,lead,release,+mi.toFixed(1),+mx.toFixed(1),+time.toFixed(2),r.stats.bumps,+p.x.toFixed(1)]
}
let args=process.argv.slice(2).map(Number)
if(args.length)console.log(attempt(...args,true))
else for(let [track,id] of [[0,0],[0,3],[0,4],[0,7],[1,1],[2,1],[2,3],[2,6]]){
 for(let v of [58,72,82,94]){
    let rows=[]
    for(let lead=-16;lead<=32;lead++){
       rows.push(attempt(track,id,lead,8,v,true))
    }
    let clean=rows.filter(a=>!a[8])
    console.log(track,id,rows[0][0],rows[0][1],v,clean[0]?.[3],clean.at(-1)?.[3],clean.length,'misses',rows.find(a=>a[3]===9)[8])
 }
}
