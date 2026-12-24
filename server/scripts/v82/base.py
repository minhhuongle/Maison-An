from bench import *
import bench
def inspect(pw,url):
 b=launch(pw)
 p=init(b,url)
 p.add_init_script("""const RealAudio=window.Audio;window.clips=[];window.Audio=class extends RealAudio{constructor(...a){super(...a);clips.push(this)}};""")
 prefix='maison-an/' if name.endswith('sub') else ''
 target=url+prefix+'lobby-3d/#trai-nghiem-3d'
 p.goto(target,wait_until='domcontentloaded')
 p.wait_for_selector('.sim-stage canvas');center(p)
 data={'route':'/'+prefix+'lobby-3d/','start':p.evaluate("performance.getEntriesByType('resource').filter(e=>e.name.includes('.mp3')).length")}
 btn(p,'Bật nhạc nền');p.wait_for_selector('[data-music=playing]')
 data['play']=p.evaluate("clips.map(x=>({src:new URL(x.src).pathname,loop:x.loop,rate:x.playbackRate,duration:x.duration,paused:x.paused}))")
 assert len(data['play'])==1 and data['play'][0]['src'].startswith('/'+prefix+'assets/')
 if name=='showcase-root':
  p.evaluate('clips[0].currentTime=clips[0].duration-.8')
  p.wait_for_timeout(2100);data['repeat']=p.evaluate('clips[0].currentTime')
  p.evaluate('window.scrollTo({top:0,behavior:"instant"})')
  p.wait_for_selector('[data-music=paused]');data['away']=p.evaluate('clips[0].paused')
  center(p);p.wait_for_selector('[data-music=playing]')
  data['resume']=p.evaluate('!clips[0].paused')
 btn(p,'Tắt nhạc nền');data['closed']=p.evaluate("clips.every(x=>x.paused&&!x.getAttribute('src'))")
 data.update(errors=p.errors,calls=p.calls);dump(name,data)
 finish(p);b.close();print(name,data,flush=True)
for name in ['showcase-root','showcase-sub','app-root','app-sub']:
 bench.out=Path(tempfile.gettempdir())/'maison82'/name
 try:with_site(inspect)
 except Exception as e:print(name,str(e)[-320:],flush=True)
