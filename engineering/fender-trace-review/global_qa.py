import json,pathlib,functools,http.server,threading,time,sys,base64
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
  page=b.new_page(viewport={'width':1080,'height':680});errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
  page.goto(url,timeout=120000,wait_until='domcontentloaded');page.wait_for_function('window.__bodylab?.parts().length>0',timeout=180000);page.evaluate('()=>{__bodylab.renderer.setPixelRatio(.6);__bodylab.renderer.setAnimationLoop(null)}')
  def wait():page.wait_for_function('!__bodylab.canardEditor.pending()&&!document.getElementById("busy").classList.contains("show")',timeout=150000)
  for path in tasks:
   res={'car':path.stem};t=time.time();errs.clear()
   try:
    page.locator('#file').set_input_files(str(path));page.wait_for_function('(name)=>document.getElementById("projectName")?.textContent.includes(name)&&window.__bodylab?.parts().length>0&&!document.getElementById("busy").classList.contains("show")',arg=path.stem,timeout=150000);wait()
    res['default']=page.evaluate('()=>window.__v36Audit()')
    # Same dimensionless curve test on every import, never keyed by make or name.
    res['plan']=page.evaluate('()=>window.__v36TraceAll()')
    if res['plan']['errors']:raise ValueError(res['plan']['errors'])
    wait();res['custom']=page.evaluate('()=>window.__v36Audit()')
    for front in [True,False]:
     data=page.evaluate('(f)=>__bodylab.seamSnap(f,-1,true)',front);(out/(path.stem+('-front.png' if front else '-rear.png'))).write_bytes(base64.b64decode(data.split(',')[1]))
   except Exception as e:res['error']=str(e)[:400]
   res['pageErrors']=errs[:];res['seconds']=round(time.time()-t,1);(out/(path.stem+'.json')).write_text(json.dumps(res,indent=2));print(res['car'],res.get('default',{}).get('fenders'),res.get('custom',{}).get('fenders'),res.get('error'),res['seconds'],flush=True)
  b.close()
if len(sys.argv)>2:vehicles=[p for p in vehicles if p.stem in sys.argv[2:]]
with ThreadPoolExecutor(max_workers=min(3,len(vehicles))) as ex:list(ex.map(worker,[vehicles[i::3] for i in range(min(3,len(vehicles)))]))
