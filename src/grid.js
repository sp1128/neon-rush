import {chassis,Race,STEP} from './race.js'
export const Hz=Math.round(1/STEP)
export const allowedSensitivity=[.81,1,1.21]
// LAN drivers run the same deterministic simulation on their device and on the
// host. Only steering and button states are accepted from a player's device.
export function encodeInput(i){
  return (i.turn+1)|(+i.drift<<2)|(+i.nitro<<3)|(+i.brake<<4)|(+i.gas<<5)|(+i.reset<<6)|((i.mini||0)<<7)|(+i.quick<<9)
}
function decodeInput(bits){
  return {turn:(bits&3)-1,drift:!!(bits&4),nitro:!!(bits&8),brake:!!(bits&16),gas:!!(bits&32),reset:!!(bits&64),mini:(bits>>7)&3,quick:!!(bits&512)}
}
export function move(r,steps,mask){
   const input=decodeInput(mask)
   for(let j=0;j<steps&&!r.result;j++)r.step(input)
}
export function makeTrial(options,seats,id,peers=false){
   const seat=seats.find(o=>o.id===id)
   let r=new Race({...seat,mode:3,track:options.track,series:options.series,precision:options.precision,laps:options.laps,difficulty:1})
   r.p.x=r.p.prevX=seat.x
   if(peers){
      r.number=id
      r.peers=[]
      for(let q of seats){
        if(q===seat)continue
        const car=chassis(q.id,-4,q.x,q.type,q.paint)
        car.name=String(q.id).padStart(2,'0')+' 号'
        car.samples=[]
        r.all.push(car);r.peers.push(car)
      }
      r.order=r.all.slice()
   }
   return r
}
export const poseKeys=['s','x','v','angle','slip','jump','air','pitch','turn','boost','brake','smoke','flash']
export function pose(p,tick){
  return [tick,...poseKeys.map(k=>Math.round(p[k]*1000)/1000)]
}
