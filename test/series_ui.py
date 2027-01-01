from run import *
from lan import launch,link,enter,begin,drive,wait
from traceback import print_exc
from PIL import ImageDraw
import time
def click(p,key,i=None):
    sel='[data-do="'+key+'"]'
    if i is not None:sel+='[data-idx="'+str(i)+'"]'
    p.locator(sel+':visible').first.click(timeout=4800)
    p.wait_for_timeout(60)
def ss(p,name):
    p.wait_for_timeout(189)
    snap(p,'series_'+name)
def info(p):
    return p.evaluate("""()=>{
    const g=testGame,sc=document.querySelector('.scroller')
    const box=e=>raceScreen.rect(e)
    const overflow=[...document.querySelectorAll('#card *')].filter(e=>e.offsetWidth && e.scrollWidth-e.clientWidth>4&&!['svg','path','ellipse','IMG','SPAN'].includes(e.tagName)&&!['track-option','course-image'].includes(e.className)).map(e=>[e.className,e.scrollWidth-e.clientWidth]).slice(0,10)
    return [g.modal,g.draft?.track,g.draft?.series,sc?.scrollHeight-sc?.clientHeight,overflow]
    }""")
def layouts(b,url):
    for w,h,t in [(1440,900,False),(1280,720,False),(844,390,True),(667,375,True),(390,844,True),(360,740,True),(375,667,True),(568,320,True),(1024,768,True),(768,1024,True)]:
        p=new(b,t,w,h,url+'#lite')
        key=str(w)
        if w<400 and w!=390:
            click(p,'orientation')
            p.wait_for_timeout(280)
        click(p,'raceSetup')
        click(p,'course',8)
        print(key,'single',info(p),flush=True)
        ss(p,key+'_single')
        click(p,'format',1)
        assert not p.locator('[data-do=apply]').is_enabled()
        click(p,'itinerary',2)
        click(p,'course',4)
        click(p,'precision')
        print(key,'chain',info(p),flush=True)
        ss(p,key+'_chain')
        click(p,'earlier',3)
        assert p.evaluate("testGame.draft.series.join()==='6,7,4,8'")
        click(p,'apply')
        ss(p,key+'_home')
        p.context.close()
def testDrive(b,url,lite=False):
    p=new(b,False,1320,742,url+('#lite' if lite else ''))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    for _ in range(3): click(p,'next')
    key='lite' if lite else 'webgl'
    for i in range(3):
        ss(p,key+'car'+str(i+3))
        if i<2:click(p,'next')
    click(p,'raceSetup')
    click(p,'format',1);click(p,'itinerary',2);click(p,'precision')
    click(p,'mode',1);click(p,'apply')
    click(p,'start')
    wait(p,"testGame.phase==='count'")
    p.evaluate("""()=>{
        const g=testGame
        g.phase='still'
        const r=g.race
        window.examine=(n,d)=>{
          let c=r.road.sectors[n],t=c.start+d
          Object.assign(r.p,{s:t,v:64,x:0,prevS:t})
          r.time=1.3+t/67;r.sectorTimes=r.road.sectors.slice(0,n).map(z=>z.end/67+1.3)
          g.hud.frame(.04,'race',0)
          let m=performance.now()
          g.view.frame(0)
          return [g.view.world.index,Math.round(performance.now()-m),g.pipe.r?.info.memory.geometries,g.pipe.r?.info.render.triangles]
        }
    }""")
    p.wait_for_timeout(440)
    for j in range(3):
       show=[('start',28),('gate',p.evaluate("i=>testGame.race.road.sectors[i].road.gates[0].s-36",j)),('vista',[442,722,793][j])]
       if j>0:show=[('exit0',1),('exit',16)]+show
       if j!=2:
          L=p.evaluate("i=>testGame.race.road.sectors[i].road.length",j)
          show.extend([('enter',L-73),('inside',L-22),('light',L-.18)])
       for suffix,d in show:
           data=p.evaluate("a=>examine(...a)",[j,d])
           if suffix=='vista' and not lite:
               p.evaluate("""()=>{let g=testGame;while(g.view.queued?.builder)g.view.travel(); if(g.view.queued){g.view.travel();while(g.view.queued.uploads?.length)g.view.travel()}}""")
           print(key,j,suffix,data,flush=True)
           ss(p,key+str(j)+suffix)
    assert not errors,errors
    assert p.evaluate('testGame.view.world.index===8')
    p.evaluate("testGame.phase='race';testGame.pause()")
    click(p,'restart')
    wait(p,"testGame.phase==='count'")
    assert p.evaluate('testGame.view.world.index===6')
    click(p,'pause')
    click(p,'home')
    assert p.evaluate('!testGame.view')
    p.context.close()
def roomRace(b,urls,lite):
    a=new(b,False,1280,770,urls[0]+('#lite' if lite else ''));v=new(b,True,844,390,urls[1]+'#lite')
    errors=[]
    for p in (a,v):p.on('pageerror',lambda e:errors.append(str(e)))
    click(a,'prev');click(v,'prev');click(v,'prev')
    enter(a,v)
    click(v,'ready')
    click(a,'roomSeries')
    click(a,'itinerary',2);click(a,'precision')
    click(a,'apply')
    wait(v,"testGame.link.config.series?.join()==='6,7,8'")
    assert v.evaluate("testGame.link.people.every(q=>!q.ready)")
    ss(a,'lanhost');ss(v,'languest')
    click(v,'ready')
    click(a,'roomSeries')
    click(a,'earlier',1);click(a,'apply')
    wait(v,"testGame.link.config.series?.join()==='7,6,8'&&testGame.link.people.every(q=>!q.ready)")
    click(a,'roomSeries')
    click(a,'clearSeries');click(a,'course',0);click(a,'course',6);click(a,'apply')
    wait(v,"testGame.link.config.series?.join()==='0,6'")
    begin(a,v)
    for p in (a,v):drive(p,3)
    ss(a,'lanstart');ss(v,'gueststart')
    for p in (a,v):
        wait(p,"testGame.race?.sectorTimes.length>=1",110000)
        print('split across maps',link(p),flush=True)
    for p in (a,v):
        wait(p,'testGame.race.peers[0].splits?.length>0')
        assert p.locator('.progress em').count()==1
    ss(a,'lan2nd');ss(v,'guest2nd')
    for p in (a,v):
        wait(p,"testGame.modal==='scoreboard'&&testGame.link.final",180000)
        print('results',link(p),flush=True)
        assert p.evaluate("""()=>{
         const g=testGame,o=g.link.board.find(o=>o[0]===g.link.id)
         return o[1]>0&&Math.abs(g.race.result.time-o[1])<.000001&&o[3].length===2&&Math.abs(o[1]-o[3][0]-o[3][1])<1e-6
        }""")
    ss(a,'lanresult');ss(v,'guestresult')
    click(a,'again');click(v,'again')
    click(a,'roomSeries')
    click(a,'format',0);click(a,'course',8);click(a,'apply')
    wait(v,"testGame.link.config.track===8&&!testGame.link.config.series")
    print('Rematch OK. Errors',errors,flush=True)
    assert not errors
    a.context.close();v.context.close()
if __name__=='__main__':
    args=sys.argv[1:]
    with launch() as urls,sync_playwright() as pw:
        b=pw.webkit.launch(headless=True) if 'webkit' in args else pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
        if 'layouts' in args:layouts(b,urls[1])
        if 'lite' in args:testDrive(b,urls[0],True)
        if 'render' in args:testDrive(b,urls[0])
        if 'lan' in args:roomRace(b,urls,'fast' in args)
        b.close()
