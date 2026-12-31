import json,pathlib,functools,http.server,threading,time,sys
from playwright.sync_api import sync_playwright
root=pathlib.Path(sys.argv[1]).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root));threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1060,'height':680});errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
 page.goto(f'http://127.0.0.1:{server.server_port}/body/',wait_until='domcontentloaded',timeout=120000);page.wait_for_function('window.__bodylab?.parts().length>0',timeout=180000);page.evaluate('()=>{__bodylab.renderer.setPixelRatio(.35);__bodylab.renderer.setAnimationLoop(null);document.querySelector("#leftTabs [data-tab=kit]").click()}')
 ids=page.locator('[data-preset]').evaluate_all('(e)=>e.map(x=>x.dataset.preset)');out=[]
 for id in ids:
  errs.clear();page.evaluate('(id)=>[...document.querySelectorAll("[data-preset]")].find(e=>e.dataset.preset===id).click()',id)
  page.wait_for_function('!__bodylab.canardEditor.pending()',timeout=150000)
  plan=page.evaluate('()=>__v36TraceAll()');page.wait_for_function('!__bodylab.canardEditor.pending()',timeout=150000)
  data=page.evaluate('()=>({audit:__v36Audit(),enabled:__bodylab.state.p.enabled,preset:__bodylab.state.p.preset})')
  data.update(request=id,plan=plan,pageErrors=errs[:]);out.append(data);print(id,len(data['audit']['fenders']),data['audit']['unchecked'],errs,flush=True)
  (root/'preset-audit.json').write_text(json.dumps(out,indent=2))
 b.close()
