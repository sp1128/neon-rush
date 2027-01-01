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
export function carLights(points,car,camera,t,power=1,brake=0){
  let facing=new T.Vector3(0,0,1).applyQuaternion(car.quaternion)
  let v=camera.position.clone().sub(car.position).normalize().dot(facing)
  for(let side of [-1,1]){
     if(v<.1){
        let p=local(car,side*.787,(car.type===1||car.type===3)?.793:.689,-2.288)
        let a=smooth(.09,-.87,v)*power
        points.point(p,.48,.37,0x79cfff,a*.62)
        points.point(p,.98,.075,0xa5ebff,a*.77,1)
        points.point(p,.131,.099,0xffffff,a*.8,2)
        let h=local(car,side*.766,.33,-2.462)
        points.point(h,.84,.35,0x32afff,a*.19)
     }
     if(v>-.1){
        const p=local(car,side*.694,.763,2.398),a=smooth(-.08,.51,v)*power
        points.point(p,.87,.37,0xff1238,(.414+brake*.56)*a)
        points.point(p,.76,.053,0xff2142,(.51+brake*.38)*a,1)
        let exhaust=local(car,side*((car.type===2||car.type===5)?.356:.681),(car.type===2||car.type===5)?.429:.297,2.48)
        points.point(exhaust,.41,.35,0x06aaff,a*(.41+.09*Math.sin(t*18)))
     }
  }
}
export class Effects{
 constructor(scene){
   this.lights=new Lights(640)
   this.energy=new Ribbon(850,true);this.rubber=new Ribbon(420,false)
   scene.add(this.lights,this.energy,this.rubber)
   this.trails=new Map()
   this.random=rand(2713);this.flecks=[]
   this.timer=0
 }
 reset(){
   this.trails.clear();this.flecks=[]
 }
 dispose(){this.lights.dispose();this.energy.dispose();this.rubber.dispose()}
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
     let jet=a.boost
     if(jet>.06){
       let len=(1.66+Math.sin(clock*53)*.154+Math.sin(clock*131)*.17)*jet
       let m=(car.type===2||car.type===5)?.355:.68,y=(car.type===2||car.type===5)?.427:.302
       for(let side of [-1,1]){
         let origin=local(car,side*m,y,2.46)
         let tip=local(car,side*m,y+.046,2.5+len)
         for(let j=0;j<4;j++){
           let width=j===0?.309:j===1?.226:j===2?.136:.071
           let c=[0x303aff,0x127aff,0x37eaff,0xeaffff][j]
           let w=axis.clone().multiplyScalar(width)
           let end=origin.clone().lerp(tip,1-j*.132)
           this.energy.stroke(origin,end,w,c,.85*jet,.054,w.clone().multiplyScalar(.14))
           this.energy.stroke(origin,end,across.clone().multiplyScalar(width*.82),c,.64*jet,.092,across.clone().multiplyScalar(width*.16))
         }
         pts.point(origin,.66,.78,0x11abff,jet*power)
         pts.point(origin,.27,.27,0xeaffff,jet*power)
         pts.point(tip,.46,.41,0x3157ff,jet*.49*power)
       }
     }
     if(i>2||dist>41)continue
     const history=this.trails.get(a)||[]
     this.trails.set(a,history)
     if(step){
       let wheels=[],light=[]
       for(let side of [-1,1]){
          let x=side*.986
          let wheel=local(car,x,.054,1.44)
          wheels.push(wheel)
          light.push(local(car,side*.839,.766,2.382))
          if(a.smoke>.28&&a.air<.12&&a.v>16){
             for(let j=0;j<(full?2:1);j++){
               const vel=axis.clone().multiplyScalar(.8+R()*2.34).addScaledVector(across,side*R()*1.83)
               this.emit(wheel.clone().addScaledVector(across,(R()-.5)*.53),vel,R()*.33+.15,side>0?0xff52b3:0x68caff,a.smoke*(full?.43:.253),0)
             }
          }
          if(full&&a.hit>.115&&Math.sign(a.x)===side){
            for(let j=0;j<3;j++)this.emit(local(car,side*1.12,.29+R()*.37,R()*3.7-1.82),axis.clone().multiplyScalar(1+R()*6).addScaledVector(across,-side*R()*4).addScaledVector(forward,-R()*12),.12+R()*.16,0xffb932,1.23,1)
          }
          if(full&&a.boost>.27){
            this.emit(local(car,side*(.63+.49*R()),.3+.59*R(),2.375),axis.clone().multiplyScalar(R()*3).addScaledVector(across,side*R()*3),.086+R()*.108,0x40eaff,.79,1)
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
               this.energy.stroke(prev.wheels[k],seg.wheels[k],w,k?0xfc458d:0x3aefff,.9*smooth(.27,.015,t))
            }
         }
         if(prev.jet>.11&&t<.18){
            let w=seg.axis.clone().multiplyScalar(.062)
            let f=smooth(.18,0,t)*prev.jet
            this.energy.stroke(prev.light[k],seg.light[k],w,0xfc094b,.91*f)
            this.energy.stroke(prev.light[k],seg.light[k],w.clone().multiplyScalar(2.3),0xf4079d,.28*f)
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
   this.lights.done();this.energy.done();this.rubber.done()
 }
 emit(pos,vel,duration,col,a,kind){
   if(this.flecks.length<180)this.flecks.push({pos,vel,max:duration,life:duration,col,a,kind})
 }
}
