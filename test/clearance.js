// Validate scene geometry in an orthogonal frame at every road sample.
// Ignore the swept area of intentional dividers. Tests never modify the car.
window.clearance=async function(track){
 const g=testGame
 if(g.phase!=='home')g.toLobby()
 await g.action('raceSetup')
 Object.assign(g.draft,{track,laps:1,mode:1,downhill:false})
 await g.action('apply');await g.start()
 g.phase='still'
 const world=g.view.world,c=g.race.road,box=new Map(),counts=new Map()
 const dot=(a,x,y,z)=>a[0]*x+a[1]*y+a[2]*z
 const key=(x,z)=>Math.floor(x/16)*10000+Math.floor(z/16)
 let seen=0,nan=0
 const list=world.parts
 for(let i=0;i<c.count;i+=3){
   const f=c.frames[i],s=c.step*i
   const [x,y,z]=f.p
   for(let a=Math.floor((x-f.w-4)/16);a<=Math.floor((x+f.w+4)/16);a++){
      for(let b=Math.floor((z-f.w-4)/16);b<=Math.floor((z+f.w+4)/16);b++){
          let k=a*10000+b
          if(!box.has(k))box.set(k,[])
          box.get(k).push({f,x,y,z,s,cut:c.split(s)})
      }
   }
 }
 let test=(part,x,y,z,mat,rgb,source)=>{
    seen++
    if(!Number.isFinite(x+y+z)){nan++;return}
    const here=box.get(key(x,z))
    if(!here)return
    for(const at of here){
       const {f,s,cut}=at,dx=x-at.x,dy=y-at.y,dz=z-at.z
       if(Math.abs(dy)>8||Math.abs(dot(f.f,dx,dy,dz))>1.72)continue
       const h=dot(f.up,dx,dy,dz)
       if(h<.25||h>4.15)continue
       const lateral=dot(f.right,dx,dy,dz)
       const line=s+dot(f.f,dx,dy,dz),side=c.half(line)
       if(Math.abs(lateral)>side-.38)continue
       if(Math.abs(lateral)>side-2.46&&h>2.25)continue
       const divider=c.split(line)
       if(divider&&Math.abs(lateral-divider.sign*divider.x)<divider.w+.51)continue
       if(cut&&Math.abs(lateral-cut.sign*cut.x)<cut.w+.37)continue
       const k=[Math.floor(s/8)*8,part,mat].join(':')
       if(!counts.has(k))counts.set(k,{s:Math.round(s),part,h:+h.toFixed(1),x:+lateral.toFixed(1),side:+f.w.toFixed(1),mat,rgb,source,n:0})
       counts.get(k).n++
       break
    }
 }
 for(let i=0;i<list.length;i++){
    const m=list[i],geo=m.geometry,a=geo.attributes.position.array,idx=geo.index?.array
    const col=geo.attributes.aColor?.array
    const mat=m.material===world.mat?'world':m.material.vertexShader?.includes('attribute float kind')?'foliage':'other'
    for(let j=0;j<a.length;j+=3){
       test(i,a[j],a[j+1],a[j+2],mat,col&&Array.from(col.subarray(j,j+3)).map(x=>Math.round(255*x).toString(16).padStart(2,'0')).join(''),'point')
    }
    if(!idx)continue
    for(let j=0;j<idx.length;j+=3){
       const p=idx[j]*3,q=idx[j+1]*3,r=idx[j+2]*3
       for(const [l,t] of [[p,q],[q,r],[r,p]]){
          if(Math.abs(a[l]-a[t])+Math.abs(a[l+1]-a[t+1])+Math.abs(a[l+2]-a[t+2])<4)continue
          test(i,(a[l]+a[t])*.5,(a[l+1]+a[t+1])*.5,(a[l+2]+a[t+2])*.5,mat,'','edge')
       }
    }
 }
 return {seen,nan,length:c.length,issues:[...counts.values()].sort((a,b)=>a.s-b.s)}
}
