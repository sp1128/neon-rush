from run import *
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    p=new(b,True,844,390)
    p.add_script_tag(path='test/sight.js')
    total=0;blocked=0
    for track in (sys.argv[1:] or range(6)):
       o=p.evaluate('n=>sight(n)',int(track))
       total+=o['rays'];blocked+=o['blocked']
       Path('build/sight'+str(track)+'.json').write_text(json.dumps(o))
       print(track,o['count'],'triangles,',o['rays'],'rays,',o['blocked'],'intersections',o['samples'][:3],flush=True)
       assert o['nans']==0
    print('Tested',total,'sight lines,',blocked,'obstructed',flush=True)
    b.close()
    assert blocked==0

