"""Validate independent Edge snapshots, task handovers, media references and V8.3 downloads."""
from pathlib import Path
from html.parser import HTMLParser
import itertools, json, math, hashlib, re, zipfile

root = Path(__file__).resolve().parents[4] / 'docs/maison-an-v8.4'
ev = root / 'evidence'

def data(name):
    return json.loads((ev / (name+'.json')).read_text(encoding='utf8'))

def mapped(matrix, corner):
    return [matrix[12+i] + sum(corner[j]*matrix[i+4*j] for j in range(3)) for i in range(3)]

def verify_snapshot(grade):
    prefix = 'A-'+grade+'-'
    a = data(prefix+'pov')
    assert len(a['people']) == 5
    task = next(j for j in a['jobs'] if j['owner']=='marketing-1')
    assert task['exchange']['phase']=='bring' and task['exchange']['holding'].endswith('/food-0/tray')
    corners = list(itertools.product((-.5, .5),repeat=3))
    error = 0
    for view in ('G','returned'):
        b = data(prefix+view)
        assert a['nodes'].keys() == b['nodes'].keys()
        assert a['jobs']==b['jobs'] and a['time']==b['time'] and a['people']==b['people']
        assert a['slides']==b['slides'] and a['pose']['actor']==b['pose']['actor']
        for key, original in a['nodes'].items():
            target = b['nodes'][key]
            assert original['uuid']==target['uuid'],key
            for corner in corners:
                error = max(error,math.dist(mapped(original['matrix'],corner),mapped(target['matrix'],corner)))
    assert error<=.01
    return dict(count=len(a['nodes']),maxTransformedCornerDelta=error,people=sorted(a['people']),task=task['id'],holding=task['exchange']['holding'])

def verify_jobs():
    output = {}
    expected = 'assign accept draft source collect bring show insert return prepare submit read feedback back revise sign filed'.split()
    for name in ['B-high-log','C-low-task','idle-auto-idle']:
        run = data(name)
        task = run.get('task') or run['job']
        steps = [i['step'] for i in task['history']]
        assert steps[:len(expected)]==expected and not run['errors'] and not (run.get('calls') or run.get('api'))
        versions = task['exchange']['versions']
        assert len(versions)==3 and task['exchange']['photo'] in versions[1]['body'] and '14:00' in versions[2]['body']
        if 'report' in run:
            assert run['report']['id']==task['id'] and run['report']['exchange']['versions']==versions
        if name=='B-high-log':
            assert run['duration']>=60
        if name=='idle-auto-idle':
            assert run['elapsed']>=300
        output[name]=dict(job=task['id'],sharedSteps=expected,versions=versions)
    access = data('access-checks')
    assert access['seat'] and not access['cabinG'] and not access['errors'] and not access['api']
    for what in ('door','chair'):
        before,inside,after=access[what]
        assert before['actor']==inside['actor']==after['actor'] and inside['view'] and not after['view']
    visit = data('visit-checks')
    assert not visit['errors'] and not visit['calls'] and visit['input'] and visit['sameJob']
    assert visit['reload'][0]['id']==visit['reload'][1]['id']
    return output

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs=set()
    def handle_starttag(self,tag,attrs):
        for k,v in attrs:
            if k in ('href','src','poster'):
                self.refs.add(v)

def verify_delivery():
    gallery=Links()
    gallery.feed((root/'index.html').read_text(encoding='utf8'))
    gallery.refs.update(re.findall(r'\]\(([^)]+)\)',(root/'README.md').read_text(encoding='utf8')))
    for ref in gallery.refs - {'evidence/verification.json'}:
        assert (root/ref).is_file() and (root/ref).stat().st_size>0,ref
    videos=data('media')
    assert len(videos)==8
    for name,meta in videos.items():
        assert (ev/name).stat().st_size==meta['bytes']
    regression=data('regression/browser')
    assert regression['immutableAcrossMidnight'] and not regression['errors'] and not regression['network']
    files=sorted((ev/'regression').glob('*.docx'))
    assert len(files)==2
    for file in files:
        assert hashlib.sha256(file.read_bytes()).hexdigest()==regression[file.name]
        with zipfile.ZipFile(file) as z:
            assert not z.testzip() and 'word/document.xml' in z.namelist()
    return dict(links=len(gallery.refs), videos=len(videos), docs=[f.name for f in files])

if __name__=='__main__':
    result = {q:verify_snapshot(q) for q in ['low','high']}
    result['jobs']=verify_jobs()
    result['delivery']=verify_delivery()
    (ev/'verification.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
    print('PASS',result['delivery'])
