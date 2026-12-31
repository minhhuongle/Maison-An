"""Edge with an isolated profile and the current dist-showcase, public UI only."""
from pathlib import Path
import time,json,sys,threading
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[3]
ev=base.parent/'docs/maison-an-v8.1/evidence'
dist=base/'client/dist-showcase'
if not (dist/'index.html').is_file():
 raise RuntimeError('Chạy npm run build:showcase trước.')
class Static(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
video=base/'.audit-demo/v81-video'
short='--smoke' in sys.argv
mobile='--mobile' in sys.argv
lift='--lift' in sys.argv
lunch='--lunch' in sys.argv
code='break' if lunch else 'lift' if lift else 'mobile' if mobile else 'smoke' if short else 'final'
if (ev/(code+'.webm')).exists():
 ev=ev/('rerun-'+str(time.time_ns()))
video.mkdir(exist_ok=True,parents=True)
ev.mkdir(exist_ok=True,parents=True)
with ThreadingHTTPServer(('127.0.0.1',0),partial(Static,directory=str(dist))) as web, sync_playwright() as pw:
 threading.Thread(target=web.serve_forever,daemon=True).start()
 origin='http://127.0.0.1:'+str(web.server_port)+'/'
 b=pw.chromium.launch(channel='msedge',headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 size={'width':390,'height':844} if mobile else {'width':1366,'height':768}
 capture=size if mobile else {'width':1024,'height':576}
 ctx=b.new_context(record_video_dir=video,record_video_size=capture,viewport=size,has_touch=mobile)
 p=ctx.new_page()
 p.set_default_timeout(45000)
 calls=[];errors=[];checks=[];start=time.monotonic()
 p.route("**/*",lambda x:x.continue_() if x.request.url.startswith(origin) else x.abort())
 p.on('request',lambda req:calls.append("PMS" if '/api/' in req.url else "bridge") if '/api/' in req.url or ':4788/' in req.url else None)
 p.on('pageerror',lambda e:errors.append(str(e)[:150]))
 p.on("dialog",lambda a:a.dismiss())
 l=p.locator
 def shot(tag):
  p.wait_for_timeout(450)
  p.screenshot(path=str(ev/(code+'-'+tag+'.jpg')),quality=83,timeout=18000)
 def click(s):l(s).first.click()
 def center():l('.sim-stage').evaluate('(e)=>e.scrollIntoView({block:"center",behavior:"instant"})')
 def state():
  return p.evaluate("""()=>{const x=JSON.parse(localStorage.getItem('maisonan.simulation.free.v3')); const w=x.shift.work;
    return {at:x.minute, clock:x.minute%1440, meetings:x.meetings.length,
      jobs:w.tasks.length, closed:w.tasks.filter(j=>j.delivered).length,
      progress:w.tasks.reduce((n,j)=>n+j.progress,0),events:x.shift.journal.length,
      steps:w.tasks.reduce((n,j)=>n+j.history.length,0), days:w.days.length,
      trips:w.trips.map(t=>[t.id,t.actor,t.step,t.fraction,t.finished,t.reason]),
      cart:w.trips.filter(t=>t.id.endsWith('/linen')).map(t=>({id:t.id,step:t.step,from:t.stops[t.step],to:t.stops[t.step+1],
        fraction:t.fraction,waiting:t.waiting,boarding:t.boardingAt,exit:t.clearedAt,arrived:t.arrived,finished:t.finished,reason:t.reason})),
      phase:document.querySelector('.sim-stage')?.dataset.staffLift,
      view:document.querySelector('.oa-status')?.innerText}}""")
 def mark(tag,pic=True):
  a=state();a['seconds']=round(time.monotonic()-start,2);a['tag']=tag
  checks.append(a);print(tag,a['clock'],a['jobs'],a['closed'],a['days'],flush=True)
  if pic:shot(tag)
  return a
 def room(i):
  l('[aria-label="Phòng ban"]').select_option(str(i));center()
 def seek(m):
  clock=l('[aria-label="Giờ khách sạn"]')
  el=clock.element_handle()
  old=state()['clock']
  if old>m or m==1440:
   clock.press('End');p.wait_for_timeout(350)
   if m==1440:return
  # Drive the native range input through its input, change and release events.
  el.evaluate("""(e,m)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,m);
    e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));
    e.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));}""",m)
  p.wait_for_timeout(400)
  assert m<=state()['clock']<=m+5,(m,state()['clock'])
 try:
  p.goto(origin+'#trai-nghiem-3d',wait_until='domcontentloaded')
  p.wait_for_selector('.sim-stage canvas');center()
  click('[aria-label="Đồ họa"]');click('[data-quality=low]')
  click('[aria-label="Chế độ trải nghiệm"]');click('[data-mode-choice="management"]')
  l('[name=player]').fill('Bối');l('[name=honorific]').select_option('Chị');l('.lx-welcome input[type=time]').fill('08:00' if lift else '08:55')
  click('[data-profile] button')
  p.wait_for_selector('[data-observe]')
  start=time.monotonic()
  if lift:
   click('[aria-label="Tạm dừng"]')
   click('[aria-label="Điểm tương tác"]');click('[data-target=doors]');click('[data-use=doors]')
   p.wait_for_selector('.sim-stage[data-stage=lobby]',timeout=80000)
   p.wait_for_timeout(3500)
   click('[aria-label="Sơ đồ tầng"]')
   l('.ma-map button').filter(has_text='Đầu đọc thẻ').first.click()
   p.wait_for_selector('[data-use=staff-reader]',timeout=90000)
   click('[data-use=staff-reader]')
   p.wait_for_selector('.sim-stage[data-stage=cabin]',timeout=60000)
   click('[aria-label="Tiếp tục"]');seek(590)
   held=mark('waiting')['cart'][0]
   assert held['waiting']>10 and held['boarding'] is None and held['reason']=='Chờ thang nội bộ'
   l('.sim-stage canvas').focus();p.keyboard.press('2')
   p.wait_for_selector('.sim-stage[data-floor="6"][data-staff-lift=IDLE]',timeout=75000)
   click('[data-observe]')
  elif mobile:l('[data-observe]').tap()
  else:p.keyboard.press('g')
  p.wait_for_selector('[data-return]');center()
  p.wait_for_selector('.sim-stage canvas[data-projection="OrthographicCamera"]')
  mark('G',not lift)
  p.evaluate('''()=>{let prev=0;window.timings=[];const run=t=>{if(prev&&t-prev<2000&&window.timings.length<20000)window.timings.push(t-prev);prev=t;requestAnimationFrame(run)};requestAnimationFrame(run)}''')
  if lift:
   follow=l('[aria-label="Theo người"]')
   follow.select_option('A38')
   mark('track',False)
   l('.oa-floors').get_by_role('button',name='T3',exact=True).click()
   mark('away',False);follow.select_option('A38')
   mark('back')
   seen=set()
   for i in range(120):
    data=state();cart=data['cart'][0]
    if data['clock'] not in seen:
     seen.add(data['clock']);mark('cart-'+str(data['clock']),cart['step'] in (5,7))
    if cart['finished'] is not None:break
    p.wait_for_timeout(540)
   assert cart['id']==held['id'] and cart['boarding']<cart['exit']<cart['arrived']<cart['finished']
   assert all(x['finished'] is None or x['arrived'] is not None for a in checks for x in a['cart'])
   steps=[x['step']+x['fraction'] for a in checks for x in a['cart']]
   assert steps==sorted(steps)
   mark('handoff')
   click('[data-return]');p.wait_for_selector('.sim-stage canvas[data-projection="PerspectiveCamera"]')
   assert not calls and not errors
  else:
   room(7);mark('marketing')
  if lunch:
   def watch_until(target):
    p.wait_for_function("m=>JSON.parse(localStorage.getItem('maisonan.simulation.free.v3')).minute%1440>=m",arg=target)
   seek(718);watch_until(719);mark('before')
   watch_until(721);pause=mark('out')
   watch_until(728);rest=mark('rest')
   l('.oa-floors').get_by_role('button',name='T1',exact=True).click()
   mark('lobby')
   room(7);seek(801);watch_until(805);back=mark('back')
   watch_until(809);mark('return')
   watch_until(811);resume=mark('resume')
   assert pause['progress']==rest['progress']==back['progress']<resume['progress']
   assert not calls and not errors
  elif not lift and (short or mobile):
   seek(555);mark('P10-0915')
   click('[data-watch-map]');mark('map');click('.oa-close')
   click('[data-return]')
   p.wait_for_selector('.sim-stage canvas[data-projection="PerspectiveCamera"]')
   p.wait_for_timeout(1200);center();mark('pov')
   for i in range(10):
    click('[data-observe]')
    p.wait_for_selector('.sim-stage canvas[data-projection="OrthographicCamera"]')
    click('[data-return]')
    p.wait_for_selector('.sim-stage canvas[data-projection="PerspectiveCamera"]')
   mark('cycles',False)
   assert not calls and not errors
  elif not lift:
   idx=0;observed=False
   while time.monotonic()-start<302:
    a=state();m=a['clock']
    if m>=540 and not idx:
     mark('assign');idx=1
    if m>=545 and a['trips'] and not observed:
     l('[aria-label="Theo việc"]').select_option(a['trips'][0][0].split('/')[0]);observed=True;mark('linen')
    if m>=580 and idx<10:
     room(idx-1);mark('office-'+str(idx));idx+=1
     p.wait_for_timeout(6500)
    elif idx>=10 and idx<16:
     name=['T1','T2','T3','T4','T5','RF'][idx-10]
     l('.oa-floors').get_by_role('button',name=name,exact=True).click()
     mark(name);idx+=1;p.wait_for_timeout(2300)
    elif idx==16:
     room(7);idx=17
    else:
     mark('sample-'+str(m),False)
     p.wait_for_timeout(2900)
   a=mark('five-minutes')
   assert not a['meetings'] and a['seconds']>=300 and a['jobs']==36
   click('[data-return]')
   p.wait_for_selector('.sim-stage canvas[data-projection="PerspectiveCamera"]')
   mark('return')
   click('[data-observe]');room(7)
   for minute in (719,720,809,810,840,1005,1019,1020,1021):
    if state()['clock']<=minute:seek(minute)
    mark('mark-'+str(minute))
   click('.oa-options button:last-child');mark('day1');click('.oa-close')
   seek(1416);mark('P10-2336')
   seek(1440);mark('midnight')
   seek(539);mark('day2-0859')
   seek(555);mark('day2-0915')
   seek(1020);mark('day2-1700')
   click('.oa-options button:last-child')
   select=l('[aria-label="Kỳ báo cáo"]')
   select.select_option(index=1);mark('day2')
   data=p.evaluate("""()=>{const s=JSON.parse(localStorage.getItem('maisonan.simulation.free.v3')).shift;return {work:s.work,journal:s.journal}}""")
   (ev/'final-two-days.json').write_text(json.dumps(data,ensure_ascii=False,indent=1),encoding='utf8')
   assert len(data['work']['days'])==2
   assert not calls and not errors
 except Exception:
  print('failure',errors[:3],flush=True)
  try:shot('error')
  except Exception:pass
  raise
 finally:
  try:
   info=p.evaluate('''()=>{const a=(window.timings||[]).sort((a,b)=>a-b),n=a.length,canvas=document.querySelector('.sim-stage canvas');return {n,p50:a[Math.floor(n*.5)],p95:a[Math.floor(n*.95)],p99:a[Math.floor(n*.99)],heap:performance.memory?.usedJSHeapSize,draws:canvas?.dataset.drawCalls,triangles:canvas?.dataset.triangles}}''')
   (ev/(code+'-frames.json')).write_text(json.dumps(info),encoding='utf8')
  except Exception:pass
  (ev/(code+'.json')).write_text(json.dumps(dict(checks=checks,requests=calls,errors=errors),ensure_ascii=False,indent=1),encoding='utf8')
  # Retire the WebGL render loop before waiting for the video encoder to flush.
  v=p.video
  if not p.is_closed():p.goto('about:blank',timeout=30000)
  ctx.close();v.save_as(str(ev/(code+'.webm')));b.close();web.shutdown()
