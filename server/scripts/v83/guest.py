"""Playwright on the built static SPA, one isolated Edge profile. No PMS or fixture injection."""
import sys, time, json, zipfile, hashlib, re, traceback
from pathlib import Path
from xml.etree import ElementTree as ET
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'v82'))
import bench
ev=bench.base.parent/'docs/maison-an-v8.3/evidence'
ev.mkdir(parents=True,exist_ok=True)
clock="""Date.now=()=>Date.parse('2026-12-19T06:59:00Z');
window.inspectStore=async name=>new Promise((resolve,reject)=>{
 const req=indexedDB.open('maison-an-stage-v83');
 req.onsuccess=()=>{
 const db=req.result;
 try {
 const tx=db.transaction(name), g=tx.objectStore(name).getAll();
 g.onsuccess=()=>resolve(name==='files'?g.result.map(b=>[b.size,b.type]):g.result);
 tx.oncomplete=()=>db.close();
 }catch(e){reject(e.message)}
 };
});"""
def main(pw,url,film=False):
 import tempfile
 opt=dict(record_video_dir=tempfile.gettempdir(),record_video_size={"width":1366,"height":820}) if film else {}
 b=bench.launch(pw)
 context=b.new_context(viewport=dict(width=1366,height=820),accept_downloads=True,**opt,reduced_motion='reduce')
 p=context.new_page();p.set_default_timeout(13000);p.add_init_script(clock)
 calls=[];errors=[];log={}
 def guard(rt):
  r=rt.request
  if r.url.startswith(url) and '/api/' not in r.url:rt.continue_()
  else:calls.append([r.method,r.url.split('?')[0][:85]]);rt.abort()
 p.route('**/*',guard)
 p.on('pageerror',lambda e:errors.append(str(e)[:190]))
 p.on('console',lambda msg:print('console',msg.text[:170],flush=True) if msg.type=='error' else None)
 def snap(label):
  if film and label!="debug":return
  bench.center(p);p.wait_for_timeout(250);p.screenshot(path=ev/(label+'.jpg'),quality=91)
  print(label,flush=True)
 def click(sel):p.locator(sel).first.click()
 def button(txt):p.locator('.ma-sale button,.ma-files button').filter(has_text=txt).first.click()
 def go(target):
  bench.btn(p,'Điểm tương tác');click('[data-target="'+target+'"]')
 def mode(name):
  bench.btn(p,'Chế độ trải nghiệm');click('[data-mode-choice='+name+']')
 def guest():
  mode('guest');go('doors');click('[data-choice=enter]')
  p.wait_for_selector('.sim-stage[data-stage=lobby]');go('desk')
  p.wait_for_selector('.ma-sale fieldset',timeout=40000)
 def store(k):return p.evaluate('n=>window.inspectStore(n)',k)
 def book():return store('books')[0]
 def wait(t):
  det=p.locator('.ma-wait')
  if det.get_attribute('open')==None:click('.ma-wait summary')
  p.locator('.ma-wait input').fill(t);click('[data-wait]')
  p.wait_for_function("t=>document.querySelector('.ma-sale header strong')?.textContent.includes(t)&&!document.querySelector('.ma-sale fieldset').disabled",arg=t,timeout=45000)
  if det.get_attribute('open')!=None:click('.ma-wait summary')
  print('at',t,flush=True)
 def payment(method,tender=None,shot=None):
  click('[data-method='+method+']');click('[data-pay]')
  if tender:p.locator('[aria-label="Tiền khách đưa"]').fill(str(tender))
  if method=='qr':p.wait_for_selector('.ma-sale img')
  if shot:snap(shot)
  click('[data-confirm]');p.wait_for_selector('[data-confirm]',state='detached')
 def item(name):
  click('[data-shop]');p.locator('[data-product]').select_option(name)
  click('[data-post]');click('[data-serve]');p.wait_for_selector('[data-serve]',state='detached')
  click('[aria-label="Quay lại"]')
 def close():
  click('[aria-label="Đóng sổ"]')
 def desktop(first):
  mode('management')
  if first:
   p.locator('[name=player]').fill('Hương');p.locator('[name=honorific]').select_option('Chị')
   click('[data-profile] button')
  p.wait_for_selector('[data-observe]')
  bench.btn(p,'Tạm dừng')
  p.locator('.sim-stage canvas').focus();p.keyboard.press('Tab');click('[data-app=bi]')
 def leave():
  click('[data-exit]');bench.btn(p,'Tiếp tục')
 def ready(n):
  for _ in range(150):
   if sum(a['state']=='ready' for a in store('mail'))==n:break
   p.wait_for_timeout(200)
  assert sum(a['state']=='ready' for a in store('mail'))==n
  docs=store('mail');files=store('files')
  print('checking',n,files,flush=True)
  assert len(files)==n and all(size>1000 for size,_ in files)
  assert len(set(x['id'] for x in docs))==n
  log['stored-'+str(n)]=[[x['name'],x['size'],x['read']] for x in docs]
  print('verified',n,'attachments',flush=True)
 try:
  p.set_default_timeout(60000);bench.openhotel(p,url);p.set_default_timeout(18000)
  guest();snap('01-desk');click('[data-choice=walk-in]')
  p.locator('.ma-sale input[type=date]').nth(1).fill('2026-12-21')
  click('[data-room-id="405"]');payment('cash',3500000,'02-deposit');click('[data-issue]')
  p.wait_for_selector('[data-shop]')
  assert p.locator('.sim-stage').get_attribute('data-keycard')=='true'
  wait('14:30');item('minibar');wait('16:00');item('tea');wait('19:00');item('cocktail');snap('03-folio')
  wait('13:40');ready(2);close();desktop(True)
  snap('04-approval');click('[data-approve-move]');p.wait_for_selector('[data-approve-move]',state='detached');leave();guest()
  button('Đồng ý đổi');button('Nhận trà hỗ trợ')
  wait('14:10');close();desktop(False);click('[data-clean="405"]');click('[data-clean="405"]');leave();guest()
  if film:
   wait('16:59');close();mode('management');bench.btn(p,'Tạm dừng')
   bench.lobby(p,'management')
   bench.btn(p,'Sơ đồ tầng');p.locator('.ma-map button').filter(has_text='Đầu đọc thẻ').first.click()
   p.wait_for_selector('[data-use=staff-reader]',timeout=45000);click('[data-use=staff-reader]')
   p.wait_for_selector('[data-stage=cabin]',timeout=45000);p.locator('.sim-stage canvas').focus();p.keyboard.press('2')
   p.wait_for_selector('.sim-stage[data-floor="6"][data-staff-lift=IDLE]',timeout=50000)
   print('Executive',flush=True)
   go('mg-entry');p.wait_for_timeout(5600)
   if p.locator('.sim-stage').get_attribute('data-executive-door')!='true':
    p.locator('.sim-stage canvas').focus();p.keyboard.press('e');p.wait_for_timeout(1300)
   if p.locator('.sim-stage').get_attribute('data-executive-door')=='true':
    go('mg-desk');p.wait_for_timeout(5700)
   if p.locator('[data-exit]').count():click('[data-exit]')
   bench.btn(p,'Tiếp tục')
   p.wait_for_function("()=>document.querySelector('.ma-hud time').innerText>='17:00'")
   bench.btn(p,'Tạm dừng');ready(3)
   print('17:00, seat',p.locator('.sim-stage').get_attribute('data-executive-seat'),flush=True)
   bench.center(p)
   start=time.monotonic()
   def at(sec):p.wait_for_timeout(max(1,int((start+sec-time.monotonic())*1000)))
   at(2)
   if p.locator('.sim-stage').get_attribute('data-executive-seat')=='true':
    go('mg-desk')
   else:
    p.locator('.sim-stage canvas').focus();p.keyboard.press('Tab');click('[data-app=bi]')
   p.wait_for_selector('[data-app=mail]')
   at(5);click('[data-app=mail]')
   section=p.locator('[data-attachment]').first
   at(8);section.get_by_text('Xem báo cáo',exact=True).click()
   at(9);section.locator('.ma-analysis').scroll_into_view_if_needed()
   at(13);section.get_by_text('Xem chứng từ',exact=True).click()
   at(14);proof=section.locator('[data-proof]').filter(has_text='thu thẻ 405').first
   proof.scroll_into_view_if_needed();proof.locator('summary').click()
   at(19);section.locator('[data-handover] summary').click()
   at(22);section.locator('[data-defer]').first.click()
   assert p.evaluate("JSON.parse(localStorage['maisonan.simulation.free.v3']).followUps?.length") == 1
   at(24);section.locator('[data-defer]').first.hover()
   at(26)
   print('scene captured',flush=True)
   return
  wait('10:15');ready(4);click('[data-checkout]');click('[data-inspect]');click('[data-accept]')
  payment('qr',shot='05-qr');click('[data-close]')
  if not p.locator('[data-invoice]').count():click('[data-history=F0001]')
  snap('06-invoice')
  with p.expect_download() as dl:click('[data-invoice]')
  dl.value.save_as(ev/'invoice.txt')
  wait('14:00');click('[aria-label="Quay lại"]') if not p.locator('[data-choice=walk-in]').count() else None
  click('[data-choice=walk-in]');click('[data-room-id="303"]');payment('card');click('[data-issue]')
  # A separate day visitor has their own sessionStorage and shares the same hotel and IndexedDB.
  wait('16:00');close()
  p2=context.new_page();p2.add_init_script(clock);p2.route('**/*',guard);p2.set_default_timeout(60000)
  main_page=p;p=p2;bench.openhotel(p,url);guest()
  click('[data-choice=day]');click('[data-service-choice=tea]');click('[data-slot="16:00"]')
  payment('cash',450000);click('[data-redeem]');p.wait_for_selector('[data-choice=service-lift]')
  assert p.locator('.sim-stage').get_attribute('data-keycard')=='false'
  snap('07-day');p.close();p=main_page
  go('desk');wait('16:59');wait('17:01');ready(5)
  firstBytes=p.evaluate("""async()=>{const db=await new Promise(ok=>{const r=indexedDB.open('maison-an-stage-v83');r.onsuccess=()=>ok(r.result)});
   const list=await new Promise(ok=>{const g=db.transaction('files').objectStore('files').getAll();g.onsuccess=()=>ok(g.result)});
   db.close();return [...new Uint8Array(await list[4].arrayBuffer())]}""")
  wait('19:30');item('cocktail');wait('23:58');wait('00:00');ready(6)
  assert all(not a['read'] for a in store('mail')[-2:])
  log['journal']=[[x['id'],x['at'],x['kind'],x['amount'],x['folio']] for x in book()['rows']]
  close();desktop(False)
  snap('08-desktop');click('[data-app=mail]');snap('09-mail')
  for idx,at in enumerate(['17:00','23:59']):
   section=p.locator('[data-attachment]').filter(has=p.locator('[data-word="'+at+'"]')).first
   section.get_by_text('Xem báo cáo',exact=True).click()
   summary=section.locator('.ma-analysis')
   result={k:int(re.sub('[^0-9-]','',summary.locator('[data-stat="'+k+'"] strong').inner_text())) for k in ['Tổng doanh thu','Thu ròng','Khách còn nợ','Khách ứng dư','Sai lệch']}
   log[at]=result
   print(at,result,flush=True)
   summary.scroll_into_view_if_needed();snap('10-stats-'+str(idx))
   with p.expect_download() as dl:section.locator('[data-word]').click()
   name=dl.value.suggested_filename
   assert name=='Maison_An_Aurelia_Grand_Saigon_2026-12-21_'+at.replace(':','')+'_v01.docx',name
   target=ev/name;dl.value.save_as(target)
   assert target.stat().st_size==store('mail')[-2+idx]['size']
   if idx==0:
    assert target.read_bytes()==bytes(firstBytes)
    log['immutableAcrossMidnight']=True
   log[name]=hashlib.sha256(target.read_bytes()).hexdigest()
   with zipfile.ZipFile(target) as z:
    assert not z.testzip() and all('vba' not in k.lower() for k in z.namelist())
    for k in z.namelist():
     ET.fromstring(z.read(k));assert b'TargetMode="External"' not in z.read(k)
    xml=' '.join(ET.fromstring(z.read('word/document.xml')).itertext())
    assert all(x in xml for x in ['Hương','2026-12-21','5.300.000','3.850.000','1.000.000','450.000',at])
    assert all(x in xml for x in (['2.700.000','2.250.000','1.250.000','4,17%','83.333'] if idx else ['Còn ca tối']))
   assert list(result.values())==([2700000,5300000,1250000,0,0] if idx else [450000,5300000,0,1000000,0])
  assert not errors and not calls,(errors,calls)
  print('PASS',flush=True)
 except Exception:
  traceback.print_exc();snap('debug')
  print('errors',errors,'calls',calls,flush=True)
  print(p.locator('.sim-stage').inner_text()[:1100],flush=True)
  try:print(store('mail')[-1:],book()['now'],flush=True)
  except Exception:pass
  raise
 finally:
  log.update(errors=errors,network=calls)
  if not film:(ev/'browser.json').write_text(json.dumps(log,ensure_ascii=False,indent=1),encoding='utf8')
  video=p.video
  context.close();b.close()
  if film and video and not sys.exc_info()[0]:
   import imageio_ffmpeg,subprocess
   subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-v','error','-y','-sseof','-25','-i',str(video.path()),'-vf','fps=25','-pix_fmt','yuv420p','-c:v','libx264','-preset','veryfast','-threads','2','-movflags','+faststart',str(ev/'P4-09.mp4')],check=True)
   print('Saved P4-09.mp4',flush=True)
if __name__=='__main__':bench.with_site(lambda pw,url:main(pw,url,'--film' in sys.argv))
