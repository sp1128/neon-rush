"""Simulate iPhone viewports and restricted attachment previews, including the no-script path."""
from run import *
import io
from lan import launch
from contextlib import nullcontext
UA='Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1'
def check(b,url,mode):
    blocked=mode=='preview'
    ctx=b.new_context(viewport={'width':390,'height':844},user_agent=UA+(' MicroMessenger/8.0' if blocked else ''),is_mobile=True,has_touch=True,java_script_enabled=not blocked,device_scale_factor=2)
    p=ctx.new_page()
    p.set_default_timeout(24000)
    errs=[]
    p.on('pageerror',lambda e:errs.append(e.message))
    if mode=='pending-fonts':p.add_init_script("Object.defineProperty(document.fonts,'load',{value:()=>new Promise(()=>{})})")
    if mode=='pending-textures':p.add_init_script("""let original=window.Image;window.Image=class extends original{set src(v){if(!window.textureBlocked){window.textureBlocked=true;return;}super.src=v}}""")
    if mode=='limits':p.add_init_script("""Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}});Object.defineProperty(document,'fonts',{value:undefined});Object.defineProperty(Array.prototype,'at',{value:undefined});Object.defineProperty(Element.prototype,'replaceChildren',{value:undefined});""")
    t=time.perf_counter()
    p.goto(url,wait_until='domcontentloaded')
    if blocked:
       assert p.locator('#fileHelp').is_visible() and p.locator('#loader').is_hidden()
       assert 'Safari' in p.locator('#fileHelp').inner_text()
       snap(p,'iphoneGuide')
       p.set_viewport_size({'width':844,'height':320})
       p.wait_for_timeout(140)
       assert p.locator('#fileHelp').is_visible()
       print('No scripts: opening instructions visible',flush=True)
       ctx.close()
       return
    p.wait_for_selector('#home',state='visible',timeout=19000)
    p.wait_for_timeout(380)
    assert p.locator('#loader').is_hidden() and p.locator('#error').is_hidden()
    lite=p.evaluate("document.body.classList.contains('lite')")
    if mode=='pending-textures':assert lite
    print(mode,'garage',round(time.perf_counter()-t,2),'s, lite' if lite else 's, 3D',flush=True)
    if mode=='pass':
        assert '单程下山' in p.locator('#courseDetails').inner_text()
        assert '赤枫山道' in p.locator('#courseTitle').inner_text()
        snap(p,'iphonePassHome')
    if mode in ('base','limits','lite'):
        p.locator('[data-do=raceSetup]').tap()
        n=p.locator('[data-do=course]').count()-1
        p.locator('[data-do=course][data-idx="'+str(n)+'"]').tap()
        p.locator('[data-do=apply]').tap()
    p.locator('[data-do=start]').tap()
    p.wait_for_function("parseInt(document.querySelector('#speedNum').textContent)>30")
    assert p.locator('[data-drive=drift]').is_visible()
    if mode=='pass':
        assert 'm' in p.locator('#lapNo').inner_text()
        snap(p,'iphonePassStart')
    p.locator('[data-drive=nitro]').tap()
    p.set_viewport_size({'width':844,'height':390})
    p.wait_for_timeout(400)
    p.locator('[data-do=pause]').tap()
    p.locator('[data-do=home]').tap()
    p.wait_for_selector('#home',state='visible')
    print(mode,'race, touch, rotation, pause and garage OK',flush=True)
    assert not errs,errs
    ctx.close()
if __name__=='__main__':
    with sync_playwright() as pw:
       b=pw.webkit.launch(headless=True)
       check(b,os.environ.get('PAGE',BASE),'preview')
       with (nullcontext([None,os.environ['LIVE']]) if 'LIVE' in os.environ else launch(os.environ.get('STATION','build/station/station.cjs'))) as urls:
           for name in sys.argv[1:] or ['base','pass','limits','lite','pending-fonts','pending-textures']:
               check(b,urls[1]+('#lite' if name=='lite' else '#pass' if name=='pass' else ''),name)
       b.close()

