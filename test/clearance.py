from run import *
if __name__=='__main__':
   with sync_playwright() as pw:
      b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
      p=new(b,False,820,480)
      p.add_script_tag(path='test/clearance.js')
      for i in sys.argv[1:] or range(9):
         result=p.evaluate('i=>clearance(i)',int(i))
         Path('test/inspection'+str(i)+'.json').write_text(json.dumps(result,indent=2))
         print('zone',i,result['seen'],'points',result['nan'],'invalid',len(result['issues']),'observations',result['issues'][:2],flush=True)
         assert not result['nan']
         assert not result['issues'],result['issues'][:4]
      b.close()
