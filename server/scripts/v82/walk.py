from bench import *
def walk(pw,url):
 b=launch(pw);p=init(b,url,video=True);openhotel(p,url);profile(p,'management','09:02')
 click(p,'[data-observe]');p.locator('[aria-label="Phòng ban"]').select_option('7');center(p)
 p.locator('.sim-stage canvas').hover();p.mouse.wheel(0,-320)
 shot(p,'office')
 for _ in range(55):
  m=p.evaluate("""()=>JSON.parse(localStorage['maisonan.simulation.free.v3']).minute%1440""")
  if m>=560:break
  p.wait_for_timeout(1000)
 shot(p,'seat')
 dump('walk',{'at':m,'errors':p.errors,'calls':p.calls})
 finish(p,'walk');b.close()
with_site(walk)
