from run import *
from safe_area import cases,apply,measure
from responsive import shapes
def layout(p,pad=0):
  p.evaluate("""async()=>{
    const g=window.g=testGame;g.action('raceSetup');g.draft.track=4;g.action('apply')
    await g.start();g.phase='still'
    const r=g.race
    r.time=2.7;r.p.s=213;r.p.v=87;r.spray.award(r,.7,true)
    g.hud.frame(0,'race');g.view.frame(0)
  }""")
  p.evaluate("pad=>{g.action('padStyle',{dataset:{idx:pad}});g.closePanel()}",pad)
  errors=[]
  sizes=cases+[(w,h,0,0,0) for w,h in shapes]+[(393,599,20,34,0),(460,407,0,21,25),(660,755,0,27,0),(470,422,4,12,0),(320,481,0,15,0)]
  for j,case in enumerate(sizes):
    apply(p,case)
    for manual in (False,True):
      for size in (0,1,2):
        p.evaluate("""([manual,size])=>{
           g.hud.el.dataset.keys=size
           g.hud.controls.classList.toggle('manual',manual)
           g.hud.autoGas.hidden=!manual
           g.hud.controls.classList.toggle('trail',true)
           g.hud.el.querySelector('[data-drive=drift]').classList.add('held')
           g.hud.resize();g.hud.frame(.025,'race')
        }""",[manual,size])
        issues=measure(p,'#hud button[data-drive],#hud button[data-do]')
        clash=p.evaluate("""()=>{
          const l=[],get=s=>document.querySelector(s).getBoundingClientRect(),arr=[...document.querySelectorAll('#hud [data-drive]')].filter(b=>b.offsetWidth)
          for(let sel of ['#speedNum','.speed span','#energy','#mini','#turnHint','.swipe-tip']){
             const rect=get(sel)
             if(!rect.width)continue
             for(let el of arr){
                 const r=el.getBoundingClientRect()
                 if(r.left<rect.right&&r.right>rect.left&&r.top<rect.bottom&&r.bottom>rect.top)l.push([sel,el.dataset.drive,Math.round(Math.min(rect.right,r.right)-Math.max(rect.left,r.left)),Math.round(Math.min(rect.bottom,r.bottom)-Math.max(rect.top,r.top))])
                 if(Math.min(r.width,r.height)<43.9)l.push(['small',el.dataset.drive,r.width,r.height])
             }
          }
          return l
        }""")
        if issues or clash:
           errors.append((case,manual,size,issues,clash))
        if ((j in [1,2,4,8,25,28]) and size==1) or (len(errors)<3 and (issues or clash)):
           snap(p,'pad'+str(pad)+'view'+str(j)+'_'+str(int(manual))+'_'+str(size))
  for row in errors[:24]:print(row)
  print('Checked',len(sizes)*6,'HUD configurations,',len(errors),'with issues.',flush=True)
  assert not errors
if __name__=='__main__':
 with sync_playwright() as pw:
    b=pw.chromium.launch(headless=True,channel='chrome')
    p=new(b,True,390,844,BASE+'#lite')
    layout(p,0)
    p.context.close()
    p=new(b,True,390,844,BASE+'#lite')
    layout(p,1)
    b.close()

