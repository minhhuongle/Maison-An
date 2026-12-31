from playwright.sync_api import sync_playwright,expect
from pathlib import Path

out=Path(__file__).resolve().parents[4]/'docs/maison-an-v7/evidence'
with sync_playwright() as driver:
    b=driver.chromium.launch(channel='msedge',headless=True)
    p=b.new_page(viewport=dict(width=390,height=844))
    p.goto('http://127.0.0.1:15600/')
    expect(p.locator('button')).to_have_count(4)
    for key,target in [('pms','/maisonan'),('hotel','/aurelia-saigon'),('sim','/showcase.html#trai-nghiem-3d'),('hotel','/aurelia-saigon')]:
        with p.expect_response('http://127.0.0.1:15600/'+key,timeout=95000) as opening:
            p.locator('#'+key).click()
        assert opening.value.status==200,opening.value.status
        expect(p.locator('#'+key)).to_be_enabled(timeout=18000)
        url=p.locator('a').get_attribute('href')
        assert url.endswith(target)
        assert p.request.get(url).ok
        print('PASS',key,target,flush=True)
    p.screenshot(path=out/'start.jpg')
    b.close()
