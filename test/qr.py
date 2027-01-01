from playwright.sync_api import sync_playwright
from pathlib import Path
import cv2,numpy as np
with sync_playwright() as p:
    b=p.chromium.launch(headless=True,channel='chrome')
    page=b.new_page(viewport={'width':1280,'height':800})
    page.goto(Path('test/qr.html').resolve().as_uri())
    url=page.locator('.address:visible').first.text_content()
    for w,h in [(1024,680),(1366,768),(800,600)]:
        page.set_viewport_size({'width':w,'height':h})
        for i,suffix in enumerate(['','#pass','#lite','#peak']):
            page.locator('[data-choice="%d"]'%i).first.click()
            assert page.locator('.address:visible').first.text_content()==url+suffix
            assert page.locator('.action').first.get_attribute('href')=='/play'+suffix
            raw=page.screenshot()
            image=cv2.imdecode(np.frombuffer(raw,dtype=np.uint8),1)
            if i==1:Path('test/qr%d.png'%w).write_bytes(raw)
            text,points,straight=cv2.QRCodeDetector().detectAndDecode(image)
            print(w,h,i,'QR code decoded',text==url+suffix)
            assert text==url+suffix
    b.close()
