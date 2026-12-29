"""Check clean and migrated saved-wheel startup, exact mesh equivalence, real warning retention."""
import os, argparse, json, subprocess
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('--url',required=True);a=p.parse_args()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 c=b.new_context(viewport={'width':1280,'height':800});page=c.new_page()
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 baseline=subprocess.check_output(['git','show','6c61d04f19d437a09a31e0e986a037e5b8753562:wheels/index.html'])
 page.route('**/startup-baseline.html',lambda route:route.fulfill(status=200,body=baseline,content_type='text/html'))
 def load(path=''):
  page.goto(a.url+'/'+path);page.wait_for_function('window.__offsetWorks?.root.children.length',timeout=120000)
 def state():return page.evaluate('__offsetWorks.state()')
 def check():return page.evaluate('__offsetWorks.checks()')
 def save(r):page.evaluate("r=>localStorage.setItem('offset-works-v1',JSON.stringify(r))",r)
 def signature():return page.evaluate("""()=>{const result=[];__offsetWorks.root.traverse(o=>{if(o.isMesh){const g=o.geometry;let h=2166136261;for(const a of [g.attributes.position.array,g.index?.array,g.attributes.normal?.array].filter(Boolean)){const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);for(let k=0;k<b.length;k++)h=Math.imul(h^b[k],16777619)}result.push([o.name,h,o.position.toArray(),o.quaternion.toArray(),o.scale.toArray()])}});return result}""")
 load();assert not check(),check();base=state()
 print('Fresh startup',page.locator('#status').inner_text(),flush=True)
 # Reconstruct the reported six-lug wheel dimensions with three stale auto-clamps.
 legacy={**base,'diameter':22,'width':15,'offset':10,'lugs':6,'pcd':110.4,'tireEnabled':True,'tireModel':'toyo_proxes_r888r','tireWidth':275,'tireAspect':35,'recess':26,'bowl':18}
 save(legacy);load('startup-baseline.html');before=check();print('Legacy warning reproduction:',before,flush=True);assert len(before)==3,before
 dims=page.evaluate('__offsetWorks.dimensions()');mesh=signature();save(legacy);load()
 assert not check(),check()
 assert len(page.evaluate('__offsetWorks.startupFitCorrections()'))==3
 assert dims==page.evaluate('__offsetWorks.dimensions()')
 assert mesh==signature(),'Mesh changed after reconciling saved fitted dimensions'
 assert all(state()[k]==legacy[k] for k in ['diameter','width','offset','lugs','pcd','bore','tireWidth','tireAspect','tireModel','finishes'])
 assert page.evaluate("JSON.parse(localStorage.getItem('offset-works-v1-before-fit-reconcile'))")==legacy
 print('Restored 22×15 275/35: zero warnings, exact mesh bytes unchanged; original saved recipe backed up',flush=True)
 page.locator('#status').click();page.wait_for_function("document.querySelector('.od-summary')?.textContent.includes('meshes scanned')",timeout=120000)
 report=page.locator('#offset-diagnostics').inner_text();assert '0 warnings' in report and 'Restored wheel' in report,report[:2000]
 page.locator('#offset-diagnostics button',has_text='Close').click()
 page.reload();page.wait_for_function('window.__offsetWorks?.root.children.length');assert not check();assert not page.evaluate('__offsetWorks.startupFitCorrections()')
 # Keep actual incompatible primary fitment flagged, not rewritten.
 bad={**base,'bore':110,'pcd':90};save(bad);load();assert state()['bore']==110 and state()['pcd']==90
 assert any('Center bore is constrained' in note for note in check()),check()
 print('True incompatible primary fitment still warned:',check(),flush=True)
 assert not errors,errors
 b.close()
