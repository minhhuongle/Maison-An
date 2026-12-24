# X06 – two pages in one isolated browser context and actual browser storage.
from bench import *
import bench,subprocess
folder=Path(tempfile.gettempdir())/'maison82'/'tabs'
folder.mkdir(exist_ok=True)
bench.out=folder
entry='''
import {Workspace,key} from './management/simulation/workspace';
const board=window.board=new Workspace(localStorage);
window.state=()=>{
 const saved=JSON.parse(localStorage.getItem(key));
 const tasks=board.data.shift.work?.tasks??[];
 return {minute:board.data.minute,disk:saved?.minute,revision:saved?.revision,blocked:board.blocked,
 saved:board.saved, size:localStorage.getItem(key)?.length, jobs:tasks.length,
 unique:new Set(tasks.map(t=>t.id)).size, events:board.data.shift.journal.length}
};
'''
args=dict(stdin=dict(contents=entry,resolveDir=str(base/'client/src/pages/hotel-tour'),loader='tsx'),bundle=True,jsx='automatic',define={'process.env.NODE_ENV':'"production"'},outfile=str(folder/'index.js'))
subprocess.run(['node','-e','require("esbuild").buildSync(JSON.parse(require("fs").readFileSync(0,"utf-8")))'],cwd=base,input=json.dumps(args).encode(),check=True)
(folder/'index.html').write_text('<meta charset=utf-8><script src=index.js></script>')
def tabs(pw,url):
 b=launch(pw)
 a=init(b,url)
 a.goto(url)
 z=a.context.new_page()
 z.route('**/*',lambda rt:rt.continue_() if rt.request.url.startswith(url) and '/api/' not in rt.request.url else rt.abort())
 rows={}
 def mark(name,p=a):
  r=p.evaluate('state()')
  rows[name]=r;dump('two-tabs',rows)
  assert r['jobs']==r['unique']
  return r
 a.evaluate("board.setProfile('Bối','Chị',535)")
 start=mark('start')
 z.goto(url)
 assert mark('tab2',z)==start
 a.evaluate('board.tick(1)')
 ok=mark('tab1')
 z.evaluate('board.tick(3)')
 conflict=mark('stale',z)
 assert conflict['blocked'] and not conflict['saved'] and conflict['revision']==ok['revision']
 a.evaluate('''()=>{for(let i=0;i<90;i++)board.tick(3)}''')
 long=mark('long')
 a.reload()
 assert mark('restored')==long
 # Fill only the new, temporary browser context, right up to its quota.
 a.evaluate('''()=>{for(let n=131072;n>=8;n/=2)try{for(let i=0;i<100;i++)localStorage.setItem('qa'+n+'-'+i,'x'.repeat(n))}catch{}}''')
 # Cross the 13:30 shift boundary so the serialized value actually grows.
 a.evaluate('board.tick(6)')
 failed=mark('full')
 assert not failed['saved'] and failed['disk']==long['minute']
 a.evaluate('''()=>{Object.keys(localStorage).filter(k=>k.startsWith('qa')).forEach(k=>localStorage.removeItem(k));board.persist()}''')
 saved=mark('recovered')
 a.reload()
 assert saved['saved'] and saved['disk']==saved['minute'] and mark('restart')==saved
 print(len(rows),a.errors)
 finish(a);b.close()
with_site(tabs)
