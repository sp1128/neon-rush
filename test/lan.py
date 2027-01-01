from run import *
import subprocess as sp, re
from contextlib import contextmanager

@contextmanager
def launch(path='build/station/station.cjs'):
    srv=sp.Popen(['node',path,'--no-open','--local-test'],stdout=sp.PIPE,stderr=sp.STDOUT,creationflags=sp.CREATE_NO_WINDOW if os.name=='nt' else 0,encoding='utf8')
    try:
      links=[]
      while len(links)<2:
         line=srv.stdout.readline()
         if not line:raise RuntimeError('server did not start')
         if 'http://' in line:links.extend(re.findall(r'http://[^\s]+',line))
      yield links[0]+'play',links[1]
    finally:
      srv.terminate();srv.wait(timeout=8)
def link(p):
    return p.evaluate("""()=>{
       const g=testGame,l=g.link,r=g.race
       return [g.phase,g.modal,l?.id,l?.people?.length,l?.config,l?.error,l?.final,Math.round(l?.bestRtt||0),r?.time.toFixed(3),r?.place,r?.p.s.toFixed(1),r?.peers?.map(x=>x.s.toFixed(1)),l?.board]
    }""")
def wait(p,expr,timeout=10000):
    try:p.wait_for_function(expr,timeout=timeout)
    except Exception:
       print('Error waiting',expr,link(p)); raise
def enter(a,b):
    press(a,'join')
    wait(a,"testGame.link.people.length===1")
    press(b,'join')
    for p in (a,b):wait(p,"testGame.link.people.length===2")
    print('waiting',link(a),link(b),flush=True)
def begin(a,b):
    press(b,'ready')
    a.locator('[data-do=begin]:enabled').wait_for(timeout=3200)
    press(a,'begin')
    for p in (a,b):wait(p,"testGame.phase==='count'")
    print('ready',link(a),link(b),flush=True)
    for p in (a,b):wait(p,"testGame.phase==='race'")
def drive(p,style):
    use_driver(p)
    p.evaluate("""style=>{
      let g=testGame
      let handle=window.setInterval(()=>{
        const r=g.race
        if(g.phase!=='race'||!r){clearInterval(handle);return}
        if(!g.modal)Object.assign(g.controls.input,driveTest(r,style,.11))
      },110)
    }""",style)
def run_match(urls,pw):
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
    a=new(browser,False,1200,675,urls[0]);b=new(browser,True,390,844,urls[1])
    try:
      snap(a,'hostmenu');snap(b,'peerhome')
      press(b,'next')
      enter(a,b)
      press(a,'afterMap')
      a.locator('[data-do=roomLaps][data-idx="0"]').click()
      wait(b,"testGame.link.config.track===1&&testGame.link.config.laps===1")
      snap(a,'host');snap(b,'peer')
      begin(a,b)
      a.keyboard.press('Shift')
      p=b.locator('[data-drive=nitro]')
      p.tap()
      a.wait_for_timeout(420)
      print('sync',link(a),link(b),flush=True)
      drive(a,3);drive(b,1)
      snap(a,'hostrace');snap(b,'peerrace')
      a.wait_for_timeout(1200)
      print('race',link(a),link(b),flush=True)
      b.set_viewport_size({'width':844,'height':390})
      b.wait_for_timeout(260)
      press(b,'pause')
      assert b.evaluate("testGame.phase==='race'")
      press(b,'keepRacing')
      for p in (a,b):
         wait(p,"testGame.modal==='scoreboard'&&testGame.link.final",100000)
         print('final',link(p),flush=True)
         print(p.evaluate("testGame.race.result"),flush=True)
         assert p.evaluate("Math.abs(testGame.race.result.time-testGame.link.board.find(o=>o[0]===testGame.link.id)[1])<0.000001")
      snap(a,'hostdone');snap(b,'peerdone')
      press(a,'again');press(b,'again')
      print('rematch',link(a),link(b))
      press(a,'priorMap')
      begin(a,b)
      b.keyboard.press('Escape')
      press(b,'quitRace')
      wait(a,"testGame.race.peers[0].withdrawn")
      print('after leaving',link(a),link(b),flush=True)
      a.keyboard.press('Escape')
      press(a,'quitRace')
      press(b,'join')
      wait(b,"testGame.link.people.length===1")
      press(b,'close')
      print('LAN 2 ok',flush=True)
    except Exception as e:
        print(link(a),link(b))
        snap(a,'hostErr');snap(b,'peerErr')
        raise
    finally:
       browser.close()
if __name__=='__main__':
   with launch() as urls, sync_playwright() as pw: run_match(urls,pw)
