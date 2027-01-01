import {PI,TAU,lerp,add,mix3,plus} from './util.js'
import {machines} from './lineup.js'
import {sticker} from './finish.js'
import {W,K,C,D,Ti,PAINT,CF,STEEL,EMIT,CHROME,EDGE,PIANO,STOP,ION,CORE,ALLOY,LASER,BRAKE,FROST,
  steps,closed,bevel,grille,inset,strokes,orbit,halo,patch,fixing,vanes} from './metalwork.js'
const out=[0,0,1]
function thrust(g,type,q,x,y,r,low){
 const hex=type===2||type===3
 const rx=(type===4?1.23:1)*r,ry=(type===4?.79:1)*r
 const p=(a,b,d)=>q(x+rx*a,y+ry*b,d)
 const side=hex?6:(low?12:30),phase=type===2?PI/6:0
 // Seat, heatshield, exposed exhaust petals, dark annulus and turbine chamber.
 const rim=(r,d,k,h,c,t,n=side,a=phase,l=TAU)=>halo(g,p,r,r,k/r,d,h,c,t,n,a,l)
 patch(g,p,1.32,1.32,.044,K,0,side,phase)
 rim(1.36,.041,1.15,.087,0x343b4c,CF)
 rim(1.19,.089,1.05,.141,0x30394a,STEEL)
 rim(1.056,.14,.986,.145,Ti,CHROME)
 rim(.992,.148,.933,.146,W,ION)
 rim(.937,.146,.839,.15,D,STEEL)
 rim(.847,.15,.772,.106,K,0)
 patch(g,p,.79,.79,.108,W,CORE,low?12:24)
 rim(.795,.112,.703,.112,W,ION,low?12:26)
 if(low)return
 rim(1.28,.063,1.206,.084,W,ALLOY)
 const n=hex?6:type===5?12:10
 for(let j=0;j<n;j++){
   const a=phase+(j+.06)*TAU/n,b=a+.83*TAU/n
   const at=(t,h,d)=>p(Math.cos(t)*h,Math.sin(t)*h,d)
   const shift=hex?0:.064
   g.quad(at(a,1.22,.082),at(b,1.22,.082),at(b+shift,1.058,.158),at(a+shift,1.058,.158),0x4a5362,STEEL)
   g.quad(at(a+shift,1.058,.158),at(b+shift,1.058,.158),at(b+shift,.998,.158),at(a+shift,.998,.158),j%3===0?W:Ti,j%3===0?ALLOY:CHROME)
   if(!hex||j%2===0)rim(1.036,.158,.981,.159,W,ION,2,a+shift,.44*TAU/n)
 }
 rim(.354,.113,.301,.127,Ti,STEEL,16)
 rim(.319,.129,.22,.135,W,ION,16)
 patch(g,p,.216,.216,.135,W,LASER,16)
}
function turbineLight(g,q,x,y,r,low){
 const p=(a,b,d)=>q(x+a*r,y+b*r,d)
 const n=low?12:28
 patch(g,p,1.18,1.18,.059,K,0,n)
 halo(g,p,1.17,1.17,.9,.061,.082,0x505c72,STEEL,n)
 halo(g,p,1.012,1.012,.77,.083,.084,0xff0a2a,STOP,n)
 halo(g,p,.952,.952,.896,.085,.086,0xff6951,STOP,n)
 patch(g,p,.771,.771,.083,0x311127,PIANO,n)
 halo(g,p,.56,.56,.68,.084,.087,0xff003b,STOP,n)
 patch(g,p,.33,.33,.089,0xff2433,BRAKE,n)
 if(!low)for(let k=0;k<10;k++){
    halo(g,p,.774,.774,.831,.09,.091,0xe93639,BRAKE,2,k*TAU*.1,.33)
    halo(g,p,1.,1.,.78,.09,.091,0x66102d,0,1,k*TAU*.1,.041)
 }
}
function signature(g,type,q,low){
 const hot=machines[type].tail
 function stop(points,w=.023,fade=1){
    strokes(g,points.map(([x,y])=>q(x,y,.069)),out,w,hot,STOP,!low,fade)
 }
 const brake=(a,b,r=.012)=>inset(g,[q(...a,.077),q(...b,.077)],out,r,0xff321e,BRAKE)
 if(type===0){
   stop([[.09,.732],[.48,.782],[.997,.879],[.84,.69],[.49,.654]],.023,.6)
   for(let j=0;j<3;j++){
     let x=.466+.116*j
     inset(g,[q(x,.71+j*.016,.08),q(x+.099,.762+j*.022,.08)],out,.018,0xff1b2b,STOP)
   }
   brake([.15,.682],[.38,.701],.021)
 }else if(type===1){
   turbineLight(g,q,.751,.777,.131,low)
   turbineLight(g,q,.464,.758,.093,low)
   stop([[.048,.848],[.307,.86],[.561,.922],[.91,.931],[1.02,.859]],.015,.56)
   brake([.041,.711],[.299,.734])
 }else if(type===2){
   stop([[.052,.857],[.349,.76],[.785,.865],[1.017,.842]],.026,.44)
   stop([[.39,.678],[.873,.768],[.98,.631]],.015)
   for(let j=0;j<4;j++)brake([.486+.099*j,.736+.021*j],[.56+.099*j,.75+.021*j],.011)
 }else if(type===3){
   for(let j=0;j<3;j++){
      const x=.346+j*.211
      let points=[[x,.913],[x+.127,.913],[x+.157,.861],[x+.084,.702],[x-.035,.702],[x-.071,.755]]
      g.fan(points.map(([x,y])=>q(x,y,.061)),0x4a0b0f,0)
      stop(points.concat([points[0]]),.016)
      brake([x+.061,.858],[x+.009,.757],.022)
   }
   stop([[.094,.795],[.209,.795]],.022)
 }else if(type===4){
   for(let j=0;j<2;j++){
      const a=steps(low?6:17,u=>q(.022+.998*u,.704-.067*j+.262*u*u+.009*Math.sin(u*TAU),.067))
      strokes(g,a,out,.018,hot,STOP,!low,1.54-j*.51)
   }
   for(let j=0;j<7;j++){
      let x=.323+.066*j
      brake([x,.662+.231*x*x],[x+.028,.681+.231*x*x],.009)
   }
 }else{
   stop([[.055,.68],[.293,.756],[.436,.849],[.886,.882]],.016)
   for(let i=0;i<3;i++){
     const x=.639+i*.165
     stop([[x,.824+i*.012],[x-.13,.666+i*.008],[x-.104,.609]],.034,.31)
   }
   brake([.183,.654],[.386,.742],.018)
 }
}
function diffuser(g,q,s,type,low){
  // Different ramp angles with a deep open centre and kick-ups at the tyres.
  const centre=[.201,.167,.257,.141,.225,.153][type]
  const r=[q(0,centre,.075),q(.41,.149,.072),q(.804,.092,.091),q(1.105,.143,.036),q(1.14,.173,-.222),q(.87,.132,-.52),q(0,.098,-.463)]
  g.extrude(r,[0,.041,0],C,CF,K)
  inset(g,r.slice(0,4),out,.013,W,ION,.01)
  for(let x of (low?[.16,.546,.95]:[[.075,.237,.41,.908,1.035],[.076,.172,.339,.468,1.004],[.07,.546,.705,.884,1.021],[.133,.266,.451,.976],[.064,.224,.376,.491,.992],[.074,.193,.666,1.023]][type])){
      const h=.232+.096*Math.cos(x*6)
      const z=.152+.033*Math.sin(PI*x)
      const y=.087+.019*Math.cos(x*5)
      const l=[q(x,y,z),q(x,h+.03,.052),q(x,h,-.137),q(x,.062,-.347)]
      g.extrude(l,[s*.024,0,0],0x232939,CF,K)
      if(!low)g.quad(l[0],l[1],add(l[1],[s,0,0],.006),add(l[0],[s,0,0],.006),Ti,STEEL)
  }
}
export function stern(g,type,panel,low){
 const spec=machines[type],h=[.91,.97,.9,.998,.947,.871][type]
 for(let s of [-1,1]){
   const q=(x,y,d=0)=>[s*x,y,2.252+.044*(1-x*x)+d]
   const ring=panel(2.26,s)
   const roof=ring.slice(0,9),upper=roof.map(([x,y])=>q(Math.abs(x),y-.058,.025))
   const heel=upper.map(([x])=>q(Math.abs(x),.165,-.077))
   g.strip(roof,upper,W,PAINT)
   g.strip(upper,heel,0x1c2131,CF)
   g.strip([ring[8],ring[12]],[upper[8],heel[8]],D,CF)
   let lower=[.579,.579,.558,.623,.567,.534][type]
   const sash=[[0,h],[.724,h+.027],[.991,h-.013],[1.048,h-.127],[.943,lower+.037],[0,lower]]
   const bar=(x,y,d=.048)=>q(x,y,d)
   for(let j=1;j<=2;j++){
      const [a,b]=sash[j-1],[d,e]=sash[j]
      g.quad(bar(a,b),bar(d,e),bar(d,lower),bar(a,lower),K,PIANO)
   }
   g.fan(sash.slice(2,5).map(t=>q(...t,.05)),K,PIANO)
   if(type===2||type===5){
      bevel(g,[q(0,.934,.039),q(.269,.901,.049),q(.611,h+.014,.041),q(.476,h+.062,.03),q(.094,.947,.033)],out,.012,C,CF)
   }
   // The outside edge is continuous with the rear fender. A bridge under
   // each light leaves the exhaust assembly sitting inside a black recess.
   const spine=[q(1.079,.222,-.383),q(1.135,.246,-.149),q(1.065,.321,.053),q(1.076,.703,.033),q(1.092,.819,-.193),q(1.092,.709,-.431)]
   bevel(g,spine,[s,0,0],.027,W,PAINT,.081,D,CF)
   const hip=[q(.874,lower,.057),q(1.04,lower+.171,.053),q(1.09,.289,.057),q(.992,.161,.086),q(.903,.211,.088)]
   bevel(g,hip,out,.041,W,PAINT,.15,0x656c80,CF)
   const lip=([[0,.627],[.237,.629],[.468,.587],[.839,.583],[1.022,.702]])
   const plans=[lip,[[0,.643],[.41,.618],[.825,.608],[1.014,.7]],
     [[0,.639],[.353,.56],[.898,.619],[1.041,.729]],
     [[0,.622],[.932,.622],[1.026,.703]],
     [[0,.611],[.491,.571],[.87,.608],[1.048,.798]],
     [[0,.575],[.308,.614],[.754,.559],[1.028,.61]]]
   const rail=plans[type].map(t=>q(...t,.076))
   const pair=inset(g,rail,out,type===4?.015:.026,W,type===2||type===4?PAINT:STEEL,0,1.54)
   g.strip(pair[1],pair[1].map(v=>add(v,[0,-.023,-.047],1)),D,CF)
   if(!low)inset(g,rail,out,.006,W,ION,.002)
   if(!low)grille(g,q(.052,.545,.039),q(.953,.53,.029),q(.906,.21,.032),q(.041,.245,.028),.97,.57)
   diffuser(g,q,s,type,low)
   signature(g,type,q,low)
   for(let [x,y,r] of spec.drive)thrust(g,type,q,x,y,r,low)
   if(!low){
      for(let j=0;j<3;j++){
        const a=.345+j*.075
        let f=[q(1.058,a,.115),q(1.164,a+.015,-.042),q(1.139,a+.079,-.278),q(1.018,a+.053,-.178)]
        g.extrude(f,[0,.018,0],C,CF,D)
        g.beam(f[0],f[1],.008,.012,W,j===2?ION:ALLOY)
      }
      for(let j=0;j<2;j++)fixing(g,(a,b,d)=>q(.994+a,.355+j*.137+b,d),.016,.11)
      // Segmented F1 rain lamp and thermal shield.
      for(let j=0;j<4;j++)for(let k=0;k<2;k++){
        const x=.005+.028*j,y=.223+k*.035
        g.quad(q(x,y,.096),q(x+.019,y,.096),q(x+.019,y+.023,.096),q(x,y+.023,.096),0xff3011,BRAKE)
      }
   }
 }
 const raised=type===2||type===5
 const y=raised?.758:.454,z=raised?2.39:2.411,w=raised?.364:.558,h0=raised?.097:.151
 if(!raised){
    g.box([0,y,z-.043],[w+.059,h0+.056,.076],C,CF)
    if(!low)for(let s of [-1,1])fixing(g,(a,b,d)=>[s*(w*.5+.014)+a,b+y,d],.009,z-.003)
 }
 if(raised)g.box([0,y,z-.028],[w+.021,h0+.014,.043],C,PIANO)
 sticker(g,'plate'+type,[-w*.5,y+h0*.5,z],[w*.5,y+h0*.5,z],[w*.5,y-h0*.5,z],[-w*.5,y-h0*.5,z])
 if(!raised)sticker(g,'logo',[-.08,.837,2.38],[.08,.837,2.38],[.08,.732,2.38],[-.08,.732,2.38])
}
