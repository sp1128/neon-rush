import * as T from 'three'
import {uniform,imageTexture} from './geo.js'
import {color} from './util.js'
import clouds from '../assets/clouds.webp'
import alps from '../assets/alps.webp'
import horizons from '../assets/horizons.webp'
import maples from '../assets/maples.webp'
import city from '../assets/city.webp'
import asphalt from '../assets/asphalt.webp'
import noise from '../assets/noise.webp'

const v=x=>new T.Vector3(...x)
const V=h=>v(color(h))
export const zones=[
 {sun:[-.46,.78,.52],haze:0x4b3ba4,zenith:0x11194d,twilight:0x8c4edb,low:0xf04faf,ambient:0xe0e7ff,hot:0xff198d,cool:0x16dfff,road:0x171a39,accent:0xad54ff},
 {sun:[.67,.55,-.43],haze:0x943355,zenith:0x260e42,twilight:0xf83f72,low:0xff982e,ambient:0xffd9ce,hot:0xff334d,cool:0xffa326,road:0x31192d,accent:0x29eeff},
 {sun:[.22,.77,-.63],haze:0x16429a,zenith:0x070c2b,twilight:0x1755cb,low:0x23f6ee,ambient:0xcdf4ff,hot:0x8149ff,cool:0x04ffdd,road:0x0b1d3e,accent:0xff43d2},
 {sun:[-.55,.34,.7],haze:0x1e5384,zenith:0x100e3a,twilight:0x1958a1,low:0xd489ff,ambient:0xddeeff,hot:0xff215b,cool:0x37ffd6,road:0x152742,accent:0xbaffff},
 {sun:[.31,.68,.61],haze:0x84527f,zenith:0x28144e,twilight:0xff8079,low:0xffc350,ambient:0xffe4ca,hot:0xff3038,cool:0xffb453,road:0x231d30,accent:0x4be8f9},
 {sun:[-.54,.52,-.3],haze:0x4996b6,zenith:0x101967,twilight:0x2193e3,low:0xffd697,ambient:0xe2feff,hot:0xff3570,cool:0x20ffea,road:0x173252,accent:0x7cdafa},
 {sun:[.46,.32,-.82],haze:0xc46764,zenith:0x411950,twilight:0xec6456,low:0xffde82,ambient:0xffdfbe,hot:0xff6435,cool:0xffc436,road:0x382033,accent:0x30fdff},
 {sun:[-.22,.48,.81],haze:0x334eaa,zenith:0x08062f,twilight:0x7630d6,low:0x38a7ff,ambient:0xcddaff,hot:0xff2381,cool:0x1bf3ff,road:0x111933,accent:0x7552ff},
 {sun:[.65,.34,.26],haze:0x3c276e,zenith:0x050524,twilight:0x7c2aa6,low:0x9c51e8,ambient:0xd6c8ff,hot:0xff3283,cool:0xbc85ff,road:0x1d1439,accent:0x32fff9}
]
export async function uniforms(){
  const [cloud,skyline,asphaltMap,noiseMap]=await Promise.all([imageTexture(clouds,false),imageTexture(city,false),imageTexture(asphalt),imageTexture(noise)])
  for(let t of [cloud,skyline])t.anisotropy=2
  asphaltMap.anisotropy=8
  const u={
    zone:uniform(0),clock:uniform(0),garage:uniform(0),
    cloud:uniform(cloud),skyline:uniform(skyline),peaks:uniform(skyline),leaves:uniform(null),asphaltMap:uniform(asphaltMap),noiseMap:uniform(noiseMap),
    sunVec:uniform(v([1,1,1])),haze:uniform(v([1,1,1])),skyTone:uniform(v([1,1,1])),ambTone:uniform(v([1,1,1])),
    twilight:uniform(v([1,1,1])),lowTone:uniform(v([1,1,1])),hot:uniform(v([1,1,1])),cool:uniform(v([1,1,1])),roadTone:uniform(v([1,1,1])),accent:uniform(v([1,1,1])),
    maxVis:uniform(440),lit:uniform(.65),envGain:uniform(.88),environment:uniform(null),
    size:uniform(new T.Vector2(1,1)),player:uniform(v([0,0,0])),driveDir:uniform(v([0,0,-1])),pulse:uniform(0),tunnel:uniform(0)
  }
  setZone(u,0,true)
  return u
}
// Keep only the panoramas on the itinerary. Decode them before the start so
// no network, image load or scene-wide texture reload occurs halfway through.
const loaded=new WeakMap()
const keyFor=i=>i===3?3:i===4||i===5?4:0
export async function prepareScenery(u,i,series){
   const needs=new Set((series||[i]).map(keyFor))
   if((series||[i]).includes(4))needs.add(14)
   const prev=loaded.get(u)||new Map()
   const art=new Map([[0,u.skyline.value]])
   await Promise.all([...needs].filter(Boolean).map(async key=>{
      const texture=prev.get(key)||await imageTexture(key===3?alps:key===4?horizons:maples,false)
      texture.anisotropy=2
      art.set(key,texture)
   }))
   for(const [key,t] of prev)if(!art.has(key))t.dispose()
   loaded.set(u,art)
   u.peaks.value=art.get(keyFor(i))
   u.leaves.value=art.get(14)||null
}
export function setZone(u,i,garage=false){
  const z=zones[i]
  u.peaks.value=loaded.get(u)?.get(keyFor(i))||u.skyline.value
  u.zone.value=i; u.garage.value=garage?1:0
  u.sunVec.value.set(...z.sun).normalize()
  for(let [name,prop] of Object.entries({haze:'haze',skyTone:'zenith',ambTone:'ambient',twilight:'twilight',lowTone:'low',hot:'hot',cool:'cool',roadTone:'road',accent:'accent'}))u[name].value.copy(V(z[prop]))
}
export const skyVertex=`
varying vec3 dir;
void main(){
 dir=position;
 vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
 gl_Position=p.xyww;
}`
const skyFrag=`
uniform sampler2D cloud,skyline,noiseMap,peaks;
uniform vec3 skyTone,haze,twilight,lowTone,hot,cool;
uniform float zone,clock,garage;
uniform vec2 size;
varying vec3 dir;
const float PI=3.14159265;
float hash21(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float starlight(vec2 uv,float n){
 vec2 a=uv*n;
 vec2 cell=floor(a);
 float h=hash21(cell);
 vec2 o=fract(a)-.5;
 vec2 k=o+vec2(hash21(cell+23.),hash21(cell-16.))*.69-.345;
 float star=(1.-smoothstep(.005,.125,length(k)))*smoothstep(.95,1.,h);
 return star;
}
void main(){
 vec3 d=normalize(dir);
 float a=atan(d.x,-d.z),e=asin(d.y);
 vec2 uv=vec2(a,e);
 float elev=e+garage*.073;
 float grad=smoothstep(-.08,.43,elev);
 vec3 col=mix(twilight,skyTone,grad);
 col=mix(col,skyTone*.24,smoothstep(.33,1.32,e));
 float aurora=sin(3.*a+2.)*.5+.5;
 col+=lowTone*exp(-abs(elev-.034)*14.)*.56;
 col+=mix(cool,hot,aurora)*exp(-abs(elev-.11)*10.)*.24;
 vec2 gradPt=vec2(a/6.283185+.501+clock*.00045,(e+.08)*.826+.07);
 vec2 clouds=texture2D(cloud,gradPt).rg;
 col+=clouds.y*(twilight*.21+vec3(.063,.015,.118));
 col-=clouds.x*vec3(.03,.046,.021);
 float stars=starlight(uv,61.)+starlight(uv+97.,114.)*.5;
 col+=vec3(.7,.87,1.)*stars*smoothstep(.001,.155,elev);
 if(zone>2.5&&zone<3.5){
   // Two independently moving auroral curtains above the mountain skyline.
   float y0=e-.19-.056*sin(4.*a+clock*.081)-.041*cos(9.*a-clock*.11);
   float y1=e-.242-.078*cos(3.*a-clock*.043)+.032*cos(14.*a+clock*.086);
   float fold=texture2D(noiseMap,vec2(a*1.27323954+clock*.012,.451+y0*.09)).r;
   y0+=fold*.114-.02;
   float threads=texture2D(noiseMap,vec2(a*4.297183463+clock*.023+y0*.35,.317)).r;
   float wave=smoothstep(-.031,.016,y0)*exp(-max(y0,0.)*6.7);
   float pale=smoothstep(-.044,.032,y1)*exp(-max(y1,0.)*9.);
   vec3 ribbon=mix(vec3(.04,1.,.69),vec3(.28,.2,1.),smoothstep(.0,.28,y0));
   col*=vec3(.6,.81,.78);
   col+=ribbon*wave*(.211+.478*fold+.462*threads);
   col+=vec3(.52,.12,.96)*pale*(.188+.24*fold);
   col+=vec3(.53,.85,1.)*stars*.95;
 }
 if(zone>3.5&&zone<5.5){
   float stripes=texture2D(cloud,vec2(.5+a*.318309886+clock*.00051,e*.74+.37)).g;
   float ridges=smoothstep(.27,.83,stripes*.89+clouds.g*.84-clouds.r*.22);
   float cloudShade=1.-smoothstep(.21,.88,e);
   if(zone<4.5){
      col=mix(vec3(1.,.43,.35),skyTone,smoothstep(.012,.53,e));
      col+=vec3(.91,.57,.16)*exp(-abs(e-.065)*11.4);
      col+=.29*mix(vec3(.65,.12,.38),vec3(1.,.59,.27),ridges)*cloudShade;
      col=mix(col,vec3(.33,.114,.316)+vec3(.21,.05,.04)*clouds.r,ridges*cloudShade*.64);
   }else{
      col=mix(vec3(.84,.8,.72),twilight,smoothstep(-.05,.25,e));
      col=mix(col,skyTone,smoothstep(.06,.86,e));
      col=mix(col,vec3(.82,.97,1.),ridges*.55*cloudShade);
   }
   col+=stars*vec3(.63,.71,.83)*smoothstep(.27,.46,e);
 }
 if(zone>5.5&&zone<6.5){
   // The sandsea is lit by a striped stellar disc and three receding ridges.
   float h=e+.06;
   col=mix(vec3(1.,.69,.315),twilight,smoothstep(.06,.34,h));
   col=mix(col,skyTone,smoothstep(.21,.96,h));
   col+=.21*vec3(1.,.75,.49)*smoothstep(.16,.76,clouds.y)*smoothstep(.14,.32,h);
   float sun=length(vec2(sin(a+.145),e-.205));
   col+=vec3(1.,.74,.21)*exp(-sun*5.7)*.72;
   float band=smoothstep(.025,.17,e)*.27;
   float stripes=1.-smoothstep(.09+band,.11+band,abs(fract(e*49.)-.5));
   col=mix(col,vec3(1.,.99,.74),step(sun,.154)*max(stripes,smoothstep(.17,.21,e)));
   for(int j=0;j<3;j++){
     float k=float(j);
     float noise=texture2D(noiseMap,vec2(.63662*a,.31+.21*k)).r;
     float r=.053-.066*k+.047*sin(a*7.+k*3.)+.019*sin(a*19.+k)+.09*noise;
     vec3 sand=mix(vec3(.83,.325,.256),vec3(.27,.103,.19),.43*k);
     col=mix(col,sand+.11*noise,1.-smoothstep(r-.002,r+.002,e));
     col+=vec3(.358,.146,.061)*exp(-abs(r-e)*310.);
   }
   gl_FragColor=vec4(col,1.);return;
 }
 if(zone>7.5){
   // Obsidian orbit. Warped dust lanes in front of the accretion ring.
   vec2 v=vec2(sin(a-.064),e-.224);
   float n=texture2D(noiseMap,vec2(.31831*a+.13,e*.78+.45)).r;
   float w=texture2D(noiseMap,vec2(.95493*a,e*1.372+n*.26)).g;
   float fog=exp(-abs(e-.22+.149*sin(a*4.3)+.12*w)*3.8);
   col=vec3(.016,.012,.087)+fog*pow(n+.4*w,2.)*mix(vec3(.068,.02,.26),vec3(.62,.044,.459),w);
   col+=vec3(.45,.55,1.)*(stars*1.65+starlight(uv+34.,211.));
   float r=length(v),theta=atan(v.y,v.x);
   float lens=exp(-abs(r-.128)*32.);
   float dust=.44+.56*texture2D(noiseMap,vec2(.31831*theta-clock*.021,r*6.7)).r;
   col+=vec3(.635,.248,1.)*lens*dust*1.57;
   col+=vec3(.97,.89,1.)*exp(-abs(r-.122)*343.);
   col*=smoothstep(.111,.126,r);
   v=mat2(.979,.207,-.207,.979)*v;
   float rad=length(v*vec2(.73,4.72));
   float disc=(.13+.97*exp(-abs(rad-.176)*13.))*exp(-abs(v.y)*14.);
   disc*=smoothstep(.062,.139,rad)*(1.-smoothstep(.31,.4,rad));
   col+=vec3(1.,.39,.65)*disc*(.41+.91*dust)*(1.-step(.002,v.y)*step(r,.126));
   col+=vec3(.28,.82,1.)*exp(-abs(length(v*vec2(.56,3.07))-.19)*176.)*step(.127,r);
   gl_FragColor=vec4(mix(col,haze*.4,smoothstep(.03,.41,-e)),1.);return;
 }
 if(zone>6.5){
   col+=vec3(.115,.172,.57)*exp(-abs(e-.225)*5.6);
   col+=mix(vec3(.41,.09,.29),vec3(.032,.19,.49),aurora)*clouds.g;
 }
 float angle=zone>6.5?-.335:zone>4.5?-.047:zone>3.5?-.314:zone<.5?-.034:zone<1.5?.43:zone<2.5?-.74:-.12;
 float adj=smoothstep(1.71,2.08,size.x/size.y);
 vec2 center=mix(vec2(angle,zone>4.5?.205:zone>3.5?.233:zone>2.5?.282:.268),vec2(-.053,.101-adj*.025),garage);
 vec2 p=(uv-center)/mix(zone>4.5?.097:zone>3.5?.123:.17,.072,garage);
 p.x*=cos(center.y);
 float radius=length(p);
 vec3 lunar=zone>3.5?vec3(1.,.84,.53):zone<.5?vec3(.86,.72,1.):zone<1.5?vec3(1.,.72,.24):vec3(.37,.82,1.);
 col+=lunar*.21*exp(-max(0.,radius-1.)*1.21);
 if(radius<1.012){
    float z=sqrt(max(0.,1.-radius*radius));
    vec3 n=vec3(p,z);
    vec2 m=vec2(p.x*.9+.1*z,p.y*.92-z*.08);
    float f=texture2D(noiseMap,m*.357).r*.57+texture2D(noiseMap,m*.78).r*.28+texture2D(noiseMap,m*2.12).r*.15;
    float phase=smoothstep(-.46,.52,dot(n,normalize(vec3(-.78,.7,.24)))+.21*(f-.52));
    vec3 planet=mix(mix(twilight,skyTone,.34),lunar,phase)*(.8+.36*f);
    planet+=lunar*pow(1.-z,2.)*.63;
    if(zone>.5&&zone<1.5)planet=mix(lowTone,vec3(1.,1.,.55),smoothstep(-.6,.68,p.y));
    if(zone>3.5)planet=mix(vec3(1.,.42,.21),vec3(1.,1.,.84),smoothstep(-1.,.55,p.y));
    col=mix(col,planet,1.-smoothstep(.988,1.01,radius));
 }
 col+=vec3(.83,.75,1.)*.3*exp(-abs(radius-1.)*56.);
 vec2 ring=mat2(.957,.29,-.29,.957)*p;
 float r=length(ring*vec2(.51,2.75));
 if((zone<3.5||zone>4.5)&&(radius>=.997||ring.y<0.)){
   col+=lunar*.42*exp(-abs(r-1.)*41.)+cool*.58*exp(-abs(r-.88)*157.)+vec3(.47)*exp(-abs(r-1.11)*190.);
 }
 vec2 street=vec2(.5+a*.477465+.015*garage+zone*.247,(elev*1.394+.203));
 if(zone>1.5)street.y+=.096;
 vec4 buildings=texture2D(skyline,street);
 vec3 rgb=buildings.rgb;
 if(zone>.5&&zone<1.5)rgb=vec3(rgb.b*.96,rgb.g*.52+rgb.r*.33,rgb.r*.26+rgb.b*.31);
 if(zone>1.5)rgb=vec3(.36*rgb.r+.18*rgb.g,.65*rgb.b+.31*rgb.g,rgb.b+.14*rgb.r);
 if(zone>2.5&&zone<3.5){
    buildings=texture2D(peaks,vec2(.5+a/6.2831853,(e*2.23+.409)/1.14));
    rgb=buildings.rgb*.81;
 }
 if(zone>3.5&&zone<5.5){
    float v=zone<4.5?.312:.28;
    float y=clamp(v+e*(zone<4.5?1.89:1.49),.006,.993);
    buildings=texture2D(peaks,vec2(.5+a/6.2831853,.5*y+(zone<4.5?.5:0.)));
    rgb=buildings.rgb*(zone<4.5?1.23:1.16);
    if(zone<4.5)rgb+=vec3(.49,.16,.092)*exp(-abs(e-.109)*9.);
 }
 rgb=mix(rgb,haze,.15+.16*garage);
 col=mix(col,rgb,buildings.a);
 col=pow(max(col*.873,vec3(.0)),vec3(1.11,1.06,1.07));
 col=mix(col,haze*.36,smoothstep(.08,.41,-e));
 gl_FragColor=vec4(col,1.);
}`
export function makeSky(u){
  const mat=new T.ShaderMaterial({vertexShader:skyVertex,fragmentShader:skyFrag,uniforms:u,depthWrite:false,side:T.BackSide})
  const box=new T.Mesh(new T.BoxGeometry(2,2,2),mat)
  box.frustumCulled=false;box.renderOrder=500
  return box
}
export class Probe {
  constructor(u,size=512){
    this.u=u
    this.target=new T.WebGLCubeRenderTarget(size,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
    this.camera=new T.CubeCamera(.21,750,this.target)
  }
  take(renderer,scene,x=0,y=.96,z=0){
    this.u.environment.value=null
    this.camera.position.set(x,y,z)
    this.camera.update(renderer,scene)
    this.u.environment.value=this.target.texture
  }
}
