from playwright.sync_api import sync_playwright
from PIL import Image,ImageFilter
from pathlib import Path
import base64,numpy as np,io
def decode(text):
    return Image.open(io.BytesIO(base64.b64decode(text.split(',')[1])))
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,channel='chrome',args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1536,'height':720})
    page.on('console',lambda m:print(m.type,m.text[:470],flush=True) if m.type in ['error','warning'] else None)
    page.on('pageerror',lambda e:print(e.stack or e))
    page.goto(Path('build/bake.html').resolve().as_uri())
    page.wait_for_function('window.ready',timeout=15000)
    import sys
    only_menu='--showroom' in sys.argv
    if not only_menu and '--cars' not in sys.argv:
        decode(page.evaluate('backdrop()')).save('assets/hangar.webp',quality=83,method=5)
        for j in range(9):
            decode(page.evaluate('backSky(%d)'%j)).convert('RGB').resize((1440,650),Image.Resampling.LANCZOS).save('assets/sky%d.webp'%j,quality=87)
    if '--skies' in sys.argv:
        browser.close();sys.exit(0)
    for kind,w,h,count,cols in [(1,384,192,8,4),(0,712,356,12,4)]:
        if only_menu and kind:continue
        sheet=Image.new('RGBA',(w*cols,h*2*(6*count//cols)))
        for model in range(6):
            for j in range(count):
                uv=[]
                for black in [1,0]:
                    img=decode(page.evaluate('capture(%d,%d,%d,%d)'%(model,j,kind,black)))
                    img=img.resize((w,h),Image.Resampling.LANCZOS)
                    uv.append(img)
                dark,light=uv
                x0,y0,x1,y1=dark.getchannel(3).point(lambda v:255 if v>126 else 0).getbbox()
                print(model,kind,j,(x0,y0,x1,y1),flush=True)
                if x0<2 or y0<2 or x1>w-2 or y1>h-2:
                    print('CHECK BORDER',model,kind,j,flush=True)
                arr=np.asarray(light).astype(float)-np.asarray(dark).astype(float)
                mask=np.uint8(np.clip((arr[:,:,0]*.3+arr[:,:,1]*.48+arr[:,:,2]*.22)*1.24,0,255))
                mask[mask<4]=0
                tint=Image.fromarray(mask).convert('RGB')
                xy=(w*(j%cols),h*2*((model*count+j)//cols))
                sheet.paste(dark,xy)
                sheet.paste(tint,(xy[0],xy[1]+h))
        if kind:
            for offset,file in [(0,'racers'),(1,'deploy')]:
                group=Image.new('RGBA',(w*cols,h*12))
                for model in range(6):
                    y=(model*2+offset)*h*2
                    group.paste(sheet.crop((0,y,w*cols,y+h*2)),(0,model*h*2))
                group.save('assets/'+file+'.webp',quality=86,method=5)
        else:
            for model in range(6):
                sheet.crop((0,model*2136,2848,(model+1)*2136)).save('assets/showroom%d.webp'%model,quality=86,method=5)
        sheet.resize((800,1200 if not kind else 600)).save('art/cars%d.png'%kind)
    browser.close()
