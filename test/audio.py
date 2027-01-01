from run import *
def monitor(p):
    p.evaluate("""()=>{
     let a=testGame.audio,c=a.ctx
     window.volume=(bus)=>{
       let taps=c.createAnalyser();taps.fftSize=4096
       bus.connect(taps)
       let data=new Float32Array(taps.fftSize)
       return ()=>{
         taps.getFloatTimeDomainData(data)
         let rms=Math.sqrt(data.reduce((s,a)=>s+a*a,0)/data.length)
         let db=20*Math.log10(Math.max(1e-9,rms)),peak=20*Math.log10(Math.max(1e-9,...data.map(Math.abs)))
         return [Math.round(db*10)/10,Math.round(peak*10)/10]
       }
     }
     let m=volume(a.master),s=volume(a.score.channel),d=volume(a.drive)
     window.levels=()=>[testGame.phase,a.ctx.state,a.score.playing,a.score.zone,a.score.i,m(),s(),d()]
    }""")
def stats(p):
    # Sample across two beats, including the rests between transient hits.
    res=p.evaluate("""async()=>{
       const rows=[]
       for(let i=0;i<22;i++){
          rows.push(levels())
          await new Promise(done=>setTimeout(done,45))
       }
       const res=rows.at(-1)
       for(let j of [5,6,7]){
          const avg=rows.reduce((s,a)=>s+10**(a[j][0]/10),0)/rows.length
          res[j]=[Math.round(100*Math.log10(avg))/10,Math.max(...rows.map(a=>a[j][1]))]
       }
       return res
    }""")
    print(res,flush=True)
    return res
if __name__=='__main__':
 with sync_playwright() as pw:
   b=pw.chromium.launch(channel='chrome',headless=True)
   p=new(b,False,1080,628)
   press(p,'start')
   race(p)
   monitor(p)
   p.wait_for_timeout(660)
   one=stats(p)
   assert one[2] and one[4]>3 and one[6][0]>-45 and one[7][0]>-45
   p.keyboard.press('Shift')
   p.wait_for_timeout(710)
   stats(p)
   p.keyboard.press('p');p.wait_for_timeout(760)
   q=stats(p)
   assert q[5][0]<-70 and not q[2]
   press(p,'settings')
   p.locator('[data-key=music]').click()
   press(p,'close');press(p,'resume');race(p)
   p.wait_for_timeout(790)
   q=stats(p)
   assert q[5][0]>-47 and q[6][0]<-67 and not q[2]
   p.keyboard.press('p')
   press(p,'settings');p.locator('[data-key=music]').click()
   press(p,'close');press(p,'resume');race(p)
   p.wait_for_timeout(790)
   q=stats(p)
   assert q[5][0]>-47 and q[6][0]>-47 and q[2]
   p.keyboard.press('p')
   press(p,'home',800)
   q=stats(p)
   assert q[5][0]<-70 and not q[2]
   for j in (1,2):
     press(p,'raceSetup')
     p.locator('[data-do=course][data-idx="'+str(j)+'"]').click()
     press(p,'apply')
     press(p,'start');race(p);p.wait_for_timeout(710)
     q=stats(p)
     assert q[3]==j and q[4]>3 and q[6][0]>-47
     p.keyboard.press('p');press(p,'home',600)
   press(p,'sound')
   press(p,'start');race(p);p.wait_for_timeout(530)
   q=stats(p)
   assert q[5][0]<-70 and not q[2]
   b.close()
   print('Audio OK')
