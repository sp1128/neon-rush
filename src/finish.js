import * as T from 'three'
import {tex,uniform} from './geo.js'
import {color,canvas2d,TAU} from './util.js'
import {cars,paints} from './catalog.js'

const vertex=`
attribute vec3 aColor;
attribute float kind;
varying vec3 pos,normalW,base;
varying vec2 coord;
varying float part;
void main(){
  pos=(modelMatrix*vec4(position,1.)).xyz;
  normalW=mat3(modelMatrix)*normal;
  base=aColor; part=kind; coord=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}`
const fragment=`
uniform vec3 paint,trim,sunVec,haze,skyTone,ambTone,hot,cool;
uniform float garage,pulse,clock;
uniform float brake,shade,lit,maxVis,ghost,envGain;
uniform sampler2D decals;
uniform samplerCube environment;
varying vec3 pos,normalW,base;
varying vec2 coord;
varying float part;
float sat(float k){return clamp(k,0.,1.);}
float ring(float x,float a,float b){return smoothstep(a-.022,a,x)*(1.-smoothstep(b,b+.027,x));}
void main(){
 vec3 v=cameraPosition-pos;
 float dist=length(v);
 v=normalize(v);
 vec3 n=normalize(normalW);
 if(dot(n,v)<0.) n=-n;
 vec3 r=reflect(-v,n);
 float ny=n.y;
 float d=max(0.,dot(n,sunVec));
 float fres=pow(1.-sat(dot(n,v)),3.);
 float hi=pow(max(0.,dot(r,sunVec)),90.);
 vec3 light=ambTone*(.59+.21*ny+.20*d)*shade;
 vec3 st=base;
 vec3 col=st*light;
 if((part>.5&&part<4.5) || (part>7.5&&part<10.5)){
    float h=r.y, s=r.x*.57+r.z*.83;
    vec3 env=mix(vec3(.12,.14,.21),skyTone,smoothstep(-.15,.65,h));
    env=mix(env,textureCube(environment,r).rgb,envGain);
    float broad=ring(h+.16*s,.19,.4)*smoothstep(-.18,.55,r.x-r.z);
    float strip=ring(h-.14*s,.095,.104)*(.3+.7*abs(r.z));
    float top=ring(h-.28*s,.56,.60)*smoothstep(-.3,.4,r.z);
    float rim=ring(h+.22*s,-.53,-.48)*(.25+.75*abs(s));
    vec3 left=vec3(1.,.034,.33),right=vec3(.04,.7,1.);
    float f=dot(r,vec3(.86,.31,-.45));
    float band=ring(h+.29*r.z,.29,.34);
    float bandB=ring(h-.11*r.x,-.215,-.16);
    float crown=ring(f,.47,.61)*smoothstep(-.55,.22,h);
    float led=ring(h-.41*r.x,.55,.565)*(.5+.5*r.z);
    env+=ambTone*(broad*.37+strip*.8+top*.51+rim*.67);
    env+=mix(left,right,smoothstep(-.38,.6,r.x))*(1.18*band+.91*bandB+.21);
    env+=mix(right,left,.2)*(1.01*crown)+led*1.1;
    vec3 glow=left*pow(max(0.,dot(r,normalize(vec3(-.81,.28,-.47)))),7.)+right*pow(max(0.,dot(r,normalize(vec3(.80,.24,-.55)))),6.);
    env+=glow*1.42;
    vec3 edge=mix(vec3(1.,.043,.31),vec3(.18,.66,1.),smoothstep(-.37,.19,n.x));
    env*=shade;
    vec3 spec=vec3(.86,.93,1.)*hi*lit*1.3;
    if(part<1.5 || (part>8.5 && part<9.5)){
       vec3 p=part<1.5?paint:trim;
       float sh=smoothstep(-.49,.55,ny+.33*d);
       float lum=dot(p,vec3(.26,.56,.18));
       vec3 diffuse=p*st*ambTone*(.155+.52*sh+.14*d+.124*ny)*(.89+min(env,vec3(1.))*.32)*shade;
       diffuse*=1.30-.53*lum;
       float density=.082+.092*max(0.,h)+.45*fres;
       vec3 sheen=env*(.62+env*.55)*(density+.045*sh)*st;
       col=diffuse*(1.-.41*fres)+sheen+spec*st;
       col+=edge*(.1+fres*.84)*smoothstep(-.2,.68,ny)*shade;
       col+=vec3(.013,.34,.56)*pow(max(0.,-ny),3.);
       col=mix(col,vec3(.78)+.23*(1.-exp(-max(vec3(0.),col-.78)*4.35)),smoothstep(.74,1.,col));
    } else if(part<2.5){
       col=st*(vec3(.008,.012,.029)+env*vec3(.26,.33,.49)*(.35+.36*fres)+env*env*.056)+spec*.36+edge*.28*fres;
    } else if(part<3.5){
       col=st*light+env*(.039+fres*.16)+spec*.23;
    } else if(part<4.5){
       col=st*(.41+.29*d+.22*ny)*ambTone+env*env*.23+env*fres*.23+spec;
    } else if(part<8.5){
       col=st*(.18+env*1.15)+spec;
    } else {
       col=st*light+env*env*(.103+.36*fres)+spec;
    }
 } else if(part>4.5 && part<5.5){
    col=st*(.83+.12*ny+.13*d)*ambTone*shade+fres*.066;
 } else if(part>5.5 && part<6.5){
    col=st;
 } else if(part>6.5 && part<7.5){
    vec4 de=texture2D(decals,coord);
    if(de.a<.32)discard;
    col=st*de.rgb*(light+.22);
    if(fract(coord.y*2.)>.76 && dot(paint,vec3(.25,.65,.10))>.79)col=vec3(.051,.073,.147);
 } else if(part>11.5){
    col=st*(.86+.14*pulse)+trim*.10;
 } else if(part>10.5){
    col=st+vec3(.38,.26,.17)*brake;
 }
 float fog=smoothstep(24.,maxVis,dist);
 if(ghost>.5){col=mix(col,vec3(.08,.92,1.),.5+fres*.36);}
 gl_FragColor=vec4(mix(col,haze,fog),ghost>.5?.34:1.);
}`

const shadowVertex=`varying vec2 vUV; void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const shadowFragment=`
varying vec2 vUV;
uniform float opacity;
void main(){
 vec2 p=abs((vUV-.5)*2.);
 float k=length(max(p-vec2(.43,.56),0.)*vec2(1.,1.9));
 float a=1.-smoothstep(.09,.49,k);
 float b=1.-smoothstep(.11,.255,k);
 float c=1.-smoothstep(.08,.2,k);
 gl_FragColor=vec4(.016,.021,.062,(a*.3+b*.4+c*.27)*opacity);
}`
let atlas
function emblem(c,x,y,s){
  c.save(); c.translate(x,y);c.scale(s,s)
  c.beginPath()
  for(let [a,b] of [[-1,-.42],[1,-.42],[.69,-.11],[-.37,-.11],[.04,.34],[.27,.09],[.58,.09],[.04,.67]]) c.lineTo(a,b)
  c.fill();c.restore()
}
function stickers(){
  if(atlas)return atlas
  const c=canvas2d(1024,2048)
  const rows=new Map()
  function text(id,label,x,y,w,h,size,face,skew=-.15,fill='#fff',bg=null,padding=0){
    rows.set(id,[x,y,w,h])
    c.save()
    if(bg){c.fillStyle=bg;c.fillRect(x,y,w,h)}
    c.fillStyle=fill
    c.font=face.replace('SIZE',size)
    c.translate(x+w*.5,y+h*.5)
    c.transform(1,0,skew,1,0,0)
    const m=c.measureText(label)
    c.scale((w-2*padding)/m.width,(h-2*padding)/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent))
    c.fillText(label,-m.width*.5,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5)
    c.restore()
  }
  const black='900 SIZEpx "Dash",sans-serif'
  const techno='800 SIZEpx "Tech",sans-serif'
  for(let [i,car] of cars.entries()){
    const x=338*(i%3),y=Math.floor(i/3)*1024
    text('number'+i,car.num,8+x,8+y,325,226,230,black,0,'#fff',null,6)
    text('name'+i,car.series,10+x,248+y,315,52,62,techno,0)
    text('plate'+i,car.series+' '+car.tag,8+x,323+y,324,85,52,techno,-.08,'#edfaff','#091125',15)
  }
  text('brand','NEON RUSH',14,431,700,90,96,black,0)
  text('small','MOTORSPORT',16,550,480,43,62,techno,0)
  text('lab','AERODYNAMICS',16,616,445,52,62,techno,0)
  text('tires','S P R I N T',14,708,450,48,58,techno,0,'#e2e3e4')
  text('series','RACING DIVISION',14,790,472,39,50,techno,0)
  c.fillStyle='white';emblem(c,858,490,118);rows.set('logo',[733,425,252,151])
  c.fillStyle='#020612';c.fillRect(515,598,505,422)
  for(let y=0;y<21;y++)for(let x=0;x<24;x++){
    const X=526+x*21+(y%2)*10.5,Y=610+y*18.2
    if(X>1005)continue
    c.beginPath()
    for(let i=0;i<6;i++)c.lineTo(X+10.4*Math.sin(i*TAU/6),Y+10.4*Math.cos(i*TAU/6))
    c.closePath();c.strokeStyle='#253047';c.lineWidth=2.5;c.stroke()
  }
  rows.set('mesh',[524,604,475,365])
  atlas={texture:tex(c,8),rows}
  return atlas
}
export function rectUV(id,u,v){
  const [x,y,w,h]=stickers().rows.get(id)
  return [(x+w*u)/1024,1-(y+h*v)/2048]
}
export function sticker(g,id,a,b,c,d,col=0xffffff){
  g.quad(a,b,c,d,col,7,[...rectUV(id,0,0),...rectUV(id,1,0),...rectUV(id,1,1),...rectUV(id,0,1)])
}
export function makeShadow(){
  let mat=new T.ShaderMaterial({uniforms:{opacity:uniform(1)},vertexShader:shadowVertex,fragmentShader:shadowFragment,transparent:true,depthWrite:false,side:T.DoubleSide})
  let g=new T.PlaneGeometry(3.7,6.24)
  g.rotateX(-Math.PI/2)
  const s=new T.Mesh(g,mat)
  s.position.y=.027; s.renderOrder=1
  return s
}
export function paintCar(mat,index){
  const {hex,edge}=paints[index]
  mat.uniforms.paint.value.set(...color(hex))
  mat.uniforms.trim.value.set(...color(edge))
}
export function bodyMaterial(index,env,ghost=false){
  const m=new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,transparent:ghost,depthWrite:!ghost,
    uniforms:{...env,paint:uniform(new T.Vector3()),trim:uniform(new T.Vector3()),brake:uniform(0),shade:uniform(1),decals:uniform(stickers().texture),ghost:uniform(ghost?1:0)}
  })
  paintCar(m,index)
  return m
}
