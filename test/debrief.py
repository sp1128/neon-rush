from run import *
from responsive import shapes,sizing

def pass_line(page,style):
   return page.evaluate("""style=>{
      const g=testGame,r=g.race
      g.phase='still'
      let i,k=0
      while(!r.result&&r.time<170){
        if(k++%12===0)i=driveTest(r,style,.1,{cut:!!r.lesson?.cut})
        r.step(i)
        if(r.result||k%12===0)g.dispatch()
      }
      if(!r.result)throw Error('failed to pass line')
      g.view.frame(.016)
      g.complete()
      return [r.result.passed,r.stats.bumps,r.lesson?.name]
   }""",style)

def check(browser):
    p=new(browser,True,390,844)
    use_driver(p)
    err=[]
    p.on('pageerror',lambda e:err.append(str(e)))
    press(p,'raceSetup')
    p.locator('[data-do=course][data-idx="3"]').click()
    p.locator('[data-do=laps][data-idx="0"]').click()
    press(p,'apply')
    press(p,'start')
    p.wait_for_function("testGame.phase==='count'")
    res=pass_line(p,0)
    print(res)
    assert res[1]>=12
    p.wait_for_timeout(260)
    snap(p,'reviewRace')
    for w,h in shapes:
       p.set_viewport_size(dict(width=w,height=h))
       p.wait_for_timeout(60)
       assert not sizing(p)
    p.set_viewport_size(dict(width=390,height=844))
    label=p.locator('.review b').inner_text()
    press(p,'trainMistake')
    p.wait_for_function("testGame.phase==='count'")
    assert p.evaluate('testGame.race.lesson.name')==label
    print('targeted practice',label)
    press(p,'pause')
    press(p,'home')
    press(p,'raceSetup')
    press(p,'route')
    p.locator('[data-do=previewStage][data-idx="0"]').click()
    press(p,'tryStage')
    for st in [0,1,2]:
       p.wait_for_function("testGame.phase==='count'")
       res=pass_line(p,st)
       assert res[0]==(st==2)
       p.wait_for_timeout(270)
       assert p.locator('.bend-speeds b').count()==4
       assert p.locator('.bend-speeds .passed').count()==(4 if st==2 else 0)
       print('stage',st,res,p.locator('.lesson-tip').inner_text().splitlines()[0])
       for w,h in shapes:
          p.set_viewport_size(dict(width=w,height=h))
          p.wait_for_timeout(50)
          assert not sizing(p)
          assert not p.evaluate("[...document.querySelectorAll('.bend-speeds>div,.lesson-tip')].some(a=>a.scrollWidth>a.clientWidth+2)")
          if w in [1440,320,390,568]:snap(p,'report%d_%d'%(w,st))
       p.set_viewport_size(dict(width=390,height=844))
       if st<2:press(p,'restart')
    press(p,'showDemo')
    p.wait_for_function("testGame.phase==='count'&&testGame.race.demo")
    assert not err,err
    print('targeted replay OK')
    p.close()
if __name__=='__main__':
    with sync_playwright() as pw:
       b=pw.chromium.launch(channel='chrome',headless=True)
       check(b)
       b.close()

