"""Validate PA01 door locations in the rendered WebGL scene. Static local build only."""
from verify import bench, hook

bench.tag='rooms'

def test(pw,url):
 b=bench.launch(pw)
 p=bench.init(b,url,1366,860)
 p.add_init_script(hook)
 errors=[]
 p.on('console',lambda msg:errors.append(msg.text[:320]) if msg.type=='error' else None)
 checks={}
 def shot(name):
  p.wait_for_timeout(2050)
  bench.shot(p,name)
  checks[name]=p.evaluate("""()=>{
   const {camera,scene,gl}=three(),doors=[],decor=[],layouts=[];
   scene.traverseVisible(obj=>{
     if(obj.name.startsWith('Christmas/'))decor.push(obj.name);
     if(obj.name.startsWith('guest-floor/'))layouts.push(obj.name);
     if(!obj.name.startsWith('door/')||!obj.parent.name.startsWith('guest-floor/'))return;
     const at=obj.getWorldPosition(camera.position.clone()),xyz=at.toArray();
     const screen=at.project(camera).toArray();
     doors.push({id:obj.name.slice(5),xyz,screen});
   });
   return {doors,decor,layouts,facade:!!scene.getObjectByName('Hotel facade'),
     section:!!scene.getObjectByName('Hotel section'),draw:gl.info.render.calls,stage:world.get().stage};
  }""")
  row=checks[name]
  print(name,len(row['doors']),row['decor'],row['draw'],flush=True)
  return row
 try:
  bench.openhotel(p,url,quality='low')
  bench.btn(p,'Góc nhìn');bench.click(p,'[data-camera-choice=cutaway]')
  shot('section')
  bench.btn(p,'Flycam');bench.click(p,'[data-flight="drive"]')
  shot('forecourt')
  bench.click(p,'[data-land]')
  bench.btn(p,'Flycam');bench.click(p,'[data-fly-floor="1"]')
  p.locator('[name=player]').fill('An')
  p.locator('[name=honorific]').select_option('Chị')
  p.locator('.lx-welcome input[type=time]').fill('09:25')
  bench.click(p,'[data-profile] button')
  p.wait_for_selector('[data-return]')
  shot('lobby')
  for f in [2,3,4,0]:
   bench.click(p,f'[data-watch-floor="{f}"]')
   shot('T'+str(f+1) if f else 'all')
  bench.click(p,'[data-watch-floor="2"]')
  p.set_viewport_size(dict(width=390,height=812))
  shot('mobile')
  p.set_viewport_size(dict(width=1366,height=860))
  bench.click(p,'[data-return]')
  p.wait_for_selector('[data-observe]')
  shot('entrance')
  bench.lobby(p,'management')
  shot('reception')
  # Camera fixtures for close inspection, only in this disposable local context.
  p.evaluate('mark(-1,4.9,-2.0,-.07)')
  shot('tree')
  p.evaluate("world.patch({floor:2,stage:'corridor'});mark(-6.45,2.28,1.57,-.07)")
  shot('corridor')
  for floor,count in [(2,10),(3,8),(4,6)]:
   p.evaluate("""f=>{world.patch({management:false,floor:f,roomId:String((f+1)*100+1)});
     mark(-7.25,0,1.57,-.06)}""",floor)
   gallery=shot('gallery-T'+str(floor+1))
   assert gallery['decor'].count('Christmas/wreath')==count
  assert 'Christmas/hall' in checks['corridor']['decor']
  assert 'Christmas/entrance' in checks['forecourt']['decor']
  assert checks['forecourt']['facade'] and not checks['forecourt']['section']
  assert 'Christmas/entrance' in checks['entrance']['decor']
  assert 'Christmas/lobby' in checks['reception']['decor']
  assert len(checks['section']['layouts'])==3 and len(checks['all']['doors'])==24
  for name,n,count in [('T3',3,10),('T4',4,8),('T5',5,6),('mobile',3,10)]:
   doors=checks[name]['doors']
   assert sorted(int(d['id']) for d in doors)==list(range(n*100+1,n*100+1+count))
   assert 'Christmas/landing' in checks[name]['decor']
   for left,right in zip(doors[::2],doors[1::2]):
    assert left['xyz'][0]==right['xyz'][0] and left['xyz'][2]==-right['xyz'][2]
    assert left['screen'][0]<0<right['screen'][0]
   assert all(abs(v)<1 for d in doors for v in d['screen'])
  assert not p.calls and not p.errors and not errors
  checks['passed']=True
 finally:
  if not checks.get('passed'):bench.shot(p,'failure')
  print('API',p.calls,'errors',p.errors,errors[:2])
  bench.dump('results',dict(checks=checks,errors=p.errors,api=p.calls,console=errors))
  p.close();b.close()

if __name__=='__main__':bench.with_site(test)
