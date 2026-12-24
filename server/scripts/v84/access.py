"""Walk through the staff lift to the GM seat and check camera state at the door and desk."""
from audit import hook,a,g,ev
def access(pw,url):
 a.tag='access'
 b=a.launch(pw);p=a.init(b,url,1280,800);p.add_init_script(hook)
 result={}
 def observe(name):
  before=p.evaluate('pose()');g(p);p.wait_for_selector('[data-return]');p.wait_for_timeout(1000);a.shot(p,name)
  inside=p.evaluate('pose()');g(p);p.wait_for_timeout(800)
  after=p.evaluate('pose()');result[name]=[before,inside,after]
  a.dump('checks',result)
  assert before['actor']==inside['actor']==after['actor']
 try:
  a.openhotel(p,url);a.profile(p,'management','10:20')
  a.lobby(p,'management')
  a.btn(p,'Sơ đồ tầng');p.locator('.ma-map button').filter(has_text='Đầu đọc thẻ').first.click()
  p.wait_for_selector('[data-use=staff-reader]');a.click(p,'[data-use=staff-reader]')
  p.wait_for_selector('[data-stage=cabin]')
  g(p);p.wait_for_timeout(125);result['cabinG']=p.locator('[data-return]').count()
  assert not result['cabinG']
  p.locator('.sim-stage canvas').focus();p.keyboard.press('2')
  p.wait_for_selector('.sim-stage[data-floor="6"][data-staff-lift=IDLE]',timeout=65000)
  a.btn(p,'Điểm tương tác');a.click(p,'[data-target=mg-entry]');p.wait_for_timeout(5600)
  if not p.evaluate('world.meetingDoor.open'):
   p.locator('.sim-stage canvas').focus();p.keyboard.press('e');p.wait_for_timeout(1300)
  p.wait_for_function('world.meetingDoor.open');a.btn(p,'Tạm dừng');observe('door')
  a.btn(p,'Tiếp tục');a.btn(p,'Điểm tương tác');a.click(p,'[data-target=mg-desk]');p.wait_for_timeout(5700)
  if p.locator('[data-exit]').count():a.click(p,'[data-exit]')
  p.wait_for_function('world.seated&&!world.get().surface')
  a.btn(p,'Tạm dừng');observe('chair')
  result['seat']=p.evaluate("world.seated");assert result['seat']
 finally:
  result.update(errors=p.errors,api=p.calls);a.dump('checks',result);print(list(result),p.errors,p.calls)
  b.close()
if __name__=='__main__':a.with_site(access)
