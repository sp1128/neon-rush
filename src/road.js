import * as T from 'three'
import {Geo,uniform} from './geo.js'
import {place,roadPoint} from './course.js'
import {mod,lerp,smooth,clamp,PI,mix3} from './util.js'

const vertex=`
 attribute vec3 aColor;
 varying vec2 st;
 varying vec3 pos,hints,meta;
 void main(){
   st=uv;pos=position;hints=aColor;meta=normal;
   gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
 }`
const asphaltF=`
 varying vec2 st;
 varying vec3 pos,hints,meta;
 uniform vec3 haze,cool,hot,accent,roadTone,driveDir,player;
 uniform float lapLength,maxVis,zone,clock,pulse,guide,stageEnd,summit;
 uniform sampler2D asphaltMap,noiseMap;
 float line(float x,float halfW,float aa){return 1.-smoothstep(halfW,halfW+aa,abs(x));}
 float rep(float x,float period){return abs(fract(x/period+.5)-.5)*period;}
 void main(){
   float x=st.x,s=st.y,width=meta.x;
   float tunnel=hints.x;
   float ax=abs(x),margin=width-ax;
   vec3 ray=cameraPosition-pos;
   float d=length(ray);
   float aa=min(.17,max(.003,.72*fwidth(x)));
   float bb=min(1.7,max(.005,.81*fwidth(s)));
   float near=1.-smoothstep(41.,127.,d);
   float far=1.-smoothstep(48.,210.,d);
   float tracks=rep(x,6.04);
   float tire=smoothstep(.38,.87,tracks)*(1.-smoothstep(1.26,1.75,tracks));
   float grain=texture2D(asphaltMap,st*.121).r-.5;
   grain+=.47*(texture2D(asphaltMap,st.yx*.31).r-.5)*near;
   vec2 noise=vec2(texture2D(noiseMap,st*vec2(.105,.028)).r,texture2D(noiseMap,st*vec2(.48,.039)).r);
   float wet=smoothstep(.29,.77,noise.x+.26*noise.y);
   float streak=(noise.y-.46)*.55+grain*.58;
   float r=x+streak*.95;
   float y=s+streak*4.;
   float h=rep(y+3.,31.);
   float pathGlow=.55+.45*cos(y*.268-.3);
   vec3 side=mix(hot,cool,smoothstep(-7.7,7.7,x+(noise.x-.5)*3.3));
   vec3 col=roadTone*.69+vec3(.022,.023,.05)+side*.038;
   col+=vec3(.077,.083,.089)*(.065+.6*wet+grain*near*1.88);
   col*=1.-tire*.22;
   float lamp=rep(y-sign(x)*5.7,52.);
   vec3 leds=mix(cool,accent,.46+.43*sin(y*.095+x*.32));
   vec3 reflected=side*(.11+.43*pathGlow)*pow(ax/width,3.);
   reflected+=side*exp(-abs(abs(r)-(width-2.31))*.92)*(.27+.3*sin(y*.122));
   reflected+=leds*(.12+.63*exp(-h*.109))*exp(-abs(abs(r)-4.36)*1.94);
   reflected+=mix(accent,hot,tunnel)*.15*exp(-abs(r+.5)*.42)*(.72+.49*cos(.066*y));
   reflected+=vec3(.36,.54,.76)*exp(-lamp*.184-abs(abs(r)-5.6)*1.36);
   if(tunnel>.01){
      reflected+=tunnel*(.31+.21*sin(y*.48))*mix(cool,accent,.33)*exp(-abs(abs(r)-2.69)*1.8);
   }
   if(zone>3.5&&zone<4.5){
      col=col*vec3(.945,1.08,1.13)+.033*grain;
      reflected=reflected*.61+vec3(.18,.081,.034)*exp(-lamp*.125);
   }
   col+=reflected*(.345+.55*wet+streak*.77)*(.54+.46*far);
   // The two headlight cones and a pool of light under the chassis
   vec3 disp=pos-player;
   float forward=dot(disp,driveDir);
   float dx=dot(disp,vec3(-driveDir.z,0.,driveDir.x));
   float spot=abs(abs(dx)-.94);
   float light=smoothstep(1.7,4.,forward)*(1.-smoothstep(4.,34.,forward))*(1.-smoothstep(.0,max(.01,4.4+forward*.13),spot));
   col+=vec3(.106,.155,.195)*light;
   float dip=length(max(abs(vec2(dx,forward))-vec2(.95,1.78),vec2(.0)));
   col+=mix(vec3(.005,.68,1.),vec3(.27,.17,1.),pulse)*exp(-dip*2.2)*.76;
   col+=vec3(.69,.018,.076)*exp(-abs(abs(dx)-.84)*1.83-abs(forward+2.3)*.88)*.78;
   col+=vec3(.03,.27,.63)*pulse*exp(-abs(abs(dx)-.61)*1.73-abs(forward+4.1)*.59);
   float seam=rep(x+1.48,3.02);
   col*=1.-(.24*line(seam,.007,aa)+.13*line(rep(s,8.),.018,bb))*near;
   float split=rep(s+4.,13.);
   float paint=line(ax-3.055,.064,aa)*(1.-smoothstep(2.6,2.62+bb,split));
   paint+=.69*line(margin-1.56,.057,aa);
   paint+=.55*line(margin-1.83,.043,aa);
   if(zone>3.5&&zone<4.5){
      paint=line(margin-1.06,.074,aa);
      float yellow=line(ax-.164,.069,aa);
      float stud=line(ax-.165,.087,aa)*line(rep(s,4.64),.131,bb);
      col=mix(col,vec3(.995,.648,.133),yellow*(.84+.13*grain)*(.6+.4*far));
      col+=vec3(.69,.55,.18)*stud;
   }
   col=mix(col,vec3(.67,.83,.99),clamp(paint*(.87+grain*near),0.,1.)*(.58+.42*far));
   // Neon shoulder, rumble strip and animated braking-zone chevrons
   float shoulder=1.-smoothstep(.28,.3+aa,margin);
   float rumble=line(margin-.72,.27,aa);
   float dash=smoothstep(.04,.04+bb,rep(s,7.)-1.68);
   vec3 edge=mix(vec3(.12,.135,.233),side*.67+.2,dash);
   float turn=smoothstep(.25,.89,-sign(x)*hints.y);
   edge=mix(edge,mix(vec3(.14,.1,.23),vec3(1.,.51,.18),dash),turn);
   if(zone>3.5&&zone<4.5){
      edge=mix(vec3(.86,.122,.13),vec3(.86,.86,.78),dash);
      rumble*=smoothstep(.12,.61,abs(hints.y));
   }
   col=mix(col,edge,.94*rumble);
   col=mix(col,roadTone*.66,shoulder);
   col+=side*(line(margin-.35,.055,aa)+.55*exp(-abs(margin-.36)*2.5));
   if(zone<3.5||zone>4.5)col+=side*.54*line(margin-1.17,.034,aa);
   // High-contrast braking markers stay visible with the racing line off.
   float lock=meta.y;
   float warning=line(rep(s+.58*margin,4.4),.58,bb)*lock;
   float edgeBand=smoothstep(1.92,2.02,margin)*(1.-smoothstep(2.87,2.93,margin));
   col=mix(col,vec3(1.,.32,.084),edgeBand*warning*far*.85);
   col+=vec3(1.,.205,.026)*exp(-abs(2.34-margin)*1.69)*lock*.19;
   if(guide>.1){
      float gate=abs(x-hints.z);
      float arrow=line(rep(s+gate*.81,6.81),.145,bb);
      float op=abs(meta.z)*(1.-smoothstep(.9,1.27,gate));
      vec3 tint=mix(vec3(.118,.92,1.),vec3(1.,.45,.06),lock);
      if(meta.z<0.)tint=vec3(.65,1.,.19);
      col+=tint*op*(.095+arrow*.59)*far;
   }
   bool finalMark=stageEnd>0.&&(summit<.5||abs(s-stageEnd)<4.);
   float start=finalMark?abs(s-stageEnd):min(s,lapLength-s);
   if(start<2.65&&ax<width-1.31){
     float check=mod(floor(x/.773)+floor((finalMark?s-stageEnd:(s<2.7?s:s-lapLength))/.79),2.);
     col=mix(col,mix(vec3(.025,.036,.078),vec3(.89,.95,1.),check),step(start,1.59)*.88);
     col+=line(start-1.86,.079,bb)*cool;
   }
   float grid=lapLength-s;
   if((stageEnd<0.||summit>.5)&&grid>2.&&grid<29.&&ax<4.24&&ax>.97){
     float stripe=line(rep(grid-2.86,9.),.092,bb);
     float ends=line(abs(ax-2.61)-1.49,.078,aa)*step(.87,fract((grid+.82)/9.));
     col=mix(col,vec3(.64,.74,.89),clamp(stripe+ends,0.,1.)*.73);
   }
   col=mix(col,haze,smoothstep(33.,maxVis,d));
   gl_FragColor=vec4(col,1.);
 }`
const padF=`
 varying vec2 st;
 varying vec3 hints,pos;
 uniform vec3 haze;
 uniform float clock,maxVis;
 void main(){
    float side=abs(st.x),z=st.y;
    float d=length(pos-cameraPosition);
    vec3 neon=mix(vec3(.016,.94,1.),vec3(1.,.174,.44),min(1.,hints.x));
    if(hints.x>1.5)neon=vec3(.51,1.,.077);
    float phase=fract(z*3.6+.79*side-clock*1.24);
    float lines=step(.53,phase)*step(phase,.89);
    float fade=smoothstep(.0,.12,z)*(1.-smoothstep(.9,1.,z));
    vec3 col=neon*(.37+.2*phase+.17*cos(st.x*51.));
    col+=lines*(neon*.67+vec3(.79))*step(side,.81);
    col+=neon*(.37*smoothstep(.6,.99,side)+.87*step(.9,side));
    col+=vec3(.74)*step(.96,side);
    col+=neon*(1.-fade)*.55;
    col=mix(col,haze,smoothstep(40.,maxVis,d));
    gl_FragColor=vec4(col,1.);
 }`
export class RoadMesh extends T.Group{
 constructor(road,u,assist){
   super()
   let g=new Geo(),pads=new Geo()

   // Shared subdivision keeps banked surfaces touching at the lane seams.
   const n=road.count
   for(let i=0;i<=n;i++){
     const s=i*road.step
     const f=road.frames[i%n]
     const k=clamp(f.k*51,-1,1),w=f.w
     const c=[road.tunnel(s),k,f.line]
     const m=[f.w,f.caution,f.signal]
     let start=g.length
     for(let x of [-w,-w*.5,0,w*.5,w])g.v(place(f,x,-.024),m,c,0,x,s)
     if(i<n)for(let j=0;j<4;j++){
       let a=start+j;g.i.push(a,a+1,a+6,a+6,a+5,a)
     }
   }
   for(let pad of road.pads){
     pads.grid(4,12,(u,v)=>roadPoint(road,pad.s+(v-.5)*15.2,pad.x+pad.w*(u*2-1),.018),[pad.jump?1:0,0,0],0,(u,v)=>[u*2-1,v])
   }
   for(const cut of road.cuts){
     const off=cut.sign*7.51
     pads.grid(4,16,(u,v)=>roadPoint(road,cut.b-17.1+15.3*v,off+2.58*(2*u-1),.019),[2,0,0],0,(u,v)=>[u*2-1,v])
   }
   this.signals=uniform(assist?1:0)
   this.stageEnd=uniform(-1)
   this.summit=uniform(0)
   let params={...u,lapLength:uniform(road.length),guide:this.signals,stageEnd:this.stageEnd,summit:this.summit}
   const mesh=(geo,frag)=>new T.Mesh(geo.build(),new T.ShaderMaterial({uniforms:params,vertexShader:vertex,fragmentShader:frag,extensions:{derivatives:true},side:T.DoubleSide}))
   this.renderOrder=-1
   this.add(mesh(g,asphaltF),mesh(pads,padF))
 }
}
