from run import *
import base64,io
def looks(track,picks,device=False,qual=3,view=(1440,900)):
  with sync_playwright() as pw:
    b=pw.chromium.launch(headless=True,channel='chrome',args=['--ignore-gpu-blocklist'])
    p=new(b,device,*view)
    p.evaluate("""async ([track,qual])=>{
        const g=window.g=testGame
        await g.action('settings');await g.action('quality',{dataset:{idx:qual}});await g.action('close')
        await g.action('raceSetup');g.draft.track=track;g.draft.mode=1
        await g.action('apply');await g.start();g.phase='still'
        document.querySelector('#hud').hidden=true
        window.shot=([s,x=0,y=0,u=0])=>{
          const v=g.view
          v.clock=s/71.3+6
          v.race.p.s=s;v.race.p.x=x;v.race.p.angle=y;v.race.p.slip=u;v.race.p.v=72
          v.frame(0)
          return [g.pipe.r.info.render,g.pipe.r.domElement.toDataURL('image/jpeg',.96)]
        }
    }""",[track,qual])
    for item in picks:
       a,v=p.evaluate("d=>shot(d)",item)
       name='test/k%d_%d.jpg'%(track,item[0])
       Path(name).write_bytes(base64.b64decode(v.split(',')[1]))
       print(name, a['triangles'])
    b.close()
if __name__=='__main__':
    looks(int(sys.argv[1]),[list(map(float,a.split(','))) for a in sys.argv[2:]])

