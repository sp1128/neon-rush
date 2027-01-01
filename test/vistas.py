from run import *
from PIL import ImageDraw
import base64,io
def album(browser,t,wide=1320,h=742,positions=None):
    page=new(browser,False,wide,h)
    log=[]
    page.on("pageerror",lambda e:log.append(e.message[:300]))
    page.on('console',lambda m:log.append(m.text[:350]) if m.type=='error' else None)
    page.evaluate("""async i=>{
       let g=window.g=testGame
       await g.action('raceSetup')
       Object.assign(g.draft,{track:i,mode:1,type:0,paints:[2,1,2],laps:1,downhill:i===4})
       await g.action('apply')
       const t=performance.now()
       await g.start();g.phase='still'
       if(!g.view)throw new Error(document.querySelector('#reason').textContent)
       window.elapsed=(performance.now()-t).toFixed(0)
       window.shot=(arg)=>{
          const v=g.view,c=g.race.road
          const d=arg
          let p=g.race.p
          p.s=d;p.x=0;p.v=61;p.angle=0;p.slip=0
          v.clock=7+d/70
          v.frame(0)
          const inf=g.pipe.r.info
          return [g.pipe.r.domElement.toDataURL('image/jpeg',.94),inf.render.triangles,inf.render.calls,inf.memory.geometries,inf.memory.textures]
       }
    }""",t)
    print('world',t,'load',page.evaluate('elapsed'),'ms',flush=True)
    if positions is None:
       positions=([0,39,99,202,287,370,476,572,646,774,860,975,1070,1133,1264,1425,1536,1660,1808,1906,2042,2131,2159,2172,2238,2337,2415,2580,2730,2850,2965,3114,3267,3415] if t==4 else [0,63,139,209,283,365,445,506,621,675,766,840,919,1066,1134,1221,1303,1398,1490,1554,1677,1804,1885,1948,2073,2201,2316,2430,2512,2655,2781,2931])
    cols=4
    grid=Image.new('RGB',(400*cols,243*math.ceil(len(positions)/cols)))
    pen=ImageDraw.Draw(grid)
    for j,d in enumerate(positions):
       data,tri,calls,geom,textures=page.evaluate('d=>shot(d)',d)
       im=Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB')
       im.save('test/v%d_%d.jpg'%(t,d),quality=96,subsampling=0)
       slot=(j%cols*400,j//cols*243)
       grid.paste(im.resize((400,225),Image.Resampling.LANCZOS),(slot[0],slot[1]+16))
       pen.text(slot,'%d  %dk  %d calls'%(d,tri/1000,calls),fill='white')
    grid.save('test/vistas%d.jpg'%t,quality=91)
    print(t,'angles',len(positions),'geom/tex',geom,textures,'errors',log[:2],flush=True)
    page.context.close()
    assert not log
if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
        for i in sys.argv[1:] or ['4','5']:album(b,int(i))
        b.close()

