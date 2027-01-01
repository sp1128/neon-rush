import {spriteCamera} from '../src/stills.js'
import * as T from 'three'
import {Pipeline} from '../src/render.js'
import {Garage} from '../src/garage.js'
import {Vehicle} from '../src/car.js'
import {uniforms,prepareScenery,makeSky,setZone,Probe} from '../src/sky.js'
import {PI} from '../src/util.js'
async function bake(){
 await Promise.all([document.fonts.load('900 55px Han','极夜竞速'),document.fonts.load('900 50px Dash'),document.fonts.load('800 50px Tech')])
 const u=await uniforms()
 const pipe=new Pipeline(document.querySelector('canvas')),p=pipe.r,probe=new Probe(u)
 const g=new Garage(u,pipe,probe,0,6)
 pipe.resize(1640,936,1,2,true);u.size.value.set(1640,936)
 g.resize(1640,936);g.light()
 window.backdrop=()=>{
    g.car.visible=false
    g.draw(.57,0);g.points.visible=false
    pipe.draw(g.scene,g.cam,0,0,0,.58)
    return p.domElement.toDataURL()
 }
 let bg=new T.Scene(),sky=makeSky(u);bg.add(sky)
 const cityCam=new T.PerspectiveCamera(63,2.22,.08,500)
 cityCam.lookAt(0,.198,-1)
 window.backSky=async i=>{
    await prepareScenery(u,i)
    setZone(u,i,false)
    p.setSize(1616,728,false);p.render(bg,cityCam)
    return p.domElement.toDataURL()
 }
 const scene=new T.Scene()
 const renderer=p
 renderer.setClearColor(0x000000,0)
 let car
 const w=1680,h=840
 const frame=new T.WebGLRenderTarget(w,h,{samples:4})
 const cam=new T.PerspectiveCamera(34,2,.14,186)
 let cvs=document.createElement('canvas'),ctx=cvs.getContext('2d',{willReadFrequently:true})
 cvs.width=w;cvs.height=h
 const u8=new Uint8Array(w*h*4)
 const buffer=ctx.createImageData(w,h)
 window.capture=(index,angle,mode,black)=>{
    setZone(u,0,true)
    if(!car||car.type!==index){
       if(car)car.dispose()
       car=new Vehicle(index,6,u)
       car.shadow.visible=false
       scene.add(car)
    }
    const extra=!mode&&angle>=8
    const {yaw,distance,height,target,span:fh}=spriteCamera(mode,angle)
    cam.position.set(0,height,distance)
    cam.rotation.set(-Math.atan2(height-target,distance),0,0)
    cam.fov=360/PI*Math.atan(fh/(distance*2))
    cam.updateProjectionMatrix()
    car.rotation.y=yaw
    const deploy=mode?angle>=4:angle===9||angle===10
    car.animate(0,0,mode?0:-.196,0,extra&&angle===11?1:0,0,1,deploy?1:0)
    car.material.uniforms.paint.value.setScalar(black?0:.93)
    car.material.uniforms.trim.value.set(.13,.957,1)
    renderer.setRenderTarget(frame)
    renderer.render(scene,cam)
    renderer.readRenderTargetPixels(frame,0,0,w,h,u8)
    renderer.setRenderTarget(null)
    for(let i=0;i<h;i++)buffer.data.set(u8.subarray(i*w*4,(i+1)*w*4),(h-1-i)*w*4)
    ctx.putImageData(buffer,0,0)
    return cvs.toDataURL()
 }
 window.ready=1
}
bake()
