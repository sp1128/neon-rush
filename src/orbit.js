import * as T from 'three'
import {Geo} from './geo.js'
import {TAU,PI,lerp,mix3,add,mul,plus,cross,norm} from './util.js'

const coal=0x07091d,navy=0x181a36,titanium=0x495576,white=0xe8ffff
function polar(t,r,z=0){return [Math.cos(t)*r,Math.sin(t)*r,z]}
function annular(g,n,r,thickness,z,depth,paint,t=0,coverage=1,offset=0){
   for(let i=0;i<n;i++){
      const a=(i+offset)*TAU/n,b=a+coverage*TAU/n
      const a1=polar(a,r,z),a2=polar(a,r-thickness,z),b1=polar(b,r,z),b2=polar(b,r-thickness,z)
      g.quad(a1,a2,b2,b1,paint,t)
      if(depth>0){
        const back=[0,0,-depth]
        const A=plus(a1,back),B=plus(b1,back),C=plus(a2,back),D=plus(b2,back)
        g.quad(a1,b1,B,A,paint,t).quad(a2,b2,D,C,paint,t).quad(A,B,D,C,paint,t)
        if(coverage<1)g.quad(a1,a2,C,A,paint,t).quad(b1,b2,D,B,paint,t)
      }
   }
}
const fireV=`
varying vec2 c;
varying float extent;
void main(){
   vec3 world=(modelMatrix*vec4(position,1.)).xyz;
   c=(uv-.5)*2.;
   extent=length(cameraPosition-world);
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const fireF=`
varying vec2 c;
varying float extent;
uniform float clock;
uniform sampler2D noiseMap;
void main(){
    float d=length(c),a=atan(c.y,c.x);
    float whirl=1.25*clock-9.*d;
    vec2 flow=vec2(c.x*cos(whirl)-c.y*sin(whirl),c.y*cos(whirl)+c.x*sin(whirl));
    float ash=texture2D(noiseMap,flow*.72+clock*.061).r;
    float heat=texture2D(noiseMap,c*1.2-flow*.91).r;
    float tex=.64*ash+.36*heat;
    float r=d+.17*(tex-.54);
    float core=exp(-abs(r-.44)*10.3)+exp(-abs(r-.28)*9.2)*.46;
    float fil=pow(.5+.5*sin(12.*a-48.*r+clock*3.),5.);
    vec3 red=vec3(1.,.18,.036);
    vec3 col=red*(.36+.42*tex+1.28*core)+vec3(.46,.41,.025)*fil*core;
    col+=vec3(1.,.94,.64)*pow(core,3.)*.8;
    col+=vec3(1.,.45,.16)*exp(-abs(c.y)*44.)*exp(-abs(c.x)*2.65)*1.54;
    col*=.22+.78*smoothstep(.016,.308,r);
    col+=vec3(.04,.005,.004);
    col=mix(col,vec3(.55,.18,.23),.61*smoothstep(74.,269.,extent));
    gl_FragColor=vec4(col,1.);
}`
function shell(g,mat){
   return new T.Mesh(g.build(),mat)
}
export function reactorSet(mat,u){
  const node=new T.Group()
  const g=new Geo(),vane=new Geo()
  const ember=0xff4319,hot=0xffb131,cold=0x2dfaff
  // Pylons, ceramic insulation and moving magnetic confinement blades.
  for(let side of [-1,1]){
     const foot=[side*13.5,-78,0],tip=[side*8.7,-10,0]
     g.beam(foot,tip,5.65,5.92,coal)
     g.beam([side*11.12,-51,3.04],[side*8.61,-10,3.04],.53,.58,ember,1)
     g.beam([side*16,-4,-3.7],[side*16,15,-3.7],2.28,2.6,titanium)
     g.beam([side*16,10,-2.3],[side*16,20,-2.3],.42,.42,cold,1)
     g.beam([side*16,18,-2.2],[side*16,21,-2.2],.49,.52,hot,1)
  }
  g.rod([0,0,-11],[0,0,-1],16.5,navy,0,52,15.1)
  annular(g,64,18.75,3.34,1,7,coal)
  annular(g,60,18.3,.36,1.06,0,ember,1)
  annular(g,48,17.65,1.08,1.71,1.3,titanium,0,.78)
  annular(g,24,17.33,.43,1.78,0,hot,1,.77)
  annular(g,60,15.9,.18,1.89,0,white,1)
  annular(g,60,15.25,4.31,0,2.3,navy)
  annular(g,60,14.86,1.83,.11,.12,ember,1,.86)
  annular(g,60,11.74,.22,.19,0,hot,1)
  for(let i=0;i<12;i++){
     const a=i*TAU/12
     const block=(t,r,f)=>polar(a+t,r,f)
     g.beam(block(0,15.8,2.35),block(0,19.53,2.35),1.72,1.49,navy,0,[0,0,1])
     g.beam(block(0,16.56,3.16),block(0,19.29,3.16),.39,.1,cold,1,[0,0,1])
  }
  for(let k=0;k<16;k++){
     const a=k*TAU/16
     vane.quad(polar(a,10,.48),polar(a-.14,14.84,1.22),polar(a+.15,14.95,1.23),polar(a+.27,10,.51),[coal,titanium,navy,coal])
     vane.beam(polar(a-.131,14.41,1.25),polar(a+.02,10,.6),.17,.14,hot,1)
  }
  annular(vane,60,10.42,.74,1,2,coal)
  annular(vane,60,10.07,.22,1.09,0,white,1)
  annular(vane,32,9.78,.34,1.16,0,hot,1,.81)
  const fire=new T.Mesh(new T.CircleGeometry(10.12,64),new T.ShaderMaterial({uniforms:{clock:u.clock,noiseMap:u.noiseMap},vertexShader:fireV,fragmentShader:fireF,side:T.DoubleSide}))
  fire.position.z=.35
  const fan=shell(vane,mat)
  node.add(shell(g,mat),fire,fan)
  return [node,t=>{fan.rotation.z=t*.796}]
}
function band(mat,r,hue,n){
 const g=new Geo()
 annular(g,64,r,1.04,.49,1.1,navy)
 annular(g,64,r+.021,.22,.586,1.23,hue,1)
 annular(g,64,r-.94,.15,.65,1.3,white,1)
 for(let s of [-1,1]){
   annular(g,44,r-.38,.38,s*.565,0,hue,1,.74)
   for(let i=0;i<n;i++){
      let a=i*TAU/n+.33
      g.beam(polar(a,r-1.69,.62*s),polar(a,r+1.26,.62*s),1.57,1.26,coal,0,[0,0,1])
      g.beam(polar(a,r-.71,s*1.32),polar(a,r+.96,s*1.32),.57,.167,hue,1,[0,0,1])
   }
 }
 return shell(g,mat)
}
export function armillarySet(mat,u){
   const node=new T.Group(),core=new Geo(),frame=new Geo()
   const cyan=0x34fff7,pink=0xff38eb,blue=0x6c53ff
   const nested=[band(mat,19.78,cyan,8),band(mat,16.59,pink,6),band(mat,13.41,blue,5)]
   const top=[0,10.4,0],bottom=[0,-10.4,0]
   for(let j=0;j<8;j++){
      let a=j*TAU/8,b=(j+1)*TAU/8
      let x=[Math.sin(a)*7.73,0,Math.cos(a)*7.73],y=[Math.sin(b)*7.73,0,Math.cos(b)*7.73]
      for(let side of [-1,1]){
         const p=side>0?top:bottom
         core.tri(x,y,p,j%2?(side>0?0x7152ff:0x276de8):(side>0?0x1fb3ff:0x4b32cd),1)
         core.beam(x,p,.179,.20,side>0?white:cyan,1)
         core.beam(x,y,.27,.21,white,1)
         let mark=add(mix3(x,y,.5),[0,1,0],side*.15)
         let A=mix3(mark,p,.16),B=mix3(mark,p,.36)
         core.beam(A,B,.367,.37,cyan,1)
      }
   }
   const crystal=shell(core,mat)
   frame.rod([0,-88,0],[0,-21,0],.81,cyan,1,7,.49)
   frame.rod([0,21,0],[0,103,0],.282,pink,1,6)
   for(let side of [-1,1]){
      for(let i=0;i<3;i++){
         let y=side*(22.5+i*3.13)
         frame.rod([0,y,0],[0,y+side*.52,0],6-i*1.18,navy,0,16)
         frame.rod([0,y+side*.56,0],[0,y+side*.86,0],5.85-i*1.18,i%2===0?cyan:pink,1,16)
      }
   }
   node.add(crystal,shell(frame,mat),...nested)
   return [node,t=>{
      crystal.rotation.y=t*.66
      crystal.position.y=Math.cos(t*1.4)*.7
      nested[0].rotation.set(.43+.24*Math.sin(t*.48),.32,t*.32)
      nested[1].rotation.set(.11,t*.79,-.64)
      nested[2].rotation.set(-t*.93,.12,t*.42)
   }]
}
