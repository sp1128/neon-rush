import deployed from '../assets/deploy.webp'
import {machines,axleZ,exhaustZ} from './lineup.js'
import {projectSprite} from './stills.js'
import show0 from '../assets/showroom0.webp'
import show1 from '../assets/showroom1.webp'
import show2 from '../assets/showroom2.webp'
import show3 from '../assets/showroom3.webp'
import show4 from '../assets/showroom4.webp'
import show5 from '../assets/showroom5.webp'
import sky6 from '../assets/sky6.webp'
import sky7 from '../assets/sky7.webp'
import sky8 from '../assets/sky8.webp'
import racers from '../assets/racers.webp'
import garage from '../assets/hangar.webp'
import sky0 from '../assets/sky0.webp'
import sky1 from '../assets/sky1.webp'
import sky2 from '../assets/sky2.webp'
import sky3 from '../assets/sky3.webp'
import sky4 from '../assets/sky4.webp'
import sky5 from '../assets/sky5.webp'
import leaves from '../assets/maples.webp'
import {clamp,TAU,PI,canvas2d,mod,color,lerp,rand,damp,smooth} from './util.js'
import {paints,tracks} from './catalog.js'
import {barrierAt} from './itinerary.js'
import {place} from './course.js'
// Canvas renderer for browsers that cannot create an accelerated graphics context.
// The same courses and simulation drive both render paths.
const rgb=n=>'#'+n.toString(16).padStart(6,'0')
const gradient=(obj,cols)=>{cols.forEach((s,i)=>obj.addColorStop(i/(cols.length-1),s));return obj}
const load=src=>new Promise((resolve,reject)=>{let i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=src})
const cache=new Map()
const showroom=[show0,show1,show2,show3,show4,show5],skies=[sky0,sky1,sky2,sky3,sky4,sky5,sky6,sky7,sky8]
let cars,hangar,sky,maples,loadedModel,currentZone=-1
const ads=["星港","光年","霓虹","电能","雷霆","疾速","极夜","超频"]
function sprite(mode,type,paint,frame){
 const key=[mode,type,paint,frame].join('/')
 if(cache.has(key))return cache.get(key)
 const w=mode?384:712,h=w/2
 const id=(mode?type*4:0)+frame
 let y=Math.floor(id/4)*h*2,x=(id%4)*w
 const ctx=canvas2d(w,h)
 const img=cars[mode]
 ctx.drawImage(img,x,y,w,h,0,0,w,h)
 if(paint!==6){
   let buffer=canvas2d(w,h)
   buffer.drawImage(img,x,y+h,w,h,0,0,w,h)
   buffer.globalCompositeOperation='multiply'
   buffer.fillStyle=rgb(paints[paint].hex)
   buffer.fillRect(0,0,w,h)
   ctx.globalCompositeOperation='lighter'
   ctx.drawImage(buffer.canvas,0,0)
   ctx.globalCompositeOperation='destination-in'
   ctx.drawImage(img,x,y,w,h,0,0,w,h)
   buffer.canvas.width=buffer.canvas.height=0
 }
 if(cache.size>=26){
    const first=cache.keys().next().value
    const prev=cache.get(first)
    prev.width=prev.height=0
    cache.delete(first)
 }
 cache.set(key,ctx.canvas)
 return ctx.canvas
}
function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function glow(c,x,y,w,h,col){
 c.save();c.translate(x,y);c.scale(w,h)
 let g=c.createRadialGradient(0,0,0,0,0,1)
 g.addColorStop(0,col+'ba');g.addColorStop(.47,col+'57');g.addColorStop(1,col+'00')
 rect(c,-1,-1,2,2,g);c.restore()
}
// Precompute a soft, ridged jet once per vehicle. The low-power renderer
// only scales and rotates this small surface to the projected nozzle axis.
const flares=[]
function jetSprite(type){
   if(flares[type])return flares[type]
   const w=176,h=72,c=canvas2d(w,h),data=c.createImageData(w,h)
   const {ion,beam,tip}=machines[type],hot=color(tip),edge=color(beam),base=color(ion)
   for(let x=0;x<w;x++){
      const t=x/(w-1),wave=Math.sin(t*31-.4)
      const b=.57*(1-.795*t)*(1+.087*wave)
      const fall=(1-smooth(.34,1,t))*smooth(0,.075,t)
      for(let y=0;y<h;y++){
         const u=(y+.5)*2/h-1
         const q=(u+.029*t*wave)/b
         const iris=Math.exp(-q*q*(7-2*wave))
         const mid=Math.exp(-q*q*1.9)
         const glow=Math.exp(-u*u*4.6)
         const core=iris*(.57+.29*(1-Math.abs(wave)))
         const i=(y*w+x)*4
         for(let k=0;k<3;k++){
            const intensity=hot[k]*core+base[k]*mid*.63+edge[k]*glow*.29
            data.data[i+k]=255*intensity
         }
         data.data[i+3]=255*fall*(.65+.26*mid)*smooth(1,.77,Math.abs(u))
      }
   }
   c.putImageData(data,0,0)
   flares[type]=c.canvas
   return c.canvas
}
function highlights(c,project,type,frame,power,brake,clock,game){
   const spec=machines[type],rear=game||[2,3,4,8,9,10,11].includes(frame)
   const ion=rgb(spec.ion)
   for(const s of [-1,1]){
      const [x,y,z]=rear?spec.rear:spec.head
      let [ox,oy,k]=project(s*x,y,z)
      if(!rear){
         if(frame===1||frame===5)continue
         glow(c,ox,oy,k*.349,k*.169,rgb(spec.tip))
         glow(c,ox,oy,k*.703,k*.041,rgb(spec.beam))
         continue
      }
      if(frame===8&&!game)continue
      glow(c,ox,oy,k*(brake?.608:.372),k*(brake?.235:.137),rgb(spec.tail))
      if(brake)glow(c,ox,oy,k*.503,k*.064,'#ff6645')
      if(power<=.05)continue
      for(const [width,h,r] of spec.drive){
         const z=exhaustZ(width)
         const [x0,y0,size]=project(s*width,h,z)
         const len=(game?1.474:.917)*power*(.479+3.51*r)*(1+.064*Math.sin(clock*32+s*width))
         const [x1,y1]=project(s*(width+.028),h+.029*len,z+len)
         c.save()
         c.globalCompositeOperation='lighter'
         c.translate(x0,y0);c.rotate(Math.atan2(y1-y0,x1-x0))
         const l=Math.hypot(x1-x0,y1-y0),radius=r*size
         const spread=radius*(type===4?1.282:1.554)
         const intensity=c.globalAlpha*clamp(power*1.24)
         c.globalAlpha=intensity*.54
         glow(c,0,0,radius*2.12,radius*1.836,ion)
         c.globalAlpha=intensity
         c.drawImage(jetSprite(type),-radius*.215,-spread,l+radius*.215,spread*2)
         c.restore()
      }
   }
}
function liteFrame(g,frame,w,h){
 const {shot:f,type}=g
 const rear=f.test==='power',brake=f.test==='brake'
 const shot=f.part
 if(shot===0){
    if(f.test)frame=rear?9:11
    const cw=Math.min(w*1.067,h*1.874)*f.scale,ch=cw*.5
    const offX=[-.062,-.013,.034,.022,-.034,.014,.046,.03,0,.062,.059,.061][frame]
    return {frame,cw,ch,cx:w*.5-offX*cw,cy:h*.453-.033*ch}
 }
 frame=[0,7,1,8,brake?11:rear?9:2,rear?10:brake?11:3][shot]
 const [X,Y,Z,spanX,spanY]=[
   [],[0,.487,-1.95,3.16,2.01],[-1.102,.457,axleZ[type][0],2.413,1.767],
   [0,1.163,1.091,2.412,2.412],[0,machines[type].wing[3]+(rear?.327:.157),1.961,3.967,2.127],[0,.421,2.354,3.28,1.791]
 ][shot]
 const [tx,ty,k]=projectSprite(false,frame,0,0,1)(X,Y,Z)
 const cw=Math.min(w/spanX,h/spanY)/k*f.scale
 return {frame,cw,ch:cw*.5,cx:w*.5-tx*cw,cy:h*.451-ty*cw}
}
function quad(c,t,r,b,l,col){
 c.beginPath();c.moveTo(t[0],t[1]);c.lineTo(r[0],r[1]);c.lineTo(b[0],b[1]);c.lineTo(l[0],l[1]);c.closePath()
 c.fillStyle=col;c.fill()
}
function stroke(c,a,b,color,width){
 c.strokeStyle=color;c.lineWidth=Math.max(.35,width)
 c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()
}
export async function newFallback(canvas,type=0){
 // Decode just one car in the garage. The remaining assets stay compressed.
 const [menu,garageBG]=await Promise.all([load(showroom[type]),load(garage)])
 cars=[menu,null];hangar=garageBG;loadedModel=type
 const ctx=canvas.getContext('2d',{alpha:false})
 return {
   lite:true,w:1,h:1,ctx,
   async prepare(track,series){
     const ids=series||[track],panos=new Map()
     const [,bodies,trees,active]=await Promise.all([
        Promise.all(ids.map(async i=>panos.set(i,i===currentZone?sky:await load(skies[i])))),
        cars[1]||load(racers),ids.includes(4)?maples||load(leaves):null,cars[2]||load(deployed)
     ])
     this.panos=panos
     sky=panos.get(track);cars[1]=bodies;cars[2]=active;maples=trees;currentZone=track
   },
   resize(w,h,pixel,quality,menu){
     const ratio=Math.min(pixel,Math.sqrt((menu?3150000:2390000)/(w*h)))
     this.w=canvas.width=Math.max(2,Math.round(w*ratio))
     this.h=canvas.height=Math.max(2,Math.round(h*ratio))
     this.ctx.imageSmoothingQuality='high'
   }
 }
}
export class LiteGarage{
 constructor(u,pipe,probe,type,paint){
   this.pipe=pipe
   this.type=type;this.paint=paint;this.target=type;this.angle=this.offset=0
   this.car={recolor:p=>this.paint=p}
 }
 select(type,paint){
   this.target=type;this.paint=paint
   if(loadedModel===type){this.type=type;return}
   return load(showroom[type]).then(img=>{
      if(this.target!==type)return
      cars[0]=img
      this.type=loadedModel=type
   })
 }
 resize(){}
 light(){}
 draw(t){
   let {ctx:c,w,h}=this.pipe
   let a=w/h,tall=a<1.07
   let frame=mod(Math.round(-this.angle*4/PI),8)
   let cw=tall?Math.min(w*1.051,h*.887):Math.min(w*.706,h*1.482),ch=cw*.5
   let cx=w*(tall?.50:.614)-[-.06,-.013,.036,.027,-.036,.013,.046,.024][frame]*cw
   let cy=h*(tall?.449:.527)
   let H=tall?Math.min(w*1.25,h):h,W=H*1.75,X=tall?w*.5-W*.604:(w-W)*.5,Y=cy-H*.535
   const bg=gradient(c.createLinearGradient(0,0,0,h),['#060720','#171440','#070a1d'])
   rect(c,0,0,w,h,bg)
   if(!tall&&a>1.75){W=w;X=0}
   c.drawImage(hangar,X,Y,W,H)
   if(tall){
      rect(c,0,Y,w,H*.156,gradient(c.createLinearGradient(0,Y,0,Y+H*.156),['#090b28','#090b2800']))
      rect(c,0,Y+H*.69,w,H*.31,gradient(c.createLinearGradient(0,Y+H*.69,0,Y+H),['#0a0d2400','#070a1d']))
   }
   if(this.shot)({cw,ch,cx,cy,frame}=liteFrame(this,frame,w,h))
   const image=sprite(0,this.type,this.paint,frame)
   const floor=cy+ch*[.363,.267,.364,.387,.375,.269,.364,.393,.446,.419,.405,.411][frame]
   c.save()
   c.globalAlpha=.27;c.translate(cx+cw*.02,floor)
   c.scale(1,-.52)
   c.drawImage(image,-cw*.5,cy-ch*.5-floor,cw,ch)
   c.restore()
   glow(c,cx,floor,cw*.48,ch*.19,rgb(machines[this.type].ion))
   glow(c,cx,floor-ch*.031,cw*.45,ch*.24,'#000016')
   c.drawImage(image,cx-cw*.5,cy-ch*.5,cw,ch)
   highlights(c,projectSprite(false,frame,cx,cy,cw),this.type,frame,this.previewPower||0,this.previewBrake||0,t,false)
 }
}
const schemes=[
 ['#ff238b','#15ebff','#522c95','#ffeb3f','#141636'],
 ['#ff1748','#ffb52b','#8e2f66','#11ffff','#251228'],
 ['#9b57ff','#04fff6','#163674','#ffee58','#0b1536'],
 ['#ff395f','#4bffcf','#2f5681','#ffff80','#101d38'],
 ['#ff4332','#ffb943','#6f395c','#ffc258','#2a1830'],
 ['#ff4975','#4dfff5','#2992b7','#fffa81','#083062'],
 ['#ff6f29','#ffdb69','#c45643','#ffe67d','#35122e'],
 ['#ff1993','#1eefff','#362794','#fff848','#0e1345'],
 ['#fd4ac2','#ad8eff','#432068','#9effff','#170d38']
]
export class LiteRace{
 constructor(u,pipe,probe,race){
    this.pipe=pipe;this.reset(race)
    this.world={index:race.road.index,surface:{signals:{}},dispose(){}}
    this.far=0;this.strength=1
 }
 reset(race){
    this.race=race;this.clock=0;this.shake=0
    this.z=schemes[race.road.index]
    this.map=race.road
    let r=rand(139)
    this.towers=Array.from({length:41},(_,i)=>({v:r(),k:r(),s:r(),height:6+r()*29}))
 }
 resize(){}
 light(){}
 dispose(){}
 frame(dt,intro=0,finish=0){
   this.clock+=dt
   const {w,h,ctx:c}=this.pipe, p=this.race.p
   const sector=this.race.series?this.map.stage(p.s):null
   const road=sector?.road||this.map,z=schemes[road.index]
   const station=p.s-(sector?.start||0)
   const join=sector?.n&&station<road.length*.5?0:sector&&sector.end<this.map.length&&station>=road.length*.5?road.length:null
   if(road.index!==currentZone){sky=this.pipe.panos.get(road.index);currentZone=road.index}
   this.world.index=road.index
   const mountain=road.index===4,sea=road.index===5
   const tall=w/h<1.06
   const focal=Math.min(h*(.945-.117*p.boost*this.strength),w*(tall?1.32:.731))
   const racing=this.touch&&this.far!==2,far=this.far===1
   const depth=(tall?9.3:7.92)+far*1.79+(racing?(tall?3.55:2.52):0)
   const camY=(tall?3.24:2.91)+far*.97+(racing?(tall?1.54:1.43):0)
   const point=road.at(station)
   const y0=h*(racing?(tall?.449:.336):(tall?.47:.402))+intro*h*.03
   const x0=w*.5
   const bgH=tall?h*.72:h*.865,bgW=Math.max(w*1.33,bgH*2.226)
   const angle=Math.atan2(point.f[0],-point.f[2])
   rect(c,0,0,w,h,z[4])
   c.drawImage(sky,(w-bgW)*.5-.129*w*Math.sin(angle),y0-.682*bgH,bgW,bgH)
   rect(c,0,y0,w,h-y0,gradient(c.createLinearGradient(0,y0,0,h),[z[2],z[4],'#090e29']))
   const delta=3.23,base=Math.floor(station/delta)-Math.floor(depth/delta)
   const camX=p.x-p.angle*2.33-p.slip*.91
   const eyeY=camY+p.air*.54
   const project=(d)=>{
      const f=road.at(d),distance=Math.max(.08,d-station+depth)
      const dx=f.p[0]-point.p[0],dz=f.p[2]-point.p[2]
      let off=clamp((dx*point.right[0]+dz*point.right[2])*.86,-distance*1.02,distance*1.02)
      let curve=clamp((f.p[1]-point.p[1]-(d-station)*point.f[1])*.63,-distance*.158,distance*.14)
      let k=focal/distance
      const X=x0+(off-camX)*k,Y=y0+(eyeY-curve)*k
      const fn=(x,y=0)=>[X+x*k,Y-y*k]
      fn.k=k;fn.x=X;fn.y=Y;fn.w=f.w;return fn
   }
   const tunnel=this.map.tunnel(p.s)
   if(tunnel>.001){
      if(sea||mountain){
         c.save();c.globalAlpha=tunnel
         const cols=sea?['#259ccd','#14e2ef','#124fa2','#180e40']:['#180d28','#643240','#432549','#2a203a']
         rect(c,0,0,w,y0,gradient(c.createLinearGradient(0,0,0,y0),cols))
         c.restore()
      }else rect(c,0,0,w,y0,z[4]+Math.round(208*tunnel).toString(16).padStart(2,'0'))
   }
   if(road.index===7&&tunnel<.4){
      const line=h*.158,position=mod(this.clock*235,w*1.7)-w*.58
      rect(c,0,line,w,9,'#17144a')
      rect(c,0,line+7,w,2,'#43faff')
      for(let i=0;i<5;i++){
          const left=position+i*101
          rect(c,left,line-21,99,20,'#98c4ef')
          for(let j=0;j<7;j++)rect(c,left+3+j*14,line-17,11,9,'#101739')
          rect(c,left,line-6,99,3,'#ff2187')
      }
   }
   const cars=[...(this.race.peers||this.race.bots),...(this.race.ghost&&!this.race.ghost.hidden?[this.race.ghost]:[])]
   const stream=cars.map(a=>({a,d:sector?a.s-p.s:mod(a.s-station+road.length*.5,road.length)-road.length*.5})).filter(b=>!b.a.hidden&&b.a.s<this.race.goal+73&&b.d>-2.52&&b.d<210&&!((b.a.id<0||this.race.mode===3)&&Math.abs(b.d)<3.3&&Math.abs(b.a.x-p.x)<2.3))
   stream.push({a:p,d:0});stream.sort((a,b)=>b.d-a.d)
   const proj=[]
   for(let i=0;i<=68;i++)proj.push(project((base+i)*delta))
   for(let j=67;j>=0;j--){
      const index=base+j,d=index*delta,at=proj[j],n=proj[j+1],k=at.k
      if(d+delta<station-depth+.28)continue
      const Y=at.y,X=at.x,W=at.w,V=n.w,near=d-station<89,turn=road.curve(d+9)
      if(j%4===mod(-base,4)&&j>3&&!road.inside('tunnels',d)){
        for(let s of [-1,1]){
           let info=this.towers[mod(index+(s>0?2:19),41)]
           let x=X+s*k*(W+7+info.s*13),bh=k*info.height,bw=k*(3.8+info.k*6.4)
           if(x+bw<0||x-bw>w)continue
           let col=s<0?z[0]:z[1]
           if(mountain&&!road.inside('city',d)&&!road.inside('bridges',d)){
              const tile=mod(index/4+Math.floor(4*info.k),4)|0
              let treeH=k*(10.71+info.s*11.4)
              const tx=X+s*k*(W+5.69+info.k*6.2)
              if(d>15&&!road.inside('tunnels',d))c.drawImage(maples,(tile%2)*512,Math.floor(tile/2)*512,512,512,tx-treeH*.5,Y-treeH+1.58*k,treeH,treeH)
              continue
           }
           if(sea&&!road.inside('city',d)){
              const h0=8.2+info.s*7.1
              if(index%28===0){
                 const head=Y-k*h0
                 for(let a=0;a<5;a++)rect(c,x-1.91*k,Y-(a+1)*k*h0/5,3.81*k,k*h0/5+1,a%2?'#f84b32':'#eafff7')
                 rect(c,x-2.36*k,head,4.71*k,.7*k,'#153254')
                 rect(c,x-1.47*k,head-2.27*k,2.96*k,2.29*k,'#ffdd8d')
                 glow(c,x,head-1.2*k,k*3,k*2,'#ffe671')
                 rect(c,x-2.03*k,head-2.91*k,k*4,.67*k,'#ff6249')
              }else if(index%8===0){
                 const low=at(s*(W+3.4),-1.5),P=at(s*(W+3.06),h0)
                 stroke(c,low,P,'#492847',k*.47)
                 for(let i=0;i<8;i++){
                    const a=TAU*i/8+.27
                    const tx=P[0]+Math.cos(a)*k*4.86,ty=P[1]+Math.sin(a)*k*2.42
                    quad(c,P,[tx,ty],[tx+.632*k,ty+.82*k],[P[0],P[1]+.23*k],i%2?'#0dc498':'#156871')
                 }
              }
              continue
           }
           if(road.index===6&&!road.inside('city',d)){
              for(let m=0;m<5;m++){
                 let a=bw*(1-.087*m),v=Y-bh*.25*m
                 quad(c,[x-a,v],[x+a,v],[x+a*.92,v-bh*.25],[x-a*.92,v-bh*.25],['#622845','#954441','#743549','#b45845','#e3824d'][m])
                 rect(c,x-a*.87,v-bh*.25,a*1.75,.44*k,'#ffba57')
              }
              continue
           }
           if(road.index===8){
              const yy=Y-(11+6*Math.sin(this.clock+index)) * k
              for(let j of [-1,1]){
                 quad(c,[x,yy-bh],[x+j*bw,yy-bh*.53],[x,yy],[x,yy-bh*.51],j>0?'#483988':'#271536')
                 stroke(c,[x,yy-bh],[x+j*bw,yy-bh*.53],col,.14*k)
              }
              continue
           }
           if(road.index===3&&!road.inside('city',d)){
              for(let h1 of [0,.26,.54]){
                 let treeH=k*(9+info.s*7),span=bw*.71*(1-h1*.7),ty=Y+treeH*(.19-h1)-3*k
                 quad(c,[x-span,ty],[x,ty-treeH*.48],[x+span,ty],[x,ty+treeH*.06],'#0b263d')
                 quad(c,[x-span*.57,ty-treeH*.20],[x,ty-treeH*.48],[x+span*.61,ty-treeH*.187],[x,ty-treeH*.25],'#afd5ee')
              }
              continue
           }
           rect(c,x-bw*.5,Y-bh,bw,bh+16*k,'#0c1030')
           rect(c,x-bw*.4,Y-bh,.11*k,bh,col)
           rect(c,x-bw*.5,Y-bh,bw,.166*k,col)
           for(let i=0;i<10;i++){
             let off=i*k*1.694
             if(off>bh)break
             rect(c,x-bw*.29,Y-bh+off,bw*.742,.418*k,i===4?col:'#373979')
           }
           if(k>2.41&&info.k>.38){
              const bw2=bw*.49
              rect(c,x-bw2*.53,Y-k*12.3,bw2,k*8.01,col)
              c.fillStyle='#090d2b';c.font='900 '+k*2.9+'px Han';c.textAlign='center'
              const caption=ads[mod(Math.floor(index/4)+(s>0?3:0),ads.length)]
              c.fillText(caption[0],x,Y-8.97*k,bw2*.85);c.fillText(caption[1],x,Y-5.32*k,bw2*.85)
           }
        }
      }
      let a=at(-W),b=at(W)
      a[1]+=1;b[1]+=1
      quad(c,a,b,n(V),n(-V),index%2?'#222444':'#232649')
      const bar=(x1,x2,col,scale=1)=>quad(c,at(x1),at(x2),n(x2*scale),n(x1*scale),col)
      if(mountain)for(let s of [-1,1])bar(s*.08,s*.23,'#ffaf44')
      for(let s of [-1,1]){
         let col=z[(s+1)/2],x=W*s,v=V*s
         bar(x,x*.65,col+'23',V/W)
         bar(x*.92,x*.77,col+'20',V/W)
         bar(x*.935,x*.955,index%2?col:'#e2f6ff',V/W)
         bar(x*.832,x*.845,'#9eb7ce',V/W)
         if(!mountain&&index%3===0)bar(s*3,s*3.16,'#c7eaff')
         quad(c,at(x),at(x,1.13),n(v,1.13),n(v),'#111936')
         for(let y of [.219,.916]){
            stroke(c,at(x,y),n(v,y),col,Math.min(k*.15,11))
         }
         if(mountain&&index%29===0&&j>3&&!road.inside('tunnels',d)){
            stroke(c,at(x*1.02),at(x*1.02,9.28),'#be2734',k*.92)
            stroke(c,at(x*1.26,9.18),at(0,8.87),'#ef4325',k*.56)
            stroke(c,at(x*1.31,9.7),at(0,9.36),'#160e2a',k*.66)
            stroke(c,at(x*1.15,7.3),at(0,7.3),'#ff5631',k*.34)
         }
         if(index%7===0&&j>=3){
            let A=at(1.07*x),B=at(1.07*x,7.13),C=at(.74*x,7.91)
            stroke(c,A,B,'#263451',k*.225);stroke(c,B,C,'#6e8aa5',k*.26)
            stroke(c,at(.79*x,7.69),C,'#ffffff',k*.3)
            glow(c,C[0],C[1],k*.85,k*.37,mountain?'#ffcf5e':'#5effff')
            if(mountain){rect(c,C[0]-.49*k,C[1]+.33*k,.93*k,1.33*k,'#ff4228');glow(c,C[0],C[1]+k,k*1.59,k*1.51,'#ff7626')}
         }
         if(turn*s<-.0064&&j>2){
            quad(c,at(x,1.26),at(x,3.9),n(v,3.9),n(v,1.26),'#0e0a21')
            let mid=at(.92*x,2.62)
            let tip=[mid[0]-s*.53*k,mid[1]]
            stroke(c,[mid[0]+s*.33*k,mid[1]-.92*k],tip,z[3],k*.42)
            stroke(c,[mid[0]+s*.33*k,mid[1]+.92*k],tip,z[3],k*.42)
         }
      }
      for(let pad of road.pads){
         if(Math.abs(mod(d-pad.s+road.length*.5,road.length)-road.length*.5)<7.65){
           const a=pad.x-pad.w,b=pad.x+pad.w
           let col=pad.jump?'#ff2792':'#16ffff'
           bar(a,b,col+'50');bar(a,a+.15,col);bar(b,b-.15,col)
           let top=n(pad.x,.01)
           stroke(c,at(a),top,col,k*.19);stroke(c,at(b),top,col,k*.19)
         }
      }
      const f=mod(d,road.length)
      const frame=road.frames[Math.round(f/road.step)%road.count]
      if(near&&j>=2){
         if(frame.caution>.18&&index%2===0){
            for(let side of [-1,1]){
              const sideX=side*(W-2.24)
              stroke(c,at(sideX-.42*side),at(sideX+.42*side,.07),'#ff7634',k*.19)
            }
         }
         if(frame.signal&&this.world.surface.signals.value&&index%2===0){
            const line=frame.line,col=frame.signal<0?'#b4ff49':frame.caution>.46?'#ffac44':'#61deff'
            for(let s of [-1,1])stroke(c,at(line+s*.9),project(d+1.26)(line),col,k*.105)
         }
      }
      for(let cut of road.cuts){
         if(f+delta<cut.a||f>=cut.b||j<1)continue
         const s=cut.sign,inner=cut.x*s,green='#b6ff46',half=cut.w
         const a=f<cut.a?project(d+cut.a-f):at
         const b=f+delta>cut.b?project(d+cut.b-f):n
         const top=.95
         if(f>cut.b-17){
            bar(5*s,10.1*s,'#aaff3e80')
            for(let xx of [5.1,10])stroke(c,at(s*xx),n(7.5*s),green,k*.16)
         }
         for(let dir of [-1,1]){
            const x=inner+half*dir
            quad(c,a(x,0),a(x,top),b(x,top),b(x,0),'#102336')
            stroke(c,a(x,.64),b(x,.64),green,k*.16)
         }
         quad(c,a(inner-half,top),a(inner+half,top),b(inner+half,top),b(inner-half,top),'#96e635')
         if(f<cut.a&&a.y<h*1.45){
            const edge=(W-.49)*s,cx=(edge+inner)*.5
            let length=Math.abs(edge-inner)
            for(let x of [inner,edge]){
               stroke(c,a(x),a(x,5.98),'#10192e',a.k*.68)
               stroke(c,a(x),a(x,5.91),green,a.k*.126)
            }
            stroke(c,a(inner,5.72),a(edge,5.72),'#121830',a.k*1.54)
            stroke(c,a(inner,4.96),a(edge,4.96),green,a.k*.123)
            c.fillStyle=green;c.textAlign='center';c.font='900 '+a.k*1.18+'px Han'
            c.fillText('近 道',...a(cx,5.29),length*a.k*.96)
            rect(c,...a(inner-half,top),2*a.k*half,a.k*top,'#ff5919')
         }
      }
      // Blend only the distant background. Keep the road, other drivers
      // and all local input visible through a continuous, lit passage.
      if(join!==null&&d<=join+27&&d+delta>join+27&&j>1){
         const light=smooth(-29,-3,station-join)*smooth(22,4,station-join)
         if(light>0){
            const glow=c.createRadialGradient(X,Y-3*k,k,X,Y-3*k,25*k)
            glow.addColorStop(0,'#f8ffff')
            glow.addColorStop(.46,'#86daff')
            glow.addColorStop(1,'#493cb500')
            c.save();c.globalAlpha=light
            rect(c,0,0,w,Y+k*.5,glow)
            c.restore()
         }
      }
      const gate=barrierAt(road,d)
      if(gate&&j>=2){
         const Z=barrierAt(road,d+delta),x=gate.side*gate.edge,b=gate.side*(Z?.edge??V)
         quad(c,at(x),n(b),n(b,1.26),at(x,1.26),'#260f30')
         quad(c,at(x,1.23),n(b,1.23),n(V*gate.side,1.23),at(W*gate.side,1.23),'#54122a')
         stroke(c,at(x,.62),n(b,.62),index%2?'#ff233a':'#fff4de',k*.56)
         stroke(c,at(x,1.21),n(b,1.21),'#ff385e',k*.15)
         if(Math.abs(gate.edge)<.9){
            stroke(c,at(x,1),at(x,3.92),'#ff203a',k*.18)
            const a=at(x+gate.side*1.8,2.66)
            for(let v of [-1,1])stroke(c,a,at(x+gate.side*2.8,2.66+v*.91),'#ffef55',k*.31)
         }
      }
      const transfer=join!==null&&Math.abs(d-join)<=40
      const portal=transfer||index%3===0&&(road.inside('tunnels',d)||road.inside('rings',d))
      if(portal&&j>=2){
        for(let s of [-1,1]){
           let x=W*s
           let line=[at(x*1.06),at(x*1.06,5.8),at(x*.74,9.2),at(0,9.2)]
           for(let q=1;q<4;q++){
              stroke(c,line[q-1],line[q],'#0b1535',k*.79)
              stroke(c,line[q-1],line[q],transfer?(index%2?'#5dffff':'#bb7fff'):z[(s+1)/2],k*.16)
           }
        }
      }
      const finalMark=this.race.pointToPoint&&d+(sector?.start||0)<=this.race.goal&&d+(sector?.start||0)+delta>this.race.goal
      if((finalMark||(!this.race.lesson&&f<delta))&&j>1){
          rect(c,X-W*k,Y-9.22*k,W*k*2,2.86*k,'#090a25')
          c.fillStyle='#c8fcff';c.font='italic 900 '+k*2.42+'px Dash';c.textAlign='center'
          if(transfer){
             c.font='900 '+k*2.07+'px Han'
             const id=this.race.series[sector.n+(join?1:0)]
             c.fillText(tracks[id].name,X,Y-6.95*k)
             continue
          }
          c.fillText(finalMark?'FINISH':'NEON RUSH',X,Y-6.95*k)
          rect(c,X-W*k,Y-6.44*k,W*k*2,.125*k,'#26ffff')
          for(let q=0;q<22;q++)for(let v=0;v<2;v++)rect(c,X-W*k+q*W*k/11,Y+v*k*.27,W*k/11,.29*k,(q+v)%2?'#ffffff':'#141726')
      }
   }
   for(let item of stream){
      let pt=project(station+item.d)
      this.car(c,item.a,pt,dt,finish)
   }
   if(p.boost>.21&&this.strength){
      for(let j=0;j<47;j++){
         let a=mod(j*2.381,TAU),s=mod(.254*j+this.clock*2.11,1)
         let line=k=>[w*(.5+Math.cos(a)*k),h*(.5+Math.sin(a)*k)]
         stroke(c,line(.386+s*.23),line(.45+s*.25),'#aff8ff5c',1.34*p.boost)
      }
   }
 }
 car(c,p,at,dt,finish){
    const main=!p.id
    let x=at.x+p.x*at.k,y=at.y-p.air*at.k
    let cw=at.k*6.16,ch=cw*.5
    let ang=p.angle+p.slip+p.turn*.052*(1-p.smoke)*clamp(p.v/23),n=clamp(Math.round(Math.abs(ang)*5.4),0,3)
    if(main&&finish>0)n=Math.round(lerp(n,3,finish))
    let img=sprite(p.boost>.24||p.brake?2:1,p.type,p.paint,n)
    c.save();c.translate(x,y)
    if(p.id<0)c.globalAlpha=.42
    if(ang<0)c.scale(-1,1)
    glow(c,0,ch*.07+at.k*p.air,cw*.34,ch*.22,'#000015')
    glow(c,0,ch*.041+at.k*p.air,cw*.32,ch*.08,rgb(machines[p.type].ion))
    c.drawImage(img,-cw*(.5-n*.028),-ch*.832,cw,ch)
    const project=projectSprite(true,n,cw*n*.028,-ch*.332,cw)
    highlights(c,project,p.type,n,p.boost,p.brake,this.clock,true)
    if(p.smoke>.36)for(let s of [-1,1]){
       const [x0,y0]=project(s*.983,.09,axleZ[p.type][1])
       glow(c,x0,y0,cw*.151,ch*.203,rgb(machines[p.type].ion))
    }
    c.restore()
 }
}
