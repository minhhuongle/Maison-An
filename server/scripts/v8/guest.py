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
 def station(key):
  click('[aria-label="Điểm tương tác"]');click('[data-target="'+key+'"]')
 def stage(key,val):p.wait_for_selector('.sim-stage[data-'+key+'="'+val+'"]')
 def enter():
  click('[aria-label="Chế độ trải nghiệm"]')
  assert l('[data-mode-choice]').count()==2
  click('[data-mode-choice="guest"]')
  station('doors');click('[data-choice=enter]');stage('stage','lobby')
 enter()
 station('staff-reader')
 p.wait_for_selector('.sim-access-note')
 click('.sim-access-note button')
 station('desk');click('[data-choice="walk-in"]')
 click('[data-panel=reception] details summary')
 click('[data-room-id="404"]')
 assert '404' in l('.sim-key').inner_text()
 click('[data-choice=follow-bell]');station('lift-call');stage('lift','ready')
 p.wait_for_timeout(1200)
 rect=l('.sim-stage canvas').bounding_box()
 scale=rect['height']/(2*.64940759*1.27)
 p.mouse.click(rect['x']+rect['width']/2-.21*scale,rect['y']+rect['height']/2-.235*scale)
 stage('stage','corridor');stage('walking','false')
 shot('hall-404')
 click('[aria-label="Sơ đồ tầng"]');shot('map-404');click('[aria-label="Sơ đồ tầng"]')
 station('room-key-403');p.wait_for_selector('[data-panel=concierge]');stage('room-open','false')
 click('[aria-label="Đóng hội thoại"]')
 station('locker');stage('stage','suite')
 p.wait_for_timeout(1800);shot('inside-404')
 station('lift-call');stage('lift','ready')
 print('404 and 403 passed',flush=True)
 enter();station('desk');click('[data-choice=day]');click('[data-service-choice=tea]')
 click('[data-choice=issue-pass]')
 p.wait_for_selector('[data-panel=day-pass]');shot('tea-pass')
 assert not errors and not dialogs and not calls
 print('day pass, 0 api, no errors')
 clip=p.video;context.close();clip.save_as(ev/'walk-in.webm')
 b.close()
