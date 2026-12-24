"""Concurrent guests, interruption at POS, another dataset, negative and corrected rows."""
from guest import bench,clock,ev
import json,zipfile
def test(pw,url):
 b=bench.launch(pw);ctx=b.new_context(viewport={'width':1190,'height':768},accept_downloads=True)
 requests=[];errors=[];log={}
 ctx.add_init_script(clock)
 def guard(rt):
  r=rt.request
  if r.url.startswith(url) and '/api/' not in r.url:rt.continue_()
  else:requests.append(r.method+' '+r.url[:65]);rt.abort()
 ctx.route('**/*',guard)
 def new():
  page=ctx.new_page();page.set_default_timeout(40000)
  page.on('pageerror',lambda e:errors.append(str(e)[:190]))
  bench.openhotel(page,url);return page
 def click(s):p.locator(s).first.click()
 def btn(t):p.locator('.ma-sale button,.ma-files button').filter(has_text=t).first.click()
 def mode(role):
  bench.btn(p,'Chế độ trải nghiệm');click('[data-mode-choice='+role+']')
 def enter():
  mode('guest')
  bench.btn(p,'Điểm tương tác');click('[data-target=doors]');click('[data-choice=enter]')
  p.wait_for_selector('[data-stage=lobby]');bench.btn(p,'Điểm tương tác');click('[data-target=desk]')
  p.wait_for_selector('.ma-sale fieldset')
 def got(name):return p.evaluate('n=>inspectStore(n)',name)
 def check_code(code):
  click('[data-choice=reserved]');p.locator('.ma-sale form input').fill(code);btn('Tra cứu')
 def snap(name):
  bench.center(p);p.screenshot(path=ev/(name+'.jpg'),quality=85)
 try:
  p=new();enter();check_code('XX')
  p.wait_for_selector('.ma-sale [role=alert]');click('[aria-label="Quay lại"]')
  click('[data-choice=walk-in]')
  one=p
  p=new();enter();click('[data-choice=walk-in]')
  two=p
  p=one;p.bring_to_front();click('[data-room-id="301"]')
  two.wait_for_selector('[data-room-id="301"]',state='detached')
  log['roomConflict']=not two.locator('[data-room-id="301"]').count()
  two.close()
  click('[data-method=qr]');click('[data-pay]');p.wait_for_selector('.ma-sale img')
  click('.ma-wait summary');btn('+5 phút');p.wait_for_selector('[data-pay]')
  click('[data-method=card]');click('[data-pay]');btn('Thử lỗi')
  assert not any(r.get('method') for r in got('books')[0]['rows'])
  btn('Trả đủ');click('[data-method=card]');click('[data-pay]');btn('Mất xác nhận')
  p.wait_for_selector('text=Kiểm tra kết quả giao dịch cũ')
  p.reload(wait_until='domcontentloaded');p.wait_for_selector('.sim-stage canvas[data-draw-calls]');bench.center(p)
  enter();check_code('AN-0001');btn('Kiểm tra kết quả giao dịch cũ')
  p.wait_for_selector('[data-issue]');snap('13-paid-on-reload')
  click('[data-issue]');click('[data-shop]')
  p.locator('[data-product]').select_option('cake')
  click('[data-post]');click('[data-serve]');p.wait_for_selector('[data-serve]',state='detached')
  click('[aria-label="Đóng sổ"]')
  mode('management')
  p.locator('[name=player]').fill('Hương')
  p.locator('[name=honorific]').select_option('Chị');click('[data-profile] button')
  bench.btn(p,'Tạm dừng')
  def desktop():
   p.locator('.sim-stage canvas').focus();p.keyboard.press('Tab');click('[data-app=bi]')
  desktop();btn('Xem từng chứng từ')
  def revise(kind,amount):
   rows=got('books')[0]['rows']
   r=next(x for x in rows if x['kind']==kind)
   target=p.locator('[data-proof='+r['id']+']')
   target.locator('summary').click()
   target.locator('input[type=number]').fill(str(amount))
   target.locator('input[placeholder="Lý do"]').fill('Kiểm tra điều chỉnh theo phiếu')
   target.locator('button').click()
   p.wait_for_function('n=>document.querySelectorAll("[data-proof]").length>n',arg=len(rows))
  revise('sale',10000);revise('deposit',20000)
  # Check the actual financial view before the automatic report.
  log['desktop']={n:p.locator('[data-stat="'+n+'"] strong').first.inner_text() for n in ['Tổng doanh thu','Thu ròng','Hoàn tiền']}
  assert list(log['desktop'].values())==['85.000 đ','1.980.000 đ','20.000 đ']
  click('[data-exit]');bench.btn(p,'Tiếp tục')
  for i in [2,3,1]:
   p.locator('.ma-hud button').filter(has_text=str(i)+'×').first.click()
   p.wait_for_timeout(2200)
  slider=p.locator('[aria-label="Giờ khách sạn"]');slider.focus();p.keyboard.press('End')
  for _ in range(130):
   if len([a for a in got('mail') if a['state']=='ready'])==2:break
   p.wait_for_timeout(250)
  assert len(got('files'))==2
  bench.btn(p,'Tạm dừng');desktop()
  with p.expect_download() as dl:click('[data-word="17:00"]')
  with zipfile.ZipFile(dl.value.path()) as z:
   text=z.read('word/document.xml').decode()
   assert all(x in text for x in ['85.000','1.980.000','20.000','10.000','95.000'])
   log['changedWord']=True
  assert not requests and not errors
  first=got('books')[0]
  log['scope']=first['id'][-8:]
  click('[data-app=settings]');click('[data-new-session]');click('[data-confirm-reset]')
  p.locator('[name=player]').fill('Anh')
  p.locator('[name=honorific]').select_option('Anh')
  click('[data-profile] button')
  bench.btn(p,'Tạm dừng');desktop()
  p.wait_for_selector('[data-stat="Tổng doanh thu"]')
  assert p.locator('[data-stat="Tổng doanh thu"] strong').first.inner_text()=='0 đ'
  assert not p.locator('[data-attachment]').count()
  books=got('books')
  assert len(books)==2 and any(z['id']==first['id'] and z['rows']==first['rows'] for z in books)
  log['isolatedSessions']=len(books)
  print('PASS',log,flush=True)
 except Exception:
  snap('variant-debug');print(p.locator('.sim-stage').inner_text()[:980],flush=True);raise
 finally:
  log.update(requests=requests,errors=errors)
  (ev/'variants.json').write_text(json.dumps(log,ensure_ascii=False,indent=1),encoding='utf8')
  ctx.close();b.close()
if __name__=='__main__':bench.with_site(test)
