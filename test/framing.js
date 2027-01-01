import * as T from 'three'
import {Race} from '../src/race.js'
import {RaceView} from '../src/viewrace.js'
import {driver} from './pilot.js'
import {rand} from '../src/util.js'
const aspects=[.363,.401,.462,.562,.75,1.0,1.34,1.78,2.17,2.45]
const tables=[]
for(let aspect of aspects)for(let far of [0,1])tables.push({aspect,far,n:0,maxX:0,maxY:0,edge:0,cut:0,speed:[],width:[],offset:[],pos:[]})
const vec=new T.Vector3()
const X=[-1.13,1.13],Y=[.13,1.28],Z=[-2.28,2.38]
const points=X.flatMap(x=>Y.flatMap(y=>Z.map(z=>[x,y,z])))
for(let track=0;track<6;track++)for(let style of [0,3,4]){
 const race=new Race({track,laps:1,mode:1}),p=race.p
 const f=rand(67)
 const cam=new T.PerspectiveCamera(54,1.78,.11,786)
 const v=new T.Group(),u={player:{value:new T.Vector3()},driveDir:{value:new T.Vector3()}}
 const base={cam,u,race,touch:!!process.env.TOUCH,strength:1,shake:0,follow:0,horizon:0,clock:0}
 v.animate=()=>{}
 const pose=RaceView.prototype.pose,aim=RaceView.prototype.aim
 let next=0,frame=0,input
 while(!race.result&&race.time<110){
    if(race.time>=next){
       input=driver(race,style,.16,{cut:style===4})
       next=race.time+.14+f()*.046
    }
    race.step(input)
    if(++frame%5!==0)continue
    base.clock=race.time
    pose.call(base,p,v,1/24);v.updateMatrixWorld()
    for(let t of tables){
       let {far,aspect}=t
       if(!t.runner||t.runner.race!==race)t.runner={...base,dist:far,far}
       cam.aspect=aspect
       let runner=t.runner;runner.clock=race.time
       aim.call(runner,1/24)
       let min=99,max=-99,y=1
       for(let pt of points){
          vec.set(...pt).applyMatrix4(v.matrixWorld).project(cam)
          min=Math.min(min,vec.x);max=Math.max(max,vec.x);y=Math.min(y,vec.y)
       }
       let edge=Math.max(-min,max)
       t.n++
       if(edge>.95)t.edge++
       if(edge>1||y<-1)t.cut++
       if(edge>t.maxX)t.pos=[track,style,Math.round(p.s),+p.x.toFixed(1),+p.angle.toFixed(2),+p.slip.toFixed(2)]
       t.maxX=Math.max(t.maxX,edge);t.maxY=Math.max(t.maxY,-y)
       t.width.push((max-min)*.5)
       t.offset.push(Math.abs((max+min)*.5))
       if(t.cam)t.speed.push(2*Math.acos(Math.min(1,Math.abs(t.cam.dot(cam.quaternion))))*24*180/Math.PI)
       t.cam=cam.quaternion.clone()
    }
 }
}
function pct(arr,q){arr.sort((a,b)=>a-b);return arr[Math.floor(q*arr.length)]}
console.log('aspect far near-edge% cut% xMax yMax width50 width95 offset95 yaw95 yaw99.9 position')
for(let t of tables){
 const n=x=>x.toFixed(3)
 console.log([t.aspect,t.far,n(t.edge/t.n*100),n(t.cut/t.n*100),n(t.maxX),n(t.maxY),n(pct(t.width,.5)),n(pct(t.width,.95)),n(pct(t.offset,.95)),~~pct(t.speed,.95),~~pct(t.speed,.999),t.pos].join(' '))
}

