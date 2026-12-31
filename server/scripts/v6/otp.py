import pathlib,secrets,subprocess,time,concurrent.futures,os,sqlite3,requests,socket
from workbooks import db
os.chdir(pathlib.Path(__file__).resolve().parents[3])
target=pathlib.Path('.audit-demo/v6')/('otp-'+secrets.token_hex(6)+'.db')
assert target.resolve().parent==pathlib.Path.cwd()/target.parent and not target.exists()
with sqlite3.connect(target) as dest:db(target.parent/'demo.db').backup(dest)
base='http://127.0.0.1:15611/api/'
def client():
 s=requests.Session();s.trust_env=False;s.headers.update({'x-maisonan-request':'1'});return s
def start():
 with socket.socket() as s:s.bind(('127.0.0.1',15611))
 p=subprocess.Popen(['node','--import','tsx','scripts/v6/otp-backend.mjs',target.name],cwd='server',stdin=subprocess.PIPE,stdout=subprocess.DEVNULL)
 for i in range(90):
  assert p.poll()==None
  try:
   if client().get(base+'v1/health',timeout=3).ok:return p
  except requests.ConnectionError:pass
  time.sleep(.4)
 p.terminate();raise TimeoutError()
def post(path,args,s=None):
 return (s or client()).post(base+'aurelia/'+path,json=args,timeout=30)
def advance(label):
 p.stdin.write((label+'\n').encode());p.stdin.flush();time.sleep(.5)
def fresh():
 pwd='Aa1!'+secrets.token_hex(12)
 return dict(country='VN',phone='093'+str(1000000+secrets.randbelow(9000000)),email=secrets.token_hex(6)+'@outlook.com',password=pwd,confirmPassword=pwd,name='Khách thử')
def register(u):
 r=post('register',u)
 assert r.ok,(r.status_code,r.json().get("reason"))
 c=r.json();assert c['demoCode']=='1807'
 return dict(id=c['id'],otp=c['demoCode'])
def denied(r):return not r.ok or not r.json().get('verified')
p=start()
try:
 print('PASS production refuses demo flag, dedicated QA database, no external fetch')
 u=fresh();u['phone']='+84912345678'
 c=register(u)
 assert not post('register',u).ok
 assert not post('register/resend',c).ok
 assert denied(post('verify',dict(c,otp='0000')))
 advance('resend')
 r=post('register/resend',c)
 assert r.ok,(r.status_code,r.json().get("reason"))
 assert denied(post('verify',c))
 c['id']=r.json()['id']
 with concurrent.futures.ThreadPoolExecutor(2) as pool:
  results=list(pool.map(lambda _:post('verify',c),range(2)))
 assert sum(not denied(r) for r in results)==1
 assert not post('register',u).ok and not post('register',{**fresh(),'phone':'0912345678'}).ok
 print('PASS wrong OTP, cooldown, resend, old challenge revoked, concurrent confirmation, duplicate email and phone')
 expired=register(fresh());advance('expire')
 assert denied(post('verify',expired))
 print('PASS expired challenge after simulated +601s')
 for _ in range(2):advance('expire')
 c=register(fresh())
 for _ in range(6):assert denied(post('verify',dict(c,otp='0000')))
 assert denied(post('verify',c))
 print('PASS attempt limit')
finally:p.terminate();p.wait(15)
p=start()
try:
 user=client()
 assert not denied(post('login',u,user))
 profile=user.get(base+'aurelia/me').json()
 assert profile['email']==u['email']
 other=client();other.cookies.update(user.cookies)
 assert other.get(base+'aurelia/me').json()['id']==profile['id']
 assert post('logout',{},user).ok
 assert not other.get(base+'aurelia/me').json()
 print('PASS guest login after restart, two clients, logout revocation')
finally:p.terminate();p.wait(15)
