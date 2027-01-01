import {PI,TAU,plus,add,mix3,lerp,up} from './util.js'
import {W,K,C,D,Ti,PAINT,CF,STEEL,CHROME,PIANO,ION,ALLOY,LASER,FROST,
  steps,closed,bevel,grille,inset,strokes,halo,patch,fixing,average} from './metalwork.js'
import {sticker} from './finish.js'

const out=[0,0,-1]
// Bezel, black return and wire mesh at three different depths. The inner
// corners do not share a flat texture with the paint or the splitter.
function duct(g,q,shape,low,vane=0,colour=CF){
 const [a,b,c,d]=shape
 const lip=shape.map(t=>q(...t,.105))
 const center=average(lip)
 const edge=lip.map(p=>add(mix3(p,center,.106),out,.018))
 const inner=lip.map(p=>add(mix3(p,center,.218),out,-.061))
 g.strip(closed(lip),closed(edge),colour===CF?0x3a4153:W,colour)
 g.strip(closed(edge),closed(inner),C,CF)
 if(low)g.fan(inner,K,0)
 else{
    const w=(b[0]-a[0]+c[0]-d[0])*.72,h=(a[1]+b[1]-c[1]-d[1])*.92
    grille(g,...inner,w,h)
    for(let j=0;j<Math.abs(vane);j++){
       let t=(j+1)/(Math.abs(vane)+1)
       const [p,r]=vane>0?[mix3(edge[0],edge[3],t),mix3(edge[1],edge[2],t)]:
        [mix3(edge[0],edge[1],t),mix3(edge[3],edge[2],t)]
       const u=add(p,out,-.012),v=add(r,out,-.012)
       g.beam(u,v,.036,.016,0x252c3d,CF,out)
       g.beam(u,v,.009,.019,D,STEEL,out)
    }
 }
 return edge
}
function lamp(g,q,x,y,r,low,hex=false) {
 const p=(a,b,d)=>q(a+x,b+y,d),n=hex?6:low?10:20
 patch(g,p,r*1.157,r*1.16,.104,K,0,n)
 halo(g,p,r*1.14,r*1.14,.84,.106,.147,Ti,STEEL,n)
 halo(g,p,r,r,.82,.149,.149,W,ION,n)
 patch(g,p,r*.802,r*.8,.141,0x44617b,PIANO,n)
 halo(g,p,r*.61,r*.61,.73,.144,.158,0x99cdfa,CHROME,n)
 patch(g,p,r*.484,r*.474,.159,0xefffff,LASER,n)
 if(!low)halo(g,p,r*1.04,r*1.04,.91,.155,.156,W,LASER,n/2,.05,PI-.1)
}
function face(g,type,q,low){
 const plate=(a,c=K,k=PIANO,d=.036,t=.016)=>bevel(g,a.map(v=>q(v[0],v[1],v[2]??d)),out,t,c,k,.039,D,CF)
 const glow=(path,w=.013,col=ION,fade=1)=>strokes(g,path.map(a=>q(a[0],a[1],a[2]??.136)),out,w,W,col,!low,fade)
 const vent=(a,v,c)=>duct(g,q,a,low,v,c)
 if(type===0){
    // Falcon: a pointed nose, swept eyebrows, flanking inlets and twin fangs.
    vent([[0,.367],[.296,.409],[.476,.179],[0,.175]],-4)
    vent([[.413,.454],[1.022,.526],[.854,.231],[.567,.175]],2)
    plate([[.255,.478],[.991,.616],[1.068,.495],[.574,.432],[.48,.333]],K,PIANO,.068)
    glow([[.298,.483],[.698,.55],[1.018,.612],[.905,.511]],.018,LASER,.39)
    glow([[.643,.463],[.932,.492],[.811,.247],[.67,.214]],.012,ION,.7)
    plate([[.184,.437],[.391,.482],[.579,.164],[.461,.155]],W,PAINT,.129,.031)
    plate([[.379,.456],[.518,.42],[.68,.159],[.581,.188]],W,ALLOY,.153)
    for(let j=0;j<3;j++){
       let x=.512+j*.12
       glow([[x,.492+j*.021],[x+.062,.556+.022*j]],.011,ION,.48)
    }
 }else if(type===1){
    // Tidal: twin round projectors floating over a continuous blue arc.
    vent([[0,.456],[.458,.431],[.59,.177],[0,.178]],4)
    vent([[.563,.389],[.991,.411],[.927,.219],[.618,.189]],1,STEEL)
    plate([[.206,.594],[.41,.684],[.893,.742],[1.034,.638],[.951,.451],[.402,.468]],K,PIANO,.063)
    lamp(g,q,.789,.59,.107,low)
    lamp(g,q,.542,.569,.073,low)
    const arc=steps(low?6:18,u=>q(.06+.939*u,.506+.045*u-.099*Math.sin(PI*u)+.06*u**9,.149))
    strokes(g,arc,out,.016,W,ION,!low,.76)
    glow([[.31,.661],[.683,.708],[.933,.717],[1.032,.627]],.017,LASER,.59)
    plate([[.405,.41],[.517,.439],[.612,.205],[.573,.165]],W,PAINT,.147)
    glow([[.781,.211],[.943,.263],[1.044,.465]],.012,ION,1.45)
 }else if(type===2){
    // Nova: triangular air tunnels between outboard blade-like light pods.
    vent([[.149,.328],[.38,.406],[.286,.174],[.014,.181]],1)
    vent([[.482,.414],[1.012,.512],[.951,.206],[.351,.158]],-3)
    plate([[0,.419],[.201,.395],[.258,.337],[.044,.196],[0,.18]],W,PAINT,.122,.041)
    plate([[.36,.438],[.72,.546],[1.037,.633],[1.065,.432],[.76,.463]],K,CF,.081)
    plate([[.331,.148],[.411,.41],[.58,.511],[.467,.213]],W,PAINT,.131,.032)
    glow([[.198,.374],[.672,.489],[1.029,.626],[.887,.498]],.018,LASER,1.1)
    glow([[.567,.453],[.87,.418],[1.039,.531]],.012,ION)
    glow([[.448,.209],[.839,.247],[1.09,.525]],.015,ION,.3)
    for(let j=0;j<3;j++){
        let x=.573+j*.13
        plate([[x,.321],[x+.132,.406],[x+.093,.355],[x-.028,.284]],Ti,STEEL,.116)
    }
 }else if(type===3){
    // Hornet: upright mask and exposed matrix of hexagonal projectors.
    vent([[.012,.421],[.491,.421],[.53,.163],[.013,.163]],-5,STEEL)
    vent([[.608,.419],[1.016,.419],[.935,.152],[.558,.176]],2)
    plate([[.173,.69],[.991,.714],[1.063,.647],[1.012,.457],[.291,.448],[.216,.51]],K,PIANO,.067)
    for(let j=0;j<3;j++)lamp(g,q,.407+.226*j,.563+.011*j,.099,low,true)
    glow([[.299,.667],[.903,.698],[1.021,.647],[.963,.463]],.015,ION)
    plate([[.462,.444],[.612,.423],[.592,.197],[.481,.153]],W,PAINT,.141,.027)
    plate([[.995,.467],[1.093,.506],[1.136,.244],[1.057,.143],[.957,.159]],C,CF,.115)
    glow([[.64,.197],[.967,.221],[1.023,.403]],.012,ION)
    if(!low)for(let y of [.295,.388])fixing(g,(a,b,d)=>q(1.054+a,y+b,d),.019,.149)
 }else if(type===4){
    vent([[0,.273],[.385,.379],[.537,.217],[0,.164]],0)
    vent([[.462,.413],[.974,.464],[.899,.155],[.609,.161]],-4)
    const v=steps(low?5:18,u=>q(.055+.937*u,.321+.251*Math.pow(u,1.61),.137))
    inset(g,v,out,.061,K,PIANO)
    strokes(g,v,out,.012,W,LASER,!low,1.46)
    strokes(g,v.map((p,k)=>add(p,up,-.032-.037*Math.sin(PI*k/(v.length-1)))),out,.009,W,ION,!low,1.43)
    plate([[.397,.356],[.581,.277],[.928,.162],[.523,.194]],W,PAINT,.146)
    const sweep=steps(low?5:14,u=>q(.352+.697*Math.sin(u*1.36),.203+.187*u*u-.061*Math.sin(PI*u),.152))
    inset(g,sweep,out,.017,W,ION,.008,.37)
 }else{
    // Thunder: Formula-style centre keel and narrow vertical light blades.
    vent([[.205,.324],[.566,.476],[.53,.153],[.131,.164]],-3)
    vent([[.625,.534],[1.023,.597],[.964,.175],[.616,.211]],3)
    plate([[0,.41],[.233,.386],[.19,.207],[.08,.146],[0,.14]],W,PAINT,.148,.065)
    plate([[.547,.502],[.712,.603],[.536,.156],[.483,.144]],W,PAINT,.139,.023)
    plate([[.648,.603],[.932,.692],[1.023,.489],[.823,.224],[.653,.25]],K,PIANO,.123)
    for(let j=0;j<3;j++){
       const x=.734+.103*j
       glow([[x,.571+j*.022],[x-.041,.41-j*.013],[x-.135,.286-j*.025]],.019,j===0?ION:LASER,.24)
    }
    glow([[.143,.393],[.37,.406],[.584,.548]],.013,ION,.53)
    glow([[.548,.181],[.806,.204],[1.037,.373]],.011,ION)
 }
}
function splitter(g,type,q,s,low){
 const front=[
   [[0,.119,.198],[.484,.115,.252],[.817,.108,.179],[1.189,.167,.231],[1.195,.152,-.294]],
   [[0,.133,.209],[.51,.116,.208],[.908,.12,.173],[1.154,.155,.028],[1.143,.164,-.319]],
   [[0,.105,.257],[.433,.104,.18],[.929,.11,.275],[1.214,.186,.201],[1.163,.15,-.291]],
   [[0,.115,.196],[.712,.115,.179],[1.095,.099,.202],[1.217,.121,.127],[1.217,.149,-.334]],
   [[0,.113,.195],[.383,.161,.19],[.897,.108,.228],[1.166,.181,.018],[1.192,.178,-.294]],
   [[0,.104,.273],[.321,.114,.152],[.819,.119,.243],[1.233,.187,.226],[1.153,.146,-.269]]
 ][type].map(v=>q(...v))
 const body=front.concat([q(.79,.139,-.457),q(0,.116,-.413)])
 g.extrude(body,[0,.055,0],C,CF,K)
 inset(g,front.slice(0,4),out,.009,W,ALLOY,.004)
 inset(g,front.slice(1,4).map(p=>add(p,up,.037)),out,.009,W,ION,.003)
 g.tri(q(.633,.184,.153),q(1.167,.217,.074),q(1.157,.336,-.125),D,STEEL)
 const [nose,height,n]=[[.138,.513,2],[.026,.405,1],[.187,.683,2],[.102,.41,3],[.053,.573,2],[.219,.626,2]][type]
 const outer=[q(.933,.449,.061),q(1.041,.541,-.031),q(1.1,.645,-.339),q(1.142,.195,-.338),q(1.086,.149,.041),q(.9,.175,.064)]
 bevel(g,outer,[s,0,0],.024,W,PAINT,.064,C,CF)
 const guard=[q(1.129,.161,nose),q(1.183,.157,-.303),q(1.146,height,-.297),q(1.116,height*.65,.034)]
 g.extrude(guard,[s*.033,0,0],C,CF,D)
 inset(g,guard.slice(2).map(p=>add(p,[s,0,0],.037)),[s,0,0],.013,W,ALLOY)
 for(let i=0;i<(low?1:n);i++){
    const y=.219+i*.089,x=1.228-i*.037
    const points=[q(.974,y,.154),q(x,y+.031,nose*.58),q(x-.027,y+.117,-.312),q(1.024,y+.081,-.371)]
    g.extrude(points,[0,.021,0],C,CF,D)
    g.beam(points[0],points[1],.013,.019,W,i===n-1?ION:ALLOY)
    if(!low){
       g.beam(points[1],points[2],.011,.023,Ti,STEEL)
       if(type===0||type===2||type===5)
          g.tri(add(points[1],up,.016),add(points[2],up,.013),q(x,y+.194,-.296),W,PAINT)
    }
 }
 if(!low){
    // Stays transmit the front load into the splitter.
    const x=[.542,.513,.267,1.009,.534,.31][type]
    const a=q(x,.381,.139),b=q(x+.081,.152,.202)
    g.rod(a,b,.009,0x8f98ac,CHROME,7)
    g.rod(a,mix3(a,b,.268),.018,C,CF)
    g.rod(b,mix3(a,b,.774),.017,Ti,STEEL)
    for(let i=0;i<(type===3?3:2);i++){
       const v=q(1.194,.227+i*.049,-.175-i*.012)
       fixing(g,(a,b,d)=>plus(v,[s*d,b,a]),.012,.001)
    }
 }
}

export function prow(g,type,panel,surf,low){
 const bend=[.105,.085,.141,.035,.128,.164][type]
 for(let s of [-1,1]){
    const q=(x,y,d=0)=>[s*x,y,-2.315-bend*(1-x*x)-d]
    const shell=panel(-2.30,s),brow=shell.slice(0,9)
    const crown=brow.map(([x,y])=>q(Math.abs(x),y-.034,.044))
    const chin=crown.map(([x])=>q(Math.abs(x),.14,-.035))
    g.strip(brow,crown,W,PAINT)
    g.strip(crown,chin,0x202539,CF)
    g.strip([shell[8],shell[12]],[crown[8],chin[8]],W,PAINT)
    const join=brow.map(([x,y])=>q(Math.abs(x),y-.142,.046))
    g.strip(crown,join,W,PAINT)
    face(g,type,q,low)
    splitter(g,type,q,s,low)
    bonnet(g,type,s,surf,low)
 }
 const h=[.461,.587,.337,.558,.398,.318][type],z=-2.315-bend-(type===5?.228:type===2?.18:.124)
 const p=(x,y)=>[x,y+h,z]
 const w=type===4?.059:.073
 bevel(g,[p(-w,.032),p(w,.032),p(w*.78,-.002),p(0,-.064),p(-w*.78,-.002)],out,.009,C,PIANO,.106,Ti,STEEL)
 const a=(x,y)=>[x,y+h,z-.012]
 sticker(g,'logo',a(.056,.025),a(-.056,.025),a(-.056,-.034),a(.056,-.034))
}
function bonnet(g,type,s,surf,low){
 const p=(z,u,h=.016)=>surf(s,z,u,h)
 const panel=(a,b,c,d,col=K,t=PIANO,dh=.015,n=8,m=10)=>{
   g.grid(low?3:n,low?4:m,(u,v)=>p(...mix3d(a,b,c,d,u,v),dh),col,t)
 }
 function mix3d(a,b,c,d,u,v){
   return [0,1].map(k=>lerp(lerp(a[k],b[k],u),lerp(d[k],c[k],u),v))
 }
 function ribbon(path,w=.012,t=ION,fade=.45,h=.036){
   const points=[]
   for(let j=1;j<path.length;j++){
     let a=path[j-1],b=path[j],n=low?3:Math.ceil(1+Math.abs(a[0]-b[0])*13+Math.abs(a[1]-b[1])*1.41)
     for(let k=j===1?0:1;k<=n;k++)points.push(p(lerp(a[0],b[0],k/n),lerp(a[1],b[1],k/n),h))
   }
   inset(g,points,up,w,t===CF?C:W,t,.001,fade)
 }
 // Each bonnet is built over the curved shoulder. Separate wheelhouse
 // pressure vents allow the light signature to continue up the fender.
 const scoop=(a,b,c,d,slats=0)=>{
   panel(a,b,c,d,0x0b0f1d,CF,.018,5,9)
   if(!low){
      const A=mix3d(a,b,c,d,.086,.142),B=mix3d(a,b,c,d,.927,.069),E=mix3d(a,b,c,d,.851,.901),F=mix3d(a,b,c,d,.135,.912)
      panel(A,B,E,F,0x030711,0,.025,5,9)
      for(let i=0;i<slats;i++){
         const v=(i+1)/(slats+1)
         const L=mix3d(A,B,E,F,.066,v),R=mix3d(A,B,E,F,.934,v)
         let l=p(...L,.044),r=p(...R,.044)
         g.beam(l,r,.024,.023,0x424a5c,STEEL)
         g.beam(add(l,up,.011),add(r,up,.011),.008,.005,i===0?W:Ti,i===0?ALLOY:CHROME)
      }
      ribbon([a,b,c],.008,ALLOY,.38,.031)
   }
 }
 if(type===0){
    panel([-2.3,1.747],[-2.3,7.95],[-1.632,6.421],[-2.057,3.627])
    ribbon([[-2.261,1.976],[-2.244,5.18],[-2.222,7.396],[-1.713,6.348]],.021,LASER,.52)
    for(let i=0;i<3;i++){
       let z=-2.192+i*.025
       ribbon([[z,3.74+i*.784],[z+.175+i*.075,5.249+i*.431]],.022,i===2?LASER:ION,.13)
    }
    scoop([-2.082,.563],[-1.965,2.681],[-1.116,3.184],[-1.536,1.139],3)
    ribbon([[-2.28,.355],[-1.792,.62],[-1.361,1.772],[-1.106,2.889]],.027,ALLOY,.21)
    ribbon([[-2.3,1.426],[-1.953,3.138],[-1.165,3.512]],.012,ION,.29)
 }else if(type===1){
    panel([-2.296,1.865],[-2.3,7.824],[-1.934,7.041],[-2.084,3.168])
    ribbon([[-2.259,2.232],[-2.238,5.962],[-2.12,7.052],[-1.976,6.993]],.013,LASER,.67)
    ribbon([[-2.197,3.052],[-2.154,5.58],[-2.063,6.91]],.017,ION,.67)
    panel([-2.298,.171],[-2.298,.984],[-.911,.983],[-.911,.171],0xf9fbff,FROST,.01,2,10)
    ribbon([[-2.299,1.118],[-.905,1.127]],.011,CF,.93)
    scoop([-1.921,1.421],[-1.86,2.833],[-1.213,3.286],[-1.392,1.813],4)
    ribbon([[-2.057,3.827],[-1.619,3.461],[-1.033,3.684]],.012,ALLOY,.12)
 }else if(type===2){
    panel([-2.297,2.418],[-2.3,7.839],[-1.317,6.04],[-1.96,4.53])
    ribbon([[-2.266,2.565],[-2.213,6.86],[-1.412,6.011]],.021,LASER,.32)
    ribbon([[-2.235,4.209],[-2.088,5.651],[-1.732,6.021]],.011,ION,.44)
    for(let i=0;i<3;i++)ribbon([[-2.115+i*.106,6.437],[-2.064+i*.106,6.862]],.023,ION,.6)
    panel([-2.299,.171],[-2.299,.9],[-1.057,3.919],[-1.099,2.98],C,CF,.013,4,12)
    ribbon([[-2.284,.289],[-1.988,1.046],[-1.345,2.864]],.013,ION,.7)
    scoop([-2.034,1.442],[-2.153,2.548],[-1.236,4.087],[-1.544,2.965],2)
 }else if(type===3){
    panel([-2.295,1.391],[-2.288,7.682],[-2.048,7.178],[-2.147,2.864])
    ribbon([[-2.224,1.686],[-2.205,5.41],[-2.121,7.06]],.018,ION,.73)
    panel([-2.292,.024],[-2.292,1.133],[-.922,1.4],[-.922,.024],C,CF,.012,3,11)
    ribbon([[-2.296,1.295],[-.949,1.676]],.023,ALLOY,.94)
    scoop([-2.071,1.777],[-2.039,3.994],[-1.114,4.105],[-1.23,2.061],5)
    if(!low)for(let z of [-2.094,-1.092]){
       const o=p(z,4.53,.018),slot=(a,b,d)=>plus(o,[a,d,b])
       patch(g,slot,.044,.044,.006,K,CF,12)
       fixing(g,slot,.027,.011,Ti,CHROME)
    }
 }else if(type===4){
    panel([-2.298,1.09],[-2.291,7.773],[-1.261,5.996],[-1.922,4.221])
    for(let j=0;j<2;j++){
      const pts=steps(low?7:21,u=>p(-2.259+j*.072+.895*Math.pow(u,2.84),1.236+j*1.98+(6.165-j*2.041)*(1-Math.pow(1-u,1.82))-1.161*u*u*u*u,.039))
      inset(g,pts,up,j?.012:.026,W,j?ION:LASER,.003,.22)
    }
    scoop([-2.299,0],[-1.878,1.624],[-1.149,3.89],[-1.404,0],0)
    ribbon([[-2.249,.196],[-1.761,1.521],[-1.252,3.713]],.012,ION,.34)
    ribbon([[-2.048,2.412],[-1.725,3.074],[-1.16,4.036]],.017,ALLOY,.43)
 }else{
    panel([-2.296,3.804],[-2.296,7.814],[-1.314,6.441],[-1.829,4.186])
    for(let j=0;j<3;j++){
       const u=4.407+j*1.164
       ribbon([[-2.292,u],[-2.066+j*.052,u+.026],[-1.793+j*.17,5.069+j*.69]],.022,j===0?ION:LASER,.201)
    }
    panel([-2.298,.71],[-2.296,2.952],[-1.131,3.509],[-1.513,.82],K,PIANO,.017,6,11)
    ribbon([[-2.297,.792],[-1.882,.812],[-1.434,1.458]],.017,ION,.41)
    scoop([-2.229,1.441],[-2.151,3.478],[-1.231,4.052],[-1.529,2.138],4)
    ribbon([[-2.286,3.11],[-2.016,3.729],[-1.307,4.188]],.014,ALLOY,.42)
 }
 if(low)return
 for(let i=0;i<(type===3?5:3);i++){
   const z=(type===3?-1.61:-1.232)+i*.099
   const x=type===1?5.63:4.875
   panel([z,x],[z-.116,6.934],[z-.064,6.93],[z+.044,x],C,CF,.014,5,2)
   ribbon([[z+.041,x+.047],[z-.058,6.903]],.006,ALLOY,.38,.024)
 }
}
