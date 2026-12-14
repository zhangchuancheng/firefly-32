from pathlib import Path
from playwright.sync_api import sync_playwright
import sys

ROOT = Path(__file__).resolve().parents[1]
SC = ROOT/'tests'/'screens'
SC.mkdir(exist_ok=True)

def open_page(b, errors, size=(1440,900), touch=False, file=None):
    p = b.new_page(viewport=dict(width=size[0],height=size[1]),has_touch=touch,offline=True)
    p.on('pageerror',lambda e: errors.append(str(e)[:180]+str(e.stack)[:280]))
    p.on('console',lambda m: errors.append(m.text[:350]) if m.type=='error' else None)
    p.on('request',lambda r:errors.append(r.url[:100]) if r.url.startswith('http') else None)
    p.goto((file or ROOT/'萤火32.html').as_uri(),wait_until='load')
    if errors:raise RuntimeError(errors)
    try:p.wait_for_function('window.ready===true',timeout=11000)
    except Exception as ex:raise ValueError(errors or p.locator('#loading').text_content()) from ex
    p.set_default_timeout(5000)
    return p

def snap(p,n):
    p.screenshot(path=SC/(n+'.png'),full_page=True,animations='disabled')

def workspace(p,t):
    p.click('nav [data-tab='+t+']')

def gallery(p,prefix=''):
    for t in ['play','edit','chip','boot','nest']:
        workspace(p,t)
        p.wait_for_timeout(120)
        print(t,p.evaluate('[innerWidth,document.body.scrollWidth,document.documentElement.scrollHeight]'))
        snap(p,prefix+t)

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='msedge',headless=True)
        errors=[]
        try:
            page=open_page(browser,errors)
            gallery(page)
            mobile=open_page(browser,errors,(390,844),True)
            gallery(mobile,'phone-')
            if '--nest' in sys.argv:
                from interaction import verify_nest
                verify_nest(page)
            if '--test' in sys.argv:
                from interaction import check
                check(page,mobile)
            assert not errors,errors
            print('PASS · offline Edge',browser.version)
        finally:
            if errors:print(errors[:3])
            browser.close()

