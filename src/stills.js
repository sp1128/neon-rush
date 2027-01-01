import {PI} from './util.js'

// One source of truth for the sprite camera and the glow/jet overlays.
// Modes 0-7 are the free turntable. 8-11 are dedicated inspection angles.
export function spriteCamera(race,frame){
 const extra=!race&&frame>=8
 const yaw=race?-(frame%4)*.168:extra?[.026,.602,.169,.632][frame-8]:(2.417-frame*PI*.25)
 return {
   yaw,distance:race?7.58:6.94,
   height:race?2.785:extra?[5.03,2.353,1.469,1.694][frame-8]:1.523,
   target:race?.399:extra?[.143,.519,.794,.794][frame-8]:.601,
   span:race?3.62:extra?3.68:3.31
 }
}
export function projectSprite(race,frame,cx,cy,w){
 const {yaw,distance,height,target,span}=spriteCamera(race,frame)
 const c=Math.cos(yaw),s=Math.sin(yaw),pitch=Math.atan2(height-target,distance)
 const cp=Math.cos(pitch),sp=Math.sin(pitch),focal=w*.5*distance/span
 return (x,y,z)=>{
    const dx=x*c+z*s,dz=z*c-x*s-distance,dy=y-height
    const k=focal/(-cp*dz-sp*dy)
    return [cx+dx*k,cy-(cp*dy-sp*dz)*k,k]
 }
}
