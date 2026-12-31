import json,pathlib,functools,http.server,threading,time,sys,base64
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright
root=pathlib.Path(sys.argv[1]).resolve();cwd=pathlib.Path.cwd();mode=sys.argv[2] if len(sys.argv)>2 else 'default'
vehicles=sorted((cwd/'qa-cars').glob('*/*.glb'))
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/body/';out=root/('matrix-'+mode);out.mkdir(exist_ok=True)
def worker(tasks):
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-sandbox','--disable-background-timer-throttling'])
  page=b.new_page(viewport={'width':1120,'height':680});errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
  page.goto(url,timeout=60000,wait_until='domcontentloaded');page.wait_for_function('window.__bodylab?.state.metrics?.parts?.length>0',timeout=100000);page.evaluate('()=>{__bodylab.renderer.setAnimationLoop(null)}')
  for path in tasks:
   t=time.time();errs.clear()
   try:
    page.locator('#file').set_input_files(str(path));page.wait_for_function('(name)=>document.getElementById("projectName")?.textContent.includes(name)&&window.__bodylab?.parts().length>0&&!document.getElementById("busy").classList.contains("show")',arg=path.stem,timeout=120000)
    # actual import default first; all kit selections if requested.
    presets=['V Wide'] if mode=='default' else page.evaluate('()=>{document.querySelector("#leftTabs [data-tab=kit]").click();return [...document.querySelectorAll("[data-preset]")].map(x=>x.dataset.preset)}')
    for preset in presets:
     res={'car':path.stem,'kit':preset};key=path.stem+'--'+preset
     if (out/(key+'.json')).exists():continue
     try:
      if mode!='default':page.evaluate('(preset)=>[...document.querySelectorAll("[data-preset]")].find(p=>p.dataset.preset===preset).click()',preset)
      page.wait_for_function('!!__bodylab.scan()?.shellFit&&!__bodylab.canardEditor.pending()',timeout=120000)
      res.update(page.evaluate('''()=>{const B=__bodylab,C=B.scan(),P=B.parts(),a=B.exterior.audit();return {parts:P.length,canards:P.filter(p=>p.family==='canards').length,unchecked:C.shellFit?.unchecked,fitNotes:C.generationSkipped?.map(n=>({id:n.id,reason:n.reason})),audit:a.parts.map(p=>({id:p.id,samples:p.samples,exposed:p.exposed,maxMm:p.maxMm,points:p.points.slice(0,12)})),nonfinite:P.flatMap(p=>p.group.children).filter(m=>m.geometry?.attributes.position?.array.some(v=>!Number.isFinite(v))).length}}'''))
      for view,id,tag in [('front',None,'front'),('side',None,'side'),('3d','Front_Fender_L_Full_Panel','fender')]:
       if mode!='default' and tag=='fender':continue
       data=page.evaluate('([view,id])=>__bodylab.qaSnap(view,id)',[view,id]);(out/(key+'-'+tag+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
     except Exception as e:res['error']=str(e)[:400]
     res['pageErrors']=errs[:];res['seconds']=round(time.time()-t,1);(out/(key+'.json')).write_text(json.dumps(res,indent=2));print(res['car'],preset,res.get('parts'),len(res.get('unchecked') or []),sum(x['exposed'] for x in res.get('audit',[])),res.get('error'),flush=True)
   except Exception as e:print('import failed',path.stem,str(e)[:300],flush=True)
  b.close()
with ThreadPoolExecutor(max_workers=3) as ex:list(ex.map(worker,[vehicles[i::3] for i in range(3)]))
