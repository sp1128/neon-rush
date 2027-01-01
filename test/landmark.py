from run import *
import base64,io
def scan(zone,froms,video=False):
    with sync_playwright() as pw:
       b=pw.chromium.launch(headless=True,channel='chrome',args=['--ignore-gpu-blocklist'])
       page=new(b,False,1184,666)
       page.evaluate("""async id=>{
        const g=window.g=testGame
        await g.action('raceSetup');g.draft.track=id;g.draft.mode=1
        await g.action('apply');await g.start()
        g.phase='still';document.querySelector('#hud').hidden=true
        const c=document.createElement('canvas')
        c.width=g.pipe.w;c.height=g.pipe.h
        const cx=c.getContext('2d')
        window.frameAt=(d)=>{
           const r=g.race,u=g.view,p=r.p
           Object.assign(p,{s:d,x:0,v:85})
           u.clock=d/87+5
           u.frame(0,0)
           cx.drawImage(g.pipe.r.domElement,0,0)
           return c.toDataURL('image/jpeg',.92)
        }
       }""",zone)
       n=3
       plate=Image.new('RGB',(n*456,276*((len(froms)+n-1)//n)))
       from PIL import ImageDraw
       dra=ImageDraw.Draw(plate)
       for i,d in enumerate(froms):
         raw=page.evaluate("d=>frameAt(d)",d)
         data=base64.b64decode(raw.split(',')[1])
         Path('test/site%d_%s.jpg'%(zone,d)).write_bytes(data)
         im=Image.open(io.BytesIO(data))
         im.thumbnail((456,256))
         x,y=456*(i%n),276*(i//n)
         plate.paste(im,(x,y+18))
         dra.text((x+2,y+1),str(d),fill='white')
       plate.save('test/site%d.jpg'%zone,quality=91)
       b.close()
if __name__=='__main__':
   a=[[211,246,281,306,330,352,373,396,420,1330,1360,1389,1406,1428,1459,1482,1503,1524],
      [394,439,503,536,560,600,640,685,752,1290,1320,1380,1420,1470,1520,1570,1630,1680],
      [528,585,640,682,727,780,817,901,960,1510,1560,1605,1655,1705,1755,2240,2300,2370]]
   for j in sys.argv[1:] or ['0','1','2']:
      scan(int(j),a[int(j)])
