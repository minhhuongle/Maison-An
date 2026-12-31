"""Playwright checks for the built 3D showcase. No API, PMS or live microphone."""
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'v82'))
import bench
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'v84'))
if len(sys.argv)<2:sys.argv.append('interior')
from audit import hook,film
bench.ev=bench.base.parent/'docs/maison-an-interior/evidence'
bench.ev.mkdir(parents=True,exist_ok=True)
bench.tag=sys.argv[1]
mock="""window.SpeechRecognition=class{
  start(){window.mic=this;this.onstart()}
  abort(){window.mic=null;this.onend()}
  result(transcript,final=true){this.onresult({results:[{isFinal:final,0:{transcript}}]})}
};
window.spoken=[];
speechSynthesis.getVoices=()=>[new SpeechSynthesisVoiceFixture()];
function SpeechSynthesisVoiceFixture(){this.localService=!window.networkVoices;this.lang="vi-VN";this.name='QA fixture'}
window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
speechSynthesis.speak=u=>{u.onstart();spoken.push(u.text);setTimeout(u.onend,800)};
"""
def test(pw,url):
 b=bench.launch(pw)
 mock_voice=bench.tag=='speech'
 record=bench.tag=='flycam'
 p=bench.init(b,url,1366,860,video=record)
 if bench.tag=='native':
  # Deny recording in this disposable context. Never ask for or use the host microphone.
  p.context.grant_permissions([],origin=url.rstrip('/'))
 p.add_init_script(hook)
 if mock_voice:p.add_init_script(mock)
 errors=[];checks={}
 p.on('console',lambda msg:errors.append(msg.text[:400]) if msg.type=='error' else None)
 click=lambda selector:bench.click(p,selector)
 btn=lambda label:bench.btn(p,label)
 def shot(label):
  p.wait_for_timeout(1650)
  bench.shot(p,label)
  checks[label]=p.evaluate("""()=>{
    const {gl,scene}=three(),garden=scene.getObjectByName('Aurelia garden'),c=gl.domElement;
    const level=world.get().observation?.floor,plan=scene.getObjectByName('guest-floor/'+level);
    return {...pose(),trees:garden?.getObjectByName('Shade trees')?.count,lawn:garden?.getObjectByName('Lawns')?.count,
      room:suiteForFloor(level),live:document.querySelector('.oa-live')?.textContent,
      planDoors:plan?.children.filter(o=>o.name.startsWith('door/')).length,
      dpr:c.width/c.clientWidth,draw:gl.info.render.calls,stage:world.get().stage,work:world.work?.tasks?.length,
      bubble:document.querySelector('.oa-bubble')?.innerText, api:typeof(window.SpeechRecognition??window.webkitSpeechRecognition),
      vi:speechSynthesis.getVoices().filter(v=>v.lang.startsWith('vi')).map(v=>v.name)};
  }""")
  x=checks[label]
  print(label,x.get('view'),x.get('minute'),x.get('draw'),x.get('trees'),x.get('dpr'),x.get('vi'),flush=True)
  assert x['trees'] and x['lawn'] and x['dpr']>.99
 def send(text):
  field=p.locator('[aria-label="Nội dung lệnh"]');field.fill(text);field.press('Enter')
  p.wait_for_function("text=>document.querySelector('.ma-question')?.textContent===text",arg=text)
  return p.locator('.ma-commands [aria-live]').inner_text()
 try:
  bench.openhotel(p,url,quality='low')
  p.set_default_timeout(16000)
  btn('Flycam');click('[data-fly-floor="1"]')
  p.locator('[name=player]').fill('Bối')
  p.locator('[name=honorific]').select_option('Chị')
  p.locator('.lx-welcome input[type=time]').fill('21:00' if bench.tag=='night' else '09:02')
  click('[data-profile] button')
  p.wait_for_selector('[data-return]')
  p.evaluate("""()=>{window.session=()=>JSON.parse(localStorage.getItem('maisonan.simulation.free.v3'));
     window.suiteForFloor=f=>{const id=({2:'305',3:'405',4:'505'})[f];
       return id?{id,open:world.canInspectEmptyRoom(id),interior:!!three().scene.getObjectByName('suite/'+f+'/millwork')}:null};
  }""")
  shot('lobby')
  start=p.evaluate('pose()')
  if bench.tag=='night':
   assert start['minute']%1440>=1260
   click('[data-watch-floor="5"]');shot('roof')
   click('[data-watch-floor="6"]');shot('executive')
   assert not p.calls and not p.errors and not errors
   checks['passed']=True
   return
  if bench.tag=='native':
   p.locator('button.oa-dept[aria-label="Buồng phòng"]').click()
   bench.center(p);p.wait_for_timeout(1650)
   xy=p.evaluate("""()=>{
     const {camera,scene,gl}=three(),team=scene.getObjectByName('team/1/1');
     const head=team.position.clone(),m=team.matrix.clone(),i=team.userData.ids.indexOf('house-0/head');
     if(i<0)throw Error('No head instance');
     team.getMatrixAt(i,m);head.setFromMatrixPosition(m);
     team.localToWorld(head);head.project(camera);
     const r=gl.domElement.getBoundingClientRect();return [r.left+(head.x+1)*r.width/2,r.top+(1-head.y)*r.height/2]
   }""")
   p.mouse.click(*xy)
   p.wait_for_function("world.get().observation?.person==='house-0'")
   btn('Ra lệnh')
   checks['permission']=p.evaluate("async()=>(await navigator.permissions.query({name:'microphone'})).state")
   assert checks['permission']=='denied'
   btn('Mic tiếng Việt')
   p.wait_for_selector('.ma-commands button[aria-label="Mic tiếng Việt"][aria-pressed="false"]')
   checks['micStatus']=p.locator('.ma-commands [role=status]').inner_text()
   assert 'từ chối' in checks['micStatus'] or 'nhập chữ' in checks['micStatus']
   shot('denied')
   assert 'Xếp lượt dọn' in send('Bạn đang làm gì?')
   assert 'tầng 2' in send('Mời trưởng phòng lên họp')
   checks['participants']=p.evaluate('session().meetings.at(-1).participants')
   assert checks['participants']==['A37']
   shot('invited')
   assert checks['invited']['bubble'].startswith('Lê Hà Vy')
   assert not p.calls and not p.errors and not errors
   checks['passed']=True
   return
  if mock_voice:
   xy=p.evaluate("""()=>{
     const {camera,scene,gl}=three(),mesh=scene.getObjectByName('post/desk');
     const head=mesh.position.clone().set(0,1.4,0);
     mesh.localToWorld(head);head.project(camera);
     const r=gl.domElement.getBoundingClientRect();return [r.left+(head.x+1)*r.width/2,r.top+(1-head.y)*r.height/2]
   }""")
   p.mouse.click(*xy)
   p.wait_for_function("world.get().observation?.person==='front'")
   btn('Ra lệnh')
   assert 'Lễ tân' in send('Báo cáo tiến độ')
   shot('desk')
   p.locator('.ma-commands').get_by_text('Đóng',exact=True).click()
   click('[data-watch-floor="1"]')
  p.locator('select[aria-label="Phòng ban"]').select_option('0')
  shot('office')
  p.locator('select[aria-label="Theo người"]').select_option('house-0')
  shot('worker')
  if mock_voice:
   p.evaluate("""()=>{window.workerPose=()=>{
     const team=three().scene.getObjectByName('team/1/1');
     return team.userData.ids.slice(0,team.count).flatMap((id,i)=>id?.split('/')[0]==='house-0'?
       Array.from(team.instanceMatrix.array.slice(i*16,i*16+16)):[]);
   }}""")
   prior=p.evaluate('workerPose()');p.wait_for_timeout(380)
   assert prior and prior!=p.evaluate('workerPose()')
   checks['movingWorker']=True
  btn('Ra lệnh')
  print(send('Bạn đang làm gì?'))
  shot('command')
  assert 'Xếp lượt dọn' in p.locator('.ma-commands [aria-live]').inner_text()
  assert '09:30' in send('Báo lại sáng mai')
  assert '09:30' in send('Báo lại sáng mai')
  assert p.evaluate("session().followUps.length===1")
  assert 'chưa thay đổi' in send('Duyệt chi tiền')
  checks['staffHistory']=p.evaluate("session().messages.filter(m=>m.thread==='staff/house-0').map(m=>[m.minute,m.from,m.body])")
  if mock_voice:
   btn('Mic tiếng Việt')
   p.evaluate("mic.result('Chưa gửi',false)")
   assert p.evaluate("mic.lang==='vi-VN'&&session().messages.every(m=>m.body!=='Chưa gửi')")
   p.evaluate("mic.result('Báo cáo tiến độ')")
   p.wait_for_function("!window.mic&&spoken.at(-1)?.includes('Xếp lượt dọn')&&document.querySelector('.ma-question').textContent==='Báo cáo tiến độ'")
   btn('Mic tiếng Việt');p.evaluate("mic.onerror({error:'not-allowed'})")
   assert 'từ chối' in p.locator('.ma-commands [role=status]').inner_text()
   btn('Mic tiếng Việt');p.evaluate("mic.onerror({error:'network'})")
   assert 'không kết nối' in p.locator('.ma-commands [role=status]').inner_text()
   p.evaluate("()=>{window.networkVoices=true;speechSynthesis.dispatchEvent(new Event('voiceschanged'))}")
   opt=p.locator('.ma-commands input[type=checkbox]')
   opt.wait_for()
   assert not opt.is_checked()
   count=p.evaluate('spoken.length')
   send('Xin chào')
   assert p.evaluate('spoken.length')==count
   opt.check()
   send('Xin chào')
   p.wait_for_function("n=>spoken.length>n",arg=count)
   opt.uncheck()
   checks['voiceOptIn']=True
   p.evaluate("()=>{window.networkVoices=false;speechSynthesis.dispatchEvent(new Event('voiceschanged'))}")
   checks['mockSpeech']=p.evaluate('spoken')
   btn('Mic tiếng Việt');p.evaluate("mic.result('Gọi thư ký.')")
   p.wait_for_selector('.ma-call[data-state="active"]')
   btn('Bật mic')
   p.evaluate("""()=>{const r=mic;r.result('Phòng họp ở đâu?');r.onend()}""")
   p.wait_for_function("document.querySelector('.ma-caption')?.textContent.includes('thang')")
   checks['callReply']=p.locator('.ma-caption').inner_text()
   shot('call')
   btn('Kết thúc');btn('Cất điện thoại')
   p.wait_for_selector('[data-return]');btn('Ra lệnh')
  click('[data-switch-line]')
  print(send('Mời các trưởng bộ phận lên họp'))
  p.wait_for_function("session().meetings.length===1")
  checks['meeting']=p.evaluate("session().meetings[0].participants")
  shot('secretary')
  p.locator('.ma-commands').get_by_text('Đóng',exact=True).click()
  if mock_voice:
   assert not p.calls and not p.errors and not errors
   checks['passed']=True
   return
  for n,f in enumerate([6,2,3,4,5,0]):
   click(f'[data-watch-floor="{f}"]');shot('floor-'+str(n+2) if f else 'all')
  for f in [3,4,5]:
   entry=checks['floor-'+str(f)]
   # The architectural view must never mount a private suite, even if vacant.
   assert entry['planDoors']=={3:10,4:8,5:6}[f] and not entry['room']['interior']
  click('[data-watch-floor="1"]')
  p.set_viewport_size(dict(width=390,height=812))
  shot('mobile')
  p.locator('select[aria-label="Theo người"]').select_option('house-0')
  btn('Ra lệnh')
  assert 'Xếp lượt dọn' in send('Báo cáo tiến độ')
  shot('mobile-chat')
  assert p.evaluate("document.querySelector('.ma-commands').getBoundingClientRect().top>=document.querySelector('.sim-stage canvas').getBoundingClientRect().bottom")
  assert not p.locator('.oa-bubble:visible').count()
  checks['mobileReplyVisible']=p.locator('.ma-commands [aria-live]').evaluate('(el)=>el.getBoundingClientRect().bottom<=el.closest("form").getBoundingClientRect().bottom')
  assert checks['mobileReplyVisible']
  p.locator('.ma-commands').get_by_text('Đóng',exact=True).click()
  p.set_viewport_size(dict(width=1366,height=860))
  click('[data-return]');p.wait_for_selector('[data-observe]')
  assert p.evaluate('world.actor.at')==start['actor']['at']
  p.set_default_timeout(48000)
  bench.lobby(p,'management')
  btn('Flycam');click('[data-fly-floor="6"]');shot('from-inside')
  click('[data-return]');p.wait_for_selector('[data-observe]')
  assert p.evaluate("world.get().stage==='lobby'")
  btn('Flycam');click('[data-flight="drive"]');p.wait_for_selector('[data-land]')
  shot('exterior')
  click('[data-land]')
  p.locator('.sim-stage canvas').focus();p.keyboard.press('g')
  p.wait_for_selector('[data-return]');click('[data-return]')
  assert p.evaluate("world.get().stage==='lobby'")
  assert not p.calls and not p.errors and not errors
  checks['passed']=True
 finally:
  if sys.exc_info()[0] and not p.is_closed():
   bench.shot(p,'failure')
   print('Failure',p.evaluate("window.world&&[world.get().stage,world.get().observation,world.serviceTime]"))
  print('API',p.calls,'errors',p.errors,errors[:2])
  bench.dump('results',dict(checks=checks,errors=p.errors,api=p.calls,console=errors))
  if record:
   import audit
   audit.ev=bench.ev
   film(p,b)
  else:
   p.close();b.close()
if __name__=='__main__':bench.with_site(test)
