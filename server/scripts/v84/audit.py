"""Isolated loopback only. The QA harness sets a reproducible start mark, never a task or a pose."""
import sys,tempfile,subprocess,json,time,statistics
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'v82'))
import bench as a
import imageio_ffmpeg
ev=a.ev=a.base.parent/'docs/maison-an-v8.4/evidence'
ev.mkdir(parents=True,exist_ok=True)
mode=sys.argv[1]; quality=sys.argv[2] if len(sys.argv)>2 else 'low'
a.tag=mode+'-'+quality
if mode=='before':a.out=Path(tempfile.gettempdir())/'maison84/before'
hook="""let id=0;
window.__REACT_DEVTOOLS_GLOBAL_HOOK__={supportsFiber:true,renderers:new Map(),inject(){return ++id},onCommitFiberUnmount(){},
onCommitFiberRoot(id,root){
 if(window.world?.work&&window.three)return;
 function find(node){
 for(let f=node;f;f=f.sibling){
 const w=f.memoizedProps?.world;if(w?.actor?.at)window.world=w;
 const obj=f.stateNode?.object??f.stateNode;
 const store=obj?.__r3f?.root??f.stateNode?.root;
 if(store?.getState?.()?.camera?.isCamera)window.three=()=>store.getState();
 if(f.child)find(f.child);
 }}
 find(root.current)
}};
window.pose=()=>({actor:world.actor,minute:world.serviceTime,view:world.get().observation,pos:three().camera.position.toArray(),type:three().camera.type,paused:world.paused});
window.mark=(x=1.6,z=-10.81,look=0,pitch=-.08)=>{world.cancelWalk();Object.assign(world.actor,{at:[x,z],heading:look,look,pitch,speed:0});world.refreshView()};
"""
def g(p):
 p.locator('.sim-stage canvas').focus();p.keyboard.press('g');a.center(p)
def film(p,b):
 video=p.video
 # Stop the WebGL render loop before flushing the recording on memory-limited machines.
 if not p.is_closed():p.close()
 p.context.close()
 file=video.path()
 b.close()
 subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-v','error','-y','-threads','2','-i',str(file),'-vf','fps=25','-pix_fmt','yuv420p','-c:v','libx264','-preset','veryfast','-threads','2','-movflags','+faststart',str(ev/(a.tag+'.mp4'))],check=True)
def visit(pw,url):
 b=a.launch(pw);p=a.init(b,url,1366,820,video=True);p.add_init_script(hook)
 try:
  a.openhotel(p,url,quality);a.profile(p,'management','09:05')
  a.btn(p,'Tạm dừng');a.lobby(p,'management');p.evaluate('mark()')
  p.wait_for_timeout(970);print(p.evaluate('pose()'))
  run(p)
  print(p.errors,p.calls)
 finally:film(p,b)
def run(p):
 a.shot(p,'pov')
 def perf():
  d=a.run(p,4);r=a.metrics(d);r['median']=statistics.median(i[0] for i in d['frames']);return r
 r={'pov':perf(),'before':p.evaluate('pose()')}
 start=time.monotonic();g(p);p.wait_for_selector('[data-return]')
 r['uiMs']=round((time.monotonic()-start)*1000)
 a.shot(p,'G');r['inG']=p.evaluate('pose()')
 if mode=='before':
  p.locator('[aria-label="Phòng ban"]').select_option('7');a.shot(p,'room')
 r['observation']=perf();g(p);p.wait_for_timeout(1000);a.shot(p,'back')
 r.update(after=p.evaluate('pose()'),errors=p.errors,calls=p.calls)
 a.dump('audit',r);print(r)
if __name__=='__main__':a.with_site(visit)
