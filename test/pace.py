from run import *
def bench(ch,track,width,height,dpr,touch,seconds,quality):
    context=ch.new_context(is_mobile=touch,has_touch=touch,device_scale_factor=dpr,viewport=dict(width=width,height=height))
    p=context.new_page()
    errs=[]
    p.on('pageerror',lambda e:errs.append(str(e)))
    p.on('console',lambda e:errs.append(e.text[:200]) if e.type=='error' else None)
    p.goto(BASE,wait_until='load')
    p.wait_for_function("window.testGame?.phase==='home'")
    use_driver(p)
    p.evaluate("""async ([t,q])=>{
       const g=window.g=testGame
       await g.action('raceSetup');Object.assign(g.draft,{track:t,mode:0,quality:q,laps:3})
       await g.action('apply');await g.start()
       window.levels=[]
       window.windows=[]
       let prev,clock=0,n=0,intervals=[],last='',next=0
       let move=()=>{
          if(g.phase==='race'){
             if(g.race.time>=next){
                Object.assign(g.controls.input,driveTest(g.race,3,.146))
                next=g.race.time+.135
             }
          }
          if(!g.race.result)requestAnimationFrame(move)
       }
       function sample(stamp){
          if(g.phase==='race'){
            const level=[g.level,g.pipe.w,g.pipe.h,g.pipe.frame.samples].join('/')
            if(last!==level){levels.push([+g.race.time.toFixed(1),level]);last=level}
            if(prev&&stamp>prev){
               const d=stamp-prev;clock+=d
               n++;intervals.push(d)
               if(clock>=3995){
                  let data=intervals.slice().sort((a,b)=>a-b)
                  windows.push([+g.race.time.toFixed(1),+(1000*n/clock).toFixed(2),+data[Math.floor(.95*n)].toFixed(2),+data.at(-1).toFixed(2), g.pipe.r.info.render.triangles,g.pipe.r.info.render.calls])
                  clock=0;n=0;intervals=[]
               }
            }
            prev=stamp
          }
          if(!g.race.result)requestAnimationFrame(sample)
       }
       requestAnimationFrame(move);requestAnimationFrame(sample)
    }""",[track,quality])
    race(p)
    p.wait_for_function('s=>g.race.time>s || g.race.result',arg=seconds,timeout=int(1800*seconds+14000))
    report=p.evaluate("()=>[levels,windows,g.race.stats,g.pipe.r.info.memory]")
    print('device',track,width,height,dpr,touch,seconds,quality,'levels',report[0],flush=True)
    print('seconds fps p95 longest triangles calls',report[1],flush=True)
    print('info',report[2:],errs,flush=True)
    p.screenshot(path='test/perf%d_%d.jpg'%(width,track),type='jpeg',quality=96)
    assert not errs
    context.close()
    return report
if __name__=='__main__':
  with sync_playwright() as pw:
     b=pw.chromium.launch(headless=True,channel='chrome',args=['--ignore-gpu-blocklist'])
     cases=[(3,2560,1600,1,False,36.5,'auto'),(0,1440,810,1,False,24.5,'auto'),(2,390,844,3,True,24.5,'auto'),(1,844,390,3,True,24.5,'auto'),(0,1920,1080,1,False,16.5,3),(4,844,390,3,True,24.5,'auto'),(5,390,844,3,True,24.5,'auto'),(4,1920,1080,1,False,24.5,'auto')]
     for n in list(map(int,sys.argv[1:])) or list(range(len(cases))):
        bench(b,*cases[n])
     b.close()

