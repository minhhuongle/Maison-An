from bench import *
import subprocess
def test(pw,url):
 b=launch(pw)
 for mode in ['before','after']:
  p=init(b,url,1024,640,video=True)
  p.goto(url+mode+'.html')
  p.wait_for_function('window.ready>.4')
  for j,f in enumerate(['front','side','back']):
   p.wait_for_function('window.ready>'+str(j*1.6+.54))
   p.screenshot(path=ev/(mode+'-rig-'+f+'.jpg'),quality=92)
  p.wait_for_function('window.ready>13')
  rows=p.evaluate('window.samples')
  slip=[]
  for i in [3,9]:
   stance=[]
   for row in rows:
    if row[0]>5.16 and row[0]<8.75 and abs(row[i+1])<.012 and abs(row[i+4])<.012:
     stance.append(row[i+2])
    else:
     if len(stance)>3:slip.append(round((max(stance)-min(stance))/(.336*.84),4))
     stance=[]
  dump(mode+'-foot',dict(samples=rows,slip=slip,errors=p.errors))
  print(mode,slip,flush=True)
  finish(p,mode+'-rig')
 b.close()
def compileRig(source='rig'):
 global out
 folder=Path(tempfile.gettempdir())/'maison82'
 import bench
 bench.out=folder/'rig';bench.out.mkdir(exist_ok=True)
 for mode,src in ([('before',folder/'source')] if source=='rig' else [])+[('after',base/'client/src/pages/hotel-tour')]:
  (bench.out/(mode+'.html')).write_text('<meta charset=utf-8><style>body{margin:0}#root{height:100%}label{position:absolute;top:30;left:30;font:600 20px system-ui;color:#111b33}</style><div id=root></div><label></label><script src='+mode+'.js></script>',encoding='utf8')
  entry=Path(__file__).with_name(source+'.tsx').read_text(encoding='utf8')
  if source=='poses':
   hotel=(src/'HotelScene.tsx').read_text(encoding='utf8')
   tea=(src/'TeaLounge.tsx').read_text(encoding='utf8')
   props=hotel[hotel.index('function Cart('):hotel.index('function Avatar(')]+tea[tea.index('const brass'):tea.index('function Service(')]
   entry=entry.replace('// INSERT_PROPS',props)
  args=dict(stdin=dict(contents=entry,resolveDir=str(src),loader='tsx'),nodePaths=[str(base/'node_modules'),str(base/'client/node_modules')],bundle=True,jsx='automatic',define={'import.meta.env.BASE_URL':'"/"','process.env.NODE_ENV':'"production"'},outfile=str(bench.out/(mode+'.js')))
  subprocess.run(['node','-e','require("esbuild").buildSync(JSON.parse(require("fs").readFileSync(0,"utf-8")))'],cwd=base,input=json.dumps(args).encode(),check=True)
if __name__=='__main__':
 compileRig()
 with_site(test)
