"""Smoke-test the invite path on loopback with the actual built game.
Run with python test/online.py [path to HTML]. No external sharing or clipboard writes.
"""
import os, re, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

origin_server="""
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {createOnlineRooms} from './server/room.js'
const page=readFileSync(process.argv[1])
const root='/games/neon-rush/'
const server=createServer((req,res)=>{
    const path=req.url.split('?')[0]
    if(path===root||path===root+'index.html'){
       res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':page.byteLength})
       res.end(page)
    }else{res.writeHead(204);res.end()}
})
server.listen(0,'127.0.0.1',()=>{
   const host='http://127.0.0.1:'+server.address().port
   const attach=createOnlineRooms({origins:[host]})
   attach(server)
   console.log(host+root)
})
"""
def click(p,action):
    p.locator('[data-do="'+action+'"]:visible').first.click()
def room(p,num):
    p.wait_for_function("n=>document.querySelectorAll('.grid-list .team').length===n",arg=num)
    p.locator('.room-invite b').wait_for()
    return p.locator('.room-invite b').inner_text().split()[-1]

def test(url,pw):
    c=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
    wk=pw.webkit.launch(headless=True)
    errors=[]
    def open_game(browser,path,phone=False):
        size=(390,844) if phone else (1320,730)
        p=browser.new_page(viewport=dict(zip(('width','height'),size)),has_touch=phone,is_mobile=phone)
        p.set_default_timeout(19500)
        p.on('pageerror',lambda err:errors.append(err.message))
        p.on('console',lambda msg:errors.append(msg.text[:220]) if msg.type=='error' else None)
        p.add_init_script("""Object.defineProperty(navigator,'share',{value:async payload=>window.capturedInvite=payload.url})
            localStorage.setItem('neonrush.v2.settings',JSON.stringify({sound:false,motion:false}))""")
        p.goto(path)
        p.locator('#home').wait_for()
        return p
    a=open_game(c,url+'index.html')
    click(a,'studio')
    click(a,'modelPrev')
    click(a,'nextPaint')
    click(a,'dismissStudio')
    click(a,'join')
    first=room(a,1)
    assert re.fullmatch('[A-Z0-9]{8}',first)
    click(a,'shareRoom')
    link=a.evaluate('capturedInvite')
    assert link==url+'index.html?room='+first
    b=open_game(wk,link,True)
    assert room(b,2)==room(a,2)==first
    assert '玄雷 V12' in b.locator('.grid-list').inner_text()
    other=open_game(c,url+'#lite')
    click(other,'join')
    assert room(other,1)!=first
    assert room(a,2)==first
    print('PASS local online rooms, garage choice, invite, auto-entry and separate room')
    click(a,'roomSeries')
    a.locator('[data-do=itinerary][data-idx="2"]').click()
    click(a,'precision')
    click(a,'apply')
    b.wait_for_function("document.querySelectorAll('.strip-plan b').length===3")
    assert '黑曜星渊' in b.locator('.strip-plan').inner_text()
    assert '窄门挑战' in b.locator('#card').inner_text()
    b.locator('[data-do=ready]').tap()
    click(a,'begin')
    for p in (a,b):
        p.locator('#hud').wait_for()
        p.wait_for_function("parseInt(document.querySelector('#speedNum').textContent)>35")
    a.keyboard.press('Shift')
    b.locator('[data-drive=nitro]').tap()
    assert room(other,1)!=first
    b.wait_for_timeout(540)
    assert not errors,errors
    print('PASS local invitation race (Chrome + WebKit touch), controls and room isolation')
    c.close()
    wk.close()

if __name__=='__main__':
    path=Path(sys.argv[1] if len(sys.argv)>1 else 'build/index.html').resolve(strict=True)
    with subprocess.Popen(['node','--input-type=module','-e',origin_server,str(path)],stdout=subprocess.PIPE,
          creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0,encoding='utf8') as server:
        try:
            root=server.stdout.readline().strip()
            assert root.startswith('http://127.0.0.1:')
            with sync_playwright() as pw:test(root,pw)
        finally:
            server.terminate()
            server.wait(timeout=8)
