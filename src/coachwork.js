import {axleZ as axles} from './lineup.js'
import {canopy} from './canopy.js'
import {overfender,shoulder} from './sides.js'
import {prow} from './prow.js'
import {powerDeck} from './reactor.js'
import {aero} from './active-aero.js'
import {stern} from './propulsion.js'
import {Geo} from './geo.js'
import {PI,lerp,clamp,smooth,plus,mix3} from './util.js'
import {rectUV} from './finish.js'

const white=0xffffff, black=0x070b15, carbon=0x101521
const BODY=1, GLASS=2, CFP=3, PIANO=10
const sides=[-1,1]
export {axles}
const sections=[
 // z, half width, spine, top of wheel arch, flank
 [[-2.30,.99,.563,.616,.49],[-2.15,1.049,.656,.738,.59],[-1.92,1.088,.716,.839,.702],[-1.70,1.102,.76,.922,.751],[-1.437,1.109,.801,.976,.79],[-1.21,1.097,.819,.947,.748],[-.93,1.047,.858,.899,.704],[-.56,1.025,.89,.866,.674],[0,1.00,.898,.874,.708],[.52,1.047,.94,.949,.79],[.95,1.107,.973,1.01,.872],[1.42,1.136,1.002,1.064,.91],[1.81,1.106,.95,1.023,.885],[2.14,1.036,.922,.967,.831],[2.26,1.002,.952,.956,.79]],
 [[-2.30,.955,.696,.734,.652],[-2.16,1.032,.758,.833,.688],[-1.88,1.065,.805,.892,.765],[-1.48,1.105,.856,.958,.823],[-1.22,1.098,.876,.949,.802],[-.84,1.043,.913,.932,.78],[-.36,1.022,.949,.92,.76],[.45,1.024,.958,.951,.759],[.88,1.086,.988,1.011,.808],[1.44,1.125,1.03,1.071,.86],[1.93,1.084,1.012,1.032,.829],[2.26,1.025,1.026,1.038,.839]],
 [[-2.30,1.015,.485,.63,.486],[-2.14,1.064,.563,.711,.58],[-1.92,1.083,.629,.836,.68],[-1.652,1.118,.684,.928,.762],[-1.414,1.118,.758,.966,.746],[-1.19,1.10,.792,.939,.7],[-.861,1.025,.859,.868,.598],[-.55,1.008,.91,.842,.576],[.2,.966,.898,.874,.599],[.80,1.078,.925,.955,.809],[1.18,1.132,.987,1.035,.84],[1.51,1.146,1.03,1.066,.93],[2.04,1.102,.975,.997,.866],[2.26,1.043,.938,.97,.787]],
 // Hornet · squared nose, broad arches, short wheelbase and taller cockpit.
 [[-2.30,1.016,.68,.729,.59],[-2.22,1.073,.774,.81,.678],[-1.91,1.09,.794,.887,.74],[-1.43,1.121,.825,.995,.81],[-1.09,1.109,.87,.96,.77],[-.81,1.025,.934,.94,.79],[-.2,1.006,.951,.967,.771],[.52,1.048,.956,.992,.81],[.88,1.09,1.02,1.087,.831],[1.36,1.132,1.07,1.099,.922],[1.95,1.111,1.056,1.08,.883],[2.26,1.073,1.043,1.053,.868]],
 // Wraith · pinched waist with raised outer shoulders.
 [[-2.30,.921,.466,.583,.41],[-2.14,1.039,.54,.708,.534],[-1.86,1.094,.653,.877,.673],[-1.451,1.139,.695,1.012,.815],[-1.22,1.102,.767,.977,.73],[-.851,1.007,.83,.886,.616],[-.42,.965,.883,.866,.532],[.068,.927,.896,.859,.58],[.624,1.014,.908,.943,.72],[1.15,1.122,.943,1.039,.88],[1.474,1.143,1.01,1.135,.974],[1.934,1.102,1.05,1.10,.931],[2.26,1.068,.983,1.026,.81]],
 // Thunder · narrow nose between long fender pods, with a central shark fin.
 [[-2.30,.964,.426,.67,.511],[-2.12,1.059,.502,.823,.69],[-1.922,1.104,.539,.92,.735],[-1.537,1.124,.608,1.024,.791],[-1.32,1.112,.68,.931,.754],[-.97,1.05,.737,.853,.658],[-.56,1.013,.759,.837,.649],[.069,.977,.838,.836,.644],[.71,1.03,.846,.922,.719],[1.14,1.113,.893,.991,.812],[1.494,1.139,.924,1.031,.912],[2.036,1.131,.911,.996,.861],[2.26,1.09,.905,.958,.771]]
]
function curve(table,z){
  let j=0
  while(j<table.length-2&&z>table[j+1][0])j++
  let a=table[j],b=table[j+1],p=table[Math.max(0,j-1)],q=table[Math.min(table.length-1,j+2)]
  let h=b[0]-a[0],t=clamp((z-a[0])/h),t2=t*t,t3=t2*t
  return a.map((v,k)=>lerp(v,b[k],3*t2-2*t3)+(t3-2*t2+t)*(b[k]-p[k])*h/(b[0]-p[0])+(t3-t2)*(q[k]-v)*h/(q[0]-a[0]))
}
function chain(g,ps,r,c=black,t=0,n=5){
 for(let i=1;i<ps.length;i++)g.rod(ps[i-1],ps[i],r,c,t,n,r,false)
}
function sample(fn,n){return Array.from({length:n+1},(_,i)=>fn(i/n))}
export function coachwork(type,low=false){
 const g=new Geo(),table=sections[type], [zf,zr]=axles[type]
 const gt=type===1||type===3,nova=type===2||type===5
 function arch(z){
   const dist=Math.min(Math.abs(z-zf),Math.abs(z-zr))
   if(dist<.446)return .403+Math.sqrt(.446*.446-dist*dist)
   return lerp(.403,.174,smooth(.446,.468,dist))
 }
 function panel(z,s){
   let [_,w,c,f,b]=curve(table,z),A=arch(z)
   let lip=Math.max(b,A+.044),k=gt?.66:nova?.45:.54
   const q=(x,y)=>[x*s*w,y,z]
   const tube=1-smooth(.85,1.35,Math.abs(z-.15))
   return [q(0,c),q(.24,c-.006),q(k-.06,c-.029),q(k,Math.max(c-.022,lerp(c,f,.16))),
           q(.7,lerp(c,f,gt?.68:.79)),q(.82,f),q(.91,f-.023),q(.963,Math.max(f-.066,lip+.026)),
           q(.998,lip),q(1,Math.max(lip-.026,A+.026)),q(.992-.037*tube,lerp(lip,A,.38)),
           q(.988-tube*(gt?.013:.067),lerp(lip,A,.76)),q(1-tube*.008,A)]
 }
 const surf=(s,z,u,dy=0)=>{
   const p=panel(z,s)
   let k=Math.max(0,Math.min(11,Math.floor(u)))
   const a=mix3(p[k],p[k+1],u-k)
   a[1]+=dy;return a
 }
 const side=(s,z,y,dx=0)=>{
   const p=panel(z,s)
   let k=6
   while(k<11&&p[k+1][1]>y) k++
   const q=mix3(p[k],p[k+1],clamp((p[k][1]-y)/(p[k][1]-p[k+1][1]||.01)))
   return [q[0]+dx*s,y,z]
 }
 const zs=new Set(table.map(a=>a[0]))
 for(let i=0;i<=(low?14:32);i++)zs.add(lerp(-2.3,2.26,i/(low?14:32)))
 for(let z of [zf,zr]){
   let steps=low?10:24
   for(let i=0;i<=steps;i++)zs.add(z+.446*Math.cos(i*PI/steps))
   for(let d of [-.469,-.453,-.446,.446,.453,.469])zs.add(z+d)
 }
 const row=[...zs].sort((a,b)=>a-b).filter((v,i,q)=>i===0||v-q[i-1]>.001)
 for(let s of sides){
   let rings=row.map(z=>panel(z,s))
   for(let [a,b] of [[0,2],[2,5],[5,7],[7,8],[8,9],[9,11],[11,12]]){
     g.grid(b-a,rings.length-1,(u,v,i,j)=>rings[j][a+i],(u,v,i,j)=>{
       const brightness=1-.065*(a+i>8?1:0)-.14*(1-smooth(.174,.42,rings[j][i+a][1]))
       return [brightness,brightness,brightness]
     },BODY)
   }
   // Dark, inset wheel wells. Their lips follow the curved shoulder.
   for(let z of [zf,zr]){
     let rim=rings.filter(p=>Math.abs(p[0][2]-z)<=.47).map(p=>p[12])
     let inside=rim.map(p=>[s*.649,p[1],p[2]])
     g.strip(rim,inside,black)
     g.fan([...inside,[s*.649,.166,z+.48],[s*.649,.166,z-.48]],black)
     overfender(g,type,s,z,low)
   }
   shoulder(g,type,s,side,zf,zr,low)
 }
 g.box([0,.21,0],[1.73,.115,4.31],black)
 for(let a of [zf,zr])g.box([0,.355,a],[1.565,.364,.852],black)
 prow(g,type,panel,surf,low)
 stern(g,type,panel,low)
 cabin(g,type,surf,side,low)
 aero(g,type,low)
 return g.build()
}


function cabin(g,type,surf,side,low){
 const gt=type===1||type===3,nova=type===2||type===5
 const top=[1.298,1.398,1.232,1.465,1.247,1.195][type]
 const wz=[-1.201,-.9,-1.34,-.947,-1.445,-1.59][type]
 const rz=gt?-.109:nova?-.25:-.148
 const dz=[.512,.682,.442,.856,.321,.611][type]
 const finish=[1.65,1.637,1.526,1.78,1.635,1.574][type]
 const ns=low?5:12,nz=low?4:10
 for(let s of sides){
   // Glass runs from the cowl into a compound-curved roof.
   function front(u,v){
     let a=surf(s,wz+u*u*.35,u*4.81,.005)
     let b=[s*u*(type===5?.459:type===4?.551:gt?.693:.641),top-.058*u*u,rz+u*u*.134]
     const p=mix3(a,b,v),k=Math.sin(v*PI)
     p[1]+=.061*k; p[2]-=.047*k; p[0]+=s*.032*u*k
     return p
   }
   function roof(u,v){
     let a=front(u,1),b=[s*u*(type===5?.425:type===4?.512:gt?.687:.608),top-.027-.046*u*u,dz-u*u*.061]
     let p=mix3(a,b,v)
     p[1]+=.038*Math.sin(v*PI)
     p[0]+=s*u*.018*Math.sin(v*PI)
     return p
   }
   function rear(u,v){
     let a=roof(u,1),b=surf(s,finish-.075*u*u,u*4.477,.015)
     let p=mix3(a,b,v)
     p[1]+=.032*Math.sin(v*PI)
     return p
   }
   g.grid(ns,nz,front,0xe5f1ff,GLASS)
   g.grid(ns,nz,roof,gt?white:0x0c1424,gt?BODY:PIANO)
   g.grid(ns,nz,rear,0x8394ad,GLASS)
   const pillar=(fn,start,end,col,t,dh=.006)=>{
     g.grid(3,nz,(u,v)=>plus(fn(lerp(start,end,u),v),[0,dh,0]),col,t)
   }
   pillar(front,.925,1,black,PIANO)
   pillar(roof,.829,1,white,BODY,.009)
   pillar(rear,.812,1,0xe7e9ee,BODY,.01)
   if(type===1)pillar(roof,.052,.319,white,19,.009)
   if(type===3)pillar(roof,0,.394,carbon,CFP,.009)
   if(nova)pillar(roof,.044,.159,white,15,.012)
   g.grid(ns,2,(u,v)=>plus(front(u,lerp(.834,1,v)),[0,.007,-.005]),0x0c1524,PIANO)
   if(!low){
     const label='brand'
     g.grid(ns,3,(u,v)=>plus(front((s===1?1-u:u)*.794,lerp(.983,.871,v)),[0,.013,-.009]),white,7,(u,v)=>rectUV(label,s===1?u*.5:.5+u*.5,v))
   }
   // Ruled surfaces between window frame, roof and belt line
   function belt(z){
      let u=clamp((z+.96)/2.43)
      return surf(s,z,4.882+.18*Math.sin(PI*u),.011)
   }
   function windowPart(fn,from,to,a,b,col,t,offset=0){
     g.grid(nz,4,(u,v)=>{
       let p=fn(1,lerp(from,to,u)),q=belt(p[2])
       let k=lerp(a,b,v)
       let m=mix3(p,q,k)
       m[0]+=s*(.016*Math.sin(k*PI)+offset)
       return m
     },col,t)
   }
   for(let fn of [front,roof,rear]){
     windowPart(fn,0,1,0,1,0xb2c9dc,GLASS)
     windowPart(fn,0,1,.88,1,black,CFP,.006)
     windowPart(fn,0,1,0,.109,white,BODY,.009)
     const line=sample(u=>fn(1,u),nz)
     chain(g,line,low?.027:.032,white,BODY,low?4:9)
     chain(g,line.map(p=>belt(p[2])),.016,black,PIANO)
   }
   windowPart(front,0,.226,0,1,carbon,PIANO,.014)
   windowPart(roof,.875,1,0,1,black,PIANO,.012)
   windowPart(rear,0,.109,0,1,black,PIANO,.012)
   windowPart(rear,.312,1,0,1,white,BODY,.021)
   // Flying buttresses and rear engine slats
   let pa=rear(1,.028),pb=surf(s,finish+.294,5.215,.002),pc=belt(dz+.321)
   g.tri(pa,pb,pc,white,BODY)
   g.tri(pa,pb,rear(.695,.426),0xf0f1f4,BODY)
   powerDeck(g,type,s,rear,roof,surf,low)
   canopy(g,type,s,side,roof,front,rear,low)
 }
}
