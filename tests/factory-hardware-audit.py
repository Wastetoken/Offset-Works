"""All 30 factory catalog choices require no user files. Run against local or live Wheel Studio."""
import argparse,os,json,struct,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--url',default='http://127.0.0.1:8127/wheels/');ap.add_argument('--output',default='/tmp/offset-hardware-proof');a=ap.parse_args();out=Path(a.output);out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 pg=b.new_page(viewport={'width':1400,'height':1000},accept_downloads=True);errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
 pg.goto(a.url);pg.wait_for_function('window.__offsetWorks?.factoryCatalog')
 def tab(t):
  pg.locator('[data-tab='+t+']').click()
  text=pg.locator('#leftContent').inner_text().lower()
  assert not any(x in text for x in ('import required','import original','local model library','private model compatibility','choose files','preview remains','built in','built-in','factory model','ready to mount and export')),text
  assert pg.locator('#leftContent input[type=file]').count()==0
 def select(k,v):
  pg.locator('[data-key='+k+']').select_option(v)
  pg.wait_for_function('([k,v])=>__offsetWorks.state()[k]===v',arg=[k,v])
 def geom(component,id,attr):
  pg.wait_for_function('([c,id,a])=>__offsetWorks.root.children.find(x=>x.userData.component===c)?.children.some(m=>m.userData[a]===id)',arg=[component,id,attr],timeout=60000)
  return pg.evaluate("""([c,id,a])=>{let result=[],has=false;for(const m of __offsetWorks.root.children.find(x=>x.userData.component===c).children){if(m.userData[a]!==id)continue;has=true;const g=m.geometry,p=g.attributes.position;let h=2166136261,finite=true,deg=0,norm=0;for(let j=0;j<p.count;j++){const x=p.getX(j),y=p.getY(j),z=p.getZ(j);finite&&=Number.isFinite(x+y+z);for(const k of [x,y,z])h=Math.imul(h^Math.round(k*1e4),16777619);if(g.attributes.normal){let n=g.attributes.normal;if(Math.hypot(n.getX(j),n.getY(j),n.getZ(j))<.01)norm++}}const i=g.index,n=i?.count||p.count;for(let j=0;j<n;j+=3){let k=i?i.getX(j):j,l=i?i.getX(j+1):j+1,m=i?i.getX(j+2):j+2;const ax=p.getX(l)-p.getX(k),ay=p.getY(l)-p.getY(k),az=p.getZ(l)-p.getZ(k),bx=p.getX(m)-p.getX(k),by=p.getY(m)-p.getY(k),bz=p.getZ(m)-p.getZ(k);if(Math.hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)<1e-9)deg++;}result.push({name:m.name,hash:h,finite,tri:n/3,deg,norm});}return {has,result}}""",[component,id,attr])
 tab('hardware')
 for key,component,count in [('lugModel','lugs',12),('valveModel','valve',9),('valveCapModel','valve',1)]:
  ids=pg.locator('[data-key='+key+'] option').evaluate_all('(es)=>es.map(e=>e.value).filter(Boolean)');assert len(ids)==count
  hashes=set()
  for v in ids:
   select(key,v);r=geom(component,v,'factoryHardware');assert r['has'];assert all(m['finite'] and m['tri']>0 and m['deg']==0 and m['norm']==0 for m in r['result']),r
   sig=tuple(m['hash'] for m in r['result']);assert sig not in hashes,(key,v);hashes.add(sig)
   print(key,v,[(m['name'],m['tri'],m['deg'],m['norm']) for m in r['result']],flush=True)
  tab('hardware')
 select('lugModel','bulge_acorn_lug_nut');select('valveModel','moto-d_90_degree_valve_stem');select('valveCapModel','valve_caps')
 pg.wait_for_timeout(500);tab('hardware');pg.screenshot(path=str(out/'hardware-desktop.png'))
 # Recover the reported saved selection and legacy private flag, without any imported asset.
 pg.evaluate("""()=>{const s=__offsetWorks.state();s.tirePrivate=true;s.tireEnabled=true;s.tireModel='toyo_proxes_r888r';localStorage.setItem('offset-works-v1',JSON.stringify(s))}""");pg.reload();pg.wait_for_function('window.__offsetWorks?.factoryCatalog')
 assert pg.evaluate('__offsetWorks.state().tirePrivate')==False
 tab('hardware');geom('lugs','bulge_acorn_lug_nut','factoryHardware');geom('valve','moto-d_90_degree_valve_stem','factoryHardware');geom('valve','valve_caps','factoryHardware')
 tab('tires')
 ids=pg.locator('[data-key=tireModel] option').evaluate_all('(es)=>es.map(e=>e.value).filter(Boolean)');assert len(ids)==8
 for v in ids:
  select('tireModel',v);pg.wait_for_function('id=>__offsetWorks.root.children.find(x=>x.userData.component==="tire")?.children[0]?.userData.factoryCatalog===id',arg=v,timeout=120000)
 select('tireModel','toyo_proxes_r888r');pg.wait_for_function('()=>__offsetWorks.root.children.find(x=>x.userData.component==="tire")?.children[0]?.userData.factoryCatalog==="toyo_proxes_r888r"')
 assert not pg.evaluate('__offsetWorks.checks()'),pg.evaluate('__offsetWorks.checks()')
 with pg.expect_download(timeout=180000) as dl:pg.locator('#export').click()
 glb=out/'factory-hardware.glb';dl.value.save_as(glb);data=glb.read_bytes();n=struct.unpack_from('<I',data,12)[0];doc=json.loads(data[20:20+n]);nodes=doc['nodes'];exported={n.get('extras',{}).get('factoryHardware') for n in nodes};assert {'bulge_acorn_lug_nut','moto-d_90_degree_valve_stem','valve_caps'}<=exported,exported
 assert any(n.get('extras',{}).get('factoryCatalog')=='toyo_proxes_r888r' for n in nodes)
 pg.set_viewport_size({'width':390,'height':844});tab('hardware');pg.screenshot(path=str(out/'hardware-mobile.png'));tab('tires');pg.screenshot(path=str(out/'tires-mobile.png'))
 assert not errs,errs
 print('PASS: all 30 factory choices; legacy reload; real GLB export',len(data),'bytes; mobile; no page errors',flush=True)
 b.close()
