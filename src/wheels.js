import {Geo} from './geo.js'
import {TAU,lerp} from './util.js'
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
  ring(.162,.311,.171,.301,alloy,8)
  ring(.171,.301,.173,.283,0x222733,4)
  ring(.174,.305,.174,.296,0x2eeeff,12)
  ring(.174,.282,.174,.277,0x038bb7,6)
  ring(.173,.283,.076,.282,0x0f1624,3)
  disc(.069,.286,0x070912,5)
  disc(.075,.25,0x484d5e,4)
  ring(.077,.193,.077,.243,0x6c7078,4)
  disc(.091,.13,0x0d1322,4,18)
  if(!low){
    for(let j=0;j<36;j++)for(let z=0;z<2;z++){
      let a=(j+z*.52)*TAU/36,r=.218+z*.017
      g.quad(ray(a-.015,r-.004,.078),ray(a+.016,r-.004,.078),ray(a+.016,r+.004,.078),ray(a-.015,r+.004,.078),carbon,0)
    }
    for(let k=0;k<4;k++)ring(.078,.181+k*.018,.078,.183+k*.018,0x444855,3)
  }
  const spokes=[5,6,5,7,4,8][type]
  for(let i=0;i<spokes;i++){
    let a=i*TAU/spokes
    if(low){
      g.quad(ray(a-.34,.045,.132),ray(a+.34,.045,.132),ray(a+.28,.287,.17),ray(a+.08,.287,.17),0x525b6b,4)
      continue
    }
    g.grid(6,1,(u,v)=>ray(a+u*.36,.312+.006*v,.173),0xaafaff,6)
    for(let s of [-1,1]){
      let t=[.18,.06,.29,-.18,.43,.08][type]
      const pt=(theta,r,x)=>ray(a+theta*s+t*(r-.065)*4,r,x)
      let p=[pt(-.06,.052,.142),pt(.29,.068,.145),pt(.24,.169,.162),pt(.268,.299,.168),pt(.135,.295,.169),pt(.044,.155,.162)]
      g.extrude(p,[-.028,0,0],[gun,0x778098,gun,0xeaa946,0x98d7ee,0x525d75][type],4,carbon)
      g.quad(pt(.26,.075,.149),pt(.29,.076,.15),pt(.24,.169,.164),pt(.207,.169,.164),alloy,8)
      g.quad(pt(.207,.169,.164),pt(.24,.169,.164),pt(.268,.292,.171),pt(.222,.292,.171),alloy,8)
    }
    g.rod(ray(a,.052,.14),ray(a,.052,.151),.009,0xa6b1be,8,6)
  }
  disc(.143,.065,gun,4,16)
  disc(.153,.039,0x4fffff,12,12)
  disc(.154,.029,carbon,3,12)
  if(!low)g.tri([.155,.009,-.02],[.155,.009,.02],[.155,-.015,0],0xefffff,6)
  return g.build()
}
