import pathlib,sys,json,http.server,threading,math,time
from playwright.sync_api import sync_playwright
root=pathlib.Path(sys.argv[1]).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**k:Quiet(*a,directory=str(root),**k));threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-sandbox'])
 page=b.new_page(viewport={'width':1700,'height':980});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(f'http://127.0.0.1:{server.server_port}/body/',wait_until='domcontentloaded',timeout=120000)
 page.wait_for_function('window.__bodylab?.parts().length>0',timeout=180000)
 print('loaded BMW',flush=True)
 def wait():page.wait_for_function('!__bodylab.canardEditor.pending()&&!document.getElementById("busy").classList.contains("show")',timeout=180000)
 path=pathlib.Path('qa-cars/Toyota/Toyota Corolla AE86.glb').resolve()
 page.locator('#file').set_input_files(str(path));page.wait_for_function('document.getElementById("projectName").textContent.includes("AE86")&&!document.getElementById("busy").classList.contains("show")',timeout=180000)
 wait();print('AE86 loaded',flush=True)
 page.locator('[data-view="map"]').click() if page.locator('[data-view="map"]').count() else page.get_by_role('button',name='Scan map').click()
 page.locator('#zoneSelect').select_option('rearFlareR');page.locator('#zoneFit').click()
 guide=page.evaluate('()=>__bodylab.trace.guide("rearFlareR")');state=page.evaluate('()=>__bodylab.state')
 print('guide',len(guide),guide[0],guide[-1],'axle',state['landmarks']['rZ'],state['landmarks']['ry'],flush=True)
 # Capture actual scan map. Draw with real pointer actions based on measured layout from QA hook.
 page.locator('#zoneSeed').click();page.screenshot(path=str(root/'AE86-edit-auto.png'))
 print('seeded',page.locator('#zoneFeedback').inner_text(),flush=True)
 # Get user style partial-height endpoints with an open rounded rectangular top.
 z,y=state['landmarks']['rZ'],state['landmarks']['ry']
 model=page.evaluate('''()=>{let s=__bodylab.state.landmarks,p=__bodylab.state.p;let K=Math.max(s.rr+.008,Math.min(s.rArch,s.rr+.065)+p.rearFlare.clearance/1000);return {K,z:s.rZ,y:s.ry}}''')
 print('wheel',model,flush=True)
 # screenshot-2-like open rail: side endpoints a little below/around axle, top above tire.
 K=model['K'];r=K+.105
 pts=[[z+r*math.cos(a),y+r*math.sin(a)] for a in [-.20,0,.23,.45,.68,.9,1.12,1.34,1.57,1.80,2.02,2.25,2.47,2.70,2.93,3.15,3.28]]
 vals=page.evaluate('''p=>({right:__bodylab.trace.validate("rearFlareR",p),left:__bodylab.trace.validate("rearFlareL",p),legacy:__bodylab.trace.validate("rearFlareR",[...p,[__bodylab.state.landmarks.rZ,__bodylab.state.landmarks.ry]]),reversed:__bodylab.trace.validate("rearFlareR",p.slice().reverse())})''',pts);print('valid',vals,flush=True);assert all(v=='' for v in vals.values())
 # QA-only injection for exact data, then use actual UI Apply; all event handlers still execute.
 page.locator('#zoneNew').click()
 coords=page.evaluate('p=>window.__traceTestCoords(p)',pts)
 for x,y_ in coords:page.mouse.click(x,y_)
 draft=page.evaluate('()=>window.__traceTestDraft()')
 print('actual pointer trace',len(draft),flush=True);assert len(draft)==len(pts)
 page.screenshot(path=str(root/'AE86-draft.png'))
 page.locator('#zoneCommit').click();wait()
 result=page.evaluate('''()=>({state:__bodylab.state.p.zoneOutlines,parts:__bodylab.parts().filter(p=>p.family==="rearFlare").map(p=>p.id),skipped:__bodylab.scan().generationSkipped,unchecked:__bodylab.scan().shellFit?.unchecked})''')
 print('applied',result['parts'],result['unchecked'],flush=True);assert len(result['parts'])>=2 and len(result['state']['rearFlareR'])==len(pts)
 page.screenshot(path=str(root/'AE86-applied.png'))
 # invalid segment enters wheel, exact red annotation and no change to existing applied recipe
 invalid=[q[:] for q in pts];invalid[8]=[z,y+K-.04]
 page.evaluate('p=>window.__traceTestSet(p)',invalid);page.screenshot(path=str(root/'AE86-invalid.png'))
 page.locator('#zoneCommit').click();msg=page.locator('#zoneFeedback').inner_text();assert 'Red segment' in msg;assert page.evaluate('()=>__bodylab.state.p.zoneOutlines.rearFlareR.length')==len(pts)
 print('invalid',msg,flush=True)
 page.locator('#zoneDiscard').click()
 page.get_by_role('button',name='Side',exact=True).click();page.screenshot(path=str(root/'AE86-result-side.png'))
 result['errors']=errors;result['validation']=vals;result['invalid']=msg
 (root/'trace-test.json').write_text(json.dumps(result,indent=2));print('page errors',errors,flush=True)
 b.close()
