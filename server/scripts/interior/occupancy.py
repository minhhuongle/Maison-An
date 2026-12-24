"""Browser checks against the actual instanced mattress geometry in an isolated GM session."""
from datetime import datetime
from arrivals import read_book
from verify import bench,hook,mock

def run(pw,url):
    browser=bench.launch(pw)
    bench.ev=bench.ev/datetime.now().strftime('occupancy-%Y%m%d-%H%M%S')
    bench.ev.mkdir()
    print(bench.ev,flush=True)
    bench.tag='gm'
    p=bench.init(browser,url,1366,820)
    p.add_init_script(hook)
    p.add_init_script(mock)
    p.add_init_script("""const original=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues=a=>a instanceof Uint32Array&&a.length===1?a.fill(7):original(a);
    window.peak=0;
    new MutationObserver(()=>peak=Math.max(peak,document.querySelectorAll('.ma-head-line').length))
     .observe(document,{subtree:true,childList:true});""")
    click=lambda selector:bench.click(p,selector)
    try:
        bench.openhotel(p,url)
        bench.profile(p,'management','18:05')
        p.wait_for_selector('[data-arrivals]')
        p.wait_for_function("three().scene.getObjectByName('bell-greeter')!==undefined")
        bench.btn(p,'Sảnh lễ tân')
        p.wait_for_selector('[data-return]')
        p.wait_for_function('world.serviceTime%1440>=1096')
        book=p.evaluate(read_book)
        visitors=book['arrivals']['guests']
        print('Occupancy',[(v['id'],v['phase'],v.get('room')) for v in visitors],flush=True)
        assert 6<=len(visitors)<=10
        assert sum(f['state']=='in' for f in book['folios'])>=5
        bench.shot(p,'lobby')
        assert p.evaluate("""()=>{
          const a=[...document.querySelectorAll('.ma-head-line')].filter(el=>getComputedStyle(el).visibility==='visible').map(el=>el.getBoundingClientRect());
          return a.every((r,i)=>a.slice(i+1).every(s=>r.right<=s.left||s.right<=r.left||r.bottom<=s.top||s.bottom<=r.top));
        }""")
        click('[data-watch-floor="0"]')
        p.wait_for_function("""()=>{
          let n=0;three().scene.traverseVisible(o=>{if(o.name.endsWith('/stay'))n++});return n>=5;
        }""",timeout=90000)
        p.wait_for_timeout(1300)
        print('Voice',p.evaluate('spoken.slice(-6)'),flush=True)
        assert p.evaluate("spoken.some(text=>text.includes('Kính chào'))")
        print('Max bubbles',p.evaluate('peak'),flush=True)
        assert p.evaluate('peak')<=3
        first=visitors[0]
        floor=int(first['room'][0])-1
        click('[data-watch-floor="'+str(floor)+'"]')
        p.wait_for_timeout(2100)
        bench.shot(p,'rest')
        result=p.evaluate("""id=>{
          const scene=three().scene,guest=scene.getObjectByName('visit/'+id+'/stay');
          const bedGroup=guest.parent.parent.parent;
          const mesh=bedGroup.getObjectByName('rooms').getObjectByName('box');
          const m=mesh.matrix.clone(),p=guest.getWorldPosition(guest.position.clone());
          let min=1000,y;
          for(let i=0;i<mesh.count;i++){
            mesh.getMatrixAt(i,m);
            if(Math.abs(m.elements[5]-.26)>.001||Math.abs(m.elements[10]-2.09)>.001)continue;
            const q=p.clone().setFromMatrixPosition(m).applyMatrix4(mesh.matrixWorld);
            const dist=Math.hypot(p.x-q.x,p.z-q.z);
            if(dist<min){min=dist;y=q.y+.13}
          }
          return {distance:min,deltaY:p.y+.28*.84-y,hip:guest.getObjectByName('pelvis').rotation.x}
        }""",first['id'])
        print('Bed contact',result,flush=True)
        assert result['distance']<.1 and abs(result['deltaY'])<.005 and result['hip']<-1.45
        p.wait_for_function("id=>!!three().scene.getObjectByName('visit/'+id+'/outHall')",arg=first['id'],timeout=130000)
        p.wait_for_function("""id=>{
          const guest=three().scene.getObjectByName('visit/'+id+'/outHall');
          return guest&&guest.position.y<.06&&guest.rotation.x===0&&guest.rotation.z===0&&
           Math.abs(guest.getObjectByName('pelvis').rotation.x)<.05;
        }""",arg=first['id'],timeout=30000)
        bench.shot(p,'upright')
        assert not p.calls and not p.errors,(p.calls,p.errors)
        print('Upright departure and session isolation OK',flush=True)
    except Exception:
        print(p.errors,p.calls,p.locator('.ma-hud').all_inner_texts(),flush=True)
        p.screenshot(path=bench.ev/'error.jpg')
        raise
    finally:
        browser.close()

if __name__=='__main__':
    bench.with_site(run)
