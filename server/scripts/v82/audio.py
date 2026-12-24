"""Real track and Web Audio, synthetic UI focus signals. No acoustic capture."""
from bench import *
import bench,subprocess
folder=Path(tempfile.gettempdir())/'maison82'/'sound'
folder.mkdir(exist_ok=True)
bench.out=folder
entry="""import {createRoot} from 'react-dom/client';
import {useState} from 'react';
import {TourMusicProvider,TourMusicButton,TourMusicVolume,useTourMusicFocus} from './music/TourMusic';
function Owner({focus}){useTourMusicFocus(focus);return null;}
function Test(){
 const [focus,change]=useState({});
 window.focusForTest=change;
 return <TourMusicProvider active={focus.active!==false}>
 <Owner focus={{mic:focus.mic}}/><Owner focus={{call:focus.call}}/><Owner focus={{tts:focus.tts}}/>
 <TourMusicButton/><TourMusicVolume/></TourMusicProvider>
}
createRoot(document.querySelector('main')).render(<Test/>);"""
args=dict(stdin=dict(contents=entry,resolveDir=str(base/'client/src/pages/hotel-tour'),loader='tsx'),bundle=True,jsx='automatic',loader={'.mp3':'file'},define={'process.env.NODE_ENV':'"production"'},outfile=str(folder/'index.js'))
subprocess.run(['node','-e','require("esbuild").buildSync(JSON.parse(require("fs").readFileSync(0,"utf-8")))'],cwd=base,input=json.dumps(args).encode(),check=True)
(folder/'index.html').write_text('<meta charset=utf-8><main></main><script src=index.js></script>')
def sound(pw,url):
 b=launch(pw);p=init(b,url)
 p.add_init_script("""window.song=[];window.gains=[];
 const audio=window.Audio;window.Audio=class extends audio{constructor(){super();song.push(this)}};
 const gain=AudioContext.prototype.createGain;AudioContext.prototype.createGain=function(){let g=gain.call(this);gains.push(g);return g};""")
 p.goto(url);p.wait_for_selector('[data-music=off]')
 out=[]
 def record(state,level=None,**props):
  p.evaluate('x=>focusForTest(x)',props);p.wait_for_selector('[data-music='+state+']',timeout=8000)
  p.wait_for_timeout(850)
  row=p.evaluate("""()=>({n:song.length,time:song[0]?.currentTime,gain:gains[0]?.gain.value,paused:song[0]?.paused,rate:song[0]?.playbackRate,state:document.querySelector('[data-music]').dataset.music})""")
  row.update(focus=props);out.append(row);dump('audio',out)
  if level is not None:assert abs(row['gain']-level)<.002
 record('off');click(p,'[data-music]');record('playing',.24);record('ducked',.036,tts=True)
 record('paused',0,tts=True,mic=True,call=True)
 record('paused',0,call=True)
 record('playing',.24)
 record('paused',0,active=False)
 record('playing',.24)
 record('paused',0,call=True)
 click(p,'[data-music]');record('off');record('off',tts=True)
 assert out[-1]['paused'] and out[-1]['n']==1
 print(len(out),p.errors);finish(p);b.close()
with_site(sound)
