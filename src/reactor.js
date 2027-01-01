import {PI,TAU,add,lerp,mix3,plus,up} from './util.js'
import {W,K,C,D,Ti,PAINT,CF,STEEL,CHROME,PIANO,ION,CORE,ALLOY,LASER,FROST,
  steps,bevel,inset,strokes,halo,patch,fixing,grille} from './metalwork.js'

// An inset turbine under a segmented armour ring. Coordinates follow the
// slope of the actual engine cover, including the outside of the twin banks.
function rotor(g,deck,x,z,r,low,shape,phase=0,aspect=1){
 const p=(a,b,d)=>deck(x+a*r,z+b*r*aspect,d)
 const n=shape|| (low?14:32)
 const rim=(r,a,b,d,col,t,n0=n)=>halo(g,p,r,r,a/r,b,d,col,t,n0,phase)
 patch(g,p,1.21,1.21,.036,K,0,n,phase)
 rim(1.21,1.105,.037,.065,0x5a626f,STEEL)
 rim(1.108,.95,.065,.07,C,CF)
 rim(.966,.919,.071,.073,W,ION)
 rim(.925,.81,.069,.039,D,CHROME)
 patch(g,p,.834,.834,.043,W,CORE,low?12:28)
 rim(.445,.401,.045,.053,W,ION,20)
 rim(.338,.265,.045,.062,Ti,STEEL,10)
 patch(g,p,.271,.271,.063,W,ION,10)
 patch(g,p,.12,.12,.065,W,LASER,8)
 if(low)return
 const m=shape||10
 for(let i=0;i<m;i++){
    let a=phase+(i+.07)*TAU/m,b=a+.842*TAU/m
    const v=(theta,h,d)=>p(h*Math.cos(theta),h*Math.sin(theta),d)
    const path=[v(a,1.16,.063),v(b,1.16,.063),v(b,.99,.073),v(a,.99,.073)]
    bevel(g,path,up,.012,i%2?0x606777:W,i%2?STEEL:ALLOY,.081)
    g.quad(v(a,1.18,.059),v(b,1.18,.059),v(b,1.124,.076),v(a,1.124,.076),Ti,CHROME)
    if(i%2===1)halo(g,p,.846,.846,.936,.057,.057,W,LASER,3,a,.44*TAU/m)
 }
}

export function powerDeck(g,type,s,rear,roof,surf,low){
 const p=(u,v,h=.014)=>add(rear(u,v),up,h)
 const depth=rear(0,1)[2]-rear(0,0)[2]
 const width=Math.abs(rear(1,.5)[0])
 const deck=(x,z,h)=>p(s*x/width,.55+z/depth,h+.019)
 const slab=(arr,d=.018,c=C,t=CF,dh=.013)=>bevel(g,arr.map(q=>p(q[0],q[1],q[2]??d)),up,dh,c,t,.087,D,STEEL)
 // Raised hatch surrounded by body-colour buttresses with exposed latches.
 g.grid(low?3:8,low?3:9,(u,v)=>p(u*.805,.105+v*.915,.021),C,CF)
 const fin=[.052,.026,.081,.038,.059,.088][type]
 const outside=[p(.766,.035,.022),p(.916,.066,.028),surf(s,1.74,4.74,.026),p(.824,.916,.04+fin)]
 bevel(g,outside,up,.017,W,PAINT,.09)
 const upper=steps(low?4:10,u=>p(.784-.118*u,.08+.87*u,.046+u*fin))
 const lower=steps(low?4:10,u=>p(.904+.042*u,.08+.87*u,.05))
 g.strip(upper,lower,W,PAINT)
 g.strip(upper,upper.map(a=>add(a,up,-.068)),C,PIANO)
 inset(g,upper,up,.008,W,ION,.002)
 if(!low){
   for(let k=0;k<3;k++){
      let u=.302+k*.137
      const x=.812,z=u+.015
      slab([[x,z,.064+fin*z],[.897,z+.04,.055],[.885,z+.083,.055],[x-.008,z+.036,.064+fin*z]],0,K,PIANO,.004)
   }
   for(let v of [.15,.86])fixing(g,(a,b,d)=>p(.85+a/width,v+b/depth,d),.014,.069+fin*v*.41)
 }
 const line=(path,r=.011,t=ION,dh=.056)=>inset(g,path.map(([u,v])=>p(u,v,dh)),up,r,W,t)
 if(type===0){
    // Falcon: an octagonal single core crossed by two sets of ejector rails.
    if(s===1)rotor(g,deck,0,0,.278,low,8,PI/8)
    for(let j=0;j<3;j++){
       let v=.125+j*.062
       slab([[.01,v],[.482+j*.09,v+.024],[.57+j*.076,v+.062],[.037,v+.044]],.036,j===0?W:0x414d62,j===0?ALLOY:STEEL)
    }
    line([[.02,.221],[.275,.228],[.57,.421],[.585,.657],[.345,.827],[.092,.87],[.092,1.016]],.013)
    slab([[.124,.897],[.615,.74],[.506,.978],[.128,1.044]],.038,D,STEEL)
    line([[.228,.905],[.436,.829],[.341,.964]],.009,ION,.062)
 }else if(type===1){
    // A linked pair of cold turbines with a transverse coolant bridge.
    rotor(g,deck,s*.222,.018,.168,low,0)
    for(let j=0;j<3;j++){
       let v=.124+j*.064
       slab([[0,v],[.685,v-.035],[.626,v+.018],[0,v+.049]],.038,j===1?W:0x344056,j===1?ALLOY:STEEL)
    }
    line([[.008,.337],[.168,.302],[.606,.302],[.694,.382]],.009)
    line([[.022,.337],[.022,.75],[.217,.857],[.634,.857]],.011)
    slab([[.049,.798],[.395,.877],[.673,.866],[.676,.997],[.052,.987]],.037,W,PAINT)
    line([[.079,.854],[.257,.927],[.627,.923]],.009,ION,.06)
 }else if(type===2){
    if(s===1)rotor(g,deck,0,.057,.234,low,6,PI/6,1.39)
    slab([[.04,.092],[.565,.103],[.718,.335],[.446,.54],[.386,.311]],.04,W,PAINT)
    line([[.042,.192],[.322,.234],[.551,.438],[.534,.786],[.221,.95]],.013,ION,.064)
    if(!low)for(let j=0;j<3;j++){
       const y=.457+j*.111
       slab([[.497,y+.091],[.675,y],[.67,y+.068],[.494,y+.123]],.045,Ti,STEEL)
    }
    line([[.612,.212],[.655,.307],[.612,.345]],.011,ION,.059)
 }else if(type===3){
    // A honeycomb of three cells with a trapezoid carbon ram-air scoop.
    if(s===1)rotor(g,deck,0,-.145,.158,low,6,0)
    rotor(g,deck,.224*s,.149,.151,low,6,0)
    line([[.687,.349],[.501,.143],[.183,.143]],.011)
    line([[.014,.678],[.014,.798],[.327,.96],[.577,.953]],.014)
    const a=[0,1.553,.093],b=[s*.279,1.529,.113],c=[s*.328,1.45,.122],d=[0,1.47,.088]
    const m=roof(.559,.953),n=roof(0,.98)
    g.quad(a,b,m,n,W,PAINT)
    g.quad(b,c,roof(.594,.749),m,C,CF)
    grille(g,a,b,c,d,.47,.126)
    g.beam(a,b,.029,.019,C,CF)
    g.beam(b,c,.024,.027,W,ALLOY)
    g.beam(c,d,.027,.014,K,PIANO)
    if(!low)g.beam([s*.071,1.542,.09],[s*.231,1.525,.102],.009,.009,W,ION)
 }else if(type===4){
    if(s===1)rotor(g,deck,0,-.084,.256,low,0,0,1.115)
    const wave=steps(low?6:19,u=>p(.456+.149*Math.sin(u*PI*1.54),.175+.791*u,.065))
    inset(g,wave,up,.041,D,STEEL)
    inset(g,wave,up,.02,W,ION,.003,.27)
    for(let j=0;j<3;j++){
       let v=.736+.077*j
       line([[.001,v+.061],[.126,v+.041],[.381-j*.059,v-.053]],.024,ALLOY,.056)
       line([[.001,v+.056],[.126,v+.036],[.38-j*.059,v-.058]],.006,ION,.063)
    }
 }else{
    // Two banks of six velocity stacks with the spine running between them.
    for(let k=0;k<6;k++){
       const v=.171+k*.127
       const a=p(.211,v,.041),b=p(.704,v+.036,.055),c=p(.678,v+.136,.059),d=p(.205,v+.102,.04)
       bevel(g,[a,b,c,d],up,.033,k%3===1?W:0x434b5b,k%3===1?ALLOY:STEEL,.126)
       line([[.311,v+.054],[.608,v+.088]],.012,ION,.094)
       if(!low){
          g.rod(p(.126,v+.021,.056),p(.273,v+.043,.09),.028,D,STEEL,8,.026)
          fixing(g,(x,z,h)=>p(.653+x/width,v+.098+z/depth,h),.012,.096)
       }
    }
    line([[.108,.165],[.109,.939]],.017,ION,.09)
 }
 // Exposed cooling plenum between engine hatch and the active rear wing.
 const a=surf(s,1.74,.14,.018),b=surf(s,1.75,4.03,.016),c=surf(s,2.185,3.93,.012),d=surf(s,2.17,.12,.014)
 grille(g,a,b,c,d,.85,.56)
 let count=low?2:5
 for(let j=0;j<count;j++){
    const z=1.784+j*.34/count
    g.beam(surf(s,z,.212,.032),surf(s,z+.065,3.941,.038),.041,.017,j===0?W:C,j===0?ALLOY:CF)
 }
}
