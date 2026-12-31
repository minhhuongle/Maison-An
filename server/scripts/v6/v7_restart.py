from pathlib import Path
import requests,time,subprocess,secrets,sys
import json
root=Path(__file__).resolve().parents[3]
api='http://127.0.0.1:15601/api/aurelia/'
origin='http://127.0.0.1:15600'
def session():
 s=requests.Session();s.trust_env=False;s.headers.update({'x-maisonan-request':'1'})
 return s
def run(option):
 r=session().post(origin+'/'+option,headers={'Origin':origin,'X-Maison':'launcher'},timeout=90)
 assert r.ok,r.status_code
 print(option,r.status_code,flush=True)
def stop():
 run('stop')
 for _ in range(60):
  try:session().get(api+'catalog',timeout=1)
  except requests.ConnectionError:return
  time.sleep(.25)
 raise RuntimeError('pre-existing service was left intact')
def count():
 script="""const {PrismaClient}=require('@prisma/client');
 const db=new PrismaClient({datasources:{db:{url:'file:'+require('path').resolve('.audit-demo/v6/demo.db').replaceAll('\\\\','/')}}});
 db.workspaceState.findUniqueOrThrow({where:{namespace:'aurelia/access'}}).then(r=>{
 const email=require('fs').readFileSync(0,'utf8');
 console.log(JSON.stringify((r.payload.accounts.$maisonanMap??r.payload.accounts.$luxoraMap).filter(([,a])=>a.email===email).map(([,a])=>({phone:a.phone,country:a.country}))));
 }).finally(()=>db.$disconnect())"""
 assert (root/'.audit-demo/v6/demo.db').is_file()
 return json.loads(subprocess.run(['node','-e',script],cwd=root,input=user['email'],text=True,capture_output=True,check=True).stdout)
if __name__=='__main__':
 run('hotel')
 s=session()
 assert s.get(api+'catalog').json()['demoRegistration']
 pwd=secrets.token_urlsafe(18)
 user={'name':'Khách QA','country':'VN','phone':'098'+str(secrets.randbelow(9000000)+1000000),'email':'v7+'+secrets.token_hex(8)+'@yahoo.com','password':pwd,'confirmPassword':pwd}
 assert len(count())==0
 r=s.post(api+'register',json=user);assert r.ok,r.status_code
 ch=r.json()
 assert len(count())==0
 r=s.post(api+'verify',json={'id':ch['id'],'otp':ch['demoCode']})
 assert r.ok and r.json()['verified']
 profile=s.get(api+'me').json()
 assert profile['membership']['tier']=='MEMBER'
 before=count()
 assert len(before)==1 and before[0]['country']=='VN' and before[0]['phone']=='+84'+user['phone'][1:]
 print('PASS before 0, challenge 0, after 1, active Member, E164 and country saved',flush=True)
 assert s.post(api+'logout',json={}).ok
 stop()
 run('hotel')
 q=session()
 assert q.post(api+'login',json={'email':user['email'],'password':pwd}).json()['verified']
 assert q.get(api+'me').json()['id']==profile['id'] and len(count())==1
 print('PASS launcher restart, DB 1, V6 demo login and same profile')
 assert q.post(api+'logout',json={}).ok
 assert not session().post(origin+'/stop').ok
 assert session().get('http://127.0.0.1:14602/showcase.html').ok
 print('PASS rejects untrusted stop, existing simulation still running')
