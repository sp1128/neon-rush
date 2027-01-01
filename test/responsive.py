from lan import *
from PIL import Image,ImageDraw
import io
shapes=[(320,568),(360,640),(390,844),(414,896),(568,320),(604,330),(667,375),(844,390),(900,480),(1024,768),(768,1024),(820,1180),(1280,800),(1440,810),(1024,1024),(384,730)]
def sizing(p):
 return p.evaluate("""()=>{
    const $=s=>Array.from(document.querySelectorAll(s))
    return $('#card:not([hidden]),.scroller,.dialog-title,.dialog-foot,.field,.result-buttons,.dock,.log,.link-map,.team,#home button:not(.swatch),.garage-info,.title-line,.stat,.select-car,.garage-label,.result-stats').filter(e=>e.offsetHeight>0&&e.scrollWidth>e.clientWidth+3).map(e=>[e.className,e.clientWidth,e.scrollWidth])
 }""")
def direct(p,a):
 p.evaluate("s=>testGame.action(s)",a)
def panels(url,pw):
 browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
 a=new(browser,True,390,844,url)
 a.on('pageerror',lambda e:print('ERR',e))
 samples=[(320,568),(390,844),(568,320),(844,390),(768,1024),(1024,768)]
 count=0
 sheets=[]
 def capture(p,group,j):
    im=Image.open(io.BytesIO(p.screenshot(type='jpeg',quality=81))).convert('RGB')
    im.thumbnail((350,324),Image.Resampling.LANCZOS)
    count=group*len(samples)+j
    sheets.append((count,im))
 for w,h in shapes:
    a.set_viewport_size(dict(width=w,height=h));a.wait_for_timeout(90)
    for group,key in enumerate(['home','settings','guide','raceSetup','practice']):
      if key=='practice':
         direct(a,'raceSetup')
         a.evaluate("()=>{testGame.draft.track=1;testGame.draft.mode=2;testGame.openPanel('setup',true)}")
      elif key!='home':direct(a,key)
      overflow=sizing(a)
      if overflow: print('layout',key,w,h,overflow,flush=True)
      if key in ('home','settings','raceSetup','practice') and (w,h) in samples:
         public={'home':0,'settings':1,'raceSetup':2,'practice':4}
         a.wait_for_timeout(140)
         capture(a,public[key],samples.index((w,h)))
      if key!='home':direct(a,'close')
 a.set_viewport_size(dict(width=390,height=844))
 direct(a,'start')
 wait(a,"testGame.phase==='count'")
 a.evaluate("""()=>{
     const g=testGame,r=g.race,p=r.p;g.phase='still'
     r.time=64.21054;r.lapTimes=[25.042,20.652,18.51654];r.lap=3;r.laps=3
     r.result={time:r.time,laps:r.lapTimes,place:2,stats:{...r.stats,drifts:26,max:370,nitro:11,air:8}}
     g.hud.el.hidden=true;g.phase='results';g.record={saved:true,improved:false,old:59.487}
     g.openPanel('results')
 }""")
 for w,h in shapes:
    a.set_viewport_size(dict(width=w,height=h));a.wait_for_timeout(90)
    overflow=sizing(a)
    if overflow:print('layout results',w,h,overflow,flush=True)
    if (w,h) in samples:capture(a,3,samples.index((w,h)))
 a.locator('[data-do=nextRace]').click()
 wait(a,"testGame.phase==='count'&&testGame.race.road.index===1")
 print('next circuit OK',flush=True)
 direct(a,'pause');direct(a,'home')
 direct(a,'settings')
 a.locator('[data-do=renderer]').click()
 a.wait_for_function('window.testGame?.phase==="home"&&window.testGame.pipe.lite')
 direct(a,'settings')
 a.locator('[data-do=renderer]').click()
 a.wait_for_function('window.testGame?.phase==="home"&&!!window.testGame.pipe.r')
 print('renderer restored',flush=True)
 seen=Image.new('RGB',(350*6,324*5),'#202232')
 for i,im in sheets:
    seen.paste(im,((i%6)*350+(350-im.width)//2,i//6*324+(324-im.height)//2))
 seen.save('test/responsives.jpg',quality=90)
 browser.close()
if __name__=='__main__':
 with launch() as urls,sync_playwright() as pw:
    panels(urls[0],pw)
