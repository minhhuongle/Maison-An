"""Exercise the built public showcase without connecting to a PMS."""
from pathlib import Path
import json, sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'v82'))
import bench
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'v84'))
if len(sys.argv)<2:sys.argv.append('garden')
from audit import hook, film

bench.ev=bench.base.parent/'docs/maison-an-garden/evidence'
bench.ev.mkdir(parents=True,exist_ok=True)
bench.tag=sys.argv[1] if len(sys.argv)>1 else 'garden'

def test(pw,url):
 b=bench.launch(pw)
 record=bench.tag in ('garden-tour','garden-stroll')
 mobile=bench.tag=='walk-mobile'
 p=bench.init(b,url,390 if mobile else 1240,812 if mobile else 774,video=record)
 p.add_init_script(hook)
 shader_errors=[]
 p.on('console',lambda msg:shader_errors.append(msg.text[:520]) if msg.type=='error' else None)
 samples={}
 try:
  def camera(view):
   bench.btn(p,'Góc nhìn')
   bench.click(p,'[data-camera-choice='+view+']')
   p.wait_for_timeout(1650)
  def light(value):
   bench.btn(p,'Ánh sáng')
   bench.click(p,'[data-light-choice='+value+']')
   p.wait_for_selector('.sim-stage[data-light='+value+']')
  def shot(label):
   bench.shot(p,label)
   samples[label]=p.evaluate("""()=>{
     const {gl,scene}=three(), garden=scene.getObjectByName('Aurelia garden');
     return {view:world.get().camera,preset:document.querySelector('.sim-stage').dataset.light,
       calls:gl.info.render.calls,triangles:gl.info.render.triangles,trees:garden?.getObjectByName('Shade trees')?.count,
       lawn:garden?.getObjectByName('Lawns')?.count,glow:garden?.getObjectByName('Lantern halos')?.material.opacity};
   }""")
   print(label,samples[label],flush=True)
  if bench.tag in ('walk','walk-gm','walk-mobile','garden-stroll'):
   role='management' if bench.tag=='walk-gm' else 'guest'
   bench.openhotel(p,url,quality='medium' if record else 'low')
   bench.profile(p,role,'21:00')
   p.wait_for_selector('.sim-stage canvas')
   p.wait_for_timeout(800)
   if role=='guest':
    light('night')
    bench.btn(p,'Điểm tương tác')
    bench.click(p,'[data-garden-walk]')
   else:
    bench.click(p,'.pa-mini')
    p.locator('.ma-map').get_by_text('Lối dạo sân vườn',exact=True).click()
   p.wait_for_function('()=>!world.get().destination&&Math.abs(world.actor.at[1]-15.13)<.05',timeout=18000)
   p.wait_for_timeout(950)
   shot('path')
   if record:
    p.wait_for_function("()=>three().scene.getObjectByName('Garden pedestrians')")
    p.evaluate("""()=>{
     window.steps=[];
     const sample=()=>{
      const group=three().scene.getObjectByName('Garden pedestrians');
      if(!group)return;
      steps.push([world.staffSeconds,...group.children.map(person=>person.position.x)]);
      window.nextWalkFrame=requestAnimationFrame(sample)
     };
     sample()
    }""")
    p.wait_for_timeout(1800)
   if role=='guest':
    assert samples['path']['view']=='exterior'
    assert p.evaluate("()=>three().scene.getObjectByName('tour-visitor').visible")
    def hit(x,z):
     pos=p.evaluate("""([x,z])=>{
      const {camera,gl}=three(),box=gl.domElement.getBoundingClientRect()
      const vec=camera.position.clone().set(x,.099,z).project(camera)
      return [box.left+(1+vec.x)*box.width/2,box.top+(1-vec.y)*box.height/2,vec.x,vec.y]
     }""",[x,z])
     assert max(abs(pos[2]),abs(pos[3]))<1,pos
     if mobile:p.touchscreen.tap(pos[0],pos[1])
     else:p.mouse.click(pos[0],pos[1])
     p.wait_for_timeout(270)
     print('click',x,z,p.evaluate('()=>[world.actor.at,world.get().destination]'),flush=True)
    hit(4.86,14.09)
    assert not p.evaluate('()=>world.get().destination')
    hit(4.86,15.13)
    p.wait_for_function('()=>!world.get().destination&&Math.abs(world.actor.at[0]-4.86)<.15',timeout=14000)
    shot('bench')
    if bench.tag!='walk-mobile':
     light('morning')
     hit(-5,15.13)
     p.wait_for_function('()=>!world.get().destination&&Math.abs(world.actor.at[0]+5)<.15',timeout=18000)
     p.wait_for_timeout(620)
     shot('morning')
     if record:
      p.wait_for_function('()=>steps.at(-1)[0]-steps[0][0]>12')
      steps=p.evaluate('()=>{cancelAnimationFrame(nextWalkFrame);return steps}')
      for i in (1,2):
       assert max(row[i] for row in steps)-min(row[i] for row in steps)>4
       assert all(abs(b[i]-a[i])<=1.25*(b[0]-a[0])+.01 for a,b in zip(steps,steps[1:]))
      samples['pedestrians']={'frames':len(steps),'seconds':steps[-1][0]-steps[0][0]}
     camera('follow')
     shot('follow')
   else:
    assert samples['path']['view']=='pov'
    p.keyboard.down('w')
    try:p.wait_for_function('()=>world.actor.at[1]>16.9')
    finally:p.keyboard.up('w')
    assert p.evaluate('()=>world.actor.at[1]<17.5')
    shot('edge')
   bench.lobby(p,role)
   shot('lobby')
   assert not p.errors and not p.calls and not shader_errors
   return
  if record:
   bench.openhotel(p,url,quality='medium')
   p.wait_for_timeout(1700)
   light('morning')
   p.wait_for_timeout(1250)
   camera('exterior')
   p.wait_for_timeout(3800)
   light('sunset')
   p.wait_for_timeout(2250)
   light('night')
   p.wait_for_timeout(2800)
   bench.btn(p,'Flycam')
   bench.click(p,'[data-flight=drive]')
   p.wait_for_timeout(2700)
   light('day')
   p.wait_for_timeout(2700)
   assert not p.errors and not p.calls and not shader_errors
   return
  bench.openhotel(p,url)
  def movement():
   return p.evaluate("""()=>{
     const {scene}=three();
     return [world.staffSeconds,scene.getObjectByName('Fountain droplets').instanceMatrix.array[13],
      scene.getObjectByName('Boulevard traffic').children[0].children[0].instanceMatrix.array[12],
      scene.getObjectByName('arrival-car').position.x]
    }""")
  p.wait_for_timeout(1900)
  if bench.tag in ('guest','management'):
   bench.profile(p,bench.tag,'17:26')
   if bench.tag=='management':
    p.wait_for_selector('.sim-stage[data-light=afternoon]')
    p.wait_for_selector('.sim-stage[data-light=sunset]')
    bench.btn(p,'Tạm dừng')
    p.wait_for_timeout(550)
    a=movement();p.wait_for_timeout(800);b1=movement()
    assert a==b1,(a,b1)
    bench.btn(p,'Tiếp tục')
    p.wait_for_timeout(1050);b2=movement()
    assert all(a[n]!=b2[n] for n in [0,1,2])
    samples['pause']=[a,b1,b2]
   shot('arrival')
   assert samples['arrival']['lawn'] and samples['arrival']['trees']
   bench.lobby(p,bench.tag)
   shot('lobby')
   assert not p.errors and not p.calls and not shader_errors
   return
  shot('first')
  light('day')
  shot('day')
  camera('exterior')
  shot('gate')
  light('night')
  shot('lamps')
  if bench.tag=='garden':
   for value in ('sunrise','morning','afternoon','sunset','evening'):
    light(value)
    shot(value)
   light('day')
   for view in ['drive','car','street','rear','roof']:
    bench.btn(p,'Flycam')
    bench.click(p,'[data-flight='+view+']')
    p.wait_for_timeout(1450)
    shot('fly-'+view)
   bench.click(p,'[data-land]')
   camera('exterior')
   bench.btn(p,'Đồ họa')
   assert p.locator('[data-layer]').count()==3
   bench.click(p,'[data-layer=vehicles]')
   p.wait_for_function("()=>!three().scene.getObjectByName('Boulevard traffic').visible")
   assert p.evaluate("()=>three().scene.getObjectByName('Shade trees').visible && three().scene.getObjectByName('Lawns').visible")
   if not p.locator('[data-layer]').count():bench.btn(p,'Đồ họa')
   bench.click(p,'[data-layer=vehicles]')
   p.wait_for_function("()=>three().scene.getObjectByName('Boulevard traffic').visible")
   if not p.locator('[data-quality]').count():bench.btn(p,'Đồ họa')
   bench.click(p,'[data-quality=high]')
   p.wait_for_timeout(1700)
   shot('high')
   camera('overview')
   shot('overview')
   camera('cutaway')
   shot('cutaway')
   bench.btn(p,'Đồ họa');bench.click(p,'[data-quality=low]')
   camera('exterior')
   p.set_viewport_size(dict(width=390,height=812))
   p.wait_for_timeout(1300);shot('mobile')
   p.set_viewport_size(dict(width=1240,height=774))
   camera('overview')
   assert all(s['lawn'] and s['trees'] for s in samples.values())
   assert samples['gate']['glow']==0 and samples['lamps']['glow']>.5
  assert not p.calls and not p.errors
  assert not shader_errors,shader_errors
 finally:
  if sys.exc_info()[0] and not p.is_closed():
   print('Failure',p.evaluate("()=>window.world && [world.actor.at,world.get().destination,world.get().stage,world.get().camera]"))
   bench.shot(p,'failure')
  print('API',p.calls,'errors',p.errors,shader_errors[:2])
  bench.dump('results',dict(samples=samples,errors=p.errors,api=p.calls,console=shader_errors))
  if record:
   import audit
   audit.ev=bench.ev
   film(p,b)
  else:
   p.close()
   b.close()
if __name__=='__main__':bench.with_site(test)
