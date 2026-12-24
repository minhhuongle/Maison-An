"""Independent post-processing of data read back from Edge."""
from pathlib import Path
import csv,json,math,subprocess,re,imageio_ffmpeg
ev=Path(__file__).resolve().parents[4]/'docs/maison-an-v8.4/evidence'
load=lambda name:json.loads((ev/(name+'.json')).read_text(encoding='utf8'))
def compare(tag):
 a,b,c=[load('A-'+tag+'-'+v) for v in ['pov','G','returned']]
 summary=load('A-'+tag+'-comparison')
 rows=[]
 for key in sorted(a['nodes']):
  p=a['nodes'][key]
  points=[v['nodes'][key] for v in (b,c)]
  m=p['matrix']
  angle=shift=scale=0
  for q in points:
   n=q['matrix']
   for i in range(0,12,4):
    u,v=m[i:i+3],n[i:i+3]
    cosine=sum(x*y for x,y in zip(u,v))/max(1e-18,math.hypot(*u)*math.hypot(*v))
    if u!=v:angle=max(angle,math.degrees(math.acos(min(1,max(-1,cosine)))))
    scale=max(scale,abs(math.hypot(*u)-math.hypot(*v)))
   shift=max(shift,math.dist(m[12:15],n[12:15]))
  rows.append([key,p['uuid'],*m[12:15],*[x for q in points for x in q['matrix'][12:15]],shift,angle,scale])
 with (ev/('A-'+tag+'-coordinates.csv')).open('w',encoding='utf-8-sig',newline='') as f:
  out=csv.writer(f)
  out.writerow(['ID','UUID batch','X','Y','Z','G-X','G-Y','G-Z','back-X','back-Y','back-Z','delta m','delta deg','scale'])
  out.writerows(rows)
 assert len(summary['compares'])==3 and len(summary['cycles'])==9 and all(r['actor']==a['pose']['actor'] and not r['view'] for r in summary['cycles'])
 assert all(not r['missing'] and not r['extra'] and not r['remounts'] and r['jobs'] and r['clock'] and r['actor'] and r['slides'] and r['maxMetres']<=.01 for r in summary['compares'])
 assert a['people']==b['people']==c['people'] and len(a['people'])==5 and 0<dict(a['slides'])['door/1.60/-11.05']<1.35
 assert not summary['errors'] and not summary['calls']
 assert max(r[-2] for r in rows)<=.5
 assert all(not x['maxMatrix'] and not x['maxNDC'] for x in summary['compares'])
 anchors=summary['anchors']
 def corners(rect):
  x,z,w,d=rect;return [(x+i*w/2,z+j*d/2) for i in (-1,1) for j in (-1,1)]
 expected=[(-8.60,-3.35),(9.25,-11.60),(1.60,-11.05)]+corners((1.6,-8.05,7.2,6))
 observed=[p[:2] for p in (anchors[0],anchors[1],anchors[3])]+corners(anchors[2])
 err=max(math.dist(x,y) for x,y in zip(expected,observed))
 assert err<.01
 print(tag,len(rows),'anchors max',err,'door',dict(a['slides'])['door/1.60/-11.05'],'angles',max(r[-2] for r in rows))
for quality in ('low','high'):compare(quality)
videos={}
for vid in sorted(ev.glob('*.mp4')):
 if vid.stem.startswith('preview'):continue
 proc=subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-hide_banner','-xerror','-threads','2','-i',str(vid),'-f','null','-'],capture_output=True)
 assert not proc.returncode,vid.name
 duration=re.search(r'Duration: ([\d:.]+)',proc.stderr.decode('utf-8','replace'))[1]
 videos[vid.name]={'duration':duration,'bytes':vid.stat().st_size}
 print(vid.name,duration,flush=True)
(ev/'media.json').write_text(json.dumps(videos,indent=2),encoding='utf8')
