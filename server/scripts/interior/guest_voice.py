"""Run on a static build in an isolated profile. Speech events are test doubles."""
from datetime import datetime
from verify import bench, hook, mock

def test(pw, url):
    browser = bench.launch(pw)
    page = bench.init(browser, url, 1280, 810)
    page.add_init_script(hook)
    page.add_init_script(mock)
    bench.tag = 'guest-voice'
    bench.ev = bench.ev / datetime.now().strftime('guest-%Y%m%d-%H%M%S')
    bench.ev.mkdir()
    print('Evidence', bench.ev, flush=True)
    loc = page.locator

    def say(phrase):
        bench.click(page, '[data-guest-mic]')
        page.evaluate('text=>mic.result(text)', phrase)

    def go(target):
        bench.btn(page,'Điểm tương tác')
        bench.click(page,'[data-target='+target+']')

    try:
        bench.openhotel(page, url)
        bench.profile(page, 'guest')
        go('doors')
        say('Xin chào')
        assert 'thảm đỏ' in loc('.guest-voice [role=status]').inner_text()
        say('Vào đại sảnh')
        page.wait_for_selector('.sim-stage[data-stage=lobby]')
        go('desk')
        page.wait_for_selector('.ma-sale fieldset')
        assert 'mô phỏng' not in loc('body').inner_text().lower()
        bench.shot(page, 'reception')
        bench.btn(page, 'English')
        bench.center(page)
        assert 'Simulation only' not in loc('.ma-sale').inner_text()
        bench.click(page, '[data-guest-mic]')
        assert page.evaluate("mic.lang==='en-US'")
        page.evaluate("mic.result('I have a room reservation')")
        page.wait_for_selector('.ma-sale form input')
        bench.shot(page, 'english')
        bench.btn(page, 'Tiếng Việt')
        bench.center(page)
        bench.click(page, '.ma-sale header button:first-child')
        bench.click(page, '[data-guest-mic]')
        assert page.evaluate("mic.lang==='vi-VN'")
        page.evaluate("mic.result('Tôi muốn đặt phòng',false)")
        assert not loc('[data-room-id]').count()
        page.evaluate("mic.result('Tôi muốn đặt phòng cho hai người')")
        assert loc('[data-room-id]').count()
        assert loc('.ma-sale input[type=number]').input_value() == '2'
        assert page.evaluate("spoken.some(s=>s.includes('phòng phù hợp'))")
        bench.shot(page, 'rooms')
        say('Cho tôi vé hồ bơi')
        assert loc('[data-service-choice=pool]').get_attribute('aria-pressed') == 'true'
        say('Tôi đã đặt phòng AN-0001')
        assert loc('.ma-sale form input').input_value() == 'AN-0001'
        bench.click(page, '[data-guest-mic]')
        page.evaluate("mic.onerror({error:'not-allowed'})")
        assert 'cấp quyền' in loc('.guest-voice [role=status]').inner_text()
        field = loc('.guest-voice input')
        field.fill('Trà chiều')
        field.press('Enter')
        assert loc('[data-service-choice=tea]').get_attribute('aria-pressed') == 'true'
        page.set_viewport_size(dict(width=390,height=844))
        bench.center(page)
        assert loc('.ma-sale').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        bench.shot(page, 'mobile')
        bench.click(page, '[data-guest-mic]')
        bench.click(page, '.ma-sale header button:last-child')
        page.wait_for_selector('.ma-sale',state='detached')
        assert page.evaluate("mic===null")
        assert not page.calls and not page.errors, (page.calls, page.errors)
        print('PASS guest voice events, typed fallback, room and ticket selections, cleanup, static isolation')
    except Exception:
        print(page.errors, page.calls, flush=True)
        page.screenshot(path=bench.ev/'guest-voice-debug.jpg')
        raise
    finally:
        browser.close()

if __name__=='__main__':
    bench.with_site(test)
