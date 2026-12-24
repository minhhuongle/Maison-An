from bench import *
from rig import compileRig
def play(pw,url):
 b=launch(pw)
 for rate in [1,3]:
  p=init(b,url,900,570,video=True)
  p.goto(url+'after.html#'+str(rate))
  try:
   p.wait_for_function('window.done',timeout=135000)
  finally:
   log=p.evaluate('window.log')
   print(rate,p.errors,log[-1:] if log else [],flush=True)
   label='boardroom'+str(rate)
   dump(label,{'rate':rate,'errors':p.errors,'samples':log})
   finish(p,label)
 b.close()
compileRig('meeting')
with_site(play)
