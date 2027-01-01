import * as T from 'three'
import {PI,TAU,add,mul,sub,plus,norm,dot,cross,color,mix3,lerp,up,right,back,O} from './util.js'

// Small indexed mesh writer shared by the car workshop and the circuit scenery.
export class Geo {
  constructor(){
    this.p=[]; this.n=[]; this.c=[]; this.t=[]; this.u=[]; this.i=[]
  }
  get length(){ return this.t.length }
  v(p,n,c,t,u=0,v=0){
    this.p.push(...p); this.n.push(...n); this.c.push(...color(c)); this.t.push(t); this.u.push(u,v)
    return this.length-1
  }
  tri(a,b,c,paint,t=0,uv,normal){
    let n=normal||norm(cross(sub(b,a), sub(c,a)))
    let i=this.length
    this.v(a,n,paint,t,uv?.[0],uv?.[1])
    this.v(b,n,paint,t,uv?.[2]??1,uv?.[3])
    this.v(c,n,paint,t,uv?.[4]??1,uv?.[5]??1)
    this.i.push(i,i+1,i+2)
    return this
  }
  quad(a,b,c,d,paint,t=0,uv,normal){
    let n=normal||norm(cross(sub(c,a),sub(d,b)))
    let i=this.length, cols=Array.isArray(paint)&&(paint.length===4&&typeof paint[0]!=="undefined") ? paint:null
    this.v(a,n,cols?cols[0]:paint,t,uv?.[0],uv?.[1])
    this.v(b,n,cols?cols[1]:paint,t,uv?.[2]??1,uv?.[3])
    this.v(c,n,cols?cols[2]:paint,t,uv?.[4]??1,uv?.[5]??1)
    this.v(d,n,cols?cols[3]:paint,t,uv?.[6],uv?.[7]??1)
    this.i.push(i,i+1,i+2,i+2,i+3,i)
    return this
  }
  fan(points,c,t=0){
    for(let j=2;j<points.length;j++) this.tri(points[0],points[j-1],points[j],c,t)
    return this
  }
  strip(l,r,c,t=0){
    for(let j=1;j<l.length;j++)this.quad(l[j-1],r[j-1],r[j],l[j],c,t)
    return this
  }
  extrude(points,dir,c,t=0,side=c){
    let q=points.map(p=>plus(p,dir))
    this.fan(points,c,t); this.fan(q,c,t)
    this.strip([...points,points[0]],[...q,q[0]],side,t)
    return this
  }
  grid(nx,ny,fn,paint,t=0,uv=null){
    const w=nx+1, base=this.length
    let p=[]
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)p.push(fn(i/nx,j/ny,i,j))
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      let k=j*w+i, m=k+base, dx=sub(p[i===nx?k:k+1],p[i?k-1:k]),dy=sub(p[j===ny?k:k+w],p[j?k-w:k])
      let n=norm(cross(dx,dy))
      this.v(p[k],n,typeof paint==='function'?paint(i/nx,j/ny,i,j):paint,t,...(uv?uv(i/nx,j/ny,i,j):[i/nx,j/ny]))
      if(i<nx&&j<ny)this.i.push(m,m+1,m+w+1,m+w+1,m+w,m)
    }
    return this
  }
  block(p,x,y,z,c,t=0,skipBottom=false){
    const a=sub(sub(sub(p,x),y),z), b=add(a,x,2), d=add(a,z,2), e=add(b,z,2)
    const A=add(a,y,2), B=add(b,y,2), D=add(d,y,2), E=add(e,y,2)
    this.quad(A,D,E,B,c,t); if(!skipBottom)this.quad(a,b,e,d,c,t)
    this.quad(a,A,B,b,c,t);this.quad(e,E,D,d,c,t)
    this.quad(b,B,E,e,c,t);this.quad(d,D,A,a,c,t)
    return this
  }
  box(p,dims,c,t=0,x=right,y=up,z=back){
    return this.block(p,mul(x,dims[0]*.5),mul(y,dims[1]*.5),mul(z,dims[2]*.5),c,t)
  }
  beam(a,b,w,h,c,t=0,axis=up){
    let d=sub(b,a), f=norm(d)
    const x=norm(cross(Math.abs(dot(f,axis))>.997?right:axis,f))
    this.block(mix3(a,b,.5),mul(x,w*.5),mul(cross(f,x),h*.5),mul(d,.5),c,t)
    return this
  }
  rod(a,b,r,c,t=0,sides=8,r2=r,cap=true){
    let f=norm(sub(b,a)),x=norm(cross(Math.abs(f[1])>.9?right:up,f)),y=cross(f,x)
    let i0=this.length, i1
    for(let j=0;j<sides;j++){
      const theta=j*TAU/sides,n=add(mul(x,Math.cos(theta)),y,Math.sin(theta))
      const i=this.v(add(a,n,r),n,c,t)
      this.v(add(b,n,r2),n,c,t)
      i1=j===sides-1?i0:i+2
      this.i.push(i,i1,i1+1,i1+1,i+1,i)
      if(cap&&j>=1&&j<sides-1)this.i.push(i0,i1,i,i0+1,i+1,i1+1)
    }
    return this
  }
  oval(p,size,c,t=0,n=12,m=7){
    return this.grid(n,m,(u,v)=>{
      let a=u*TAU,b=(v-.5)*(PI-.0001)
      return plus(p,[size[0]*Math.sin(a)*Math.cos(b),size[1]*Math.sin(b),size[2]*Math.cos(a)*Math.cos(b)])
    },c,t)
  }
  build(){
    const g=new T.BufferGeometry()
    for(let [key,data,n] of [['position',this.p,3],['normal',this.n,3],['aColor',this.c,3],['kind',this.t,1],['uv',this.u,2]])g.setAttribute(key,new T.Float32BufferAttribute(data,n))
    g.setIndex(this.i)
    return g
  }
}
export function tex(c,filter=2){
  const t=new T.CanvasTexture(c.canvas||c)
  t.anisotropy=filter
  return t
}
export function uniform(x){return {value:x}}
export function disposeTree(root,materials=false){
  let gs=new Set(),ms=new Set()
  root.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(materials&&o.material)ms.add(o.material)})
  for(let g of gs)g.dispose()
  for(let m of ms)m.dispose()
  root.removeFromParent()
}
export function imageTexture(src,repeat=true){
  return new Promise((resolve,reject)=>{
    const img=new Image()
    img.onload=()=>{
      const t=new T.Texture(img)
      t.wrapS=T.RepeatWrapping
      if(repeat)t.wrapT=T.RepeatWrapping
      t.anisotropy=4
      t.needsUpdate=true;resolve(t)
    }
    img.onerror=reject
    img.src=src
  })
}
