from run import *
import numpy as np,base64
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,channel='chrome',args=['--ignore-gpu-blocklist'])
 page=new(b,False,800,450)
 press(page,'start',0);page.wait_for_function("testGame.phase==='count'")
 page.evaluate("""()=>{
   const g=window.g=testGame
   g.phase='still';document.querySelector('#hud').hidden=true
   const c=document.createElement('canvas')
   const cols=5,rows=8,sw=268,sh=151
   c.width=cols*sw;c.height=rows*sh
   const cx=c.getContext('2d')
   window.lap=(id)=>{
     for(let i=0;i<40;i++){
        const r=g.race,u=g.view,p=r.p
        let offset=r.road.length*i/40
        Object.assign(p,{s:offset,x:i%8===0?r.road.half(offset)-1.3:i%7===1?1.36-r.road.half(offset):0,v:78})
        for(let bot of r.bots)bot.s=offset-131
        u.frame(0,0)
        cx.drawImage(g.pipe.r.domElement,(i%cols)*sw,Math.floor(i/cols)*sh,sw,sh)
     }
     return c.toDataURL('image/jpeg',.92)
   }
 }""")
 for j in [int(v) for v in sys.argv[1:]] or range(6):
    if j>0:
       page.evaluate("""async id=>{
        g.toLobby()
        await g.action('raceSetup');g.draft.track=id
        await g.action('apply')
        await g.start()
        g.phase='still'
       }""",j)
    raw=page.evaluate("i=>lap(i)",j)
    Path('test/scenery%d.jpg'%j).write_bytes(base64.b64decode(raw.split(',')[1]))
    img=np.asarray(Image.open('test/scenery%d.jpg'%j))
    print(j,[i for i in range(40) if np.std(img[i//5*151:i//5*151+151,i%5*268:i%5*268+268])<31])
 b.close()
