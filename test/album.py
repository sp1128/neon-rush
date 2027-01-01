"""Local file and mobile music panel, async decoding, mute and interruption."""
from run import *
from iphone import UA
from audio import monitor,stats
def probe(b,production=False):
    engine=b.browser_type.name
    page=os.environ.get('PAGE',BASE)
    c=b.new_context(is_mobile=True,has_touch=True,device_scale_factor=2,viewport=dict(width=390,height=844),user_agent=UA,offline=engine=='chromium' and page.startswith('file:'))
    p=c.new_page()
    errors=[];net=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('request',lambda req:net.append(req.url[:100]) if req.url.startswith(('https:','http:')) and req.resource_type!='document' else None)
    p.on('console',lambda m:errors.append(m.text[:200]) if m.type=='error' else None)
    p.set_default_timeout(19000)
    # A low graphics preference exercises local first-entry settings on
    # either renderer, with an old effects preference that must migrate.
    p.add_init_script("""if(!localStorage.getItem('neonrush.v2.settings'))localStorage.setItem('neonrush.v2.settings',JSON.stringify({landscape:false,lite:true,effectsVolume:.8,auto:true}))""")
    def go(anchor):
        p.goto(page.split('#')[0]+'#'+anchor)
        p.wait_for_selector('#songPlay')
        p.wait_for_timeout(400)
    def tap(name,idx=None):
        p.locator('[data-do="'+name+'"]'+('' if idx==None else '[data-idx="'+str(idx)+'"]')+':visible').first.tap()
    def slide(key,v):
        p.eval_on_selector('#'+key,"(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))}",v)
    def pref():
        return p.evaluate("JSON.parse(localStorage.getItem('neonrush.v2.settings'))")
    def expect(name):
        p.wait_for_function("name=>document.querySelector('#songBox')?.dataset.state===name",arg=name,timeout=8000)
    def testshape(w,h,j):
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(265)
        tap('prefJump',j)
        p.wait_for_timeout(210)
        boxes=p.evaluate("""idx=>{
           const card=document.querySelector('#card'),page=card.querySelector('.scroller')
           const r=page.getBoundingClientRect()
           const box=card.querySelector(idx===3?'#songBox':'.audition').getBoundingClientRect()
           let overflow=[...card.querySelectorAll('.dialog-foot,.tabs,#songBox,button,.field,.pref-jump,.scroller')].filter(el=>el.clientWidth>0&&el.scrollWidth>el.clientWidth+2).map(el=>[el.className,el.innerText.slice(0,27),el.scrollWidth-el.clientWidth])
           return [Math.round(r.top),Math.round(r.bottom),Math.round(box.top),Math.round(box.bottom),visualViewport.scale,overflow]
        }""",j)
        print(engine,w,h,'music' if j==3 else 'boost',boxes,flush=True)
        snap(p,('tune' if j==3 else 'jet')+engine+str(w))
        assert boxes[4]==1 and not boxes[5],boxes
        assert boxes[0]-3<=boxes[2]<boxes[3]<=boxes[1]+3,boxes
    go('music')
    assert p.locator('#songPlay').is_visible()
    assert p.locator('#boostVolume').input_value()=='65'
    assert p.locator('#songName').text_content().startswith('光痕')
    assert p.evaluate('''()=>{let r=document.querySelector('#songPlay').getBoundingClientRect();return r.bottom<innerHeight&&r.top>0}''')
    native=p.evaluate("!!(window.AudioContext||window.webkitAudioContext)")
    tap('listenMusic')
    if native:expect('playing')
    else:assert '无法播放' in p.locator('#toast').text_content()
    for idx,name in [(2,'红区'),(3,'失重'),(1,'光痕'),(0,'光痕')]:
        tap('song',idx)
        if native:expect('playing')
        assert p.locator('#songName').text_content().startswith(name)
        assert pref()['song']==idx
        if native and not production:
            print('clip',p.evaluate("()=>{const s=testGame.audio.score,b=s.cache;return [b.id,b.buffer.sampleRate,b.buffer.duration,s.source.loopStart,s.source.loopEnd,s.position()]}"),flush=True)
    if native:
        # Rapid changes must not allow an older decode to steal playback.
        p.evaluate("()=>{for(let n of [2,3,2,1,3])document.querySelector('[data-do=song][data-idx=\"'+n+'\"]').click()}")
        expect('playing')
        if not production:assert p.evaluate("testGame.audio.score.id===2")
        tap('listenMusic');expect('off')
        tap('listenMusic');expect('playing')
        slide('musicVolume',0);expect('off')
        tap('listenMusic');assert '调高音乐' in p.locator('#toast').text_content()
        slide('musicVolume',56);tap('listenMusic');expect('playing')
        p.locator('[data-key=music]').tap();expect('off')
        tap('listenMusic');assert '请先开启' in p.locator('#toast').text_content()
        p.locator('[data-key=music]').tap();tap('listenMusic');expect('playing')
        tap('song',2);tap('close')
        p.wait_for_timeout(430)
        if not production:assert p.evaluate('!testGame.audio.score.playing && !testGame.audio.score.preview')
        tap('settings');tap('prefJump',3);expect('off')
        tap('song',1);tap('listenMusic');expect('playing')
    for w,h in [(390,844),(844,390),(320,568),(568,320),(375,667),(667,375),(932,430)]:
        testshape(w,h,3)
        if w in [390,844,320,568]:testshape(w,h,1)
    tap('prefJump',1)
    tap('listen',2);tap('boostTone',1)
    assert pref()['boostTone']==1
    if native and not production:
        assert p.evaluate("""()=>{let a=testGame.audio;return [...a.voices].some(v=>!v.done&&v.source.buffer===a.clips.nitroAir)}""")
        slide('boostVolume',0)
        assert p.evaluate("testGame.audio.score.playing&&[...testGame.audio.voices].every(v=>v.done||!v.preview)")
        slide('boostVolume',72);tap('listen',1)
    tap('song',3);tap('close')
    p.goto(page.split('#')[0]+'#sound')
    p.reload()
    p.wait_for_selector('#songBox')
    p.wait_for_timeout(500)
    assert p.locator('[data-do=boostTone][aria-pressed=true]').text_content()=='轻柔气流'
    assert p.locator('[data-do=song][aria-pressed=true]').text_content()=='失重'
    assert p.evaluate("()=>{const r=document.querySelector('.audition').getBoundingClientRect();return r.top>0&&r.bottom<innerHeight}")
    tap('close')
    tap('start')
    p.wait_for_function("Number.parseInt(document.querySelector('#speedNum').textContent)>20")
    if native and not production:
        p.wait_for_function('testGame.audio.score.playing')
        monitor(p);q=stats(p)
        assert q[6][0]>-35
        assert p.evaluate("testGame.audio.score.id===2")
        tap('pause')
        x=p.evaluate('testGame.audio.score.paused.offset')
        tap('settings');tap('prefJump',3);tap('listenMusic');expect('playing')
        tap('close');tap('resume');race(p)
        p.wait_for_function('testGame.audio.score.playing')
        assert abs(p.evaluate("testGame.audio.score.offset")-x)<.015
        tap('pause');tap('settings');tap('prefJump',3);tap('song',2)
        tap('close');tap('resume');race(p)
        p.wait_for_function('testGame.audio.score.playing&&testGame.audio.score.id===1')
        assert p.evaluate("testGame.audio.score.offset===0")
    tap('pause');tap('home')
    assert not errors and not net,(errors,net)
    print(engine,'OK',page,'native Web Audio',native,flush=True)
    c.close()
if __name__=='__main__':
    with sync_playwright() as pw:
        for name in sys.argv[1:] or ['chrome','webkit']:
           b=pw.webkit.launch() if name=='webkit' else pw.chromium.launch(channel=name,headless=True)
           try:probe(b,bool(os.environ.get('PAGE')))
           finally:b.close()

