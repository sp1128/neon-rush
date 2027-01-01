import * as T from 'three'
import {Geo,uniform} from './geo.js'
import {TAU,PI,lerp,clamp,rand,mix3,mul,color} from './util.js'
import {Lights,carLights} from './effects.js'
import {Vehicle} from './car.js'
import {makeSky} from './sky.js'
const vert=`
 varying vec3 pos;
 void main(){
   pos=(modelMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
 }`
const wet=`
 uniform sampler2D reflected,asphaltMap,noiseMap;
 uniform vec3 cool,hot,twilight;
 uniform vec2 size;
 uniform float yaw,clock;
 varying vec3 pos;
 float line(float d,float w,float s){return 1.-smoothstep(w,w+s,abs(d));}
 void main(){
   vec2 uv=gl_FragCoord.xy/size;
   uv.y=1.-uv.y;
   vec2 p=pos.xz;
   vec3 view=normalize(cameraPosition-pos);
   float r=length(p);
   float a=atan(p.x,p.y);
   float s=max(.001,.65*fwidth(r));
   vec2 tile=p*mat2(.929,.37,-.37,.929);
   float grain=texture2D(asphaltMap,tile*.236).r-.5;
   float noise=texture2D(noiseMap,p*.193).r;
   float dust=texture2D(noiseMap,tile*1.39).r-.45;
   float puddle=smoothstep(.1,.75,noise+.3*dust);
   float ripples=.055*(1.-puddle)+.016;
   vec3 spec=texture2D(reflected,uv+vec2(grain*.017,dust*ripples+grain*.024)).rgb;
   vec3 col=mix(vec3(.045,.054,.099),vec3(.095,.108,.185),puddle);
   col+=spec*(.25+.47*puddle)*(1.-view.y*.74);
   col+=grain*.16+dust*.044+.009;
   vec2 q=fract(vec2(tile.x/1.64,tile.y/2.46));
   q=min(q,1.-q);
   float seams=min(q.x,q.y);
   col*=.57+.43*smoothstep(.0,.004,seams);
   col+=vec3(.012,.024,.049)*line(seams-.005,.001,.002);
   vec2 car=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*p;
   float sd=length(max(abs(car)-vec2(.8,1.81),vec2(0.)));
   col*=.51+.49*smoothstep(.21,.9,sd);
   col+=cool*exp(-sd*3.53)*(.94+.44*dust);
   col+=hot*exp(-abs(car.y-2.24)*1.45-abs(car.x)*1.22)*.55;
   vec3 glow=mix(hot,cool,smoothstep(-3.1,1.33,p.x));
   if(r<5.){
     float bands=line(r-3.078,.006,s)+line(r-3.67,.01,s)+line(r-3.21,.015,s)*step(.5,fract(a*18./3.14159));
     col+=vec3(.24,.28,.4)*bands*.54;
     float rail=smoothstep(.058,.06,abs(sin(a*3.0+.2)));
     col+=glow*(line(r-3.42,.019,s)*1.5+.22*exp(-abs(r-3.42)*6.))*rail;
     col+=glow*.25*line(r-3.37,.004,s)*rail;
     float ticks=line(r-3.586,.031,s)*step(.83,fract(a*126./3.14159));
     col+=ticks*vec3(.18,.24,.32);
   }
   gl_FragColor=vec4(col,1.);
 }`
const basicV=`
 attribute vec3 aColor;
 varying vec3 col;
 void main(){col=aColor;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`
const basicF=`varying vec3 col;void main(){gl_FragColor=vec4(col,1.);}`
function dock(){
 let g=new Geo()
 const navy=0x0c102a,blue=0x1c3261,silver=0x384575,cyan=0x10ebff,magenta=0xff198e
 for(let s of [-1,1]){
   let light=s>0?cyan:magenta
   for(let k=0;k<8;k++){
     let x=s*(k*4+2)
     g.box([x,.215,-8.96],[3.95,.42,.48],navy)
     g.box([x,.404,-8.71],[3.9,.031,.051],silver)
     g.box([x,.342,-8.693],[3.81,.038,.047],light)
     g.box([x,.093,-8.692],[3.29,.016,.06],blue)
     for(let y of [.685,.96])g.box([x,y,-8.86],[4,.033,.054],blue)
     g.box([x+s*1.91,.735,-8.812],[.085,.647,.102],navy)
     g.box([x+s*1.91,.924,-8.75],[.069,.282,.02],light)
     for(let i=0;i<3;i++)g.beam([x+.125*i,.156,-8.68],[x+.125*i+.065,.256,-8.68],.028,.025,blue,0,[0,0,1])
   }
   for(let j=0;j<5;j++){
     let x=s*((s===1?5.45:5.15)+j*3.35)
     let a=[x,0,-6.11],b=[x+s*2.6,5,-6.1],c=[x+s*3,5,-5.32]
     g.beam(a,b,.64,.69,navy)
     g.beam([x,.2,-5.701],[b[0],4.91,-5.7],.067,.08,light)
     g.beam([x+s*.1,.2,-5.701],[b[0]+s*.1,4.91,-5.7],.022,.023,light)
     g.beam(b,c,.082,.2,blue)
   }
 }
 return new T.Mesh(g.build(),new T.ShaderMaterial({vertexShader:basicV,fragmentShader:basicF,side:T.DoubleSide}))
}
export class Garage {
  constructor(u,pipe,probe,type=0,paint=0){
    this.pipe=pipe; this.u=u; this.probe=probe
    this.scene=new T.Scene()
    this.cam=new T.PerspectiveCamera(32,1,.08,540)
    this.sky=makeSky(u);this.scene.add(this.sky,dock())
    const mat=new T.ShaderMaterial({vertexShader:vert,fragmentShader:wet,uniforms:{...u,reflected:uniform(pipe.reflection.texture),yaw:uniform(0)},extensions:{derivatives:true}})
    this.floor=new T.Mesh(new T.PlaneGeometry(120,110),mat)
    this.floor.rotation.x=-PI/2
    this.floor.position.z=46.07
    this.scene.add(this.floor)
    this.points=new Lights(187)
    this.scene.add(this.points)
    const R=rand(911)
    this.flock=Array.from({length:78},()=>[R(),R(),R(),R()])
    this.angle=0;this.offset=0;this.zoom=1
    this.select(type,paint)
  }
  select(type,paint){
    if(this.car?.type===type){this.car.recolor(paint);return}
    if(this.car)this.car.dispose()
    this.car=new Vehicle(type,paint,this.u)
    this.scene.add(this.car)
  }
  light(){
    this.car.visible=false;this.floor.visible=false
    this.probe.take(this.pipe.r,this.scene,0,1.36,0)
    this.floor.visible=true;this.car.visible=true
  }
  resize(w,h){
    this.w=w;this.h=h
    this.place()
  }
  place(){
    const cam=this.cam,a=this.w/this.h
    const tall=a<1.07
    const fill=tall?Math.min(.861,.698/a):Math.min(.601,1.205/a)
    const span=4.86/fill/a
    const distance=6.94*this.zoom
    const fov=360/PI*Math.atan(span/(2*6.94))
    cam.aspect=a
    cam.fov=fov
    const yaw=2.417+this.angle+this.offset
    let left=0,right=0
    for(let x of [-1.09,1.09])for(let z of [-2.376,2.32]){
      let dx=x*Math.cos(yaw)+z*Math.sin(yaw)
      let dz=z*Math.cos(yaw)-x*Math.sin(yaw)
      let u=dx*6.94/(span*a)/(distance-dz+.065)
      left=Math.min(left,u);right=Math.max(right,u)
    }
    const cx=(tall?.50:.611)-.5*(left+right),cy=tall?(a>.58?.435:.448):.527
    cam.position.set(0,1.523,distance)
    cam.rotation.set(-Math.atan2(cam.position.y-.655,distance),0,0)
    cam.setViewOffset(this.w,this.h,this.w*(.5-cx),this.h*(.5-cy),this.w,this.h)
    cam.updateProjectionMatrix()
  }
  draw(t,dt,mirror=true){
    this.u.clock.value=t
    this.place()
    const yaw=2.417+this.angle+this.offset
    this.car.rotation.y=yaw
    this.car.animate(0,0,-.314)
    this.floor.material.uniforms.yaw.value=yaw
    carLights(this.points,this.car,this.cam,t,.984)
    let glow=this.points
    for(let [x,y,z,k] of this.flock){
       const pos=new T.Vector3(lerp(-6,6,x),.18+4*((y+t*(.018+k*.038))%1),lerp(2,-6,z))
       let r=.014+k*.041
       let pulse=.5+.5*Math.sin(t*(1.7+z*1.7)+x*13)
       glow.point(pos,r,r*.94,x>.49?0x4cdcff:0xff3d97,pulse*.89,2)
    }
    for(let i=0;i<13;i++){
       let dx=i%2?-1:1
       let x=dx*(-41+((i*24.14+t*(2.17+i*.138))%82))
       let pos=new T.Vector3(x,1.8+((i*41)%17)*.427,-26-(i%4)*11)
       let c=i%2?0xff358d:0x30eeff
       glow.point(pos,1.7,.031,c,.91,2)
       pos.x+=.69*dx
       glow.point(pos,.287,.078,0xffffff,1.13,2)
    }
    glow.done()
    if(mirror)this.pipe.mirror(this.scene,this.cam,this.floor)
    this.pipe.draw(this.scene,this.cam,0,0,0,.56)
  }
}
