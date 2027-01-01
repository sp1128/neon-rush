// Licensed with the rest of this project. For deterministic test drives only.
// No path or command data from this file are loaded into production builds.
export function driver(r,style=2,interval=.133,settings={}){
 const p=r.p,c=r.road,v=p.v
 const {grip}=r.spec
 const m=(x,l=0,h=1)=>Math.min(Math.max(x,l),h)
 const driftOK=style>=2
 const brakeOK=style>=1
 // At full lock the double filter reaches the new heading about 40 ms sooner.
 const predict=(settings.look??.084)+interval*.55
 const z=p.s+v*predict
 const section=((p.s%c.length)+c.length)%c.length
 const cut=c.cuts.find(a=>section>a.a-76&&section<a.b+2)
 let lane=0
 if(cut)lane=cut.sign*((settings.cut||p.cutLane>0)?(cut.x+c.half(z))/2-.32:-2.25)
 const gate=c.gates?.find(a=>section>a.s-110&&section<a.s+30)
 if(gate){
    // Approach from the open lane while the previous bend unwinds. Follow
    // the outside rail for a late apex, with room for keyboard quantization.
    const d=gate.s-section,tilt=c.curve(gate.s)*gate.side
    const k=m((d+30)/33)*m((110-d)/40)
    const hold=(settings.width??.48)*c.half(gate.s)+(tilt>0?-.16:.20)
    lane=lane*(1-k)-k*gate.side*hold
 }
 const k0=c.curve(z-3),k1=c.curve(z+3)
 const k=(k0+k1)*.5
 const drift=driftOK&&Math.abs(k)>.0144&&v>26
 const factor=1-m(p.x*c.curve(p.s),-.36,.36)
 const speed=v/factor
 const ff=k*speed
 const gripYaw=Math.min(v/15.5,1.78,65/Math.max(v,32))*(.17+.83*grip)
 const slideYaw=Math.min(v/15.05,2.45,2.57-.0117*v)*(.64+.36*grip)
 const lock=drift?slideYaw:gripYaw
 const carry=ff-p.steerVel
 const tight=gate&&section<gate.s+15
 const refine=tight?(settings.align??.53):settings.pos??.126
 const trial=ff-refine*(p.x-lane)-(tight?(settings.aim??5.6):settings.angle??4.01)*p.angle+carry*(settings.carry??.31)
 const turn=Math.abs(trial)>Math.max(.12,lock*(tight?(settings.trim??.28):settings.gate??.47))?Math.sign(trial):0
 let desired=114
 for(const t of c.turns){
   let d=t.start-p.s
   d-=c.length*Math.round(d/c.length)
   if(d<-(t.end-t.start)+Math.max(8,v*.154)||d>109)continue
   const rad=t.radius-(t.cut&&settings.cut?4:0)
   const lim=driftOK?Math.max(46,Math.min(99,(2.57*rad)/(1+.0117*rad)*(.64+.36*grip))):Math.sqrt(65*rad*(.17+.83*grip))
   desired=Math.min(desired,Math.sqrt((lim*(driftOK?(settings.factor??1.08):1))**2+2*50*Math.max(0,d-v*(settings.margin??.023))))
 }
 if(gate){
    const d=gate.s-section
    const rad=1/Math.max(.005,Math.abs(c.curve(gate.s)))-Math.max(0,lane*Math.sign(c.curve(gate.s)))
    const entry=Math.min(settings.gateSpeed??63,2.53*rad/(1+.0117*rad)*(.64+.36*grip))
    desired=Math.min(desired,Math.sqrt(entry*entry+2*50*Math.max(0,d-32)))
 }
 const brake=brakeOK&&v>desired+1.3
 const nitro=style>=3&&p.nitro<=.03&&p.energy>=50&&Math.abs(k)<.006&&desired>81&&r.time>.42&&!brake
 return {turn,drift,brake,nitro,gas:true,reset:false}
}
