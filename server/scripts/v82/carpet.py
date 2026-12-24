from bench import *
from rig import compileRig
import bench,shutil
def path(pw,url):
 b=launch(pw);p=init(b,url,960,618,video=True)
 p.goto(url+'after.html')
 try:
  p.wait_for_function('window.t>10.4',timeout=135000)
 finally:
  samples=p.evaluate('window.samples')
  stuck=[a for a in samples if 2<a[0]<5.7 and a[3]==0]
  out=dict(errors=p.errors,samples=samples,stopped=len(stuck),end=samples[-1][:6] if samples else None)
  print(p.errors,len(stuck),out['end'],flush=True)
  dump('carpet',out)
  finish(p,'carpet');b.close()
 assert not p.errors and len(stuck)>3 and out['end'][1]>2.65
compileRig('carpet')
shutil.copytree(base/'client/public/models',bench.out/'models',dirs_exist_ok=True)
with_site(path)
