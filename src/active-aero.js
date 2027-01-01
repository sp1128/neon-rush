import {PI,TAU,lerp,plus,add,mix3,clamp,smooth} from './util.js'
import {W,K,C,D,Ti,PAINT,CF,STEEL,CHROME,PIANO,ION,STOP,ALLOY,BRAKE,FROST,
  steps,shift,bevel,inset,fixing} from './metalwork.js'
import {rectUV} from './finish.js'
import {machines} from './lineup.js'

function labelParts(g,first,mode){
  for(let i=first;i<g.t.length;i++)g.t[i]+=mode
}
// The stationary fairing encloses a plunger. Only the silver section slides
// with the wing. Two separate groups of vertex IDs avoid extra draw calls.
function actuator(g,p,x,h,low,type){
 const sx=p(1,0,0)[0]
 const y0=[.924,.971,.923,.983,.946,.874][type],tall=h-y0
 const y1=y0+tall*.59
 const a=[p(x-.046,y0,1.62),p(x-.046,y0,2.17),p(x-.046,y1,2.19),p(x-.046,y1,1.997)]
 g.extrude(a,[sx*.094,0,0],C,CF,K)
 const y2=y0+tall*.26
 const b=[p(x+.051,y0,1.641),p(x+.051,y2,1.828),p(x+.051,y1-.02,2.036),p(x+.051,y0,2.105)]
 g.fan(b,W,ALLOY)
 g.beam(p(x,y1-.022,1.998),p(x,y1-.022,2.205),.116,.042,0x3b4352,STEEL)
 const first=g.t.length
 g.extrude([p(x-.024,y0-.08,2.018),p(x-.024,h-.008,2.008),p(x-.024,h+.014,2.172),p(x-.024,y0-.08,2.166)],[sx*.049,0,0],0x556178,STEEL,0x252b38)
 g.beam(p(x,h,2.045),p(x,h,2.157),.109,.042,C,CF)
 if(!low){
   g.rod(p(x+.032,y0-.077,2.133),p(x+.032,h-.015,2.133),.012,Ti,CHROME,7)
   g.beam(p(x,y1-.078,2.17),p(x,h-.007,2.172),.018,.008,W,ION,[0,0,1])
   fixing(g,(a,b,d)=>p(x+d,h-.024+b,2.115+a),.015,.055)
 }
 labelParts(g,first,64)
}
// Each section gives span, height, trailing edge and chord in metres.
// Hermite smoothing is reserved for the waved / curved wings.
function foil(g,p,low,rows,body=C,mat=CF,led=ION,depth=.038,curved=false){
 const front=[],rear=[],under=[],back=[]
 for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i],n=curved?(low?3:7):1
    for(let j=i===1?0:1;j<=n;j++){
       let t=j/n
       const [x,h,z,d]=a.map((v,k)=>{
         if(!curved)return lerp(v,b[k],t)
         const u=rows[Math.max(i-2,0)][k],w=rows[Math.min(rows.length-1,i+1)][k]
         return lerp(v,b[k],t*t*(3-2*t))+(v-w)*.5*t*t*(1-t)+(b[k]-u)*.5*t*(1-t)*(1-t)
       })
       front.push(p(x,h-.044,z-d));rear.push(p(x,h,z))
       under.push(p(x,h-.044-depth,z-d));back.push(p(x,h-depth,z))
    }
 }
 function skin(f,r,c,t){
    g.grid(f.length-1,low?2:5,(u,v,i)=>add(mix3(f[i],r[i],v),[0,-1,0],.029*Math.sin(v*PI)),c,t)
 }
 skin(front,rear,body,mat);skin(under,back,C,CF)
 g.strip(under,front,D,STEEL)
 g.strip(back,rear,0x303747,CF)
 for(let j of [0,rear.length-1])g.quad(front[j],rear[j],back[j],under[j],Ti,STEEL)
 if(led){
    g.strip(shift(rear,[0,-.005,.002]),shift(back,[0,.007,.002]),led===STOP?0xff2c31:W,led)
    if(!low)g.strip(shift(rear,[0,-.011,.003]),shift(rear,[0,-.015,.003]),0xffc39b,led===STOP?STOP:FROST)
 }
 if(!low){
    const seam=v=>rear.map((b,k)=>add(mix3(front[k],b,v),[0,-1,0],.029*Math.sin(v*PI)-.003))
    g.strip(seam(.12),seam(.159),W,ALLOY)
 }
}
function blade(g,p,points,sx,mat=PAINT,d=.034){
 const a=points.map(([x,y,z])=>p(x,y,z))
 g.extrude(a,[sx*d,0,0],mat===CF?C:W,mat,D)
 return shift(a,[sx,0,0],d+.003)
}
export function aero(g,type,low){
 const h=machines[type].wing[3]
 if(type===5){
    const side=[[-.025,1.125,.301],[-.025,1.27,.527],[-.025,1.347,1.757],[-.025,1.278,2.001],[-.025,.872,2.103],[-.025,.865,.856]]
    g.extrude(side,[.05,0,0],W,PAINT,C)
    g.beam([0,1.282,.527],[0,1.352,1.757],.057,.019,W,ION)
 }
 for(let s of [-1,1]){
    const p=(x,y,z)=>[s*x,y,z]
    const x=[.461,.507,.573,.807,.522,.463][type]
    actuator(g,p,x,h,low,type)
    const first=g.t.length
    const slab=(arr,mat,width)=>blade(g,p,arr,s,mat,width)
    const plate=(a,start=0,end=2,w=.012,m=ION)=>inset(g,a.slice(start,end),[s,0,0],w,W,m,.002)
    if(type===0){
       // A pair of swept falcon feathers. The shorter one sits below the main foil.
       foil(g,p,low,[[0,h,2.233,.256],[.56,h+.018,2.324,.375],[.97,h+.111,2.205,.381],[1.251,h+.24,2.007,.346]],C,CF,ION)
       foil(g,p,low,[[.49,h-.07,2.253,.134],[.91,h-.011,2.272,.262],[1.137,h+.061,2.213,.272]],W,PAINT,0,.029)
       const cap=slab([[1.232,h+.198,1.636],[1.226,h+.351,2.087],[1.164,h+.106,2.267],[1.057,h-.077,2.084],[1.114,h+.065,1.848]],CF)
       plate(cap,0,2,.021)
       plate(cap,1,3,.011,ALLOY)
       const cap2=slab([[1.095,h+.081,1.76],[1.145,h+.142,2.034],[1.122,h+.072,2.314],[1.008,h-.043,2.082]],PAINT,.025)
       plate(cap2,0,2,.012)
    }else if(type===1){
       // A single smooth arc, with reverse-curved tips blending into the haunches.
       foil(g,p,low,[[0,h+.056,2.356,.345],[.48,h+.014,2.321,.323],[.911,h+.074,2.267,.414],[1.126,h+.147,2.099,.401]],W,PAINT,ION,.054,true)
       foil(g,p,low,[[0,h+.13,2.371,.105],[.522,h+.072,2.345,.129],[.931,h+.116,2.30,.158],[1.133,h+.154,2.16,.148]],C,CF,0,.028,true)
       const a=slab([[1.069,h+.11,1.678],[1.113,h+.214,2.223],[1.091,h+.103,2.27],[.984,h-.094,1.996],[.996,h-.089,1.732]],PAINT)
       plate(a,0,3,.012)
       plate(a,2,4,.009,ALLOY)
    }else if(type===2){
       // Two cantilevered stabilisers with swept slots and a low centre plane.
       foil(g,p,low,[[0,h+.006,2.265,.417],[.56,h+.029,2.32,.342],[1.032,h+.125,2.256,.565],[1.225,h+.17,2.118,.468]],C,CF,ION)
       const a=slab([[.842,h+.036,1.201],[.988,h+.405,1.789],[1.11,h+.522,2.325],[1.058,h+.117,2.408],[.932,h-.049,2.112]],PAINT,.037)
       const b=slab([[.89,h+.072,1.391],[1.056,h+.307,1.931],[1.147,h+.421,2.304],[1.118,h+.217,2.315],[1.002,h+.064,2.104]],CF,.019)
       plate(b,0,3,.016)
       plate(a,2,4,.012)
       foil(g,p,low,[[.667,h+.111,1.996,.176],[1.025,h+.316,2.072,.289],[1.245,h+.377,2.326,.136]],W,PAINT,ION,.027)
    }else if(type===3){
       foil(g,p,low,[[0,h+.053,2.292,.377],[.848,h+.039,2.284,.362],[1.178,h+.062,2.317,.429]],C,CF,ION)
       foil(g,p,low,[[0,h-.105,2.217,.24],[.857,h-.12,2.223,.252],[1.173,h-.096,2.229,.293]],W,PAINT,0,.044)
       const a=slab([[1.168,h+.12,1.73],[1.168,h+.198,2.333],[1.168,h+.167,2.396],[1.168,h-.163,2.355],[1.168,h-.205,1.92]],CF,.039)
       plate(a,0,3,.014)
       const b=slab([[1.21,h+.052,1.749],[1.21,h+.121,2.349],[1.21,h-.051,2.315],[1.21,h-.15,1.933]],PAINT,.013)
       if(!low)for(let j=0;j<3;j++){
          let z=1.999+.084*j
          g.beam(p(1.232,h-.065+j*.008,z-.053),p(1.232,h+.047+j*.008,z),.027,.009,C,CF,[s,0,0])
       }
    }else if(type===4){
       // Open centre, crescent arcing forward above each rear wheel.
       foil(g,p,low,[[.118,h+.107,2.375,.132],[.482,h+.075,2.299,.325],[.933,h+.186,2.189,.443],[1.196,h+.511,1.947,.453]],W,PAINT,ION,.043,true)
       foil(g,p,low,[[.297,h+.037,2.318,.126],[.698,h+.024,2.316,.24],[1.061,h+.128,2.215,.328],[1.246,h+.354,2.166,.349]],C,CF,ION,.032,true)
       const a=slab([[1.014,h+.024,1.374],[1.21,h+.552,1.949],[1.174,h+.282,2.203],[1.039,h+.049,2.331]],CF,.028)
       plate(a,0,3,.014)
       const b=slab([[.835,h+.084,1.439],[1.024,h+.241,1.704],[1.112,h+.267,2.052],[.875,h+.084,2.113]],PAINT,.024)
       plate(b,0,3,.008,ALLOY)
    }else{
       foil(g,p,low,[[0,h+.055,2.395,.456],[.608,h+.025,2.3,.364],[.983,h+.026,2.204,.466],[1.214,h+.158,2.149,.631]],C,CF,STOP)
       foil(g,p,low,[[.392,h+.103,2.148,.146],[.661,h+.114,2.197,.229],[1.212,h+.202,2.22,.318]],W,PAINT,ION,.035)
       const a=slab([[1.19,h+.071,1.502],[1.2,h+.238,1.916],[1.194,h+.215,2.335],[1.04,h-.147,2.18],[1.04,h-.193,1.844]],PAINT,.039)
       const b=slab([[1.122,h+.018,1.508],[1.263,h+.122,2.219],[1.202,h-.064,2.388],[1.08,h-.20,2.053]],CF,.024)
       plate(a,0,3,.01)
       plate(b,0,3,.016)
       g.beam(p(.505,h-.022,2.113),p(1.074,h-.171,2.032),.046,.056,C,CF)
    }
    if(!low){
       // Each crest rides on a rigid nameplate with a real back and bevel.
       const [cx,cy,cz,w]=[
          [1.272,.202,2.009,.185],[1.149,.115,1.989,.182],
          [1.18,.276,2.099,.219],[1.23,-.036,2.241,.14],
          [1.232,.315,1.947,.174],[1.299,.102,2.093,.191]
       ][type]
       const mark=(u,v,d=.009)=>p(cx+d,h+cy+(.5-v)*w*.515,cz+(u-.5)*(-s)*w)
       const frame=[mark(-.109,-.092,-.001),mark(1.064,-.092,-.001),mark(1.109,1.073,-.001),mark(-.064,1.073,-.001)]
       g.extrude(frame,[-s*(type===3?.009:.052),0,0],C,CF,K)
       bevel(g,frame,[s,0,0],.007,K,PIANO,.068,Ti,STEEL)
       g.grid(4,2,(u,v)=>mark(u,v),W,7,(u,v)=>rectUV('crest'+type,u,v))
       // Hinges on the rear face follow the pitch of the foil.
       let base=p(x,h-.016,2.19)
       g.beam(p(x-.061,h-.016,2.146),p(x+.061,h-.016,2.146),.087,.036,D,CF)
       g.rod(p(x-.065,h-.014,2.141),p(x+.065,h-.014,2.141),.023,Ti,STEEL,8)
       g.beam(plus(base,[-.041,0,0]),plus(base,[.041,0,0]),.018,.018,W,ALLOY)
    }
    labelParts(g,first,32)
 }
}
