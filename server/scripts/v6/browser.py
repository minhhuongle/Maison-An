from workbooks import *
from playwright.sync_api import sync_playwright,expect
import secrets,sys
os.chdir(pathlib.Path(__file__).resolve().parents[3])
base='http://localhost:15602'
out=pathlib.Path('../docs/maison-an-v7')
people=list(rows())
def test(driver):
 browser=driver.chromium.launch(channel='msedge',headless=True,args=['--disable-background-networking'])
 ctx=browser.new_context(viewport={'width':1366,'height':768})
 ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://localhost:') else r.abort())
 page=ctx.new_page();page.set_default_timeout(25000)
 page.on('pageerror',lambda e:print('pageerror',e.name))
 page.on('response',lambda r:print(r.status,r.url.split('/api/')[-1].split('?')[0],flush=True) if '/api/' in r.url and (r.status>=400 or '/aurelia/' in r.url) else None)
 l=page.locator
 def field(n,v):l('dialog[open] input[name='+n+']').fill(v)
 def click(n):l('#top [data-open='+n+']').click()
 def refresh(name):
  expect(l('.profile-menu summary')).to_contain_text(name,timeout=20000)
  page.reload();expect(l('.profile-menu summary')).to_contain_text(name,timeout=20000)
  l('.profile-menu summary').click();click('logout');l('#top [data-open=login]').wait_for()
 def login(r):
  click('login');field('email',r['email']);field('password',r['password']);l('[data-form=login] button[type=submit]').click()
  refresh(r['name'])
 if '--all-guests' in sys.argv:
  # No registration. Check the rendered profile in addition to the API assertions.
  page.goto(base+'/aurelia-saigon')
  l('[data-cinematic-intro=hotel]').wait_for(state='detached',timeout=20000)
  for customer in people[:15]:
   print('Testing',customer['ref'],flush=True)
   click('login');field('email',customer['email']);field('password',customer['password'])
   assert l('dialog[open] input[name=email]').input_value()==customer['email']
   assert l('dialog[open] input[name=password]').input_value()==customer['password']
   with page.expect_response(lambda r:r.url.endswith('/aurelia/login'),timeout=30000) as resp:
    l('[data-form=login] button[type=submit]').click()
   assert resp.value.ok
   menu=l('.profile-menu summary')
   expect(menu).to_contain_text(customer['name'],timeout=25000)
   page.reload();expect(menu).to_contain_text(customer['name'],timeout=25000)
   menu.click();click('profile')
   stats=l('dialog[open] .membership-stats strong')
   expect(stats).to_have_count(3,timeout=20000)
   assert stats.nth(0).inner_text().strip().casefold()==customer['tier'].casefold(),'tier'
   assert int(stats.nth(1).inner_text())==customer['visits'],'stays'
   assert int(''.join(c for c in stats.nth(2).inner_text() if c.isdigit()))==customer['spent'],'spending'
   page.keyboard.press('Escape')
   l('dialog[open]').wait_for(state='detached')
   if not l('#top [data-open=logout]').is_visible():menu.click()
   click('logout');l('#top [data-open=login]').wait_for()
   print('PASS',customer['ref'],'navbar reload tier stays spending logout',flush=True)
  browser.close()
  return
 if '--remaining' not in sys.argv:
  page.goto(base+'/aurelia-saigon')
  expect(l('[data-cinematic-intro=hotel]')).to_be_visible(timeout=10000)
  assert not l('[data-intro-skip]').count()
  page.wait_for_timeout(750)
  page.screenshot(path=out/'intro.jpg')
  l('[data-cinematic-intro=hotel]').wait_for(state='detached')
  print('Intro OK',flush=True)
  login(people[0]);print('Guest OK',flush=True)
  page.set_viewport_size({'width':390,'height':844})
  guest={'phone':'091'+str(1000000+secrets.randbelow(9000000)),'email':'try+'+secrets.token_hex(5)+'@gmail.com','name':'Khách kiểm thử','password':secrets.token_hex(10)+'Ab!'}
  click('register')
  for k,v in {**guest,'confirmPassword':guest['password']}.items():field(k,v)
  l('[data-form=register] button[type=submit]').click()
  boxes=l('.otp-fields input');expect(boxes).to_have_count(4)
  assert all(not el.input_value() for el in boxes.all())
  l('.otp-fields').screenshot(path=out/'otp-inputs.jpg')
  for x in '0000':page.keyboard.press(x)
  l('.otp-confirm').click();l('.otp-form [data-message]:visible').wait_for()
  for i,x in enumerate('1807'):boxes.nth(i).fill(x)
  l('.otp-confirm').click()
  expect(l('.profile-menu summary')).to_contain_text(guest['name'],timeout=20000)
  page.reload();l('.profile-menu summary').wait_for(state='attached')
  page.set_viewport_size({'width':1366,'height':768})
  refresh(guest['name']);login(guest)
  print('OTP + reload + logout + login OK',flush=True)
 for i in ([20,21] if "--remaining" in sys.argv else range(15,26)):
  ctx.clear_cookies()
  page.goto(base+'/login')
  l('[name=email]').fill(people[i]['email']);l('#auth-password').fill(people[i]['password']);l('[name=remember]').check()
  l('form button.maisonan-primary').click()
  l('aside').first.wait_for();page.reload();l('aside').first.wait_for()
  txt=l('aside').first.inner_text()
  print(people[i]['ref'],'PMS reload', 'accounts', 'Quản trị Tài khoản' in txt, 'front', 'Lễ tân' in txt,flush=True)
  assert ('Quản trị Tài khoản' in txt)==(i in (15,20))
  if i==24:assert 'Lễ tân' in txt
 browser.close()
with sync_playwright() as d:
 try:test(d)
 except Exception as e:
  import traceback
  print('FAIL',type(e).__name__,[s.lineno for s in traceback.extract_tb(e.__traceback__) if 'browser.py' in s.filename]);sys.exit(1)
