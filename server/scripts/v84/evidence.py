"""Evidence collection. Inject introspection only from Playwright, never in the site."""
from audit import a,quality,mode,ev,hook,film,g
import time,json,math,base64
init=hook+r"""
window.workJob=(unit='marketing')=>world.work.tasks.find(t=>t.unit===unit&&t.slot===1);
window.snapshot=()=>{
 const {scene,camera}=three();scene.updateMatrixWorld(true);
 const nodes={},count={},people={},m=camera.matrixWorld.clone();
 const cam=window.povProjection||camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse);
 window.povProjection=cam;
 function add(key,m,uuid){
  let name=key;
  if(count[key])name+='/'+count[key];count[key]=(count[key]||0)+1;
  const pos=camera.position.clone().setFromMatrixPosition(m);
  nodes[name]={uuid,matrix:m.toArray(),ndc:pos.applyMatrix4(cam).toArray()};
 }
 scene.traverse(node=>{
   if(node.isInstancedMesh&&node.userData.ids){
     for(let j=0;j<node.count;j++){
      const id=node.userData.ids[j];if(!id||id==='GM'||!id.startsWith('marketing-')&&!id.startsWith('office/7/'))continue;
      node.getMatrixAt(j,m);m.premultiply(node.matrixWorld);
      add(node.name+'/'+id,m,node.uuid);
      if(id.endsWith('/head'))people[id]=m.toArray().slice(12,15)
     }
   }else if(/^(wall\/1\/|door\/|rear-ceiling)/.test(node.name))add(node.name,node.matrixWorld,node.uuid);
 });
 const jobs=world.work.tasks.filter(t=>t.unit==='marketing');
 return {nodes,people,jobs,slides:[...world.slides],pose:pose(),time:world.staffSeconds};
};
window.logTask=()=>{const j=workJob(),e=j?.exchange;return {minute:world.serviceTime,id:j?.id,status:j?.status,phase:e?.phase,who:e?.carrier,at:e?.at,held:e?.holding,progress:j?.progress,v:e?.versions.length,reason:j?.reason}};
"""
def idle(p):
 start=time.monotonic();rows=[]
 while time.monotonic()-start<301:
  p.wait_for_timeout(5000)
  row=p.evaluate('logTask()');rows.append(row)
  if len(rows)%12==0:print(row,flush=True)
 a.dump('idle',dict(elapsed=time.monotonic()-start,rows=rows,job=p.evaluate('workJob()'),errors=p.errors,api=p.calls))
def visit(pw,url):
 b=a.launch(pw);p=a.init(b,url,1366,820,video=mode!='idle');p.add_init_script(init)
 try:
  a.openhotel(p,url,quality);a.profile(p,'management','09:05')
  a.lobby(p,'management')
  if mode=='idle':idle(p)
  else:take(p)
  print('end',p.errors,p.calls)
 except Exception:
  print('errors',p.errors,p.calls)
  raise
 finally:
  if mode=='idle':b.close()
  else:film(p,b)
def take(p):
 def shot(k):a.shot(p,k)
 def after(seconds):p.wait_for_timeout(int(seconds*1000))
 def until(expr):p.wait_for_function(expr,timeout=120000,polling=90)
 def follow(id):p.locator('[aria-label="Theo người"]').select_option(id);a.center(p)
 def snap(key):
  data=p.evaluate('snapshot()');a.dump(key,data);return data
 def phase(key):
  until("workJob()?.exchange?.phase==='"+key+"'")
  print(key,p.evaluate('logTask()'),flush=True)
 if mode=='B':
  started=time.monotonic()
  p.evaluate('mark()');after(1.3);g(p);after(1)
  follow('marketing-1');p.get_by_text('Cận cảnh',exact=True).first.click();a.center(p);after(1.5)
  shot('typing')
  phase('request');p.locator('[aria-label="Phòng ban"]').select_option('7');a.center(p)
  phase('bring');after(2.6);shot('walk')
  phase('show');after(.79);shot('show')
  phase('insert');after(.54);shot('insert')
  phase('submit');after(3);shot('submit')
  phase('feedback');after(.45);shot('review')
  phase('revise');follow('marketing-1');p.get_by_text('Cận cảnh',exact=True).first.click();a.center(p);after(2);shot('revision')
  phase('filed');after(2)
  a.dump('log',dict(duration=time.monotonic()-started,task=p.evaluate('workJob()'),errors=p.errors,calls=p.calls))
  return
 if mode=='C':
  p.evaluate('mark()');after(1);g(p);after(1.4)
  job=p.evaluate('workJob().id')
  p.locator('[aria-label="Theo việc"]').select_option(job);a.center(p)
  phase('request');shot('draft')
  phase('show');after(1.7);shot('transfer')
  phase('feedback');after(1);shot('note')
  phase('filed')
  a.click(p,'[data-current-work]');after(.5);shot('versions')
  a.click(p,'.oa-close')
  slider=p.locator('[aria-label="Giờ khách sạn"]')
  slider.focus();slider.press('End');until("world.serviceTime%1440===0")
  p.get_by_text('Báo cáo 17:00',exact=True).first.click();after(.6)
  p.locator('[aria-label="Kỳ báo cáo"]').select_option(index=1)
  p.locator('[aria-label="Bộ phận báo cáo"]').select_option('marketing')
  target=p.locator('.oa-report details').filter(has_text='Soạn hai bản').first
  target.locator('summary').first.click();after(.6);shot('17h')
  a.dump('task',dict(task=p.evaluate('workJob()'),report=p.evaluate("world.work.days.at(-1).rows.find(t=>t.id===workJob().id)"),errors=p.errors,calls=p.calls))
  return
 # Start just outside the sliding door sensor, then walk towards the real door.
 p.evaluate("mark(1.6,-12.66)")
 phase('bring')
 until("logTask().at[0]>-.31")
 p.evaluate("""()=>{world.walk([1.6,-10.81]);requestAnimationFrame(function pause(){
 if([...world.slides].some(([key,d])=>key.startsWith('door/1.60/-11')&&d>.12&&d<1.35)){
 document.querySelector('[aria-label="Tạm dừng"]').click()
 }else requestAnimationFrame(pause);})}""")
 until("world.paused");after(1)
 print('paused',p.evaluate('pose()'),p.evaluate('logTask()'))
 shot('paused');before=snap('pov')
 p.evaluate("""()=>{const {camera,gl,scene}=three();
 window.savedCamera=camera.clone();
 window.capture=()=>{gl.render(scene,savedCamera);const c=document.createElement('canvas');c.width=gl.domElement.width;c.height=gl.domElement.height;c.getContext('2d').drawImage(gl.domElement,0,0);return c};
 window.original=capture();
 window.layers={};scene.traverse(n=>{if(n.name&&/ceiling|rear-ceiling/.test(n.name))layers[n.uuid]=n.visible;});
 }""")
 g(p);after(1.35);shot('observe');observed=snap('G')
 anchors=p.evaluate("""()=>[...document.querySelectorAll('.oa-plan svg [data-office="7"] rect,.oa-plan svg [data-office="7"] circle,.oa-plan svg [data-anchor]')].map(o=>{const b=o.getBBox();return [b.x+b.width/2,b.y+b.height/2,b.width,b.height]})""")
 overlay=p.evaluate("""()=>{const {camera,gl,scene}=three();const old=new Map();
 scene.traverse(n=>{if(n.uuid in layers){old.set(n,n.visible);n.visible=layers[n.uuid]}});
 const next=capture(),c=document.createElement('canvas');c.width=next.width;c.height=next.height;
 const ctx=c.getContext('2d');ctx.drawImage(original,0,0);ctx.globalAlpha=.5;ctx.drawImage(next,0,0);
 for(const [n,val] of old)n.visible=val;
 gl.render(scene,camera);return c.toDataURL('image/jpeg',.95).split(',')[1]}""")
 (ev/(a.tag+'-projection.jpg')).write_bytes(base64.b64decode(overlay))
 g(p);after(.96);shot('back');back=snap('returned')
 report=dict(anchors=anchors,cycles=[],compares=[])
 def compare(x):
  nodes=before['nodes'];matches=x['nodes']
  missing=set(nodes)-set(matches);common=set(nodes)&set(matches)
  def distance(k):
   a1=nodes[k]['matrix'];a2=matches[k]['matrix']
   return max(math.dist([sum(a1[i+j*4]*point[j] for j in range(4)) for i in range(3)],[sum(a2[i+j*4]*point[j] for j in range(4)) for i in range(3)]) for point in ((0,0,0,1),(.5,.5,.5,1),(-.5,-.5,-.5,1)))
  report['compares'].append(dict(count=len(common),missing=sorted(missing),extra=sorted(set(matches)-set(nodes)),remounts=sum(nodes[k]['uuid']!=matches[k]['uuid'] for k in common),maxMetres=max(distance(k) for k in common),maxMatrix=max(max(abs(v-w) for v,w in zip(nodes[k]['matrix'],matches[k]['matrix'])) for k in common),maxNDC=max(math.dist(nodes[k]['ndc'],matches[k]['ndc']) for k in common),jobs=x['jobs']==before['jobs'],actor=x['pose']['actor']==before['pose']['actor'],slides=x['slides']==before['slides'],clock=x['time']==before['time']))
 compare(observed);compare(back);a.dump('comparison',report);print(report)
 for i in range(9):
  g(p);after(.64)
  if i<6:
   print('floor',i+1,flush=True)
   p.locator('[data-watch-floor="'+str([1,6,2,3,4,5][i])+'"]').evaluate('e=>e.click()')
   after(1);shot('floor'+str(i+1))
  g(p);after(.68)
  report['cycles'].append(p.evaluate('pose()'));a.dump('comparison',report)
 compare(p.evaluate('snapshot()'))
 a.btn(p,'Tiếp tục');after(.5);g(p);after(.9);follow('marketing-0');after(4);shot('follow');g(p);after(1.2)
 report.update(errors=p.errors,calls=p.calls,live=p.evaluate('logTask()'))
 a.dump('comparison',report);print(report['compares'][-1])
if __name__=='__main__':a.with_site(visit)
