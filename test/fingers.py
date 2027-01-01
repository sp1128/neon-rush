"""End-to-end button hit tests. Freeze the display clock while feeding real touch
events through the browser. Run the normal game physics at 120 Hz between inputs."""
from run import *
from iphone import UA
def test(browser,chrome):
    ctx=browser.new_context(is_mobile=True,has_touch=True,viewport=dict(width=844,height=390),user_agent=UA,device_scale_factor=2)
    p=ctx.new_page()
    p.set_default_timeout(10000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(BASE+'#lite')
    def tap(key,index=None):
        loc='[data-do="'+key+'"]'
        if index!=None:loc+='[data-idx="'+str(index)+'"]'
        p.locator(loc+':visible').first.tap()
    def settings():
       p.wait_for_selector('#card.settings')
       return p.evaluate("JSON.parse(localStorage.getItem('neonrush.v2.settings'))")
    p.wait_for_selector('#home')
    tap('settings')
    assert '2.3' in p.locator('#card').inner_text()
    tap('driftStyle',2);tap('buttonSize',0);tap('sensitivity',2);tap('miniMode',1)
    opt=settings()
    assert opt['buttonSize']==0 and opt['driftStyle']==2 and opt['sensitivity']==1.21 and opt['manualMini']
    tap('close')
    p.reload()
    p.wait_for_selector('#home')
    tap('settings')
    assert settings()==opt
    tap('driftStyle',0);tap('sensitivity',1);tap('miniMode',0);tap('buttonSize',2)
    tap('close')
    tap('raceSetup');tap('course',0);tap('mode',1);tap('apply')
    tap('start')
    p.wait_for_selector('#hud')
    p.wait_for_function("testGame.phase==='count'||testGame.phase==='race'")
    p.evaluate("""()=>{
       const g=window.g=testGame,r=window.r=g.race,c=g.controls;
       g.advance=()=>{};g.phase='race';g.acc=0
       const origin=r.road;
       window.events=[];
       window.ticks=n=>{
          c.consume(n,(input,count)=>{for(let i=0;i<count;i++)r.step(input)});
          events.push(...r.events.map(e=>e.name))
          g.dispatch();g.hud.frame(n/120,'race');g.view.frame(0);
          const p=r.p;
          return {v:p.v,x:p.x,s:p.s,d:p.drifting,a:p.angle,slip:p.slip,
            bumps:r.stats.bumps,drifts:r.stats.drifts,mini:r.stats.minis,ww:r.stats.doubles,reset:events.includes('reset')}
       };
       window.clean=(x=0,v=68)=>{
           const fresh=new r.constructor({mode:1,manualMini:r.manualMini,driftStyle:r.driftStyle})
           Object.assign(r,fresh)
           Object.assign(r.p,{s:65,x,v})
           r.road=Object.assign(Object.create(origin),{curve:()=>0,half:()=>9.3,split:()=>null,pads:[]})
           events.length=0
           ticks(0)
       };
       window.bounds=()=>Object.fromEntries(c.surfaces.filter(el=>el.offsetWidth).map(el=>{
          const b=el.getBoundingClientRect()
          return [el.dataset.drive,{x:b.left+b.width*.5,y:b.top+b.height*.5,w:b.width,h:b.height}]
       }))
       window.log=[]
       for(const t of ['pointerdown','pointerup','pointercancel'])window.addEventListener(t,e=>{
          log.push([t,c.input.turn,c.input.drift,c.input.brake,c.input.mini,e.pointerType])
       })
       clean()
    }""")
    assert p.evaluate("g.hud.el.dataset.keys==='2'&&r.driftStyle===0&&!r.manualMini&&r.sensitivity===1")
    def ticks(n):return p.evaluate('n=>ticks(n)',n)
    def check(t=0,d=False,b=False):
        out=p.evaluate("()=>{const c=g.controls,i=c.input;return [i.turn,i.drift,i.brake,c.swipes.size,c.pressed.size,visualViewport.scale]}")
        assert out[:3]==[t,d,b] and out[-1]==1,out
        if not (t or d or b):assert out[3:5]==[0,0],out
    def checkTaps():
       p.evaluate("log.length=0")
       for k in ('left','right','drift','brake','mini'):
          p.locator('#hud [data-drive='+k+']').tap()
          check()
       out=p.evaluate("log.filter(e=>e[0]==='pointerdown')")
       print('Native tap transitions',out,flush=True)
       assert len(out)==5 and all(v[-1]=='touch' for v in out)
       assert out[0][1]==-1 and out[1][1]==1 and out[2][2] and out[3][3] and out[4][4]==1,out
       ticks(1)
    checkTaps()
    p.evaluate("clean()")
    # A whole tap between rendered frames must still register exactly once.
    p.locator('[data-drive=left]').tap()
    assert p.evaluate("g.controls.input.turn===0&&g.controls.tap?.turn===-1")
    v=ticks(8)
    assert v['x']<0 and v['a']<0 and not p.evaluate("g.controls.tap"),v
    assert p.evaluate("""()=>{
       let out=[]
       g.controls.consume(8,(i,n)=>out.push([i.turn,n]))
       return out.length===1&&out[0][0]===0&&out[0][1]===8
    }""")
    print('Sub-frame press registered once',browser.browser_type.name,flush=True)
    def point(k,dx=0,dy=0):
        t=boxes[k]
        if turned:dx,dy=-dy,dx
        return (t['x']+dx*t['w'],t['y']+dy*t['h'])
    def pts(k):
        return point(k) if isinstance(k,str) else k
    if chrome:
       session=p.context.new_cdp_session(p)
       def touch(kind,*arr):
          points=[dict(id=i,x=pts(k)[0],y=pts(k)[1]) for i,k in enumerate(arr)]
          session.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=points))
       for w,h in ((844,390),(390,844),(375,610),(568,320),(320,454)):
          p.set_viewport_size(dict(width=w,height=h))
          p.wait_for_timeout(165)
          turned=p.evaluate("raceScreen.turned")
          boxes=p.evaluate("bounds()")
          p.evaluate("clean()")
          # Hit outside the visible arrow and over the SVG inside the drift key.
          touch('Start',point('left',-.57,0),'drift');check(-1,True)
          ticks(9)
          mid=tuple((boxes['left'][axis]+boxes['right'][axis])/2 for axis in ('x','y'))
          touch('Move',mid,point('drift',-.10,-.38));check(-1,True)
          touch('Move',(mid[0],mid[1]+9) if turned else (mid[0]+9,mid[1]),'brake');check(1,True,True)
          touch('Move',point('right',0,-.73),point('drift',0,-.12));check(1,True)
          touch('Move','left','drift');check(-1,True)
          touch('Cancel');check()
          assert not p.evaluate("g.controls.tap")
          # An already sampled press is never replayed on release.
          p.evaluate("clean()")
          touch('Start','right');check(1);ticks(8);touch('End');check()
          assert p.evaluate("!g.controls.tap&&!g.controls.edge")
          touch('Start','left');touch('Cancel');check()
          assert p.evaluate("!g.controls.tap&&!g.controls.edge")
          # The thumb can begin near an edge, slide up to use N2O without
          # braking on the way, then cross to a small boost with no auto-repeat.
          p.evaluate('clean()')
          touch('Start','right',point('drift',0,-.32))
          check(1,True)
          touch('Move','right',point('drift',0,-.59));check(1,True)
          touch('Move','right','nitro')
          assert p.evaluate("g.controls.input.nitro&&!g.controls.input.drift&&!g.controls.input.brake")
          ticks(1);assert p.evaluate("r.p.nitro>1.8")
          touch('Move','right',point('nitro',-.1,.06))
          assert not p.evaluate("g.controls.input.nitro")
          touch('Move','right','mini')
          assert p.evaluate("g.controls.input.mini===1&&!g.controls.input.nitro")
          touch('End');check();ticks(2)
          # A brush with a wall cannot clear either finger or snap the car.
          p.evaluate("clean(-6.45,70)")
          touch('Start','left','drift');check(-1,True)
          v=ticks(39)
          assert v['bumps']==1 and v['x']<-7 and v['d'] and v['s']>75 and not v['reset'],v
          check(-1,True)
          v=ticks(10);assert v['bumps']==1 and v['d'] and not v['reset'],v
          touch('Move','right','drift')
          check(1,True)
          v=ticks(38)
          assert v['bumps']==1 and v['x']>-7.5 and v['d'] and not v['reset'],v
          touch('End');check()
          assert not ticks(1)['d']
          # On a real bend steer for one long drift. Slide from drift into
          # the little gold boost, then release without lifting the left finger.
          for manual in (False,True):
             p.evaluate("""manual=>{
                 clean();r.manualMini=manual
                 r.road=Object.getPrototypeOf(r.road)
                 Object.assign(r.p,{s:r.road.turns[0].start-6,x:-1.8,v:60})
             }""",manual)
             touch('Start','right','drift');check(1,True)
             v=ticks(74)
             assert p.evaluate("r.cleanAngle>.55&&r.driftTime>.34&&!r.grazed"),v
             touch('Move','right','mini')
             assert p.evaluate('g.controls.input.mini===1&&!g.controls.input.drift&&g.controls.input.turn===1')
             v=ticks(1)
             touch('End');check()
             if manual:
                assert p.evaluate("g.hud.sprayText.textContent==='双喷'&&r.spray.left===1"),v
                touch('Start','mini');touch('End')
             v=ticks(15)
             assert v['ww']==1 and v['mini']==2 and v['drifts']==1 and v['bumps']==0,v
             assert not p.evaluate("g.hud.el.classList.contains('spray-ready')")
          print('Swipe, brake dead zone, wall release, automatic/manual double boost OK',w,h,flush=True)
       p.set_viewport_size(dict(width=844,height=390))
       p.wait_for_timeout(170)
    p.evaluate("clean(5.8,58)")
    tap('pause')
    tap('settings');tap('buttonSize',0);tap('driftStyle',1);tap('miniMode',1)
    tap('close')
    tap('recover')
    assert p.evaluate("g.controls.input.reset&&r.driftStyle===1&&r.manualMini&&g.hud.el.dataset.keys==='0'")
    v=ticks(2)
    assert v['reset'] and abs(v['x'])<.001,v
    assert p.evaluate("events.filter(e=>e==='reset').length===1")
    check()
    assert not errors,errors
    print('Manual reset, stored and live controls passed',browser.browser_type.name,flush=True)
    ctx.close()
if __name__=='__main__':
    with sync_playwright() as pw:
       for engine in sys.argv[1:] or ['chrome','webkit']:
          b=pw.chromium.launch(channel='chrome',headless=True) if engine=='chrome' else pw.webkit.launch(headless=True)
          test(b,engine=='chrome')
          b.close()

