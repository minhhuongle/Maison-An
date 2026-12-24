"""Exercise the front doors through real inputs. Read scene state only for assertions."""
from verify import bench,hook

bench.tag='threshold'

def test(pw,url):
 browser=bench.launch(pw)
 checks={}
 errors=[]
 for role in ['guest','management']:
  p=bench.init(browser,url,1280,810)
  p.add_init_script(hook)
  p.on('console',lambda msg:errors.append(msg.text[:240]) if msg.type=='error' else None)
  def snap(name):
   p.wait_for_timeout(1200)
   bench.shot(p,role+'-'+name)
   info=p.evaluate("""()=>{
     const {scene}=three(),s=world.get(),get=n=>scene.getObjectByName(n);
     return {stage:s.stage,returnStage:s.returnStage,at:world.actor.at,look:world.actor.look,
       panel:s.panel,cam:s.camera,greeting:s.greeting,hotel:get('Hotel facade')?.uuid,
       trees:get('Christmas/entrance')?.uuid,balconies:get('Christmas/balconies')?.uuid,
       roof:get('Staff roof and windows')?.getObjectByName('box')?.count,
       streets:get('Riverside streets')?.getObjectByName('box')?.count,
       lobby:get('Christmas/lobby')?.uuid,garden:get('Aurelia garden')?.uuid};
   }""")
   checks[role+'-'+name]=info
   print(role,name,info['stage'],info['at'],info['cam'],flush=True)
   assert all(info.get(key) for key in ['hotel','trees','balconies','garden','roof','streets']),info
   return info
  def crossing():
   bench.btn(p,'Điểm tương tác')
   bench.click(p,'[data-cross-entrance]')
  def arrived(stage):
   p.wait_for_function("s=>world.get().stage===s&&!world.get().destination&&!world.get().panel",arg=stage)
  try:
   bench.openhotel(p,url,quality='low')
   p.set_default_timeout(24000)
   if role=='guest':
    bench.btn(p,'Góc nhìn');bench.click(p,'[data-camera-choice=overview]')
    snap('overview')
   if role=='guest':
    bench.click(p,'[data-object=entry]')
    p.wait_for_selector('.sim-stage[data-stage=arrival]')
   else:bench.profile(p,role)
   start=snap('start')
   bench.btn(p,'Điểm tương tác');bench.click(p,'[data-target=doors]')
   bench.click(p,'[data-use=doors]' if role=='management' else '[data-choice=enter]')
   arrived('lobby')
   if role=='management':p.wait_for_function("world.get().greeting==='done'")
   inside=snap('lobby')
   if role=='guest':
    p.locator('.sim-stage canvas').focus()
    p.keyboard.down('s')
    try:p.wait_for_function('world.actor.at[1]>9.1',timeout=9000)
    finally:p.keyboard.up('s')
   else:crossing()
   arrived('arrival')
   out=snap('outside')
   assert out.get('returnStage')=='lobby' and out['at'][1]>9
   if role=='guest':
    p.keyboard.down('w')
    try:p.wait_for_function('world.actor.at[1]<4.8',timeout=9000)
    finally:p.keyboard.up('w')
   else:crossing()
   arrived('lobby')
   again=snap('back')
   for key in ['hotel','trees','balconies','garden','lobby']:
    assert start[key]==inside[key]==out[key]==again[key],key
   assert inside['cam']==out['cam']==again['cam']
   crossing();arrived('arrival')
   bench.btn(p,'Điểm tương tác');bench.click(p,'[data-garden-walk]')
   p.wait_for_function('world.actor.at[1]>14.9&&!world.get().destination')
   snap('garden')
   crossing();arrived('lobby')
   end=snap('return')
   assert end['at'][1]<5 and not end.get('returnStage')
   if role=='management':
    assert end['greeting']=='done'
    bench.btn(p,'Flycam');bench.click(p,'[data-fly-floor="1"]')
    p.locator('[data-return]').wait_for()
    p.wait_for_function("()=>!three().scene.getObjectByName('Staff wing')")
    bench.shot(p,'management-staff-interior')
    p.get_by_role('button',name='Toàn cảnh',exact=True).first.click()
    p.wait_for_function('world.get().observation?.full')
    snap('panorama')
    bench.click(p,'[data-return]')
    arrived('lobby')
   assert not p.errors and not p.calls and not errors
  except Exception:
   bench.shot(p,role+'-failure')
   print(p.evaluate("()=>[world.get().stage,world.actor,world.get().panel,world.get().destination]"))
   raise
  finally:
   print('API',p.calls,'errors',p.errors,errors)
   bench.dump('results',dict(checks=checks,errors=p.errors,api=p.calls,console=errors))
   p.context.close()
 browser.close()

if __name__=='__main__':bench.with_site(test)
