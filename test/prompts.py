from run import *
import io
from PIL import ImageDraw
from itertools import product
with sync_playwright() as pw:
   b=pw.chromium.launch(channel='chrome',headless=True)
   grids=[]
   for i,lite in enumerate([False,True]):
      p=new(b,True,390,844,BASE+('#lite' if lite else ''))
      p.evaluate("""async ()=>{
        const g=window.g=testGame
        await g.action('raceSetup')
        g.draft.track=3;g.draft.mode=2;g.draft.exercise=0
        await g.action('apply');await g.start();g.phase='still'
        const r=g.race,p=r.p,t=r.lesson.turns[0]
        window.setOffset=off=>{
           r.time=1.3;Object.assign(p,{v:79,s:(off===-300?t.end-12:t.start+off),x:1.4,drifting:off===-300,slip:off===-300?-.49:0})
           g.view.frame(.02);g.hud.frame(.02,'race')
           let rect=g.hud.turnHint.getBoundingClientRect(),mini=g.hud.mini.getBoundingClientRect()
           let buttons=[...document.querySelectorAll('#hud button')].filter(b=>b.offsetWidth).map(b=>b.getBoundingClientRect())
           const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top
           return {text:g.hud.turnHint.innerText.replaceAll('\\n',' '),height:rect.height,width:rect.width,clash:buttons.some(b=>overlap(b,rect)),map:overlap(mini,rect)}
        }
      }""")
      p.wait_for_timeout(490)
      for w,h in [(320,568),(390,844),(568,320),(667,375),(844,390),(1024,768),(768,1024),(1440,810)]:
         p.set_viewport_size(dict(width=w,height=h));p.wait_for_timeout(110)
         for off in [-77,-47,-18,14,-300]:
            status=p.evaluate("o=>setOffset(o)",off)
            print(i,w,h,off,status,flush=True)
            assert status['height']<h*.145 and not status['clash'] and not status['map'] and status['width']<.87*w
            if (w,h) in [(390,844),(568,320),(844,390)] and off in [-47,-18,-300]:
               im=Image.open(io.BytesIO(p.screenshot(type='jpeg',quality=86))).convert('RGB')
               im.thumbnail((384,335))
               grids.append(im)
      p.close()
   board=Image.new('RGB',(384*3,335*6),'#191929')
   for j,im in enumerate(grids):board.paste(im,((j%3)*384+(384-im.width)//2,(j//3)*335+(335-im.height)//2))
   board.save('test/prompts.jpg',quality=88)
   b.close()

