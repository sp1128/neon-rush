"""Simulate Safari toolbars, display cutouts, and reachable touch controls."""
from run import *
from responsive import sizing
from lan import launch
cases=[(393,659,0,34,0),(390,844,48,34,0),(320,454,0,0,0),(375,610,0,0,0),(844,302,0,21,47),(812,307,0,21,44),(932,348,0,21,59),(667,277,0,0,0),(568,258,0,0,0),(896,414,0,21,44),(390,664,0,34,0)]
def measure(p,sel):
 return p.evaluate("""(sel)=>{
  const bad=[],arr=[],s=window.insets
  for(const elem of document.querySelectorAll(sel)){
     const a=elem.getBoundingClientRect()
     if(!a.width||!a.height)continue
     const name=elem.dataset.drive||elem.dataset.do||elem.id||elem.className
     const el=document.elementFromPoint(a.left+a.width/2,a.top+a.height/2)
     if(a.top<s.top-1||a.left<s.left-1||a.right>innerWidth-s.right+1||a.bottom>innerHeight-s.bottom+1)bad.push([name,'inset',a.left|0,a.top|0])
     if(!elem.contains(el))bad.push([name,'covered',el?.className])
     for(const [n,b] of arr)if(a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1)bad.push([name,n,'overlap'])
     arr.push([name,a])
  }
  return bad
 }""",sel)
def apply(p,c):
 w,h,t,b,x=c
 p.set_viewport_size(dict(width=w,height=h))
 p.evaluate(r"""([top,bottom,left])=>{
   const data=window.insets={top,bottom,left,right:left}
   for(const el of document.querySelectorAll('#uprightCSS,#wideCSS')){
     el.originalCSS??=el.textContent
     el.textContent=el.originalCSS.replace(/env\(safe-area-inset-(\w+)[^)]*\)/g,(_,side)=>data[side]+'px')
   }
 }""",[t,b,x])
 p.wait_for_timeout(360)
def check(p):
 p.evaluate("()=>{testGame.action('raceSetup');testGame.draft.track=4;testGame.action('apply')}")
 errors=[]
 for j,c in enumerate(cases):
    apply(p,c)
    issue=measure(p,'#home button[data-do]:not(.swatch)')
    if issue:errors.append(('home',j,issue))
    if j in [1,2,4,6,8]:snap(p,'notchHome'+str(j))
    p.evaluate("testGame.action('raceSetup')")
    p.wait_for_timeout(320)
    overflow=sizing(p)
    if overflow:errors.append(('setup',j,overflow))
    if j in [2,4,6,8]:snap(p,'notchSetup'+str(j))
    p.evaluate("testGame.action('close')")
    p.wait_for_timeout(120)
 print('Lobby',errors,flush=True)
 p.evaluate("""async()=>{const g=testGame;await g.start();g.phase='still';g.race.p.s=197;g.race.time=4;g.race.p.v=74;g.hud.frame(.045,'race',0);g.view.frame(0)}""")
 p.wait_for_timeout(620)
 for manual in [False,True]:
    p.evaluate("""x=>{const g=testGame;g.race.auto=!x;g.hud.attach(g.race);g.hud.frame(.04,'race',0)}""",manual)
    for j,c in enumerate(cases):
        apply(p,c)
        issues=measure(p,'#hud button[data-drive],#hud button[data-do]')
        if j in [1,2,4,6,8] or issues:snap(p,'notchRace'+str(j)+'_'+str(int(manual)))
        if issues:errors.append(('race',j,manual,issues))
 print('Issues',errors,flush=True)
 assert not errors,errors
if __name__=='__main__':
 with launch() as urls,sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True)
    p=new(b,True,390,844,urls[1]+'#lite')
    check(p)
    b.close()

