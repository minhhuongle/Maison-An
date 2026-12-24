"""Isolated WorkReport browser regression with the actual simulation and local storage."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import json
import subprocess

from playwright.sync_api import sync_playwright

base = Path(__file__).resolve().parents[3]
target = base.parent / "docs/maison-an-v8.1/evidence"
target.mkdir(parents=True, exist_ok=True)
source = """
import {createRoot} from 'react-dom/client'
import {useSyncExternalStore} from 'react'
import {WorkReport} from './WorkReport'
import {Workspace} from './workspace'
const board = new Workspace(localStorage)
if (!board.data.profile) {
  board.setProfile('Bối','Chị',535)
  board.tick(1140-535)
}
function Report(){
  useSyncExternalStore(board.subscribe,board.snapshot)
  return <WorkReport board={board} allowReview={location.pathname==='/desktop'}/>
}
createRoot(document.getElementById('root')).render(<Report/>)
"""
bundle = """
require('esbuild').buildSync({
  stdin: {contents:require('fs').readFileSync(0,'utf8'),loader:'tsx',
    resolveDir:require('path').resolve('client/src/pages/hotel-tour/management/simulation')},
  bundle:true,jsx:'automatic',outfile:process.argv[1],platform:'browser'
})
"""
html = """<!DOCTYPE html><html lang="vi"><meta charset="utf-8">
<link rel="stylesheet" href="/qa.css"><div id="root"></div><script src="/qa.js"></script></html>"""

class Static(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path in ('/desktop', '/observe'):
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.end_headers()
            self.wfile.write(html.encode())
        else:
            super().do_GET()

with TemporaryDirectory() as directory:
    subprocess.run(['node','-e',bundle,str(Path(directory)/'qa.js')],cwd=base,input=source.encode(),check=True)
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Static,directory=directory)) as web, sync_playwright() as pw:
        Thread(target=web.serve_forever,daemon=True).start()
        origin = 'http://127.0.0.1:'+str(web.server_port)
        browser = pw.chromium.launch(channel='msedge',headless=True)
        page = browser.new_page(viewport=dict(width=820,height=760))
        errors,external = [],[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        def local(route):
            if route.request.url.startswith(origin+'/'):
                route.continue_()
            else:
                external.append(True)
                route.abort()
        page.route('**/*',local)
        def open_marketing(path):
            page.goto(origin+path)
            page.get_by_label('Bộ phận báo cáo').select_option('marketing')
            page.get_by_label('Lọc báo cáo').select_option('open')
        fields = page.locator('textarea')
        open_marketing('/observe')
        assert fields.count()==0
        open_marketing('/desktop')
        assert fields.count()==2
        page.locator('article details:has(textarea) summary').first.click()
        confirm = page.get_by_role('button',name='Xác nhận nghiệm thu ca tối').first
        assert confirm.is_disabled()
        proof='Đã kiểm hai mẫu trà chiều theo thực đơn bếp xác nhận.'
        fields.first.fill(proof)
        assert confirm.is_enabled()
        page.screenshot(path=target/'night-input.png',full_page=True)
        confirm.click()
        assert fields.count()==1
        open_marketing('/desktop')
        assert fields.count()==1
        page.get_by_label('Kỳ báo cáo').select_option(index=1)
        assert fields.count()==0
        assert page.locator('article > details').count()==2
        page.locator('summary').filter(has_text='Nhật ký sau chốt').click()
        page.get_by_text(proof,exact=False).last.wait_for()
        page.screenshot(path=target/'night-frozen.png',full_page=True)
        assert not errors and not external
        (target/'night-ui.json').write_text(json.dumps(dict(marketingAt17=2,openAfterReload=1,
            readOnlyObserver=True,snapshotReadOnly=True,external=external,errors=errors)),encoding='utf8')
        print('WorkReport: observer read-only, 2 at cutoff, 1 after review and reload, snapshot unchanged')
        browser.close()
        web.shutdown()
