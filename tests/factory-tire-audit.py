from playwright.sync_api import sync_playwright
from pathlib import Path
import argparse,os
import json,struct
a=argparse.ArgumentParser();a.add_argument('--url',default='http://127.0.0.1:8136/wheels/');a.add_argument('--output',default='/tmp/factory-proof');a=a.parse_args();out=Path(a.output);out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 pg=b.new_page(viewport={'width':1400,'height':1000},accept_downloads=True)
 errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m: print('CONSOLE',m.text[:300],flush=True) if m.type=='error' else None)
 pg.goto(a.url);pg.wait_for_function('window.__offsetWorks?.factoryCatalog')
 pg.locator('[data-tab=tires]').click()
 ids=pg.locator('[data-key=tireModel] option').evaluate_all('(es)=>es.map(e=>e.value).filter(Boolean)')
 assert len(ids)==8
 assert pg.locator('#localAssetFiles').count()==0 and 'import' not in pg.locator('#leftContent').inner_text().lower()
 def mounted(id):pg.wait_for_function('id=>__offsetWorks.root.children.find(x=>x.userData.component==="tire")?.children[0]?.userData.factoryCatalog===id',arg=id,timeout=120000)
 def snap(id):
  for view in ['side','3d','front']:
   pg.locator('[data-view="'+view+'"]').click();pg.wait_for_timeout(250)
   pg.locator('#viewport').screenshot(path=str(out/(id+'-'+view+'.png')))
 for id in ids:
  pg.locator('[data-key=tireModel]').select_option(id);mounted(id)
  assert pg.locator('#leftContent input[type=file]').count()==0
  assert pg.locator('[data-key=tireModel] option:checked').inner_text()==pg.evaluate('id=>__offsetWorks.factoryCatalog.definitions.find(x=>x.id===id).label',id)
  q=pg.evaluate("""()=>{const w=__offsetWorks,f=w.tireFit(),m=w.root.children.find(x=>x.userData.component==='tire').children[0],g=m.geometry,p=g.attributes.position;let finite=true;for(let i=0;i<p.count;i++){const a=p.getX(i),b=p.getY(i),c=p.getZ(i);if(!Number.isFinite(a+b+c))finite=false;}let hash=0;for(let i=0;i<p.count;i+=11)hash+=Math.hypot(p.getX(i),p.getY(i))*(i%127+1);return {f,mesh:m.userData,finite,hash,tri:g.index.count/3,metal:m.material.map(m=>m.metalness)}}""")
  assert q['finite'] and q['metal']==[0,0,0] and q['mesh']['treadDepthMm']>2
  snap(id);print(id,q,flush=True)
 pg.locator('[data-tire-fit=stretch]').click();pg.wait_for_function('__offsetWorks.tireFit().stretchMm>20');snap('stretched')
 pg.locator('[data-tire-fit=meaty]').click();pg.wait_for_function('__offsetWorks.tireFit().aspect>=49');snap('meaty')
 pg.locator('[data-tire-fit=low]').click();pg.wait_for_function('__offsetWorks.tireFit().aspect<27');snap('lowprofile')
 pg.locator('[data-tire-fit=square]').click();pg.wait_for_function('__offsetWorks.tireFit().aspect>=34&&__offsetWorks.tireFit().stretchMm===0')
 pg.locator('[data-tire-fit=stretch]').click();pg.wait_for_function('__offsetWorks.tireFit().stretchMm>20')
 with pg.expect_download(timeout=180000) as dl:pg.locator('#export').click()
 path=out/'factory-stretch.glb';dl.value.save_as(path);data=path.read_bytes();n=struct.unpack_from('<I',data,12)[0];j=json.loads(data[20:20+n]);t=next(n for n in j['nodes'] if n.get('extras',{}).get('factoryCatalog'));assert t['extras']['factoryCatalog']=='toyo_proxes_r888r';assert len(data)>1000000
 print('export',len(data),t['extras'],flush=True)
 pg.reload();pg.wait_for_function('window.__offsetWorks?.factoryCatalog');mounted('toyo_proxes_r888r')
 pg.set_viewport_size({'width':390,'height':844});pg.locator('[data-tab=tires]').click();pg.locator('[data-key=tireModel]').select_option(ids[0]);mounted(ids[0]);pg.screenshot(path=str(out/'mobile.png'));print('PASS mobile, export, reload',errs,flush=True)
 assert not errs
 b.close()
