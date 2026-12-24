"""Check Vietnamese captions and real local English Web Speech events in Edge."""
from verify import bench, hook

def run(pw, url):
    browser = bench.launch(pw)
    page = bench.init(browser, url, 1280, 800)
    page.add_init_script(hook)
    page.add_init_script("""
    const synth = speechSynthesis;
    const voices = synth.getVoices.bind(synth), speak = synth.speak.bind(synth);
    // Exercise the English-only path even on machines with Vietnamese installed.
    synth.getVoices = () => voices().filter(v => /^en-/i.test(v.lang) && v.localService);
    window.readings = [];
    synth.speak = u => {
      if (u.text.trim()) {
        const item = {text:u.text, lang:u.lang, voice:u.voice?.name};
        readings.push(item);
        for (const event of ['start','end','error']) {
          u.addEventListener(event, e => item[event] = e.error || true);
        }
        u.volume = 0;
      }
      speak(u);
    };
    """)
    try:
        bench.openhotel(page, url)
        page.wait_for_function('speechSynthesis.getVoices().length>0', timeout=8000)
        bench.profile(page, 'management', '18:05')
        bench.btn(page, 'Sảnh lễ tân')
        offer = page.locator('[data-offer]')
        offer.wait_for(timeout=90000)
        caption = page.locator('.ma-head-line').filter(has_text='Em đề xuất phòng').first.inner_text()
        print('Caption', caption, flush=True)
        page.wait_for_function("readings.some(r=>r.text.includes('May I suggest')&&(r.end||r.error))",timeout=25000)
        lines = page.evaluate('readings')
        print(lines, flush=True)
        speech = next(r for r in lines if 'May I suggest' in r['text'])
        assert speech.get('start') and speech.get('end') and speech['lang'].startswith('en-')
        assert all(r['voice'] and r['lang'].startswith('en-') for r in lines)
        assert caption.split(',')[0].split()[-1] in speech['text']
        assert caption.split('giá ')[1].split()[0].replace('.',',') in speech['text']
        assert not page.calls and not page.errors, (page.calls,page.errors)
    finally:
        browser.close()

if __name__ == '__main__':
    bench.with_site(run)
