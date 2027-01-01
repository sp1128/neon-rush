import * as T from 'three'
import {coachwork,axles} from './coachwork.js'
import {wheel,caliper} from './wheels.js'
import {bodyMaterial,makeShadow,paintCar} from './finish.js'
import {PI,damp,clamp,smooth} from './util.js'
const cache=new Map()
export class Vehicle extends T.Group {
  constructor(type,paint,env,low=false,ghost=false){
    super()
    this.type=type
    const key=type+':'+Number(low)
    if(!cache.has(key))cache.set(key,[coachwork(type,low),wheel(type,low),low?null:caliper(type)])
    const [shell,rim,brakes]=cache.get(key)
    this.body=new T.Group()
    const mat=this.material=bodyMaterial(paint,env,ghost,type)
    this.body.add(new T.Mesh(shell,mat))
    this.add(this.body)
    this.wheels=[]
    for(let s of [-1,1])for(let z of axles[type]){
       const mount=new T.Group(), w=new T.Mesh(rim,mat)
       mount.position.set(s*(z<0?.956:.982),.401,z)
       mount.rotation.y=s===1?0:PI
       mount.add(w); this.add(mount)
       if(brakes){
         const clamp=new T.Mesh(brakes,mat)
         clamp.rotation.x=(z*s>0?PI:0)-s*.139
         mount.add(clamp)
       }
       this.wheels.push({mount,w,s,z})
    }
    if(!ghost){
       this.shadow=makeShadow(mat.uniforms)
       this.add(this.shadow)
    }
    this.roll=0;this.wing=0;this.angle=0;this.heat=0;this.clock=0
    this.paint=paint
  }
  recolor(p){this.paint=p;paintCar(this.material,p)}
  animate(v,dt,steer=0,slip=0,brake=0,pitch=0,shade=1,boost=0){
    const out=this.material.uniforms
    const target=clamp(Math.max(boost,brake*.67,smooth(40,92,v)*.44))
    const angle=brake*.31+target*.072
    this.wing=dt?damp(this.wing,target,8.8,dt):target
    this.angle=dt?damp(this.angle,angle,12,dt):angle
    this.heat=dt?damp(this.heat,boost,16,dt):boost
    this.clock=(this.clock+dt*(1.52+v*.046+this.heat*5.3))%(2*PI)
    out.actuation.value.set(this.wing,this.angle,this.heat)
    out.rotor.value=this.clock
    this.roll=(this.roll+v*dt/.401)%(PI*2)
    for(let {mount,w,s,z} of this.wheels){
      if(z<0)mount.rotation.y=(s===1?0:PI)-steer*.28+slip*.8
      w.rotation.x=-this.roll*s
    }
    this.body.rotation.z=(steer*.032+slip*.064)*Math.min(1,v*.042)
    this.body.rotation.x=pitch
    out.brake.value=brake
    out.shade.value=shade
  }
  dispose(){
    this.material.dispose()
    if(this.shadow){this.shadow.geometry.dispose();this.shadow.material.dispose()}
    this.removeFromParent()
  }
}
