import * as T from 'three'
import {PI,TAU,up,sub,mul,plus,norm,dot,cross,add,clamp,lerp,damp,smooth,mix3,mod} from './util.js'
import {Effects} from './effects.js'
import {World} from './world.js'
import {Vehicle} from './car.js'
import {place,roadPoint} from './course.js'
import {setZone} from './sky.js'
import {barrierAt} from './itinerary.js'
const V=x=>new T.Vector3(...x)
function orient(obj,f){
 let a=V(f.right),b=V(f.up),c=V(f.f).negate()
 obj.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(a,b,c))
}
export class RaceView{
  constructor(u,pipe,probe,race,world=null){
    this.u=u;this.pipe=pipe;this.probe=probe
    this.scene=new T.Scene()
    this.cam=new T.PerspectiveCamera(58,1,.11,786)
    this.world=world||this.newWorld(race,0)
    this.scene.add(this.world)
    this.vehicles=[]
    this.fx=new Effects(this.scene)
    this.clock=0;this.lastS=-1e4
    this.follow=0;this.horizon=0;this.freeze=false;this.shake=.0
    this.strength=1;this.dist=0;this.far=0
    this.reset(race)
  }
  newWorld(race,n,staged=false){
    if(!race.series)return new World(race.road,this.u,race.assist)
    const section=race.road.sectors[n],ids=race.series
    return new World(section.road,this.u,race.assist,{n,prev:ids[n-1],next:ids[n+1]},staged)
  }
  prime(){
    // Preview one chunk at a time in a private 1px framebuffer. Only three
    // indices are drawn. This schedules each WebGL upload before the tunnel
    // instead of queuing the whole next city on the crossover frame.
    const next=this.queued
    if(!next.uploads){
       const seen=new Set(),origin=V(next.road.at(1).p)
       next.uploads=[]
       next.traverse(m=>{
          if(!m.isMesh||!m.visible||seen.has(m.geometry))return
          const s=m.geometry.boundingSphere
          if(s&&m.parent===next&&s.center.distanceTo(origin)>s.radius+this.u.maxVis.value+68)return
          seen.add(m.geometry)
          next.uploads.push(m)
       })
    }
    if(!next.uploads.length)return
    this.pixel??=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
    const r=this.pipe.r,old=r.getRenderTarget()
    const m=next.uploads.pop(),g=m.geometry
    const {start,count}=g.drawRange,frustum=m.frustumCulled
    m.frustumCulled=false
    g.setDrawRange(0,3)
    try{
       r.setRenderTarget(this.pixel)
       r.render(m,this.cam)
    }finally{
       g.setDrawRange(start,count)
       m.frustumCulled=frustum
       r.setRenderTarget(old)
    }
  }
  travel(){
    const race=this.race,road=race.road,p=race.p
    const stage=road.stage(p.s)
    if(stage.n!==this.world.section.n){
       const hints=this.world.surface.signals.value
       const prev=this.world
       if(this.queued?.section.n===stage.n)this.world=this.queued.finish()
       else {this.queued?.dispose();this.world=this.newWorld(race,stage.n)}
       this.queued=null
       this.world.uploads=null
       this.world.surface.signals.value=hints
       this.scene.add(this.world)
       setZone(this.u,stage.index)
       this.fx.reset()
       prev.dispose()
    }
    const d=p.s-stage.start
    this.world.progress(d)
    if(d>42&&stage.n+1<race.series.length){
       if(!this.queued)this.queued=this.newWorld(race,stage.n+1,true)
       if(this.queued.builder){
          const t=performance.now()
          do{this.queued.buildNext()}while(this.queued.builder&&performance.now()-t<1.7)
       }else this.prime()
    }
  }
  reset(race){
    this.fx.reset()
    this.race=race
    this.world.surface.signals.value=+race.assist
    this.world.surface.stageEnd.value=race.pointToPoint?race.goal:-1
    this.world.surface.summit.value=+race.downhill
    if(this.world.finishSign)this.world.finishSign.visible=race.downhill
    this.follow=0
    this.framing=null
    this.horizon=0
    this.lastS=-1e4
    this.shake=0
    setZone(this.u,race.road.index)
    this.u.pulse.value=0
    for(let v of this.vehicles)v.dispose()
    this.vehicles=[]
    let all=race.ghost?[...race.all,race.ghost]:race.all
    for(let p of all){
      const v=new Vehicle(p.type,p.paint,this.u,p.id!==0,p.id<0)
      this.scene.add(v);this.vehicles.push(v)
    }
  }
  light(){
    const f=this.race.road.at(this.race.start+24)
    this.probe.take(this.pipe.r,this.world,...place(f,0,1.12))
  }
  resize(w,h){
    this.w=w;this.h=h
    this.cam.aspect=w/h;this.cam.updateProjectionMatrix()
  }
  pose(p,v,dt){
    const road=this.race.road
    if(p.hidden||p.s>this.race.goal+73){v.visible=false;return}
    const f=road.at(p.s,this.race.p.s)
    const x=place(f,p.x,p.air+.017)
    v.position.fromArray(x)
    if(p.id!==0){
       if(this.race.series){
          const player=this.race.p.s
          if((road.stage(p.s)!==road.stage(player)&&Math.abs(p.s-player)>32)||Math.abs(p.s-player)>road.stage(player).road.length-135){v.visible=false;return}
       }
       const dist=v.position.distanceTo(this.vehicles[0].position)
       const s=this.race.series?p.s-this.race.p.s:mod(p.s-this.race.p.s+road.length*.5,road.length)-road.length*.5
       const closeBehind=s<-2.62&&s>-15.3&&Math.abs(p.x-this.race.p.x)<3.18
       v.visible=dist<170&&!closeBehind&&!((p.id<0||this.race.mode===3)&&dist<2.85)
       if(!v.visible)return
    }
    let shade=1-road.tunnel(p.s)*.165
    if(v.shadow){
       v.shadow.position.y=.035-p.air
       v.shadow.material.uniforms.opacity.value=1-clamp(p.air*.201,0,.63)
    }
    orient(v,f)
    const wheelLead=p.turn*.052*(1-p.smoke)*clamp(p.v/23)
    v.rotateY(-p.angle-p.slip-wheelLead)
    v.animate(p.v,dt,p.turn,p.slip,p.brake,p.pitch,shade,p.boost)
    if(!p.id){
      this.u.player.value.fromArray(x)
      this.u.driveDir.value.fromArray(norm(add(f.f,f.right,p.angle+p.slip*.34)))
    }
  }
  aim(dt,intro=0,finish=0){
    const race=this.race,p=race.p,road=race.road,cam=this.cam
    const aspect=cam.aspect
    const tall=smooth(1.34,.45,aspect)
    const wide=smooth(1.76,2.58,aspect)
    let strength=this.strength
    const accel=smooth(3.2,101,p.v),effect=p.boost
    // On phones the racing preset looks over the roof. The close option
    // preserves the old chase distance. Only the camera changes, never grip,
    // vehicle scale or the usable width between the rails.
    const preset=this.far===2?-1:this.far
    this.dist=dt===0?preset:damp(this.dist,preset,8.1,dt)
    const mobile=this.touch?clamp(1+this.dist):0
    const far=clamp(this.dist)
    const midFrame=road.at(p.s)
    const rearCurve=road.curve(p.s-4)*.5+midFrame.k*.5
    const lookCurve=.31*rearCurve+.38*road.curve(p.s+3)+.31*road.curve(p.s+9)
    // Compensate for the shorter inside edge and the longer diagonal of a
    // sliding car. Keep the shoulder and the next apex in view in portrait.
    const close=clamp(rearCurve*p.x,-.17,.31)
    const need=clamp(Math.abs(p.slip)+Math.abs(p.angle)*.48)
    const target=[
       Math.max(0,close)*.934+need*(.143+.151*tall),
       lookCurve*(21+49*tall)
    ]
    if(!this.framing||!dt)this.framing=target
    else {
       this.framing[0]=damp(this.framing[0],target[0],11.2,dt)
       this.framing[1]=damp(this.framing[1],target[1],8.55,dt)
    }
    const reserve=this.touch?smooth(.93,1.43,aspect):0
    const retreat=mobile*(2.56+1.13*tall-.39*wide)
    const depth=(7.58+.54*reserve+.31*wide+far*(1.81+tall*.85-.21*mobile)+retreat+tall*1.98-wide*.38+Math.abs(this.follow)*.16+effect*.37*strength)*(1+this.framing[0])
    const height=2.965+far*(1.34-mobile*.46)+mobile*(1.53-.19*tall)+.133*accel+.911*tall-.09*effect*strength+Math.abs(p.slip)*.67
    const approach=clamp(road.curve(p.s+22)*35,-1,1)
    let smoothLook=damp(this.follow,p.angle+.165*p.slip,Math.abs(p.turn)<.09?19:12.5,dt)
    this.follow=dt===0?p.angle:smoothLook
    let pos=road.at(p.s-depth,p.s)
    let f=road.at(p.s+2.5,p.s)
    let roll=(f.bank*.385+this.follow*.047)*strength
    this.horizon=dt===0?roll:damp(this.horizon,roll,10.4,dt)
    let mix=clamp(Math.abs(this.follow)*2.73)
    // High cameras must clear the inward slope of the hoop structures,
    // overhead signs and banked outer walls. Only constrain the camera.
    const shoulder=this.touch?clamp(2.68+(height-4)*.64+p.air*.56,2.26,4.5):1.07
    const limit=Math.max(2.7,pos.w-shoulder)
    let side=clamp(p.x-this.follow*(2.17+mix*.74)-this.framing[1],-limit,limit)
    const divider=road.split(p.s-depth)
    if(divider){
       const lane=divider.sign*p.x>divider.x?1:-1
       const clearance=divider.x+lane*1.26
       side=divider.sign*(lane>0?Math.max(side*divider.sign,clearance):Math.min(side*divider.sign,clearance))
    }
    if(road.gates){
       // Keep the lens on the open side until the chevron board is behind it.
       const gate=barrierAt(road,p.s-depth)
       if(gate)side=gate.side*Math.min(gate.side*side,gate.edge-1.28)
    }
    let base=place(pos,side,0),y=height+p.air*.61
    if(this.touch&&y>4.39){
       const at=mod(p.s-depth,road.length)
       for(const cut of road.cuts){
          const delta=at-cut.a
          if(delta< -26||delta>13)continue
          // Dip before the roof passes through the green gate. The entry
          // plane is a little wider than the lane, including the neon tube.
          const under=smooth(-26,-7,delta)*(1-smooth(1,13,delta))
          y=lerp(y,4.39,under*smooth(.1,2.57,p.x*cut.sign))
       }
    }
    let eye=add(base,up,y)
    let look=place(road.at(p.s+10.65,p.s),p.x*.88+this.follow*1.45+approach*1.01,.225+p.air*.46)
    let dir=norm(sub(look,eye))
    let tilt=.006-far*.035+accel*.016+tall*.045-mobile*.021
    dir[1]+=tilt
    if(intro>.0001){
      const t=smooth(.0,1,intro)
      let centre=place(f,p.x,.0,-2.5)
      let a=t*1.86
      // Keep the wide and portrait intro cameras inside the starting rails.
      const sweep=Math.min(depth*.803,f.w+p.x-.64)
      eye=plus(add(add(centre,f.f,-Math.cos(a)*depth),f.right,-Math.sin(a)*sweep),[0,lerp(height,1.136,t),0])
      dir=norm(mix3(dir,norm(sub(add(centre,up,.893),eye)),smooth(.0,.223,t)))
    }else if(finish>.0001){
      const t=smooth(0,1,finish)
      let centre=place(f,p.x,p.air+.1,-2.5)
      let a=t*2.44*(p.x>0?1:-1)
      eye=plus(add(add(centre,f.f,-Math.cos(a)*(depth-t)),f.right,-Math.sin(a)*Math.min(depth*.77,f.w-.92)),[0,lerp(height,1.16,t),0])
      dir=norm(mix3(dir,norm(sub(add(centre,up,.842),eye)),smooth(0,.219,t)))
    }
    if(strength>.0){
      this.shake=damp(this.shake,0,10,dt)
      let k=(.024*p.hit/.34+this.shake+.011*effect)*strength
      let t=this.clock
      eye[0]+=Math.sin(t*138)*k;eye[1]+=Math.cos(t*103)*k*.63
    }
    cam.position.fromArray(eye)
    const zoom=1-intro*.056-finish*.22
    cam.fov=(54.12+3.24*accel+effect*3.7*strength+20.45*tall-4.9*wide+mobile*(3.64*tall-1.42))*zoom
    cam.up.fromArray(norm(add(up,f.right,this.horizon)))
    cam.lookAt(...plus(eye,dir))
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld(true)
    // Limit the offset of the car's centre in the projected image. Adjusting
    // the optical centre preserves the horizon through banks and descents.
    if(intro<.5&&finish<.5){
       const target=V(place(midFrame,p.x,p.air+.65)).project(cam)
       const hLimit=lerp(.148,.056,tall)
       const previous=lerp(-.419,-.319,tall)+wide*.12+reserve*.129
       const home=lerp(previous,lerp(-.31,-.237,tall)+wide*.034,mobile)+far*(.068-mobile*.05)
       const weight=1-smooth(0,.5,Math.max(intro,finish))
       const offsetX=target.x-hLimit*Math.tanh(target.x/hLimit)
       const offsetY=target.y-home
       cam.projectionMatrix.elements[8]+=offsetX*weight
       cam.projectionMatrix.elements[9]+=(offsetY-.068*Math.tanh(offsetY/.068))*weight
       cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    }
  }
  frame(dt=0,intro=0,finish=0,alpha=1){
    this.clock+=dt
    const race=this.race,p=race.p
    this.u.clock.value=this.clock
    this.u.pulse.value=p.boost
    this.u.tunnel.value=race.road.tunnel(p.s)
    if(alpha<1){
      for(let a of race.all){
        if(race.mode===3&&a!==p)continue
        a.sNow=a.s;a.xNow=a.x
        a.s=lerp(a.prevS,a.s,alpha);a.x=lerp(a.prevX,a.x,alpha)
      }
    }
    if(race.series)this.travel()
    for(let i=0;i<race.all.length;i++)this.pose(race.all[i],this.vehicles[i],dt)
    if(race.ghost)this.pose(race.ghost,this.vehicles[this.vehicles.length-1],dt)
    this.aim(dt,intro,finish)
    this.world.cull(this.cam)
    this.fx.frame(this,dt)
    this.pipe.draw(this.scene,this.cam,p.boost*this.strength,p.hit*.84*this.strength,p.flash*.58*this.strength,.68,this.clock)
    this.lastS=p.s
    if(alpha<1)for(let a of race.all){if(race.mode===3&&a!==p)continue;a.s=a.sNow;a.x=a.xNow}
  }
  dispose(free=true){
    for(let car of this.vehicles)car.dispose()
    this.fx.dispose()
    this.queued?.dispose();this.queued=null
    this.pixel?.dispose();this.pixel=null
    if(free)this.world.dispose()
    this.world.removeFromParent()
  }
}
