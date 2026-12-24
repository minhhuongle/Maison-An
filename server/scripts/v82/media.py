"""Comparative video and local frame extraction for QA. No uploads."""
from bench import ev
from pathlib import Path
from imageio_ffmpeg import get_ffmpeg_exe
import subprocess,sys,tempfile
ff=get_ffmpeg_exe()
temp=Path(tempfile.gettempdir())/'maison82'
def run(*args):
 subprocess.run([ff,'-v','error','-threads','2','-filter_threads','1','-y',*args],check=True)
def frames(clip,marks):
 for t in marks:
  run('-ss',str(t),'-i',str(ev/(clip+'.webm')),'-frames:v','1','-vf','scale=680:-2',str(temp/(clip+str(t)+'.jpg')))
if __name__=='__main__':
 if len(sys.argv)==1:
  for side in ['before','after']:
   frames('check-'+side+'-rig',[2,7,9,12])
   frames(side+'-walk',[20,30])
  run('-i',str(ev/'check-before-rig.webm'),'-i',str(ev/'check-after-rig.webm'),'-filter_complex_threads','1','-filter_complex','[0:v][1:v]hstack=shortest=1,scale=1536:-2,split=2[full][slow];[full]setpts=PTS-STARTPTS[a];[slow]trim=start=5,setpts=2*(PTS-STARTPTS)[b];[a][b]concat=n=2:v=1:a=0,fps=25[out]','-map','[out]','-an','-pix_fmt','yuv420p','-vcodec','libx264','-crf','19','-preset','veryfast','-threads','2','-movflags','faststart',str(ev/'bellboy-comparison.mp4'))
 else:
  frames(sys.argv[1],[float(x) for x in sys.argv[2:]])
