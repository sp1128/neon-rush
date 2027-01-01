import {machines,axleZ,exhaustZ} from './lineup.js'
import * as T from 'three'
import {PI,TAU,mod,clamp,smooth,lerp,rand,color} from './util.js'
import {uniform} from './geo.js'

const pointV=`
 attribute vec4 appearance;
 attribute vec3 tint;
 varying vec2 xy;
 varying vec3 col;
 varying float shape;
 void main(){
   xy=uv;col=tint*appearance.z;shape=appearance.w;
   vec4 v=modelViewMatrix*vec4(position,1.);
   v.xy+=xy*appearance.xy;
   gl_Position=projectionMatrix*v;
 }`
const pointF=`
 varying vec2 xy;
 varying vec3 col;
 varying float shape;
 void main(){
   float s=dot(xy,xy);
   float k=max(0.,1.-s);
   float alpha=pow(k,2.)*(.18+.87*exp(-s*9.));
   if(shape>.5&&shape<1.5)alpha=pow(k,2.)*exp(-abs(xy.y)*9.);
   if(shape>1.5)alpha=.36*pow(k,3.)+.74*exp(-s*19.);
   gl_FragColor=vec4(col*alpha,1.);
 }`
const stripV=`attribute vec4 tint;varying vec4 col;
 void main(){col=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const stripF=`varying vec4 col;void main(){gl_FragColor=vec4(col.rgb,col.a);}`
function vertices(g,name,n,c){
 const a=new T.BufferAttribute(new Float32Array(n*4*c),c)
 a.setUsage(T.DynamicDrawUsage)
 g.setAttribute(name,a)
 return a.array
}
function setup(g,n){
 let index=new Uint16Array(n*6)
 for(let k=0;k<n;k++){let v=k*4
   index.set([v,v+1,v+2,v+2,v+3,v],k*6)
 }
 g.setIndex(new T.BufferAttribute(index,1))
}
class Quads extends T.Mesh{
 constructor(n,material){
   const g=new T.BufferGeometry();setup(g,n)
   super(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,...material}))
   this.material.forceSinglePass=true
   this.capacity=n;this.frustumCulled=false
   this.positions=vertices(g,'position',n,3)
   this.used=0;g.setDrawRange(0,0)
 }
 done(){
   const g=this.geometry
   g.setDrawRange(0,this.used*6)
   for(let attr of Object.values(g.attributes)){
     if(attr.usage===T.DynamicDrawUsage){
       attr.clearUpdateRanges()
       if(this.used>0)attr.addUpdateRange(0,this.used*4*attr.itemSize)
       attr.needsUpdate=true
     }
   }
   this.visible=this.used>0
   this.used=0
 }
 dispose(){this.geometry.dispose();this.material.dispose();this.removeFromParent()}
}
export class Lights extends Quads{
 constructor(n=320){
   super(n,{vertexShader:pointV,fragmentShader:pointF,side:T.FrontSide})
   let g=this.geometry
   this.style=vertices(g,'appearance',n,4)
   this.tint=vertices(g,'tint',n,3)
   let uv=new Float32Array(n*8)
   for(let k=0;k<n;k++)uv.set([-1,-1,1,-1,1,1,-1,1],k*8)
   g.setAttribute('uv',new T.BufferAttribute(uv,2))
   this.renderOrder=9
 }
 point(v,w,h,c,a=1,shape=0){
   if(this.used>=this.capacity||a<.004)return
   const col=color(c)
   for(let i=0;i<4;i++){
     const k=this.used*4+i
     this.positions[k*3]=v.x;this.positions[k*3+1]=v.y;this.positions[k*3+2]=v.z
     this.style[k*4]=w;this.style[k*4+1]=h;this.style[k*4+2]=a;this.style[k*4+3]=shape
     this.tint[k*3]=col[0];this.tint[k*3+1]=col[1];this.tint[k*3+2]=col[2]
   }
   this.used++
 }
}
class Ribbon extends Quads {
 constructor(n,additive){
   super(n,{vertexShader:stripV,fragmentShader:stripF,blending:additive?T.AdditiveBlending:T.NormalBlending})
   this.tint=vertices(this.geometry,'tint',n,4);this.renderOrder=additive?6:2
 }
 stroke(a,b,width,c,alpha,beta=alpha,wB=width){
   if(this.used>=this.capacity)return
   let k=this.used*4
   const col=color(c)
   for(let j=0;j<4;j++){
     let v=j<2?a:b,w=j<2?width:wB
     let d=j===0||j===3?-1:1
     this.positions[k*3]=v.x+w.x*d;this.positions[k*3+1]=v.y+w.y*d;this.positions[k*3+2]=v.z+w.z*d
     this.tint[k*4]=col[0];this.tint[k*4+1]=col[1];this.tint[k*4+2]=col[2];this.tint[k*4+3]=(j<2?alpha:beta)
     k++
   }
   this.used++
 }
}
export const local=(car,x,y,z)=>new T.Vector3(x,y,z).applyQuaternion(car.quaternion).add(car.position)
const fitted=(car,x,y,z)=>new T.Vector3(x,y,z).applyQuaternion(car.body.quaternion).applyQuaternion(car.quaternion).add(car.position)
const jetSeat=(car,side,x,y)=>fitted(car,side*x,y,exhaustZ(x))
const lightSeat=(car,side,[x,y,z])=>fitted(car,side*x,y,z)
export function carLights(points,car,camera,t,power=1,brake=0){
  const facing=new T.Vector3(0,0,1).applyQuaternion(car.quaternion)
  const v=camera.position.clone().sub(car.position).normalize().dot(facing)
  const spec=machines[car.type]
  for(let side of [-1,1]){
     if(v<.14){
        const p=lightSeat(car,side,spec.head)
        const a=smooth(.12,-.83,v)*power
        points.point(p,.46,.31,spec.beam,a*.56)
        points.point(p,.738,.064,spec.tip,a*.58,1)
        points.point(p,.157,.136,0xeaffff,a*.84,2)
        points.point(fitted(car,side*.76,.237,-2.526),.621,.276,spec.ion,a*.142)
     }
     if(v>-.14){
        const p=lightSeat(car,side,spec.rear),a=smooth(-.12,.57,v)*power
        points.point(p,.701,.318,spec.tail,(.356+brake*.67)*a)
        points.point(p,.641,.056,spec.tail,(.34+brake*.47)*a,1)
        for(let [x,y,r] of spec.drive){
           const exhaust=jetSeat(car,side,x,y)
           points.point(exhaust,r*2.7,r*2.31,spec.beam,a*(.34+.053*Math.sin(t*13)))
        }
     }
  }
  if(v>0&&brake>0)points.point(fitted(car,0,.257,2.418),.419,.177,0xff291a,brake*.81*power)
}

const plumeV=`
 attribute vec3 beam,axis;
 attribute vec4 shape;
 varying vec2 uvJet;
 varying vec3 tint;
 varying vec2 state;
 void main(){
   vec3 right=cross(normalize(axis),normalize(cameraPosition-position));
   float span=length(right);
   right/=max(.0001,span);
   vec3 p=position+axis*shape.y+right*shape.x;
   uvJet=vec2(sign(shape.x),shape.y);
   state=shape.zw;
   tint=beam;
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`
const plumeF=`
 varying vec2 uvJet,state;
 varying vec3 tint;
 void main(){
   float t=uvJet.y;
   float wave=sin(29.*t+state.x+.72*uvJet.x);
   float u=abs(uvJet.x+.034*t*wave);
   float wave2=sin(33.*t-.4+wave*.39);
   float sw=(.68+.047*wave+.058*wave2)*(1.-t*.813);
   float q=u/max(sw,.01);
   float taper=1.-smoothstep(.39,1.,t);
   float shock=clamp(.72-abs(wave2)*.87,0.,1.)*(.32+.68*taper);
   float core=exp(-q*q*(9.-5.*shock));
   float rim=(1.-smoothstep(.59,1.02,q))*.61+.23*exp(-q*q*1.3);
   float halo=exp(-u*u*4.)*(1.-t)*.19;
   vec3 light=tint*(halo+rim+core*.3)+mix(tint,vec3(1.),.74)*core*(.58+shock);
   gl_FragColor=vec4(light*taper*state.y,1.);
 }`
// A single camera-facing plume per nozzle. View-dependent width avoids
// double-bright seams and keeps the jet smooth even at a grazing angle.
export class Plumes extends Quads{
 constructor(n=24){
    super(n,{vertexShader:plumeV,fragmentShader:plumeF})
    this.tint=vertices(this.geometry,'beam',n,3)
    this.axes=vertices(this.geometry,'axis',n,3)
    this.style=vertices(this.geometry,'shape',n,4)
    this.renderOrder=6
 }
 plume(p,dir,radius,col,phase,brightness){
    if(this.used>=this.capacity)return
    const rgb=color(col)
    for(let j=0;j<4;j++){
       const k=this.used*4+j
       p.toArray(this.positions,k*3);dir.toArray(this.axes,k*3)
       this.tint.set(rgb,k*3)
       this.style[k*4]=radius*(j===0||j===3?-1:1)
       this.style[k*4+1]=j<2?0:1
       this.style[k*4+2]=phase
       this.style[k*4+3]=brightness
    }
    this.used++
 }
}
export function jetPlumes(batch,pts,car,t,power=1,display=false){
 const jet=car.heat
 if(jet<.033)return
 const spec=machines[car.type]
 for(let s of [-1,1])for(let [x,y,r] of spec.drive){
    const source=jetSeat(car,s,x,y)
    const cycle=t*27+s*.42+x
    const flicker=1+.046*Math.sin(cycle)+.031*Math.cos(cycle*2.43)
    const len=(display?1.016:1.635)*jet*flicker*(.46+3.6*r)
    const dir=new T.Vector3(s*.023,.039,1).applyQuaternion(car.body.quaternion).applyQuaternion(car.quaternion).multiplyScalar(len)
    const a=jet*power
    batch.plume(source,dir,r*(car.type===4?1.35:1.53),spec.ion,cycle,a*.844)
    pts.point(source,3.89*r,3.56*r,spec.beam,.333*a)
    pts.point(source,1.46*r,1.46*r,spec.tip,.462*a)
    pts.point(source.clone().addScaledVector(dir,.387),2.32*r,2.034*r,spec.ion,a*.328)
    pts.point(source.clone().addScaledVector(dir,.877),1.97*r,1.627*r,spec.beam,a*.167)
 }
}
export class Effects{
 constructor(scene){
   this.lights=new Lights(640);this.plumes=new Plumes()
   this.energy=new Ribbon(850,true);this.rubber=new Ribbon(420,false)
   scene.add(this.lights,this.energy,this.rubber,this.plumes)
   this.trails=new Map()
   this.random=rand(2713);this.flecks=[]
   this.timer=0
 }
 reset(){
   this.trails.clear();this.flecks=[]
 }
 dispose(){this.lights.dispose();this.plumes.dispose();this.energy.dispose();this.rubber.dispose()}
 frame(view,dt){
   const {race,cam,clock}=view
   this.timer+=dt
   const step=this.timer>=1/70
   let interval=this.timer
   if(step)this.timer=0
   const R=this.random,pts=this.lights
   for(let i=0;i<race.all.length;i++){
     const a=race.all[i],car=view.vehicles[i]
     if(!car.visible)continue
     const dist=cam.position.distanceTo(car.position)
     if(dist>94)continue
     let full=i===0
     let power=clamp(1.21-dist*.008)
     carLights(pts,car,cam,clock,power,a.brake)
     const axis=new T.Vector3(0,1,0).applyQuaternion(car.quaternion)
     const across=new T.Vector3(1,0,0).applyQuaternion(car.quaternion)
     const forward=new T.Vector3(0,0,-1).applyQuaternion(car.quaternion)
     const spec=machines[car.type],jet=car.heat
     jetPlumes(this.plumes,pts,car,clock,power)
     if(i>2||dist>41)continue
     const history=this.trails.get(a)||[]
     this.trails.set(a,history)
     if(step){
       let wheels=[],light=[]
       for(let side of [-1,1]){
          let x=side*.986
          let wheel=local(car,x,.054,axleZ[car.type][1])
          wheels.push(wheel)
          light.push(lightSeat(car,side,spec.rear))
          if(a.smoke>.28&&a.air<.12&&a.v>16){
             for(let j=0;j<(full?2:1);j++){
               const vel=axis.clone().multiplyScalar(.8+R()*2.34).addScaledVector(across,side*R()*1.83)
               this.emit(wheel.clone().addScaledVector(across,(R()-.5)*.53),vel,R()*.33+.15,side>0?spec.ion:spec.tip,a.smoke*(full?.43:.253),0)
             }
          }
          if(full&&a.hit>.115&&Math.sign(a.x)===side){
            for(let j=0;j<3;j++)this.emit(local(car,side*1.12,.29+R()*.37,R()*3.7-1.82),axis.clone().multiplyScalar(1+R()*6).addScaledVector(across,-side*R()*4).addScaledVector(forward,-R()*12),.12+R()*.16,0xffb932,1.23,1)
          }
          if(full&&jet>.27){
            const [x,y,r]=spec.drive[Math.floor(R()*spec.drive.length)]
            this.emit(jetSeat(car,side,x+(R()-.5)*r,y+(R()-.5)*r),axis.clone().multiplyScalar(R()*3).addScaledVector(across,side*R()*3),.086+R()*.108,spec.beam,.79,1)
          }
       }
       let last=history[0]
       if(last&&(Math.abs(last.s-a.s)>9||Math.abs(last.x-a.x)>3))history.length=0
       history.unshift({wheels,light,across,axis,s:a.s,x:a.x,burn:a.smoke>.38&&a.air<.1,jet,age:0})
       history.length=Math.min(history.length,full?61:21)
     }
     for(let j=0;j<history.length;j++){
       const seg=history[j],t=seg.age+=dt
       if(!j)continue
       let prev=history[j-1]
       for(let k=0;k<2;k++){
         if(prev.burn&&seg.burn){
            let r=seg.across.clone().multiplyScalar(.147)
            this.rubber.stroke(prev.wheels[k],seg.wheels[k],r,0x060619,.63*smooth(.97,.12,t))
            if(t<.27){
               let w=seg.across.clone().multiplyScalar(.053)
               this.energy.stroke(prev.wheels[k],seg.wheels[k],w,k?spec.beam:spec.ion,.9*smooth(.27,.015,t))
            }
         }
         if(prev.jet>.11&&t<.18){
            let w=seg.axis.clone().multiplyScalar(.062)
            let f=smooth(.18,0,t)*prev.jet
            this.energy.stroke(prev.light[k],seg.light[k],w,spec.tail,.83*f)
            this.energy.stroke(prev.light[k],seg.light[k],w.clone().multiplyScalar(2.3),spec.ion,.28*f)
         }
       }
     }
   }
   for(let j=this.flecks.length-1;j>=0;j--){
     let a=this.flecks[j]
     a.life-=dt
     if(a.life<=0){this.flecks.splice(j,1);continue}
     a.pos.addScaledVector(a.vel,dt)
     let t=a.life/a.max
     if(a.kind){
       let b=a.pos.clone().addScaledVector(a.vel,-.022)
       let w=new T.Vector3(.015,.026,0)
       a.vel.y-=dt*12
       this.energy.stroke(a.pos,b,w,a.col,t*a.a,0)
       pts.point(a.pos,.097,.088,a.col,t*a.a)
     }else{
       let r=.4+(1-t)*.89
       pts.point(a.pos,r*1.27,r,a.col,t*a.a)
     }
   }
   this.lights.done();this.plumes.done();this.energy.done();this.rubber.done()
 }
 emit(pos,vel,duration,col,a,kind){
   if(this.flecks.length<180)this.flecks.push({pos,vel,max:duration,life:duration,col,a,kind})
 }
}
