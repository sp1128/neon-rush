from run import *
from responsive import sizing,shapes
from PIL import ImageDraw
def check(b):
    for dev in (True,False):
       p=new(b,dev,390 if dev else 1440,844 if dev else 810)
       press(p,'raceSetup')
       assert p.locator('.route-link').is_visible()
       for n in range(6):
          p.locator('[data-do=course][data-idx="%d"]'%n).click()
          press(p,'route',270)
          assert p.locator('svg.route-map').count()==1
          assert p.locator('svg.height-graph').count()==1
          for j in range(3):
             p.locator('[data-do=previewStage][data-idx="%d"]'%j).click()
             assert p.evaluate("testGame.previewStage")==j
          p.wait_for_timeout(230)
          assert 'undefined' not in p.locator('#card').inner_text()
          snap(p,'route%d%s'%(n,'m' if dev else 'd'))
          if n==5:
            for w,h in shapes:
               p.set_viewport_size(dict(width=w,height=h));p.wait_for_timeout(96)
               overflow=sizing(p)
               assert not overflow,(w,h,overflow)
               if (w,h) in [(568,320),(320,568),(844,390),(1024,768)]:
                  snap(p,'routecheck%d'%w)
          if n!=5:
             p.keyboard.press('Escape')
             assert p.evaluate("testGame.modal==='setup'")
       press(p,'tryStage')
       p.wait_for_function("testGame.phase==='count'")
       assert p.evaluate("testGame.race.road.index===5&&testGame.race.lesson.name==='海底三折'")
       p.keyboard.press('p')
       press(p,'home')
       assert '海底三折' in p.locator('#courseDetails').inner_text()
       print('Map and shortcuts OK',dev)
       p.close()
if __name__=='__main__':
   with sync_playwright() as pw:
      b=pw.chromium.launch(channel='chrome',headless=True)
      check(b);b.close()

