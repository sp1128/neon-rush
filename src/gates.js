import * as T from 'three'
import {place,roadPoint} from './course.js'
import {Geo} from './geo.js'
import {sign} from './boards.js'
import {zones} from './sky.js'
import {barrierAt} from './itinerary.js'
import {lerp,color,mix3,mul,smooth} from './util.js'

const red=0xff184d,navy=0x0c122c,white=0xffe4cc,lime=0xbcff45
export function narrow(g,c,gate){
 const b=gate.side
 // Use the exact same tapered face for the physical rail and the mesh.
 const P=(d,h=0,dx=0)=>{
   const f=c.at(d),x=barrierAt(c,d)?.edge??f.w
   return place(f,b*(x+dx),h)
 }
 for(let j=0;j<42;j++){
    const s=lerp(gate.start,gate.end,j/42),e=lerp(gate.start,gate.end,(j+1)/42)
    const p=(h,dx=0)=>P(s,h,dx),q=(h,dx=0)=>P(e,h,dx)
    g.quad(p(-.07),q(-.07),q(1.04),p(1.04),navy)
    g.quad(p(.23,-.017),q(.23,-.017),q(.72,-.017),p(.72,-.017),j%4<2?red:white,1)
    g.quad(p(.88,-.017),q(.88,-.017),q(1.03,-.017),p(1.03,-.017),red,1)
    g.quad(p(1.04),q(1.04),roadPoint(c,e,c.half(e)*b,1.04),roadPoint(c,s,c.half(s)*b,1.04),j%4===0?0x883452:navy)
    g.quad(p(.041,-.43),q(.041,-.43),q(.041,-.21),p(.041,-.21),red,1)
    if(j>3&&j<28&&j%5===0)g.beam(p(1.05),p(1.63),.157,.157,red,1)
 }
 const f=c.at(gate.s-4)
 const A=(x,h,z=0)=>place(f,b*(x+barrierAt(c,gate.s).edge),h,z)
 g.beam(A(.33,.43),A(.33,3.9),.29,.3,navy)
 g.beam(A(.33,3.08),A(c.half(gate.s)*.74,3.08),.28,.3,navy)
 sign(g,'turn',A(4.7,3.94,-.21),A(.04,3.94,-.21),A(.04,1.35,-.21),A(4.7,1.35,-.21),0xff6339)
 g.beam(A(4.7,4,-.25),A(.04,4,-.25),.11,.13,red,1)
 // Successive chevrons mark the open side in advance.
 for(let j=0;j<5;j++){
    const d=gate.s-48+j*9
    const x=-b*c.half(gate.s)*.49
    const a=roadPoint(c,d+1.9,x,.049)
    for(let k of [-1,1])g.beam(a,roadPoint(c,d,x+k*1.21,.049),.24,.039,lime,1)
 }
}
export function junction(c,mat,from,to){
 const g=new Geo(),root=new T.Group()
 const a=zones[from],b=zones[to]
 const shape=[[1,.04],[1,4.93],[.74,8.78],[.38,10.12],[0,10.36]]
 const pt=(s,side,i,inset=0)=>{
    const f=c.at(s),[x,h]=shape[i]
    return place(f,(f.w+.54-inset)*side*x,h-inset*.71)
 }
 for(let j=0;j<20;j++){
    const s=j*4-40,d=s+4
    for(const side of [-1,1]){
      const led=mix3(color(side<0?a.hot:a.cool),color(side<0?b.hot:b.cool),smooth(-28,28,s))
      for(let i=0;i<4;i++){
         const p=(k,x)=>pt(s,side,k,x),q=(k,x)=>pt(d,side,k,x)
         g.quad(p(i,0),p(i+1,0),q(i+1,0),q(i,0),i%2?0x131631:0x10102c)
         g.beam(p(i,.13),q(i,.13),.134,.134,i===3?white:led,1)
         if(j%2===0){
             g.beam(p(i,.26),p(i+1,.26),.45,.42,0x263451)
             g.beam(p(i,.52),p(i+1,.52),.136,.126,led,1)
         }
      }
      const X=(x,y)=>roadPoint(c,x,(c.half(x)+.18)*side,y)
      const mid=X(s+3.28,2.82)
      for(const y of [1.81,3.83])g.beam(X(s+.89,y),mid,.236,.224,j%3?led:white,1)
    }
 }
 const f=c.at(-40),A=(x,y,d=0)=>place(f,x,y,d)
 g.block(A(0,9.34),mul(f.right,7.2),mul(f.up,1.27),mul(f.f,.43),navy)
 sign(g,'course'+to,A(-6.94,10.37,-.47),A(6.94,10.37,-.47),A(6.94,8.24,-.47),A(-6.94,8.24,-.47))
 g.beam(A(-7.21,8,-.46),A(7.21,8,-.46),.128,.13,b.cool,1)
 root.add(new T.Mesh(g.build(),mat))
 // This translucent far wall hides the change of distant skyline while the
 // close lanes, cars, particles and controls remain in view.
 const mask=new Geo(),B=(x,y)=>roadPoint(c,26,x,y)
 mask.quad(B(-12,11),B(12,11),B(12,-.42),B(-12,-.42),white)
 const power={value:0}
 const veil=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{power,sky:{value:new T.Vector3(...color(b.cool))}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform float power;uniform vec3 sky;varying vec2 v;void main(){float r=length((v-.5)*vec2(1.63,1.));vec3 rgb=mix(vec3(.96,1.,1.),sky,.24+.56*smoothstep(.28,.81,r));gl_FragColor=vec4(rgb,power);}'
 })
 veil.forceSinglePass=true
 const curtain=new T.Mesh(mask.build(),veil)
 curtain.renderOrder=25
 root.add(curtain)
 root.light=delta=>{power.value=smooth(-33,-4,delta)*smooth(20,3,delta)}
 return root
}
