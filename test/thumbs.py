from run import *
import io,base64
from PIL import ImageDraw,ImageEnhance
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True)
    page=new(b,False,1280,720)
    picks=[[12,89,147,290,457,545,1128,1262,1640],[23,221,286,478,674,1174,1495,1690,2234],[33,123,184,356,482,542,649,1060,1894],[16,407,622,856,1310,1612,1760,2440,2950],[4,13,41,210,286,352,465,1354,3073],[1,17,109,198,733,961,1051,1552,2314],[7,49,117,426,801,900,1610,2037,2554],[8,68,181,643,938,1167,1776,2139,2563],[16,78,174,690,833,987,1380,2371,3045]]
    grid=Image.new('RGB',(960,180*len(picks)*3))
    for i,opts in enumerate(picks):
      if len(sys.argv)>1 and i not in [int(q) for q in sys.argv[1:]]:continue
      page.evaluate("""async zone=>{
         const g=window.g=testGame
         if(g.view)g.toLobby()
         await g.action('raceSetup');g.draft.track=zone;g.draft.mode=1
         await g.action('apply');await g.start();g.phase='still'
         let c=document.createElement('canvas')
         c.width=1280;c.height=720
         let ctx=c.getContext('2d')
         const v=g.view
         window.shot=(d)=>{
            let a=v.race.road.at(d),b=v.race.road.at(d+37)
            v.race.p.s=d;v.clock=d/87+5;v.frame(0)
            let camera=v.cam
            camera.fov=52
            camera.position.set(a.p[0]-a.right[0]*1.46,a.p[1]+1.91,a.p[2]-a.right[2]*1.46)
            camera.lookAt(b.p[0],b.p[1]+2,b.p[2])
            camera.updateMatrixWorld(true);camera.updateProjectionMatrix()
            v.world.cull(camera)
            v.pipe.draw(v.world,camera)
            ctx.drawImage(g.pipe.r.domElement,0,0,c.width,c.height)
            return c.toDataURL('image/png')
         }
         }""",i)
      for j,d in enumerate(opts):
         data=page.evaluate("d=>shot(d)",d)
         im=Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB')
         im=ImageEnhance.Brightness(im).enhance(1.11)
         im=ImageEnhance.Color(im).enhance(1.11)
         im=im.resize((640,360),Image.Resampling.LANCZOS)
         im.save('test/thumb%d_%s.webp'%(i,d),quality=91)
         grid.paste(im.resize((320,180)),((j%3)*320,(3*i+(j//3))*180))
    grid.save('test/thumbs.jpg',quality=89)
    b.close()
