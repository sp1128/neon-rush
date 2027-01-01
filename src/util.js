export const PI = Math.PI, TAU = PI*2
export const clamp = (x,a=0,b=1)=> Math.max(a,Math.min(b,x))
export const mod = (n,m)=> ((n % m)+m)%m
export const lerp = (a,b,t)=> a+(b-a)*t
export const damp = (a,b,k,dt)=> lerp(a,b,1-Math.exp(-k*dt))
export const smooth = (a,b,x)=> { let u=clamp((x-a)/(b-a)); return u*u*(3-2*u) }
export const mix3 = (a,b,t)=> [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]
export const plus = (a,b)=> [a[0]+b[0],a[1]+b[1],a[2]+b[2]]
export const sub = (a,b)=> [a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const mul = (a,t)=> [a[0]*t,a[1]*t,a[2]*t]
export const cross = (a,b)=> [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const dot = (a,b)=> a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const norm = a=>mul(a,1/(Math.sqrt(dot(a,a))||1))
export const add = (a,b,t)=> [a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t]
export const up=[0,1,0], right=[1,0,0], back=[0,0,1], O=[0,0,0]
export const color = h=> typeof h==="number" ? [(h>>16&255)/255,(h>>8&255)/255,(h&255)/255] : h
export const rand = seed=>()=>{
 seed |= 0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^(seed>>>15),1|seed)
 t=t+Math.imul(t^(t>>>7),61|t)^t; return ((t^(t>>>14))>>>0)/4294967296
}
export const pad = (n,len=2)=> String(n).padStart(len,"0")
export const timeText = (t,d=2)=> {
 if(t==null || !Number.isFinite(t))return '––:––.––'
 const n=Math.max(0,Math.floor(t*1000))
 return pad(Math.floor(n/60000))+':'+pad(Math.floor(n/1000)%60)+'.'+pad(n%1000,3).slice(0,d)
}
export const canvas2d = (w,h,alpha=true)=>{
 const c=document.createElement("canvas"); c.width=w; c.height=h; return c.getContext("2d",{alpha})
}
