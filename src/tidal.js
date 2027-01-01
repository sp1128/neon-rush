import * as T from 'three'
import {Geo,uniform} from './geo.js'
import {place} from './course.js'
import {rand,TAU,PI,up,add,clamp,plus,lerp,mix3,mul,norm,sub,cross} from './util.js'
const midnight=0x102344,blue=0x1c4971,white=0xd8ecf0,steel=0x5485a6,orange=0xff5038,aqua=0x28fff7,gold=0xffdf6c
const sides=[-1,1]

export function tidalSurface(u){
 const geom=new T.PlaneGeometry(3300,3300)
 const mat=new T.ShaderMaterial({
   uniforms:u,vertexShader:`
      varying vec3 world;
      void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}
   `,fragmentShader:`
      varying vec3 world;
      uniform sampler2D noiseMap;
      uniform vec3 haze;
      uniform float clock,tunnel,maxVis;
      void main(){
         // This surface is outside the sealed observation tunnels. Culling it
         // from inside the tubes leaves their very lowest turns unobstructed.
         if(tunnel>.06)discard;
         vec3 d=cameraPosition-world;
         vec2 st=world.xz*.019;
         float t=clock*.046;
         vec2 v=texture2D(noiseMap,st*.32+vec2(t*.42,0.)).rg;
         vec2 f=texture2D(noiseMap,st*vec2(1.,2.71)+v*.32-vec2(.48*t,t)).rg;
         float rip=texture2D(noiseMap,st*vec2(3.,11.)+.43*f+t).r;
         float caustic=1.-smoothstep(.008,.06,abs(f.g-.6+.42*(rip-.45)));
         float glint=pow(max(0.,dot(normalize(d),normalize(vec3(.08,.11,1.)+vec3(f.x-.5,v.x*.29,rip-.5)*.87))),44.);
         vec3 sea=mix(vec3(.009,.211,.414),vec3(.04,.742,.815),v.r*.48+f.x*.35+rip*.17);
         sea+=vec3(.29,.39,.38)*caustic*.61+vec3(.91,.64,.33)*glint*.95;
         gl_FragColor=vec4(mix(sea,haze,smoothstep(12.,maxVis*1.02,length(d))*.83),1.);
      }
   `})
 const m=new T.Mesh(geom,mat)
 m.renderOrder=8;m.rotation.x=-PI/2
 return m
}
function palm(g,base,scale,r){
 const lean=(r()-.5)*.39
 const p=(x,y,z)=>[base[0]+scale*(x+y*y*lean),base[1]+scale*y,base[2]+scale*z]
 for(let i=0;i<7;i++)g.rod(p(0,i/7,0),p(0,(i+1)/7,0),(.027-i*.00115)*scale,i%2?0x66414c:0x542f37,0,5,(.024-i*.0013)*scale,false)
 for(let i=0;i<12;i++){
    const a=TAU*i/12+r()*.29,s=Math.sin(a),c=Math.cos(a)
    const droop=.21+.34*r(),len=.284+r()*.231
    const P=(t,b)=>plus(p(0,1,0),[scale*(c*t*len+s*b),scale*(.323*t-droop*t*t-Math.abs(b)*.53),scale*(s*t*len-c*b)])
    let color=[0x02847c,0x0db296,0x1d9c7d,0x308d81][i%4]
    for(let j=0;j<6;j++){
       const t=j/6,q=(j+1)/6
       const width=t=>(.019+.061*Math.sin(t*PI))*(j%2?.816:1)
       for(let side of sides)g.quad(P(t,0),P(q,0),P(q+.04,width(q)*side),P(t+.101,width(t)*side),color)
    }
 }
}
function island(g,o,w,h,r,palms){
 const P=(j,scale,y)=>plus(o,[Math.cos(j*TAU/13)*w*scale,h*y,Math.sin(j*TAU/13)*w*scale])
 let p=[]
 for(let i=0;i<13;i++){
    let R=.92+r()*.19
    p.push([P(i,R*1.16,-.23),P(i,R,.207+r()*.13),P(i,R*.71,.62+.33*r()),P(i,R*.54,.93+.19*r())])
 }
 for(let i=0;i<13;i++){
    const a=p[i],b=p[(i+1)%13]
    for(let j=0;j<3;j++){
       const col=[0x445b7d,0x376078,0x196568][j]
       g.tri(a[j],a[j+1],b[j],col);g.tri(b[j],a[j+1],b[j+1],j===2?0x228977:col)
    }
    g.tri(a[3],b[3],plus(o,[0,h,0]),0x24887d)
 }
 if(palms)for(let i=0;i<4;i++)palm(g,P(i*.97,.34,.85),10+r()*9,r)
}
function beacon(g,o,size){
 const point=(y,x=0,z=0)=>plus(o,[x*size,y*size,z*size])
 const level=(a,b,r,R,col,k=0)=>g.rod(point(a),point(b),r*size,col,k,14,R*size)
 level(-2,4,6.6,5.22,midnight)
 for(let j=0;j<7;j++){
    let y=4+4.26*j
    level(y,y+4.26,5.08-.38*j,4.7-.38*j,j%2?0xf54c39:0xf3f3e9)
 }
 for(let i of [9,17,25]){
    for(let j=0;j<8;j++){
       let rad=5.17-(i-4)*.089,a=TAU*j/8
       g.box(point(i,rad*Math.cos(a),rad*Math.sin(a)),[.47*size,1.61*size,.47*size],blue)
    }
 }
 level(33.81,34.5,3.26,4.65,midnight)
 level(34.5,35,4.73,4.73,aqua,1)
 level(35,35.46,4.7,4.61,blue)
 level(35.46,39.73,2.43,2.43,gold,1)
 for(let j=0;j<9;j++){
    const p=y=>point(y,2.58*Math.sin(j*TAU/9),2.58*Math.cos(j*TAU/9))
    g.beam(p(35),p(40),.16*size,.18*size,blue)
 }
 level(39.73,40.2,3.74,3.74,blue)
 level(40.2,43.46,3.75,.46,orange)
 level(43.45,47,.196,.083,white)
 level(46.95,47.6,.32,.28,orange,1)
}
function sail(g,o,s,r){
 const dir=r()*TAU,wide=[Math.cos(dir),0,Math.sin(dir)],face=cross(up,wide)
 const p=(x,y,z=0)=>add(add(add(o,wide,x*s),up,y*s),face,z*s)
 const paint=r()>.56?0xff7351:0x32d9d1
 g.rod(p(0,-.47),p(0,.89),s*2.2,white,0,8,s*3.55)
 g.beam(p(0,0),p(0,18),.17,.19,midnight)
 g.tri(p(-7.8,1.42),p(-.21,18),p(-.21,1.57),white)
 g.tri(p(.27,2.55),p(.27,15.52),p(5.13,1.8),paint)
 g.tri(p(-7,2.63),p(-.27,5.11),p(-.27,2.81),paint)
}
export function* seaCoast(c,put){
 const r=rand(7121)
 const valid=(p,w)=>{
    for(let j=0;j<c.count;j+=7){
       let f=c.frames[j].p
       if((p[0]-f[0])**2+(p[2]-f[2])**2<(w+22)**2)return false
    }
    return true
 }
 const fixtures=[[46,-126,1.21],[-118,-267,1.37],[-322,-382,1.08],[16,-98,1.77],[159,-90,1.69],[55,151,1.23],[309,76,1.26],[50,395,1.11],[-61,107,1.7]]
 const beacons=[]
 for(let [x,z,q] of fixtures){
    const p=[x,0,z]
    if(!valid(p,10))continue
    let g=new Geo()
    island(g,p,10.24,5.69,r,false)
    beacon(g,plus(p,[0,5,0]),q);put(g);yield
    beacons.push(p)
 }
 for(let j=0;j<64;j++){
    const p=[(r()-.5)*1130,0,(r()-.5)*1140],radius=9+38*r()
    if(!valid(p,radius*1.24)||beacons.some(b=>Math.hypot(p[0]-b[0],p[2]-b[2])<radius+46))continue
    const g=new Geo()
    island(g,p,radius,5.2+r()*radius*.9,r,true);put(g);yield
 }
 for(let j=0;j<5;j++){
    let g=new Geo()
    for(let k=0;k<10;k++){
       const p=[(r()-.5)*980,0,(r()-.5)*960]
       if(valid(p,6))sail(g,p,.72+1.03*r(),r)
    }
    put(g);yield
 }
 for(let i=0;i<22;i++){
    let d=c.length*i/22,end=d+c.length/22,g=new Geo()
    for(let s=d;s<end;s+=13.2+r()*7){
       if(c.inside('tunnels',s)||c.inside('bridges',s)||c.inside('rings',s)||s<56||s>c.length-19)continue
       let f=c.at(s)
       for(let side of sides){
          if(r()<.27)continue
          const o=place(f,side*(f.w+2.69),-.27)
          g.rod(plus(o,[0,-f.p[1]-5,0]),o,1.53,blue,0,8,1.82)
          g.rod(o,plus(o,[0,.28,0]),1.78,0x5ac8bf,0,8)
          palm(g,o,9.7+r()*6,r)
       }
    }
    put(g);yield
 }
}



function manta(){
 const g=new Geo(),col=0x083155
 // Wing rows taper back toward the tail. The leading edge curls up at the tips.
 const P=(t,v)=>{
    const f=Math.abs(t),p=1.-f
    return [t*4.72,-.45*f+.36*f**3+.16*p*Math.cos(v*PI),1.57-2.34*f-3.54*v*p**1.14]
 }
 g.grid(26,9,(b,v)=>P(b*2-1,v),(b,v)=>mix3([.057,.147,.283],[.078,.415,.571],v*.69+.31*Math.abs(2*b-1)))
 g.oval([0,-.08,.19],[.844,.29,1.67],col,0,14,6)
 for(let side of sides){
    for(let n=0;n<10;n++){
       const i=n/10,j=(n+1)/10
       g.beam(P(side*i,.1),P(side*j,.1),.053,.06,0x62ffe9,1)
    }
    g.rod([side*.43,0,1.31],[side*.59,.065,2.3],.193,col,0,7,.079)
    g.oval([side*.756,-.116,.83],[.088,.085,.095],aqua,1,6,4)
 }
 g.rod([0,-.14,-1.1],[0,.19,-5.41],.096,col,0,6,.028)
 return g.build()
}
function shoal(r){
 const g=new Geo()
 for(let i=0;i<23;i++){
    const x=(r()-.5)*2.93,y=(r()-.5)*3.7,z=(r()-.5)*13.2,w=.39+r()*.62
    const a=(u,v,t)=>[x+u*w,y+v*w,z+t*w]
    const body=i%7===0?0xffd24c:i%5===0?0x63e2e6:0x043059
    for(let sign of sides){
       g.tri(a(0,.32,0),a(0,0,1),a(sign*.16,0,-.16),body)
       g.tri(a(0,0,-.78),a(0,.32,0),a(sign*.16,0,-.16),body)
       g.tri(a(0,-.23,.04),a(0,0,-.78),a(sign*.16,0,-.16),body)
       g.tri(a(0,0,1),a(0,-.23,.04),a(sign*.16,0,-.16),body)
    }
    g.tri(a(0,.29,-1.04),a(0,-.26,-1.04),a(0,0,-.41),body)
 }
 return g.build()
}
export function seaLife(c,u,group,mat){
 const r=rand(3356),rays=manta(),school=shoal(r)
 const shader=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,vertexShader:`
    attribute vec3 aColor;
    attribute float kind;
    uniform float clock;
    varying vec3 tint;
    void main(){
      vec3 p=position;
      float x=abs(p.x);
      float wave=clock*1.94+modelMatrix[3].x*.5-.71*x+.24*p.z;
      p.y+=x*x*.062*sin(wave);
      p.x+=smoothstep(1.53,5.3,-p.z)*.39*cos(wave);
      vec4 world=modelMatrix*vec4(p,1.);
      tint=aColor*(kind>.5?1.22:.69+.19*cos(wave));
      tint=mix(tint,vec3(.028,.39,.57),smoothstep(15.,106.,distance(cameraPosition,world.xyz)));
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,fragmentShader:`varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.);}`})
 for(let [start,end] of c.tunnels){
    for(let s=start+31,i=0;s<end-26;s+=27+r()*12,i++){
       const f=c.at(s)
       let ray=i%3!==1,side=(i%2?1:-1)
       let m=new T.Mesh(ray?rays:school,ray?shader:mat)
       let yaw=Math.atan2(f.f[0],f.f[2])
       const v=ray?.67+r()*.4:.68+r()*.48
       m.scale.setScalar(v)
       if(ray){
          m.rotation.set(.08,yaw+side*1.42,.09)
          const phase=r()*TAU
          group.animations.push(time=>{
             const t=time*.48+phase
             const x=Math.sin(t)*6.32
             m.position.fromArray(place(f,x,11.25+1.19*Math.cos(t)-.055*x*x,.36*Math.cos(t)))
             m.rotation.y=yaw+PI*1.5-.337*Math.sin(t)
             m.rotation.x=.26*Math.sin(t)
          })
       }else{
          m.rotation.y=yaw+(side<0?PI:0)
          group.animations.push(time=>{
             m.position.fromArray(place(f,side*(f.w+3.06),5.62+.79*Math.sin(.53*time+s),3*Math.sin(s+.71*time)))
          })
       }
       group.add(m)
    }
 }
}

