from bench import *
from rig import compileRig
def pose_check(pw,url):
 b=launch(pw)
 p=init(b,url,900,570,video=True)
 p.goto(url+'after.html')
 try:
  for i in range(12):
   p.wait_for_function('window.clock>'+str(i*2.35+1.48),timeout=12000)
   p.screenshot(path=ev/(tag+'-pose-'+str(i)+'.jpg'),quality=89)
  p.wait_for_function('window.clock>28')
 finally:
  samples=p.evaluate('window.samples')
  dump('poses',dict(samples=samples,errors=p.errors))
  print(len(samples),p.errors)
  finish(p,'poses');b.close()
compileRig('poses')
with_site(pose_check)
