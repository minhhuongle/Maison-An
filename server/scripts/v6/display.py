from playwright.sync_api import sync_playwright
from pathlib import Path
root=Path(__file__).resolve().parents[4]/'docs/maison-an-v7/evidence'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='msedge',headless=True,args=['--disable-background-networking','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 c=b.new_context(reduced_motion='reduce')
 c.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://127.0.0.1:14677') else r.abort())
 page=c.new_page()
 page.goto('http://127.0.0.1:14677/',wait_until='domcontentloaded',timeout=60000)
 h=page.locator('h1').first
 h.wait_for(timeout=30000)
 page.evaluate("document.fonts.ready")
 dev=c.new_cdp_session(page)
 dev.send('DOM.enable');dev.send('CSS.enable')
 for w,hgt in [(1366,768),(1920,1080),(390,844)]:
  page.set_viewport_size(dict(width=w,height=hgt))
  page.wait_for_timeout(750)
  heading=h.inner_text()
  config=h.evaluate("(n)=>({width:n.clientWidth,content:n.scrollWidth,height:n.clientHeight,full:n.scrollHeight,style:getComputedStyle(n).fontFamily})")
  node=dev.send('DOM.querySelector',dict(nodeId=dev.send('DOM.getDocument')['root']['nodeId'],selector='h1'))
  fonts=dev.send('CSS.getPlatformFontsForNode',node)['fonts']
  print(w,hgt,heading,config,[(f['familyName'],f['glyphCount']) for f in fonts],flush=True)
  h.screenshot(path=root/('font-'+str(w)+'.jpg'))
  assert config['width']+1>=config['content'] and config['height']+1>=config['full']
  assert 'Resort' in heading
 print(page.evaluate("""async()=>({recognition:!!(window.SpeechRecognition||window.webkitSpeechRecognition),localVoices:speechSynthesis.getVoices().filter(v=>v.localService&&/^vi/i.test(v.lang)).length,inputs:(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput').length})"""))
 b.close()
