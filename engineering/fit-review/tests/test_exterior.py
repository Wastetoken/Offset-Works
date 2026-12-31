import http.server,threading,json,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright
base=Path(sys.argv[1]).resolve()
cars=sys.argv[2:] or ['BMW','RX-7 FD','G35','Toyota Chaser','RX-7 FC3S','350Z']
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *args,**kw:Quiet(*args,directory=str(base),**kw));threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 pg=b.new_page(viewport={'width':1200,'height':760});err=[];pg.on('pageerror',lambda e:err.append(str(e)));pg.on('console',lambda m:print('console',m.type,m.text[:250],flush=True) if m.type=='error' else None)
 pg.goto(f'http://127.0.0.1:{server.server_port}/body/',wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__bodylab?.parts().length>0',timeout=180000)
 out=base/'visual-qa';out.mkdir(exist_ok=True)
 for name in cars:
  t=time.time();err.clear()
  if name!='BMW':
   f=next(Path.cwd().joinpath('qa-cars').glob('*/*'+name+'*.glb'))
   pg.locator('#file').set_input_files(str(f));pg.wait_for_function('(name)=>document.getElementById("projectName").textContent.includes(name)&&window.__bodylab?.parts().length>0&&!document.getElementById("busy").classList.contains("show")',arg=f.stem,timeout=180000)
   if name=='350Z':
    pg.locator('[data-tab="scan"]').click();pg.locator('#flipAlign').click();pg.wait_for_function('__bodylab.alignment.state.flip===true&&!document.getElementById("busy").classList.contains("show")',timeout=180000)
  d=pg.evaluate('''()=>{const c=__bodylab.scan(),p=__bodylab.parts(),r=__bodylab.exterior;let hits=[];for(const side of ["R","L","F","B","T"])for(let i=0;i<7;i++)for(let j=0;j<9;j++){const a=side==="R"||side==="L"?c.H*(.15+i*.08):c.W*(-.45+i*.15),b=side==="F"||side==="B"?c.H*(.1+j*.07):c.min.z+c.L*(.05+j*.1125);const h=r.query(side,a,b);if(h)hits.push({side,record:h.record.name,kind:h.kind,material:h.material,confidence:h.confidence,alignment:h.alignment})}return {parts:p.length,canards:p.filter(x=>x.family==="canards").length,unchecked:c.shellFit?.unchecked,notes:c.generationSkipped?.map(n=>({id:n.id,reason:n.reason})),probes:hits.length,lowConfidence:hits.filter(x=>x.confidence<.7).length,records:c.bodyRecords.length,owners:c.body.owners?.length,triangles:c.body.triangles,hits}}''')
  d['errors']=err[:];d['seconds']=round(time.time()-t,1);(out/(name+'.json')).write_text(json.dumps(d,indent=2))
  print(name,'parts',d['parts'],'canards',d['canards'],'unchecked',d['unchecked'],'notes',len(d['notes'] or []),'probes',d['probes'],'owners',d['owners'],'errors',err,flush=True)
  pg.locator('button[data-view=front]').click();pg.wait_for_timeout(300);pg.locator('#viewport').screenshot(path=str(out/(name+'-front.png')),timeout=90000)
  pg.locator('button[data-view=side]').click();pg.wait_for_timeout(300);pg.locator('#viewport').screenshot(path=str(out/(name+'-side.png')),timeout=90000)
 b.close()
