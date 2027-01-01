"""Check both race types, indicators, results, record separation and scene reuse."""
from run import *
from debrief import pass_line
from responsive import sizing,shapes
def pick(p,m,i):
    p.locator('[data-do="%s"][data-idx="%d"]'%(m,i)).click()
    p.wait_for_timeout(100)
def go(p):
    press(p,'start')
    p.wait_for_function("testGame.phase==='count'")
    p.evaluate("testGame.phase='still'")
def check(b,screen):
    device=screen!='desk'
    w,h=(390,844) if device else (1440,810)
    p=new(b,device,w,h,BASE+('#lite' if screen=='lite' else '#pass'))
    use_driver(p)
    err=[]
    p.on('pageerror',lambda e:err.append(e.message))
    p.on('console',lambda m:err.append(m.text[:240]) if m.type=='error' else None)
    if screen=='lite':
       press(p,'raceSetup')
       pick(p,'course',4)
       press(p,'apply')
    assert '单程下山' in p.locator('#courseDetails').inner_text()
    snap(p,'passGarage'+screen)
    press(p,'raceSetup')
    assert p.locator('[data-do=length][aria-pressed=true]').inner_text()=='下山'
    snap(p,'passSetup'+screen)
    for a,z in (shapes if screen=='phone' else [(w,h)]):
       p.set_viewport_size(dict(width=a,height=z));p.wait_for_timeout(90)
       print('sizing',a,z,sizing(p),flush=True) if sizing(p) else None
       if (a,z) in [(320,568),(568,320),(844,390)]:snap(p,'passSetup'+str(a))
    p.set_viewport_size(dict(width=w,height=h))
    press(p,'route');snap(p,'passGuide'+screen)
    p.keyboard.press('Escape')
    pick(p,'mode',1)
    press(p,'apply')
    go(p)
    assert p.evaluate("testGame.race.downhill&&testGame.race.goal>2197&&testGame.race.goal<2200")
    p.wait_for_timeout(400)
    for d in (0,317,2159,2172):
        p.evaluate("""d=>{const g=testGame,r=g.race;r.p.s=d;r.p.v=65;r.time=2+d/62
                 g.view.frame(.02);g.hud.frame(.02,'race',0)}""",d)
        p.wait_for_timeout(150)
        snap(p,'pass'+str(d)+screen)
    p.evaluate("testGame.phase='count'")
    press(p,'pause')
    press(p,'restart')
    p.wait_for_function("testGame.phase==='count'")
    print('Time trial',screen,pass_line(p,2),flush=True)
    assert p.evaluate("testGame.race.result.sectors.length===3&&testGame.race.result.time>20")
    assert '山脚冲刺' in p.locator('#card').inner_text()
    p.wait_for_timeout(380)
    snap(p,'passResults'+screen)
    press(p,'restart')
    p.wait_for_function("testGame.phase==='count'")
    assert p.evaluate("testGame.race.ghost&&testGame.hud.bestSplits.length===3")
    press(p,'pause');press(p,'home')
    press(p,'raceSetup')
    pick(p,'length',1)
    press(p,'apply');go(p)
    assert p.evaluate("!testGame.race.ghost&&!testGame.race.downhill&&testGame.race.goal>3400&&!testGame.view.world.finishSign?.visible")
    print('Ring',screen,pass_line(p,2),flush=True)
    press(p,'home');press(p,'record')
    assert '单程下山' in p.locator('#card').inner_text() and '1 圈' in p.locator('#card').inner_text()
    press(p,'close');press(p,'raceSetup')
    pick(p,'mode',0);pick(p,'length',0)
    press(p,'apply');go(p)
    assert p.evaluate("testGame.race.bots.length===5&&testGame.race.downhill")
    print('Race',screen,pass_line(p,2),flush=True)
    assert p.evaluate("testGame.race.sectorTimes.length===3&&testGame.race.result.time>20")
    press(p,'nextRace');p.wait_for_function("testGame.phase==='count'")
    assert p.evaluate("!testGame.race.downhill&&testGame.race.road.index===5&&testGame.race.goal>3000")
    assert not err,err
    print('PASS',screen,flush=True)
    p.context.close()
if __name__=='__main__':
   with sync_playwright() as pw:
     b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
     for dev in sys.argv[1:] or ('phone','desk','lite'):check(b,dev)
     b.close()

