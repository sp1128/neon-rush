from series_ui import *
def tour(b,url,light=False):
  mobile=light
  p=new(b,mobile,844 if mobile else 1440,390 if mobile else 810,url+('#lite' if light else ''))
  key='can' if light else 'full'
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.evaluate("""()=>{
      const data={type:2,paints:[2,5,6],mode:1,difficulty:1,track:5,laps:2,manualMini:true}
      localStorage.setItem('neonrush.v2.settings',JSON.stringify(data))
      localStorage.setItem('neonrush.v2.records',JSON.stringify({'5.1.2.0':{type:2,paint:6,time:99,top:271,runs:2,lap:44,place:1}}))
   }""")
  p.reload();wait(p,"window.testGame?.phase==='home'",23000)
  click(p,'raceSetup')
  legacy=p.evaluate('testGame.draft')
  assert legacy['type']==2 and legacy['paints']==[2,5,6,3,4,5] and legacy['manualMini']
  click(p,'format',1);click(p,'itinerary',0);click(p,'course',8)
  click(p,'earlier',1);click(p,'precision')
  click(p,'apply');click(p,'next');click(p,'next')
  ss(p,key+'tour')
  click(p,'start');wait(p,"testGame.phase==='count'",24000)
  use_driver(p)
  p.evaluate("""()=>{
     const g=testGame,r=g.race
     if(!r.precision||r.series.join()!=='5,4,3,8'||r.p.type!==4||!r.manualMini||r.ghost)throw new Error('wrong race')
     g.phase='still'
     window.advance=(target)=>{
         let frames=0,long=0
         while(!r.result&&r.p.s<target&&r.time<310){
            const input=driveTest(r,3,.1)
            for(let i=0;i<12;i++)r.step(input)
            if(g.view.travel){
              const t=performance.now();g.view.travel();long=Math.max(long,performance.now()-t)
            }
            g.dispatch()
            frames++
         }
         if(!r.result)g.hud.frame(.1,'race',0)
         const stamp=performance.now()
         g.view.frame(0)
         return [r.time.toFixed(1),g.view.world.index,r.sectorTimes.length,frames,Math.round(long),Math.round(performance.now()-stamp),g.pipe.r?.info.memory.geometries]
     }
  }""")
  stages=p.evaluate('testGame.race.road.sectors.map(t=>[t.start,t.end,t.index])')
  for j,(a,d,i) in enumerate(stages):
    for t,name in [(a+26,'exit'),(a+437,'race'),(d-65,'next')]:
        state=p.evaluate('t=>advance(t)',t)
        print(key,i,name,state,flush=True)
        assert state[1]==i and state[2]==j
        ss(p,key+str(i)+name)
  p.evaluate("advance(99999)")
  wait(p,"testGame.modal==='results'",9000)
  assert p.evaluate("testGame.race.result.sectors.length===4&&testGame.record.improved")
  ss(p,key+'tour_results')
  assert p.evaluate("""()=>{
     const a=Object.keys(JSON.parse(localStorage.getItem('neonrush.v2.records')))
     return a.includes('5.1.2.0')&&a.includes('5.1.1.0.5-4-3-8.g')
  }""")
  click(p,'restart')
  wait(p,"testGame.phase==='count'",19000)
  assert p.evaluate("testGame.view.world.index===5&&testGame.race.ghost?.frames.length>1000")
  click(p,'pause');click(p,'home')
  click(p,'raceSetup');click(p,'earlier',3);click(p,'apply')
  click(p,'start');wait(p,"testGame.phase==='count'",19000)
  assert p.evaluate("!testGame.race.ghost&&testGame.race.series.join()==='5,4,8,3'")
  click(p,'pause');click(p,'home');click(p,'record')
  ss(p,key+'tour_record')
  assert '潮汐' in p.locator('#card').inner_text()
  assert not errors,errors
  print(key,'Three transitions, original settings, old and new records, ghost and fresh rematch OK',flush=True)
  p.context.close()
if __name__=='__main__':
  with launch() as urls,sync_playwright() as pw:
      b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--disable-background-timer-throttling'])
      tour(b,urls[0],False);b.close()
      b=pw.webkit.launch(headless=True)
      tour(b,urls[1],True);b.close()
