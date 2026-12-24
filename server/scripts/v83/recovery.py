"""Exercise failure, restart, offline download and input on a fresh, empty simulation."""
from guest import bench,ev,clock
import json,hashlib,zipfile
def test(pw,url):
 b=bench.launch(pw);ctx=b.new_context(viewport={'width':1240,'height':770},accept_downloads=True)
 p=ctx.new_page();p.set_default_timeout(40000);p.add_init_script(clock)
 p.add_init_script("""const w=window.Worker;
 let seq=0;
 window.__REACT_DEVTOOLS_GLOBAL_HOOK__={
  supportsFiber:true,renderers:new Map(),inject(){return ++seq},
  onCommitFiberUnmount(){},onCommitFiberRoot(id,root){
   if(window.position)return;
   function find(node){
    for(let f=node;f&&!window.position;f=f.sibling){
     const w=f.memoizedProps?.world;
     if(w?.actor?.at)window.position=()=>[...w.actor.at];
     if(f.child)find(f.child);
    }
   }
   find(root.current)
  }
 };
 window.Worker=class extends w{
 constructor(url,opts){
 if(String(url).includes("word.worker")&&!sessionStorage.bad){
 sessionStorage.bad="1";throw new Error("QA Word failure");
 }
 super(url,opts)
 }
 postMessage(value){
 if(!value?.book)return super.postMessage(value);
 window.issuing=true;window.framesQA=0;
 const record=()=>{if(issuing){framesQA++;requestAnimationFrame(record)}};
 record();this.addEventListener("message",()=>window.issuing=false);
 setTimeout(()=>super.postMessage(value),1900)
 }
 }""")
 result={};requests=[];errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)[:125]))
 def guard(rt):
  r=rt.request
  if r.url.startswith(url) and '/api/' not in r.url:rt.continue_()
  else:requests.append(r.method+' '+r.url[:75]);rt.abort()
 p.route('**/*',guard)
 click=lambda s:p.locator(s).first.click()
 def mode():
  bench.btn(p,'Chế độ trải nghiệm');click('[data-mode-choice=management]')
 def desktop():
  p.locator('.sim-stage canvas').focus();p.keyboard.press('Tab');click('[data-app=bi]')
 def shot(name):
  bench.center(p);p.screenshot(path=ev/(name+'.jpg'),quality=86)
 def store(k):return p.evaluate('n=>inspectStore(n)',k)
 try:
  bench.openhotel(p,url);mode()
  p.locator('[name=player]').fill('Nguyễn Lê Minh Hương Ánh Dương')
  p.locator('[name=honorific]').select_option('Chị')
  p.locator('.lx-welcome input[type=time]').fill('16:59')
  click('[data-profile] button');p.wait_for_selector('[data-observe]')
  for _ in range(70):
   if any(a['state']=='error' for a in store('mail')):break
   p.wait_for_timeout(200)
  assert store('mail')[0]['state']=='error',store('mail')
  print('failure visible',store('mail')[0]['state'],flush=True)
  bench.btn(p,'Tạm dừng');desktop();shot('11-retry')
  assert len(store('files'))==0
  before=store('snapshots')[0]
  p.get_by_text('Thử tạo lại',exact=True).first.click()
  click('[data-exit]')
  p.locator('.sim-stage canvas').focus();result['from']=p.evaluate('position()')
  p.keyboard.down('w');p.wait_for_timeout(450);p.keyboard.up('w')
  p.keyboard.down('d');p.wait_for_timeout(300);p.keyboard.up('d')
  result['to']=p.evaluate('position()')
  result['moving']=p.evaluate('issuing') and result['from']!=result['to']
  for _ in range(70):
   if any(a['state']=='ready' for a in store('mail')):break
   p.wait_for_timeout(200)
  assert store('mail')[0]['state']=='ready',store('mail')
  result['framesDuringDelayedWorker']=p.evaluate("window.framesQA")
  assert before==store('snapshots')[0] and len(store('files'))==1
  assert not store('books')[0]['rows']
  print('retry stable',result,flush=True)
  p.reload(wait_until='domcontentloaded');p.wait_for_selector('.sim-stage canvas[data-draw-calls]')
  bench.center(p);mode();p.wait_for_selector('[data-observe]');desktop()
  p.wait_for_selector('[data-word]')
  p.set_viewport_size({'width':420,'height':760});shot('12-mobile')
  result['layout']=p.locator('.ma-doc').first.evaluate('e=>[e.clientWidth,e.scrollWidth]')
  ctx.set_offline(True)
  with p.expect_download() as dl:click('[data-word]')
  path=dl.value.path();result['bytes']=path.stat().st_size
  with zipfile.ZipFile(path) as z:
   assert not z.testzip()
   assert 'Nguyễn Lê Minh Hương Ánh Dương' in z.read('word/document.xml').decode()
  result['sha256']=hashlib.sha256(path.read_bytes()).hexdigest()
  assert len(store('mail'))==1 and not requests and not errors
  assert result['moving'],result
  print('PASS',result,flush=True)
 except Exception:
  shot('retry-debug');print(p.locator('.sim-stage').inner_text()[:520],flush=True);raise
 finally:
  result.update(requests=requests,errors=errors)
  (ev/'recovery.json').write_text(json.dumps(result,ensure_ascii=False,indent=1),encoding='utf8')
  ctx.close();b.close()
if __name__=='__main__':bench.with_site(test)
