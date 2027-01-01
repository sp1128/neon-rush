import {Geo} from './geo.js'
import {TAU,PI,lerp,clamp,smooth,plus,add,mix3,mul,sub} from './util.js'
import {sticker,rectUV} from './finish.js'

const white=0xffffff, black=0x070b15, carbon=0x101521, dark=0x232c3f, aluminium=0x8793a2, led=0xe9ffff
const BODY=1, GLASS=2, CFP=3, METAL=4, LAMP=6, POLISH=8, TRIM=9, PIANO=10, TAIL=11
const sides=[-1,1]
export const axles=[[-1.438,1.387],[-1.387,1.39],[-1.437,1.424],[-1.335,1.294],[-1.467,1.452],[-1.531,1.478]]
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
     if(!low){
       chain(g,rim.map(p=>plus(p,[s*.002,.002,0])),.012,carbon,CFP)
       chain(g,rim.map(p=>plus(p,[s*.002,.018,0])),.006,white,BODY)
     }
     const cal=z===zf?1:-1
     g.box([s*.991,.426,z+cal*.191],[.059,.251,.094],0xffbe21,METAL)
     g.box([s*.991,.446,z+cal*.201],[.062,.172,.081],white,TRIM)
   }
   const x=(a,b,c)=>[a*s,b,c]
   // Sill and lower aero vanes
   g.extrude([x(.82,.13,zf+.456),x(1.121,.13,zf+.477),x(1.079,.126,.34),x(1.154,.129,zr-.46),x(.81,.13,zr-.464)],[0,.065,0],carbon,CFP)
   g.quad(x(1.122,.154,zf+.477),x(1.071,.143,.32),x(1.114,.195,.62),x(1.042,.194,zf+.48),white,BODY)
   g.quad(x(1.079,.129,.30),x(1.164,.124,zr-.46),x(1.148,.343,zr-.465),x(1.091,.26,.587),black,PIANO)
   g.quad(x(1.071,.185,zf+.47),x(1.074,.20,.35),x(1.07,.229,.55),x(1.047,.211,zf+.47),0x24eaff,12)
   g.beam(x(1.117,.144,zf+.493),x(1.111,.145,.489),.019,.018,0x16d8ff,12)
   g.beam(x(1.11,.145,.489),x(1.159,.247,zr-.5),.022,.014,0x25ffff,12)
   let P=(z,y,off=.009)=>side(s,z,y,off)
   function patch(coords,c,t,dx=.012){
     const [a,b,d,e]=coords
     g.grid(low?3:12,low?2:6,(u,v)=>P(lerp(lerp(a[0],b[0],u),lerp(e[0],d[0],u),v),lerp(lerp(a[1],b[1],u),lerp(e[1],d[1],u),v),dx),c,t)
   }
   if(!gt){
     patch([[.26,.68],[.896,.812],[.821,.268],[-.65,.227]],carbon,CFP)
     patch([[.367,.644],[.81,.758],[.618,.38],[-.27,.262]],black,0,.018)
     patch([[.224,.66],[.887,.795],[.872,.813],[.21,.67]],0x88faff,12,.034)
     patch([[.804,.80],[.927,.864],[.69,.287],[.463,.308]],white,BODY,.03)
     patch([[-.892,.34],[.73,.483],[.58,.418],[-.82,.265]],black,PIANO,.025)
     if(!low)for(let i=0;i<3;i++)patch([[.47+.084*i,.622+.02*i],[.52+.084*i,.64+.02*i],[.339+.084*i,.412],[.31+.084*i,.41]],dark,CFP,.025)
   } else {
     patch([[-.91,.422],[.92,.462],[.92,.266],[-.89,.247]],0x121b2b,PIANO)
     patch([[-.926,.653],[-.692,.62],[-.762,.329],[-.891,.302]],black,CFP,.02)
   }
   if(nova)patch([[-.96,.58],[.71,.805],[.55,.683],[-.91,.502]],white,TRIM,.024)
   if(!low){
     const seam=[[-.669,.793],[-.711,.695],[-.734,.424],[-.65,.272],[-.27,.275],[.193,.355],[.515,.604],[.622,.773],[.597,.85]]
     chain(g,seam.map(([z,y])=>P(z,y,.006)),.0042,carbon)
     g.beam(P(.277,.766,.018),P(.477,.792,.02),.021,.032,carbon,PIANO)
     g.beam(P(.30,.772,.032),P(.45,.79,.033),.012,.008,aluminium,METAL)
     // angled racing marks, number and team decals
     for(let i=0;i<3;i++){
       let z=-.89+i*.074
       patch([[z,.691],[z+.052,.698],[z+.179,.522],[z+.126,.515]],i===0?white:carbon,i===0?TRIM:CFP,.015)
     }
     const decal=(id,z,y,w,h,offset=.023,c=white,skew=.16)=>{
       g.grid(12,6,(u,v)=>P(z+(u-.5)*w*(-s)+(v-.5)*h*skew*s,y-v*h,offset),c,7,(u,v)=>rectUV(id,u,v))
     }
     decal('number'+type,-.211,.735,.497,.269,nova?.038:.020,gt?0xffffff:0xffffff)
     decal('series',-.201,.435,.445,.035,.032,white)
     decal('brand',-.402,.318,.534,.057,.037)
     decal('lab',1.4,.965,.456,.048,.007)
   }
   // Fender cuts, hood insets, livery
   const hood=(a,b,c,d,col,t=0,offset=.006)=>{
     g.grid(5,low?4:14,(u,v)=>surf(s,lerp(lerp(a[0],b[0],u),lerp(d[0],c[0],u),v),lerp(lerp(a[1],b[1],u),lerp(d[1],c[1],u),v),offset),col,t)
   }
   if(!gt){
     hood([-1.884,1.13],[-1.956,2.22],[-1.166,2.91],[-1.455,1.662],0x252936,CFP)
     hood([-1.831,1.232],[-1.91,2.14],[-1.302,2.72],[-1.485,1.728],black,0,.011)
     if(!low)for(let j=0;j<3;j++){
       let z=-1.78+j*.121
       hood([z,1.34+j*.13],[z-.03,2.194+j*.11],[z+.021,2.226+j*.11],[z+.046,1.36+j*.13],dark,METAL,.015)
     }
   }
   if(gt||nova){
     hood([-2.3,.125],[-2.3,gt?.985:.522],[-.735,gt?.986:.574],[-.735,.129],gt?white:carbon,gt?0:PIANO)
     hood([-2.3,1.10],[-2.3,1.18],[-.735,1.18],[-.735,1.10],white,gt?0:TRIM)
   }
   if(!low){
     chain(g,sample(u=>surf(s,lerp(-2.23,-.808,u),lerp(2.59,3.53,u),.006),20),.005,carbon)
     for(let i=0;i<3;i++){
       let z=-1.32+.091*i
       hood([z,4.89],[z-.121,6.657],[z-.048,6.607],[z+.041,4.92],carbon,CFP)
     }
   }
   // Distinct DRLs for the three extended chassis.
   if(type===3){
     hood([-2.297,1.98],[-2.286,7.74],[-2.003,7.28],[-2.10,2.41],black,PIANO,.013)
     for(let j=0;j<3;j++){
        const u=2.26+j*1.69
        hood([-2.264,u],[-2.26,u+1.35],[-2.127,u+1.61],[-2.17,u+.33],led,LAMP,.025)
     }
     hood([-2.30,.83],[-2.3,1.38],[-.85,2.36],[-1.01,1.65],black,CFP,.017)
     hood([-2.30,1.38],[-2.3,1.48],[-.86,2.46],[-.86,2.36],white,TRIM,.021)
   }else if(type===4){
     hood([-2.299,1.81],[-2.256,7.76],[-1.442,6.02],[-1.843,4.99],black,PIANO,.013)
     hood([-2.288,1.96],[-2.229,6.88],[-2.181,6.54],[-2.254,2.01],led,LAMP,.024)
     for(let j=0;j<2;j++){
        const u=6.11+j*.67
        hood([-2.219,u],[-2.224,u+.42],[-1.56-j*.16,6.06+j*.35],[-1.55-j*.16,5.97+j*.26],j?led:0x67fcff,LAMP,.022)
     }
     hood([-2.246,.02],[-2.031,.798],[-1.03,1.28],[-1.12,.03],carbon,CFP,.015)
   }else if(type===5){
     hood([-2.299,4.12],[-2.26,7.66],[-1.782,6.93],[-1.91,4.148],black,PIANO,.012)
     for(let j=0;j<4;j++){
       const z=-2.25+j*.082
       hood([z,4.37],[z-.014,7.14],[z+.031,7.17],[z+.056,4.4],j===0?0x66eaff:led,LAMP,.021)
     }
     hood([-2.3,.74],[-2.3,1.41],[-.74,1.76],[-.74,.82],0x090c15,PIANO,.011)
   }else if(gt){
     hood([-2.298,2.241],[-2.298,7.539],[-2.025,7.273],[-2.133,2.535],black,PIANO,.011)
     for(let j=0;j<2;j++){
       let z=-2.264+.078*j
       hood([z,2.42],[z+.039,7.1],[z+.082,7.06],[z+.034,2.43],led,LAMP,.019)
     }
   }else{
     const start=nova?3.478:2.494
     hood([-2.291,start],[-2.29,7.857],[-1.831,6.691],[-2.101,4.431],0x050c1b,PIANO,.012)
     hood([-2.283,start+.084],[-2.279,7.212],[-1.9,6.453],[-2.121,4.544],0x060819,0,.016)
     hood([-2.269,start+.161],[-2.26,6.561],[-2.207,6.47],[-2.222,start+.319],0xcfffff,LAMP,.022)
     hood([-2.26,6.529],[-2.265,7.139],[-1.907,6.622],[-1.968,6.09],white,LAMP,.022)
     for(let i=0;i<3;i++){
       const u=4.26+i*.57
       hood([-2.192+i*.017,u-.23],[-2.191+i*.017,u+.063],[-2.086+i*.051,u+.378],[-2.146+i*.033,u+.28],i%2===0?led:0xa2eaff,LAMP,.026)
     }
   }
 }
 g.box([0,.21,0],[1.73,.115,4.31],black)
 for(let a of [zf,zr])g.box([0,.355,a],[1.565,.364,.852],black)
 nose(g,type,panel,low)
 tail(g,type,panel,low)
 cabin(g,type,surf,side,low)
 aero(g,type,low)
 return g.build()
}


function nose(g,type,panel,low){
 const gt=type===1||type===3,nova=type===2||type===5
 for(let s of sides){
   const q=(x,y,z=0)=>[x*s,y,-2.31-z-.079*(1-x)]
   let ring=panel(-2.30,s)
   const upper=ring.slice(0,9),middle=upper.map(([x,y,z])=>q(Math.abs(x),y-.061)),lower=upper.map(([x])=>q(Math.abs(x),.175,-.04))
   g.strip(upper,middle,white,BODY)
   g.strip(middle,lower,0xe5e5e5,BODY)
   g.strip([ring[8],ring[12]],[middle[middle.length-1],lower[lower.length-1]],0xd4d6de,BODY)
   let h=gt?.519:nova?.315:.396
   // A deep centre grille and two independent ducts
   g.quad(q(0,h,.022),q(gt?.413:.268,h,.02),q(.514,.185,.02),q(0,.185,.022),black,CFP)
   g.quad(q(0,h-.021,.024),q(gt?.404:.253,h-.021,.024),q(.455,.209,.024),q(0,.209,.024),black)
   if(!low){
     for(let j=0;j<(gt?6:4);j++){
       let y=.221+j*(h-.246)/(gt?5:3)
       g.beam(q(0,y,.027),q(lerp(.453,gt?.38:.24,(y-.221)/(h-.221)),y,.027),.012,.009,dark,CFP)
     }
   }
   const inner=gt?.535:nova?.31:.398,bot=gt?.574:.53
   g.quad(q(inner,.466,.024),q(.983,gt?.536:.49,.02),q(.911,.22,.024),q(bot,.184,.027),0x1a1f2e,PIANO)
   g.quad(q(inner+.075,.437,.031),q(.934,gt?.519:.458,.031),q(.879,.259,.032),q(bot+.028,.213,.034),black)
   for(let j=0;j<3;j++){
     let t=j/3
     g.beam(q(lerp(inner+.096,bot+.046,t),.415-.175*t,.038),q(.909-.032*t,.423-.175*t,.037),.016,.02,carbon,CFP)
   }
   g.quad(q(.91,.49,.042),q(.977,.497,.041),q(.937,.246,.063),q(.817,.193,.064),white,BODY)
   g.quad(q(.974,.362,.044),q(1.04,.483,-.081),q(1.059,.18,-.047),q(.938,.183,.042),white,BODY)
   g.quad(q(.974,.351,.044),q(1.04,.482,-.081),q(1.037,.585,-.155),q(.957,.46,.039),white,BODY)
   // splitter, lip and dive planes
   let edge=[q(0,.105,.087),q(.474,.106,.103),q(.992,.127,.089),q(1.114,.147,-.081),q(1.108,.143,-.379),q(.735,.13,-.422),q(0,.112,-.347)]
   g.extrude(edge,[0,.067,0],carbon,CFP)
   g.strip(edge.slice(0,4).map(p=>plus(p,[0,.051,-.002])),edge.slice(0,4).map(p=>plus(p,[0,.067,-.002])),0x44eeff,12)
   g.quad(q(0,.17,.079),q(.49,.169,.084),q(.411,.207,.066),q(0,.206,.068),black,PIANO)
   g.tri(q(.422,.176,.084),q(.573,.166,.092),q(inner,.481,.043),white,BODY)
   g.beam(q(.959,.411,.061),q(.91,.255,.084),.013,.023,0x55eaff,12)
   g.beam(q(.907,.255,.084),q(.79,.195,.085),.012,.017,0x5aecff,12)
   g.tri(q(.528,.175,.085),q(1.022,.191,.073),q(.889,.247,.063),white,BODY)
   if(!low){
     for(let k=0;k<2;k++){
       let y=.251+k*.083
       g.extrude([q(.945,y,.043),q(1.095,y,-.069),q(1.099,y+.051,-.221)],[0,.014,0],carbon,CFP)
     }
     const y=gt?.603:nova?.409:.473
     g.beam(q(0,y,.016),q(.066,y,.016),.008,.016,aluminium,POLISH)
     g.beam(q(.064,y,.017),q(0,y-.052,.017),.008,.014,aluminium,POLISH)
   }
 }
}
function tail(g,type,panel,low){
 const gt=type===1||type===3,nova=type===2||type===5
 let h=gt?.948:.873
 for(let s of sides){
    const q=(x,y,z=0)=>[s*x,y,2.263+z+.032*(1-x)]
    let ring=panel(2.26,s)
    const upper=ring.slice(0,9),m=upper.map(([x,y])=>q(Math.abs(x),y-.048)),bottom=upper.map(([x])=>q(Math.abs(x),.201,-.046))
    g.strip(upper,m,white,BODY);g.strip(m,bottom,0xc5c9d0,BODY)
    g.strip([ring[8],ring[12]],[m[m.length-1],bottom[bottom.length-1]],0xbcbec6,BODY)
    g.quad(q(0,h,.027),q(.98,h-.063,.027),q(.901,.606,.028),q(0,.633,.029),0x070a13,PIANO)
    g.quad(q(0,.588,.031),q(.899,.547,.032),q(.96,.174,.044),q(0,.171,.046),carbon,CFP)
    if(!low)sticker(g,'mesh',q(.292,.544,.04),q(.861,.514,.04),q(.808,.385,.04),q(.356,.375,.04))
    g.quad(q(.809,.588,.042),q(1.012,.651,.012),q(1.024,.299,.046),q(.882,.254,.064),white,BODY)
    g.quad(q(.998,.651,.015),q(1.081,.712,-.227),q(1.066,.189,-.27),q(.995,.217,.046),white,BODY)
    // Luminous tail signature and brake strips
    if(type===3){
       for(let j=0;j<3;j++){
         const x=.326+j*.207
         g.quad(q(x,.889,.062),q(x+.157,.875,.062),q(x+.085,.668,.064),q(x-.043,.68,.064),0xff2028,TAIL)
         g.beam(q(x+.01,.865,.065),q(x+.11,.854,.065),.012,.028,0xffada1,TAIL)
       }
       g.beam(q(.276,.646,.059),q(.907,.61,.055),.014,.019,0xff6413,TAIL)
    }else if(type===4){
       for(let j=0;j<2;j++){
         let y=.871-.079*j
         chain(g,[q(.104,y-.12,.058),q(.534,y-.103,.058),q(.912,y+.044,.058),q(1.025,y+.173,.027)],.019,0xff0763,TAIL,6)
       }
       g.beam(q(.288,.649,.067),q(.54,.658,.067),.018,.023,0xb0faff,12)
    }else if(type===5){
       for(let j=0;j<2;j++){
         let x=.53+.265*j
         const circle=(r,h)=>sample(u=>q(x+r*Math.cos(u*TAU),.732+h*Math.sin(u*TAU),.081),low?10:22)
         g.strip(circle(.126,.114),circle(.081,.069),0xff1026,TAIL)
         g.strip(circle(.103,.092),circle(.094,.081),0xff9574,TAIL)
       }
       g.beam(q(.09,.775,.072),q(.432,.775,.072),.017,.025,0xff1225,TAIL)
    }else if(gt){
       for(let k=0;k<2;k++){
         let x=.541+k*.254
         g.rod(q(x,.757,.03),q(x,.757,.091),.122,0x361021,CFP,low?12:28)
         g.rod(q(x,.757,.092),q(x,.757,.116),.099,0xff1238,TAIL,low?12:28)
         g.rod(q(x,.757,.118),q(x,.757,.122),.070,0x400625,PIANO,low?12:28)
         g.rod(q(x,.757,.123),q(x,.757,.128),.027,0xff3545,TAIL,12)
       }
    }else{
       let y=nova?.843:.804,red=nova?0xff1551:0xff0927
       g.quad(q(.12,y-.031,.046),q(.92,y-.022,.046),q(.936,y+.018,.046),q(.12,y-.012,.046),red,TAIL)
       g.quad(q(.12,y-.023,.048),q(.918,y-.007,.048),q(.928,y+.005,.048),q(.123,y-.015,.048),0xff9485,TAIL)
       let n=nova?5:3
       for(let j=0;j<n;j++){
         let x=.85-j*(nova?.117:.15)
         g.quad(q(x,y-.022,.053),q(x+.066,y-.02,.053),q(x-.041,y-.119+j*.009,.053),q(x-.118,y-.12+j*.009,.053),red,TAIL)
       }
       g.beam(q(.22,y-.13,.046),q(.76,y-.151,.046),.018,.015,red,TAIL)
    }
    g.quad(q(0,.626,.044),q(.924,.574,.046),q(.99,.53,.051),q(0,.576,.052),white,BODY)
    g.beam(q(0,.107,.051),q(.942,.101,.068),.158,.068,carbon,CFP)
    g.quad(q(.878,.154,.054),q(1.156,.124,.059),q(1.128,.204,-.418),q(.919,.258,-.141),black,PIANO)
    for(let x of [.108,.313,.503,.888]){
      g.extrude([q(x,.093,.144),q(x,.318,.052),q(x,.268,-.169),q(x,.074,-.182)],[.023*s,0,0],dark,CFP,black)
    }
    g.beam(q(.063,.176,.085),q(.892,.168,.092),.033,.021,0x13c4ff,12)
    // Exhaust rings
    const pipe=(x,y,r)=>{
      let m=low?10:24
      g.rod(q(x,y,-.117),q(x,y,.135),r*1.23,black,METAL,m)
      g.rod(q(x,y,.131),q(x,y,.151),r*1.11,aluminium,POLISH,m)
      g.rod(q(x,y,.156),q(x,y,.158),r*.94,0x05609f,6,m)
      g.rod(q(x,y,.159),q(x,y,.161),r*.80,0x27ecff,12,m)
      g.rod(q(x,y,.162),q(x,y,.166),r*.59,0x080d32,0,m)
    }
    if(type===4){pipe(.681,.302,.107);pipe(.891,.318,.068)}else if(gt){pipe(.631,.281,.081); pipe(.811,.281,.075)}else if(nova)pipe(.356,.429,.115);else pipe(.666,.313,.119)
 }
 g.box([0,.474,2.345],[.556,.183,.083],carbon,CFP)
 sticker(g,"plate"+type,[-.257,.541,2.39],[.257,.541,2.39],[.257,.406,2.39],[-.257,.406,2.39])
 sticker(g,'logo',[-.081,.815,2.353],[.081,.815,2.353],[.081,.711,2.353],[-.081,.711,2.353])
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
   if(gt)pillar(roof,.052,.319,white,0,.009)
   if(nova)pillar(roof,.044,.2,white,TRIM,.012)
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
   if(!gt)for(let j=0;j<(low?4:7);j++){
     let v=.237+j*(low?.184:.105)
     g.grid(5,1,(u,w)=>plus(rear(u*.831,v+w*.074),[0,.03,.008]),carbon,CFP)
   }
   g.quad(surf(s,1.676,.084,.015),surf(s,1.676,3.45,.015),surf(s,2.094,3.64,.01),surf(s,2.094,.084,.015),carbon,CFP)
   if(!low)for(let j=0;j<4;j++){
     let z=1.704+j*.096
     g.beam(surf(s,z,.29,.029),surf(s,z,3.26,.037),.058,.02,dark,METAL)
   }
   // mirrors
   const p=(x,y,z)=>[x*s,y,z]
   const z=gt?-.44:-.615
   let A=side(s,z,.84),B=p(1.136,.984+(gt?.044:0),z+.034)
   g.beam(A,B,.057,.045,carbon,PIANO)
   g.beam(p(.829,.909,z-.066),B,.031,.045,carbon,CFP)
   g.oval(B,[.164,.063,.089],black,PIANO,low?6:14,low?4:8)
   g.oval(plus(B,[0,.027,-.015]),[.155,.048,.081],white,BODY,low?6:14,low?4:7)
   g.oval(plus(B,[0,.001,.062]),[.135,.048,.025],0x8397ac,POLISH,10,5)
   if(!low)g.beam(plus(B,[s*.068,.007,-.082]),plus(B,[s*.147,.007,-.045]),.008,.009,led,LAMP)
 }
}
function aero(g,type,low){
 if(type>=3)return racingKit(g,type,low)
 const gt=type===1||type===3,nova=type===2||type===5
 const h=gt?1.338:nova?1.139:1.259,z=gt?2.127:nova?2.195:2.166
 const w=gt?1.159:nova?1.091:1.208
 for(let s of sides){
    const p=(x,y,Z)=>[x*s,y,Z]
    let x=gt?.682:nova?.817:.516
    g.extrude([p(x,.905,1.824),p(x,.918,2.095),p(x,h,z+.107),p(x,h,z-.019)],[s*.043,0,0],carbon,CFP)
    if(!low)g.beam(p(x+.051,.981,2.002),p(x+.051,h,z+.053),.029,.013,aluminium,METAL)
    const wing=(x,t)=>p(x*w,h+.041*x*x+.055*t*t,z-.198+.335*t-.078*x*x)
    g.grid(6,4,wing,carbon,CFP)
    g.grid(6,4,(x,t)=>plus(wing(x,t),[0,-.038,0]),black,CFP)
    for(let j of [0,1])g.grid(6,1,(x,v)=>plus(wing(x,j),[0,-.039*v,0]),j?0x18ddff:carbon,j?12:PIANO)
    let end=[p(w,h+.102,z-.34),p(w,h+.174,z+.114),p(w,h+.01,z+.135),p(w,h-.114,z-.129),p(w,h-.09,z-.295)]
    g.extrude(end,[s*.033,0,0],carbon,CFP)
    g.quad(p(w+.035,h+.091,z-.325),p(w+.035,h+.157,z+.11),p(w+.035,h+.128,z+.11),p(w+.035,h+.046,z-.305),white,BODY)
    if(!low){
       let u=w+.037
       const pts=[p(u,h+.041,z-.179),p(u,h+.067,z+.047),p(u,h-.011,z+.042),p(u,h-.039,z-.18)]
       sticker(g,'name'+type,...(s<0?pts:[pts[1],pts[0],pts[3],pts[2]]))
    }
 }
 if(!low)sticker(g,'brand',[-.39,h+.058,z+.119],[.39,h+.058,z+.119],[.39,h+.025,z-.005],[-.39,h+.025,z-.005])
}


// Each kit has its own profile when seen from the chase camera.
function racingKit(g,type,low){
 const hornet=type===3,phantom=type===4
 if(hornet){
   g.box([0,1.503,.303],[.486,.123,.712],carbon,CFP)
   g.box([0,1.5,-.061],[.428,.068,.024],black,PIANO)
   g.box([0,1.539,-.063],[.447,.013,.021],white,TRIM)
 }else if(!phantom){
   const blade=[[-.023,1.17,.32],[-.023,1.352,.67],[-.023,1.426,2.307],[-.023,.897,2.21],[-.023,.908,1.373]]
   g.extrude(blade,[.046,0,0],white,BODY)
   g.beam([0,1.352,.68],[0,1.428,2.307],.057,.021,0x65faff,12)
 }
 for(let s of sides){
   const p=(x,y,z)=>[x*s,y,z]
   if(phantom){
      // Split crescent wings over two buttresses, open at the centre.
      const tip=(u,v)=>p(.256+.941*u,1.087+.307*u*u+.046*v,2.289-.525*u*u-.249*(1-v))
      g.grid(12,4,tip,white,BODY)
      g.grid(12,4,(u,v)=>plus(tip(u,v),[0,-.05,0]),carbon,CFP)
      g.grid(12,1,(u,v)=>plus(tip(u,1),[0,-.045*v,.006]),0x7bfcff,12)
      g.extrude([p(.73,.938,1.39),p(.757,1.019,2.2),p(.865,1.269,2.11),p(.861,1.258,1.924)],[s*.058,0,0],carbon,CFP)
      g.extrude([p(.89,.986,1.264),p(1.193,1.37,1.594),p(1.192,1.439,1.777),p(1.024,1.004,2.289)],[s*.027,0,0],white,BODY)
      g.beam(p(1.211,1.422,1.763),p(1.064,1.059,2.235),.026,.023,0xf345ff,12)
      g.tri(p(.27,1.132,.82),p(.788,1.041,1.627),p(.282,1.15,1.121),white,TRIM)
   }else{
      const height=hornet?1.495:1.376,w=hornet?1.157:1.197
      const upright=hornet?.855:.484
      g.extrude([p(upright,.893,1.623),p(upright,.92,2.19),p(upright,height,2.34),p(upright,height,2.111)],[s*.057,0,0],carbon,CFP)
      for(let j=0;j<(hornet?2:1);j++){
         const H=height-j*.163
         const a=(t,k)=>p(w*t,H+.02*t-.043*Math.sin(PI*k),2.305-.371*(1-k)-.06*t*t-.073*j)
         g.grid(6,6,a,carbon,CFP)
         g.grid(6,6,(u,v)=>plus(a(u,v),[0,-.031,0]),carbon,CFP)
         g.beam(a(0,1),a(1,1),.026,.023,hornet?0xffc92f:0xff1544,hornet?12:TAIL)
      }
      const side=[p(w,height+.073,1.732),p(w,height+.156,2.33),p(w,height-.156,2.384),p(w,height-.267,2.033)]
      g.extrude(side,[.043*s,0,0],white,hornet?BODY:PIANO)
      for(let j=0;j<3;j++)g.beam(p(w+.053,height-.073,1.884+j*.109),p(w+.053,height+.06,1.984+j*.109),.019,.041,hornet?carbon:led,hornet?CFP:12)
      if(!low)sticker(g,'brand',p(.075,height+.016,2.258),p(.74,height+.018,2.239),p(.74,height-.012,2.145),p(.075,height-.016,2.15))
   }
   // Outboard blades and the small air guides ahead of the rear tyres.
   g.extrude([p(1.067,.16,-.789),p(1.178,.193,.671),p(1.109,.51,.85),p(1.025,.276,.151)],[s*.015,0,0],white,BODY)
   g.beam(p(1.088,.163,-.78),p(1.187,.19,.68),.016,.031,phantom?0xff59cc:0x61faff,12)
   if(!hornet)for(let j=0;j<2;j++){
      g.extrude([p(.925,.18+.09*j,-2.415),p(1.189,.247+.09*j,-2.138),p(1.121,.379+.09*j,-1.983)],[0,.024,0],carbon,CFP)
   }
 }
}
