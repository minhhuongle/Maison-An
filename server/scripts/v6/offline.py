from playwright.sync_api import sync_playwright
from pathlib import Path
import time
root=Path(__file__).resolve().parents[4]
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge',headless=True,args=['--disable-background-networking'])
 for mode in ['blocked','malformed','disabled']:
  page=b.new_page(viewport={'width':390 if mode=='blocked' else 1366,'height':844 if mode=='blocked' else 768},reduced_motion='reduce' if mode=='malformed' else 'no-preference')
  def intercept(route):
   u=route.request.url
   if not u.startswith('http://localhost:') or 'aurelia-grand-entry-' in u and mode=='blocked':return route.abort()
   if '/api/aurelia/catalog' in u:
    if mode=='blocked':return route.abort()
    if mode=='malformed':return route.fulfill(status=200,json={},headers={'Access-Control-Allow-Origin':'http://localhost:15602','Access-Control-Allow-Credentials':'true'})
    if mode=='restored':return route.continue_()
    original=route.fetch()
    return route.fulfill(response=original,json={**original.json(),'registrationAvailable':False})
   return route.continue_()
  page.route('**/*',intercept)
  page.goto('http://localhost:15602/aurelia-saigon',wait_until='domcontentloaded',timeout=60000)
  l=page.locator
  page.wait_for_timeout(1000)
  l('[data-cinematic-intro=hotel]').wait_for(state='detached',timeout=11000)
  l('#top [data-open=register]').click(timeout=18000)
  retry=l('dialog[open] [data-retry-registration],dialog[open] [data-open=retry-catalog]')
  retry.first.wait_for(timeout=14000)
  assert not l('[data-form=register],.otp-form,.profile-menu summary').count()
  print('PASS',mode,'retry offered, no registration or false session',flush=True)
  if mode=='blocked':
   mode='restored'
   retry.first.click()
   l('[data-form=register]').wait_for()
   assert not l('[data-cinematic-intro=hotel]').count()
   print('PASS asset failure, connection restored, no replay')
  page.close()
 b.close()
