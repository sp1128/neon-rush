from run import *
import numpy as np,io,traceback
def imagecheck(p,n,m):
    p.wait_for_function("Number(getComputedStyle(document.querySelector('#transition')).opacity)<.012",timeout=6500)
    a=Image.open(io.BytesIO(p.screenshot()))
    a.thumbnail((520,470))
    arr=np.asarray(a.convert('RGB'))
    h,w=arr.shape[:2]
    val=arr[int(h*.37):int(h*.69),int(w*.28):int(w*.76)]
    f=round(float(val.mean()),1)
    if f<35 or np.std(val)<24:
       a.save('test/'+n+str(m)+'fail.png')
       raise ValueError((n,m,'Dark image',f))
    return f
def check(p):
    return p.evaluate("""()=>{
       let g=testGame; let r=g.pipe.r
       return [g.phase,g.modal,g.pipe.lite||false,r?.capabilities.isWebGL2,g.pipe.w,g.pipe.h]
    }""")
def go(b,name,options,gl='',seed=False):
    errors=[]
    ctx=b.new_context(**options)
    if gl:ctx.add_init_script("""let fn=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(v,p,...args){if(v==='webgl2'||(v.startsWith('webgl')&&%s))return null;return fn.call(this,v,p,...args)}"""%('true' if gl=='no' else 'false'))
    p=ctx.new_page()
    p.on('console',lambda m:errors.append(m.text[:1000]) if m.type=='error' else None)
    p.on('pageerror',lambda e:errors.append(e.message[:800]))
    try:
        p.goto(BASE);p.wait_for_selector('#loader',state='hidden',timeout=21000);p.wait_for_timeout(510)
        print(name,'startup',check(p),errors,flush=True)
        print(name,'mean',imagecheck(p,name,0),flush=True)
        press(p,'raceSetup')
        p.locator('[data-do=course][data-idx="1"]').click()
        press(p,'apply');press(p,'start')
        race(p)
        p.wait_for_timeout(890)
        print(name,'race',check(p),imagecheck(p,name,1),errors,flush=True)
        p.set_viewport_size({'width':862,'height':392})
        p.wait_for_timeout(650)
        print(name,'turn',check(p),imagecheck(p,name,2),errors,flush=True)
        press(p,'pause')
        press(p,'settings')
        p.locator('[data-do=quality][data-idx="1"]').click()
        press(p,'close'); press(p,'resume');p.wait_for_timeout(1370)
        print(name,'resized',check(p),imagecheck(p,name,3),errors,flush=True)
        p.evaluate("testGame.action('pause')")
        press(p,'home',630)
        print(name,'home',check(p),imagecheck(p,name,4),errors,flush=True)
        if errors:raise ValueError(errors)
    except Exception as err:
        traceback.print_exc();print(name,'Error',errors,flush=True)
    finally:ctx.close()
opts={'viewport':{'width':412,'height':875},'is_mobile':True,'has_touch':True,'device_scale_factor':2.29}
with sync_playwright() as pw:
    for name in sys.argv[1:] or ['gl2','gl1','none','webkit']:
      b=pw.webkit.launch(headless=True) if name=='webkit' else pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
      go(b,name,opts,{'gl1':'1','none':'no'}.get(name))
      b.close()
