/* Static scenery / camera visibility test. All triangles in World.parts have
   coordinates in the road's space. Cast from the live chase camera to the
   local car's roof for centered and near-wall positions along the course. */
window.sight=async function(track){
 const g=testGame
 if(g.phase!=='home')g.toLobby()
 await g.action('raceSetup');Object.assign(g.draft,{track,type:0,mode:1,downhill:false,laps:1})
 await g.action('apply');await g.start();g.phase='still'
 const v=g.view,p=g.race.p,road=g.race.road,world=v.world
 if(!v.cam)throw Error('3D required')
 const key=(x,z)=>x*65536+z,cell=x=>Math.floor(x/6)
 const grid=new Map()
 const parts=world.finishSign?[...world.parts,world.finishSign]:world.parts
 const arm=(lo,hi,start,end,callback)=>{
    for(let i=cell(lo);i<=cell(hi);i++)for(let j=cell(start);j<=cell(end);j++)callback(key(i,j))
 }
 const V=v.cam.position.constructor
 const P=new V(),A=new V(),B=new V(),C=new V(),AB=new V(),AC=new V(),H=new V(),S=new V(),Q=new V()
 const o=v.cam.position,dir=new V()
 const hit=(a,b,c)=>{
    AB.subVectors(b,a);AC.subVectors(c,a);H.crossVectors(dir,AC)
    const det=AB.dot(H)
    if(Math.abs(det)<1e-8)return false
    S.subVectors(o,a)
    const u=S.dot(H)/det
    if(u<0||u>1)return false
    Q.crossVectors(S,AB)
    const b1=dir.dot(Q)/det
    if(b1<0||b1+u>1)return false
    const d=AC.dot(Q)/det
    return d>.009&&d<.992?d:0
 }
 for(let s=0;s<road.length;s+=5){
    const f=road.at(s),w=f.w+5
    arm(f.p[0]-w,f.p[0]+w,f.p[2]-w,f.p[2]+w,k=>{if(!grid.has(k))grid.set(k,[])})
 }
 let count=0
 for(let i=0;i<parts.length;i++){
   const m=parts[i],a=m.geometry.attributes.position.array,idx=m.geometry.index?.array
   if(!idx)continue
   for(let j=0;j<idx.length;j+=3){
     const l=3*idx[j],r=3*idx[j+1],q=3*idx[j+2]
     const x0=Math.min(a[l],a[r],a[q]),x1=Math.max(a[l],a[r],a[q])
     const z0=Math.min(a[l+2],a[r+2],a[q+2]),z1=Math.max(a[l+2],a[r+2],a[q+2])
     const y0=Math.min(a[l+1],a[r+1],a[q+1]),y1=Math.max(a[l+1],a[r+1],a[q+1])
     arm(x0,x1,z0,z1,k=>grid.get(k)?.push(i,j,x0,x1,y0,y1,z0,z1))
     count++
   }
 }
 const samples=[],groups={}
 let rays=0,blocked=0,nans=0
 for(const aspect of [844/390,390/844])for(const far of [0,1])for(const lane of [-1,0,1]){
   v.cam.aspect=aspect;v.far=far;v.touch=true
   for(let s=0;s<road.length;s+=1.8){
     const f=road.at(s)
     const turn=Math.abs(f.k)>.014?Math.sign(f.k):0
     const x=(f.w-1.97)*lane
     const split=road.split(s)
     if(split&&Math.abs(split.sign*x-split.x)<split.w+1.37)continue
     let air=0
     for(const pad of road.pads)if(pad.jump&&s>pad.s-6&&s<pad.s+54){
        const m=(s-pad.s+6)/60;air=m*(1-m)*9.4
     }
     Object.assign(p,{s,x,air,slip:turn*.34,angle:turn*.079,hit:0,v:68})
     v.aim(0)
     P.fromArray(f.p).addScaledVector(A.fromArray(f.right),p.x).addScaledVector(A.fromArray(f.up),air+.892)
     dir.subVectors(P,o)
     if(!Number.isFinite(o.x+o.y+o.z))nans++
     rays++
     const x0=Math.min(P.x,o.x),x1=Math.max(P.x,o.x),z0=Math.min(P.z,o.z),z1=Math.max(P.z,o.z)
     const y0=Math.min(P.y,o.y),y1=Math.max(P.y,o.y)
     let block=false
     arm(x0,x1,z0,z1,k=>{
        if(block)return
        const t=grid.get(k)
        if(!t)return
        for(let j=0;j<t.length;j+=8){
           if(t[j+2]>x1||t[j+3]<x0||t[j+4]>y1||t[j+5]<y0||t[j+6]>z1||t[j+7]<z0)continue
           const m=parts[t[j]],a=m.geometry.attributes.position.array,idx=m.geometry.index.array,u=t[j+1]
           A.fromArray(a,idx[u]*3);B.fromArray(a,idx[u+1]*3);C.fromArray(a,idx[u+2]*3)
           let distance=hit(A,B,C)
           if(!distance)continue
           block=true
           const code=[t[j],Math.floor(s/15)*15].join('/')
           if(!groups[code])samples.push({part:t[j],s:+s.toFixed(2),x:+x.toFixed(2),aspect,far,air,frac:+distance.toFixed(2)})
           groups[code]=(groups[code]||0)+1
           blocked++
           break
        }
     })
   }
 }
 return {track,rays,blocked,nans,count,samples,groups}
}

