from run import *
def touchcheck(p):
    p.evaluate("""async ()=>{
       const g=window.g=testGame
       await g.action('raceSetup')
       Object.assign(g.draft,{mode:2,track:3,exercise:0,padStyle:1})
       await g.action('apply');await g.start()
    }""")
    session=p.context.new_cdp_session(p)
    def touch(kind,*names):
       pts=[{'id':i,'x':points[name]['x'],'y':points[name]['y']} for i,name in enumerate(names)]
       session.send('Input.dispatchTouchEvent',{'type':'touch'+kind,'touchPoints':pts})
    def check(turn,drift,brake):
       p.wait_for_timeout(40)
       res=p.evaluate("()=>{let i=g.controls.input;return [i.turn,i.drift,i.brake,g.controls.swipes.size,g.controls.pressed.size]}")
       assert res[:3]==[turn,drift,brake],res
       if (turn,drift,brake)==(0,False,False):assert res[-2:]==[0,0]
    for w,h in [(390,844),(844,390),(320,568),(568,320),(1366,768),(375,812)]:
        p.set_viewport_size({'width':w,'height':h})
        p.wait_for_timeout(190)
        press(p,'retryStage')
        p.wait_for_function("testGame.phase==='count'")
        points=p.evaluate("""()=>{
           const res={}
           for(let b of g.controls.surfaces){
              const r=b.getBoundingClientRect()
              if(!r.width)continue
              res[b.dataset.drive]={x:r.x+r.width*.5,y:r.y+r.height*.5}
              if(b.dataset.drive==='drift')res.slideUp=raceScreen.turned?
                 {x:r.right+.18*r.width,y:r.y+r.height*.5}:{x:r.x+r.width*.5,y:r.y-.18*r.height}
           }
           return res
        }""")
        race(p)
        p.wait_for_timeout(771)
        touch('Start','left','drift')
        check(-1,True,False)
        p.wait_for_timeout(141)
        assert p.evaluate("g.race.p.drifting")
        touch('Move','left','slideUp')
        check(-1,True,True)
        v=p.evaluate('g.race.p.v')
        p.wait_for_timeout(123)
        assert p.evaluate('g.race.p.v')<v-3
        snap(p,'swipe'+str(w))
        touch('Move','right','drift')
        check(1,True,False)
        touch('Move','right','slideUp')
        check(1,True,True)
        touch('End')
        check(0,False,False)
        touch('Start','right','drift')
        touch('Cancel')
        check(0,False,False)
        press(p,'pause')
        assert p.evaluate("g.controls.swipes.size===0&&g.controls.pressed.size===0")
        press(p,'restart')
        p.wait_for_function("testGame.phase==='count'")
        print('swipe steering, brake, release, cancel, retry passed',w,h,flush=True)
    p.close()
if __name__=='__main__':
 with sync_playwright() as pw:
    ch=pw.chromium.launch(channel='chrome',headless=True)
    touchcheck(new(ch,True,390,844))
    ch.close()

