from playwright.sync_api import sync_playwright
from pathlib import Path
from PIL import Image
import sys, time, json, math, os
def use_driver(p):
    code=Path('test/pilot.js').read_text(encoding='utf8').replace("export function driver","window.driveTest=function driver")
    p.evaluate("()=>{"+code+"}")
BASE=Path('build/index.html').resolve().as_uri()
def new(browser,device,w,h,url=BASE):
 context=browser.new_context(is_mobile=device,has_touch=device,device_scale_factor=1 if not device else 1.62,viewport={'width':w,'height':h})
 p=context.new_page()
 p.on("pageerror",lambda e: print('PAGEERROR',e.stack or str(e),flush=True))
 p.on("console",lambda m:print('Browser',m.type,m.text[:750],flush=True) if m.type not in ['debug','info','log'] else None)
 p.goto(url)
 p.wait_for_selector('#home:not([hidden])',state='visible',timeout=15000)
 p.wait_for_timeout(490)
 return p
def snap(p,name):
 p.screenshot(path='test/'+name+'.png',timeout=7000)
 im=Image.open('test/'+name+'.png')
 im.thumbnail((1240,828))
 im.convert('RGB').save('test/'+name+'.jpg',quality=91)
def press(p,id,after=70):
 p.locator('[data-do="'+id+'"]:visible').first.click(timeout=4500)
 if after:p.wait_for_timeout(after)
def stat(p):
 return p.evaluate("""()=>{
   const g=testGame,r=g.race
   return [g.phase,g.modal,g.count?.toFixed(1),r?.time.toFixed(1),r?.place,r?.lap,r?.p.v.toFixed(1),r?.p.x.toFixed(2),r?.p.turn.toFixed(2),g.controls.input,g.level,g.pipe.w,g.pipe.h,g.audio.ctx?.state]
 }""")
def race(p):
 p.wait_for_function("testGame.phase==='race'",timeout=9500)
def sample(p):
 p.evaluate("""()=>{
 let f=[],start=performance.now(),last=start;
 function cb(t){
  f.push(t-last); last=t;
  if(t-start<10000)requestAnimationFrame(cb)
 }
 window.getFPS=()=>{
    let u=f.slice(3).sort((a,b)=>a-b);
    return {fps:1000*u.length/u.reduce((a,b)=>a+b,0),mid:u[Math.floor(u.length*.5)],slow:u[Math.floor(u.length*.95)],max:u.at(-1)}
 }
 requestAnimationFrame(cb)
 }""")
def desktop(b):
 p=new(b,False,1440,810)
 print(stat(p),flush=True)
 snap(p,'desktop')
 press(p,'start',0)
 p.wait_for_selector('#hud:not([hidden])',timeout=9000)
 p.wait_for_timeout(650);print(stat(p),flush=True)
 snap(p,'count')
 race(p);sample(p)
 p.wait_for_timeout(1440);snap(p,'start')
 p.keyboard.press('Shift');p.wait_for_timeout(580)
 snap(p,'boost')
 print(stat(p),flush=True)
 p.wait_for_timeout(1260)
 p.keyboard.down('d');p.keyboard.down('Space');p.wait_for_timeout(720);snap(p,'drift')
 print(stat(p),flush=True)
 p.keyboard.up('d');p.keyboard.up('Space')
 p.wait_for_timeout(480);snap(p,'release')
 p.keyboard.press('c');p.wait_for_timeout(550);snap(p,'far')
 print(stat(p),p.evaluate('getFPS()'),flush=True)
 p.keyboard.press('Escape');p.wait_for_timeout(340);snap(p,'pause')
 print(stat(p),flush=True)
 press(p,'settings',300);snap(p,'setting')
 p.locator('[data-key=auto]').click()
 press(p,'close');press(p,'resume')
 p.wait_for_timeout(1460);print(stat(p),flush=True)
 p.keyboard.press('p');press(p,'home')
 p.wait_for_timeout(630)
 print(stat(p),flush=True)
 p.close()
def mobile(b):
 p=new(b,True,390,844)
 snap(p,'phone')
 press(p,'raceSetup',230);snap(p,'setup')
 p.locator('[data-do=course][data-idx="2"]').click()
 p.locator('[data-do=mode][data-idx="1"]').click()
 p.locator('[data-do=laps][data-idx="0"]').click()
 press(p,'apply');press(p,'start')
 race(p);sample(p)
 p.wait_for_timeout(1320)
 print('phone',stat(p),flush=True)
 snap(p,'phonego')
 session=p.context.new_cdp_session(p)
 ids=p.evaluate("""()=>Object.fromEntries([...document.querySelectorAll('[data-drive]')].map(b=>{let box=b.getBoundingClientRect();return [b.dataset.drive,{x:box.x+box.width*.5,y:box.y+box.height*.5}]}))""")
 print('Touch locations',ids)
 def touch(type,*keys):
    pts=[{'id':i,**ids[name]} for i,name in enumerate(keys)]
    session.send("Input.dispatchTouchEvent",{'type':'touch'+type,'touchPoints':pts})
 touch('Start','right','drift')
 p.wait_for_timeout(540)
 print('dual',stat(p),flush=True)
 snap(p,'dual')
 touch('Move','left','drift');p.wait_for_timeout(270)
 print('slide',stat(p),flush=True)
 touch('End');p.wait_for_timeout(200)
 print('up',stat(p),flush=True)
 touch('Start','nitro');p.wait_for_timeout(110);touch('End')
 p.wait_for_timeout(440);snap(p,'phoneboost')
 p.set_viewport_size({'width':844,'height':390})
 p.wait_for_timeout(460);print('landscape',stat(p),flush=True)
 snap(p,'landscape')
 p.wait_for_timeout(550);snap(p,'landrace')
 print(p.evaluate('getFPS()'),flush=True)
 press(p,'pause',290);snap(p,'lpause')
 press(p,'settings',80)
 p.locator('[data-key=auto]').click();press(p,'close');press(p,'resume')
 p.wait_for_timeout(1290);snap(p,'manual')
 print('manual',stat(p),flush=True)
 p.close()
if __name__=='__main__':
 with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for kind in sys.argv[1:] or ['desktop','mobile']:
       globals()[kind](browser)
    browser.close()
