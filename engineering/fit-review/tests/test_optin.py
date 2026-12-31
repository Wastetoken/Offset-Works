import http.server,threading,json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
base=Path(sys.argv[1]).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *args,**kw:Quiet(*args,directory=str(base),**kw));threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 pg=b.new_page(viewport={'width':1260,'height':800},accept_downloads=True);err=[];pg.on('pageerror',lambda e:err.append(str(e)))
 pg.goto(f'http://127.0.0.1:{server.server_port}/body/',wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__bodylab?.parts().length>0',timeout=180000)
 def state():return pg.evaluate('''()=>({preset:__bodylab.state.p.preset,enabled:__bodylab.state.p.enabled.canards,canards:__bodylab.parts().filter(p=>p.family==="canards").map(p=>p.id),unchecked:__bodylab.scan().shellFit?.unchecked})''')
 def wait():pg.wait_for_function('!__bodylab.canardEditor.pending()&&!document.getElementById("busy").classList.contains("show")',timeout=180000)
 initial=state();print('startup',initial,flush=True);assert not initial['enabled'] and not initial['canards']
 pg.screenshot(path=str(base/'startup.png'))
 pg.locator('#v32CanardOpen').click();wait();assert not state()['canards'];pg.locator('#v32Start').click();wait();assert not state()['canards']
 pg.locator('#v32Enabled').check();wait();installed=state();print('explicit install',installed,flush=True);assert installed['enabled'] and len(installed['canards'])==2
 pg.locator('[data-tab="kit"]').click();pg.locator('#bladeCount').select_option('0');wait();assert not state()['canards']
 # all 14 actual preset controls; activate a blade before one kit switch
 # to test that kit changes do not auto-install previous design.
 pg.locator('#bladeCount').select_option('1');wait()
 ids=pg.locator('[data-preset]').evaluate_all('(e)=>e.map(x=>x.dataset.preset)');print('presets',ids,flush=True)
 R=[]
 for preset in ids:
  button=pg.locator('[data-preset="'+preset+'"]');
  if not button.is_visible():button.locator('xpath=ancestor::details/summary').click();
  button.click();wait();d=state();R.append(d);print(preset,d['enabled'],len(d['canards']),flush=True);assert not d['enabled'] and not d['canards'],d
 # new vehicle
 file=Path.cwd()/'qa-cars/Nissan/Nissan 350Z.glb';pg.locator('#file').set_input_files(str(file));pg.wait_for_function('document.getElementById("projectName").textContent.includes("350Z")&&!document.getElementById("busy").classList.contains("show")',timeout=180000)
 last=state();assert not last['canards'] and not last['enabled'];print('import',last,flush=True)
 (base/'optin-test.json').write_text(json.dumps({'startup':initial,'installed':installed,'presets':R,'import':last,'errors':err},indent=2));print('errors',err,flush=True)
 b.close()
