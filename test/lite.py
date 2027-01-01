from run import *
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,channel='chrome')
 p=new(b,False,1366,768,BASE+'#lite')
 p.wait_for_timeout(1230)
 snap(p,'lobbyLite')
 press(p,'start')
 p.wait_for_function("testGame.phase==='count'")
 p.evaluate("()=>{testGame.phase='still';testGame.hud.raceCount.hidden=true}")
 p.wait_for_timeout(450)
 cases=[(88,0,0,0),(265,0,.36,1),(1033,0,0,0),(1063,7,.1,0),(1086,7,.47,1),(1150,0,0,0)]
 output=Image.new('RGB',(1180,330*3))
 for i,params in enumerate(cases):
    p.evaluate("""([d,t,slip,boost])=>{
       let g=testGame,r=g.race
       r.p.s=d;r.p.x=t;r.p.v=65;r.p.slip=slip;r.p.boost=boost
       r.time=11.77
       for(let a of r.bots)a.s=d+14+a.id*7
       g.view.frame(0)
       g.hud.frame(.1,'race')
    }""",params)
    assert p.evaluate("raceScreen.rect(testGame.hud.turnHint).height < raceScreen.height*.14")
    snap(p,'lites'+str(i))
    img=Image.open('test/lites%d.jpg'%i)
    img.thumbnail((590,330))
    output.paste(img,((i%2)*590,i//2*330))
 output.save('test/lites.jpg',quality=92)
 b.close()
