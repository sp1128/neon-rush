import * as T from 'three'
import {Geo} from './geo.js'
import {add,plus,mul,norm,sub,cross,color,mix3,rand,TAU,PI,lerp,up} from './util.js'
import {place} from './course.js'
import {sign} from './boards.js'

const steel=0x273357,black=0x0b102e,white=0xcffbff,cyan=0x2dfffc,gold=0xffae20
const sides=[-1,1]
function hoop(g,r,w,z,col,n=40,slices=1){
  for(let i=0;i<n;i++){
     if(slices>1&&i%slices===0)continue
     const point=(t,r,z)=>[r*Math.cos(TAU*t/n),r*Math.sin(TAU*t/n),z]
     g.beam(point(i,r,z),point(i+1,r,z),w*.62,w,col,1)
  }
}
// Layered, faceted sandstone buttes. Coordinates are local to each tower.
function sandstone(g,p,r,h,rng){
  const point=(i,y,s)=>plus(p,[Math.cos(i)*s*r,y,Math.sin(i)*s*r*.8])
  const a=rng()*2,n=8
  for(let j=0;j<6;j++){
    const y=h*(j/6),x=h*((j+1)/6)
    const w=1.07-.39*j/6,k=w-(j%2?.067:.025)
    const col=[0x522441,0x813646,0x9e4544,0xc4644c,0x954045,0xcf7054][j]
    for(let i=0;i<n;i++){
       const u=a+i*TAU/n,v=u+TAU/n
       g.quad(point(u,y,w),point(v,y,w),point(v,x,k),point(u,x,k),col,7)
       g.quad(point(u,x-.39,k+.008),point(v,x-.39,k+.008),point(v,x,k+.008),point(u,x,k+.008),j===4?0xff9746:0x592942,j===4?1:0)
       if(j===5)g.tri(point(u,x,k),point(v,x,k),point(a,x,0),0xffac6c)
    }
  }
}
function helio(g,base,h,s,z){
 const p=(x,y,d)=>plus(base,[x,y,d])
 g.box(p(0,h*.5,0),[4,h,4],0x713048)
 for(let k of sides){
    g.beam(p(k*4,0,0),p(k*.8,h+12,k*2),2.2,3,0x3a213d)
    g.beam(p(k*4.1,0,-1.16),p(k*.8,h+12,k*2-1.16),.13,.2,z.cool,1)
 }
 for(let y of [h*.21,h*.78,h]){
    g.rod(p(0,y-1,0),p(0,y,0),4,0x201530,0,6,3.5)
    g.rod(p(0,y,0),p(0,y+.37,0),3.76,gold,1,6,3.76,false)
 }
 for(let k of sides)for(let i=0;i<5;i++){
   const a=p(0,h-3+i*2.1,0),b=p(k*(11-i*.8),h+1+i*2.4,0)
   g.beam(a,b,.85,1.56,0x78273b)
   g.beam(plus(a,[0,.83,-.47]),plus(b,[0,.83,-.47]),.13,.16,i%2?0xff8234:0xffdf7b,1)
 }
}
function shard(g,o,r,h,c,rng){
 const n=6,ring=[]
 for(let j=0;j<n;j++){
    const a=TAU*j/n,k=r*(.75+.23*rng())
    ring.push(plus(o,[k*Math.cos(a),h*(rng()-.5)*.28,k*Math.sin(a)]))
 }
 const t=plus(o,[r*.48,h,0]),b=plus(o,[-r*.25,-h*.72,.17*r])
 for(let j=0;j<n;j++){
    const p=ring[j],q=ring[(j+1)%n]
    g.tri(t,p,q,j%2?0x493082:0x292260)
    g.tri(b,p,q,0x191638)
    if(j%2)g.beam(t,p,r*.021,r*.021,c,1)
    g.beam(q,p,r*.013,r*.013,c,1)
 }
}
function mast(g,f,side,z,rng){
 const A=(x,y,d=0)=>place(f,(f.w+x)*side,y,d)
 const h=6.8+rng()*3.8
 g.beam(A(1.38,-2.1),A(2.88,h),.66,1.1,black)
 g.beam(A(2.46,h*.84),A(1.12,h+.79),.38,.45,steel)
 g.beam(A(1.32,.39,-.5),A(2.52,h-.11,-.51),.125,.15,side<0?z.hot:z.cool,1)
 g.beam(A(2.42,h*.84,-.29),A(1.13,h+.72,-.29),.14,.16,white,1)
}
export function biome(g,c,s,e,z,clear){
   const rng=rand(721+c.index*321+Math.round(s))
   const pass=(space,fn)=>{for(let i=Math.ceil(s/space);i*space<e;i++)fn(i*space,i)}
   pass(c.index===8?32:38,(d,i)=>{
      if(c.inside('tunnels',d)||c.inside('bridges',d)||d<18||d>c.length-28)return
      const f=c.at(d)
      for(let side of sides)if(c.index!==7)mast(g,f,side,z,rng)
   })
   pass(c.index===7?32:21,(d,i)=>{
      let f=c.at(d)
      for(let side of sides){
        const x=(29+rng()*61)*side,P=place(f,x)
        const r=4+7*rng(),h=r*(1.31+rng()*1.72)
        if(!clear(c,P,r*1.34))continue
        if(c.index===6){
           if(i%4===1)helio(g,[P[0],-10,P[2]],Math.max(f.p[1],9)+18+rng()*22,side,z)
           else sandstone(g,[P[0],-14,P[2]],r,29+f.p[1]+h*rng(),rng)
        }else if(c.index===8){
           const center=[P[0],f.p[1]+18+(rng()-.39)*83,P[2]]
           shard(g,center,r,h,i%2?z.cool:z.hot,rng)
           for(let k=0;k<3;k++)shard(g,plus(center,[(rng()-.5)*r*2.4,h*(1.05+rng()*.73),(rng()-.5)*r*2.6]),r*.2,r*.46,z.accent,rng)
        }else{
           const h=43+f.p[1]+80*rng(),A=(dx,dy,dz)=>[P[0]+dx,dy-20,P[2]+dz]
           g.box(A(0,h*.5,0),[r*1.52,h,r*1.38],0x0b0c38)
           for(let k of sides){
              const p=(dir,y)=>A(dir*r*.76,y,k*r*.695)
              const q=(dir,y)=>A(k*r*.766,y,dir*r*.694)
              for(let u of [p,q]){
                 g.quad(u(-1,h),u(1,h),u(1,.1),u(-1,.1),0x527bce,3)
                 g.beam(u(-1,h),u(-1,0),.53,.48,i%3===0?z.hot:z.cool,1)
                 g.beam(u(-1,h),u(1,h),.74,.66,z.accent,1)
                 if(r>7&&rng()>.57)sign(g,'ad'+(i%8),u(-.59,h-4),u(.59,h-4),u(.59,h-4-r*2),u(-.59,h-4-r*2))
              }
           }
           g.rod(A(0,h,0),A(0,h+16,0),.4,0x6870a2,0,4,.11)
           g.rod(A(0,h+16,0),A(0,h+17.2,0),.32,z.hot,1,4)
        }
      }
   })
}
function solarDial(mat){
   const dial=new T.Group(),g=new Geo()
   hoop(g,17.3,.47,0,gold,64)
   hoop(g,16.1,.19,.3,white,72)
   hoop(g,14,.81,0,cyan,64,8)
   for(let i=0;i<24;i++){
      const a=i*TAU/24
      const p=(r,x,h)=>[r*Math.cos(a)-x*Math.sin(a),r*Math.sin(a)+x*Math.cos(a),h]
      g.quad(p(9.2,-.75,0),p(12.87,-.885,-1),p(13.8,.85,-1),p(10,.76,0),i%2?0xf96827:0xffc530,1)
      g.beam(p(18,0,0),p(i%3===0?23:19.5,0,0),.66,.52,0xffdf70,1)
   }
   g.rod([0,0,-1.5],[0,0,0],8.5,0x741947,0,28)
   g.rod([0,0,0],[0,0,.52],7.5,0xffdd79,1,28)
   g.rod([0,0,.57],[0,0,.78],6.92,0x390f35,0,28)
   g.tri([-4,-2,1],[4,-2,1],[0,5,1],0xffba3c,1)
   dial.add(new T.Mesh(g.build(),mat))
   return dial
}
function train(mat){
   const g=new Geo()
   // The cab tapers toward +Z. The two light bands and segmented windows
   // remain readable when the car is beneath the elevated pair of tracks.
   for(let j=0;j<5;j++){
      const z=-j*17.7
      const p=(x,y,d)=>[x,y,z+d]
      const body=0x90c4f2
      g.box(p(0,1.83,0),[3.56,3.07,17.28],body)
      g.box(p(0,.46,0),[3.74,.51,17.42],black)
      g.box(p(0,3.51,0),[2.97,.341,16.58],steel)
      for(let side of sides){
         let q=(y,d)=>p(1.793*side,y,d)
         g.quad(q(1.34,-8.58),q(1.34,8.58),q(2.97,8.58),q(2.97,-8.58),black)
         for(let i=0;i<9;i++){
           let d=i*1.856-7.79
           const R=(y,t)=>p(1.81*side,y,t)
           g.quad(R(1.6,d),R(1.6,d+1.58),R(2.78,d+1.58),R(2.78,d),i%3?0x28cdff:0xcf9fff,1)
         }
         for(let y of [.52,1.19,3.14])g.beam(q(y,-8.51),q(y,8.51),.081,.13,y===3.14?cyan:0xff2b93,1)
         if(!j){
            const A=(w,y,t)=>p(w*side,y,t)
            g.quad(A(1.78,3.3,8.62),A(.94,1.12,14.3),A(1.42,.4,13.6),A(1.78,.4,8.62),body)
            g.quad(A(1.78,3.3,8.62),A(0,3.3,8.62),A(0,1.12,14.3),A(.94,1.12,14.3),0x0a1131)
            g.quad(A(.94,1.12,14.3),A(0,1.12,14.3),A(0,.4,13.6),A(1.42,.4,13.6),body)
            g.beam(A(1.66,1.6,12.05),A(.86,1.06,14.37),.23,.17,white,1)
            g.beam(A(1.76,.85,8.68),A(1.06,.847,14),.16,.16,cyan,1)
         }
      }
   }
   return new T.Mesh(g.build(),mat)
}
function maglev(c,root,mat,anims){
   const model=train(mat)
   // A high viaduct above each local high point, with two trains moving in
   // opposite directions. No fixed columns intersect a lower deck.
   for(const [j,t] of [0,10,18,26,34].entries()){
      const f=c.at(c.anchor(t+.34)),dir=norm([f.f[0],0,f.f[2]]),side=cross(dir,up)
      const node=new T.Group(),g=new Geo()
      const A=(x,y,d)=>[x,y,d]
      const offset=mul(side,j%2?-15:15)
      node.position.fromArray(plus(f.p,offset))
      node.rotation.y=Math.atan2(dir[0],dir[2])+(j===2?.6:0)
      let y=13.5
      for(const a of c.frames){
         const p=sub(a.p,node.position.toArray())
         if(Math.abs(p[0]*Math.cos(node.rotation.y)-p[2]*Math.sin(node.rotation.y))<17)y=Math.max(y,p[1]+12)
      }
      node.position.y+=y
      for(let s of sides){
         g.box(A(3*s,0,0),[5.62,1.36,1080],0x161532)
         for(let x of [1.05,1.27,5.26,5.74]){
            g.box(A(x*s,.75,0),[.19,.19,1080],x<2?0x3eeaff:0xff39ba,1)
            g.box(A(x*s,-.72,0),[.21,.09,1080],0x3381ff,1)
         }
         for(let k=-16;k<=16;k++){
            g.box(A(3*s,-.731,k*31.43),[5.82,.46,1.62],steel)
            g.box(A(3*s,-.992,k*31.43),[4.33,.071,.37],cyan,1)
         }
         const carriage=model.clone()
         node.add(carriage)
         carriage.rotation.y=s===1?0:PI
         anims.push(time=>{
             const k=(time*(47+6*j)+j*132+(s>0?510:463))%1040
             carriage.position.set(3*s,.76,s*(k-470))
         })
      }
      node.add(new T.Mesh(g.build(),mat))
      root.add(node)
   }
}
function orbitRelay(mat){
   const node=new T.Group(),g=new Geo()
   for(const s of sides){
      hoop(g,17,.48,s*1.15,0x9f67ff,72,12)
      hoop(g,14.9,.15,s*.78,0x56f7ff,72)
      hoop(g,11.72,1.2,s*.5,0xf73fb8,60,5)
   }
   for(let j=0;j<6;j++){
      const a=j*PI/3,x=Math.cos(a),y=Math.sin(a)
      g.beam([x*9,y*9,0],[x*24,y*24,0],1.8,2,steel)
      g.beam([x*12,y*12,1.08],[x*22,y*22,1.08],.52,.34,0xffc6ff,1)
   }
   g.oval([0,0,0],[7.3,7.3,7.3],0x080c1b,0,16,10)
   hoop(g,7.51,.34,0,0xe7fbff,56)
   node.add(new T.Mesh(g.build(),mat))
   return node
}
export function frontierLandmarks(c,root,mat,anims){
   if(c.index===7)return maglev(c,root,mat,anims)
   const sun=c.index===6,model=sun?solarDial(mat):orbitRelay(mat)
   for(let [j,loc] of (sun?[.98,8.98,14.97,28.8,40.93]:[.96,12.76,18.86,32.82,42.92]).entries()){
       const frame=c.at(c.anchor(loc)),node=new T.Group()
       node.position.fromArray(place(frame,(j%2?1:-1)*(sun?17:22)))
       node.position.y=frame.p[1]+(sun?30:37)
       const point=c.at(c.anchor(Math.max(0,loc-.95))).p
       node.rotation.y=Math.atan2(point[0]-node.position.x,point[2]-node.position.z)
       node.rotation.x=-.14
       const m=model.clone();node.add(m);root.add(node)
       anims.push(t=>{
          m.rotation.z=(sun?.127:.22)*t*(j%2?-1:1)
          m.rotation.y=.123*Math.sin(.48*t+j)
          m.position.y=2*Math.sin(.68*t+1.13*j)
       })
   }
}
