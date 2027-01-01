from run import *
from responsive import shapes,sizing

def playback(b,device,lite=False):
   w,h=(390,844) if device else (1440,810)
   p=new(b,device,w,h,BASE+('#lite' if lite else ''))
   err=[]
   p.on('pageerror',lambda e:err.append(str(e)))
   press(p,'next')
   press(p,'raceSetup')
   p.locator('[data-do=course][data-idx="4"]').click()
   press(p,'route',250)
   press(p,'showDemo')
   race(p)
   p.wait_for_function('testGame.race.time>1.47')
   key='lite' if lite else 'm' if device else 'd'
   snap(p,'demo'+key)
   assert p.evaluate('testGame.race.demo.rate===0.5&&testGame.race.p.type===0')
   if not device: p.keyboard.press('Space')
   else:p.locator('#demoSpeed').tap()
   p.wait_for_function('testGame.race.demo.rate===0.75')
   press(p,'demoSpeed')
   p.wait_for_function('testGame.race.demo.rate===1')
   p.keyboard.down('a')
   press(p,'pause')
   assert p.evaluate("testGame.phase==='paused'&&testGame.race.demo")
   p.keyboard.up('a')
   press(p,'resume')
   race(p)
   p.wait_for_function("testGame.phase==='results'",timeout=35000)
   assert p.evaluate("testGame.race.result.passed && !localStorage.getItem('neonrush.v2.records')")
   assert '轮到你' in p.locator('#card').inner_text()
   p.wait_for_timeout(210)
   snap(p,'demodone'+key)
   press(p,'showDemo')
   p.wait_for_function("testGame.phase==='count'")
   if device and not lite:
      p.evaluate("""()=>{
        const g=testGame
        g.phase='still'
        for(let i=0;i<205;i++)g.race.step(g.race.demo.next())
        g.hud.frame(.1,'race')
        g.view.frame(.01)
      }""")
      for cw,ch in shapes:
          p.set_viewport_size(dict(width=cw,height=ch))
          p.wait_for_timeout(100)
          check=p.evaluate("""()=>{
             let boxes=['#demoKeys','.try-it','#demoSpeed','.readout','#hud .timing','#hud .counter','#turnHint'].map(s=>document.querySelector(s).getBoundingClientRect())
             let overlap=[]
             for(let [i,a] of boxes.entries()){
                if(a.top<0||a.left<0||a.right>innerWidth||a.bottom>innerHeight)overlap.push([i,'edge'])
                for(let [j,b] of boxes.entries())if(i<j&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)overlap.push([i,j])
             }
             return overlap
          }""")
          if check:print('Demo overlap',cw,ch,check,flush=True)
          if (cw,ch) in [(568,320),(844,390),(320,568),(768,1024)]:snap(p,'demo'+str(cw))
      p.evaluate("testGame.phase='race'")
   p.set_viewport_size(dict(width=w,height=h))
   press(p,'restart')
   p.wait_for_function("testGame.phase==='count'&&testGame.race.p.type===1&&!testGame.race.demo")
   assert p.locator('#demoKeys').is_hidden()
   assert p.locator('#demoSpeed').is_hidden()
   assert p.locator('[data-do=retryStage]').is_visible()
   press(p,'pause')
   press(p,'home')
   assert not err,err
   print('Practice demo OK',key)
   p.close()
if __name__=='__main__':
 with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True)
    for dev,lite in [(True,False),(False,False),(True,True)]:
        playback(b,dev,lite)
    b.close()

