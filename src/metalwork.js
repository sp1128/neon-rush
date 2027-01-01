// Hard-surface primitives. Each layer is committed to the same indexed shell.
import {TAU,PI,add,plus,sub,mul,norm,dot,cross,mix3,lerp} from './util.js'
import {rectUV} from './finish.js'

export const W=0xffffff,K=0x050710,C=0x111625,D=0x262e42,Ti=0x8998ac
export const PAINT=1,GLASS=2,CF=3,STEEL=4,EMIT=6,CHROME=8,EDGE=9,PIANO=10,STOP=11,
    ION=13,CORE=14,ALLOY=15,HONEY=16,LASER=17,BRAKE=18,FROST=19
export const closed=a=>a.concat([a[0]])
export const steps=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i))
export const shift=(a,b,d=1)=>a.map(p=>add(p,b,d))
export function average(a){
 let p=[0,0,0]
 for(let q of a)p=plus(p,q)
 return mul(p,1/a.length)
}
// A bevel catches a line of specular light as the camera moves.
export function bevel(g,path,out,depth,c=W,t=PAINT,edge=.078,side=C,kind=CF){
 const centre=average(path)
 const base=path.map(p=>add(mix3(p,centre,edge),out,depth))
 g.strip(closed(path),closed(base),side,kind)
 g.fan(base,c,t)
 return base
}
export function grille(g,a,b,c,d,sx=1,sy=1){
 g.grid(1,1,(u,v)=>mix3(mix3(a,b,u),mix3(d,c,u),v),W,HONEY,(u,v)=>rectUV('mesh',u*sx,v*sy))
}
// A continuous illuminated insert with mitred corners. The axis points out of
// the aperture, allowing the same code to form headlights, brake lamps and sills.
export function inset(g,path,axis,r,col,t,depth=0,end=1){
 let lo=[],hi=[]
 for(let i=0;i<path.length;i++){
   const p=add(path[i],axis,depth)
   const before=norm(sub(path[i],path[Math.max(i-1,0)]))
   const after=norm(sub(path[Math.min(i+1,path.length-1)],path[i]))
   const n=norm(cross(plus(before,after),axis))
   const scale=1/Math.max(.61,Math.abs(dot(n,norm(cross(i?before:after,axis)))))
   let k=r*lerp(1,end,i/(path.length-1))*scale
   lo.push(add(p,n,-k));hi.push(add(p,n,k))
 }
 g.strip(lo,hi,col,t)
 return [lo,hi]
}
export function strokes(g,path,axis,r,color,t,detail,fade=1){
 const outline=inset(g,path,axis,r*1.71,C,PIANO,0,fade)
 const glass=inset(g,path,axis,r*1.29,t===STOP?0x701022:0x39465c,STEEL,.006,fade)
 g.strip(outline[0],glass[0],0x111620,CF)
 g.strip(outline[1],glass[1],D,PIANO)
 inset(g,path,axis,r,color,t,.011,fade)
 if(detail)inset(g,path,axis,r*.32,t===STOP?0xff8270:W,t===STOP?STOP:LASER,.013,fade)
}
export function orbit(g,p,rx,ry,n=24,start=0,end=TAU,offset=0){
 return steps(n,u=>p(rx*Math.cos(lerp(start,end,u)),ry*Math.sin(lerp(start,end,u)),offset))
}
export function patch(g,p,rx,ry,d,c,k,n=24,rot=0){
 const points=orbit(g,p,rx,ry,n,rot,rot+TAU,d)
 if(k===CORE){
   for(let j=0;j<n;j++){
      const a=rot+j*TAU/n,b=rot+(j+1)*TAU/n
      g.tri(p(0,0,d),points[j],points[j+1],c,k,[0,0,Math.cos(a),Math.sin(a),Math.cos(b),Math.sin(b)])
   }
 }else g.fan(points.slice(0,n),c,k)
}
export function halo(g,p,rx,ry,r0,d,d2,col,kind,n=24,phase=0,span=TAU){
 g.strip(orbit(g,p,rx,ry,n,phase,phase+span,d),orbit(g,p,rx*r0,ry*r0,n,phase,phase+span,d2),col,kind)
}
export function fixing(g,p,rad,depth,highlight=Ti,t=CHROME){
 patch(g,p,rad,rad,depth,highlight,t,7)
 patch(g,p,rad*.54,rad*.54,depth+.0014,K,0,6)
}
export function vanes(g,rim,width,n,c=Ti,t=STEEL,skip=.16){
 for(let i=0;i<n;i++){
   const a=i*TAU/n,b=(i+1-skip)*TAU/n
   g.quad(rim(a,0),rim(b,0),rim(b,width),rim(a,width),c,t)
 }
}
