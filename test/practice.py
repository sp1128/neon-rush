from run import *
from PIL import ImageDraw
def check(p,device):
    use_driver(p)
    press(p,'raceSetup')
    p.locator('[data-do=course][data-idx="3"]').click()
    p.locator('[data-do=mode][data-idx="2"]').click()
    p.locator('[data-do=exercise][data-idx="0"]').click()
    press(p,'apply')
    assert '四连发卡' in p.locator('#courseDetails').inner_text()
    press(p,'start')
    p.wait_for_function("testGame.phase==='count'")
    p.wait_for_timeout(390)
    suffix='touch' if device else 'pc'
    snap(p,'lessonStart'+suffix)
    assert p.evaluate("testGame.hud.progress.style.width==='0%'&&testGame.race.exercise===0&&testGame.race.start>0")
    race(p)
    p.wait_for_timeout(330)
    if device: p.locator('[data-do=retryStage]').tap()
    else:p.keyboard.press('r')
    p.wait_for_function("testGame.phase==='count'&&testGame.race.time===0")
    # Exercise every result type using digital inputs. The same integrator is used in real-time play.
    for index in range(20):
        p.wait_for_function("testGame.phase==='count'")
        res=p.evaluate("""index=>{
            let g=testGame,r=g.race,t=r.lesson
            if(!t)throw Error('wrong mode')
            g.phase='still'
            let hit=[],steps=0,keys,percentage,text,prompt
            while(!r.result&&r.time<22){
               if(steps%12===0)keys=driveTest(r,index?2:0,.1,{cut:t.cut})
               r.step(keys)
               steps++
               if(steps%12===0||r.result){
                 g.dispatch()
                 g.hud.frame(.1,'race')
                 if(r.time>1.1&&!percentage){
                    percentage=parseFloat(g.hud.progress.style.width)
                    text=g.hud.placeNo.innerText
                    prompt=g.hud.turnHint.textContent
                 }
               }
            }
            if(!r.result)throw Error('no finish')
            g.view.frame(.01)
            g.complete()
            const l=localStorage.getItem("neonrush.v2.records")
            return [t.name,r.result.passed,r.stats.bumps,r.mastery.size,r.stats.shortcuts,percentage,text,prompt,!!g.record.improved, l&&Object.keys(JSON.parse(l)).length]
        }""",index)
        print(suffix,index,res,flush=True)
        assert res[1]==(index!=0)
        assert 0<res[5]<100
        if index==0:assert res[-1] is None and not res[-2]
        if index==18:assert res[-1]==18
        if index==19:assert not res[-2]
        assert 'undefined' not in p.locator('#card').inner_text()
        if index in [0,1,4,6,9]: 
            p.wait_for_timeout(200)
            snap(p,'lessonEnd'+str(index)+suffix)
        if index==0: press(p,'restart',0)
        elif index<19: press(p,'nextLesson',0)
    press(p,'home')
    press(p,'record')
    assert p.locator('.log').count()==18
    press(p,'close')
    press(p,'start')
    race(p)
    p.wait_for_timeout(760)
    snap(p,'lessonRace'+suffix)
    press(p,'pause')
    assert '重练本段' in p.locator('#card').inner_text()
    press(p,'restart')
    p.wait_for_function("testGame.phase==='count'&&testGame.race.time===0")
    assert p.evaluate("testGame.hud.best>0")
    p.close()
if __name__=='__main__':
 with sync_playwright() as pw:
   b=pw.chromium.launch(channel='chrome',headless=True)
   for dev,w,h in [(True,390,844),(False,1366,768)]:
      check(new(b,dev,w,h),dev)
   b.close()

