"""Mobile touch and settings paths on a WebKit iPhone viewport and Chromium."""
from run import *
from iphone import UA
def exercise(browser):
   ctx=browser.new_context(viewport=dict(width=844,height=390),has_touch=True,is_mobile=True,device_scale_factor=2,user_agent=UA)
   p=ctx.new_page()
   errors=[];engine=browser.browser_type.name
   p.on('pageerror',lambda e:errors.append(str(e)))
   p.on("console",lambda m:errors.append(m.text[:250]) if m.type=='error' else None)
   p.set_default_timeout(14000)
   p.add_init_script("""if(!localStorage.getItem('neonrush.v2.settings'))localStorage.setItem('neonrush.v2.settings',JSON.stringify({landscape:false,manualMini:true,driftStyle:1,buttonSize:2,sensitivity:.81,camera:0,sound:true,music:false,volume:.55}))""")
   p.goto(BASE+'#lite')
   p.wait_for_selector('#home')
   def tap(name,idx=None):
       p.locator('[data-do="'+name+'"]'+('' if idx is None else '[data-idx="'+str(idx)+'"]')+':visible').first.tap()
   def key(name):
       return p.locator('[data-drive='+name+']')
   def slide(name,n):
       p.eval_on_selector('#'+name,"(el,n)=>{el.value=n;el.dispatchEvent(new Event('input',{bubbles:true}))}",n)
       assert p.locator('#'+name+'Text').text_content()==str(n)+'%'
   def jump(i):
       tap('prefJump',i);p.wait_for_timeout(97)
   def pref():
       return p.evaluate("JSON.parse(localStorage.getItem('neonrush.v2.settings'))")
   tap('settings');p.wait_for_timeout(204)
   snap(p,'settings23_'+engine)
   assert p.locator('[data-do=padStyle][aria-pressed=true]').text_content()=='手游'
   assert p.locator('[data-do=miniMode][aria-pressed=true]').text_content()=='手动'
   tap('padStyle',1);tap('buttonSize',0);slide('keyOpacity',68)
   jump(1)
   snap(p,'audio23_'+engine)
   native=p.evaluate("!!(window.AudioContext||window.webkitAudioContext)")
   if native:p.wait_for_function("testGame.audio.ctx&&testGame.audio.ctx.state==='running'")
   else:print(engine,'No AudioContext in this build. Testing the no-audio UI and continued driving.',flush=True)
   slide('motorVolume',76);slide('musicVolume',42);slide('effectsVolume',92)
   for i,names in enumerate([['pop'],['pop','follow'],['nitro']]):
       tap('listen',i)
       data=p.evaluate("[...testGame.audio.voices].filter(v=>v.preview&&!v.done).map(v=>v.key)")
       if native:assert data==names,(i,data)
       else:assert p.locator('#toast').inner_text()=='当前浏览器无法播放声音'
   slide('volume',0);tap('listen',1)
   assert p.evaluate("[...testGame.audio.voices].every(v=>v.done||!v.preview)")
   slide('volume',60);tap('listen',2)
   jump(2);tap('cameraPref',2)
   tap('close')
   assert p.evaluate("[...testGame.audio.voices].every(v=>v.done||!v.preview)")
   cfg=pref()
   assert cfg['padStyle']==1 and cfg['camera']==2 and cfg['motorVolume']==.76 and cfg['manualMini']
   p.reload();p.wait_for_selector('#home')
   assert pref()==cfg
   tap('start');p.wait_for_selector('#hud')
   p.wait_for_function("testGame.phase==='count'||testGame.phase==='race'")
   p.evaluate("""()=>{window.g=testGame;g.advance=()=>{};g.phase='race'}""")
   assert p.evaluate("g.view.far===2&&g.hud.el.dataset.pad==='original'&&g.hud.el.style.getPropertyValue('--key-alpha')==='0.68'")
   assert key('brake').bounding_box()['x']<375
   tap('camera');assert p.evaluate("g.view.far===0")
   tap('camera');assert p.evaluate("g.view.far===1")
   tap('camera');assert p.evaluate("g.view.far===2")
   tap('pause');tap('settings');tap('padStyle',0);tap('buttonSize',1);tap('miniMode',0)
   jump(2);tap('cameraPref',0);tap('close');tap('resume')
   assert p.evaluate("g.view.far===0&&g.hud.el.dataset.pad==='race'")
   p.evaluate("""()=>{
     g.phase='race'
     const r=window.r=g.race,c=g.controls
     window.trace=[]
     for(const k of ['pointerdown','pointerup','pointercancel','click'])window.addEventListener(k,e=>{
         trace.push([e.type,Math.round(e.timeStamp),c.lastDriftPress?.time,c.input.quick,r.quickUntil,r.time,e.pointerId,e.target.closest('[data-drive]')?.dataset.drive])
     })
     window.reset=(manual,straight=false)=>{
         trace.length=0
         c.clear()
         Object.assign(r,new r.constructor({mode:1,manualMini:manual}))
         Object.assign(r.p,{s:r.road.turns[0].start-6,x:-1.8,v:60})
         if(!straight)for(let i=0;i<74;i++)r.step({turn:1,drift:true})
         g.hud.notice=0;g.dispatch();g.hud.frame(.01,'race');g.view.frame(0)
         window.events=[]
     }
     window.tick=n=>{
        c.consume(n,(b,m)=>{for(let i=0;i<m;i++)r.step(b)})
        window.events.push(...r.events.map(e=>e.name))
        g.dispatch();g.hud.frame(n/120,'race');g.view.frame(0)
        return [window.events.slice(),r.stats.minis,r.spray.left,r.stats.drifts,r.p.drifting,g.hud.eventWord.textContent,visualViewport.scale]
     }
   }""")
   for w,h in [(844,390),(390,844),(568,320)]:
       p.set_viewport_size(dict(width=w,height=h));p.wait_for_timeout(300)
       assert key('brake').bounding_box()['x']>w*.5 and key('nitro').bounding_box()['x']>key('mini').bounding_box()['x']
       assert key('brake').bounding_box()['y']>key('mini').bounding_box()['y']
       driftbox=key('drift').bounding_box()
       def drift_tap():
           # Locator.tap waits for stability/navigation on the Windows WebKit
           # driver. Direct native screen taps keep the input interval realistic.
           p.touchscreen.tap(driftbox['x']+driftbox['width']/2,driftbox['y']+driftbox['height']/2)
       for manual in [True,False]:
           p.evaluate("a=>reset(a)",manual)
           p.evaluate('tick(2)')
           drift_tap()
           p.evaluate('tick(8)')
           p.wait_for_timeout(114 if manual else 177)
           drift_tap()
           stats=p.evaluate('tick(3)')
           assert stats[0].count('quick')==1 and 'reset' not in stats[0],(w,stats,p.evaluate('trace'))
           print('Tap spacing in ms',p.evaluate("trace[2][1]-trace[0][1]"),flush=True)
           assert stats[1:5]==[int(not manual),1+int(manual),1,False] and stats[-1]==1,stats
           assert stats[5]=='快速出弯',stats
           if manual:key('mini').tap();p.evaluate('tick(16)')
           key('mini').tap();stats=p.evaluate('tick(16)')
           assert stats[1:3]==[2,0] and stats[-1]==1,stats
       p.evaluate('reset(false,true)')
       drift_tap();drift_tap()
       assert 'quick' not in p.evaluate('tick(7)')[0]
       p.evaluate('reset(false)')
       drift_tap();p.evaluate('tick(3)')
       p.wait_for_timeout(324);drift_tap()
       assert 'quick' not in p.evaluate('tick(9)')[0]
       print(engine,w,h,'real taps, stored keys, camera, no zoom, quick exit + double, no false trigger',flush=True)
   p.evaluate('reset(false)')
   p.keyboard.press('Space');p.evaluate('tick(10)');p.keyboard.press('Space')
   assert 'quick' in p.evaluate('tick(6)')[0]
   assert not errors,errors
   ctx.close()
if __name__=='__main__':
    with sync_playwright() as pw:
       for engine in sys.argv[1:] or ['chrome','webkit']:
           b=pw.chromium.launch(channel='chrome',headless=True) if engine=='chrome' else pw.webkit.launch(headless=True)
           try:exercise(b)
           finally:b.close()

