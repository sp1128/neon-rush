from lan import *
from contextlib import ExitStack

def tap(sel):
    sel.evaluate('button=>button.click()')
def press(p,key):
    tap(p.locator('[data-do="'+key+'"]:visible').last)

def race_six(pw,urls):
    with ExitStack() as stack:
        ch=pw.chromium.launch(headless=True,channel='chrome',args=['--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
        stack.callback(ch.close)
        first=new(ch,False,1120,630,urls[0])
        p2=new(ch,True,393,852,urls[1])
        first.evaluate("testGame.action('settings')");first.locator('[data-key=motion]').evaluate("b=>b.click()");press(first,'close')
        players=[first,p2]
        for i in range(5):
           other=new(ch,False,535,318,urls[1]+'#lite')
           other.evaluate("testGame.action('settings')");other.locator('[data-key=motion]').evaluate("b=>b.click()");press(other,'close')
           players.append(other)
        standby=players.pop()
        errors=[]
        for j,p in enumerate(players):
           p.on('pageerror',lambda e:errors.append(e.message))
           for turn in range(j):press(p,'next')
           print('joining',j,p.evaluate('[document.hidden,testGame.phase]'),flush=True)
           tap(p.locator('[data-paint="'+str((j+3)%7)+'"]'))
           press(p,'join')
           wait(p,'testGame.link.people.length==='+str(j+1))
        print('six joined',link(first),flush=True)
        press(standby,'join')
        wait(standby,'!!testGame.link.error')
        assert '6' in link(standby)[5]
        print('room full OK',flush=True)
        press(p2,'ready')
        wait(first,'testGame.link.people[1].ready')
        press(first,'priorMap')
        print('map',link(first),link(p2),flush=True)
        wait(p2,'!testGame.link.people[1].ready && testGame.link.config.track===8')
        tap(first.locator('[data-do=roomLaps][data-idx="0"]'))
        if 'chain' in sys.argv:
           press(first,'roomSeries');press(first,'clearSeries')
           for track in (0,7):tap(first.locator('.track-list [data-do=course][data-idx="'+str(track)+'"]'))
           press(first,'precision');press(first,'apply')
           wait(p2,"testGame.link.config.series?.join()==='0,7'&&testGame.link.config.precision")
           assert first.evaluate("new Set(testGame.link.people.map(o=>o.type)).size===6")
        for p in players[1:]:press(p,'ready')
        wait(first,'testGame.link.people.slice(1).every(s=>s.ready)')
        snap(first,'sixroom');snap(p2,'sixroom2')
        press(first,'begin')
        wait(first,"testGame.phase==='count'",25000)
        print('six staged',flush=True)
        tap(standby.locator('#card [data-do=join]'))
        wait(standby,'!!testGame.link.error')
        assert '正在比赛' in link(standby)[5]
        print('match busy OK',flush=True)
        for p in players:
           wait(p,"testGame.phase==='race'")
        for j,p in enumerate(players):
           drive(p,[3,2,1][j%3])
        first.wait_for_timeout(1400)
        print('six racers',link(first),link(p2),flush=True)
        snap(first,'sixrace')
        snap(p2,'sixrace2')
        for p in players:
           wait(p,"testGame.modal==='scoreboard'&&testGame.link.final",192000)
           print('done',link(p)[2],link(p)[8],flush=True)
           assert p.evaluate("Math.abs(testGame.race.result.time-testGame.link.board.find(o=>o[0]===testGame.link.id)[1])<0.0001")
        assert len(link(first)[-1])==6
        if 'chain' in sys.argv:
           for _,t,_,legs in link(first)[-1]:assert t>0 and len(legs)==2 and abs(sum(legs)-t)<.000001
        for p in players[1:]:assert link(first)[-1]==link(p)[-1]
        snap(first,'sixdone');snap(p2,'sixdone2')
        for p in players:press(p,'again')
        wait(first,'testGame.link.people.every(o=>o.here)')
        press(first,'close')
        wait(p2,'testGame.link.people.length===5&&testGame.link.people[0].id===2')
        assert p2.locator('[data-do=begin]').is_visible()
        print('host migration OK',flush=True)
        for p in players[1:]:press(p,'close')
        tap(standby.locator('#card [data-do=join]'))
        wait(standby,'testGame.link.people.length===1')
        press(standby,'close')
        assert not errors,errors
        print('LAN SIX PASS',flush=True)
if __name__=='__main__':
    with launch() as urls,sync_playwright() as pw:race_six(pw,urls)
