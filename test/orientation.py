"""Render WebKit at phone pixel ratios, rotating in either direction."""
from run import *
import numpy as np,io
def check(b,startWide,dpr):
    start=(844,390) if startWide else (390,844)
    c=b.new_context(viewport=dict(width=start[0],height=start[1]),device_scale_factor=dpr,has_touch=True,is_mobile=True)
    p=c.new_page()
    p.set_default_timeout(24000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(e.message))
    p.on('console',lambda m:errors.append(m.text[:250]) if m.type=='error' else None)
    p.add_init_script("localStorage.setItem('neonrush.v2.settings',JSON.stringify({landscape:false}))")
    p.goto(BASE+'#pass')
    p.wait_for_selector('#home')
    p.wait_for_timeout(410)
    p.locator('[data-do=start]').tap()
    p.wait_for_function("testGame.phase==='count'")
    p.evaluate("""()=>{const g=window.g=testGame;g.phase='still';g.race.p.s=333;g.race.p.v=63;g.race.time=5;g.hud.frame(.016,'race',0);g.view.frame(0);g.view.frame(.016)}""")
    dst='W' if startWide else 'P'
    def inspect(j,w,h):
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(710)
        obj=p.evaluate("""()=>{const c=g.pipe.r.domElement, box=c.getBoundingClientRect();return [c.width,c.height,box.x,box.y,box.width,box.height,g.pipe.end.uniforms.rotateSurface?.value,g.race.downhill]}""")
        print(dst,j,w,h,obj,flush=True)
        assert obj[7] and obj[6]==int((w>h)!=startWide)
        assert abs(obj[2])<2 and abs(obj[3])<2 and abs(obj[4]-w)<2 and abs(obj[5]-h)<2
        assert obj[0]*obj[1]<3090000
        im=Image.open(io.BytesIO(p.screenshot())).convert('RGB')
        a=np.array(im.resize((120,120)))
        zones=[(round(slot.mean(),1),round(slot.std(),1)) for slot in [a[32:68,5:28],a[32:68,88:110],a[60:80,35:66]]]
        print('luma',[round(float(v[0]),1) for v in zones],flush=True)
        if any(avg<24 or std<15 for avg,std in zones):
            im.save('test/badOri'+dst+str(j)+'.jpg',quality=95)
            raise AssertionError(zones)
        if j in (0,1,2,4,6):
           im.thumbnail((1060,850));im.save('test/ori'+dst+str(j)+'.jpg',quality=94)
        return a
    p.wait_for_function("Number(getComputedStyle(document.querySelector('#transition')).opacity)<.012",timeout=6500)
    p.evaluate("async()=>{for(let i=0;i<4;i++){await new Promise(requestAnimationFrame);g.redraw()}}")
    startim=inspect(0,*start)
    for i,(w,h) in enumerate([start[::-1],(832,320),(768,360),(393,710),start[::-1],start]):
       if i==2:p.evaluate("g.level=6;g.resize();g.redraw()")
       if i==4:p.evaluate("g.level=3;g.resize();g.redraw()")
       last=inspect(i+1,w,h)
    delta=np.mean(np.abs(startim.astype(float)-last.astype(float)))
    print('Return to initial framing, mean pixel difference',round(float(delta),3),flush=True)
    assert delta<18
    assert not errors,errors
    print('WebKit rotation OK',startWide)
    c.close()
if __name__=='__main__':
    with sync_playwright() as pw:
       b=pw.webkit.launch(headless=True)
       for horizontal in [False,True]:check(b,horizontal,3)
       b.close()

