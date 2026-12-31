import argparse, json, pathlib, functools, http.server, threading, time, sys
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright
root=pathlib.Path(sys.argv[1]).resolve();cwd=pathlib.Path.cwd();vehicles=sorted((cwd/'qa-cars').glob('*/*.glb'))
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/body/';out=root/'qa-32';out.mkdir(exist_ok=True)
def worker(tasks):
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-sandbox','--disable-background-timer-throttling'])
  page=b.new_page(viewport={'width':960,'height':660});errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
  page.goto(url,timeout=60000,wait_until='domcontentloaded');page.wait_for_function('window.__bodylab?.state.metrics?.parts?.length>0',timeout=100000);page.evaluate('()=>{__bodylab.renderer.setPixelRatio(.35);__bodylab.renderer.setAnimationLoop(null)}')
  for path in tasks:
   res={'car':path.stem};t=time.time();errs.clear()
   try:
    page.locator('#file').set_input_files(str(path));page.wait_for_function('(name)=>document.getElementById("projectName")?.textContent.includes(name)&&window.__bodylab?.parts().length>0&&!document.getElementById("busy").classList.contains("show")',arg=path.stem,timeout=120000)
    page.evaluate('()=>{if(__bodylab.state.p.enabled.canards)throw Error("canards enabled on import")}')
    page.wait_for_function('!!__bodylab.scan()?.shellFit',timeout=120000)
    res.update(page.evaluate('''()=>{const B=__bodylab,C=B.scan(),P=B.parts();return {size:[C.L,C.W,C.H],canards:P.filter(p=>p.family==='canards').map(p=>p.id),fit:C.canardFit?.map(r=>({id:r.id,wrap:r.wrap,custom:r.custom,lineTrim:Math.max(...(r.linearTrimMm||[0]))})),unchecked:C.shellFit?.unchecked,notes:C.generationSkipped?.map(n=>({id:n.id,reason:n.reason})),nonfinite:P.flatMap(p=>p.group.children).filter(m=>m.geometry?.attributes.position?.array.some(v=>!Number.isFinite(v))).length}}'''))
   except Exception as e:res['error']=str(e)[:250]
   finally:
    res['pageErrors']=errs[:];res['seconds']=round(time.time()-t,1);(out/(path.stem+'.json')).write_text(json.dumps(res,indent=2));print(res['car'],len(res.get('canards',[])),res.get('unchecked'),res.get('error'),res['seconds'],flush=True)
  b.close()
with ThreadPoolExecutor(max_workers=3) as ex:list(ex.map(worker,[vehicles[i::3] for i in range(3)]))
