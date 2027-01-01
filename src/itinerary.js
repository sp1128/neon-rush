// A chain has one distance coordinate, clock and simulation for every car.
// Static scenery is local to a circuit. Only its renderer changes coordinates
// inside the straight transfer tunnel. The neighbouring road cross sections
// have the same frame and width there, even on the mountain's summit.
import {courses} from './course.js'
import {mod,smooth,lerp} from './util.js'
import {tracks,validSeries} from './catalog.js'

export const presets=[
  {name:'山海穿越',series:[4,5,3]},
  {name:'霓虹飞驰',series:[0,7,2]},
  {name:'巅峰三连',series:[6,7,8]}
]
export const totalKm=ids=>(ids.reduce((sum,id)=>sum+courses[id].length,0)/1000).toFixed(2)
export const totalBends=ids=>ids.reduce((sum,id)=>sum+courses[id].turns.length,0)
export function gateSet(road){
 const list=[]
 // Leave the takeoff, landing, shortcut approaches and junctions clear.
 // Each island has a 37 m taper; never pop a wall into the driver's lane.
 for(const [i,t] of road.turns.entries()){
   if(t.cut||t.degrees<55)continue
   const prev=list[list.length-1]
   const s=t.start+Math.min((t.end-t.start)*.39,27)
   if(s<128||s>road.length-93||prev&&s-prev.s<202)continue
   if(road.cuts.some(a=>a.a<s+97&&a.b>s-69))continue
   if(road.pads.some(a=>a.jump?s>a.s-47&&s<a.s+133:Math.abs(a.s-s)<41))continue
   const side=prev?-prev.side:(i%2?t.sign:-t.sign)
   list.push({s,side,start:s-42,end:s+28})
 }
 return list
}
export function barrierAt(road,s){
 if(!road.gates)return null
 s=mod(s,road.length)
 const g=road.gates.find(g=>s>g.start&&s<g.end)
 if(!g)return null
 const w=road.half(s)
 const k=smooth(g.start,g.s-5,s)*smooth(g.end,g.s+4,s)
 return {side:g.side,edge:lerp(w,Math.max(5.55-w,-.74),k)}
}
function configure(index,linked,precision){
 const c=courses[index]
 if(!linked&&!precision)return c
 const r=Object.create(c)
 if(linked){
   r.junction=true
   // Fade to a common datum through the last and first metres of straight.
   // Terrain remains in its own coordinates, including the 164 m summit.
   const y=c.frames[0].p[1]
   r.frames=c.frames.map((f,j)=>{
     const d=j*c.step-(j>c.count/2?c.length:0)
     if(Math.abs(d)>34)return f
     const k=smooth(14,34,Math.abs(d)),a=f.f[1]*k
     const b=Math.sqrt(1-a*a)
     return {...f,p:[f.p[0]*k,lerp(y,f.p[1],k),lerp(-d,f.p[2],k)],
       f:[0,a,-b],up:[0,b,a],right:[1,0,0],k:0,bank:0,w:lerp(10,f.w,k)}
   })
 }
 if(precision){
   r.gates=gateSet(r)
   // Do not point the normal racing guide through the moving edge of a
   // chicane. Only clone affected frames, so classic layouts are unmodified.
   if(!linked)r.frames=c.frames.slice()
   for(const g of r.gates){
     const x=-g.side*r.half(g.s)*.49
     const first=Math.max(0,Math.floor((g.s-84)/r.step))
     const last=Math.min(r.count-1,Math.ceil((g.s+33)/r.step))
     for(let j=first;j<=last;j++){
        const f=r.frames[j],d=g.s-j*r.step
        const ease=smooth(84,33,d)*smooth(-33,-6,d)
        const line=lerp(f.line,x,ease)
        r.frames[j]={...f,line,signal:lerp(f.signal,-1,ease)}
     }
   }
 }
 return r
}
export class Chain{
 constructor(ids,precision){
    this.index=ids[0]
    this.layout={grade:true}
    this.junction=true
    this.length=0
    this.sectors=[];this.turns=[];this.cuts=[];this.pads=[];this.practice=[]
    if(precision)this.gates=[]
    for(const [n,index] of ids.entries()){
       const road=configure(index,true,precision)
       const start=this.length
       this.length+=road.length
       this.sectors.push({n,index,start,end:this.length,road,name:tracks[index].name})
       for(const t of road.turns)this.turns.push({...t,section:n*100+t.section,s:t.s+start,start:t.start+start,end:t.end+start})
       for(const t of road.cuts)this.cuts.push({...t,a:t.a+start,b:t.b+start,s:t.s+start})
       for(const p of road.pads)this.pads.push({...p,s:p.s+start})
       if(precision)for(const g of road.gates)this.gates.push({...g,s:g.s+start,start:g.start+start,end:g.end+start})
    }
 }
 stage(s){
   for(let i=0;i<this.sectors.length-1;i++)if(s<this.sectors[i].end)return this.sectors[i]
   return this.sectors[this.sectors.length-1]
 }
 // A vehicle just across a joint is still visible in the same tunnel.
 at(s,origin=s){const a=this.stage(origin);return a.road.at(s-a.start)}
 curve(s){const a=this.stage(s);return a.road.curve(s-a.start)}
 grade(s){const a=this.stage(s);return a.road.grade(s-a.start)}
 half(s){const a=this.stage(s);return a.road.half(s-a.start)}
 split(s){const a=this.stage(s);return a.road.split(s-a.start)}
 tunnel(s){
    const a=this.stage(s),d=s-a.start
    return Math.max(a.road.tunnel(d),a.n?smooth(48,24,d):0,a.end<this.length?smooth(48,24,a.end-s):0)
 }
 nextTurn(s,range=162){
    for(const t of this.turns){
       if(t.start-s>range)return null
       if(t.degrees>=33&&t.start-s>=-12)return {...t,d:t.start-s}
    }
    return null
 }
}
export function raceRoad(track,series,precision){
  return validSeries(series)?new Chain(series,precision):configure(track,false,precision)
}
