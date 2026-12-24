"""Check the offline evidence viewer (no app server)."""
from bench import *
from urllib.parse import urlparse
doc=ev.parent
with sync_playwright() as pw:
 b=launch(pw)
 results=[]
 for w,h in [(1366,768),(390,844)]:
  p=b.new_page(viewport=dict(width=w,height=h),has_touch=w<400)
  err=[]
  p.on('pageerror',lambda e:err.append(str(e)[:140]))
  p.route('**/*',lambda r:r.continue_() if r.request.url.startswith('file:') else r.abort())
  p.goto((doc/'index.html').as_uri())
  p.wait_for_selector('#choices button')
  p.wait_for_function('document.querySelector("video").readyState>0')
  clips=p.locator('video').evaluate_all('es=>es.map(e=>e.src.split("/").pop())')
  assert all((ev/name).is_file() for name in clips)
  for x in p.locator('#choices button').all():
   x.click()
   p.wait_for_function("['old','new'].every(id=>{const a=document.getElementById(id);return a.complete&&a.naturalWidth>0})")
  p.locator('#choices button').first.click()
  p.locator('#split').focus()
  p.keyboard.press('ArrowRight')
  p.locator('#compare').scroll_into_view_if_needed()
  p.screenshot(path=ev/('viewer-'+str(w)+'.jpg'),quality=86)
  info=p.evaluate("""()=>({width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,clips:document.querySelectorAll('video').length,
    divider:document.querySelector('#split').value,duration:document.querySelector('video').duration})""")
  info['errors']=err
  results.append(info)
  print(info,flush=True)
  dump('viewer',results)
  assert not err and info['overflow']==0 and info['divider']=='51'
  p.close()
 b.close()
