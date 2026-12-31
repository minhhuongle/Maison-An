from workbooks import *
import subprocess,time,requests,secrets,sys
root=pathlib.Path(__file__).resolve().parents[3]
os.chdir(root)
out=root.parent/'docs/maison-an-v7'
url='http://127.0.0.1:15601/api/'
def new():
 s=requests.Session();s.trust_env=False;s.headers['x-maisonan-request']='1'
 return s
def launch():
 import socket
 with socket.socket() as probe: probe.bind(('127.0.0.1',15601))
 p=subprocess.Popen(['node','--import','tsx','scripts/v6/backend.mjs'],cwd='server',stdout=subprocess.DEVNULL)
 for n in range(80):
  if p.poll()!=None:raise RuntimeError('start')
  try:
   if new().get(url+'v1/health',timeout=3).ok: return p
  except requests.ConnectionError:pass
  time.sleep(.4)
 p.terminate();raise RuntimeError('timeout')
def stop(p):
 p.terminate();p.wait(10)
def verify(r):
 s=new();ref=r['ref'];guest=ref.startswith('K');realm='aurelia/' if guest else 'auth/'
 a=s.post(url+realm+'login',json={k:r[k] for k in ('email','password')} )
 me=s.get(url+realm+'me')
 assert a.ok and me.ok and me.json(), (ref,a.status_code,me.status_code)
 if guest:
  g=me.json();assert g['id']==r['code'] and g['name']==r['name'] and g['phone']==r['phone']
  m=g['membership']
  assert m['stays']==r['visits'] and m['totalSpent']==r['spent'] and m['tier']=={'Thành viên':'MEMBER','Bạc':'SILVER','Vàng':'GOLD','Kim Cương':'DIAMOND'}[r['tier']],ref
  actual='Guest '+m['tier'];expected='Guest '+r['tier']
  assert s.get(url+'v1/context').status_code==401
  check='PMS 401'
 else:
  user=me.json()['user'];role=user['roleCode'];scope=user['scopeLevel']
  actual=role+' '+scope
  expected=['GROUP_OWNER GROUP','SYSTEM_QA GROUP','PROPERTY_GM PROPERTY','DEPARTMENT_MANAGER PROPERTY','DEPARTMENT_MANAGER PROPERTY','GROUP_OWNER GROUP','BRAND_MANAGER BRAND','PROPERTY_GM PROPERTY','DEPARTMENT_MANAGER PROPERTY','STAFF PROPERTY','FINANCE_AUDITOR GROUP'][[x['ref'] for x in list(rows())[15:]].index(ref)]
  assert expected==actual,ref
  c=s.get(url+'v1/context');assert c.ok,(ref,c.status_code)
  props=sorted(x['code'] for x in c.json()['hierarchy']['properties'])
  assert props==({'R6':['LGS','LPQ'],'R8':['LPQ'],'R9':['LGH']}.get(ref,['LGS'] if scope=='PROPERTY' else ['LGH','LGS','LPQ'])),(ref,props)
  check=','.join(props)
  if scope!='GROUP':
   blocked=s.get(url+'v1/context',params={'propertyId':'33333333-3333-4333-8333-33333333330'+('1' if ref=='R9' else '2')})
   assert blocked.status_code==403,(ref,blocked.status_code)
   check+=' · ngoài phạm vi 403'
  if ref in ['R9','A5','R10','A6','R8','A3']:
   action='rate-plans' if ref in ['R9','A5'] else 'reservations'
   bad=s.post(url+'v1/operations/'+action,json={})
   assert bad.status_code==403,(ref,bad.status_code)
   check+=' · '+action+' 403'
 cookie=s.cookies.copy();assert cookie
 assert s.post(url+realm+'logout',json={}).ok
 s.cookies=cookie
 old=s.get(url+realm+'me')
 assert old.json()==None if guest else old.status_code==401
 return [expected,actual,check]
def run():
 results={}; allrows=list(rows())
 for i in range(2):
  p=launch()
  try:
   for r in allrows:
    try: ans=verify(r)
    except Exception as e:
     print(r['ref'],type(e).__name__,e.args if isinstance(e,AssertionError) else '',flush=True);continue
    results.setdefault(r['ref'],[]).append(ans)
   print('Verified',i+1,sum(len(x)>i for x in results.values()),flush=True)
   for r,realm in [(allrows[0],'auth'),(allrows[-1],'aurelia')]:
    resp=new().post(url+realm+'/login',json={k:r[k] for k in ('email','password')})
    assert resp.status_code==401 if realm=='auth' else resp.json().get('verified')==False
  finally:stop(p)
 with (out/'accounts.md').open('w',encoding='utf8') as f:
  print('# Đối soát V7 trên dữ liệu demo V6\n\nK là Tai_Khoan_Khach_Hang. A là Tai_Khoan_Quan_Tri_MAISONAN. R là MAISONAN Accounts RBAC. Số sau chữ là dòng Excel. Mỗi lần thử dùng cookie mới, gọi me, xác minh phạm vi, đăng xuất rồi thử lại cookie cũ.\n\nDòng | Email | Cổng | Hồ sơ | Dự kiến | Thực tế | Kiểm tra | Login | Sau restart\n---|---|---|---|---|---|---|---|---',file=f)
  for r in allrows:
   a=results.get(r['ref'],[]);mask=r['email'][0]+'***@***.'+r['email'].split('.')[-1]
   print(' | '.join([r['ref'],mask,'Aurelia' if r.get('code') else 'Maison An',r.get('code','UserAssignment'),*(a[0] if a else ['—']*3),'PASS' if len(a)==2 else 'Xem log','PASS' if len(a)==2 else 'Xem log']),file=f)
 assert sum(map(len,results.values()))==52
if __name__=='__main__':run()
