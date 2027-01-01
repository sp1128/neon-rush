import * as T from 'three'
import {Geo} from './geo.js'
import {place,roadPoint} from './course.js'
import {sign} from './boards.js'
import {TAU,PI,rand,lerp,clamp,smooth,mul,add,sub,mix3,plus,up,norm,cross} from './util.js'

const iron=0x282337,lacquer=0x9e2332,brass=0xe09351,ember=0xff4424,pearl=0xffcd84,teal=0x31fff3
const sides=[-1,1]
// Foliage cards are anchored to the actual terrain. Only the crowns sway.
function foliage(u){
 return new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,vertexShader:`
  attribute float kind;
  attribute vec3 aColor;
  uniform float clock;
  varying vec2 st;
  varying vec3 tint;
  varying float depth;
  void main(){
    vec3 center=position;
    vec3 ray=cameraPosition-center;
    float dx=normal.x,height=normal.y;
    vec3 across=normalize(cross(vec3(0.,1.,0.),ray)+vec3(.0001,0.,0.));
    vec3 xyz=center+across*dx+vec3(0.,height,0.);
    xyz.x+=sin(.22*xyz.z+.6*clock)*height*.008;
    st=uv;tint=aColor;
    depth=length(ray);
    gl_Position=projectionMatrix*viewMatrix*vec4(xyz,1.);
  }`,fragmentShader:`
  uniform sampler2D leaves;
  uniform float maxVis;
  uniform vec3 haze;
  varying vec2 st;
  varying vec3 tint;
  varying float depth;
  void main(){
     vec4 raw=texture2D(leaves,st);
     if(raw.a<.46)discard;
     vec3 col=raw.rgb*tint;
     col+=vec3(.024,.014,.047);
     col=mix(col,haze*.84,smoothstep(24.,maxVis*.87,depth));
     gl_FragColor=vec4(col,1.);
  }`})
}
function tree(g,p,h,r,shade=1){
 const i=g.length,q=r(),j=q<.41?0:q<.67?1:q<.82?2:3
 const x=(j%2)*.5,y=j>=2?0:.5
 const b=h*(.389+r()*.21)*(r()<.5?-1:1)
 const brightness=(.66+.45*r())*shade
 const tint=[1.05*brightness,.98*brightness,1.03*brightness]
 const low=mul(tint,.53)
 g.v(p,[-b,0,0],low,1,x+.003,y+.002);g.v(p,[b,0,0],low,1,x+.497,y+.002)
 g.v(p,[b,h,0],tint,1,x+.497,y+.498);g.v(p,[-b,h,0],tint,1,x+.003,y+.498)
 g.i.push(i,i+1,i+2,i+2,i+3,i)
}
export function* mountainTerrain(c,put,u){
 const r=rand(25476),leaf=foliage(u)
 // Inverse-distance blend under the road cut. Close samples take priority
 // at each switchback and are offset for the banking of the deck.
 const size=5.65,tile=21,sx=tile*9,sz=tile*12,N=sx+1
 const left=-272,top=-963,L=21
 let nodes=Array.from({length:N*(sz+1)},(_,k)=>({
   x:left+k%N*size,z:top+Math.floor(k/N)*size,d:130,dY:0,h:0,w:0,bridge:false
 }))
 for(let i=0;i<c.count;i+=6){
   if(i%96===0)yield
   const f=c.frames[i],p=f.p,v=c.inside('bridges',i*c.step)
   const X=Math.round((p[0]-left)/size),Z=Math.round((p[2]-top)/size)
   for(let z=Z-L;z<=Z+L;z++)for(let x=X-L;x<=X+L;x++){
       const a=nodes[z*N+x],dx=a.x-p[0],dz=a.z-p[2],d=dx*dx+dz*dz
       if(d>L*L*size*size)continue
       const k=1/(d+24)**2
       a.h+=p[1]*k;a.w+=k
       if(a.d*a.d>d){
         a.d=Math.sqrt(d);a.bridge=v;a.view=i*c.step>238&&i*c.step<983&&dz<-7&&d<3100
         a.dY=p[1]+f.right[1]*(f.right[0]*dx+f.right[2]*dz)
       }
   }
 }
 for(let k=0;k<nodes.length;k++){
    if(k%1536===0)yield
    const a=nodes[k]
    const {x,z,d,dY}=a
    const hill=.5+.19*Math.sin(.038*z+.74*Math.sin(.039*x))+.174*Math.cos(.041*x+.026*z)+.145*Math.cos(.022*x-.056*z)
    const natural=38+70*hill-83*smooth(236,445,x)+37*Math.cos(z*.009)
    const base=a.w?a.h/a.w:natural
    const height=lerp(base,natural,smooth(67,117,d))
    const outer=smooth(10,37,d)
    const y=Math.min(dY-3.7,height-4.8)+outer*(9+r()*6)
    const shoulder=height-3.61+(hill-.32)*(16+Math.min(d,87)*.55)+(r()-.5)*5-(a.bridge?25:0)
    const h=lerp(y,shoulder,smooth(17,39,d))
    const ground=h-(a.bridge?11:a.view?outer*13.6:0)
    a.p=[x,ground,z]
    a.paint=mix3([.091,.062,.135],[.355,.174,.189],clamp(.63*hill+.3*r()))
 }
 for(let z=0;z<sz;z+=tile)for(let x=0;x<sx;x+=tile){
    let g=new Geo(),trees=new Geo()
    for(let j=z;j<=z+tile;j++)for(let i=x;i<=x+tile;i++){
       const k=j*N+i,a=nodes[k],l=g.v(a.p,up,a.paint,7)
       if(i===x||j===z)continue
       g.i.push(l,l-1,l-tile-2,l-tile-2,l-tile-1,l)
       if((a.view&&r()>.125)||a.d<17.4||a.d>137||a.bridge&&a.d<31||r()>(a.d<45?.34:.148))continue
       const h=7.8+r()*12.6
       tree(trees,plus(a.p,[0,-2.45,0]),h,r,.83)
    }
    put(g);if(trees.length)put(trees,leaf,23)
    yield
 }
 // Fill in the close shoulder with trees rooted just beyond the guardrail.
 for(let sector=0;sector<c.length;sector+=115){
    let trees=new Geo()
    for(let d=sector+2;d<Math.min(sector+115,c.length);d+=4+r()*4){
       const f=c.at(d)
       if(c.inside('tunnels',d)||c.inside('bridges',d)||c.inside('city',d))continue
       for(const s of sides){
          if((d>211&&d<616||d>681&&d<957)&&s*f.right[2]<-.35&&r()<.83)continue
          if((d<100&&s===1)||(d>1212&&d<1581&&s===-1)||(d>2380&&d<2505))continue
          if(r()<(s*c.curve(d)>.017?.36:.15))continue
          const h=10.8+10.9*r()
          const origin=place(f,s*(f.w+4.38+r()*3.47),-3.9,r()*2.56)
          tree(trees,origin,h,r,1.11)
          if(r()<.6)tree(trees,place(f,s*(f.w+2.6+r()*1.36),-2.94),4.53+r()*4.6,r,.88)
       }
    }
    if(trees.length)put(trees,leaf,24)
    yield
 }
}
function stoneSide(g,c,d,e,side){
 const f=c.at(d),q=c.at(e)
 const v=(v,n,y)=>place(v,side*(v.w+n),y)
 const h=s=>1.08+5.23*smooth(.06,.88,.5+.5*Math.sin(s*.024+.2*side))
 const a=h(d),b=h(e)
 g.quad(v(f,1.23,-5.1),v(q,1.23,-5.1),v(q,1.41+b*.19,b),v(f,1.41+a*.19,a),0x483948,8,[d,-5.1,e,-5.1,e,b,d,a])
 for(let [y,col,kind] of [[.01,iron,0],[.26,brass,1]]){
   g.quad(v(f,1.33+a*.19,a+y),v(q,1.33+b*.19,b+y),v(q,1.32+b*.19,b+y+.117),v(f,1.32+a*.19,a+y+.117),col,kind)
 }
 g.quad(v(f,1.31+a*.19,a+.11),v(q,1.31+b*.19,b+.11),v(q,5.89,b-.18),v(f,5.89,a-.18),0x61283b)
}
function lamp(g,f,s,mirror=false){
 const A=(x,y,t=0)=>place(f,(f.w+x)*s,y,t)
 const h=6.2
 g.rod(A(.86,.1),A(.86,h+.52),.119,iron,0,6,.087)
 g.beam(A(-1.14,h),A(1.25,h),.121,.164,iron)
 g.beam(A(.86,h-.97),A(-.16,h-.03),.074,.074,brass)
 g.beam(A(-1.4,h+.01),A(.68,h+.01),.53,.23,iron)
 g.beam(A(-1.35,h-.115),A(.43,h-.115),.49,.13,0xffdfab,1)
 const y=h-.19
 g.rod(A(-.64,y-1.27),A(-.64,y),.155,iron,0,8,.155)
 for(let j=0;j<4;j++){
    let rad=[.22,.39,.41,.37,.24]
    g.rod(A(-.64,y-1.14+j*.25),A(-.64,y-.9+j*.25),rad[j],j%2?0xff532e:0xff301a,1,8,rad[j+1],false)
 }
 for(const v of [-1.177,-.159])g.rod(A(-.64,y+v),A(-.64,y+v+.057),.256,brass,0,8)
 g.beam(A(-.64,y-1.24),A(-.64,y-1.64),.048,.072,ember,1)
 if(mirror){
    const center=A(.12,3.33,-.32)
    const at=t=>add(center,f.f,t)
    g.beam(A(.78,2.6),A(.13,3.35),.154,.143,iron)
    g.rod(at(-.145),at(.13),.789,0xf05a17,1,18)
    g.rod(at(-.181),at(-.147),.675,0x5e96b3,1,20)
    g.beam(A(-.4,3.5,-.511),A(.35,3.85,-.511),.024,.069,0xffdc8d,1)
 }
}
function gate(g,f,big=false){
 const w=f.w+(big?1.71:1.07),h=big?11.18:8.64
 const P=(x,y,s=0)=>place(f,x,y,s)
 for(let s of sides){
   const x=s*w
   g.rod(P(x,-3),P(x,h),.655,lacquer,0,10,.48)
   for(let [y,t,r,k,col] of [[-.1,1.86,.776,0,iron],[1.68,.186,.796,1,brass],[6.4,.317,.633,0,iron],[h-.8,.22,.64,1,ember]])g.rod(P(x,y),P(x,y+t),r,col,k,10)
   g.beam(P(x,1.88,-.623),P(x,6.38,-.594),.101,.098,ember,1)
   g.beam(P(x,1.95,-.684),P(x,5.95,-.654),.043,.037,pearl,1)
   for(let i=0;i<5;i++){
     const a=w*i*.284,b=a+w*.284,top=q=>h+.47+Math.pow(q/(w*1.42),3)*.925
     g.beam(P(a*s,top(a)),P(b*s,top(b)),1.47,.65,iron)
     g.beam(P(a*s,top(a)-.29,-.742),P(b*s,top(b)-.29,-.742),.125,.127,ember,1)
   }
 }
 g.beam(P(-w-1.5,h-.35),P(w+1.5,h-.35),.89,.58,lacquer)
 g.beam(P(-w-1.07,h-1.76),P(w+1.07,h-1.76),.49,.46,lacquer)
 g.beam(P(-w,h-1.96,-.26),P(w,h-1.96,-.26),.149,.116,pearl,1)
 if(big){
    const x=6.44
    g.block(P(0,h-1.1,-.69),mul(f.right,x+.16),mul(f.up,1.22),mul(f.f,.174),iron)
    sign(g,'course4',P(-x,h-.085,-.906),P(x,h-.085,-.906),P(x,h-2.12,-.906),P(-x,h-2.12,-.906))
 }else g.beam(P(0,h-1.74),P(0,h-.46),.47,.7,brass)
}
// A separate sign lets one scene switch between the loop and the downhill finish.
export function valleyBanner(g,c){
 const f=c.at(c.valley),P=(x,y,s=-.978)=>place(f,x,y,s)
 sign(g,'finish',P(-6.56,11.22),P(6.56,11.22),P(6.56,8.92),P(-6.56,8.92))
 for(let side of sides){
   const x=(f.w+1.71)*side
   g.beam(P(x,2.05,-.75),P(x,8.43,-.75),.445,.45,iron)
   for(let j=0;j<3;j++){
      const y=2.3+j*2.08
      sign(g,'check',P(x-.76,y+1.81,-1.04),P(x+.76,y+1.81,-1.04),P(x+.76,y,-1.04),P(x-.76,y,-1.04))
   }
 }
}
export function mountainRoadside(g,c,s,e){
 const base=3.6
 for(let i=Math.ceil(s/base);i*base<e;i++){
    const d=i*base
    if(c.inside('bridges',d)||c.inside('tunnels',d)||c.inside('city',d))continue
    const f=c.at(d)
    if(i%7===0&&d>23)lamp(g,f,i%2?1:-1,i%21===0)
    for(let side of sides){
      if(d>87&&d<c.length-41&&side===(d<1000?Math.sign(f.right[2]):d<2180?-1:1)&&Math.sin(d*.009+1)>.09)stoneSide(g,c,d,d+base,side)
      if(i%2||Math.abs(f.k)<.015)continue
      const p=(x,y)=>place(f,side*(f.w+x),y)
      g.rod(p(.58,-.17),p(.58,1.54),.084,0xf4e5ce,0,5)
      g.rod(p(.58,1.27),p(.58,1.47),.097,0xff4d19,1,5)
    }
 }
 for(const a of [.33,2.32,4.54,8.44,10.61,12.6,17.68,24.06,28.59,32.4,38.47,40.26,46.08,48.36,50.48]){
   const d=c.anchor(a)
   if(d>=s&&d<e)gate(g,c.at(d),[.33,10.61,32.4,46.08].includes(a))
 }
}



function pavilion(g,origin,scale,levels){
 const P=(x,y,z)=>[origin[0]+scale*x,origin[1]+scale*y,origin[2]+scale*z]
 g.rod(P(0,-49,0),P(0,1,0),10.5*scale,0x38293e,0,8,8.72*scale)
 for(let m=0;m<levels;m++){
    let w=9.65-5.37*m/levels,b=w*.55,y=5.29*m
    g.box(P(0,y+.92,0),[b*2*scale,5*scale,b*2*scale],0x2c182b)
    for(let s of sides){
       for(let axis=0;axis<2;axis++){
         const Q=(x,h,z)=>axis?P(z,y+h,x):P(x,y+h,z)
         for(let i=-3;i<=3;i++){
           const t=b*i/3
           g.beam(Q(t,0,s*(b+.14)),Q(t,3.1,s*(b+.14)),.33*scale,.31*scale,lacquer)
           if(i<3)g.quad(Q(t+.14,1.1,s*(b+.03)),Q(t+.14,2.6,s*(b+.03)),Q(t+b/3-.13,2.6,s*(b+.03)),Q(t+b/3-.13,1.1,s*(b+.03)),i%3?0xf87139:0xffcd6b,1)
         }
         const roof=q=>3.46+(q/w)**4*1.18
         for(let j=0;j<8;j++){
           let a=-w+j*w/4,b=a+w/4
           g.quad(Q(a,roof(a),s*w),Q(b,roof(b),s*w),Q(b*.477,6.46,s*w*.477),Q(a*.477,6.46,s*w*.477),j%2?0x243247:0x21283b)
           g.beam(Q(a,roof(a),s*w),Q(b,roof(b),s*w),.317*scale,.323*scale,iron)
           g.beam(Q(a,roof(a)-.16,s*w),Q(b,roof(b)-.16,s*w),.105*scale,.149*scale,m%2?pearl:ember,1)
         }
         g.beam(Q(-b-.64,.38,s*(b+.7)),Q(b+.64,.38,s*(b+.7)),.25*scale,.18*scale,lacquer)
       }
       for(let a of sides){
          g.rod(P(w*.94*a,y+2.9,w*.94*s),P(w*.94*a,y+4.17,w*.94*s),scale*.33,0xff3311,1,7)
       }
    }
 }
 const y=levels*5.29+1
 g.rod(P(0,y-.53,0),P(0,y+8.57,0),1.87*scale,brass,0,8,.08*scale)
 for(let i=0;i<5;i++)g.rod(P(0,y+i,0),P(0,y+i+.29,0),scale*(2.05-.221*i),pearl,1,8)
}
// World-space leaves cycle around the car. Wrapping far outside the field of view
// prevents a burst when crossing the finish line or restarting a lesson.
function flurry(u){
 let g=new Geo(),r=rand(14772)
 for(let i=0;i<410;i++){
    const p=[(r()-.5)*53,r()*15,(r()-.5)*53]
    const a=g.length,b=.059+r()*.113,j=r()*TAU
    const col=[0xff7124,0xff5420,0xffbb4d,0xf03825][i%4]
    for(let [x,y] of [[0,0],[1,0],[.5,.94],[.13,.49],[.87,.49]])g.v(p,up,col,j,(x-.5)*2*b,(y-.47)*b*1.94)
    g.i.push(a,a+1,a+2,a+2,a+3,a+4)
 }
 const mat=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,vertexShader:`
    uniform vec3 player;
    uniform float clock,tunnel;
    attribute vec3 aColor;
    attribute float kind;
    varying vec3 tint;
    void main(){
      float a=clock*(1.26+kind*.24)+kind*7.43;
      vec3 p=position-player+vec3(clock*1.98+.59*sin(a),-clock*(1.22+kind*.079),clock*.76+.39*cos(a));
      p=mod(p+vec3(26.5,1.52,26.5),vec3(53.,15.,53.))-vec3(26.5,1.52,26.5);
      float edge=(1.-smoothstep(18.,25.,length(p)))*(1.-tunnel)*smoothstep(2.4,5.6,length(p+player-cameraPosition));
      vec3 d=vec3(cos(a),sin(a),cos(.64*a))*uv.x+vec3(sin(a*.72),cos(a*.72),sin(1.41*a))*uv.y;
      tint=aColor*(.89+.22*sin(a));
      gl_Position=projectionMatrix*viewMatrix*vec4(player+p+d*edge,1.);
    }`,fragmentShader:`varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.);}`})
 const mesh=new T.Mesh(g.build(),mat)
 mesh.frustumCulled=false
 return mesh
}
export function autumnLandmarks(c,u,group,material){
 const g=new Geo()
 for(let [x,y,z,w,k] of [[27,163,-88,1.2,6],[-87,138,-273,1.26,5],[231,88,-481,1.32,5],[156,94,-555,1.24,4],[335,24,-348,1.22,7],[516,88,160,1.22,5],[194,149,12,1.03,4]]){
    pavilion(g,[x,y,z],w,k)
 }
 // Pylons and illuminated cableway cabins over the valley.
 const start=[-165,214,-237],end=[383,112,-279]
 const cable=t=>plus(mix3(start,end,t),[0,-37*t*(1-t),0])
 for(let p of [start,end]){
    g.rod([p[0],-8,p[2]],p,2.95,iron,0,10,1.69)
    g.box(p,[8.1,1.42,3.62],brass)
    g.box(plus(p,[0,.9,0]),[6.04,.34,3.13],pearl,1)
 }
 for(let i=0;i<24;i++)g.beam(cable(i/24),cable((i+1)/24),.19,.19,iron)
 for(let k=0;k<7;k++){
    const gondola=new Geo()
    gondola.box([0,-5,0],[4.83,3.12,3.6],lacquer)
    gondola.box([0,-4.68,0],[4.89,1.63,3.66],0x314064)
    gondola.box([0,-5.44,0],[4.99,.14,3.78],teal,1)
    gondola.rod([0,-3.57,0],[0,.12,0],.19,iron,0,6)
    const cabin=new T.Mesh(gondola.build(),material)
    group.add(cabin)
    group.animations.push(t=>{cabin.position.fromArray(cable((t*.016+k/7)%1));cabin.rotation.z=.033*Math.cos(1.5*t+k)})
 }
 group.add(new T.Mesh(g.build(),material),flurry(u))
}

