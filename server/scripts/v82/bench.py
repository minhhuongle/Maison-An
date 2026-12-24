"""Run from maison_an. Browser isolation, no backend. Set V82_DIST to benchmark an archived build."""
import os,sys,time,threading,json,statistics,tempfile
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[3]
ev=base.parent/'docs/maison-an-v8.2/evidence'
ev.mkdir(parents=True,exist_ok=True)
out=Path(os.environ.get('V82_DIST',base/'client/dist-showcase'))
tag=sys.argv[1] if len(sys.argv)>1 else 'after'
class Static(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
def dump(name,obj):
 (ev/(tag+'-'+name+'.json')).write_text(json.dumps(obj,ensure_ascii=False,indent=1),encoding='utf8')
seed="""Object.defineProperty(crypto,'randomUUID',{value:()=> '9d1a943b-b42f-49d2-b302-0b8174a13802'});
let r=4217; Math.random=()=>((r=Math.imul(1664525,r)+1013904223>>>0)/4294967296);
window.runs={frames:[],long:[],save:[],encode:[],ticks:[]};
new PerformanceObserver(o=>o.getEntries().forEach(x=>runs.long.push([x.startTime,x.duration]))).observe({type:'longtask'});
const set=Storage.prototype.setItem, stringify=JSON.stringify;
Storage.prototype.setItem=function(k,v){const a=performance.now();const x=set.call(this,k,v);if(k.includes('simulation'))runs.save.push([a,performance.now()-a,v.length]);return x};
JSON.stringify=function(...args){const a=performance.now(),v=stringify.apply(this,args);if(v?.length>10000)runs.encode.push([a,performance.now()-a,v.length]);return v};
const interval=window.setInterval;window.setInterval=function(fn,ms,...args){
 if(ms!==2000||typeof fn!=='function')return interval(fn,ms,...args);
 return interval(function(){const a=performance.now();fn(...args);runs.ticks.push([a,performance.now()-a])},ms)};
window.startFrames=()=>{let prev=performance.now();let n=0;window.runs={frames:[],long:[],save:[],encode:[],ticks:[]};
const c=document.querySelector('.sim-stage canvas');window.sampleStart=prev;
function record(){let t=performance.now();runs.frames.push([+(t-prev).toFixed(2),+c.dataset.drawCalls,+c.dataset.triangles]);prev=t;
window.raf=requestAnimationFrame(record)}window.raf=requestAnimationFrame(record)}
"""
def launch(pw):
 return pw.chromium.launch(channel='msedge',headless=True,args=['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--disable-background-networking'])
def init(b,origin,width=1366,height=768,video=False):
 opt=dict(record_video_dir=str(base/'.audit-demo/v82-video'),record_video_size={'width':width,'height':height}) if video else {}
 ctx=b.new_context(viewport=dict(width=width,height=height),device_scale_factor=1,has_touch=width<600,**opt)
 p=ctx.new_page();p.set_default_timeout(48000);p.add_init_script(seed)
 p.errors=[];p.calls=[];p.on('pageerror',lambda e:p.errors.append(str(e)[:200]))
 def guard(rt):
  url=rt.request.url
  if '/api/' in url or ':4788/' in url:p.calls.append('API')
  if url.startswith(origin) and '/api/' not in url:rt.continue_()
  else:rt.abort()
 p.route('**/*',guard)
 return p
def finish(p,name=None):
 v=p.video;p.goto('about:blank');p.context.close()
 if v and name:v.save_as(ev/(tag+'-'+name+'.webm'))
def click(p,sel):p.locator(sel).first.click()
def btn(p,name):click(p,'[aria-label="'+name+'"]')
def center(p):p.locator('.sim-stage').evaluate('(e)=>e.scrollIntoView({block:"center",behavior:"instant"})')
def shot(p,name):
 center(p);p.wait_for_timeout(380);p.screenshot(path=ev/(tag+'-'+name+'.jpg'),quality=90)
def openhotel(p,url,quality='low'):
 a=time.monotonic()
 p.goto(url+'#trai-nghiem-3d',wait_until='domcontentloaded')
 p.wait_for_selector('.sim-stage canvas');center(p);btn(p,'Đồ họa');click(p,'[data-quality='+quality+']')
 p.wait_for_selector('.sim-stage canvas[data-draw-calls]')
 return round(time.monotonic()-a,2)
def profile(p,role,clock='08:55'):
 btn(p,'Chế độ trải nghiệm');click(p,'[data-mode-choice='+role+']')
 if role=='management':
  p.locator('[name=player]').fill('Bối');p.locator('[name=honorific]').select_option('Chị');p.locator('.lx-welcome input[type=time]').fill(clock)
  click(p,'[data-profile] button');p.wait_for_selector('[data-observe]')
 p.wait_for_selector('.sim-stage[data-stage=arrival]');center(p)
def lobby(p,role):
 btn(p,'Điểm tương tác');click(p,'[data-target=doors]')
 click(p,'[data-use=doors]' if role=='management' else '[data-choice=enter]')
 p.wait_for_selector('.sim-stage[data-stage=lobby]');p.wait_for_timeout(3000)
 if role=='guest' and p.locator('.sim-stage').get_attribute('data-camera')!='pov':
  btn(p,'Góc nhìn');click(p,'[data-camera-choice=pov]')
 center(p)
def run(p,sec):
 p.evaluate('startFrames()');p.wait_for_timeout(int(sec*1000))
 return p.evaluate("""()=>{cancelAnimationFrame(window.raf);const c=document.querySelector('.sim-stage canvas'),gl=c.getContext('webgl2');
 return {...runs,gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
 projection:c.dataset.projection,width:c.width,height:c.height,heap:performance.memory?.usedJSHeapSize,elapsed:performance.now()-window.sampleStart}}""")
def metrics(d):
 f=sorted(x[0] for x in d['frames'] if x[0]>0)
 def q(x,p):return round(sorted(x)[min(len(x)-1,int(p*len(x)))],2) if x else 0
 return dict(n=len(f),fps=round(1000/statistics.median(f),1),low=round(1000/statistics.mean(f[-max(1,len(f)//100):]),1),p95=q(f,.95),p99=q(f,.99),over50=sum(x>50 for x in f),long=len(d['long']),draw=q([x[1] for x in d['frames']],.5),tri=q([x[2] for x in d['frames']],.5),heap=d['heap'],saves=len(d['save']),**{k:q([row[1] for row in d[k]],.95) for k in ('save','encode','ticks')})
def benchmark(pw,url):
 b=launch(pw);table=[]
 for role in ('management','guest'):
  p=init(b,url);cold=openhotel(p,url);profile(p,role)
  shot(p,role+'-gate');lobby(p,role);shot(p,role+'-lobby')
  p.wait_for_timeout(5500)
  for index in range(3):
   d=run(p,60);d.update(role=role,cold=cold,calls=p.calls,errors=p.errors)
   dump(role+str(index),d)
   row=dict(role=role,run=index+1,**metrics(d));print(row,flush=True);table.append(row);dump('bench',table)
  finish(p)
 b.close()
def with_site(fn):
 with ThreadingHTTPServer(('127.0.0.1',0),partial(Static,directory=str(out))) as web,sync_playwright() as pw:
  threading.Thread(target=web.serve_forever,daemon=True).start()
  try:fn(pw,'http://127.0.0.1:'+str(web.server_port)+'/')
  finally:web.shutdown()
if __name__=='__main__':with_site(benchmark)
