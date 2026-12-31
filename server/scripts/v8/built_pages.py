"""Serve only built files. No business API or production credentials are used."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlsplit
import threading
import json
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[3]
output = root.parent / "docs/maison-an-v8/evidence"
summary = {}


class Web(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if urlsplit(self.path).path in ("/maisonan", "/aurelia-saigon", "/login"):
            self.path = "/index.html"
        super().do_GET()


def check(browser, folder, urls):
    site = root / "client" / folder
    assert (site / "index.html").is_file()
    server = ThreadingHTTPServer(("127.0.0.1", 0), lambda *a: Web(*a, directory=site))
    origin = "http://127.0.0.1:" + str(server.server_port)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        for path in urls:
            errors, foreign, business, fonts = [], [], [], set()
            page = browser.new_page(viewport={"width": 1366, "height": 768})
            page.set_default_timeout(60000)

            def filter_request(route):
                url = route.request.url
                if not url.startswith(origin + "/"):
                    foreign.append(urlsplit(url).hostname)
                    return route.abort()
                if urlsplit(url).path.startswith("/api/"):
                    business.append(route.request.method)
                    return route.abort()
                return route.continue_()

            page.route("**/*", filter_request)
            page.on("pageerror", lambda e: errors.append(e.name))
            page.on("response", lambda x: fonts.add(x.status) if ".woff2" in x.url else None)
            response = page.goto(origin + path, wait_until="domcontentloaded")
            assert response and response.ok
            page.wait_for_function("document.getElementById('root')?.innerText.trim().length>10")
            if folder == "dist-showcase":
                page.locator(".sim-stage canvas").first.wait_for()
            loaded = page.evaluate("""async () => {
              const out=[];
              for(const family of ['Inter','Plus Jakarta Sans']){
                for(const style of ['normal','italic']) {
                  const faces=await document.fonts.load(style+' 600 18px "' + family + '"','Quản trị Khách sạn & Resort 2026');
                  out.push(faces.filter(f=>f.status==='loaded').length);
                }
              }
              return out;
            }""")
            page.wait_for_timeout(600)
            summary[folder + path] = dict(status=response.status, fontFaces=loaded,
                fontHTTP=sorted(fonts), externalHosts=foreign, pageErrors=errors,
                blockedBusinessMethods=business)
            print(folder, path, loaded, sorted(fonts), len(foreign), len(errors), len(business),flush=True)
            assert min(loaded) >= 2 and fonts == {200}
            assert not errors
            if folder == "dist-showcase":
                assert not foreign and not business
            page.close()
    finally:
        server.shutdown()
        server.server_close()


with sync_playwright() as pw:
    edge = pw.chromium.launch(channel="msedge", args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    try:
        check(edge, "dist", ["/maisonan", "/aurelia-saigon"])
        check(edge, "dist-showcase", ["/lobby-3d/"])
    finally:
        edge.close()
        output.mkdir(parents=True, exist_ok=True)
        (output / "built-pages.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
