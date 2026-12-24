"""Follow a normal PA01 route, inspect work via Desktop and verify G in text input."""
from evidence import a,ev,init,g
import base64
def extra(pw,url):
 a.tag='visit'
 b=a.launch(pw);p=a.init(b,url,1366,820)
 p.add_init_script(init);p.set_default_timeout(30000)
 result={}
 def shot(k):
  a.shot(p,k);a.dump('checks',result)
 try:
  a.openhotel(p,url,'auto');a.profile(p,'management','09:05')
  a.lobby(p,'management');a.btn(p,'Sơ đồ tầng')
  q=p.locator('.ma-map input');q.fill('Marketin');q.press('g')
  result['input']=q.input_value()=='Marketing' and not p.locator('[data-return]').count()
  p.locator('.ma-map button').filter(has_text='Marketing').first.click()
  p.wait_for_function('Math.hypot(world.actor.at[0]-1.6,world.actor.at[1]+8.53)<.05',timeout=60000)
  result['arrival']=p.evaluate('pose()')
  shot('entrance');print(result,flush=True)
  a.btn(p,'Tạm dừng')
  for label,angle,pitch in [('left',1.5,0),('right',-1.5,0),('ceiling',0,.38),('supervisor',0,-.11)]:
   p.evaluate('([a,b])=>{world.actor.look=a;world.actor.pitch=b}',[angle,pitch]);shot(label)
  # Close-up from a collision-free point in the side aisle.
  p.evaluate('mark(2.61,-9.08,1.67,-.68)');shot('feet')
  under=p.evaluate("""()=>{const {camera,gl,scene}=three();const c=camera.clone();c.position.set(2.44,.59,-8.95);c.lookAt(3.53,.45,-9.17);gl.render(scene,c);
  const jpeg=gl.domElement.toDataURL('image/jpeg',.92).split(',')[1];gl.render(scene,camera);return jpeg;}""")
  (ev/'visit-footrest.jpg').write_bytes(base64.b64decode(under))
  p.locator('.sim-stage canvas').focus();p.keyboard.press('Tab')
  a.click(p,'[data-app=bi]')
  target=p.locator('.oa-report details').filter(has_text='Soạn hai bản').first
  target.locator('summary').first.click();shot('desktop')
  follow=target.locator('[data-follow-job]').first;key=follow.get_attribute('data-follow-job')
  follow.click();p.wait_for_selector('[data-return]')
  p.wait_for_timeout(1200);shot('follow')
  result['sameJob']=p.evaluate('world.get().observation?.job===workJob().id&&workJob().id')==key
  g(p);p.wait_for_timeout(550)
  g(p);p.wait_for_selector('[data-return]')
  result['floors']=[]
  for i in [6,3,5,0]:
   p.locator('[data-watch-floor="'+str(i)+'"]').evaluate('e=>e.click()');p.wait_for_timeout(1400)
   result['floors'].append(p.evaluate("()=>({tags:[...document.querySelectorAll('.oa-tag')].map(x=>x.textContent),floor:world.get().observation.floor})"))
   shot('level'+str(i))
  p.get_by_text('Toàn cảnh',exact=True).first.click();p.wait_for_timeout(1100);shot('full')
  g(p);p.wait_for_timeout(800)
  before=p.evaluate('logTask()');p.reload(wait_until='domcontentloaded')
  p.wait_for_selector('.sim-stage canvas[data-draw-calls]');a.center(p)
  a.btn(p,'Chế độ trải nghiệm');a.click(p,'[data-mode-choice=management]')
  p.wait_for_selector('[data-observe]');p.wait_for_function('world.work?.tasks.length>0')
  result['reload']=[before,p.evaluate('logTask()')]
  shot('reload')
 finally:
  result.update(errors=p.errors,calls=p.calls)
  print(result);a.dump('checks',result);b.close()
if __name__=='__main__':a.with_site(extra)
