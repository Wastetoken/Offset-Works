"""Browser regression for catalog fallback, persistent imports and detailed reports.
Usage: CHROMIUM_PATH=/tmp/chromium python tests/diagnostics-audit.py --url http://127.0.0.1:8131 --assets ../tire-references
Run from canonical repository root with a static server; supplied GLBs are local only.
"""
import argparse, os
from pathlib import Path
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('--url',required=True);p.add_argument('--assets',required=True);p.add_argument('--output',default='/tmp/offset-diagnostics-proof');a=p.parse_args();out=Path(a.output);out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 context=b.new_context(viewport={'width':390,'height':844},accept_downloads=True)
 page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(a.url+'/wheels/');page.wait_for_function('window.__offsetWorks?.localAssets');page.locator('[data-tab=tires]').click()
 page.locator('[data-key=tireModel]').select_option('toyo_proxes_r888r')
 page.wait_for_function('__offsetWorks.root.children.find(x=>x.userData.component==="tire").children[0]?.userData.factoryCatalog==="toyo_proxes_r888r"',timeout=120000)
 page.locator("[data-tab=hardware]").click();page.locator("[data-key=tirePrivate]").check();page.locator("[data-tab=tires]").click()
 page.wait_for_function('__offsetWorks.root.children.find(x=>x.userData.component==="tire").children[0]?.userData.previewFor==="toyo_proxes_r888r"')
 assert 'factory model' in page.locator('[data-key=tireModel] option:checked').inner_text()
 assert 'built in' in page.locator('[data-local-status=tireModel]').inner_text()
 page.screenshot(path=str(out/'wheel-clean-mobile.png'))
 page.locator('#status').click()
 page.wait_for_function("document.querySelector('.od-summary')?.textContent.includes('meshes scanned')",timeout=120000)
 report=page.locator('#offset-diagnostics').inner_text()
 assert 'Toyo Proxes R888R' in report and 'original model is not present' in report and 'CURRENT GEOMETRY SCAN' in report
 page.screenshot(path=str(out/'wheel-details-mobile.png'))
 page.locator('#offset-diagnostics button',has_text='Close').click()
 # Missing source must not be exported as the original.
 page.evaluate("window.__offsetWorks.exportGLB('bridge').then(()=>{window.testExport='unexpected success'}).catch(e=>{window.testExport=e.message})")
 page.wait_for_function('window.testExport')
 assert 'Original models missing: Toyo Proxes R888R' in page.evaluate('window.testExport')
 assets=Path(a.assets)
 bundle=assets/'Offset-8-Tire-Catalog.zip'
 page.locator('[data-tab=hardware]').click();page.locator('#localAssetFiles').set_input_files(str(bundle) if bundle.exists() else [str(assets/'Tires.zip'),str(next(assets.glob('TOYO*.glb')))])
 page.wait_for_function('__offsetWorks.localAssets.available.size===8',timeout=120000)
 page.wait_for_function('__offsetWorks.root.children.find(x=>x.userData.component==="tire").children[0]?.userData.localAsset==="toyo_proxes_r888r"',timeout=120000)
 page.locator('[data-tab=tires]').click();assert 'Private model active' in page.locator('[data-local-status=tireModel]').inner_text()
 page.wait_for_timeout(500);page.screenshot(path=str(out/'wheel-proxes-mobile.png'))
 page.reload();page.wait_for_function('__offsetWorks?.localAssets?.available.size===8',timeout=120000)
 page.wait_for_function('__offsetWorks.root.children.find(x=>x.userData.component==="tire")?.children[0]?.userData.localAsset==="toyo_proxes_r888r"',timeout=120000)
 # Reproduce an actual invalid triangle in a test-only mesh; never mutate published assets.
 page.evaluate("""()=>{let root=__offsetWorks.root, m=root.children[0].children.find(x=>x.isMesh).clone(), g=m.geometry.clone();m.geometry=g;m.name='AUDIT injected bad index';g.setIndex([g.attributes.position.count+10,0,1]);root.add(m)}""")
 page.locator('#status').click();page.wait_for_function("document.querySelector('.od-summary')?.textContent.includes('meshes scanned')",timeout=120000)
 report=page.locator('#offset-diagnostics').inner_text()
 assert 'AUDIT injected bad index' in report and 'invalid vertex indices' in report and 'Triangle 0' in report,report[:2000]
 page.close()
 # Real benchmark Body Lab and Wind Lab.
 for app in ('body','tunnel'):
  page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(a.url+'/'+app+'/');page.wait_for_selector('#offset-diagnostics',state='attached',timeout=120000)
  if app=='body':page.wait_for_function('window.__bodylab?.parts()?.length>5',timeout=120000)
  else:page.wait_for_function("document.getElementById('nameA')?.textContent!=='Not loaded'",timeout=120000)
  page.locator('.offset-diag-trigger').click();page.wait_for_function("document.querySelector('.od-summary')?.textContent.includes('meshes scanned')",timeout=180000)
  report=page.locator('#offset-diagnostics').inner_text();assert 'CURRENT GEOMETRY SCAN' in report and 'meshes scanned' in report
  if app=='body':assert 'BODY PANEL FIT REPORT' in report and ('Warning' in report or 'PASSED' in report or 'NOT CHECKED' in report)
  else:assert 'IMPORT / NUMERICAL SOLVE STATUS' in report and 'Configuration A' in report
  page.screenshot(path=str(out/(app+'-details-mobile.png')))
  print(app, report[:900].replace('\n',' | '),flush=True);page.close()
 print('PASS: clean preview, original Proxes import and persistence, exact invalid-index location, body and tunnel mesh inspector. Browser errors:',errors,flush=True)
 assert not errors,errors
 b.close()
