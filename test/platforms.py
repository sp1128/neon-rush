from run import *
import argparse, traceback
def exercise(name,pw,url):
    opts={'headless':True}
    if name in ['chrome','msedge','no-gl']:
        loader=pw.chromium
        opts.update(channel='chrome' if name=='no-gl' else name,args=['--disable-webgl'] if name=='no-gl' else ['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    else:loader=getattr(pw,name)
    b=loader.launch(**opts)
    try:
        ctx=b.new_context(viewport={'width':400,'height':866},has_touch=True,is_mobile=name!='firefox',device_scale_factor=1.5)
        p=ctx.new_page()
        p.on('pageerror',lambda e:print(name,'error',e.message[:500],e.stack,flush=True))
        p.on('console',lambda m:print(name,m.type,m.text[:780],flush=True) if m.type in ['error','warning'] else None)
        p.goto(url,timeout=15000)
        p.wait_for_selector('#loader',state='hidden',timeout=20000)
        p.wait_for_timeout(470)
        print(name,p.evaluate("""()=>[innerWidth,innerHeight,document.querySelector('#error').hidden,document.querySelector('#home').hidden,
          typeof testGame==='undefined'?null:testGame.phase,devicePixelRatio,document.fonts.check('900 35px Han','极夜竞速')]"""),flush=True)
        snap(p,name+'home')
        if not p.locator('#error').is_hidden():
            print(name,'unavailable',p.locator('#reason').inner_text(),flush=True);return
        press(p,'next')
        press(p,'start')
        p.wait_for_selector('#hud',timeout=16000)
        p.wait_for_timeout(4300)
        snap(p,name+'go')
        press(p,'pause',270)
        p.locator('[data-do=resume]').wait_for(timeout=3000)
        print(name,'pause OK',flush=True)
        press(p,'home',300)
        print(name,'return OK',p.locator('#home').is_visible(),flush=True)
    except Exception as e:
        traceback.print_exc()
    finally:b.close()
if __name__=='__main__':
 with sync_playwright() as pw:
    for name in sys.argv[1:] or ['webkit','msedge']:
        try:exercise(name,pw,os.environ.get('PAGE',BASE))
        except Exception as e:print(name,e,flush=True)
