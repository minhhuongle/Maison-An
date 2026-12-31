from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import json,time,secrets,sys
base=Path(__file__).resolve().parents[3]
out=base.parent/'docs/maison-an-v7/evidence'
def idle(p):
 p.goto('http://127.0.0.1:14677/#trai-nghiem-3d')
 l=p.locator
 l('.sim-stage canvas').wait_for(timeout=50000)
 l('.sim-stage').evaluate("n=>n.scrollIntoView({block:'center',behavior:'instant'})")
 def click(label):l('[aria-label="'+label+'"]').first.click(timeout=30000)
 click('Đồ họa');l('[data-quality=low]').click()
 click('Chế độ trải nghiệm');l('[data-mode-choice=management]').click()
 l('[name=player]').fill('Bối')
 assert l('.lx-welcome input[type=time]').input_value()=='08:55'
 l('.lx-welcome input[type=time]').fill('13:29')
 l('[data-profile] button').click()
 l('.ma-hud').wait_for()
 click('Điểm tương tác');l('[data-target=doors]').click()
 l('[data-use=doors]').click()
 p.wait_for_timeout(9000)
 print('IDLE',flush=True)
 p.evaluate("""() => {
    const frames=[];
    const heap=()=>performance.memory?.usedJSHeapSize;
    const startHeap=heap();
    let last, raf;
    function sample(t){ if(last!==undefined)frames.push(t-last);last=t;raf=requestAnimationFrame(sample) }
    window.endLobbyMeasure=()=>{
      cancelAnimationFrame(raf);
      frames.sort((a,b)=>a-b);
      return {samples:frames.length,medianMs:frames[Math.floor(frames.length/2)],p95Ms:frames[Math.floor(frames.length*.95)],startHeap,endHeap:heap()};
    };
    raf=requestAnimationFrame(sample);
 }""")
 start=time.monotonic()
 p.wait_for_timeout(182000)
 elapsed=time.monotonic()-start
 perf=p.evaluate('window.endLobbyMeasure()')
 print('rAF',perf)
 p.screenshot(path=out/'idle.jpg')
 data=p.evaluate("JSON.parse(localStorage.getItem('maisonan.simulation.free.v3')).shift")
 print('elapsed',elapsed,'events',len(data['journal']),'stays',data['stays'],flush=True)
 (out/'idle.json').write_text(json.dumps(dict(seconds=elapsed,performance=perf,**data),ensure_ascii=False,indent=2),encoding='utf-8')
 assert len(data['journal'])>=10 and data['stays'][0]['status'] in ('occupied','waiting')
 click('Sơ đồ tầng');p.screenshot(path=out/'map.jpg')
def auth(p):
 p.goto('http://localhost:15602/aurelia-saigon')
 l=p.locator
 l('[data-cinematic-intro=hotel]').wait_for(state='detached')
 p.add_style_tag(content='dialog input:not([type=search]),.otp-fields input,.otp-email,.otp-display strong,.profile-menu summary{color:transparent!important;text-shadow:none!important;caret-color:transparent!important;}')
 start=time.monotonic()
 l('#top [data-open=register]').click()
 form=l('[data-form=register]')
 form.wait_for()
 assert form.locator('[name]').count()==6
 phone='097'+str(secrets.randbelow(9000000)+1000000)
 password=secrets.token_hex(9)+'T!'
 for k,v in dict(name='Khách QA',email='try+'+secrets.token_hex(6)+'@gmail.com',phone=phone,password=password,confirmPassword=password).items():form.locator('[name='+k+']').fill(v)
 l('[data-reg-lang]').click()
 assert form.locator('[name=password]').input_value()==password
 assert form.locator('[name=phone]').input_value()==phone
 def select_region(iso):
  l('#reg-region').click()
  target=l('#region-list select')
  target.select_option(iso)
  if target.is_visible():target.press('Enter')
  assert form.locator('[name=country]').input_value()==iso
 field=form.locator('[name=phone]')
 valid_email=form.locator('[name=email]').input_value()
 field.fill('+14165550192')
 select_region('US')
 expect(l('#register-phone-error')).to_be_visible()
 select_region('CA')
 expect(l('#register-phone-error')).to_be_hidden()
 field.fill('+12025550192')
 select_region('US')
 expect(l('#register-phone-error')).to_be_hidden()
 form.locator('[name=email]').fill('test@invalid')
 form.locator('[type=submit]').click()
 expect(l('#register-email-error')).to_be_visible()
 form.locator('[name=email]').fill(valid_email)
 field.fill(phone)
 print('PASS region US vs CA, switched region, invalid domain, user data preserved')
 l('#reg-region').click()
 l('#region-list input').fill('viet nam')
 assert l('#region-list option').count()==1
 l('#region-list input').press('Enter')
 p.screenshot(path=out/'registration-en.jpg')
 l('[data-reg-lang]').click()
 form.locator('[name=phone]').fill('01001')
 form.locator('[type=submit]').click()
 expect(l('#register-phone-error')).to_be_visible()
 form.locator('[name=phone]').fill('+84'+phone[1:])
 p.screenshot(path=out/'registration-vi.jpg')
 form.locator('[type=submit]').click()
 digits=l('.otp-fields input')
 expect(digits).to_have_count(4,timeout=15000)
 assert not any(t.input_value() for t in digits.all())
 assert digits.first.evaluate("e=>e===document.activeElement")
 assert digits.first.evaluate("e=>getComputedStyle(e).color==='rgba(0, 0, 0, 0)'")
 assert l('.otp-display strong').evaluate("e=>getComputedStyle(e).color==='rgba(0, 0, 0, 0)'")
 p.screenshot(path=out/'registration-otp.jpg')
 digits.first.evaluate("""e=>{const data=new DataTransfer();data.setData('text/plain','1807');e.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true}))}""")
 expect(l('.otp-confirm')).to_be_enabled()
 digits.last.press('Enter')
 expect(l('.profile-menu summary')).to_contain_text('Khách QA',timeout=18000)
 print('PASS VI/EN, VN, validation, OTP paste, Enter, autologin seconds',round(time.monotonic()-start,1))
 p.screenshot(path=out/'registration-success.jpg')
 p.reload();expect(l('.profile-menu summary')).to_contain_text('Khách QA')
 print('PASS refresh')
with sync_playwright() as driver:
 b=driver.chromium.launch(channel='msedge',headless=True,args=['--enable-unsafe-swiftshader','--disable-background-networking'])
 job=sys.argv[1]
 size=dict(width=1366,height=768) if job=='idle' else dict(width=390,height=844)
 ctx=b.new_context(viewport=size,record_video_dir=base/'.audit-demo/v7',record_video_size=size,has_touch=job!='idle')
 ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(('http://127.0.0.1:','http://localhost:')) else r.abort())
 p=ctx.new_page()
 errors=[]
 p.on('pageerror',lambda e:errors.append(e.name))
 p.on('request',lambda r:errors.append('PMS request') if job=='idle' and '/api/' in r.url else None)
 try:
  (idle if job=='idle' else auth)(p)
  print('errors',errors)
  assert not errors
 except Exception:
  if job=='idle':p.screenshot(path=out/'idle-debug.jpg')
  raise
 finally:
  ctx.close()
 if job=='idle':p.video.save_as(out/'idle.webm')
 else:p.video.save_as(out/'registration-masked.webm')
 b.close()
