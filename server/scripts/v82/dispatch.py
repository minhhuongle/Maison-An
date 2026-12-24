from bench import *
from rig import compileRig
def follow(pw,url):
 b=launch(pw);p=init(b,url,968,590,video=True)
 p.goto(url+'after.html')
 try:
  for name,at in [('tea',3.8),('await',10.5),('cabin',13.7),('arrival',19.5)]:
   p.wait_for_function('window.elapsed>'+str(at),timeout=100000)
   p.screenshot(path=ev/(tag+'-dispatch-'+name+'.jpg'),quality=93)
  p.wait_for_function('window.elapsed>22.8',timeout=90000)
 finally:
  rows=p.evaluate('window.samples')
  print(len(rows or []),p.errors,flush=True)
  dump('dispatch',dict(samples=rows,errors=p.errors))
  finish(p,'dispatch')
  b.close()
 assert not p.errors and len(set(r[5] for r in rows))==8
compileRig('dispatch')
with_site(follow)
