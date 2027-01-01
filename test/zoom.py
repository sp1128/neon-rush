"""Exercise native browser touch + double taps, simulated WebKit gestures and pre-zoom."""
from run import *
from iphone import UA
def now(p):
 return p.evaluate("""()=>[visualViewport.scale,visualViewport.offsetLeft,visualViewport.offsetTop,scrollX,scrollY,...['left','right','drift'].map(id=>{
 const b=document.querySelector('[data-drive='+id+']'),r=b.getBoundingClientRect()
 return [r.x+r.width/2,r.y+r.height/2,b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))]
 })]""")
def run(browser,chromium):
  ctx=browser.new_context(is_mobile=True,has_touch=True,user_agent=UA,viewport=dict(width=844,height=390),device_scale_factor=2)
  p=ctx.new_page()
  p.set_default_timeout(15000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(os.environ.get('PAGE',BASE)+'#lite')
  def tap(k): p.locator('[data-do='+k+']:visible').first.tap()
  tap('start')
  p.wait_for_selector('html.driving #hud')
  assert p.evaluate("getComputedStyle(document.documentElement).touchAction==='none'")
  print('Initial',now(p))
  assert p.evaluate("""()=>{
    const test=t=>!document.querySelector('[data-drive=drift]').dispatchEvent(new Event(t,{bubbles:true,cancelable:true}))
    return ['gesturestart','gesturechange','gestureend','dblclick','touchstart','touchmove','touchend'].every(test)
  }""")
  if chromium:
    s=p.context.new_cdp_session(p)
    # Remove the scale caps in the test window. Safari can ignore those hints.
    p.eval_on_selector('meta[name=viewport]',"""m=>m.content='width=device-width,initial-scale=1,viewport-fit=cover'""")
    p.wait_for_timeout(150)
    def touch(kind,pts):
       s.send('Input.dispatchTouchEvent',{'type':'touch'+kind,'touchPoints':[dict(id=i,x=x,y=y) for i,(x,y) in enumerate(pts)]})
    def pinch():
       touch('Start',[(351,229),(443,229)])
       for i in range(1,12):touch('Move',[(351-23*i,229-i),(443+23*i,229+i)])
       touch('End',[])
    pinch()
    z=now(p)
    assert z[:5]==[1,0,0,0,0],z
    left,_,drift=z[5:]
    for j in range(8):
       touch('Start',[left[:2],drift[:2]])
       assert p.evaluate("document.querySelectorAll('[data-drive].held').length===2")
       a=left[0]+(drift[0]-left[0])*.2
       touch('Move',[(a,left[1]),(drift[0]-17,drift[1]-39)])
       touch('End',[])
    for j in range(8):
       for target in [drift,drift,left,left]:
         touch('Start',[target[:2]]);touch('End',[])
    p.wait_for_timeout(260)
    z=now(p)
    assert z[:5]==[1,0,0,0,0] and all(v[2] for v in z[5:]),z
    assert p.locator('[data-drive].held').count()==0
    # Force the browser into a magnified state directly to exercise the backup.
    s.send('Emulation.setPageScaleFactor',{'pageScaleFactor':1.77})
    p.wait_for_timeout(260)
    z=now(p)
    print('Forced zoom',z,flush=True)
    assert z[0]>1.5 and all(v[2] and v[0]*z[0]<=844 and v[1]*z[0]<=390 for v in z[5:]),z
    s.send('Emulation.setPageScaleFactor',{'pageScaleFactor':1})
  else:
    for k in ['drift','left','right']*4:
       p.locator('[data-drive='+k+']').tap()
  p.wait_for_timeout(180)
  assert now(p)[:5]==[1,0,0,0,0]
  tap('pause')
  p.wait_for_selector('#card.pauseBox')
  assert p.evaluate("!document.documentElement.classList.contains('driving')")
  tap('settings')
  p.wait_for_selector('#card.settings')
  assert p.evaluate("""()=>{
     const el=document.querySelector('.scroller')
     const ok=el.dispatchEvent(new Event('touchmove',{bubbles:true,cancelable:true}))
     el.scrollTop=500
     return ok&&el.scrollTop>1
  }""")
  tap('close');tap('resume')
  assert p.evaluate("document.documentElement.classList.contains('driving')")
  tap('pause');tap('home')
  assert p.evaluate("!document.documentElement.classList.contains('driving')")
  assert not errors,errors
  print(('Chromium' if chromium else 'WebKit'),'zoom guards, rapid taps, pause, settings, home passed',flush=True)
  ctx.close()
def prezoom(browser):
    # Some mobile browsers shrink the fixed body as well as the visual
    # viewport, while media queries keep using the original layout width.
    for w,h,pre in [(390,844,True),(393,686,False),(844,390,False)]:
        ctx=browser.new_context(is_mobile=True,has_touch=True,viewport=dict(width=w,height=h),device_scale_factor=2,user_agent=UA)
        p=ctx.new_page()
        p.set_default_timeout(14000)
        p.goto(os.environ.get('PAGE',BASE).split('#')[0]+'#lite')
        p.wait_for_selector('#home')
        def start():
            p.eval_on_selector('[data-do=start]','e=>e.click()')
            p.wait_for_selector('html.driving #hud')
        if not pre:start()
        p.eval_on_selector('meta[name=viewport]',"m=>m.content='width=device-width,initial-scale=1.77,minimum-scale=1.77,maximum-scale=5,user-scalable=yes,viewport-fit=cover'")
        p.wait_for_function('visualViewport.scale>1.65&&!!document.body.style.transform')
        p.wait_for_timeout(320)
        if pre:start()
        p.wait_for_timeout(380)
        z=p.evaluate("""()=>{
            const v=visualViewport,s=raceScreen.snapshot(),els=[...document.querySelectorAll('#hud button')].filter(b=>b.offsetWidth)
            const r=document.getElementById('stage').getBoundingClientRect()
            return [v.scale,s.k,r.width/v.width,r.height/v.height,els.length,els.every(el=>{
                const rect=el.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+rect.height/2
                return x>=v.offsetLeft&&x<v.width+v.offsetLeft&&y>=v.offsetTop&&y<v.height+v.offsetTop&&el.contains(document.elementFromPoint(x,y))
            })]
        }""")
        assert z[0]>1.65 and abs(z[0]-z[1])<.003 and abs(z[2]-1)<.01 and abs(z[3]-1)<.01 and z[4]>=8 and z[5],z
        print('Forced initial zoom, full frame and all buttons',w,h,'in garage' if pre else 'in race',z,flush=True)
        ctx.close()
if __name__=='__main__':
  with sync_playwright() as pw:
    for engine in ('chromium','webkit'):
       b=pw.chromium.launch(channel='chrome',headless=True) if engine=='chromium' else pw.webkit.launch(headless=True)
       run(b,engine=='chromium')
       if engine=='chromium':prezoom(b)
       b.close()
