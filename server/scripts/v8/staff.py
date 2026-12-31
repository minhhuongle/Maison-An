"""Run after npm run build:showcase and starting the static preview on loopback port 14677."""
from pathlib import Path
import time,json,sys
base=Path(__file__).resolve().parents[3]
ev=base.parent/'docs/maison-an-v8/evidence'
video=base/'.audit-demo/v8-video'
video.mkdir(exist_ok=True,parents=True)

from playwright.sync_api import sync_playwright
ev.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='msedge',headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 context=b.new_context(record_video_dir=video,record_video_size={'width':1024,'height':576},viewport={'width':1366,'height':768},reduced_motion="reduce")
 p=context.new_page()
 p.set_default_timeout(85000)
 calls=[];errors=[];dialogs=[]
 p.route("**/*",lambda x:x.continue_() if x.request.url.startswith(('http://127.0.0.1:14677/','http://127.0.0.1:14602/','http://127.0.0.1:4788/')) else x.abort())
 p.on('request',lambda req:calls.append(req.url) if '/api/' in req.url or ':4788/' in req.url else None)
 p.on('pageerror',lambda e:errors.append(str(e)[:150]))
 
 p.on('pageerror',lambda e:print('pageerror',str(e)[:100]))
 p.on("dialog",lambda a:(dialogs.append(a.type),a.dismiss()))
 p.goto('http://127.0.0.1:14677/#trai-nghiem-3d',wait_until='domcontentloaded')
 def shot(code):
  p.wait_for_timeout(800)
  p.screenshot(path=str(ev/(code+'-after.jpg')),quality=75)
 def click(s):p.locator(s).first.click()
 try:p.wait_for_selector('.sim-stage canvas')
 except Exception:
  print('ERROR',errors,p.locator('body').inner_text()[:220])
  raise
 p.locator('.sim-stage').evaluate('(e)=>e.scrollIntoView({block:"center",behavior:"instant"})')

 l=p.locator
 click('[aria-label="Đồ họa"]');click('[data-quality=low]')
 shot('P01')
 click('[aria-label="Chế độ trải nghiệm"]');click('[data-mode-choice="management"]')
 l('[name=player]').fill('Bối');l('[name=honorific]').select_option('Chị');l('.lx-welcome input[type=time]').fill('13:29');click('[data-profile] button')
 p.wait_for_selector('.ma-hud')
 shot('P09')
 click('[aria-label="Điểm tương tác"]');click('[data-target=doors]');click('[data-use=doors]')
 p.wait_for_selector('.sim-stage[data-stage=lobby]',timeout=60000)
 p.wait_for_timeout(3500)
 shot('P05')
 print('lobby reached',flush=True)
 if '--idle' in sys.argv:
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
  p.screenshot(path=ev/'idle.jpg')
  data=p.evaluate("JSON.parse(localStorage.getItem('maisonan.simulation.free.v3')).shift")
  print('elapsed',elapsed,'events',len(data['journal']),'stays',data['stays'],flush=True)
  (ev/'idle.json').write_text(json.dumps(dict(seconds=elapsed,performance=perf,**data),ensure_ascii=False,indent=2),encoding='utf-8')
  assert len(data['journal'])>=10 and data['stays'][0]['status'] in ('occupied','waiting')
  print(errors,calls)
 click('[aria-label="Sơ đồ tầng"]')
 shot('P07')
 l('.ma-map button').filter(has_text='Đầu đọc thẻ').first.click()
 p.wait_for_selector('[data-use=staff-reader]',timeout=75000)
 shot('P04')
 click('[data-use=staff-reader]')
 p.wait_for_selector('.sim-stage[data-stage=cabin]',timeout=45000)
 shot('P03')
 print('cabin reached',flush=True)
 p.locator('.sim-stage canvas').focus()
 p.keyboard.press('p')
 click('[aria-label="Danh bạ"]')
 click('[aria-label="Gọi Phạm Hoài Chi"]')
 p.wait_for_selector('.ma-call[data-state=active]')
 assert l('.ma-call footer').evaluate('(e)=>e.scrollWidth<=e.clientWidth+1')
 shot('P08')
 click('[aria-label="Bật mic"]')
 p.wait_for_timeout(1200)
 click('[aria-label="Nhập chữ"]')
 l('.ma-call input').fill('Tổng kết quý vừa rồi')
 l('.ma-call input').press('Enter')
 p.wait_for_timeout(1800)
 print(l('.ma-call').inner_text()[:170],flush=True)
 assert l('.ma-call[data-state=active]').count()
 click('[aria-label="Kết thúc"]')
 click('[aria-label="Cất điện thoại"]')
 for w,hg in [(1366,768),(390,844),(768,1024)]:
  p.set_viewport_size({'width':w,'height':hg});p.wait_for_timeout(800)
  assert p.evaluate("()=>[...document.querySelectorAll('.ma-hud,.sim-tools,.pa-mini')].every(e=>e.getBoundingClientRect().top>=document.querySelector('.sim-stage canvas').getBoundingClientRect().bottom-1)")
  shot('dock-'+str(w))
 print('dialogs errors calls',dialogs,errors,len(calls))
 assert not errors and not dialogs and not calls
 clip=p.video
 context.close()
 clip.save_as(ev/'staff-tour.webm')
 b.close()
