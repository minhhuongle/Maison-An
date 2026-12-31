from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import json

base=Path(__file__).resolve().parents[3]
out=base.parent/'docs/maison-an-v7/evidence'
def test(browser,hour):
    ctx=browser.new_context(viewport={'width':1366,'height':768},record_video_dir=base/'.audit-demo/v7')
    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://127.0.0.1:14677/') else r.abort())
    p=ctx.new_page()
    errors=[]
    p.on('pageerror',lambda e:errors.append(e.name))
    p.on('request',lambda r:errors.append('PMS') if '/api/' in r.url else None)
    l=p.locator
    state=lambda:p.evaluate("JSON.parse(localStorage.getItem('maisonan.simulation.free.v3'))")
    def click(label):l('[aria-label="'+label+'"]').first.click(timeout=12000)
    def open_chat():
        if not l('.ma-screen').count():
            click('Túi đồ')
            click('Điện thoại')
        l('.ma-screen').wait_for()
        if l('.ma-apps').count():l('.ma-apps button').first.click()
        if not l('.ma-screen form').count():l('.ma-screen .ma-line').first.click()
    def send(text):
        l('.ma-screen form input').fill(text)
        click('Gửi')
        expect(l('.ma-screen form input')).to_have_value('')
        print(state()['minute']%1440,text,flush=True)
    try:
        p.goto('http://127.0.0.1:14677/#trai-nghiem-3d')
        l('.sim-stage canvas').wait_for(timeout=50000)
        l('.sim-stage').evaluate("n=>n.scrollIntoView({block:'center',behavior:'instant'})")
        click('Đồ họa')
        l('[data-quality=low]').click()
        click('Chế độ trải nghiệm')
        l('[data-mode-choice=management]').click()
        l('[name=player]').fill('Bối')
        l('.lx-welcome input[type=time]').fill(hour)
        l('[data-profile] button').click()
        click('Tạm dừng')
        start=state()['minute']
        assert start%1440==(17 if hour=='00:17' else 540)
        open_chat()
        send('Đi họp nhé')
        expect(l('.ma-screen')).to_contain_text('Mời những bộ phận')
        assert not state()['meetings']
        click('Cất điện thoại')
        click('Tiếp tục')
        p.wait_for_function("start=>JSON.parse(localStorage.getItem('maisonan.simulation.free.v3')).minute>=start+7",arg=start,timeout=42000)
        click('Tạm dừng')
        assert state()['minute']==start+7
        open_chat()
        send('Tất cả bộ phận')
        if hour=='00:17':
            expect(l('.ma-screen')).to_contain_text('09:00')
            assert not state()['meetings']
            send('Ừ em')
        rows=state()['meetings']
        assert len(rows)==1 and len(rows[0]['participants'])==10
        print('invited',rows[0]['participants'],rows[0]['start']%1440,flush=True)
        p.screenshot(path=out/('meeting-'+hour.replace(':','')+'.jpg'))
        if hour=='00:17':
            send('Hủy đi')
            send('Mời CFO và Marketing lên tầng 2 lúc 09:00')
            send('Thêm HR, bỏ Finance, dời 10 giờ')
            m=state()['meetings'][-1]
            assert sorted(m['participants'])==['A19','A25'] and m['start']%1440==600
            send('Chưa duyệt đâu')
            assert len(state()['business']['proposals'])==0
            click('Home')
            l('.ma-apps button').nth(1).click()
            expect(l('.ma-screen')).to_contain_text('10:00')
            p.screenshot(path=out/'calendar.jpg')
            click('Home')
            open_chat()
            send('Khoan họp')
            send('di hop nhe')
            send('huy di')
            send('tat ca bo phan')
            assert len(state()['meetings'])==2
        else:
            click('Gọi')
            expect(l('.ma-screen')).to_contain_text('Đang gọi',timeout=15000)
            click('Kết thúc')
            first=state()['calls'][-1]
            assert first['state']=='ended' and first['participants']==['A05']
            l('.ma-screen article button').filter(has_text='Đã kết thúc').first.click()
            expect(l('.ma-screen')).to_contain_text('Đang gọi',timeout=15000)
            p.screenshot(path=out/'redial.jpg')
            click('Kết thúc')
            last=state()['calls'][-1]
            assert last['state']=='ended' and last['id']!=first['id'] and last['participants']==first['participants']
            assert len(state()['meetings'])==1
            print('PASS group routed to A05, hang up, redial by history, no duplicate meeting',flush=True)
        assert not errors,errors
        print('PASS phone',hour,flush=True)
    except Exception:
        p.screenshot(path=base/'.audit-demo/v7/phone-diagnostic.jpg')
        raise
    finally:ctx.close()
    p.video.save_as(out/('meeting-'+hour.replace(':','')+'.webm'))
with sync_playwright() as driver:
    b=driver.chromium.launch(channel='msedge',headless=True,args=['--enable-unsafe-swiftshader','--disable-background-networking'])
    import sys
    if '--redial' not in sys.argv:test(b,'00:17')
    test(b,'09:00')
    b.close()
