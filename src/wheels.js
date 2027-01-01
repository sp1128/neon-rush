import {Geo} from './geo.js'
import {W,K,C,D,Ti,CF,STEEL,CHROME,ION,PIANO,ALLOY,LASER,bevel,patch,halo,fixing,inset,steps} from './metalwork.js'
import {TAU,PI,lerp,plus,mix3} from './util.js'
import {rectUV} from './finish.js'
const carbon=0x0d101b,gun=0x293244,alloy=0xa7b2c2
// A positive X axle. The wheel centre sits just inside the painted shoulder.
export function wheel(type,low=false){
  let g=new Geo(),n=low?18:52
  const ray=(a,r,x)=>[x,r*Math.cos(a),r*Math.sin(a)]
  function ring(x,r,x2,r2,col,t,count=n){
    g.grid(count,1,(u,v)=>ray(TAU*u,lerp(r,r2,v),lerp(x,x2,v)),col,t)
  }
  const disc=(x,r,col,t,count=n)=>ring(x,.001,x,r,col,t,count)
  const profile=[[-.166,.303],[-.169,.351],[-.16,.381],[-.136,.396],[-.105,.401],[.104,.401],[.133,.397],[.154,.385],[.165,.354],[.164,.318],[.16,.299]]
  if(low){
    ring(-.16,.397,.133,.397,0x111622,5)
    ring(.133,.397,.166,.312,0x171a25,5)
  }else{
    g.grid(n,profile.length-1,(u,v,i,j)=>ray(u*TAU,profile[j][1],profile[j][0]),(u,v)=>v>.78?0x1d202a:0x111520,5)
    for(let x of [-.092,-.046,.046,.092])ring(x-.008,.4012,x+.006,.4012,0x070a0e,5)
    for(let i=0;i<46;i++){
      for(let s of [1,-1]){
        let a=i*TAU/46
        g.quad(ray(a,.4016,s*.078),ray(a+.018,.402,s*.078),ray(a+.086,.393,s*.142),ray(a+.05,.394,s*.142),0x080b12,5)
      }
    }
    ring(.166,.334,.166,.328,0x373949,5)
    ring(.165,.374,.165,.371,0x080b13,5)
    for(let a of [0,Math.PI]){
      g.grid(20,1,(u,v)=>ray(a+(u-.5)*.88,.369-.029*v,.1657),0xbbc1c6,7,(u,v)=>rectUV("tires",1-u,v))
      for(let s of [1,-1])for(let k=0;k<3;k++){
        let b=a+s*(.505+k*.052)
        g.quad(ray(b,.369,.166),ray(b+s*.032,.369,.166),ray(b+s*.054,.341,.166),ray(b+s*.022,.341,.166),0xb2c2cf,4)
      }
    }
  }
  disc(-.144,.34,carbon,5)
const p=(y,z,x)=>[x,y,z],out=[1,0,0]
  const sweep=(r,w,depth,c,m,a,l,count=8)=>halo(g,p,r,r,1-w/r,depth,depth,c,m,count,a,l)
  ring(.16,.319,.169,.312,0x505569,STEEL)
  ring(.169,.312,.175,.301,Ti,CHROME)
  ring(.175,.301,.17,.282,0x242936,CF)
  ring(.171,.283,.176,.276,W,ALLOY)
  ring(.175,.276,.069,.281,K,CF)
  disc(.057,.287,0x090c14,5)
  ring(.067,.259,.077,.249,0x5b6473,STEEL)
  ring(.077,.249,.077,.13,0x656974,STEEL)
  disc(.091,.138,C,CF,24)
  ring(.092,.131,.092,.126,Ti,CHROME,24)
  if(!low){
    for(let i=0;i<30;i++){
       const t=TAU*i/30
       for(let j=0;j<3;j++){
          const r=.178+j*.027,a=t+.041*j
          sweep(r+.006,.011,.078,K,0,a,.048,1)
       }
       if(i%3===0)sweep(.154,.014,.079,K,0,t,.115,2)
    }
    for(let j=0;j<3;j++){
       const r=.169+j*.028
       ring(.078,r,.078,r+.002,0x30333b,CF)
    }
    ring(.174,.299,.174,.289,W,ALLOY)
  }
  // Ribs taper from a recessed hub to the machined outer lip. Coordinates
  // are cylindrical to preserve true concentricity at every steering angle.
  const count=[5,5,9,6,4,7][type]
  for(let j=0;j<count;j++){
     const a=TAU*j/count
     const at=(angle,r,x=.175)=>ray(a+angle,r,x)
     const band=(arr,c=Ti,m=STEEL,depth=.012)=>{
        const points=arr.map(([b,r,x])=>at(b,r,x))
        if(low)return g.fan(points,c,m)
        return bevel(g,points,out,depth,c,m,.089,0x222a3c,CF)
     }
     const line=(path,w,col=Ti,k=CHROME,fade=1)=>inset(g,path.map(([b,r,x])=>at(b,r,x)),out,w,col,k,0,fade)
     if(type===0){
        band([[-.413,.051,.138],[.315,.059,.138],[.29,.204,.166],[.351,.301,.174],[.011,.299,.174],[-.04,.165,.16]],0x4b5160)
        band([[-.352,.069,.152],[-.204,.075,.155],[.128,.295,.184],[.03,.298,.184]],W,ALLOY,.006)
        if(!low){
           line([[.143,.071,.162],[.134,.18,.181],[.237,.289,.19]],.009,C,CF,.7)
           line([[.317,.298,.188],[.279,.215,.182],[.235,.097,.166]],.006,Ti,CHROME,.46)
        }
     }else if(type===1){
        for(let s of [-1,1]){
           band([[-.112*s,.062,.146],[.309*s,.06,.144],[.187*s,.162,.16],[.445*s,.285,.171],[.294*s,.289,.171],[.025*s,.17,.16]],Ti)
           if(!low)line([[.283*s,.076,.159],[.152*s,.163,.172],[.394*s,.282,.182]],.005,W,CHROME,.83)
        }
        band([[-.209,.103,.154],[0,.222,.171],[.206,.103,.154]],W,ALLOY)
        if(!low)line([[0,.162,.178],[0,.222,.186]],.007,W,ION,.24)
     }else if(type===2){
        const start=steps(low?2:5,u=>at(.107+u*.484,.071+u*.223,.149+.035*u))
        const end=steps(low?2:5,u=>at(.643+u*.484,.071+u*.223,.15+.031*u))
        g.strip(start,end,0x30394f,CF)
        g.strip(start,start.map(o=>plus(o,[-.023,0,0])),D,STEEL)
        inset(g,start,out,.008,W,ALLOY,.003,.71)
        band([[.509,.098,.159],[.914,.286,.184],[1.078,.286,.184],[.864,.212,.181]],0xc0c8df,STEEL,.006)
        if(!low){
           line([[.505,.179,.172],[.675,.244,.184],[.749,.277,.187]],.005,W,ION,.48)
           sweep(.267,.022,.194,K,0,a+.785,.14,3)
        }
     }else if(type===3){
        band([[-.325,.061,.136],[.336,.061,.136],[.193,.239,.163],[.257,.274,.164],[-.24,.274,.164],[-.177,.226,.163]],W,ALLOY,.019)
        band([[-.216,.111,.162],[.218,.111,.162],[.074,.26,.184],[-.07,.261,.184]],K,CF,.004)
        if(!low){
           for(let k of [-1,1])line([[.246*k,.118,.16],[.114*k,.228,.182]],.005,0xffdb86,CHROME)
        }
     }else if(type===4){
        const curve=(a0,a1,r1,r2,d)=>steps(low?3:9,u=>at(a0+a1*u*u,lerp(r1,r2,u),.146+d+.029*u))
        const L=curve(-.371,1.006,.052,.295,0),R=curve(.282,.703,.067,.291,.006)
        g.strip(L,R,0x9099aa,STEEL)
        g.strip(L,L.map(o=>plus(o,[-.019,0,0])),C,CF)
        inset(g,R,out,.008,W,ION,.002,1.17)
        const third=curve(.384,1.057,.081,.288,.001)
        inset(g,third,out,.015,D,CF,0,.75)
        inset(g,third,out,.004,Ti,CHROME,.002,.62)
        const bridge=R[Math.floor(R.length*.43)]
        g.tri(bridge,third[0],third[third.length-1],W,ALLOY)
     }else{
        band([[-.225,.06,.137],[.121,.055,.136],[.684,.292,.173],[.509,.299,.173]],0x808696,STEEL)
        band([[.129,.078,.15],[.431,.074,.151],[-.187,.29,.177],[-.364,.289,.177]],0x212639,CF)
        line([[.403,.079,.166],[.128,.164,.18],[-.185,.286,.192]],.008,W,ALLOY,.71)
        if(!low)line([[.121,.059,.152],[.681,.283,.187]],.004,Ti,CHROME)
     }
     if(!low){
        sweep(.307,.009,.179,W,ION,a-.043,TAU/count*(type===2?.82:.46),6)
        const m=a+.577*TAU/count
        g.rod(ray(m,.053,.158),ray(m,.053,.18),.007,Ti,STEEL,6)
     }
  }
  if(type===3){
     ring(.163,.254,.189,.264,0xba844e,STEEL)
     ring(.189,.264,.189,.303,W,ALLOY)
     ring(.192,.292,.192,.298,0x293241,CF)
     if(!low)for(let j=0;j<18;j++){
       let [x,y,z]=ray(j*TAU/18,.278,.19)
       fixing(g,(a,b,d)=>[x+d,y+a,z+b],.0102,.004)
     }
  }else if(type===2){
     ring(.183,.269,.193,.289,0x222839,CF)
     ring(.196,.284,.196,.289,W,ION)
     disc(.17,.114,0x373f55,STEEL,14)
     ring(.182,.092,.182,.085,W,ION,20)
  }else if(low)ring(.18,.305,.18,.292,W,ION)
  // Recessed centre-lock nut, witness line and hub crest.
  disc(.167,.079,D,STEEL,16)
  ring(.167,.079,.183,.069,0x4c576e,STEEL,16)
  ring(.184,.069,.184,.061,Ti,CHROME,16)
  disc(.185,.062,K,0,16)
  patch(g,p,.047,.047,.19,W,ALLOY,6,PI/6)
  halo(g,p,.046,.046,.79,.191,.197,W,ION,6,PI/6)
  patch(g,p,.035,.035,.197,C,PIANO,14)
  if(!low){
    g.tri([.2,.014,-.023],[.2,.014,.023],[.2,-.02,0],0xedffff,LASER)
    g.tri([.201,.006,-.009],[.201,.006,.009],[.201,-.006,0],C,CF)
    g.quad(ray(.012,.039,.201),ray(.124,.039,.201),ray(.121,.072,.201),ray(.02,.072,.201),W,ION)
  }
  return g.build()
}

// Calipers are bolted to the steering knuckle, independent of wheel spin.
export function caliper(type){
  const g=new Geo(),p=(y,z,x=.106)=>[x,y,z]
  const body=[p(-.121,.162),p(-.093,.219),p(-.036,.245),p(.078,.233),p(.13,.184),p(.077,.147),p(-.077,.144)]
  const col=[0xff3f18,0x1bdeff,0x6f48fa,0xe53820,0x16d9cd,0xfc1b31][type]
  g.extrude(body,[-.051,0,0],col,STEEL,K)
  bevel(g,body,[1,0,0],.019,col,STEEL,.082,K,CF)
  for(let s of [-1,1]){
     fixing(g,(a,b,d)=>p(s*.08+a,.182+b,d),.012,.128)
     g.beam(p(s*.053,.151,.126),p(s*.053,.225,.126),.011,.008,D,CF,[1,0,0])
  }
  for(let i=0;i<3;i++){
     const y=-.026+i*.022
     g.quad(p(y,.175,.131),p(y+.012,.175,.131),p(y+.02,.214,.131),p(y+.009,.214,.131),W,CHROME)
  }
  return g.build()
}
