import http.server, threading,json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1]).resolve()
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:http.server.SimpleHTTPRequestHandler(*a,directory=str(root),**kw));threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 pg=b.new_page(viewport={'width':800,'height':600});pg.goto(f'http://127.0.0.1:{server.server_port}/body/',wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__bodylab?.qaSynthetic',timeout=180000)
 r=pg.evaluate('()=>__bodylab.qaSynthetic()');print(r,flush=True);(root/'synthetic-check.json').write_text(json.dumps(r,indent=2));assert r['mixedGroups'] and r['clippedReject'] and r['wheelExcluded']
 b.close()
