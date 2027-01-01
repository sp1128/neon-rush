import * as T from 'three'
import {junction,narrow} from './gates.js'
import {Geo,disposeTree} from './geo.js'
import {PI,TAU,rand,mix3,lerp,smooth,mod,clamp,mul,plus,sub,add,norm,cross,dot,up,back,right,color} from './util.js'
import {zones,makeSky} from './sky.js'
import {roadPoint,place} from './course.js'
import {boards,sign} from './boards.js'
import {RoadMesh} from './road.js'
import {tidalSurface,seaCoast} from './tidal.js'
import {mountainRoadside,mountainTerrain,valleyBanner} from './maple.js'
import {alpineTerrain} from './ridge.js'
import {biome} from './frontiers.js'
import {Landmarks} from './landmarks.js'
import {passageMaterial,passage} from './passages.js'

const worldV=`
 attribute vec3 aColor;
 attribute float kind;
 varying vec3 col,world;
 varying float part;
 varying vec2 st;
 void main(){
   world=(modelMatrix*vec4(position,1.)).xyz;
   vec3 n=normalize(mat3(modelMatrix)*normal);
   col=aColor;
   if(kind<.5)col*=.68+.24*abs(n.z)+.42*max(0.,n.y)+.14*abs(n.y);
   part=kind;st=uv;
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`
const worldF=`
 varying vec3 col,world;
 varying vec2 st;
 varying float part;
 uniform vec3 haze,hot,cool;
 uniform sampler2D labels,windows,noiseMap;
 uniform float clock,maxVis,zone;
 void main(){
   vec3 rgb=col;
   float d=length(cameraPosition-world);
   if(part<.5){
      rgb+=vec3(.006,.003,.018);
   }else if(part<1.5){
      rgb*=1.14;
   }else if(part<2.5){
      rgb*=texture2D(labels,st).rgb*1.09;
   }else if(part<3.5){
      vec3 pattern=texture2D(windows,st).rgb;
      vec3 win=pattern;
      if(zone>.5&&zone<1.5)win=vec3(pattern.b,pattern.g*.72,pattern.r*.68);
      if(zone>1.5)win=vec3(pattern.r*.72,pattern.g*.95+pattern.b*.18,pattern.b);
      rgb=col*win;
   }else if(part<4.5){
      float flow=fract(st.x*.052-clock*.77);
      rgb*=.56+.82*smoothstep(.14,.87,flow);
   }else if(part<5.5){
      float shimmer=.74+.26*sin(55.*st.y-6.*clock);
      rgb*=shimmer*(.24+.76*pow(st.y,.7));
   }else if(part>7.5){
      vec2 q=st*vec2(.46,.76);
      q.x+=.5*mod(floor(q.y),2.);
      float seam=max(abs(fract(q.x)-.5),abs(fract(q.y)-.5));
      float rock=texture2D(noiseMap,st*.16).g+texture2D(noiseMap,st*.68).r*.32;
      rgb=col*(.51+.78*rock)*(1.-.51*smoothstep(.42,.49,seam));
      rgb+=vec3(.023,.009,.031)*sin(st.y*.7);
   }else if(part>6.5){
      vec2 tex=world.xz+vec2(.43,.72)*world.y;
      float rough=texture2D(noiseMap,tex*.039).r;
      float b=texture2D(noiseMap,tex*.142).r;
      rgb=col*(.44+.73*rough+.34*b);
      rgb+=vec3(.068,.025,.011)*smoothstep(.43,.76,rough);
   }else{
      vec3 n=normalize(cross(dFdx(world),dFdy(world)));
      if(n.y<0.)n=-n;
      vec2 tex=world.xz+vec2(world.y*.87,world.y*.38);
      float rock=texture2D(noiseMap,.014*tex).r+.29*texture2D(noiseMap,tex*.058).g;
      float snow=smoothstep(.44,.89,n.y*.77+rock*.36);
      vec3 tint=mix(vec3(.036,.084,.21),col*1.23,snow);
      rgb=tint*(.57+.359*rock+.44*dot(n,vec3(.34,.47,-.68)));
   }
   float v=smoothstep(15.,maxVis,d);
   float foot=1.-smoothstep(-36.,1.,world.y);
   rgb=mix(rgb,haze,v*.9+foot*.065);
   rgb=mix(rgb,haze*.64,smoothstep(maxVis*.87,maxVis*1.53,d)*.73);
   gl_FragColor=vec4(rgb,1.);
 }`
const white=0xe6faff,navy=0x0d132d,metal=0x273154,ice=0x6888bb,coal=0x070d1e,gray=0x465174
const signs=['neon','cat','nova','rush']
const sides=[-1,1]
function tube(g,a,b,w,col,t=1,h=w){g.beam(a,b,w,h,col,t)}
function wall(g,p,q,x,y,w,h,col,t=0){
   g.quad(p(x,y+h),q(x,y+h),q(x,y),p(x,y),col,t)
   if(w)g.quad(p(x,y+h),p(x+w,y+h),q(x+w,y+h),q(x,y+h),col,t)
}
// Track edge, service cable barriers, light strips and launch gantry
function rails(g,circuit,s,e,n,z){
 const step=(e-s)/n
 for(let i=0;i<n;i++){
   const d=s+i*step,f=circuit.at(d),h=circuit.at(d+step)
   const p=(x,y)=>place(f,x,y),q=(x,y)=>place(h,x,y)
   for(let side of sides){
     const x=f.w*side,col=side>0?z.cool:z.hot
     const pt=(u,v)=>p(x+u*side,v),qt=(u,v)=>q((h.w+u)*side,v)
     if(circuit.index===4&&!circuit.inside('tunnels',d)){
        wall(g,pt,qt,.03,-.84,.51,1.04,0x342a3b)
        wall(g,pt,qt,.14,.46,.12,.23,0x888a9f)
        wall(g,pt,qt,.14,.77,.15,.225,0xb7bbc6)
        wall(g,pt,qt,.126,.748,0,.048,0x565268)
        wall(g,pt,qt,.109,.512,0,.051,0xff8641,1)
        wall(g,pt,qt,.123,.947,0,.063,0xffc595,1)
        wall(g,pt,qt,.011,-.463,0,.182,0xcf2930,1)
        if(i%2===0){
           g.block(pt(.336,.335),mul(f.right,.128),mul(f.up,.74),mul(f.f,.112),0x52475a)
           g.quad(pt(.1,.716),pt(.1,1.06),place(f,x+side*.1,1.06,.23),place(f,x+side*.1,.716,.23),0xffeed4,1)
        }
        continue
     }
     wall(g,pt,qt,0,-.37,.55,.93,navy)
     g.quad(pt(.19,.51),qt(.19,.51),qt(.39,1.13),pt(.39,1.13),[metal,metal,navy,navy])
     g.quad(pt(.33,1.09),qt(.33,1.09),qt(.33,1.19),pt(.33,1.19),ice)
     g.quad(pt(.33,1.16),qt(.33,1.16),qt(1.06,1.16),pt(1.06,1.16),metal)
     g.quad(pt(-.021,.075),qt(-.021,.075),qt(-.021,.261),pt(-.021,.261),col,4,[d,0,d+step,0,d+step,1,d,1])
     g.quad(pt(.193,.568),qt(.193,.568),qt(.223,.647),pt(.223,.647),col,1)
     g.quad(pt(.295,1.056),qt(.295,1.056),qt(.322,1.112),pt(.322,1.112),col,1)
     wall(g,pt,qt,1.07,-1.39,0,2.54,navy)
     g.quad(pt(1.08,-.36),qt(1.08,-.36),qt(1.08,-.57),pt(1.08,-.57),col,1)
     if(i%2===0){
       g.block(pt(.19,.587),mul(f.right,.185),mul(f.up,.61),mul(f.f,.146),metal)
       g.quad(pt(-.029,.722),pt(-.029,1.18),place(f,x-side*.029,1.18,.246),place(f,x-side*.029,.722,.246),white,1)
     }
   }
   g.quad(p(-f.w-1,-1.39),p(f.w+1,-1.39),q(h.w+1,-1.39),q(-h.w-1,-1.39),coal)
   if(i%12===0&&!circuit.over(d)){
     let a=p(0,-1.38)
     g.box([a[0],a[1]-48,a[2]],[3.25,96,3.25],navy)
     for(let side of sides)g.beam(p(side*(f.w-.99),-1.36),p(0,-10.5),1.56,1.83,metal)
   }
 }
}
function gantry(g,c,z){
 const f=c.at(0),W=f.w,A=(x,y,v=0)=>place(f,x,y,v)
 for(let side of sides){
   const light=side===1?z.cool:z.hot
   for(let dz of [-.67,1.17]){
     const p=(x,y)=>A(side*x,y,dz)
     tube(g,p(W+1.13,-.7),p(W+.72,5.2),1.22,metal,0,1.06)
     tube(g,p(W+.72,5.04),p(W-1.04,8.32),1.25,navy,0,1.26)
     tube(g,p(W+.37,.31),p(W-.01,5.3),.145,light)
     tube(g,p(W-.01,5.3),p(W-1.38,7.98),.15,light)
     tube(g,p(W+.67,7.72),p(W+.67,13.47),.19,ice,0)
     tube(g,p(W+.67,13.22),p(W+.67,13.55),.24,light)
   }
   let x=side*(W-1.6)
   g.block(A(x,8.36),mul(f.right,1.6),mul(f.up,1.71),mul(f.f,1.24),coal)
   const left=x-1.48,right=x+1.48
   sign(g,'check',A(left,9.53,-1.26),A(right,9.53,-1.26),A(right,8.075,-1.26),A(left,8.075,-1.26))
   for(let j=0;j<3;j++)tube(g,A(x-1.38,7.13+j*.23,-1.28),A(x+1.38,7.13+j*.23,-1.28),.11,light)
 }
 g.block(A(0,8.42),mul(f.right,W+.46),mul(f.up,1.65),mul(f.f,1.19),navy)
 sign(g,'gate',A(3.15-W,9.89,-1.28),A(W-3.15,9.89,-1.28),A(W-3.15,7.11,-1.28),A(3.15-W,7.11,-1.28))
 tube(g,A(-W,6.736,-1.22),A(W,6.736,-1.22),.062,white)
 for(let i=0;i<7;i++){
    let x=1.53*(i-3)
    g.block(A(x,6.44,-1.01),mul(f.right,.63),mul(f.up,.24),mul(f.f,.21),coal)
    tube(g,A(x-.47,6.46,-1.27),A(x+.47,6.46,-1.27),.164,z.cool)
 }
}
function cornerSigns(g,c,s,e,z){
 let space=c.index===4?12.26:c.index===5?11.56:c.index===3?10.15:8.16
 for(let i=Math.ceil(s/space);i*space<e;i++){
   let d=i*space,w=c.half(d),k=c.curve(d+9)*.39+c.curve(d)*.47+c.curve(d+21)*.14
   if(Math.abs(k)<.0065||d<37||d>c.length-25)continue
   const side=-Math.sign(k)
   let A=(dx,y)=>roadPoint(c,d+dx*side,side*(c.half(d+dx*side)+.32),y)
   let l=A(-3.57,3.67),r=A(3.57,3.67),a=A(3.57,1.328),b=A(-3.57,1.328)
   // The near edge of a sign on the left points toward the right-hand lane.
   const span=c.index>=6?2.93:3.51
   const left=roadPoint(c,d-span,side*(c.half(d-span)+.22),3.653)
   const far=roadPoint(c,d+span,side*(c.half(d+span)+.22),3.653)
   sign(g,'turn',left,far,roadPoint(c,d+span,side*(c.half(d+span)+.22),1.328),roadPoint(c,d-span,side*(c.half(d-span)+.22),1.328),c.index===1?0x3ef9ff:c.index===3?0x8affed:c.index===4?0xff9c37:c.index===5?0xfff174:0xffde4f)
   tube(g,l,r,.09,c.index===1?z.accent:c.index===3?0x32ffe9:0xffb822)
   tube(g,b,a,.077,metal,0)
   for(let sign of [-1,1])tube(g,A(sign*2.28,1),A(sign*2.28,1.49),.115,metal,0)
 }
}
function approachSigns(g,c,s,e,z){
  for(let t of c.turns){
    if(t.degrees<60)continue
    const side=-t.sign
    const board=(d,name,y,size,flip=1)=>{
       if(d<s||d>=e)return
       const f=c.at(d),x=side*(f.w+.27)
       const pt=(offset,h,forward=0)=>place(f,x+offset,h,forward)
       tube(g,pt(0,.43),pt(0,y+.26),.135,gray,0)
       g.block(pt(0,y+size*.5,.11),mul(f.right,size*.538),mul(f.up,size*.544),mul(f.f,.14),navy)
       const w=size*.5*flip
       sign(g,name,pt(-w,y+size,-.065),pt(w,y+size,-.065),pt(w,y,-.065),pt(-w,y,-.065))
       tube(g,pt(-w,y-.057,-.088),pt(w,y-.057,-.088),.082,z.cool)
    }
    board(t.start-16.6,t.degrees>=141?'hairpin':'turn90',3.72,2.88,t.sign)
    if(t.degrees>=88){
       const prev=c.turns[c.turns.indexOf(t)-1]
       let free=t.start-(prev?.end||0)
       if(free>59)board(t.start-50,'distance1',2.69,1.64)
       if(free>113)board(t.start-100,'distance0',2.69,1.67)
    }
  }
}
function shortcut(g,c,cut,z){
  const {a,b,sign:side,x,w}=cut
  const d=side*x,col=0xb5ff39
  const n=Math.ceil((b-a)/1.6)
  for(let i=0;i<n;i++){
    const u=lerp(a,b,i/n),v=lerp(a,b,(i+1)/n)
    const P=(x,y)=>roadPoint(c,u,d+x,y),Q=(x,y)=>roadPoint(c,v,d+x,y)
    for(let k of [-1,1]){
       wall(g,P,Q,w*k,-.14,0,.96,i%4<2?metal:navy)
       wall(g,P,Q,(w+.015)*k,.18,0,.104,k===side?col:z.hot,1)
       wall(g,P,Q,(w+.016)*k,.612,0,.125,i%2?white:col,1)
    }
    g.quad(P(-w,.82),P(w,.82),Q(w,.82),Q(-w,.82),0x405781)
    g.quad(P(-.12,.83),P(.12,.83),Q(.12,.83),Q(-.12,.83),white,1)
    if(i===0||i===n-1){
       const Z=i===0?P:Q
       sign(g,'cuthead',Z(-w,.83),Z(w,.83),Z(w,0),Z(-w,0))
    }
  }
  const f=c.at(a),W=c.half(a)
  const pt=(x,y,dz=0)=>place(f,x,y,dz)
  const center=side*(x+W)*.5
  for(let x of [d,side*(W+.21)]){
     g.beam(pt(x,.56),pt(x,6.74),.49,.61,navy)
     tube(g,pt(x,.88,-.28),pt(x,6.68,-.28),.11,col)
  }
  g.block(pt(center,6.24),mul(f.right,(W-x)*.54),mul(f.up,1.15),mul(f.f,.372),navy)
  sign(g,'inside',pt(center-3.41,7.26,-.407),pt(center+3.41,7.26,-.407),pt(center+3.41,5.28,-.407),pt(center-3.41,5.28,-.407))
  tube(g,pt(center-3.9,5.05,-.412),pt(center+3.9,5.05,-.412),.105,col)
}
function streetlight(g,f,x,y,z,k){
 let s=Math.sign(x),p=(dx,dy,d=0)=>place(f,x+s*dx,dy,d)
 let light=s>0?z.cool:z.hot
 g.beam(p(0,0),p(.127,y-.61),.20,.225,gray)
 g.beam(p(.127,y-.72),p(-1.236,y+.31),.206,.229,gray)
 g.beam(p(-1.18,y+.31),p(-4.27,y+.23),.516,.23,metal)
 g.beam(p(-1.34,y+.183),p(-4.184,y+.109),.442,.118,white,1)
 g.beam(p(-.09,y*.61,-.132),p(-.05,y-.74,-.132),.06,.088,light,1)
 if(k%4===0){
    let A=(u,v)=>p(u*s,v,-.25)
    sign(g,k%8===0?'ad0':'arc',A(-.74,5.596),A(.795,5.596),A(.795,2.72),A(-.74,2.72))
 }
}
function sidebill(g,c,d,side,name,h=3.07,y=1.57,w=12.04){
   let p=(x,H)=>roadPoint(c,d-x*side,(c.half(d-x*side)+.85)*side,H)
   for(let x of [-w*.37,w*.37])g.beam(p(x,1),p(x,y+.014),.146,.134,metal)
   let a=p(-w*.5,y+h),b=p(w*.5,y+h)
   sign(g,name,a,b,p(w*.5,y),p(-w*.5,y))
   tube(g,a,b,.09,side===1?0x09c6ff:0xea207f)
}
function archway(g,c,d,z,i){
  let f=c.at(d),w=f.w
  let brand=c.index,half=brand===1?11:15,base=brand===1?.92:1
  const pt=(a,r,shift=0)=>place(f,(w+r)*Math.cos(a),1.15+(w+r)*Math.sin(a)*base,shift)
  for(let j=0;j<half;j++){
     let a=PI*j/half,b=PI*(j+1)/half
     let ink=(j+i)%2===0?z.cool:brand===0?z.hot:z.accent
     g.beam(pt(a,1.12),pt(b,1.12),.93,1.04,metal)
     g.beam(pt(a,.499),pt(b,.499),.31,.27,ink,1)
     g.beam(pt(a,.847,-.603),pt(b,.847,-.603),.12,.127,white,1)
     if((j%3===0)&&(i%2===0)){
        g.beam(pt(a,1.72),pt(a,3.03),1.57,.62,navy)
        g.beam(pt(a,2.51,-.83),pt(a,2.88,-.83),.11,.18,ink,1)
     }
  }
}
function bridge(g,c,start,end,z){
  let h=c.index===2?26:31,n=Math.max(1,Math.round((end-start)/142))
  for(let i=0;i<=n;i++){
    let d=lerp(start,end,i/n)
    const f=c.at(d),w=f.w,p=(x,y,t=0)=>place(f,x,y,t)
    for(let s of sides){
      let r=w+2.28
      let col=s>0?z.cool:z.hot
      if(c.index===2){
         const a=p(s*r,-15),b=p(s*(w+4.32),h*.43),m=p(s*3.74,h)
         g.beam(a,b,2.38,2.22,metal);g.beam(b,m,2.38,2.24,navy)
         tube(g,p(s*(r-1.342),.3,-1.12),p(s*(w+2.811),h*.43,-1.12),.226,col)
         tube(g,p(s*(w+2.811),h*.43,-1.12),p(s*2.43,h,-1.12),.249,col)
      }else{
         let a=p(s*r,-17),b=p(s*r,h*.54),m=p(s*(w-2.67),h)
         if(c.index===5||c.index===4){
            const pivot=p(s*r,0)
            a=[pivot[0],c.index===5?-3:pivot[1]-58,pivot[2]]
         }
         g.beam(a,b,3.12,2.75,metal);g.beam(b,m,3.12,2.79,gray)
         tube(g,p(s*(r-.53),-4,-1.66),p(s*(r-.53),h*.54,-1.66),.282,col)
         tube(g,p(s*(r-.53),h*.54,-1.66),p(s*(w-3.18),h,-1.66),.257,col)
         tube(g,p(s*(r-1.45),.5),p(s*(r-1.45),h*.54),.132,white)
         g.beam(p(s*r,h*.49),p(0,h*.49),1.78,1.48,navy)
         tube(g,p(s*r,h*.49-.8,-.84),p(0,h*.49-.8,-.84),.195,col)
         for(let j=0;j<5;j++)g.beam(p(s*(j*2.36),h*.49+.57),p(s*(j*2.36+2.36),h*.49+3.065),.28,.26,gray)
         g.beam(p(s*r,h*.49+3.1),p(0,h*.49+3.1),.41,.49,metal)
      }
      g.beam(p(s*(w-2.66),h),p(0,h),2.62,2.45,navy)
      tube(g,p(s*(w-2.82),h-.37,-1.376),p(0,h-.37,-1.376),.226,col)
      if(i===n)continue
      let total=(end-start)/n
      const point=t=>roadPoint(c,d+t*total,s*(c.half(d+t*total)+1.45),5+18*(2*t-1)**2)
      for(let k=0;k<20;k++){
         let a=point(k/20),b=point((k+1)/20),bot=roadPoint(c,d+k*total/20,s*(c.half(d+k*total/20)+1.46),.43)
         g.beam(a,b,.263,.362,gray)
         tube(g,plus(a,[0,.18,0]),plus(b,[0,.18,0]),.144,col)
         g.beam(a,bot,.122,.161,ice)
      }
    }
  }
}
function building(g,origin,face,wide,w,deep,top,z,r,hero=false,forced=''){
 const col=r()<.5?z.hot:z.cool,detail=r()
 const point=(x,y,f=0)=>add(add([origin[0],origin[1]+y,origin[2]],wide,x),face,f)
 let b=w*.5,D=deep*.5
 const bottom=-74
 let v=detail*.232
 const palette=choice(r,[0x8290c6,0xc7dcff,0x9887ec,0x566895,0xa1abff])
 const glass=(a,b,c,d,k,col)=>{
   let u0=.02+r()*.12,u1=u0+clamp(k*.7,.12,.82)
   g.quad(a,b,c,d,col,3,[u0,.991,u1,.991,u1,.013,u0,.013])
 }
 glass(point(-b,top,D),point(b,top,D),point(b,bottom,D),point(-b,bottom,D),w/31,palette)
 glass(point(b,top,-D),point(-b,top,-D),point(-b,bottom,-D),point(b,bottom,-D),w/31,mul(color(palette),.62))
 for(let s of sides){
   glass(point(s*b,top,D),point(s*b,top,-D),point(s*b,bottom,-D),point(s*b,bottom,D),deep/31,mul(color(palette),.55))
   g.beam(point(s*b,top,D),point(s*b,bottom,D),.56,.46,navy)
   if(detail>.34)tube(g,point(s*(b-.58),top,D+.1),point(s*(b-.58),top*.15-4,D+.1),.177,col)
 }
 g.quad(point(-b,top,D),point(b,top,D),point(b,top,-D),point(-b,top,-D),metal)
 g.block(point(0,top+.52),mul(wide,b+.3),[0,.6,0],mul(face,D+.29),navy)
 tube(g,point(-b,top+.46,D+.42),point(b,top+.46,D+.42),.31,col)
 if(detail<.49){
   g.block(point(0,top+1.25),mul(wide,b*.73),[0,2.42,0],mul(face,D*.64),metal)
   let a=point(.25*b,top+4.12),h=point(.25*b,top+6.3+detail*22)
   g.beam(point(.25*b,top),h,.243,.259,gray)
   tube(g,h,plus(h,[0,.72,0]),.31,z.hot)
 }
 if(!hero)return
 for(let j=top-6;j>-14;j-=9.2){
    g.block(point(0,j),mul(wide,b+.34),[0,.338,0],mul(face,D+.41),coal)
    if(r()<.33)tube(g,point(-b,j-.407,D+.47),point(b,j-.407,D+.47),.096,col)
 }
 const x0=(r()-.5)*w*.39,width=Math.min(10.53,b*.793),h0=Math.min(top-1.67,6.32+width*2.48)
 const label=forced||'ad'+Math.floor(r()*8)
 const bannerHeight=label==='arc'?width*1.23:width*2.22
 const h1=h0-bannerHeight
 g.block(point(x0,(h0+h1)*.5,D+.761),mul(wide,width*.5+.245),[0,bannerHeight*.5+.35,0],mul(face,.27),coal)
 sign(g,label,point(x0-width*.5,h0,D+1.051),point(x0+width*.5,h0,D+1.051),point(x0+width*.5,h1,D+1.051),point(x0-width*.5,h1,D+1.051))
 if(detail>.64){
   let dx=b*.72
   for(let m=0;m<3;m++)tube(g,point(-dx+m,top-.5,D+.5),point(-dx+m,top*.5,D+.5),.11,m===1?white:z.cool)
 }
}
function reactor(g,f,side,d,h,z,r){
  const p=(x,y,t=0)=>place(f,side*(d+x),y,t)
  let a=p(0,-83),b=p(0,h)
  g.rod(a,b,9.3,coal,0,12,6.7)
  g.rod(p(0,14),p(0,h-2),7.95,0xff3d14,5,16,7.18,false)
  for(let j=0;j<11;j++){
     let y=h-j*5.1
     let R=8.43+.249*j
     g.rod(p(0,y),p(0,y+2.5),R,metal,0,12,R*.946)
     g.rod(p(0,y-.5),p(0,y),R-.14,j%3===0?z.accent:z.cool,1,12,R,false)
  }
  for(let j=0;j<8;j++){
    let X=Math.cos(TAU*j/8),Y=Math.sin(TAU*j/8)
    g.beam(p(X*10.4,-23,Y*10.4),p(X*9.2,h*1.04,Y*9.2),1.3,1.59,navy)
    tube(g,p(X*10.82,0,Y*10.82),p(X*9.97,h*.96,Y*9.97),.231,z.hot)
  }
  g.rod(b,p(0,h+123),1.52,0xff7635,1,9,.756,false)
  g.rod(p(0,h-3),p(0,h+7),4.33,navy,0,8,2.9)
}
function floating(g,f,side,d,y,w,z,r){
  const p=place(f,side*d,y)
  let tilt=r()*.89,a=[Math.cos(tilt),Math.sin(tilt),0],b=[-Math.sin(tilt),Math.cos(tilt),0]
  const c=back
  const Q=(x,y,Z)=>add(add(add(p,a,w*x),b,w*y),c,w*Z)
  g.block(p,mul(a,w),mul(b,w),mul(c,w),r()<.6?0x162355:0x103155)
  for(let x of sides)for(let y of sides){
    tube(g,Q(x,y,-1),Q(x,y,1),.2,z.cool)
    tube(g,Q(-1,x,y),Q(1,x,y),.2,z.accent)
    tube(g,Q(x,-1,y),Q(x,1,y),.18,z.cool)
  }
  for(let j=0;j<3;j++)tube(g,Q(-1,.56-j*.25,1.02),Q(.96,.56-j*.25,1.02),.2,z.cool)
}
function choice(random,arr){return arr[Math.floor(random()*arr.length)]}



function clearOfRoad(c,point,r){
  const radius=r+c.width+2.46
  for(let j=0;j<c.count;j+=5){
     let q=c.frames[j].p
     let dx=q[0]-point[0],dz=q[2]-point[2]
     if(dx*dx+dz*dz<radius*radius)return false
  }
  return true
}
function district(g,c,s,e,z){
 if(c.index===4)mountainRoadside(g,c,s,e)
 const r=rand(Math.floor(s*45+8819+c.index*42))
 let w=c.width
 const pass=(interval,fn)=>{for(let j=Math.ceil(s/interval);j*interval<e;j++)fn(j*interval,j)}
 pass(25.9,(d,k)=>{
    if(c.index===4&&!c.inside('city',d))return
    if(c.inside('tunnels',d)||c.inside('rings',d)||d<9||d>c.length-15)return
    for(let side of sides){
      if(c.inside('bridges',d)&&side===1)continue
      streetlight(g,c.at(d),side*(c.half(d)+.823),7.16,z,k)
    }
 })
 pass(46.71,(d,j)=>{
    if(c.index===4&&!c.inside('city',d))return
    if(Math.abs(c.curve(d))>.005||d<31||d>c.length-42||c.inside('tunnels',d))return
    let side=j%2===0?-1:1
    if(side*c.curve(d)<-.0035)side=-side
    const name=j%3===0?'course'+c.index:choice(r,signs)
    if(c.index===5&&d>180&&!c.inside('city',d))return
    sidebill(g,c,d,side,name,name==='cat'||name==='nova'?4.67:2.71,1.34,name==='cat'||name==='nova'?9.66:11.08)
 })
 pass(33.2,(d,j)=>{
   if(!c.inside('city',d)&&(d>5||c.index>=4)||c.index===5&&d<106)return
   const f=c.at(d)
   for(let side of sides){
      if(r()<.31&&d>12)continue
      let dist=w+16.74+r()*8
      const base=place(f,dist*side),width=13.2+r()*11.58,deep=12+r()*6.2
      if(!clearOfRoad(c,base,Math.hypot(deep,width)*.51))continue
      if(c.index===1&&r()<.72){
         reactor(g,f,side,dist+2,27+r()*39,z,r);continue
      }
      if(c.index===2&&r()<.45){
         floating(g,f,side,dist,6+r()*28,3.06+r()*4.11,z,r);continue
      }
      let dir=norm([f.f[0],0,f.f[2]]),front=mul(cross(dir,up),-side),wide=cross(up,front)
      const pick=d<40?(side===1?'ad1':'ad0'):r()<.19?'arc':''
      building(g,base,front,wide,width,deep,19+r()*53,z,r,true,pick)
   }
 })
 if(c.index>=6)biome(g,c,s,e,z,clearOfRoad)
 if(c.index>=3)return
 pass(46,(d,j)=>{
    const f=c.at(d)
    let side=j%2===1?1:-1
    if(c.index===2){
       const dd=w+25+r()*43,yy=18+r()*39,sz=2.89+r()*6.36
       if(clearOfRoad(c,place(f,side*dd,yy),sz*1.75))floating(g,f,side,dd,yy,sz,z,r)
    }
    for(let i=0;i<(c.index===2?1:2);i++){
       let side=r()<.5?1:-1
       let dist=w+58+i*68+45*r()
       let origin=place(f,dist*side),width=17+r()*23,deep=16+r()*20
       if(!clearOfRoad(c,origin,Math.hypot(width,deep)*.54))continue
       let h=12+r()*(c.index===2?48:88)
       if(c.index===1&&j%3===1){reactor(g,f,side,dist,h,z,r);continue}
       let dir=norm([f.f[0],0,f.f[2]]),front=mul(cross(dir,up),-side),wide=cross(up,front)
       building(g,origin,front,wide,width,deep,h,z,r,false)
    }
 })
 if(c.index!==2)pass(181.6,(d,j)=>{
   if(d<55||c.inside('tunnels',d)||c.inside('bridges',d))return
   let f=c.at(d)
   let a=place(f,-50,15,-18),b=place(f,50,15,18)
   g.beam(a,b,4.3,1.9,coal)
   g.beam(plus(a,[0,-1.03,0]),plus(b,[0,-1.03,0]),2.2,.141,z.cool,1)
   g.beam(place(f,-50,15.91,-20),place(f,50,15.91,16),.21,.34,z.hot,1)
 })
}
function cityFloor(c,u){
 const plane=new T.PlaneGeometry(6000,6000)
 const mat=new T.ShaderMaterial({uniforms:u,vertexShader:`
 varying vec3 pos;
 void main(){
   pos=(modelMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
 }`,fragmentShader:`
 varying vec3 pos;
 uniform float zone,clock,maxVis;
 uniform vec3 haze,hot,cool;
 uniform sampler2D noiseMap;
 void main(){
    float d=distance(pos,cameraPosition);
    vec2 uv=pos.xz*.007;
    float n=texture2D(noiseMap,uv+clock*.008).r;
    float m=texture2D(noiseMap,uv*3.08).r;
    float l=texture2D(noiseMap,vec2(uv.x*.9+n*.12,uv.y*.033)).r;
    vec3 rgb=mix(vec3(.03,.067,.15),mix(hot,cool,l),.21*n+.075*m+.135*l);
    if(zone>1.5)rgb=mix(haze,cool,n*.43+m*.19)*.71;
    if(zone>.5&&zone<1.5)rgb=mix(hot,vec3(1.,.55,.15),n)*(.19+smoothstep(.5,.79,n*m));
    if(zone>5.5&&zone<6.5){
       float ridge=sin(pos.z*.052+pos.x*.023+5.*n)+.64*sin(2.07*m+pos.x*.014);
       rgb=mix(vec3(.49,.153,.202),vec3(1.,.524,.251),.51+.28*ridge+.16*m);
       rgb+=.083*smoothstep(.65,.98,sin(ridge*16.+n));
    }
    if(zone>6.5&&zone<7.5)rgb=vec3(.029,.043,.172)+mix(cool,hot,n)*.45*pow(m*l,1.7);
    if(zone>7.5)rgb=vec3(.023,.013,.081)+mix(hot,cool,l)*pow(n*m,1.68)*.52;
    gl_FragColor=vec4(mix(rgb,haze*.68,smoothstep(28.,maxVis,d)),1.);
 }`})
 let m=new T.Mesh(plane,mat);m.renderOrder=8;m.rotation.x=-PI/2;m.position.y=c.index===8?-118:c.index===6?-6:c.index===2?-43:-17
 return m
}
export class World extends T.Group{
 constructor(course,u,assist=true,section=null,staged=false){
    super()
    this.road=course
    this.index=course.index
    this.u=u
    const art=boards(),z=zones[course.index]
    this.mat=new T.ShaderMaterial({vertexShader:worldV,fragmentShader:worldF,extensions:{derivatives:true},side:T.DoubleSide,uniforms:{...u,labels:{value:art.atlas},windows:{value:art.paint}}})
    this.section=section
    this.builder=this.generate(course,u,assist,z)
    if(!staged)this.finish()
 }
 buildNext(){
    if(this.builder&&this.builder.next().done)this.builder=null
    return !!this.builder
 }
 finish(){while(this.buildNext()){}return this}
 *generate(course,u,assist,z){
    this.surface=new RoadMesh(course,u,assist)
    this.parts=[]
    this.add(makeSky(u),this.surface,course.index===5?tidalSurface(u):cityFloor(course,u))
    yield
    yield* this.construct(z)
    if(course.valley){
       const flag=new Geo()
       valleyBanner(flag,course)
       this.finishSign=new T.Mesh(flag.build(),this.mat)
       this.finishSign.visible=false
       this.add(this.finishSign)
    }
    yield
    this.landmarks=new Landmarks(course,u,this.mat,z)
    this.add(this.landmarks)
    yield
    if(this.section){
       const {prev,next}=this.section
       if(prev!=null)this.add(this.incoming=junction(course,this.mat,prev,course.index))
       if(next!=null)this.add(this.outgoing=junction(course,this.mat,course.index,next))
       this.progress(0)
    }
 }
 progress(d){
    if(!this.section)return
    const remaining=this.road.length-d
    const enter=this.incoming&&d<340,exit=this.outgoing&&remaining<340
    if(this.incoming){this.incoming.visible=!!enter;if(enter)this.incoming.light(d)}
    if(this.outgoing){this.outgoing.visible=!!exit;if(exit)this.outgoing.light(-remaining)}
    if(this.gantry)this.gantry.visible=!enter&&!exit
    this.surface.stageEnd.value=enter||exit?1e7:-1
 }
 *construct(z){
    const c=this.road
    const put=(g,material=this.mat,padding=0)=>{
      if(!g.length)return
      const geom=g.build()
      geom.computeBoundingSphere();geom.boundingSphere.radius+=padding
      const m=new T.Mesh(geom,material)
      m.renderOrder=this.terrain?4:material===this.mat?1:2
      this.parts.push(m);this.add(m);return m
    }
    if(c.index===3){this.terrain=true;yield* alpineTerrain(c,put);this.terrain=false}
    if(c.index===4)yield* mountainTerrain(c,put,this.u)
    if(c.index===5)yield* seaCoast(c,put)
    yield
    const count=Math.ceil(c.length/106)
    for(let i=0;i<count;i++){
       let s=c.length*i/count,e=c.length*(i+1)/count
       const g=new Geo()
       rails(g,c,s,e,48,z)
       district(g,c,s,e,z)
       cornerSigns(g,c,s,e,z)
       approachSigns(g,c,s,e,z)
       for(const cut of c.cuts)if(cut.a>=s&&cut.a<e)shortcut(g,c,cut,z)
       if(!i){
          const start=new Geo()
          gantry(start,c,z)
          this.gantry=put(start)
       }
       for(const gate of c.gates||[])if(gate.s>=s&&gate.s<e)narrow(g,c,gate)
       put(g)
       yield
    }
    const interior=passageMaterial(this.u,c.index)
    for(let [a,b] of c.tunnels){
       const frame=new Geo()
       const shell=passage(frame,c,a,b,z)
       put(frame);put(shell,interior);yield
    }
    for(let [a,b] of c.bridges){
       let g=new Geo();bridge(g,c,a,b,z);put(g);yield
    }
    for(let [a,b] of c.rings){
       let g=new Geo(),i=0
       for(let d=a;d<b;d+=16.2)archway(g,c,d,z,i++)
       put(g);yield
    }
 }
 cull(camera){
   this.landmarks.update()
   let vis=this.u.maxVis.value
   for(let obj of this.parts){
     let sp=obj.geometry.boundingSphere
     if(this.section&&obj===this.gantry)continue
     obj.visible=camera.position.distanceToSquared(sp.center)<(vis+sp.radius)**2
   }
 }
 dispose(){this.builder=null;disposeTree(this,true)}
}

