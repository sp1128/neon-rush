import {PI,TAU,lerp,smooth,mix3,add,plus,up} from './util.js'
import {W,K,C,D,Ti,PAINT,CF,STEEL,CHROME,PIANO,ALLOY,ION,LASER,FROST,
 closed,steps,bevel,grille,halo,patch,fixing,inset,strokes} from './metalwork.js'
import {rectUV,sticker} from './finish.js'

export function overfender(g,type,s,axle,low){
 const sideAxis=[s,0,0],track=axle<0?1.143:1.176
 const n=low?10:type===3?15:31
 const extra=[.035,.018,.043,.054,.022,.054][type]
 const arc=(u,dr,h)=>{
    const a=lerp(-.034,PI+.034,u),k=Math.sin(a)
    const r=.449+dr*(type===3?.96+.12*Math.abs(Math.cos(a)):.86+.118*k)
    let z=axle-r*Math.cos(a)
    const dy=.402+r*Math.sin(a)
    return [s*(track+extra*.48+.018*k+h-.057*Math.pow(1-k,2)),dy,z]
 }
 const inside=steps(n,u=>arc(u,-.005,-.006))
 const bead=steps(n,u=>arc(u,.01,.006))
 const outer=steps(n,u=>arc(u,.045+extra*.66,.009))
 const flange=steps(n,u=>arc(u,.076+extra*.79,-.071))
 g.strip(inside,bead,C,CF)
 g.strip(bead,outer,type===3||type===0?0x262d40:W,type===3||type===0?CF:PAINT)
 g.strip(outer,flange,W,PAINT)
 g.strip(inside,inside.map(p=>add(p,sideAxis,-.127)),K,0)
 for(let index of [0,n]){
   const a=inside[index],b=outer[index],c=flange[index]
   const base=p=>[p[0],.176,p[2]]
   g.quad(a,b,base(b),base(a),C,CF)
   g.quad(b,c,base(c),base(b),W,PAINT)
 }
 if(low)return
 const line=steps(n,u=>arc(u,.017,.011))
 inset(g,line,sideAxis,.004,Ti,STEEL)
 if(type===0||type===3||type===5){
   for(let i=0;i<7;i++){
      const u=.052+.149*i
      const pos=arc(u,.038,.012)
      fixing(g,(a,b,d)=>plus(pos,[s*d,b,a]),type===3?.014:.011,.003)
   }
 }else{
   for(let k=0;k<3;k++){
      let start=(axle>0?.123:.682)+k*.062
      inset(g,steps(5,u=>arc(start+u*.048,.022,.012)),sideAxis,.006,W,k===0?ALLOY:ION)
   }
 }
 // Louvres let the air escape above the trailing edge of each front tyre.
 if(axle<0)for(let k=0;k<3;k++){
    let t=.586+k*.063
    const a=arc(t,.046,0),b=arc(t+.039,.071,-.019),r=[s*.018,.025,.101]
    g.quad(a,b,plus(b,r),plus(a,r),C,CF)
    g.beam(plus(a,r),plus(b,r),.012,.006,Ti,STEEL)
 }
}

// Shaped side blades, aerodynamic fences and the layered underfloor rail.
function sill(g,type,s,from,to,low){
 const p=(z,y,x)=>[s*x,y,z],dir=[s,0,0]
 const r=to-.016,l=from+.012
 const plans=[
    [[l,.161,1.129],[-.294,.118,1.109],[.326,.118,1.136],[r,.213,1.21]],
    [[l,.173,1.112],[-.53,.139,1.113],[.347,.133,1.112],[r,.193,1.146]],
    [[l,.145,1.168],[-.321,.126,1.106],[.456,.12,1.158],[r,.186,1.199]],
    [[l,.12,1.156],[-.576,.113,1.157],[.489,.113,1.156],[r,.142,1.195]],
    [[l,.205,1.124],[-.283,.135,1.089],[.376,.138,1.154],[r,.28,1.219]],
    [[l,.107,1.178],[-.368,.144,1.148],[.277,.117,1.144],[r,.15,1.226]]
 ]
 let edge=plans[type].map(a=>p(...a))
 const ceiling=edge.map(a=>add(a,up,.061))
 g.strip(edge,ceiling,C,CF)
 g.strip(edge,edge.map(a=>[s*.796,a[1],a[2]]),K,0)
 g.strip(ceiling,ceiling.map(a=>[s*.8,a[1],a[2]]),C,CF)
 const led=edge.map(a=>plus(a,[s*.004,.028,0]))
 inset(g,led,dir,.012,W,ION)
 const top=[p(l,.277,1.046),p(-.554,.245,1.049),p(.244,.225,1.081),p(r,.358,1.121)]
 g.strip(edge.map(a=>add(a,up,.058)),top,W,PAINT)
 g.strip(top,top.map(a=>add(a,dir,-.24)),C,CF)
 let fins=[2,1,3,2,1,3][type]
 for(let j=0;j<(low?1:fins);j++){
    let z=r-j*.157,x=1.213-j*.024,y=[.471,.319,.617,.398,.566,.522][type]-j*.088
    const path=[p(z-.493,.21+.029*j,x-.12),p(z-.031,.207+.046*j,x),p(z,y,x-.044),p(z-.16,y-.093,x-.039)]
    bevel(g,path,dir,.014,j===0&&type!==3?W:C,j===0&&type!==3?PAINT:CF,.056,0x3a4252,STEEL)
    inset(g,path.slice(1,3),dir,.009,W,j?ALLOY:ION,.017)
 }
 if(!low){
   const n=type===3?7:4
   for(let k=0;k<n;k++){
      const z=l+.101+k*.081
      let a=p(z,.24,1.154),b=p(z+.034,.203,1.16)
      inset(g,[a,b],dir,.01,W,k===0?ION:ALLOY)
   }
 }
}

export function shoulder(g,type,s,side,zf,zr,low){
 const dir=[s,0,0]
 const p=(z,y,d=.013)=>side(s,z,y,d)
 const l=zf+.465,r=zr-.48
 sill(g,type,s,l,r,low)
 const stripe=(a,b,c,d,col=C,t=CF,dh=.015,n=9,m=3)=>{
   g.grid(low?3:n,low?1:m,(u,v)=>p(...[0,1].map(k=>lerp(lerp(a[k],b[k],u),lerp(d[k],c[k],u),v)),dh),col,t)
 }
 function track(path,w=.009,col=W,t=ION,d=.033,fade=1){
    const pts=[]
    for(let j=1;j<path.length;j++){
       const a=path[j-1],b=path[j],n=low?1:Math.ceil(.95+Math.abs(b[0]-a[0])*10+Math.abs(b[1]-a[1])*10)
       for(let k=j===1?0:1;k<=n;k++) pts.push(p(lerp(a[0],b[0],k/n),lerp(a[1],b[1],k/n),d))
    }
    inset(g,pts,dir,w,col,t,0,fade)
 }
 function armour(coords,c=W,m=PAINT,off=.052,d=.025){
    const a=coords.map(q=>p(q[0],q[1],q[2]??off))
    return bevel(g,a,dir,d,c,m,.06,D,CF)
 }
 const width=[.39,.337,.428,.368,.346,.415][type],center=[-.29,-.186,-.326,-.183,-.275,-.363][type]
 const y=[.595,.57,.56,.586,.596,.537][type]
 const z0=center-width*.607,z1=center+width*.605
 const deco=(id,z,y,w,h,o=.027,c=W,skew=0,n=8,m=3)=>{
   g.grid(n,m,(u,v)=>p(z+(u-.5)*w*(-s)+(v-.5)*h*skew*s,y-v*h,o),c,7,(u,v)=>rectUV(id,u,v))
 }
 // Fences at the trailing edge of the front arch.
 stripe([l-.035,.678],[l+.265,.589],[l+.326,.294],[l,.259],C,CF)
 if(!low){
    for(let k=0;k<(type===1?2:3);k++){
       const a=l+.061+.066*k
       armour([[a,.674,.036],[a+.038,.641,.033],[a+.169,.362+.026*k,.042],[a+.077,.371+.021*k,.057]],k===0?W:C,k===0?ALLOY:CF,.04,.019)
    }
    const seam=[[z0-.02,.807],[z0-.03,.68],[z0-.1,.438],[z0-.045,.287],[.004,.296],[.44,.599],[.522,.737],[.48,.81]]
    track(seam,.004,C,0,.011)
 }
 // Full-depth mid-engine cooling tunnel. Every neutral colour, including
 // gloss white and black, keeps the same high-contrast racing number.
 const plan=[
   [[.039,.599],[r,.842],[r-.217,.286],[-.42,.255]],
   [[.18,.532],[r-.09,.671],[r-.161,.299],[-.06,.264]],
   [[.005,.542],[r,.856],[r-.17,.319],[-.436,.246]],
   [[.219,.628],[r-.031,.709],[r-.077,.289],[.102,.259]],
   [[-.036,.452],[r,.879],[r-.297,.256],[-.471,.242]],
   [[-.109,.638],[r,.817],[r-.099,.293],[-.357,.219]]
 ][type]
 stripe(...plan,0x080f1d,CF,.02)
 if(type===0){
    stripe([l,.431],[r,.804],[r-.263,.564],[l+.129,.283],W,ALLOY,.029)
    track([[-.53,.411],[.281,.602],[r,.839]],.011,W,ION,.042,.61)
    armour([[-.234,.28,.103],[.23,.477,.133],[r,.824,.057],[r-.184,.587,.116],[.156,.338,.144]],W,PAINT)
    armour([[.315,.297,.115],[r-.173,.668,.116],[r-.061,.706,.073],[r-.279,.299,.133]],W,ALLOY)
    if(!low)for(let i=0;i<3;i++)track([[.084+.108*i,.527+.031*i],[.292+.118*i,.539+.045*i]],.01,C,PIANO,.084,.71)
 }else if(type===1){
    stripe([l,.393],[r,.466],[r,.291],[l,.256],C,PIANO,.029)
    track([[l+.179,.353],[-.179,.369],[.317,.447],[.727,.627]],.018,W,FROST,.047,.22)
    track([[l+.252,.304],[.121,.324],[.481,.431],[.785,.671]],.011,W,ION,.042,.66)
    armour([[.334,.297,.109],[r-.148,.571,.111],[r,.749,.05],[r-.074,.472,.088],[r-.258,.289,.129]],W,PAINT)
    if(!low)for(let j=0;j<3;j++)armour([[.191+j*.101,.673],[.256+j*.101,.689],[.308+j*.101,.519+j*.023],[.261+j*.101,.508+j*.022]],C,CF,.033,.019)
 }else if(type===2){
    stripe([l,.544],[r,.826],[r-.069,.711],[l+.099,.383],C,PIANO,.028)
    armour([[-.517,.297,.111],[.045,.384,.171],[r,.841,.05],[.597,.471,.152],[-.026,.306,.172]],W,PAINT)
    track([[-.11,.504],[.372,.615],[r,.816]],.014,W,ION,.065,.21)
    for(let j=0;j<2;j++){
       const z=.297+j*.21
       armour([[z,.359,.166],[z+.358,.649+j*.082,.077],[z+.212,.387,.148],[z-.153,.269,.164]],j?W:C,j?ALLOY:CF)
    }
 }else if(type===3){
    stripe([l,.359],[r,.473],[r,.239],[l,.216],C,PIANO,.037)
    armour([[.149,.654],[r-.076,.75],[r-.083,.301],[.12,.278]],K,CF,.041,.041)
    grille(g,p(.234,.608,.114),p(.668,.679,.115),p(.623,.338,.115),p(.201,.307,.119),.786,.592)
    if(!low)for(let j=0;j<4;j++){
       const z=.264+j*.093
       armour([[z,.602+j*.014],[z+.051,.605+j*.013],[z-.008,.355],[z-.078,.352]],W,ALLOY,.122,.021)
    }
    track([[.226,.649],[.631,.697],[.731,.643]],.011,W,ION,.131)
    for(let j=0;j<2;j++)track([[l+.043+j*.101,.776],[-.38+j*.109,.356]],.031,C,PIANO,.025)
 }else if(type===4){
    const wave=(o,h)=>steps(low?6:20,u=>p(-.73+1.657*u,.31+.512*Math.pow(u,3)+h,.116+.052*Math.sin(u*PI)+o))
    g.strip(wave(0,0),wave(-.048,.134),W,PAINT)
    inset(g,wave(.007,.012),dir,.012,W,ION)
    g.strip(wave(-.013,-.024),wave(-.001,-.079),C,CF)
    if(!low)inset(g,wave(.003,-.063),dir,.008,W,ALLOY)
    armour([[.472,.291,.126],[r,.856,.089],[r-.039,.661,.092],[r-.213,.231,.131]],W,PAINT)
 }else{
    stripe([l,.501],[r,.844],[r,.641],[l+.046,.341],C,CF,.031)
    track([[-.686,.438],[.125,.649],[.873,.805]],.014,W,ALLOY,.057)
    for(let j=0;j<3;j++){
       let v=.208+j*.194
       armour([[v-.251,.306,.107],[v+.228,.609+j*.065,.103],[v+.288,.588+j*.062,.103],[v-.088,.293,.148]],j===1?W:C,j===1?PAINT:CF)
       track([[v-.167,.305],[v+.228,.598+j*.065]],.01,W,ION,.149,.29)
    }
 }
 if(low)return
 // Series lockup, identification tab, model emblem and a quick-release handle.
 const h=width*.515
 const tab=[[z0+.027,y+h*.66],[z1+.039,y+h*.739],[z1-.024,y-h*.743],[z0-.021,y-h*.651]]
 stripe(...tab,0x0b0e1a,PIANO,.073,11,6)
 track([tab[0],tab[1]],.009,W,ALLOY,.079)
 track([[z0-.008,y-h*.643],[z0+.064,y-h*.639]],.01,W,ION,.083)
 deco('number'+type,center,y+h*.51,width*.879,h*.92,.101,W,.188,11,5)
 deco('name'+type,center+.046,y-h*.487,width*.562,.031,.089)
 const handle=[[.055,.73],[.279,.763]]
 track(handle,.021,K,PIANO,.031,.83)
 track(handle,.006,Ti,CHROME,.041,.72)
 // Place the individual machine crest on the broad rear haunch.
 deco('crest'+type,zr+.032,type===5?.976:1.014,.27,.123,.041,W,0,10,4)
 if(type!==4){
    const m=(z,y)=>[s*1.146,y,z]
    const l=-.543,w=.508
    const path=[m(l,.275),m(l+w,.275),m(l+w-.034,.205),m(l-.025,.205)]
    g.extrude(path,[-s*.101,0,0],C,CF,K)
    bevel(g,path,dir,.008,C,CF,.071,D,STEEL)
    const point=(u,v)=>[s*1.157,.263-.044*v,l+w*.484+(u-.5)*(-s)*.404]
    sticker(g,'small',point(0,0),point(1,0),point(1,1),point(0,1))
 }
}
