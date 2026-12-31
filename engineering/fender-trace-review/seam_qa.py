import pathlib,sys,json,http.server,threading,base64
from playwright.sync_api import sync_playwright
root=pathlib.Path(sys.argv[1]).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**k:Quiet(*a,directory=str(root),**k));threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-sandbox'])
 page=b.new_page(viewport={'width':1700,'height':980});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(f'http://127.0.0.1:{server.server_port}/body/',wait_until='domcontentloaded',timeout=120000);page.wait_for_function('window.__bodylab?.parts().length>0',timeout=180000)
 path=pathlib.Path('qa-cars/Toyota/Toyota Corolla AE86.glb').resolve();page.locator('#file').set_input_files(str(path));page.wait_for_function('document.getElementById("projectName").textContent.includes("AE86")&&!document.getElementById("busy").classList.contains("show")',timeout=180000)
 page.wait_for_function('!__bodylab.canardEditor.pending()',timeout=180000)
 page.evaluate('()=>__bodylab.renderer.setAnimationLoop(null)')
 print('AE86 loaded',flush=True)
 for front in [True,False]:
  for side in [-1,1]:
   for cut in [True,False]:
    data=page.evaluate('([f,s,c])=>__bodylab.seamSnap(f,s,c)',[front,side,cut]);(root/f'{front}-{side}-{cut}.png').write_bytes(base64.b64decode(data.split(',')[1]))
 page.evaluate('()=>__bodylab.seamSnap(true,1,true)')
 info=page.evaluate('()=>__bodylab.seamInfo()');info['errors']=errors;(root/'seam-test.json').write_text(json.dumps(info,indent=2));print('done',errors,flush=True)
 b.close()
