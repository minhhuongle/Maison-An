"""Validate V8.2 evidence links and critical numbers, including failures documented in the report."""
import hashlib,json,re
from pathlib import Path
from statistics import median
root=Path(__file__).resolve().parents[4]
doc=root/'docs/maison-an-v8.2'
ev=doc/'evidence'
def obj(name):
 return json.loads((ev/(name+'.json')).read_text(encoding='utf8'))
links=[]
for f in doc.glob('*.md'):
 for url in re.findall(r'\]\(([^)]+)\)',f.read_text(encoding='utf8')):
  if url.startswith('http'):continue
  assert (doc/url).is_file(),url
  links.append(url)
cases=dict(re.findall(r'(X\d{2}) · W\d+ \| (PASS|FAIL|BLOCKED|NOT RUN) ',(doc/'ACCEPTANCE.md').read_text(encoding='utf8')))
assert set(cases)=={'X%02d'%n for n in range(1,15)}
for path,info in obj('source').items():
 assert hashlib.sha256((root/path).read_bytes()).hexdigest()==info['v82'],path
builds=obj('builds')
assert len(builds)==4
for k,x in builds.items():
 assert x['code']==0 and len(x['music'])==1
 q=obj('delivery-'+k)
 assert not q['errors'] and not q['calls'] and q['closed']
 assert q['start']==0 and len(q['play'])==1 and q['play'][0]['src']==x['base']+'assets/'+x['music'][0]
for k in ['tour-route','qa-gm','qa-mobile','optimized-texture','optimized-flight','optimized-loops','shipped-dispatch','delivery-carpet']:
 q=obj(k)
 assert not q.get('errors') and not q.get('calls') and 'failure' not in q,k
assert [x[1][0] for x in obj('tour-route')['steps'] if x[0].startswith('level')]==['6','2','3','4','5','1']
assert abs(obj('optimized-flight')['rotationDegrees'])>=360
assert len(obj('optimized-loops')['loops'])==11
assert obj('delivery-carpet')['stopped']>3 and obj('delivery-carpet')['end'][1]>=2.65
assert obj('shipped-two-tabs')['restart']==obj('shipped-two-tabs')['recovered']
assert obj('check')['agents']==72
assert len(obj('regression/scenario-runs'))==15
assert len(obj('optimized-bench'))==len(obj('before-bench'))==6
assert len(obj('qa-audio'))==11
assert round(median(obj('check-after-foot')['slip'])*100,2)==.79
assert not any(v['errors'] or v['overflow'] for v in obj('delivery-viewer'))
print('Links',len(links),'Source files',len(obj('source')),'Builds',len(builds),'Cases',cases)
