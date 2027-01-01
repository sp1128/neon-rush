import {clamp} from './util.js'

// Small boosts are earned by completing a drift. In assisted mode only the
// first one is automatic. Both modes get the same energy and time window.
export class Spray{
 constructor(){this.clear()}
 clear(){
   this.left=this.life=this.cooldown=this.queue=this.wait=this.fired=this.power=0
   this.first=this.nitro=-10
   this.kind=''
 }
 award(r,power,double){
   this.kind='corner'
   this.fired=0;this.left=double?2:1
   this.life=this.window=1.12
   this.cooldown=0;this.power=power
   if(!r.manualMini)this.use(r,true)
 }
 flight(r,landing){
    this.kind=landing?'land':'air'
    this.fired=0;this.left=1
    this.life=this.window=landing?.78:r.p.duration
    this.cooldown=0;this.power=landing?.42:.35
    if(!r.manualMini)this.use(r,true)
 }
 use(r,auto=false){
    if(!this.left||this.cooldown>0||this.life<=0)return
    let p=r.p
    // Let a thumb cross from drift to boost in one continuous swipe.
    if(!auto)this.queue--
    this.left--;this.fired++
    this.cooldown=.095
    const second=this.fired===2
    const label=this.kind==='air'?'空喷':this.kind==='land'?'落地喷':'小喷'
    if(!second){
       this.first=r.time
       p.kick=Math.max(p.kick,this.power)
       if(!auto){
          p.surge=Math.max(p.surge,.26)
          r.tell('mini',1,label)
       }else r.tell('autoMini',1,label)
    }else{
       const nitro=p.nitro>0&&r.time-this.nitro<=1.36
       const chain=nitro?(this.nitro>this.first?'WCW':'CWW'):''
       // Extra thrust remains useful even at the speed cap or on nitrous.
       p.kick=Math.min(1.55,Math.max(.16,p.kick)+(chain?.66:.51))
       p.surge=chain?.72:.48
       r.stats.doubles++
       if(chain)r.stats.combos++
       r.tell('mini',2,chain||'双喷')
    }
    r.stats.minis++
    p.flash=Math.max(p.flash,second?.158:.103)
    if(!this.left)this.life=0
 }
 tick(r,input,dt){
    this.cooldown=Math.max(0,this.cooldown-dt)
    this.life=Math.max(0,this.life-dt)
    this.wait=Math.max(0,this.wait-dt)
    if(this.life<=0)this.left=0
    if(this.wait<=0)this.queue=0
    if(input.mini){
       // Retain a tap during the last part of a slide or within a single
       // slow display frame. Do not carry spam over to the next corner.
       if(this.left||r.p.drifting&&r.driftTime>.22||r.p.jump>0&&r.p.jump<.15){
          this.wait=.188;this.queue=clamp(this.queue+Number(input.mini),0,2)
       }
       input.mini=0
    }
    if(this.queue&&!r.p.drifting&&r.p.wall<=0)this.use(r)
 }
}
