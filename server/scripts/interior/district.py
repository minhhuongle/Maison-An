"""Check both sides of the river, roof coverage and street layout in Edge."""
from verify import bench,hook

bench.tag="district"
def test(pw,url):
 b=bench.launch(pw)
 p=bench.init(b,url,1366,860)
 p.add_init_script(hook)
 checks={}
 try:
  bench.openhotel(p,url,quality='low')
  bench.btn(p,'Ánh sáng');bench.click(p,'[data-light-choice="day"]')
  for name in ['rear','district','hotel','street']:
   bench.btn(p,'Flycam');bench.click(p,f'[data-flight="{name}"]')
   p.wait_for_selector('[data-land]')
   p.wait_for_timeout(1600)
   bench.shot(p,name)
   info=p.evaluate("""()=>{
     const {scene}=three(),get=n=>scene.getObjectByName(n);
     const wing=get('Staff roof and windows')?.getObjectByName('box');
     return {roof:wing?.count, slab:wing?.instanceMatrix.array.slice(0,16).join(','),
        streets:get('Riverside streets')?.getObjectByName('box')?.count,
        balconies:get('Christmas/balconies')?.uuid};
   }""")
   print(name,info)
   assert info['roof']>0 and info['streets']>0 and info['balconies']
   checks[name]=info
   bench.click(p,'[data-land]')
  assert not p.errors and not p.calls
 finally:
  bench.dump('results',dict(checks=checks,errors=p.errors,api=p.calls))
  p.context.close();b.close()

if __name__=='__main__':bench.with_site(test)
