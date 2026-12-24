"""Alternating repeat of the A02 lobby on a cold profile per sample. Run alone."""
from bench import *
import bench
results=[]
def one(pw,url):
 b=launch(pw)
 p=init(b,url)
 cold=openhotel(p,url)
 profile(p,'management')
 lobby(p,'management')
 p.wait_for_timeout(6500)
 d=run(p,60)
 d.update(role='management',cold=cold,calls=p.calls,errors=p.errors)
 assert not p.calls and not p.errors
 name='pair-'+side+str(i+1)
 dump(name,d)
 row=dict(side=side,run=i+1,cold=cold,**metrics(d))
 print(row,flush=True)
 results.append(row)
 dump('pairs',results)
 finish(p);b.close()
before=Path(tempfile.gettempdir())/'maison82'/'before'
after=base/'client/dist-showcase'
for i in range(3):
 for side in (['before','release'] if i!=1 else ['release','before']):
  bench.out=before if side=='before' else after
  with_site(one)
