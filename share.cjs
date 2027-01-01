/**
 * Optional Wi-Fi play page. Only the compiled game and a local racing room
 * are available to invited devices. No service is started by the HTML file.
 * No directory listing, uploads, outbound requests or firewall changes.
 */
const {readFileSync,existsSync}=require('node:fs')
const {join}=require('node:path')
const http=require('node:http')
const {networkInterfaces}=require('node:os')
const {randomUUID}=require('node:crypto')
const {spawn}=require('node:child_process')
const QR=require('qrcode/lib/core/qrcode.js')
const {createRoom}=require('./server/room.js')
const {landing}=require('./server/landing.js')
const {gzipSync,gunzipSync}=require('node:zlib')
const name='极夜竞速.html'
const file=[join(__dirname,'..',name),join(__dirname,name),join(__dirname,'build','index.html'),join(__dirname,'..','index.html')].find(p=>existsSync(p))
if(!file){
 console.error('找不到极夜竞速.html，请保持解压后的文件夹结构。')
 process.exitCode=1
}else start()
function code(text){
 const grid=QR.create(text,{errorCorrectionLevel:'M'}).modules
 let n=grid.size,path=''
 for(let j=0;j<n;j++)for(let i=0;i<n;i++)if(grid.get(j,i))path+='M'+i+' '+j+'h1v1h-1Z'
 return '<svg aria-label="扫码打开游戏" role="img" shape-rendering="crispEdges" viewBox="-4 -4 '+(n+8)+' '+(n+8)+'"><path d="'+path+'"/></svg>'
}
function localAddresses(){
 const addresses=[]
 for(const [iface,arr] of Object.entries(networkInterfaces())){
   if(/virtual|vmware|virtualbox|vEthernet|TAP|loopback|docker|tailscale|zerotier|vpn|wsl|蓝牙/i.test(iface))continue
   for(const n of arr){
     if(n.internal||!(n.family==='IPv4'||n.family===4)||!(/^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(n.address)))continue
     addresses.push({address:n.address,wifi:/wi-?fi|wlan|无线/i.test(iface)})
   }
 }
 const pick=addresses.filter(o=>o.wifi)
 return (pick.length?pick:addresses).slice(0,2).map(n=>n.address)
}
function listen(host,port,router){
 return new Promise((ok,fail)=>{
    const server=http.createServer(router)
    server.on('error',fail)
    server.requestTimeout=10000;server.headersTimeout=8000
    server.listen(port,host,()=>ok(server))
 })
}
async function start(){
 const route='/'+randomUUID().replaceAll('-','').slice(0,12)
 const roomRoute=route+'/race'
 const attach=createRoom(roomRoute)
 const data=Buffer.from(readFileSync(file,'utf8').replace('<head>','<head><meta name="local-racing" content="'+roomRoute+'">'))
 const zipped=gzipSync(data,{level:3})
 const loopback=process.argv.includes('--self-check')||process.argv.includes('--local-test')
 let play='',consolePage,addresses=loopback?['127.0.0.2']:localAddresses()
 const servers=[]
 let respond=(res,status,type,data,gzip=false)=>{
   if(gzip){res.setHeader('Content-Encoding','gzip');res.setHeader('Vary','Accept-Encoding')}
   res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Content-Length':Buffer.byteLength(data),'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'})
   res.end(data)
 }
 const handler=local=>(req,res)=>{
   if(req.method==='GET'||req.method==='HEAD'){
     if(req.url===route||local&&req.url==='/play'){
       const gzip=(req.headers['accept-encoding']||'').toLowerCase().split(',').some(val=>{
          const [name,q]=val.trim().split(';')
          return name==='gzip'&&(!q||parseFloat(q.trim().slice(2))>0)
       })
       return respond(res,200,'text/html',gzip?zipped:data,gzip)
     }
     if(local&&req.url==='/')return respond(res,200,'text/html',play)
   }
   respond(res,404,'text/plain','Not found')
 }
 try{
   try{consolePage=await listen('127.0.0.1',9365,handler(true))}
   catch{consolePage=await listen('127.0.0.1',0,handler(true))}
   servers.push(consolePage)
   const port=consolePage.address().port
   const home='http://127.0.0.1:'+port+'/'
   attach(consolePage,'127.0.0.1',port)
   const links=[]
   for(let ip of addresses){
     try{
        const lane=await listen(ip,port,handler(false))
        attach(lane,ip,port)
        servers.push(lane);links.push('http://'+ip+':'+port+route)
     }catch{console.log('该网络地址不可用。')}
   }
   play=landing(links,code)
   console.log('\n  极夜竞速   NEON RUSH\n\n  电脑查看二维码   '+home)
   for(let url of links)console.log('  手机游戏地址     '+url)
   console.log('\n  仅提供本地游戏和好友对战。关掉本窗口或按 Ctrl+C 停止分享。\n')
   if(process.platform==='win32'&&!process.argv.includes('--no-open')){
     const child=spawn('powershell.exe',['-NoProfile','-NonInteractive','-Command',"Start-Process -FilePath '"+home+"'"],{windowsHide:true,stdio:'ignore',detached:true})
     child.on('error',()=>console.log('请在浏览器中打开 '+home))
     child.unref()
   }
   if(process.argv.includes('--self-check')){
     const query=(url,headers={})=>new Promise((ok,fail)=>http.get(url,{headers},r=>{
       let chunks=[];r.on('data',chunk=>chunks.push(chunk))
       r.on('end',()=>ok([r.statusCode,Buffer.concat(chunks)]))
     }).on('error',fail))
     const assert=require('node:assert/strict')
     assert.equal((await query(home))[0],200)
     assert.deepEqual((await query(home+'play'))[1],data)
     for(const url of links){
       assert.deepEqual((await query(url))[1],data)
       assert.deepEqual(gunzipSync((await query(url,{'Accept-Encoding':'gzip, deflate'}))[1]),data)
       assert.deepEqual((await query(url,{'Accept-Encoding':'gzip;q=0'}))[1],data)
       assert.equal((await query(new URL('/',url)))[0],404)
     }
     const qrPage=(await query(home))[1]
     if(process.argv.includes('--qr-page')){
        require('node:fs').mkdirSync(join(process.cwd(),'test'),{recursive:true})
        require('node:fs').writeFileSync(join(process.cwd(),'test','qr.html'),qrPage)
     }
     console.log('Local game pages verified')
     for(let server of servers)server.close()
   }
 }catch(err){
    for(let server of servers)server.close()
    console.error('启动失败',err.message)
    process.exitCode=1
 }
}
