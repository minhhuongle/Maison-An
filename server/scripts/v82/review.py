"""Run in a clean, isolated browser profile against the current static build."""
from bench import *
from traceback import format_exc
def geometry(p):
 return p.evaluate("""()=>{const e=s=>document.querySelector(s),r=s=>e(s)?.getBoundingClientRect(),
 c=r('.sim-stage canvas'),b=r('.sim-viewport'),t=r('.sim-tools'),m=r('.pa-mini'),u=r('.ma-hud');
 return {width:innerWidth,height:innerHeight,canvas:[c.width,c.height],viewport:[b.width,b.height],
 fits:Math.abs(c.width-b.width)<2&&Math.abs(c.height-b.height)<2&&c.bottom<=innerHeight+1,
 overlap:[t,m,u].some(el=>el?.height>0&&el.top<c.bottom-1),overflow:e('.sim-stage').scrollWidth-e('.sim-stage').clientWidth,
 mode:e('.sim-stage').dataset.mode,role:e('.sim-stage').dataset.stage,music:e('[data-music]')?.dataset.music,
 api:performance.getEntriesByType('resource').filter(e=>e.name.includes('/api/')).length,
 mp3:performance.getEntriesByType('resource').filter(e=>e.name.includes('.mp3')).length,
 heap:performance.memory?.usedJSHeapSize,cam:e('.sim-stage canvas').dataset.projection,
 drawing:[e('.sim-stage canvas').dataset.drawCalls,e('.sim-stage canvas').dataset.triangles],
 speaker:window.speechSynthesis?.getVoices().filter(v=>v.localService&&/^vi/.test(v.lang)).length}}""")
def make(p,name):
 shot(p,name);return geometry(p)
def choose(p,mode):
 btn(p,'Flycam');click(p,'[data-flight='+mode+']');center(p);p.wait_for_timeout(1460)
def refresh(p):
 click(p,'[data-return]');p.wait_for_selector('canvas[data-projection=PerspectiveCamera]');center(p)
def gm(p,url,results):
 openhotel(p,url);profile(p,'management','09:02')
 btn(p,'Tạm dừng')
 results['desktop']=make(p,'desktop')
 prior=p.evaluate("localStorage['maisonan.simulation.free.v3']")

 btn(p,'Bật nhạc nền');p.wait_for_selector('[data-music=playing]')
 btn(p,'Đồ họa');results['settings']=make(p,'volume')
 p.locator('.ma-tour-volume input').focus();p.keyboard.press('ArrowRight')
 click(p,'[data-quality=auto]');p.wait_for_timeout(900)
 results['auto']=make(p,'auto')
 btn(p,'Đồ họa');click(p,'[data-quality=high]');p.wait_for_timeout(1300);results['high']=make(p,'high')
 btn(p,'Đồ họa');click(p,'[data-quality=low]')
 p.locator('.sim-stage canvas').focus();p.keyboard.press('g');p.wait_for_selector('[data-return]')
 p.locator('[aria-label="Phòng ban"]').select_option('7')
 click(p,'[data-active-team]')
 results['people']=make(p,'team')
 click(p,'[data-job-id]');results['job']=make(p,'job')
 follow=p.locator('[aria-label="Theo người"]')
 value=follow.locator('option').filter(has_text='Tạ Nhật Quân').first.get_attribute('value')
 follow.select_option(value)
 results['person']=make(p,'person')
 refresh(p);results['back']=make(p,'pov')
 results['unchanged']=prior==p.evaluate("localStorage['maisonan.simulation.free.v3']")
 btn(p,'Toàn màn hình');p.wait_for_timeout(540);results['full']=make(p,'full')
 btn(p,'Thoát toàn màn hình')
 btn(p,'Ra lệnh')
 p.locator('.ma-commands input').fill('Gọi thư ký');p.locator('.ma-commands input').press('Enter')
 p.wait_for_selector('header [data-music=paused]');results['call']=make(p,'phone')
 click(p,'header [data-music]');btn(p,'Cất điện thoại')
 results['off']=make(p,'manual-off')
 btn(p,'Tiếp tục')
 p.locator('.ma-hud button').filter(has_text='3×').first.click()
 lobby(p,'management')
 results['lobby']=make(p,'arrival-end')
 btn(p,'Sơ đồ tầng');p.locator('.ma-map button').filter(has_text='Đầu đọc thẻ').first.click()
 p.wait_for_selector('[data-use=staff-reader]',timeout=90000)
 results['reader']=make(p,'card-reader');click(p,'[data-use=staff-reader]')
 p.wait_for_selector('.sim-stage[data-stage=cabin]',timeout=60000)
 results['lift']=make(p,'lift')
 p.locator('.sim-stage canvas').focus();p.keyboard.press('2')
 p.wait_for_selector('.sim-stage[data-floor="6"][data-staff-lift=IDLE]',timeout=75000)
 results['T2']=make(p,'T2')
 click(p,'[data-observe]');p.locator('[aria-label="Phòng ban"]').select_option('8');results['admin']=make(p,'admin')
 refresh(p)
def flight(p,url,results):
 # Read the rendered camera from the React Three Fiber tree in this test only.
 p.add_init_script("""(()=>{
 let id=0,store;
 function find(node){
   for(let f=node;f&&!store;f=f.sibling){
     const obj=f.stateNode?.object??f.stateNode;
     const root=obj?.__r3f?.root??f.stateNode?.root;
     if(root?.getState?.()?.camera?.isCamera)store=root;
     if(f.child)find(f.child);
   }
 }
 window.__REACT_DEVTOOLS_GLOBAL_HOOK__={
   supportsFiber:true,renderers:new Map(),
   inject(r){this.renderers.set(++id,r);return id},
   onCommitFiberUnmount(){},onCommitFiberRoot(i,root){if(!store)find(root.current)}
 };
 window.recordCamera=()=>{
   window.yaws=[];
   const record=()=>{
     if(!window.yaws)return;
     const mat=store?.getState()?.camera?.matrixWorld?.elements;
     if(mat)window.yaws.push(Math.atan2(mat[8],mat[10]));
     requestAnimationFrame(record);
   };
   record();
 };
 })()""")
 openhotel(p,url)
 results['intro']=make(p,'overview')
 for i,mode in enumerate(['hotel','car','drive','street','roof','terrace','rear','hotel']):
  if i in [1,3,5,7]:
   light={1:'sunrise',3:'afternoon',5:'sunset',7:'night'}[i]
   btn(p,'Ánh sáng');click(p,'[data-light-choice='+light+']')
  choose(p,mode);results[mode+str(i)]=make(p,'fly-'+mode+str(i))
 canvas=p.locator('.sim-stage canvas');area=canvas.bounding_box()
 p.evaluate('recordCamera()')
 for i in range(3):
  x=area['x']+area['width']*.5;y=area['y']+area['height']*.5
  p.mouse.move(x-220,y);p.mouse.down();p.mouse.move(x+220,y,steps=36);p.mouse.up();p.wait_for_timeout(360)
 yaws=p.evaluate('()=>{const xs=yaws;window.yaws=null;return xs}')
 if yaws:
  import math
  results['rotationDegrees']=round(math.degrees(sum(math.atan2(math.sin(b-a),math.cos(b-a)) for a,b in zip(yaws,yaws[1:]))),1)
  dump('yaw',yaws)
 p.mouse.wheel(0,-220);results['rotate']=make(p,'orbit')
 click(p,'[data-land]')
 profile(p,'guest')
 p.locator('.sim-stage canvas').focus();p.keyboard.press('g');p.wait_for_timeout(300)
 assert p.locator('[data-return]').count()==0
 results['guest']=make(p,'guest')
def loops(p,url,results):
 openhotel(p,url);profile(p,'management','09:02');btn(p,'Tạm dừng')
 cd=p.context.new_cdp_session(p);cd.send('Performance.enable')
 def collect():
  cd.send('HeapProfiler.collectGarbage')
  return {x['name']:x['value'] for x in cd.send('Performance.getMetrics')['metrics'] if x['name'] in ['JSHeapUsedSize','Nodes','JSEventListeners','Documents','TaskDuration']}
 results['loops']=[collect()]
 for i in range(10):
  click(p,'[data-observe]')
  p.wait_for_selector('canvas[data-projection=OrthographicCamera]')
  p.locator('[aria-label="Phòng ban"]').select_option(str(i%9))
  p.wait_for_timeout(310);refresh(p);btn(p,'Điện thoại');btn(p,'Cất điện thoại')
  p.wait_for_timeout(340);results['loops'].append(collect())
 results['end']=make(p,'loop-end')
 p.route('**/*.mp3*',lambda r:r.abort());btn(p,'Bật nhạc nền');p.wait_for_selector('[data-music=error]')
 results['audioFail']=make(p,'mp3-failure');btn(p,'Điện thoại');btn(p,'Cất điện thoại')
def mobile(p,url,results):
 openhotel(p,url);profile(p,'management','09:02');results['vi']=make(p,'mobile')
 p.locator('[data-observe]').tap();results['teams']=make(p,'mobile-watch')
 refresh(p);btn(p,'Toàn màn hình');results['fullscreen']=make(p,'mobile-full')
 p.evaluate("localStorage.setItem('maisonan-landing-language','en')");p.reload();p.wait_for_selector('.sim-stage canvas');center(p)
 p.wait_for_timeout(1300);results['en']=make(p,'mobile-en')
 btn(p,'Graphics');results['settings']=make(p,'mobile-settings')
def texture(p,url,results):
 # These finishes are local 1024x1024 procedural CanvasTextures, not HTTP downloads.
 p.add_init_script("""const get=HTMLCanvasElement.prototype.getContext;
 window.unavailable=0;HTMLCanvasElement.prototype.getContext=function(kind,...args){
 if(kind==='2d' && this.width===1024 && this.height===1024){unavailable++;return null}
 return get.call(this,kind,...args)}""")
 openhotel(p,url);profile(p,'management');lobby(p,'management')
 results['fallback']=make(p,'texture-fallback')
 results['blocked']=p.evaluate('window.unavailable')
 assert results['blocked']>0
 btn(p,'Điện thoại');btn(p,'Cất điện thoại')
 p.reload();p.wait_for_selector('.sim-stage canvas[data-draw-calls]');center(p)
 results['reload']=make(p,'texture-reload')
def review(pw,url):
 b=launch(pw)
 for fn in [flight,gm,mobile,loops,texture]:
  name=fn.__name__
  if len(sys.argv)>2 and name not in sys.argv[2:]:continue
  p=init(b,url,390 if fn==mobile else 1366,844 if fn==mobile else 768,video=fn in (flight,gm))
  p.set_default_timeout(60000)
  results={}
  try:fn(p,url,results)
  except Exception:
   results['failure']=format_exc()[-1250:]
   print(name,results['failure'],flush=True)
   try:shot(p,'problem-'+name)
   except:pass
  finally:
   results.update(errors=p.errors,calls=p.calls)
   dump(name,results);print(name,list(results),flush=True);finish(p,name)
 b.close()
# Use an optional isolated snapshot when the production directory is being rebuilt.
if tag=='optimized' and (Path(tempfile.gettempdir())/'maison82/showcase-root/index.html').exists():
 import bench
 bench.out=Path(tempfile.gettempdir())/'maison82/showcase-root'
with_site(review)
