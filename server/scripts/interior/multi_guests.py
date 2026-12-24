"""Local static build only. Check real movement and the browser synthesis contract with a voice fixture."""
from datetime import datetime
from verify import bench, hook, mock
from arrivals import read_book

def run(pw,url):
    b=bench.launch(pw)
    bench.ev=bench.ev/datetime.now().strftime('visitors-%Y%m%d-%H%M%S')
    bench.ev.mkdir()
    print(bench.ev,flush=True)
    bench.tag='gm'
    p=bench.init(b,url,1280,800)
    p.add_init_script(hook)
    p.add_init_script(mock+"""
    window.lines=[];window.cancels=0;
    speechSynthesis.cancel=()=>{cancels++};
    speechSynthesis.speak=u=>{
      if(u.text.trim())lines.push({text:u.text,rate:u.rate,pitch:u.pitch,lang:u.lang,cancels});
      u.onstart?.();setTimeout(()=>u.onend?.(),450);
    };""")
    btn=lambda label:bench.btn(p,label)
    click=lambda sel:bench.click(p,sel)
    try:
        bench.openhotel(p,url)
        bench.profile(p,'management','18:05')
        p.wait_for_selector('[data-arrivals]')
        book=p.evaluate(read_book)
        assert len(book['arrivals']['guests'])>=5
        assert p.evaluate("!!three().scene.getObjectByName('bell-standby/2')")
        btn('Chế độ trải nghiệm')
        click('[data-third-person]')
        p.wait_for_selector('.sim-stage[data-camera=follow]')
        p.locator('.sim-stage canvas').focus()
        before=p.evaluate('world.actor.at')
        p.keyboard.down('w')
        p.wait_for_function('a=>Math.hypot(world.actor.at[0]-a[0],world.actor.at[1]-a[1])>.06',arg=before)
        p.keyboard.up('w')
        print('WASD',before,p.evaluate('world.actor.at'),flush=True)
        slider=p.locator('[aria-label="Giờ khách sạn"]')
        slider.focus()
        p.keyboard.down('w')
        assert not p.evaluate("world.keys.has('w')")
        p.keyboard.up('w')
        p.locator('.sim-stage canvas').focus()
        bench.shot(p,'follow')
        btn('Sảnh lễ tân')
        p.wait_for_function('world.get().observation?.floor===1')
        p.wait_for_selector('[data-offer]',timeout=100000)
        print('Offer',p.locator('[data-offer]').inner_text(),flush=True)
        bench.shot(p,'desk')
        if p.locator('[data-confirm-visit]').count():
            click('[data-confirm-visit]')
        p.wait_for_selector('[data-offer]',state='detached')
        assert any(f['owner']=='walk-5' for f in p.evaluate(read_book)['folios'])
        click('[data-return]')
        btn('Mặt cắt các tầng')
        p.wait_for_function('world.get().observation?.floor===0')
        p.wait_for_function("""()=>{let rooms=0;three().scene.traverseVisible(o=>{if(o.name.startsWith('occupied/'))rooms++});return rooms>0}""")
        bench.shot(p,'section')
        click('[data-return]')
        btn('Mặt tiền')
        p.wait_for_selector('.sim-stage[data-camera=exterior]')
        btn('Chế độ trải nghiệm')
        click('[data-third-person]')
        p.wait_for_selector('.sim-stage[data-camera=follow]')
        btn('Chế độ trải nghiệm')
        click('[data-third-person]')
        p.wait_for_selector('.sim-stage[data-camera=exterior]')
        lines=p.evaluate('lines')
        print('Voice fixture',lines,flush=True)
        assert len(lines)>=2 and all(l['lang']=='vi-VN' and .95<=l['rate']<=1.05 for l in lines)
        assert all(l['cancels']>i for i,l in enumerate(lines))
        assert all('đồngồng' not in l['text'] for l in lines)
        assert not p.calls and not p.errors,(p.calls,p.errors)
        print('Observer, three shortcuts, initial occupancy, two bellboys, booking and automatic speech OK')
    except Exception:
        print(p.errors,p.calls,p.evaluate('lines'),p.locator('.ma-hud').all_inner_texts(),flush=True)
        p.screenshot(path=bench.ev/'error.jpg')
        raise
    finally:
        b.close()

if __name__=='__main__':
    bench.with_site(run)
