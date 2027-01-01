import {createServer} from 'node:http'
import {createOnlineRooms} from './room.js'

const host='127.0.0.1'
const port=Number(process.env.PORT||8791)

const attach=createOnlineRooms({
  path:'/games/neon-rush/room',
  origins:process.env.ALLOWED_ORIGINS
    ?process.env.ALLOWED_ORIGINS.split(',').map(origin=>origin.trim())
    :['https://game.xingyu350.com']
})

const server=createServer((request,response)=>{
  if(request.method==='GET'&&request.url==='/healthz'){
    response.writeHead(200,{
      'Content-Type':'application/json; charset=utf-8',
      'Cache-Control':'no-store'
    })
    response.end(JSON.stringify({ok:true,rooms:attach.rooms()}))
    return
  }
  response.writeHead(404)
  response.end()
})

attach(server)

server.listen(port,host,()=>{
  console.log(`Neon Rush rooms listening on http://${host}:${server.address().port}`)
})

process.once('SIGTERM',()=>{
  server.close()
  server.closeIdleConnections?.()
  attach.close()
  const force=setTimeout(()=>{
    server.closeAllConnections?.()
  },6000)
  force.unref()
})
