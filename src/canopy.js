import {PI,TAU,lerp,mix3,up,plus,add} from './util.js'
import {W,K,C,D,Ti,PAINT,CF,STEEL,CHROME,PIANO,ION,ALLOY,LASER,GLASS,
 steps,closed,bevel,grille,inset,strokes,fixing} from './metalwork.js'
import {sticker} from './finish.js'

function mirror(g,type,s,side,low){
 const z=[-.592,-.433,-.711,-.41,-.647,-.934][type]
 const h=[.969,1.027,.947,1.052,.968,.952][type]
 const sweep=[.038,.074,.126,.017,.082,.098][type]
 const w=[.308,.351,.354,.313,.336,.332][type]
 const p=(u,v,d=0)=>[s*(.967+w*u),h+v,z+u*sweep+d]
 const base=side(s,z,.828,.008),arm=p(.274,-.028,-.011)
 g.beam(base,arm,.053,.035,C,CF)
 g.beam(side(s,z-.136,.803,.012),p(.158,-.012,-.024),.025,.032,D,STEEL)
 g.beam(p(.229,-.034,-.02),p(.821,-.023,.015),.073,.033,K,PIANO)
 const top=[p(0,.015,-.047),p(.24,.054,-.08),p(.824,.051,-.061),p(1,.036,-.004)]
 const lower=[p(0,-.023,-.021),p(.221,-.047,-.056),p(.803,-.031,-.047),p(1,.007,-.009)]
 const upper=top.map((a,k)=>[a[0],a[1]-.009,p([0,.24,.824,1][k],0,.052)[2]])
 const bottom=lower.map((a,k)=>[a[0],a[1],p([0,.221,.803,1][k],0,.051)[2]])
 g.strip(top,lower,C,CF)
 g.strip(top,upper,W,type===2||type===4?ALLOY:PAINT)
 g.strip(lower,bottom,K,PIANO)
 g.strip(upper,bottom,0x7495b3,CHROME)
 for(let i of [0,3])g.quad(top[i],lower[i],bottom[i],upper[i],D,STEEL)
 const nose=top.map((pt,i)=>mix3(pt,lower[i],.397))
 inset(g,nose,[0,0,-1],.008,W,ION,.004,1.23)
 if(!low){
   g.beam(p(.761,.045,.051),p(.989,.041,.051),.01,.014,W,ALLOY)
   const edge=[...upper,...[...bottom].reverse()]
   inset(g,closed(edge),[0,0,1],.006,K,CF,.002)
   fixing(g,(x,y,d)=>plus(arm,[s*d,y,x]),.012,.026)
 }
}
export function canopy(g,type,s,side,roof,front,rear,low){
 mirror(g,type,s,side,low)
 if(low)return
 const p=(u,v,h=.014)=>add(roof(u,v),up,h)
 const panel=(a,b,c,d,c0,t,off=.009)=>{
    g.grid(4,7,(u,v)=>p(...[0,1].map(i=>lerp(lerp(a[i],b[i],u),lerp(d[i],c[i],u),v)),off),c0,t)
 }
 const line=(fn,u,w,c,m,h=.018)=>{
   const a=steps(11,t=>add(fn(u,t),up,h))
   inset(g,a,up,w,c,m)
 }
 line(front,.861,.008,C,CF,.007)
 line(front,.945,.006,W,ALLOY,.013)
 line(roof,.831,.009,W,ALLOY,.016)
 const wind=steps(14,u=>plus(front(.899*u,.835),[0,.01,-.007]))
 inset(g,wind,up,.005,W,ALLOY)
 const seal=steps(11,u=>plus(front(u,.028),[0,.012,-.005]))
 inset(g,seal,up,.012,C,PIANO)
 if(type===3)return
 // Flush carbon roof insets and the small engine air intake behind the visor.
 if(type===1){
    panel([.337,0],[.756,.06],[.693,.833],[.342,.924],0x111426,GLASS,.012)
    line(roof,.37,.009,W,ALLOY,.018)
 }else if(type===4){
    panel([.046,.029],[.876,.143],[.469,.992],[.036,.96],0x757ea1,GLASS,.012)
    const a=steps(9,u=>p(.831-.327*u*u,.118+.815*u,.017))
    inset(g,a,up,.008,W,ION,0,.25)
 }else{
    const broad=type===5
    const u=broad?.437:.594
    panel([.094,.04],[.186,.051],[u,.969],[.079,.969],C,CF,.018)
    const b=steps(11,w=>p(.173+(u-.164)*w,.052+.905*w,.023))
    inset(g,b,up,.011,W,ALLOY,0,.57)
    if(!broad){
       const width=type===0?.224:.281
       const a=p(.014,.511,.082),b=p(width,.541,.069),c=p(width+.053,.526,.016),d=p(.014,.498,.014)
       const back=p(.097,1,.034)
       g.quad(a,b,back,p(.013,1,.031),W,PAINT)
       g.quad(b,c,p(width+.127,.98,.021),back,C,CF)
       grille(g,a,b,c,d,.216,.091)
       g.beam(a,b,.018,.011,Ti,STEEL)
    }
 }
 // Lit fasteners at the outer corners of the aft glazing.
 const run=steps(7,t=>plus(rear(.985,.024+t*.629),[s*.021,.008,0]))
 inset(g,run,[s,0,0],.007,W,ALLOY)
}
