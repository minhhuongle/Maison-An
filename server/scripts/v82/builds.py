# Build outputs stay outside Git. Run the root builds last so local preview uses '/'.
from pathlib import Path
import json,os,subprocess,shutil,sys,time,tempfile,hashlib
base=Path(__file__).resolve().parents[3]
folder=Path(tempfile.gettempdir())/'maison82'
ev=base.parent/'docs/maison-an-v8.2/evidence'
outcome={}
for kind in ['showcase','app']:
 for sub in [True,False]:
  name=kind+('-sub' if sub else '-root')
  if len(sys.argv)>1 and name not in sys.argv[1:]:continue
  prefix='/maison-an/' if sub else '/'
  cmd=['npm.cmd','run','build:showcase' if kind=='showcase' else 'build']
  log=ev/(name+'.log')
  with log.open('w',encoding='utf8') as stream:
   a=time.monotonic()
   rc=subprocess.run(cmd,cwd=base,env={**os.environ,'VITE_APP_BASE':prefix,'VITE_SHOWCASE_BASE':prefix,'NO_COLOR':'1'},stdout=stream,stderr=subprocess.STDOUT).returncode
  data={'code':rc,'duration':round(time.monotonic()-a,2),'base':prefix}
  if not rc:
   src=base/'client'/('dist-showcase' if kind=='showcase' else 'dist')
   dest=folder/name
   if sub:dest=dest/'maison-an'
   shutil.copytree(src,dest,dirs_exist_ok=True)
   data['music']=[x.name for x in src.rglob('*.mp3')]
   data['index']=hashlib.sha256((src/'index.html').read_bytes()).hexdigest()
  print(name,data,flush=True)
  outcome[name]=data
  (ev/'builds.json').write_text(json.dumps(outcome,indent=1))
  if rc:
   print(log.read_text(encoding='utf8',errors='replace')[-940:]);sys.exit(1)
