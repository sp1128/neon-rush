import * as T from 'three'
import {Geo} from './geo.js'
import {place,roadPoint} from './course.js'
import {PI,TAU,lerp,rand,mix3,add,mul,color} from './util.js'
import {sign} from './boards.js'

const navy=0x101833,slate=0x324063,steel=0x52698d,jet=0x060c1a,ice=0xa8f3ff
const vertex=`
 varying vec3 xyz,tint;
 varying vec2 st;
 attribute vec3 aColor;
 void main(){
   st=uv;xyz=position;tint=aColor;
   gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
 }`
// These are world-anchored panels. Their longitudinal coordinate is the
// distance around the circuit, so the lighting stays continuous through bends.
const paint=[
`vec3 coat(float d){
   vec2 uv=st*vec2(.062,.081);
   float t=clock*.057;
   vec2 wave=texture2D(noiseMap,uv*.54+t*.23).rg-.5;
   float a=texture2D(noiseMap,uv*.9+wave*.27+vec2(t,.38*t)).r;
   float b=texture2D(noiseMap,uv.yx*1.26-wave*.21-vec2(t*.7,-t*.21)).r;
   float caustic=1.-smoothstep(.004,.103,abs(a-b-.042));
   float crown=smoothstep(.4,15.,abs(st.y));
   vec3 aqua=mix(vec3(.011,.013,.073),vec3(.012,.31,.55),crown);
   float light=texture2D(noiseMap,vec2((st.x+st.y*.51)*.071+t*.74,st.y*.003+t*.14)).r;
   float beam=smoothstep(.36,.83,light);
   vec3 col=aqua*(.36+.49*a+.52*light)+vec3(.015,.23,.32)*beam;
   col+=vec3(.05,.33,.42)*caustic*caustic*crown*.76;
   col+=vec3(.22,.01,.385)*smoothstep(.41,.81,b)*(1.-crown);
   float edge=abs(fract(st.x/5.7)-.5);
   col*=.84+.16*smoothstep(.003,.014,edge);
   return col*tint;
 }`,
`vec3 coat(float d){
   vec2 cell=fract(st*vec2(.207,.256))-.5;
   float g=texture2D(noiseMap,st*vec2(.036,.191)).r;
   float seam=step(.476,max(abs(cell.x),abs(cell.y)));
   vec3 base=tint*(.89+.32*g-.41*seam);
   float band=smoothstep(.39,.43,abs(cell.x))*step(abs(cell.y),.32);
   float fire=smoothstep(.18,.71,texture2D(noiseMap,vec2(st.x*.031+clock*.045,st.y*.193)).r);
   float slots=step(.59,fract(st.y*6.));
   float bar=1.-smoothstep(.35,.44,abs(st.y-5.11));
   float glyph=step(.54,fract(st.x*.929+st.y*.82));
   vec3 col=mix(base,vec3(1.,.51,.026)*(.086+.675*glyph),bar*.86);
   col+=vec3(1.,.121,.008)*band*(.27+.69*fire)*(.3+slots*.7);
   col+=vec3(.31,.046,.005)*fire*(.26+band*.59);
   return col;
 }`,
`vec3 coat(float d){
   vec2 p=st*vec2(.69,.61);
   vec2 p0=vec2(1.73,1.);
   vec2 a=mod(p,p0)-p0*.5,b=mod(p-p0*.5,p0)-p0*.5;
   vec2 q=abs(dot(a,a)<dot(b,b)?a:b);
   float edge=max(dot(q,vec2(.866,.5)),q.y);
   float ring=smoothstep(.452,.496,edge);
   float trace=abs(fract((st.x+st.y*.7)/57.-clock*.39)-.5);
   float flow=exp(-trace*19.);
   vec3 col=tint*(.73+.31*sin(.191*st.x));
   col+=mix(vec3(.08,.415,1.),vec3(.877,.02,.844),.5+.5*sin(st.y*.76))*(ring*(.31+.84*flow)+.24*flow);
   return col;
 }`,
`vec3 coat(float d){
   vec2 uv=(xyz.xz+vec2(xyz.y*.46,xyz.y*.67))*.054;
   float a=texture2D(noiseMap,uv).r;
   float b=texture2D(noiseMap,uv*2.3+a*.31).r;
   float c=texture2D(noiseMap,uv*vec2(8.,1.8)).r;
   float fiss=1.-smoothstep(.002,.031,abs(.47-a-.046*c));
   float s=pow(max(.0,.54*a+.35*b+.11*c),1.71);
   vec3 col=tint*(.29+1.42*s);
   col+=vec3(.061,.305,.41)*fiss*mix(.25,1.,c);
   col+=vec3(.077,.274,.334)*smoothstep(.44,.81,b)*smoothstep(.45,.71,a);
   return col;
 }`,
`vec3 coat(float d){
    float y=st.y;
    vec2 t=fract(vec2(st.x*.213,y*.74))-.5;
    float seam=smoothstep(.462,.494,max(abs(t.x),abs(t.y)));
    float grit=texture2D(noiseMap,st*vec2(.173,.84)).g;
    float lamp=.5+.5*cos(.59*st.x);
    vec3 wall=tint*(.51+.43*grit-.33*seam+.47*lamp);
    float white=1.-smoothstep(.089,.133,abs(y-2.36));
    float band=1.-smoothstep(.27,.31,abs(y-1.84));
    wall=mix(wall,vec3(.98,.252,.041),band*.912);
    wall+=vec3(.71,.77,.81)*white;
    wall+=vec3(1.,.323,.046)*exp(-abs(y-5.)*.87)*(.17+.36*lamp);
    return wall;
 }`,
`vec3 coat(float d){
    // Refracted light in the roof and the water beyond the acrylic walls.
    float y=st.y;
    float t=clock*.104;
    vec2 uv=vec2(st.x*.028,y*.041);
    vec2 noise=texture2D(noiseMap,uv*.72+.37*t).rg;
    vec2 ripple=texture2D(noiseMap,uv*2.37+.28*noise-.61*t).rg;
    float bands=abs(noise.x-.57+.47*(ripple.x-.5));
    float sun=1.-smoothstep(.004,.081,bands);
    float depth=smoothstep(-2.,17.,y);
    float shafts=texture2D(noiseMap,vec2((st.x-.38*y)*.041+t*.3,t*.083)).g;
    float fine=texture2D(noiseMap,vec2((st.x-.38*y)*.194+t,t*.071)).r;
    vec3 water=mix(vec3(.021,.039,.195),vec3(.028,.78,.828),depth);
    water+=vec3(.074,.392,.423)*sun*sun*depth*depth;
    water+=vec3(.059,.32,.44)*(.29+.71*depth)*smoothstep(.19,.97,shafts+.34*fine);
    water+=vec3(.18,.056,.32)*(1.-depth)*smoothstep(.21,.78,noise.g);
    float kelp=texture2D(noiseMap,vec2(st.x*.172+.019*sin(y+.83*clock),.17)).r;
    water=mix(water,vec3(.01,.042,.127),.86*(1.-smoothstep(.04,.14,y-5.6*kelp+1.63)));
    if(!gl_FrontFacing){
       float ring=step(.86,fract(.054*st.x));
       return vec3(.065,.157,.237)+vec3(.016,.11,.137)*ring+.21*depth*water;
    }
    return water*tint*.814;
 }`
]
export function passageMaterial(u,zone){
 return new T.ShaderMaterial({
   uniforms:u,vertexShader:vertex,side:T.DoubleSide,fragmentShader:`
    varying vec3 xyz,tint;
    varying vec2 st;
    uniform float clock,maxVis;
    uniform vec3 haze;
    uniform sampler2D noiseMap;
    ${paint[[0,1,2,3,4,5,1,2,0][zone]]}
    void main(){
      float d=distance(cameraPosition,xyz);
      gl_FragColor=vec4(mix(coat(d),haze,.86*smoothstep(24.,maxVis,d)),1.);
    }`
 })
}
function floodglass(g,shell,c,a,b,z){
   const n=Math.ceil((b-a)/3.82)
   const at=(f,j,i=0)=>{
      let t=j*PI/16
      return place(f,(f.w+1.61-i)*Math.cos(t),.15+(11.58-i)*Math.sin(t))
   }
   for(let k=0;k<n;k++){
      const s=lerp(a,b,k/n),e=lerp(a,b,(k+1)/n)
      const f=c.at(s),h=c.at(e)
      for(let j=0;j<16;j++){
         const v=j<=7?j*2.04:(j-16)*2.04
         const p=(t,o)=>at(f,t,o),q=(t,o)=>at(h,t,o)
         shell.quad(p(j),p(j+1),q(j+1),q(j),0xffffff,0,[s,v,s,v+2.04,e,v+2.04,e,v])
         if(k%3===0){
            g.beam(p(j,.24),p(j+1,.24),.36,.44,slate)
            g.beam(p(j,.507),p(j+1,.507),.102,.131,j>5&&j<10?ice:j<8?z.cool:0x7a51fc,1)
         }
         if(j===3||j===13||j===7||j===9){
            g.beam(p(j,.12),q(j,.12),.149,.179,navy)
            g.beam(p(j,.26),q(j,.26),.065,.074,j===3||j===13?0x4deaff:ice,1)
         }
      }
      for(let side of [-1,1]){
         let x=side*(f.w+.998)
         if(k%3===0)g.beam(place(f,x,.17),place(f,x*.97,2.41),.52,.31,steel)
      }
   }
}
function forge(g,shell,c,a,b,z){
   const n=Math.ceil((b-a)/4.13)
   const P=(f,x,y,side)=>place(f,(x>4.8?x+f.w-9:x)*side,y)
   for(let k=0;k<n;k++){
     const s=lerp(a,b,k/n),e=lerp(a,b,(k+1)/n)
     const f=c.at(s),h=c.at(e)
     for(let side of [-1,1]){
        const p=(x,y)=>P(f,x,y,side),q=(x,y)=>P(h,x,y,side)
        const shape=[[10.8,.22],[10.8,5.98],[7.76,9.85],[0,10.45]]
        const uv=[.22,5.98,10.9,17.6]
        for(let j=0;j<3;j++){
           const A=p(...shape[j]),B=p(...shape[j+1]),C=q(...shape[j+1]),D=q(...shape[j])
           shell.quad(A,B,C,D,[0x352638,0x352337,0x21162b][j],0,[s,uv[j],s,uv[j+1],e,uv[j+1],e,uv[j]])
        }
        g.rod(p(6.52,9.14),q(6.52,9.14),.604,slate,0,7,.604,false)
        g.rod(p(5.04,9.37),q(5.04,9.37),.292,0xff5526,1,7,.292,false)
        g.beam(p(1.95,9.77),q(1.95,9.77),.37,.41,0xe44920,1)
        g.beam(p(10.34,1.46),q(10.34,1.46),.195,.174,z.cool,1)
        if(k%3===0){
           const A=p(10.08,.23),B=p(10.08,5.51),C=p(6.94,8.63)
           g.beam(A,B,1.02,.84,slate)
           g.beam(B,C,1.06,1.07,jet)
           g.beam(C,p(0,9),1.05,.88,navy)
           g.beam(p(9.52,1.31),p(9.52,5.48),.14,.18,0xff6518,1)
           g.beam(p(9.58,5.37),p(6.45,8.23),.126,.18,0xffcc67,1)
           g.beam(p(6.38,8.27),p(2.78,8.43),.22,.14,ice,1)
        }
        if(k%6===2){
           const t=p(8.68,6.58)
           g.beam(t,q(8.68,6.58),.64,.72,jet)
           g.beam(p(8.24,6.414),q(8.24,6.414),.25,.28,0x53edff,1)
        }
     }
   }
}



function lattice(g,shell,c,a,b,z){
   const n=Math.ceil((b-a)/3.7)
   for(let k=0;k<n;k++){
      const s=lerp(a,b,k/n),e=lerp(a,b,(k+1)/n)
      const f=c.at(s),h=c.at(e)
      for(let side of [-1,1]){
         const p=(x,y)=>place(f,(x+f.w)*side,y),q=(x,y)=>place(h,(x+h.w)*side,y)
         const band=(v,w,paint)=>shell.quad(p(...v),p(...w),q(...w),q(...v),paint,0,[s,v[1],s,w[1],e,w[1],e,v[1]])
         band([1,.14],[2,5.59],0x132456)
         band([2,5.59],[-.61,9.236],0x141450)
         g.beam(p(1.84,5.43),q(1.84,5.43),.203,.26,0x4bb5ff,1)
         if(k%5===0||k%5===4){
            shell.quad(p(-.61,9.236),place(f,0,11.23),place(h,0,11.23),q(-.61,9.236),0x140d4e,0,[s,0,s,f.w,e,h.w,e,0])
            g.beam(p(-.64,8.84),place(f,0,10.746),.267,.31,k%5===4?z.accent:z.cool,1)
         }
         if(k%2===0){
            const A=p(.19,.46),B=p(1.11,5.29),C=p(-1.29,8.92)
            g.beam(A,B,.62,.68,slate)
            g.beam(B,C,.66,.69,navy)
            g.beam(p(-.16,.52),p(.78,5.28),.109,.134,z.cool,1)
            g.beam(p(.78,5.28),p(-1.56,8.71),.127,.156,z.accent,1)
         }
         g.beam(p(-1.36,9.29),q(-1.36,9.29),.25,.18,0xa291ff,1)
      }
   }
}
function crystal(g,shell,c,a,b,z){
   const n=Math.ceil((b-a)/4.65),r=rand(71+Math.round(a))
   const palette=[0x21447c,0x566ebe,0x155fab,0x2e8ec2,0x445699,0x13769d,0x1b346a]
   const rows=[]
   // Independent ledges make the ice faceted, while the shared crown forms
   // a continuous roof over the whole breadth of the lane.
   for(let k=0;k<=n;k++){
      let s=lerp(a,b,k/n),f=c.at(s)
      let crest=place(f,0,12.7+r()*2)
      const walls=[]
      for(let side of [-1,1]){
         const p=(x,y,v=0)=>place(f,x*side,y,v),w=f.w
         walls.push([p(w+2.6,-.6),p(w+1.32+1.73*r(),4.7+r()*1.86,r()-.5),p(w-.56+r()*2.03,8.14+r()*1.68,r()-.5),p(.52*w,10+2.43*r(),r()-.5),crest])
         if(k%2===0){
            const A=p(w+.82,.02),B=p(w+.207,5.24),C=p(w-2.26,7.17)
            g.beam(A,B,.33,.42,slate)
            g.beam(B,C,.38,.53,steel)
            g.beam(p(w+.56,1.04),p(w-.027,5.21),.122,.1,side>0?z.cool:z.hot,1)
            g.beam(p(w-.027,5.21),p(w-2.36,6.83),.149,.164,ice,1)
         }
         if(r()>.40){
            for(let m=0;m<3;m++){
               let x=w*.71+r()*.23*w,dz=(r()-.5)*3.1,y=7.36+2.21*r()
               g.rod(p(x,11.9,dz),p(x-.266,y,dz),.61,0x66d7f0,0,5,.025,false)
               g.beam(p(x-.58,10.29,dz),p(x-.267,y,dz),.061,.073,ice,1)
            }
         }
      }
      rows.push(walls)
   }
   const shade=()=>palette[Math.floor(r()*palette.length)]
   for(let k=0;k<n;k++)for(let j=0;j<2;j++){
      let p=rows[k][j],q=rows[k+1][j]
      for(let m=0;m<4;m++){
         shell.tri(p[m],p[m+1],q[m],shade())
         shell.tri(q[m],p[m+1],q[m+1],shade())
      }
   }
}
function gallery(g,shell,c,a,b,z){
   const n=Math.ceil((b-a)/3.56)
   for(let k=0;k<n;k++){
     let s=lerp(a,b,k/n),e=lerp(a,b,(k+1)/n),f=c.at(s),v=c.at(e)
     for(let side of [-1,1]){
       const P=(frame,x,y)=>place(frame,side*(frame.w+x),y)
       const p=(x,y)=>P(f,x,y),q=(x,y)=>P(v,x,y)
       let shape=[[1.26,-.46],[1.26,5.09],[.57,7.28],[-1.76,9.31],[-4.75,10.14]]
       let heights=[-.46,5.09,7.28,9.31,10.14,10.88]
       for(let i=0;i<5;i++){
          const A=p(...shape[i]),B=i<4?p(...shape[i+1]):place(f,0,10.88)
          const D=q(...shape[i]),C=i<4?q(...shape[i+1]):place(v,0,10.88)
          shell.quad(A,B,C,D,i<2?0x73546a:0x372b42,0,[s,heights[i],s,heights[i+1],e,heights[i+1],e,heights[i]])
          if(k%3===0)g.beam(A,B,.46,.46,0x2b2639)
       }
       for(let j=0;j<3;j++){
         let x=-1.62-j*.38,y=8.81+j*.116
         g.rod(p(x,y),q(x,y),.17,j===2?0xa34132:jet,0,6,.17,false)
       }
       g.beam(p(.93,5),q(.93,5),.11,.19,0xff9a41,1)
       g.beam(p(.91,4.65),q(.91,4.65),.13,.13,jet)
       if(k%3===1){
          g.beam(p(-3.07,9.1),q(-3.07,9.1),.62,.22,0xffcf99,1)
          g.beam(p(.73,3.78),q(.73,3.78),.12,.21,0x56f9ee,1)
       }
     }
   }
}
function oceanGlass(g,shell,c,a,b,z){
   const n=Math.ceil((b-a)/4.77),arcs=14
   const point=(f,j,offset=0)=>place(f,(f.w+2.23+offset)*Math.cos(j*PI/arcs),-.21+(11.62+offset)*Math.sin(j*PI/arcs))
   for(let k=0;k<n;k++){
      const s=lerp(a,b,k/n),e=lerp(a,b,(k+1)/n),f=c.at(s),v=c.at(e)
      const inner=(f,j,x=0)=>point(f,j,x)
      const A=(j,x)=>inner(f,j,x),B=(j,x)=>inner(v,j,x)
      // The near pressure rings and the distant water surface are independent.
      const span=sin=>5.67*Math.min(1,sin*.33,(n-sin)*.33)
      for(let j=0;j<arcs;j++){
        const y=p=>17.1*Math.sin(PI*p/arcs)
        shell.quad(A(j,span(k)),A(j+1,span(k)),B(j+1,span(k+1)),B(j,span(k+1)),0xffffff,0,[s,y(j),s,y(j+1),e,y(j+1),e,y(j)])
        if(k%4===0||k===n-1){
           g.beam(A(j),A(j+1),.72,.63,0x102146)
           g.beam(A(j,-.37),A(j+1,-.37),.119,.149,j===6||j===7||j===2||j===11?0xafffff:0x17d5eb,1)
        }
        if(j===4||j===10||j===6||j===8){
           g.beam(A(j),B(j),.214,.151,0x0d275c)
           if(k%4===2)g.beam(A(j,-.11),B(j,-.11),.095,.107,j===6||j===8?0xff9490:0x85ffff,1)
        }
      }
      for(let side of [-1,1]){
        const p=(x,y)=>place(f,side*(f.w+x),y),q=(x,y)=>place(v,side*(v.w+x),y)
        g.quad(p(.98,-.71),p(2.46+span(k),-.3),q(2.46+span(k+1),-.3),q(.98,-.71),navy)
        if(k%2===0)g.beam(p(.83,.14),p(1.21,3.1),.42,.42,slate)
        g.beam(p(1.02,1.45),q(1.02,1.45),.22,.16,0x42ffe9,1)
        if(k%8===3)g.beam(p(.45,1.3),p(1.24,4.7),.19,.21,0xff5857,1)
      }
   }
}
export function passage(g,c,a,b,z){
   const shell=new Geo()
   ;[floodglass,forge,lattice,crystal,gallery,oceanGlass,forge,lattice,floodglass][c.index](g,shell,c,a,b,z)
   const f=c.at(a-.56)
   const p=(x,y)=>place(f,x,y)
   const h=[9.3,8.95,9.26,9.13,8.67,9.5,8.95,9.26,9.3][c.index],w=f.w
   for(let side of [-1,1]){
      g.beam(p(side*(w+.88),0),p(side*(w+.88),5.52),.98,1.04,navy)
      g.beam(p(side*(w+.88),5.52),p(side*(w-2.36),h+.37),.97,1.17,slate)
      g.beam(p(side*(w+.33),5.5),p(side*(w-2.93),h+.32),.14,.19,side>0?z.cool:z.hot,1)
   }
   g.block(p(0,h+1),mul(f.right,7.44),mul(f.up,1.31),mul(f.f,.518),navy)
   const P=(x,y)=>place(f,x,y,-.563)
   sign(g,'course'+c.index,P(-6.914,h+2.091),P(6.914,h+2.091),P(6.914,h-.069),P(-6.914,h-.069))
   g.beam(P(-7.2,h-.23),P(7.2,h-.23),.089,.092,ice,1)
   return shell
}

