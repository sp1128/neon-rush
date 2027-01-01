import {WebSocketServer,WebSocket} from 'ws'
import {performance} from 'node:perf_hooks'
import {Hz,allowedSensitivity,makeTrial,move,pose} from '../src/grid.js'

const range=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b
import {tracks,cars,paints,validSeries} from '../src/catalog.js'
const checkOptions=x=>x&&range(x.track,0,tracks.length-1)&&range(x.laps,1,3)&&(x.series==null||validSeries(x.series)&&x.series[0]===x.track&&x.laps===1)&&(x.precision==null||typeof x.precision==='boolean')
const options=x=>({track:x.track,laps:x.laps,...(validSeries(x.series)?{series:[...x.series]}:{}),...(x.precision?{precision:true}:{})})
const same=(a,b)=>checkOptions(a)&&a.track===b.track&&a.laps===b.laps&&!!a.precision===!!b.precision&&String(a.series??'')===String(b.series??'')
const checkSeat=x=>checkOptions(x)&&range(x.type,0,cars.length-1)&&range(x.paint,0,paints.length-1)&&
    allowedSensitivity.includes(x.sensitivity)&&typeof x.auto==='boolean'&&typeof x.assist==='boolean'
const now=()=>performance.now()
const send=(socket,data)=>{
  if(socket.readyState!==WebSocket.OPEN)return
  if(socket.bufferedAmount>16384){socket.terminate();return}
  socket.send(JSON.stringify(data))
}

// One private room per user-launched station, shared by its local interfaces.
// The server never receives a player's name, a position, speed or final time.
export function createRoom(route){
 const ws=new WebSocketServer({noServer:true,perMessageDeflate:false,maxPayload:1024})
 const room=new Map()
 let config={track:0,laps:2},match=null
 const host=()=>room.values().next().value
 const broadcast=(event,skip=null)=>{for(let sock of room.keys())if(sock!==skip)send(sock,event)}
 const state=()=>broadcast(['room',config,Array.from(room.values(),({id,type,paint,ready,here})=>({id,type,paint,ready,here}))])
 const reset=()=>{
    match=null
    for(let m of room.values())m.ready=false
 }
 const abort=()=>{
    reset()
    for(let seat of room.values())seat.here=true
    broadcast(['abort']);state()
 }
 function rankings(){
   if(!match||!match.go)return
   const board=Array.from(match.players.values(),p=>{
      const row=[p.id,p.time||0,p.out||false]
      if(config.series)row.push(p.race.sectorTimes.map((t,i,a)=>t-(a[i-1]||0)))
      return row
   })
   const final=board.every(q=>q[1]>0||q[2])
   broadcast(['scores',board,final])
   if(final){reset();state()}
 }
 function start(){
   if(room.size<2||!Array.from(room.values()).every(m=>m.here&&(m===host()||m.ready)))return
   const seats=Array.from(room.values(),(m,i)=>({
      id:m.id,type:m.type,paint:m.paint,auto:m.auto,assist:m.assist,sensitivity:m.sensitivity,manualMini:m.manualMini,driftStyle:m.driftStyle,
      x:(i-(room.size-1)/2)*2.85
   }))
   // Offset paired cars symmetrically from the centerline. All start abreast.
   if(seats.length>=3){
      seats.sort((a,b)=>Math.abs(a.x)-Math.abs(b.x))
      const xs=seats.map(m=>m.x)
      seats.sort((a,b)=>a.id-b.id)
      seats.forEach((m,i)=>m.x=xs[i])
   }
   const players=new Map()
   for(let m of room.values()){
      m.here=false
      players.set(m.id,{id:m.id,race:makeTrial(config,seats,m.id),tick:0,loaded:false,out:false,time:0})
   }
   match={players,go:0,deadline:now()+30000}
   broadcast(['load',config,seats])
 }
 function loaded(p){
    p.loaded=true
    if(Array.from(match.players.values()).every(x=>x.loaded)){
       match.go=now()+3250
       match.deadline=match.go+(Math.max(config.laps*84,Math.ceil(p.race.goal/24))+60)*1000
       broadcast(['go',match.go])
    }
 }
 function drive(sock,p,list){
    if(p.time||p.out||!Array.isArray(list)||!list.length||list.length>32||list.length%2)return
    const oldSector=p.race.sectorTimes.length
    const limit=Math.floor((now()-match.go)*Hz/1000)+Hz*.28
    for(let j=0;j<list.length;j+=2){
       const n=list[j],mask=list[j+1]
       if(!range(mask,0,895)||(mask&384)===384||(mask&3)===3||!range(n,1,Hz*8)||p.tick+n>limit){sock.terminate();return}
       move(p.race,n,mask)
       p.tick+=n
       p.race.events.length=0
       if(p.race.result){
          p.time=p.race.result.time
          match.deadline=Math.min(match.deadline,now()+60000)
          break
       }
    }
    broadcast(['pose',p.id,pose(p.race.p,p.tick)],sock)
    if(p.time||p.race.sectorTimes.length!==oldSector)rankings()
 }
 function receive(sock,msg){
   if(!Array.isArray(msg))return
   const [kind,value,seen]=msg
   if(kind==='ping'&&Number.isFinite(value))return send(sock,['pong',value,now()])
   if(!room.has(sock)){
      if(kind!=='hello'||!checkSeat(value))return sock.close(1008,'invalid')
      if(match||room.size>=6)return sock.close(1008,match?'busy':'full')
      let id=1
      for(const taken of Array.from(room.values()).map(m=>m.id).sort((a,b)=>a-b))if(id===taken)id++
      const {type,paint,auto,assist,sensitivity}=value
      room.set(sock,{id,type,paint,auto,assist,sensitivity,manualMini:value.manualMini===true,driftStyle:range(value.driftStyle,0,2)?value.driftStyle:0,ready:false,here:true})
      if(room.size===1)config=options(value)
      send(sock,['id',id])
      state()
      return
   }
   const m=room.get(sock)
   if(!match){
      if(kind==='back'){m.here=true;state();return}
      if(!m.here)return
      if(kind==='set'&&host()===m&&checkOptions(value)&&!same(value,config)){
         config=options(value)
         for(let x of room.values())x.ready=false
         state()
      }else if(kind==='ready'&&typeof value==='boolean'){
         // A late ready signal cannot accept a course the player hasn't seen.
         m.ready=value&&same(seen,config)
         state()
      }
      else if(kind==='begin'&&host()===m&&(value==null||same(value,config)))start()
      return
   }
   const p=match.players.get(m.id)
   if(!match.go&&kind==='loaded')loaded(p)
   else if(match.go&&kind==='cmd')drive(sock,p,value)
 }
 ws.on('connection',sock=>{
   let limit=now(),budget=104
   sock.lastContact=now()
   sock.on('message',(data,binary)=>{
     const t=now()
     if(t>limit+1000){budget=104;limit=t}
     if(binary||--budget<0)return sock.terminate()
     sock.lastContact=t
     let msg
     try{msg=JSON.parse(data.toString())}catch{return sock.terminate()}
     receive(sock,msg)
   })
   sock.on('error',()=>sock.terminate())
   sock.on('close',()=>{
     const seat=room.get(sock)
     if(!seat)return
     room.delete(sock)
     if(!match){state();return}
     if(!room.size){reset();return}
     if(!match.go){abort();return}
     const p=match.players.get(seat.id)
     if(!p.time)p.out=true
     rankings()
   })
 })
 const check=setInterval(()=>{
    const t=now()
    for(let sock of ws.clients)if(t-sock.lastContact>12000)sock.terminate()
    if(!match)return
    if(t>=match.deadline){
       if(!match.go)return abort()
       for(let p of match.players.values())if(!p.time)p.out=true
       rankings()
    }
 },1000)
 check.unref()
 return function attach(httpServer,host,port){
   const authority=host+':'+port
   httpServer.on('upgrade',(request,socket,head)=>{
     if(request.url!==route||request.headers.host!==authority||request.headers.origin!=='http://'+authority||ws.clients.size>=12){
        socket.destroy()
        return
     }
     ws.handleUpgrade(request,socket,head,client=>ws.emit('connection',client,request))
   })
 }
}
