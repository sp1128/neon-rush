"""Automatic landscape, rotated gestures & native lock fallback, using actual pointer events.
PAGE and LIVE allow the same checks on the stand-alone release or the QR site.
"""
from run import *
from iphone import UA
from io import BytesIO

def check(b):
    chromium=b.browser_type.name=='chromium'
    release=os.environ.get('PAGE') or os.environ.get('LIVE')
    page=release or BASE
    width,height=390,844
    ctx=b.new_context(is_mobile=True,has_touch=True,viewport=dict(width=width,height=height),device_scale_factor=2,user_agent=UA)
    p=ctx.new_page()
    p.set_default_timeout(18000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text[:160]) if m.type=='error' else None)
    p.add_init_script("""{
          window.locks=[]
          window.canLock=false
          // Model a fullscreen-only UA and a native app shell. Rotate the
          // viewport separately as the real system notifies asynchronously.
          const lock=axis=>{window.locks.push(axis);return window.canLock?Promise.resolve():Promise.reject(Error('Fullscreen not granted'))}
          const unlock=()=>window.locks.push('release')
          try{Object.defineProperty(screen,'orientation',{configurable:true,value:{lock,unlock}})}catch{}
    }""")
    def start():
        p.goto(page.split('#')[0]+'#lite')
        p.wait_for_selector('#home')
        p.wait_for_function("Number(getComputedStyle(document.getElementById('transition')).opacity)<.05")
    def tap(key,i=None):
        p.locator('[data-do="'+key+'"]'+('' if i is None else '[data-idx="'+str(i)+'"]')+':visible').first.tap()
    def station():
        return p.evaluate("""()=>[innerWidth,innerHeight,raceScreen.turned,raceScreen.width,raceScreen.height,scrollX,scrollY,visualViewport.scale]""")
    def fit(w,h,rotated):
        expected=[w,h,rotated,h if rotated else w,w if rotated else h,0,0,1]
        p.wait_for_function("""v=>[innerWidth,innerHeight,raceScreen.turned,raceScreen.width,raceScreen.height,scrollX,scrollY,visualViewport.scale].every((a,i)=>a===v[i])""",arg=expected,timeout=4200)
        p.wait_for_timeout(264)
        box=p.locator('#screen').bounding_box()
        assert abs(box['x'])<1 and abs(box['y'])<1 and abs(box['width']-w)<1 and abs(box['height']-h)<1,(station(),box)
        assert p.evaluate("()=>getComputedStyle(document.querySelector('#stage')).transform!=='none'")==rotated
        if not release:
            assert p.evaluate("()=>Math.abs(testGame.pipe.w/testGame.pipe.h-raceScreen.width/raceScreen.height)<.015")
    def save(name):
        im=Image.open(BytesIO(p.screenshot())).convert('RGB')
        if station()[2]:im=im.transpose(Image.Transpose.ROTATE_90)
        im.thumbnail((1280,850))
        im.save('test/land-'+b.browser_type.name+'-'+name+'.jpg',quality=94)
    def center(css):
        r=p.locator(css).bounding_box()
        return [r['x']+r['width']*.5,r['y']+r['height']*.5]
    def key(k):
        return center('[data-drive='+k+']')
    def held():
        return sorted(p.locator('[data-drive].held').evaluate_all("els=>els.map(e=>e.dataset.drive)"))
    start()
    fit(width,height,True)
    assert p.locator('#wideToggle').is_visible()
    assert p.locator('#wideToggle').text_content()=='竖屏'
    save('garage')
    session=ctx.new_cdp_session(p) if chromium else None
    def touch(kind,*points):
        if chromium:
           session.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=[dict(id=i,x=k[0],y=k[1]) for i,k in enumerate(points)]))
        elif kind=='Start':
           p.mouse.move(*points[0]);p.mouse.down()
        elif kind=='Move':
           p.mouse.move(*points[0])
        else:p.mouse.up()
    def drag(a,b,n=9):
        touch('Start',a)
        for i in range(1,n+1):
            touch('Move',[a[j]+(b[j]-a[j])*i/n for j in [0,1]])
            p.wait_for_timeout(20)
        touch('End')
    if not release:
        before=p.evaluate('testGame.garage.angle')
        drag([198,352],[198,525])
        assert p.evaluate('testGame.garage.angle')-before>.47
    tap('settings');p.wait_for_timeout(340)
    drag([108,235],[269,235])
    p.wait_for_timeout(258)
    assert p.locator('.scroller').evaluate('e=>e.scrollTop')>82
    tap('prefJump',1);p.wait_for_timeout(148)
    box=p.locator('#boostVolume').bounding_box()
    assert 65<box['x']<331
    def pos(t):return [box['x']+box['width']/2,box['y']+box['height']*t]
    drag(pos(.78),pos(.2));p.wait_for_timeout(110)
    amount=int(p.locator('#boostVolume').input_value())
    assert 14<=amount<=23,(amount,station())
    p.touchscreen.tap(*pos(.76));p.wait_for_timeout(130)
    assert int(p.locator('#boostVolume').input_value()) in range(74,81)
    tap('prefJump',3);p.wait_for_timeout(221);save('music')
    assert 64<center('#songPlay')[0]<328
    tap('song',3)
    assert '失重' in p.locator('#songName').inner_text()
    tap('prefJump',2);p.wait_for_timeout(182)
    tap('displayMode',1);fit(width,height,False)
    assert p.locator('[data-do=displayMode][aria-pressed=true]').text_content()=='跟随设备'
    tap('close')
    p.reload();p.wait_for_selector('#home');fit(width,height,False)
    assert p.locator('#wideToggle').text_content()=='横屏'
    tap('orientation');fit(width,height,True)
    assert p.evaluate("JSON.parse(localStorage.getItem('neonrush.v2.settings')).landscape")
    assert p.evaluate("window.locks.includes('landscape')")
    p.evaluate("window.canLock=true")
    tap('raceSetup');tap('course',4);tap('apply')
    tap('start');p.wait_for_selector('html.driving #hud')
    p.wait_for_function("parseInt(document.getElementById('speedNum').textContent)>50")
    assert p.evaluate("window.locks.filter(s=>s==='landscape').length>=2")
    if not release:
        p.evaluate("()=>{testGame.advance=()=>{};testGame.phase='race';testGame.controls.clear()}")
    save('race')
    assert key('left')[1]<key('right')[1]<420<key('mini')[1]<key('nitro')[1]
    assert key('drift')[0]<key('nitro')[0]
    if chromium:
        touch('Start',key('left'),key('drift'))
        assert held()==['drift','left'],held()
        for side,action,want in [('right','brake',['brake','drift','right']),('right','drift',['drift','right']),('right','nitro',['nitro','right']),('left','mini',['left','mini'])]:
            touch('Move',key(side),key(action));p.wait_for_timeout(42)
            assert held()==want,(want,held())
        touch('End')
        assert held()==[]
        touch('Start',key('right'),key('drift'))
        touch('Cancel')
        assert held()==[]
    else:
        for a,z,expected in [('left','right',['right']),('drift','brake',['brake','drift']),('drift','mini',['mini']),('drift','nitro',['nitro'])]:
            touch('Start',key(a));touch('Move',key(z));p.wait_for_timeout(46)
            assert held()==expected,(a,z,held())
            touch('End')
    assert station()[-1]==1 and held()==[]
    # A rotation cancels ownership of both fingers, with no stuck throttle.
    touch('Start',key('left'))
    for w,h in [(844,390),(390,680),(320,568),(568,320),(375,667),(390,844)]:
        p.set_viewport_size(dict(width=w,height=h));fit(w,h,h>w)
        assert held()==[],held()
        if w==844:touch('End')
        for k in ['left','right','drift','brake','mini','nitro']:
            x,y=key(k)
            assert 0<x<w and 0<y<h
            assert p.evaluate("([x,y,k])=>document.elementFromPoint(x,y).closest('[data-drive]')?.dataset.drive===k",[x,y,k]),(w,h,k)
    tap('pause');tap('settings');tap('prefJump',2);tap('displayMode',1)
    fit(width,height,False)
    assert p.evaluate("window.locks[window.locks.length-1]==='release'")
    tap('displayMode',0);fit(width,height,True)
    tap('close');tap('resume')
    p.wait_for_selector('html.driving #hud')
    tap('pause');tap('home')
    p.wait_for_selector('#home')
    assert not errors,errors
    print(b.browser_type.name,'automatic landscape, rotated swipes, slider, preview, save/reload, native fallback/lock, racing, rotation and pause OK',flush=True)
    ctx.close()
    if chromium:
        for mobile,w,h in [(False,390,844),(True,768,1024)]:
            c=b.new_context(is_mobile=mobile,has_touch=mobile,viewport=dict(width=w,height=h))
            t=c.new_page();t.goto(page.split('#')[0]+'#lite')
            t.wait_for_selector('#home')
            assert t.locator('#wideToggle').is_hidden() and t.evaluate('!raceScreen.turned&&raceScreen.width===innerWidth')
            c.close()
        print('Desktop window and tablet remain upright',flush=True)
if __name__=='__main__':
    with sync_playwright() as pw:
        for name in sys.argv[1:] or ['chrome','webkit']:
            b=pw.chromium.launch(channel=name,headless=True) if name!='webkit' else pw.webkit.launch()
            try:check(b)
            finally:b.close()
