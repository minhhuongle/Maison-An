"""Smoke tests for the two hotels' entry surfaces using production files on loopback."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import time
from playwright.sync_api import sync_playwright

base = Path(__file__).resolve().parents[3]
out = base.parent/'docs/maison-an-v8.1/evidence'
out.mkdir(parents=True,exist_ok=True)
dist = base/'client/dist'

class Local(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass
    def do_GET(self):
        if self.path in ('/aurelia-saigon','/maisonan'):
            self.path+='/index.html'
        super().do_GET()

with ThreadingHTTPServer(('127.0.0.1',0),partial(Local,directory=str(dist))) as web, sync_playwright() as pw:
    Thread(target=web.serve_forever,daemon=True).start()
    origin='http://127.0.0.1:'+str(web.server_port)
    browser=pw.chromium.launch(channel='msedge',headless=True)
    results=[]
    for w,h in [(1366,768),(390,844)]:
        for broken in (False,True):
            page=browser.new_page(viewport=dict(width=w,height=h))
            failures=[]
            errors=[]
            def local(route):
                url=route.request.url
                if not url.startswith(origin+'/') or '/api/' in url:
                    route.abort()
                elif broken and '/aurelia-saigon/intro/' in url and route.request.resource_type=='image':
                    failures.append(True)
                    route.abort()
                else:
                    route.continue_()
            page.route('**/*',local)
            page.on('pageerror',lambda e:errors.append(str(e)[:100]))
            page.set_default_timeout(20000)
            start=time.monotonic()
            page.goto(origin+'/aurelia-saigon',wait_until='domcontentloaded')
            modal=page.locator('[data-cinematic-intro=hotel]')
            if not broken:
                modal.wait_for()
                assert not page.locator('[data-intro-skip]').count()
                page.wait_for_timeout(350)
                assert modal.evaluate('(el)=>el.getBoundingClientRect().height<=innerHeight+1 && el.getBoundingClientRect().width<=innerWidth+1')
                page.screenshot(path=out/f'welcome-{w}.jpg',quality=78)
            else:
                page.wait_for_timeout(1700)
                assert failures
            modal.wait_for(state='detached')
            page.locator('#top [data-open=login]').wait_for()
            assert page.evaluate('window.scrollY')==0
            page.locator('#top [data-open=login]').first.click()
            page.locator('[data-form=login]').wait_for()
            assert not errors,errors
            results.append(dict(width=w,assetFailures=len(failures),seconds=round(time.monotonic()-start,2),login=True))
            print(results[-1],flush=True)
            page.close()
        page=browser.new_page(viewport=dict(width=w,height=h),reduced_motion='reduce')
        page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url else r.abort())
        page.goto(origin+'/',wait_until='domcontentloaded')
        for lang in ('vi','en'):
            page.locator('.ed-language button[lang='+lang+']').first.click()
            page.locator('.ed[lang='+lang+']').wait_for()
            assert not page.locator('[data-cinematic-intro]').count()
            assert page.locator('.ed-hero h1').inner_text()
            assert page.locator('#cong-nghe').inner_text()
            page.evaluate('document.fonts.ready')
            links=page.locator('#doi-ngu a[href*="facebook.com/"]')
            assert links.count()==2
            for i,suffix in enumerate(('boiboi.0207/','viet.anh.349849')):
                a=links.nth(i)
                assert a.get_attribute('href')=='https://www.facebook.com/'+suffix
                assert a.get_attribute('target')=='_blank' and {'noopener','noreferrer'}.issubset(a.get_attribute('rel').split())
                a.focus()
                assert a.evaluate('(el)=>document.activeElement===el && el.scrollWidth<=el.clientWidth+1')
            page.locator('#doi-ngu').screenshot(path=out/f'founders-{w}-{lang}.jpg',quality=80)
            results.append(dict(width=w,lang=lang,founders=2))
            print(results[-1],flush=True)
        page.close()
    browser.close()
    web.shutdown()
    (out/'entry-checks.json').write_text(json.dumps(results,indent=1),encoding='utf8')
