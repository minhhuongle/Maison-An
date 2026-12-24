import subprocess,sys
from pathlib import Path
root=Path('client/scripts')
errors=[]
for name in ['work-v81','executive-v81','boundaries-v81','pa01-v8','session-v5','journey-v7','laptops-v3','simulation-72']:
 p=root/('verify-'+name+'.ts')
 a=p.read_text(encoding='utf-8-sig')
 import re
 a=re.sub(r'\.\./docs/maison-an-v[0-9.]+/evidence','../docs/maison-an-v8.2/evidence/regression',a)
 # Preserve the existing evidence directories.
 q=Path('.audit-demo/v82-check')/p.name
 q.parent.mkdir(parents=True,exist_ok=True)
 q.write_text(a.replace("from '../src/","from '../../client/src/"),encoding='utf8')
 print(name,flush=True)
 rc=subprocess.run(['node','--import','tsx',str(q)]).returncode
 if rc:errors.append(name)
print('Failures',errors)
sys.exit(bool(errors))
