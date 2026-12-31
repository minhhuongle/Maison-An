import openpyxl,sqlite3,json,os,pathlib,bcrypt
if not __debug__:raise RuntimeError('Verification requires Python assertions')
def rows():
 for idx,f in enumerate(['D:/MAISONAN_Aurelia_Danh_Sach_Tai_Khoan_Test.xlsx','D:/MAISONAN_Danh_Sach_Tai_Khoan_RBAC.xlsx']):
  if not pathlib.Path(f).exists(): f=f.replace("MAISONAN","LUXORA")
  book=openpyxl.load_workbook(f,data_only=True,read_only=True)
  sheets=['MAISONAN Accounts RBAC'] if idx else ['Tai_Khoan_Khach_Hang','Tai_Khoan_Quan_Tri_MAISONAN']
  for k,s in enumerate(book[t if t in book.sheetnames else t.replace("MAISONAN","LUXORA")] for t in sheets):
   group='R' if idx else 'A' if k else 'K'
   first=5 if idx else 2
   for i,r in enumerate(list(s.values)[first-1:10 if idx else 6 if k else 16],first):
    yield {'ref':group+str(i),'email':r[4 if idx else 3].lower().strip(),'password':r[5 if idx else 4],'name':r[1 if idx else 2],**(dict(code=r[1],phone=str(r[5]),tier=r[6],spent=r[7],visits=r[8],room=r[9],food=r[10]) if group=='K' else {})}
  book.close()
def db(name): return sqlite3.connect(pathlib.Path(name).resolve().as_uri()+'?mode=ro',uri=True)
def check(file):
 c=db(file)
 accounts=json.loads(c.execute("select payload from WorkspaceState where namespace='aurelia/access'").fetchone()[0])['accounts']
 customers=dict(accounts.get('$maisonanMap',accounts.get('$luxoraMap',[])))
 print(file,'guest_auth',len(customers),'users',c.execute('select count(*) from Users').fetchone()[0],'profiles',c.execute('select count(*) from CustomerProfiles').fetchone()[0])
 for r in rows():
  em=r['email'];v=next((v for k,v in customers.items() if k.endswith('/'+em)),{})
  user=c.execute('select id,roleCode,scopeLevel,status,passwordHash from Users join UserAssignments on Users.id=userId where email=?',(em,)).fetchone()
  profile=c.execute('select guestId,loyaltyTier,totalSpent,nights from CustomerProfiles where email=?',(em,)).fetchall()
  guest=r['ref'].startswith('K')
  ph=v.get('passwordHash') if guest else user[4] if user else None
  status=v.get('status') if guest else user[3] if user else None
  matched=bool(ph and bcrypt.checkpw(r['password'].encode(),ph.encode()))
  linked=guest and any(row[0]==v.get('id')==r['code'] for row in profile)
  print(r['ref'],'guest' if guest else 'staff',status or 'absent',('linked' if linked else 'unlinked' if profile else 'no CRM') if guest else '/'.join(user[1:3]) if user else 'no assignment','match' if matched else 'mismatch' if ph else 'no auth')
 c.close()

if __name__=='__main__':
 import sys,subprocess
 os.chdir(pathlib.Path(__file__).resolve().parents[3])
 records=list(rows())
 assert len(records)==len({r['email'] for r in records})==26
 assert sum(r.get('spent',0) for r in records)==964800000 and sum(r.get('visits',0) for r in records)==49
 assert all(r['phone'].startswith('0') for r in records[:15])
 src=pathlib.Path('.audit-demo/demo.db')
 target=src.parent/'v6'/src.name
 assert not src.is_symlink() and src.resolve().parent==pathlib.Path.cwd()/'.audit-demo'
 assert target.resolve()==pathlib.Path.cwd()/target and not target.parent.is_junction()
 if '--apply' not in sys.argv:
  for file in ['server/prisma/dev.db',src]+([target] if target.exists() else []): check(file)
 else:
  import socket
  with socket.socket() as probe:probe.bind(('127.0.0.1',15601))
  target.parent.mkdir(exist_ok=True)
  source=db(src)
  assert source.execute("select count(*) from WorkspaceState where namespace in ('local-demo-sample-passwords-v1','system-audit-demo-v1')").fetchone()[0]==2
  if not target.exists():
   backup=target.parent/'baseline.db'
   if not backup.exists():
    with sqlite3.connect(backup) as b: source.backup(b)
   assert not backup.is_symlink() and backup.resolve().parent==target.resolve().parent
   with sqlite3.connect(target) as t: db(backup).backup(t)
  else:
   assert target.stat().st_nlink==1
   import uuid
   with sqlite3.connect(target.parent/('snapshot-'+uuid.uuid4().hex+'.db')) as b: db(target).backup(b)
  source.close()
  child=subprocess.run(['node','--import','tsx','server/scripts/v6/provision.ts'],input=json.dumps(records).encode(),env={**os.environ,'MAISONAN_AUDIT_RUN':'v6'})
  sys.exit(child.returncode)
