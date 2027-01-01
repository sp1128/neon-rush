"""Vehicle, active wing and inspection controls. Run against a TEST build.
python test/garage.py  (Chrome desktop/phone, WebKit phone, forced fallback)
"""
from run import BASE, sync_playwright, sys

names=['赤隼','凌波','星刃','狂蜂','霜影','玄雷']
jets=[2,4,2,2,2,4]

def open_game(b,w,h,touch=False,lite=False,landscape=True,reduce=False):
    c=b.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,
        device_scale_factor=1.36 if touch else 1,reduced_motion='reduce' if reduce else 'no-preference',offline=b.browser_type.name!='webkit')
    c.add_init_script("localStorage.setItem('neonrush.v2.settings',JSON.stringify({sound:false,landscape:"+str(landscape).lower()+"}))")
    p=c.new_page();errors=[]
    p.set_default_timeout(14000)
    p.on('pageerror',lambda e:errors.append(e.stack or e.message))
    p.on('console',lambda m:errors.append(m.text[:420]) if m.type=='error' else None)
    p.on('request',lambda q:errors.append(q.url[:64]) if q.url.startswith(('http:','https:')) else None)
    p.goto(BASE+('#lite' if lite else '#3d'))
    p.wait_for_selector('#home:not([hidden])')
    p.wait_for_function("testGame.phase==='home'&&getComputedStyle(document.getElementById('transition')).opacity<.05")
    assert not errors,errors
    return c,p,errors

def choose(p,a,touch=False,i=None):
    item=p.locator('[data-do="'+a+'"]'+('' if i is None else '[data-idx="'+str(i)+'"]')+':visible').first
    item.tap() if touch else item.click()
def verify_buttons(p):
    issues=p.evaluate("""()=>{
       const all=[...document.querySelectorAll('#home button')].filter(e=>e.offsetWidth&&!e.disabled)
       const err=[]
       for(const e of all){
          const {x,y,width:w,height:h}=e.getBoundingClientRect()
          if(x<-.55||x+w>innerWidth+.55||y<-.55||y+h>innerHeight+.55||!e.contains(document.elementFromPoint(x+.5*w,y+.5*h)))err.push([e.dataset.do,x,y,w,h,innerWidth,innerHeight])
       }
       return err
    }""")
    assert not issues,issues

def mesh(p,index):
    info=p.evaluate("""()=>{
       const {car:c}=testGame.garage
       let triangles=0,valid=true,parts=[]
       c.traverse(o=>{
          if(!o.isMesh||!o.geometry.attributes.kind)return
          const g=o.geometry
          for(const a of Object.values(g.attributes))valid=valid&&a.array.every(Number.isFinite)
          const k=g.attributes.kind.array
          if(k.length>parts.length)parts=k
          triangles+=g.index.count/3
       })
       const wheel=c.wheels[0],saved=wheel.mount.children[1].rotation.x
       c.animate(36,.06,.87,.12)
       const fixed=wheel.w.rotation.x!==0&&saved===wheel.mount.children[1].rotation.x
       c.animate(0,0)
       return [c.type,valid,triangles,Array.from(new Set(parts)),fixed]
    }""")
    k,valid,n,parts,fixed=info
    assert k==index and valid and 22500<n<57000 and fixed,(index,info)
    assert all(i in parts for i in [1,2,3,7,11,13,14,15,16,17,18,35,68]),parts
    print(names[index],n,'triangles inclusive of all wheels and fixed calipers',flush=True)
    return n

def studio(b,lite):
    c,p,err=open_game(b,1280,720,lite=lite)
    assert p.evaluate("!!testGame.pipe.lite")==lite
    verify_buttons(p)
    p.keyboard.press('c')
    p.wait_for_selector('#studio')
    totals=[]
    for i,name in enumerate(names):
        if i:choose(p,'modelNext')
        p.wait_for_function("i=>(testGame.garage.car.type??testGame.garage.type)===i",arg=i)
        assert name in p.locator('#showName').inner_text()
        if not lite:totals.append(mesh(p,i))
        verify_buttons(p)
        # All seven paints must survive cycling, including the selected paint.
        found=p.evaluate("""async()=>{
           const g=testGame,colors=new Set()
           for(let j=0;j<7;j++){
              await g.action('nextPaint')
              colors.add(g.garage.car.paint??g.garage.paint)
           }
           return colors.size
        }""")
        assert found==7
        for part in [1,2,3,4,5,0]:
            p.keyboard.press(str(part+1))
            assert p.locator('.show-views [aria-pressed=true]').get_attribute('data-idx')==str(part)
            p.wait_for_function('!testGame.studio.moving')
            assert p.evaluate("""()=>{const g=testGame.garage
               if(!g.cam)return true
               return g.cam.projectionMatrix.elements.every(Number.isFinite)&&g.cam.fov>3&&g.cam.fov<86
            }""")
        choose(p,'powerTest')
        p.wait_for_function('testGame.garage.previewPower===1&&!testGame.studio.moving')
        if not lite:
            deployed=p.evaluate("""()=>{const g=testGame.garage;return [g.car.wing,g.car.angle,g.car.heat,g.plumes.geometry.drawRange.count]}""")
            assert deployed[0]>.979 and 0<deployed[1]<.09 and deployed[2]>.96 and deployed[3]==6*jets[i],deployed
        choose(p,'brakeTest')
        p.wait_for_function('testGame.garage.previewBrake===1&&!testGame.studio.moving')
        if not lite:
            w,tilt,heat,count=p.evaluate("""()=>{const g=testGame.garage;return [g.car.wing,g.car.angle,g.car.heat,g.plumes.geometry.drawRange.count]}""")
            assert .65<w<.695 and tilt>.30 and heat<.01 and count==0,(w,tilt,heat,count)
        choose(p,'brakeTest')
        p.wait_for_function("!testGame.studio.test&&!testGame.studio.moving")
        assert not err,err
    if totals:assert len(set(totals))==len(names)
    p.mouse.move(620,370)
    p.mouse.wheel(0,-190)
    p.wait_for_function('testGame.studio.zoom>1')
    before=p.evaluate('testGame.garage.angle')
    p.mouse.down();p.mouse.move(845,429,steps=8);p.mouse.up()
    p.wait_for_function("x=>Math.abs(testGame.garage.angle-x)>.45",arg=before)
    assert p.evaluate('visualViewport.scale===1')
    p.keyboard.press('Escape')
    p.wait_for_selector('#showCar')
    assert '玄雷' in p.locator('#carName').inner_text()
    assert p.evaluate("!testGame.garage.shot&&!testGame.garage.previewPower&&!testGame.garage.previewBrake")
    choose(p,'start')
    p.wait_for_function("testGame.phase==='race'&&testGame.race.p.v>17")
    p.keyboard.press('Shift')
    p.wait_for_function('testGame.race.p.boost>.41')
    if not lite:p.wait_for_function('testGame.view.vehicles[0].wing>.5&&testGame.view.fx.plumes.geometry.drawRange.count>=24')
    p.keyboard.down('a');p.keyboard.down('Space')
    p.wait_for_function('testGame.race.p.drifting||testGame.race.p.smoke>.2')
    p.keyboard.up('a');p.keyboard.up('Space')
    p.keyboard.press('p');choose(p,'home')
    p.wait_for_selector('#showCar')
    assert not err,err
    print('PASS','lite' if lite else 'WebGL','6 cars / 7 paints / 6 views, zoom, orbit, boost, braking, drive and drift',flush=True)
    c.close()

def touch_test(b,lite,portrait=False):
    c,p,errors=open_game(b,390,844,True,lite,not portrait,True)
    verify_buttons(p)
    choose(p,'studio',True)
    p.wait_for_selector('#studio')
    verify_buttons(p)
    for i in [3,4,5,0]:
       choose(p,'shot',True,i)
       assert p.evaluate('testGame.studio.part')==i
    for name in ['zoomIn','zoomOut','nextPaint','modelPrev','modelNext','powerTest','brakeTest','brakeTest']:
        choose(p,name,True)
    assert p.evaluate("!testGame.studio.test&&visualViewport.scale===1")
    if not lite and not p.evaluate('!!testGame.pipe.lite'):
        assert p.evaluate("testGame.garage.car.wheels.length===4")
    for w,h in [(844,390),(568,320),(320,568),(375,667),(667,375),(390,692),(430,932),(768,1024),(1024,768),(390,844)]:
        p.set_viewport_size({'width':w,'height':h})
        p.wait_for_function('''([w,h])=>{
           const s=raceScreen
           return innerWidth===w&&innerHeight===h&&s.width===(s.turned?h:w)&&s.height===(s.turned?w:h)&&
             s.turned===(s.auto&&s.mobile&&h>w*1.069)
        }''',arg=[w,h])
        p.wait_for_timeout(350)
        verify_buttons(p)
        choose(p,'dismissStudio',True)
        verify_buttons(p)
        choose(p,'studio',True)
    choose(p,'dismissStudio',True)
    assert not errors,errors
    print('PASS',b.browser_type.name,'lite' if p.evaluate('!!testGame.pipe.lite') else '3D','upright' if portrait else 'auto landscape','touch, resize, reduce motion and close',flush=True)
    c.close()

if __name__=='__main__':
    tasks=sys.argv[1:] or ['3d','lite','touch','webkit']
    with sync_playwright() as pw:
        if any(s in tasks for s in ['3d','lite','touch']):
            b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
            for s in ['3d','lite']:
                if s in tasks:studio(b,s=='lite')
            if 'touch' in tasks:
                touch_test(b,False);touch_test(b,True,True)
            b.close()
        if 'webkit' in tasks:
            b=pw.webkit.launch(headless=True)
            touch_test(b,False);touch_test(b,True,True)
            b.close()
