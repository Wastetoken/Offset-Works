"""Run against the combined app served from the repo root on port 8000."""
import os
from playwright.sync_api import sync_playwright

sizes = [(320, 590), (360, 670), (390, 706), (844, 390)]
inspect_controls = """root => [...root.querySelectorAll(
 'header button,header select,.tabs button,.viewbar button,.mobileViews,.views button,.nodeTools button'
)].filter(el=>{
 const r=el.getBoundingClientRect(), w=root.ownerDocument.documentElement.clientWidth;
 return r.width && (r.left<-.5 || r.right>w+.5 || el.scrollWidth>el.clientWidth+2);
}).map(el=>el.id||el.textContent)"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                 args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport=dict(width=390, height=706), is_mobile=True, has_touch=True)
    page.set_default_timeout(150000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(os.getenv('OFFSET_URL', 'http://localhost:8000/'), wait_until='domcontentloaded')
    for studio in ('wheels', 'body', 'tunnel'):
        page.locator('#tab-' + studio).tap()
        frame = page.frame_locator('#frame-' + studio)
        frame.locator('#stage').wait_for()
        for width, height in sizes:
            page.set_viewport_size(dict(width=width, height=height))
            page.wait_for_timeout(200)
            clipped = page.locator('body').evaluate(inspect_controls)
            clipped += frame.locator('body').evaluate(inspect_controls)
            assert not clipped, (studio, width, clipped)
        page.set_viewport_size(dict(width=390, height=706))
        if studio == 'wheels':
            frame.locator('#cutShortcut').tap()
            frame.locator('#fitView').tap()
            canvas = frame.locator('#drawing')
            assert canvas.bounding_box()['height'] > 420
            # Capture orange handles from the same canvas the user touches.
            bounds = canvas.evaluate("""c=>{
              const p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
              let left=c.width,right=0;
              for(let j=0;j<p.length;j+=4)if(p[j]===255&&p[j+1]===129&&p[j+2]===76){
                const x=(j/4)%c.width;left=Math.min(left,x);right=Math.max(right,x)
              }
              return (right-left)/c.width;
            }""")
            assert bounds > .65, bounds
            frame.locator('#cutDone').tap()
            for pattern in ('Turbine','Fork','Diamond','Twin slots'):
                frame.locator('[data-preset="'+pattern+'"]').tap()
                frame.locator('#cutDone').tap()
            assert 'of 2' in frame.locator('#sketchHelp').text_content()
        if studio == 'body':
            frame.locator('.mobileViews').select_option('map')
            frame.locator('#zoneFit').tap()
            assert frame.locator('#draft').bounding_box()['height'] > 420
            frame.locator('.mobileViews').select_option('3d')
        print(studio, 'passed', flush=True)
    browser.close()
    assert not errors, errors
