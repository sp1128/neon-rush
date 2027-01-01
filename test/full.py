from run import *
from time import monotonic
def complete(p,lapcap='full',desc='champion',style=3):
    race(p)
    use_driver(p)
    start=monotonic()
    held=set()
    times=[]
    lastSnap=-1
    p.evaluate("""()=>{
      const g=testGame
      window.intervalData=[]
      let t=0
      function read(n){
       if(t!==0)intervalData.push(n-t)
       t=n
       if(g.phase==='race')requestAnimationFrame(read)
      }
      requestAnimationFrame(read)
    }""")
    while monotonic()-start < 210:
       t,lap,end,cmd=p.evaluate("""(style)=>{
         const g=testGame,r=g.race,p=r.p,v=p.v,c=r.road,keys=[];
         const i=driveTest(r,style,.125)
         if(i.turn)keys.push(i.turn<0?'a':'d')
         if(i.drift)keys.push('Space')
         if(i.brake)keys.push('s')
         if(i.nitro)keys.push('Shift')
         return [r.time,r.lap,!!r.result,keys]
       }""",style)
       if end:break
       if lap>1 and lastSnap<0:
          print('new lap',t,flush=True)
          lastSnap=lap
       for key in held-set(cmd):p.keyboard.up(key)
       for key in set(cmd)-held:p.keyboard.down(key)
       held=set(cmd)
       p.wait_for_timeout(110)
    for key in held:p.keyboard.up(key)
    p.wait_for_function("testGame.phase==='results'",timeout=10000)
    p.wait_for_timeout(320)
    a=p.evaluate("""()=>{
     const g=testGame, f=window.intervalData.slice(5).sort((a,b)=>a-b)
     return [g.race.result,g.record,f.length*1000/f.reduce((a,b)=>a+b,0),f[Math.floor(f.length*.95)],f.at(-1),g.level,g.pipe.r.info.memory]
    }""")
    print(desc,a,flush=True)
    snap(p,desc)
    return a
def full(browser):
    p=new(browser,False,1366,768)
    press(p,'start')
    x=complete(p,desc='full')
    assert len(x[0]['laps'])==2
    assert x[1]['saved']
    press(p,'home',270)
    press(p,'raceSetup')
    p.locator('[data-do=mode][data-idx="1"]').click()
    p.locator('[data-do=laps][data-idx="0"]').click()
    p.locator('[data-do=course][data-idx="1"]').click()
    press(p,'apply');press(p,'next');press(p,'start')
    q=complete(p,desc='solo')
    assert len(q[0]['laps'])==1
    p.reload();p.wait_for_selector('#home:not([hidden])');p.wait_for_timeout(550)
    press(p,'record',295);snap(p,'logs')
    press(p,'close')
    press(p,'start')
    race(p)
    print('check ghost',p.evaluate("""()=>[testGame.race.ghost?.frames?.length,testGame.race.road.index,testGame.race.mode,testGame.race.p.type,testGame.hud.best]"""),flush=True)
    p.wait_for_timeout(3190)
    print('ghost location',p.evaluate("()=>[testGame.race.ghost.s,testGame.race.p.s]"),flush=True)
    assert p.evaluate('testGame.race.ghost?.frames?.length>250 && testGame.race.ghost.s>10 && testGame.hud.best>10')
    snap(p,'ghost')
    p.close()
if __name__=='__main__':
 with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    full(browser)
    browser.close()
