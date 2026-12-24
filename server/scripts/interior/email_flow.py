"""Send mail to an isolated localhost receiver only. Never read a user's settings."""
from verify import bench
from pathlib import Path
import json,subprocess,email,email.policy,zipfile,io

bench.tag='email'
# The benchmark's fixed UUID intentionally collides across unrelated drafts.
bench.seed=bench.seed.split('\n',1)[1]

def check(browser,url,path=None):
 p=bench.init(browser,url,1280,810)
 failures=[]
 p.on('console',lambda m:failures.append(m.text[:170]) if m.type=='error' else None)
 try:
  bench.openhotel(p,url)
  bench.profile(p,'management','16:59')
  bench.btn(p,'Ra lệnh')
  field=p.locator('[aria-label="Nội dung lệnh"]')
  dialog=p.locator('dialog.ma-email')
  def command(text):
   field.fill(text)
   field.press('Enter')
   dialog.wait_for()
   assert dialog.locator('input[type=email]').input_value()=='qa@example.invalid'
  def close():
   dialog.locator('[aria-label="Đóng email"]').click()
  def confirm():
   button=dialog.locator('.ma-send')
   assert button.is_disabled()
   dialog.locator('input[type="checkbox"]').check()
   button.click()
  command('Nhắc tôi qua email qa@example.invalid sau 30 phút kiểm tra phòng 305')
  assert dialog.locator('[type=datetime-local]').input_value()
  if path:
   bench.shot(p,'reminder')
   confirm()
   dialog.get_by_text('Đã lên lịch',exact=False).first.wait_for()
   dialog.locator('summary').click()
   dialog.get_by_text('Hủy lịch',exact=True).click()
   dialog.locator('[role=status]').get_by_text('Đã hủy lịch.',exact=True).wait_for()
   close()
   p.wait_for_timeout(3900)
   command('Gửi báo cáo qua email qa@example.invalid')
   options=dialog.locator('select option')
   print('report choices',options.all_text_contents(),flush=True)
   assert options.count()>1
   dialog.locator('select').select_option(index=1)
   dialog.locator('button').filter(has_text='Tải để xem').wait_for()
   assert 'Tổng doanh thu' in dialog.locator('textarea').input_value()
   bench.shot(p,'report')
   confirm()
   dialog.locator('[role=status]').filter(has_text='Máy chủ thư đã nhận').wait_for()
   bench.shot(p,'accepted')
   mail=email.message_from_bytes((path/'2.eml').read_bytes(),policy=email.policy.default)
   assert str(mail['To'])=='qa@example.invalid'
   assert 'Tổng doanh thu' in mail.get_body().get_content()
   files=list(mail.iter_attachments())
   assert len(files)==1 and files[0].get_filename().endswith('.docx')
   with zipfile.ZipFile(io.BytesIO(files[0].get_payload(decode=True))) as doc:
    assert 'word/document.xml' in doc.namelist()
   assert not (path/'3.eml').exists()
   print('Word attachment and SMTP delivery OK')
  else:
   dialog.get_by_text('Mở bản soạn email',exact=True).wait_for()
   with p.expect_download() as event:dialog.get_by_text('Tải lịch nhắc',exact=False).click()
   data=event.value.path().read_text('utf-8')
   assert 'BEGIN:VALARM' in data and '305' in data
   bench.shot(p,'calendar')
   print('No SMTP: draft and calendar OK')
  close()
  assert not p.calls and not p.errors and not failures
 except Exception:
  bench.shot(p,'failure')
  print(dialog.inner_text() if dialog.count() else p.locator('.sim-stage').inner_text()[:370],p.errors,failures)
  raise
 finally:p.context.close()

if __name__=='__main__':
 server=subprocess.Popen(['node','client/scripts/verify-local-mail.mjs','--browser'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,encoding='utf8')
 try:
  args=json.loads(server.stdout.readline())
  with bench.sync_playwright() as pw:
   browser=bench.launch(pw)
   check(browser,args['url'],Path(args['folder']))
   browser.close()
 finally:
  server.communicate('stop\n',timeout=10)
 def offline(pw,url):
  browser=bench.launch(pw)
  check(browser,url)
  browser.close()
 with bench.sync_playwright() as pw:offline(pw,'http://127.0.0.1:14677/')
