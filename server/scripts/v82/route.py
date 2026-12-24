from bench import *
from traceback import format_exc
def run(pw,url):
 b=launch(pw)
 p=init(b,url,1152,714,video=True)
 rows=[]
 def mark(name):
  center(p);p.wait_for_timeout(600)
  shot(p,name)
  rows.append([name,p.locator('.sim-stage').evaluate("e=>[e.dataset.floor,e.dataset.staffLift,e.dataset.camera,e.dataset.stage,e.dataset.walking,e.querySelector('[data-music]')?.dataset.music]")])
  print(rows[-1],flush=True)
 def transfer(target):
  p.wait_for_selector('[data-use=staff-reader]',timeout=90000)
  click(p,'[data-use=staff-reader]')
  p.wait_for_selector('.sim-stage[data-stage=cabin]',timeout=55000)
  p.wait_for_timeout(1700);canvas.focus();p.keyboard.press(str(target))
  level=[1,6,2,3,4,5][target-1]
  p.wait_for_selector('.sim-stage[data-floor="'+str(level)+'"][data-staff-lift=IDLE]',timeout=90000)
  mark('level'+str(target))
 try:
  openhotel(p,url);profile(p,'management','08:55')
  btn(p,'Tạm dừng');btn(p,'Bật nhạc nền');lobby(p,'management')
  canvas=p.locator('.sim-stage canvas')
  mark('lobby')
  btn(p,'Điểm tương tác')
  print(p.locator('[data-target]').evaluate_all('xs=>xs.map(e=>e.dataset.target)'),flush=True)
  if p.locator('[data-target=desk]').count():
   click(p,'[data-target=desk]')
  elif p.locator('[data-target=mg-lobby]').count():
   click(p,'[data-target=mg-lobby]')
  else:btn(p,'Điểm tương tác')
  p.wait_for_timeout(4100);mark('desk')
  canvas.focus();p.keyboard.press('Escape')
  box=canvas.bounding_box()
  x,y=box['x']+box['width']/2,box['y']+box['height']/2
  for i in range(2):
   p.mouse.move(x+224,y)
   p.mouse.down();p.mouse.move(x-224,y+32,steps=19);p.mouse.up()
  mark('reverse')
  btn(p,'Sơ đồ tầng');p.locator('.ma-map button').filter(has_text='Đầu đọc thẻ').first.click()
  for f in [2,3,4,5,6,1]:transfer(f)
 except Exception:print(format_exc()[-530:],flush=True);mark('interrupted')
 finally:
  dump('route',dict(steps=rows,calls=p.calls,errors=p.errors));finish(p,'route');b.close()
with_site(run)
