import * as T from 'three'
import {frontierLandmarks} from './frontiers.js'
import {autumnLandmarks} from './maple.js'
import {seaLife} from './tidal.js'
import {ridgeMachines} from './ridge.js'
import {Geo} from './geo.js'
import {clamp,add,sub,plus,mul,lerp,mix3,up,TAU,PI,norm,cross,rand} from './util.js'
import {place} from './course.js'
import {reactorSet,armillarySet} from './orbit.js'

// A luminous cetacean advertising the night parade. All sections are in metres,
// from nose to tail stock, with independent strokes on its flippers and flukes.
const holoV=`
 attribute float kind;
 attribute vec3 aColor;
 varying vec3 tint,eye,nrm,loc;
 varying vec2 coord;
 varying float part;
 uniform float clock;
 void main(){
    vec3 p=position;
    float tail=smoothstep(-10.,28.,p.x);
    float flex=sin(clock*1.53-p.x*.126+.33);
    float sweep=sin(clock*1.08+.88-p.x*.097);
    p.y+=flex*(.28+tail*5.48);
    p.z+=sweep*(.11+tail*2.34);
    p.y+=smoothstep(4.,13.,abs(position.z))*(.84+1.76*sin(clock*1.42+.8));
    vec3 world=(modelMatrix*vec4(p,1.)).xyz;
    eye=cameraPosition-world;
    nrm=normalize(mat3(modelMatrix)*normal);
    tint=aColor;loc=position;coord=uv;part=kind;
    if(kind>1.5&&position.z*dot(eye,mat3(modelMatrix)*vec3(0.,0.,1.))<0.)part=3.;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`
const holoF=`
 varying vec3 tint,eye,nrm,loc;
 varying vec2 coord;
 varying float part;
 uniform float clock;
 float wire(float x, float size){
    float w=min(.48,max(fwidth(x),.001));
    float line=abs(fract(x+.5)-.5);
    return 1.-smoothstep(size-w*.5,size+w*.5,line);
 }
 void main(){
   if(part>2.5)discard;
   float range=length(eye);
   float rim=1.-abs(dot(normalize(nrm),normalize(eye)));
   float scan=sin(5.63*loc.y-clock*2.7)*.5+.5;
   float mask=1.-smoothstep(.43,1.25,fwidth(loc.y)*2.3);
   float shell=.67*pow(rim,2.1)+.09+.085*scan*mask;
   float shine=exp(-abs(fract(.013*loc.x-clock*.22)-.5)*27.);
   vec3 hue=mix(vec3(.15,.98,1.),vec3(.21,.24,1.),smoothstep(-4.1,5.2,loc.y));
   hue=mix(hue,vec3(1.,.18,.92),smoothstep(10.,32.,loc.x)*.74);
   if(part<.5){
     vec2 map=coord*vec2(24.,19.);
     float grid=max(wire(map.x,.025),wire(map.y,.029));
     shell+=.159*grid+.17*shine;
     float ribs=sin(coord.y*158.+loc.x*.31)*.5+.5;
     shell+=.32*pow(ribs,4.)*(1.-smoothstep(-17.,-1.,loc.x))*(1.-smoothstep(-1.4,.36,loc.y))*mask;
     float arch=abs(loc.y-(-.94+.006*(loc.x+13.)*(loc.x+13.)));
     shell+=exp(-arch*4.8)*.54*(1.-smoothstep(-15.,-11.,loc.x));
     shell+=.073*(1.-smoothstep(-3.,2.,loc.y));
   }else if(part<1.5){
     float edge=max(1.-smoothstep(0.,.1,coord.y),smoothstep(.94,.99,coord.y));
     shell+=.09+edge*.35+.2*wire(coord.x*12.,.04);
     hue=mix(hue,vec3(.93,.3,1.),coord.x*.62);
   }else {
     hue=tint;shell=.89+.11*scan;
   }
   vec3 rgb=hue+vec3(.45,.5,.52)*pow(rim,4.)+shine*.08;
   float fade=smoothstep(13.,35.,range)*(1.-smoothstep(150.,300.,range));
   gl_FragColor=vec4(rgb,shell*fade*.71);
 }`
function splineSample(rows,t){
 const v=clamp(t,0,.999999)*(rows.length-1),i=Math.floor(v),k=v-i
 const a=rows[Math.max(i-1,0)],b=rows[i],c=rows[i+1],d=rows[Math.min(i+2,rows.length-1)]
 return b.map((x,j)=>x+.5*k*((c[j]-a[j])+k*((2*a[j]-5*x+4*c[j]-d[j])+k*(3*x-3*c[j]+d[j]-a[j]))))
}
function leviathan(u){
 const g=new Geo()
 const sections=[
  [-26.5,.26,.05,.06],[-25.69,.13,1.88,2.25],[-23.5,.15,3.14,3.48],
  [-18.86,.08,4.35,4.49],[-13,.13,5.21,4.98],[-7,.43,5.4,4.89],
  [-1,.62,4.56,4.08],[4.6,.86,3.56,3.26],[10,1.1,2.5,2.024],
  [15,1.52,1.41,1.18],[19,1.79,1.03,.91],[21.68,1.9,.43,.76],[22.25,1.92,.032,.098]
 ]
 g.grid(64,32,(t,a)=>{
   let [x,y,h,w]=splineSample(sections,t)
   return [x,y+h*Math.cos(a*TAU),w*Math.sin(a*TAU)]
 },0x44fcff)
 const fin=(lead,trail,side)=>{
   g.grid(21,5,(s,d)=>{
      const a=splineSample(lead,s),b=splineSample(trail,s)
      const [x,y,z]=mix3(a,b,d)
      return [x,y+Math.sin(PI*d)*.23,z*side]
   },0x6afffc,1)
 }
 for(let s of [-1,1]){
   fin([[17.24,1.51,.17],[19.1,1.59,4.45],[21.6,1.48,7.74],[24.93,1.3,10.49],[27.985,1.09,11.88]],
       [[23.91,2.35,.17],[24.63,2.53,2.47],[25.07,2.33,5.4],[26.06,1.93,9.1],[27.985,1.09,11.88]],s)
   fin([[-14,-1.16,4.19],[-10.2,-2.75,8.52],[-5.45,-4.42,12.6],[.36,-5.21,14.66],[3.15,-5.29,15]],
       [[-7.1,-1.35,3.69],[-4.33,-2.95,6.55],[-2.04,-4.42,10.2],[1.45,-5.08,13.86],[3.15,-5.29,15]],s)
   g.oval([-16.66,-.72,4.71*s],[.66,.43,.25],0xe8ffff,2)
   for(let j=0;j<12;j++){
      let v=.39+j*.036,sample=splineSample(sections,v)
      let [x,y,h,w]=sample
      let a=1.32+.125*Math.sin(x*.36)
      g.oval([x,y+h*Math.cos(a),w*Math.sin(a)*s],[.212,.124,.136],0x5efaff,2,5,3)
   }
 }
 fin([[1.48,4.6,0],[4.75,5.85,0],[8.5,6.23,0]],[[9.2,2.3,0],[7.12,4.41,0],[8.5,6.23,0]],1)
 const mat=new T.ShaderMaterial({uniforms:{clock:u.clock},vertexShader:holoV,fragmentShader:holoF,extensions:{derivatives:true},side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 mat.forceSinglePass=true
 const whale=new T.Mesh(g.build(),mat)
 whale.renderOrder=510
 return whale
}
function baseAt(c,d,x,y,aim=d-92){
  const f=c.at(d),node=new T.Group()
  const origin=place(f,x)
  origin[1]=f.p[1]+y
  node.position.fromArray(origin)
  const at=c.at(aim).p
  node.rotation.y=Math.atan2(at[0]-origin[0],at[2]-origin[2])
  return node
}
export class Landmarks extends T.Group{
 constructor(c,u,mat,z){
    super()
    this.u=u
    this.animations=[]
    if(c.index>=6){frontierLandmarks(c,this,mat,this.animations);return}
    if(c.index===4){autumnLandmarks(c,u,this,mat);return}
    if(c.index===5){seaLife(c,u,this,mat);return}
    if(c.index===3){ridgeMachines(c,this,mat,this.animations);return}
    if(c.index===0){
       const model=leviathan(u)
       for(let [d,x,y,scale,dir,phase] of [[461,25,25,1.29,1,0],[1540,-28,26,1.57,-1,1.5]]){
          const pod=baseAt(c,d,x,y,d-117)
          this.add(pod)
          for(let k=0;k<3;k++){
             let m=model.clone()
             m.scale.setScalar(scale*[1,.4,.27][k])
             pod.add(m)
             this.animations.push(t=>{
                let wave=t*.29+phase-k*.13
                m.position.set((-17*Math.sin(wave)+k*23)*dir,[0,13,-3][k]+2*Math.cos(wave),-19*k)
                m.rotation.set(.31+.12*Math.cos(wave*3.2),dir===1?-.16:PI+.22,Math.cos(wave)*.088)
             })
          }
       }
    }else{
       const places=c.index===1?[[749,-49,23,1.24,0],[1640,54,22,1.33,1.44]]:[[933,-44,23,1.25,0],[1777,46,20,1.26,1.6],[2424,46,22,1.02,.79]]
       for(let [d,x,y,s,offset] of places){
          const anchor=baseAt(c,d,x,y,d-110)
          const [model,anim]=c.index===1?reactorSet(mat,u):armillarySet(mat,u)
          anchor.scale.setScalar(s)
          anchor.add(model)
          this.add(anchor)
          this.animations.push(t=>anim(t+offset))
       }
    }
 }
 update(){
    const t=this.u.clock.value
    for(let move of this.animations)move(t)
 }
}
