import * as T from 'three'
import {Geo} from './geo.js'
import {PI,TAU,add,mul,plus,mix3,color,smooth,lerp,clamp,rand,up} from './util.js'
import {place} from './course.js'

function pine(g,o,h,r){
   const P=(x,y,z)=>[o[0]+h*x,o[1]+h*y,o[2]+h*z]
   g.rod(P(0,-.21,0),P(0,.82,0),h*.024,0x152441,0,4,h*.018,false)
   const a0=r()*TAU
   for(let i=0;i<5;i++){
      const a=a0+i*.72,y=.125+i*.149,radius=.204-i*.025
      let tip=P(0,y+.41-i*.029,0)
      const leaf=(j,t)=>P(Math.cos(a+j*TAU/6)*radius*t,y+hue(j)+.08*(1-t),Math.sin(a+j*TAU/6)*radius*t)
      const hue=j=>.024*Math.sin(j*TAU/3+i)
      for(let j=0;j<6;j++){
         let shade=(Math.sin(a+j*TAU/6)+1)*.34+.14
         const green=mix3([.015,.041,.09],[.087,.301,.324],shade)
         const snow=mix3([.08,.18,.33],[.62,.78,.99],shade)
         g.tri(leaf(j,1),leaf(j+1,1),tip,green)
         g.tri(leaf(j,.9),leaf(j+1,.86),plus(tip,[0,.048*h,0]),snow)
      }
   }
}
// Sample the road clearance before raising the mountains, including both
// levels of the spiral. Terrain tiles can be culled separately from the track.
export function* alpineTerrain(c,put){
   const r=rand(671914)
   const tile=21,n=tile*8,cell=6.5,N=n+1
   let data=Array.from({length:N*N},(_,i)=>{
      const x=(i%N)*cell-306,z=Math.floor(i/N)*cell-791
      return {x,z,d:250,base:-26}
   })
   for(let j=0;j<c.count;j+=5){
      if(j%100===0)yield
      const f=c.frames[j],p=f.p
      const ix=Math.round((p[0]+306)/cell),iz=Math.round((p[2]+791)/cell)
      for(let v=Math.max(0,iz-24);v<=Math.min(n,iz+24);v++){
         for(let u=Math.max(0,ix-24);u<=Math.min(n,ix+24);u++){
            const node=data[v*N+u],dx=node.x-p[0],dz=node.z-p[2]
            const d=dx*dx+dz*dz
            if(d>node.d*node.d&&d>28**2)continue
            const dist=Math.sqrt(d)
            if(dist<node.d){
               if(dist<28&&node.d<28)node.base=Math.min(p[1],node.base)
               else node.base=p[1]
               node.d=dist
            }else if(dist<28)node.base=Math.min(p[1],node.base)
         }
      }
   }
   for(let k=0;k<data.length;k++){
      if(k%1536===0)yield
      const v=data[k]
      const {x,z,d,base}=v
      const waves=.49+.22*Math.cos(x*.026-z*.012)*Math.sin(z*.036)+.167*Math.sin(x*.044+z*.013)+.11*Math.cos(z*.071-x*.06)
      const low=-31+waves*48
      const rough=(r()-.5)*(2.4+Math.min(15,d*.163))
      const high=base-7.2+Math.max(0,d-20)*(waves*1.21-.46)
      const h=lerp(high,low,smooth(73,148,d))
      const damp=smooth(15,28,d)
      v.p=[x,h+rough*damp,z]
      v.col=mix3([.104,.226,.38],[.437,.602,.815],clamp(waves*.71+.35*r()))
   }
   for(let z=0;z<n;z+=tile)for(let x=0;x<n;x+=tile){
      const g=new Geo()
      for(let j=z;j<z+tile;j++)for(let i=x;i<x+tile;i++){
         let k=j*N+i
         const a=data[k],b=data[k+1],d=data[k+N],e=data[k+1+N]
         g.tri(a.p,d.p,e.p,a.col,6)
         g.tri(e.p,b.p,a.p,b.col,6)
         if(a.d<21||a.d>112||r()>.237||a.p[1]>97)continue
         const h=5.6+r()*13.5
         pine(g,a.p,h,r)
         if(r()>.71)pine(g,plus(a.p,[2.8,0,3.16]),h*.63,r)
      }
      put(g)
      yield
   }
}
function turbine(mat,size){
   const rotor=new T.Group(),g=new Geo()
   for(let i=0;i<3;i++){
     let a=i*TAU/3
     const p=(x,y,z)=>[Math.cos(a)*x+Math.sin(a)*y,Math.cos(a)*y-Math.sin(a)*x,z]
     const tip=p(1.25,size*.98,.1),edge=p(.063,size,.1)
     g.extrude([p(-.63,1,.12),p(-1.44,6,.2),edge,tip,p(1.18,5,.28),p(.74,1,.12)],[.06,.023,-.21],0xb5d4ef)
     g.beam(p(1.195,5,.34),tip,.25,.23,0x38f9ff,1)
     g.beam(p(.13,size-3,.33),p(1.25,size-3,.28),.63,.31,0xff1a60,1)
   }
   g.rod([0,0,-1.1],[0,0,1.8],1.77,0xe0f2ff,0,12,.61)
   g.rod([0,0,1.62],[0,0,1.92],.66,0x00ffe9,1,12,.51)
   rotor.add(new T.Mesh(g.build(),mat))
   return rotor
}
export function ridgeMachines(c,group,mat,animations){
   // A magnetic accelerator occupies the centre of the stacked road.
   const g=new Geo(),origin=[393.67,0,-491.72]
   const at=(y,angle=0,r=0)=>plus(origin,[Math.sin(angle)*r,y,Math.cos(angle)*r])
   g.rod(at(-26),at(156),9,0x132341,0,16,6.2)
   for(let i=0;i<16;i++){
      const a=i*TAU/16
      g.beam(at(29,a,9.6),at(154,a,7.87),1.82,2.04,0x365074)
      g.beam(at(29,a,10.6),at(154,a,8.97),.41,.46,i%3===0?0xff174b:0x32ffdc,1)
   }
   for(let y of [50,62,86,112,133,151]){
      g.rod(at(y),at(y+3),12.21,0x334159,0,18,11)
      g.rod(at(y+3),at(y+3.61),11.5,y<90?0xff255b:0x18f7ef,1,18)
      g.rod(at(y+3.61),at(y+5.07),11.53,0x152542,0,18,9.4)
   }
   g.rod(at(156),at(365),1.16,0x55ffee,1,10,.5,false)
   for(let [x,y,z,yaw,size] of [[-156,101,-347,.76,32],[184,99,-82,-.83,34],[214,156,-411,.13,41],[542,121,-559,-.52,42],[349,97,-209,-1.09,35],[-120,61,8,2.65,34],[135,91,222,3.7,31],[126,149,-655,2.28,36]]){
      g.rod([x,-39,z],[x,y,z],3.27,0xa4c1e0,0,10,1.44)
      for(let i=4;i<14;i+=3)g.rod([x,y-i,z],[x,y-i+.74,z],1.96,0xff2545,1,12)
      const base=new T.Group()
      base.position.set(x,y,z);base.rotation.y=yaw
      group.add(base)
      const rot=turbine(mat,size)
      base.add(rot);rot.position.z=2.29
      animations.push(t=>rot.rotation.z=.372*t+z*.71)
   }
   group.add(new T.Mesh(g.build(),mat))
}
