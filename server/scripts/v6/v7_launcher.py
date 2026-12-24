"""Check launcher failures in a disposable copy. No PMS, Vite or Ollama processes are started."""
from pathlib import Path
import http.server
import os
import socket
import subprocess
import tempfile
import threading
import time
import requests

root=Path(__file__).resolve().parents[3]
env={**os.environ,'MAISON_NO_OPEN':'1'}
client=requests.Session()
client.trust_env=False
def port():
    with socket.socket() as s:
        s.bind(('127.0.0.1',0))
        return s.getsockname()[1]
class Foreign(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'/src/showcase.tsx' if self.path=='/showcase.html' else b'foreign')
    def log_message(self,*args):pass
def test():
    with tempfile.TemporaryDirectory(prefix='maison-launch-test-') as tmp:
        t=Path(tmp)
        fake=http.server.HTTPServer(('127.0.0.1',0),Foreign)
        thread=threading.Thread(target=fake.serve_forever,daemon=True)
        thread.start()
        occupied=str(fake.server_port)
        launcher=str(port())
        url='http://127.0.0.1:'+launcher
        for name in ['node_modules/.prisma/client/index.js','node_modules/vite/bin/vite.js','node_modules/tsx/dist/loader.mjs']:
            path=t/name
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_text("process.exit(1)")
        for rel in ['server/scripts/launcher.mjs','server/scripts/system-audit/paths.mjs']:
            path=t/rel
            path.parent.mkdir(parents=True,exist_ok=True)
            content=(root/rel).read_text(encoding='utf8').replace('15600',launcher)
            for number in ['15601','14602','4788']:
                content=content.replace(number,occupied)
            path.write_text(content,encoding='utf8')
        cmd=['node','server/scripts/launcher.mjs']
        proc=subprocess.Popen(cmd,cwd=t,env=env,stdout=subprocess.DEVNULL)
        def action(name):
            return client.post(url+'/'+name,headers={'Origin':url,'X-Maison':'launcher'},timeout=20)
        try:
            for _ in range(200):
                try:
                    if client.get(url,timeout=2).ok:break
                except requests.ConnectionError:time.sleep(.1)
            assert proc.poll() is None
            duplicate=subprocess.run(cmd,cwd=t,env=env,capture_output=True,timeout=35)
            assert duplicate.returncode==0 and url in duplicate.stdout.decode()
            assert action('hotel').status_code==503
            assert not (t/'.audit-demo/v6/demo.db').exists()
            print('PASS second launcher reuses first, missing DB blocks guest, no database created')
            db=t/'.audit-demo/v6/demo.db'
            db.parent.mkdir(parents=True,exist_ok=True)
            db.write_bytes(b'only a test marker')
            r=action('pms')
            assert r.status_code==503 and 'đang bận' in r.content.decode()
            view=action('sim')
            assert view.ok and 'thuật toán' in view.content.decode() and view.headers['X-Maison-URL'].endswith('#trai-nghiem-3d')
            assert action('stop').ok and client.get('http://127.0.0.1:'+occupied).text=='foreign'
            assert db.read_bytes()==b'only a test marker'
            print('PASS occupied HTTP listener preserved, offline AI fallback, launch link, safe stop. Ports and unavailable services simulated.')
        finally:
            proc.terminate()
            proc.wait(timeout=10)
            fake.shutdown()
            fake.server_close()
if __name__=='__main__':test()
