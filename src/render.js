import * as T from 'three'
import {uniform} from './geo.js'
import {clamp} from './util.js'

const vert=`
varying vec2 at;
void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}`
const glow=`
varying vec2 at;
uniform sampler2D image;
uniform vec2 stepUV;
uniform float cut;
void main(){
 vec3 a=texture2D(image,at+stepUV).rgb;
 vec3 b=texture2D(image,at-stepUV).rgb;
 vec3 c=texture2D(image,at+stepUV*vec2(1.,-1.)).rgb;
 vec3 d=texture2D(image,at-stepUV*vec2(1.,-1.)).rgb;
 vec3 x=(a+b+c+d)*.25;
 if(cut>.5){
   x=(a*a*a+b*b*b+c*c*c+d*d*d)*.25;
   x*=smoothstep(.065,.62,max(max(x.r,x.g),x.b));
 }
 gl_FragColor=vec4(x,1.);
}`
const composite=`
varying vec2 at;
uniform sampler2D image,local,wide,big;
uniform float power,boost,flash,damage,clock,detail;
uniform vec2 px;
void main(){
 vec2 p=at-.5;
 float radius=dot(p,p);
 vec3 col=texture2D(image,at).rgb;
 // A bounded four-tap detail pass preserves decals without light contours.
 if(detail>0.){
   vec3 nb=texture2D(image,at+vec2(px.x,0.)).rgb+texture2D(image,at-vec2(px.x,0.)).rgb;
   nb+=texture2D(image,at+vec2(0.,px.y)).rgb+texture2D(image,at-vec2(0.,px.y)).rgb;
   vec3 contrast=col-.25*nb;
   float gain=detail*(1.-smoothstep(.14,.53,length(contrast)));
   col+=clamp(gain*contrast,vec3(-.029),vec3(.046));
 }
 if(boost>.01){
   float k=boost*radius;
   col.b+=.248*k;
   col.g+=.105*k;
   vec2 v=p*vec2(1.,.79);
   float angle=atan(v.y,v.x);
   float sector=floor(angle*78.);
   float jitter=fract(sin(sector*127.1)*4124.07);
   float seed=fract(angle*78.);
   float beam=1.-smoothstep(.0,.18,abs(seed-.5));
   float dash=smoothstep(.28,.92,fract(length(v)*3.66-clock*(1.66+3.11*jitter)+jitter*8.3));
   float gate=smoothstep(.247,.486,length(v))*step(.71,jitter);
   col+=vec3(.63,.92,1.)*gate*beam*dash*.58*boost;
 }
 vec3 glow=texture2D(local,at).rgb*.35+texture2D(wide,at).rgb*.346+texture2D(big,at).rgb*.33;
 col=col+glow*power*(1.-.53*col);
 col=(col-.21)*1.046+.213;
 col+=flash*vec3(.37,.75,1.)+damage*radius*vec3(.94,.09,.115);
 col*=1.-.72*radius*radius;
 gl_FragColor=vec4(col,1.);
}`

function target(depth=false){
 return new T.WebGLRenderTarget(2,2,{depthBuffer:depth,stencilBuffer:false})
}
function screenMaterial(frag,uniforms){
 return new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms,depthTest:false,depthWrite:false})
}
export class Pipeline{
  constructor(canvas,context=undefined){
    this.r=new T.WebGLRenderer({canvas,context,antialias:false,alpha:false,powerPreference:'high-performance',stencil:false,preserveDrawingBuffer:false})
    this.r.setClearColor(0x060719)
    this.r.info.autoReset=false
    // Keep WebKit's composited WebGL layer alive when changing render quality.
    // Only the offscreen render targets are resized after the first paint.
    this.stableSurface=/AppleWebKit/i.test(navigator.userAgent)&&(!/Chrome\//.test(navigator.userAgent)||/iPhone|iPad|iPod/.test(navigator.userAgent))
    this.presented=false
    this.keepOrientation=this.stableSurface&&(matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0)
    this.frame=target(true);this.a=target();this.b=target();this.c=target();this.d=target()
    this.reflection=target(true)
    this.ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
    this.flipCam=new T.PerspectiveCamera()
    this.blur=screenMaterial(glow,{image:uniform(null),stepUV:uniform(new T.Vector2()),cut:uniform(0)})
    this.end=screenMaterial(composite,{image:uniform(this.frame.texture),local:uniform(this.b.texture),wide:uniform(this.c.texture),big:uniform(this.d.texture),power:uniform(.65),px:uniform(new T.Vector2()),detail:uniform(.24),clock:uniform(0),boost:uniform(0),damage:uniform(0),flash:uniform(0)})
    if(this.keepOrientation){
       this.end.uniforms.rotateSurface=uniform(0)
       this.end.vertexShader=`
          varying vec2 at;
          uniform float rotateSurface;
          void main(){
             at=mix(uv,vec2(uv.y,1.-uv.x),rotateSurface);
             gl_Position=vec4(position.xy,0.,1.);
          }`
    }
    this.screen=new T.Mesh(new T.PlaneGeometry(2,2),this.blur)
    this.screen.frustumCulled=false
    this.quality=1
  }
  resize(w,h,pixel=1,quality=1,menu=false){
    this.quality=quality
    const W=this.w=Math.max(2,Math.round(w*pixel)),H=this.h=Math.max(2,Math.round(h*pixel))
    const cap=this.r.capabilities
    let samples=cap.isWebGL2&&quality>=2?Math.min(4,cap.maxSamples):0
    this.end.uniforms.px.value.set(1/W,1/H)
    this.end.uniforms.detail.value=quality>=2?.24:quality===1?.33:.225
    if(this.frame.samples!==samples){this.frame.dispose();this.frame.samples=samples}
    if(this.keepOrientation){
      // Keep WebKit's final color buffer at phone resolution. When the phone
      // rotates, swap the UV axes and rotate the compositor layer back. This
      // avoids both invalidating its backing store and a wasteful square pass.
      if(!this.presented){
         const native=Math.min(devicePixelRatio||1,3,Math.sqrt(3060000/(w*h)),2688/Math.max(w,h))
         this.r.setSize(Math.max(2,Math.round(w*native)),Math.max(2,Math.round(h*native)),false)
         this.firstWide=w>h
      }
      const flip=this.firstWide!==(w>h),style=this.r.domElement.style
      this.end.uniforms.rotateSurface.value=Number(flip)
      style.width=flip?h+'px':'100%'
      style.height=flip?w+'px':'100%'
      style.transformOrigin='0 0'
      style.transform=flip?'translateX('+w+'px) rotate(90deg)':'none'
    }else if(!this.presented&&this.stableSurface){
      this.r.setSize(W,H,false)
    }else if(!this.stableSurface&&(this.r.domElement.width!==W||this.r.domElement.height!==H)){
      this.r.setSize(W,H,false)
    }
    this.presented=true
    this.frame.setSize(W,H)
    for(let [t,n] of [[this.a,quality>=2?2:3],[this.b,4],[this.c,8],[this.d,16],[this.reflection,menu?(quality>1?1.32:2.15):8]])t.setSize(Math.max(2,Math.round(W/n)),Math.max(2,Math.round(H/n)))
  }
  mirror(scene,cam,floor){
    const r=this.r,v=this.flipCam
    v.copy(cam)
    // Mirroring the framebuffer vertically also mirrors the principal point.
    if(cam.view?.enabled){
       const a=cam.view
       v.setViewOffset(a.fullWidth,a.fullHeight,a.offsetX,-a.offsetY,a.width,a.height)
    }
    v.position.y*=-1
    v.rotation.x*=-1
    v.rotation.z*=-1
    floor.visible=false
    r.setRenderTarget(this.reflection);r.render(scene,v)
    floor.visible=true
    r.setRenderTarget(null)
  }
  draw(scene,cam,boost=0,damage=0,flash=0,power=.67,time=performance.now()*.001){
    const {r,screen,ortho,frame,a,b,c,d}=this
    r.info.reset()
    r.setRenderTarget(frame); r.render(scene,cam)
    const pass=(from,to,w,cut=0)=>{
      let u=this.blur.uniforms
      u.image.value=from.texture; u.cut.value=cut
      u.stepUV.value.set(w/from.width,w/from.height)
      r.setRenderTarget(to);r.render(screen,ortho)
    }
    screen.material=this.blur
    pass(frame,a,.82,1);pass(a,b,1.12);pass(b,c,1.86);pass(c,d,1.78)
    screen.material=this.end
    const u=this.end.uniforms
    u.clock.value=time;u.power.value=power;u.boost.value=boost;u.flash.value=flash;u.damage.value=damage
    r.setRenderTarget(null);r.render(screen,ortho)
  }
}
