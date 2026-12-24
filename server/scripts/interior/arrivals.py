"""Exercise the GM HUD against a fresh isolated static profile with all API calls denied."""
from datetime import datetime
import sys
from verify import bench, hook

read_book = """async () => new Promise((resolve,reject)=>{
 const open=indexedDB.open('maison-an-stage-v83');
 open.onsuccess=()=>{
  const db=open.result;
  const request=db.transaction('books').objectStore('books').getAll();
  request.onsuccess=()=>{resolve(request.result[0]);db.close()};
  request.onerror=()=>reject(request.error);
 };
})"""

def run(pw, url):
    browser=bench.launch(pw)
    bench.ev=bench.ev/datetime.now().strftime('arrivals-%Y%m%d-%H%M%S')
    bench.ev.mkdir()
    print(bench.ev,flush=True)
    cases=[('rooms','18:05'),('tea','13:40'),('turnover','21:00')]
    for mode,clock in cases:
        if sys.argv[1] in dict(cases) and sys.argv[1]!=mode:
            continue
        page=bench.init(browser,url,1366,820)
        page.add_init_script(hook)
        page.add_init_script("""const rng=crypto.getRandomValues.bind(crypto);
        crypto.getRandomValues=a=>a instanceof Uint32Array&&a.length===1?a.fill(10):rng(a);""")
        bench.tag=mode
        def click(selector):
            bench.click(page,selector)
        def wait(phase):
            page.wait_for_selector('[data-following="'+phase+'"]',timeout=65000)
            print(mode,phase,page.locator('[data-following]').inner_text(),flush=True)
            bench.shot(page,phase)
        try:
            bench.openhotel(page,url)
            bench.profile(page,'management',clock)
            if mode=='turnover':
                slider=page.locator('[aria-label="Giờ khách sạn"]')
                slider.press('End')
                page.wait_for_function('world.serviceTime%1440<30',timeout=90000)
                # Use the actual clock control to jump ten hours into the morning.
                slider.evaluate("""el=>{
                  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,600);
                  el.dispatchEvent(new Event('input',{bubbles:true}));
                }""")
                page.keyboard.up('ArrowRight')
                page.wait_for_function('world.serviceTime%1440>=600',timeout=90000)
                click('[data-arrivals]')
                page.wait_for_selector('[data-visit=clean],[data-visit=inspect]',timeout=70000)
                click('[data-visit=clean] button,[data-visit=inspect] button')
                page.wait_for_selector('[data-following=clean],[data-following=inspect]')
                first=page.evaluate(read_book)['arrivals']['cleaning']
                bench.shot(page,'service')
                print('Room',first['room'],'in service',flush=True)
                page.locator('.ma-hud button').filter(has_text='3×').first.click()
                page.wait_for_selector('[data-following]',state='detached',timeout=90000)
                book=page.evaluate(read_book)
                assert any(r['folio']==first['folio'] and r['label']=='Đạt nghiệm thu' for r in book['rows'])
                assert first['room'] not in book['rooms']
                assert not page.errors and not page.calls,(page.errors,page.calls)
                print('Turnover and release OK',flush=True)
                continue
            click('[data-arrivals]')
            page.wait_for_selector('[data-follow-visit]')
            if mode=='tea':
                page.locator('[data-visit]').filter(has_text='Trà 14:00').first.locator('[data-follow-visit]').click()
            else:
                page.locator('[data-follow-visit]').nth(4).click()
            page.wait_for_selector('[data-following]',timeout=13000)
            owner=page.evaluate('world.get().observation.visit')
            if mode=='rooms':
                wait('escort')
                wait('hall')
                wait('deliver')
                book=page.evaluate(read_book)
                folio=next(f for f in book['folios'] if f['owner']==owner)
                assert folio['state']=='in'
                room=folio['room']
                page.wait_for_function("""room=>{
                  const scene=three().scene,door=scene.getObjectByName('door/'+room);
                  if(!door)return false;
                  const mesh=door.parent.getObjectByName('rooms').getObjectByName('box');
                  const matrix=mesh.matrix.clone();
                  for(let i=0;i<mesh.count;i++){
                    mesh.getMatrixAt(i,matrix);
                    const e=matrix.elements;
                    if(Math.abs(e[13]-.21)<.001&&Math.abs(e[12]-door.position.x)<.6&&
                       Math.abs(e[14]-door.position.z)<.6&&Math.abs(e[2])>.95)return true;
                  }
                  return false;
                }""",arg=room,timeout=9000)
                assert not page.locator('[data-speaker="Lễ tân"]').count()
                print('Door opened',room,flush=True)
                assert any(row['by']=='A35' for row in book['rows'])
            else:
                wait('teaServe')
                wait('teaSit')
                book=page.evaluate(read_book)
                assert any(f['owner']==owner and f['state']=='used' for f in book['folios'])
                assert any(row.get('item')=='tea' for row in book['rows'])
            assert not page.errors and not page.calls,(page.errors,page.calls)
            print(mode,'OK',flush=True)
        except Exception:
            print(page.errors,page.calls,page.locator('.ma-hud').all_inner_texts(),flush=True)
            page.screenshot(path=bench.ev/(mode+'-error.jpg'))
            raise
        finally:
            page.context.close()
    browser.close()

if __name__=='__main__':
    bench.with_site(run)
