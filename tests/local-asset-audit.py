"""Local catalog integration test. Accepts the three user-provided ZIP paths; no assets committed."""
import argparse, json, os, struct
from pathlib import Path
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('--url',default='http://127.0.0.1:8128/wheels/');p.add_argument('--archives',nargs='+',required=True);p.add_argument('--output',default='/tmp/local-asset-results')
a=p.parse_args();out=Path(a.output);out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':1000,'height':750},accept_downloads=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(a.url);page.wait_for_function('window.__offsetWorks?.localAssets');page.locator('[data-tab=tires]').click()
 page.locator('#localAssetFiles').set_input_files(a.archives)
 page.wait_for_function('__offsetWorks.localAssets.available.size===29',timeout=120000)
 print('29 GLBs imported',flush=True)
 page.locator('[data-key=tireEnabled]').check()
 page.locator('[data-key=tireModel]').select_option('falken_azenis_rt615k_tire')
 page.wait_for_function('__offsetWorks.root.children.find(x=>x.userData.component==="tire")?.children[0]?.userData.localAsset==="falken_azenis_rt615k_tire"',timeout=120000)
 page.wait_for_timeout(500);page.screenshot(path=str(out/'falken.png'))
 def probe():
  return page.evaluate("""()=>{const w=__offsetWorks,t=w.root.children.find(x=>x.userData.component==='tire').children[0],f=w.tireFit(),d=w.dimensions();let max=0,min=Infinity,z0=Infinity,z1=-Infinity,bad=0,tri=0,materials=[];t.traverse(m=>{if(!m.isMesh)return;const p=m.geometry.attributes.position,n=m.geometry.attributes.normal;tri+=(m.geometry.index?.count||p.count)/3;materials.push({name:m.material.name,normal:!!m.material.normalMap,map:!!m.material.map,metal:m.material.metalness});for(let i=0;i<p.count;i++){const r=Math.hypot(p.getX(i),p.getY(i)),z=p.getZ(i);max=Math.max(max,r);min=Math.min(min,r);z0=Math.min(z0,z);z1=Math.max(z1,z);if(!Number.isFinite(r+z+n.getX(i)+n.getY(i)+n.getZ(i)))bad++}});return {max,min,width:z1-z0,bad,tri,materials,f,d}}""")
 defs=page.evaluate('window.OffsetLocalAssets.definitions')
 for item in [x for x in defs if x['kind']=='tire' and x['id']!='toyo_proxes_r888r']:
  page.locator('[data-key=tireModel]').select_option(item['id'])
  page.wait_for_function('id=>__offsetWorks.root.children.find(x=>x.userData.component==="tire")?.children[0]?.userData.localAsset===id',arg=item['id'],timeout=120000)
  r=probe();assert r['bad']==0 and abs(r['max']-r['f']['outer'])<.1 and abs(r['width']-r['f']['section'])<.1 and abs(r['min']-(r['d']['R']-.8))<.1,r
  assert all(m['normal'] and m['map'] and m['metal']==0 for m in r['materials']),r
  print(item['label'],r['tri'],round(r['width'],2),flush=True)
 page.locator('[data-tab=hardware]').click()
 for kind,key,component in [('lug','lugModel','lugs'),('valve','valveModel','valve')]:
  for item in [x for x in defs if x['kind']==kind]:
   page.locator('[data-key='+key+']').select_option(item['id'])
   page.wait_for_function('([c,id])=>__offsetWorks.root.children.find(x=>x.userData.component===c)?.children[0]?.userData.localAsset===id',arg=[component,item['id']],timeout=120000)
   r=page.evaluate('''([c])=>{const x=__offsetWorks.root.children.find(x=>x.userData.component===c);let tri=0,bad=0,bounds=[];x.traverse(m=>{if(!m.isMesh)return;const g=m.geometry,p=g.attributes.position;g.computeBoundingBox();bounds.push(g.boundingBox.max.clone().sub(g.boundingBox.min).toArray());tri+=(g.index?.count||p.count)/3;for(let i=0;i<p.count;i++)if(!Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)))bad++});return {tri,bad,bounds}}''',[component])
   assert not r['bad'] and r['tri']>0 and max(max(x) for x in r['bounds'])<200,r
   print(item['label'],r['tri'],round(max(max(x) for x in r['bounds']),2),flush=True)
 page.locator('[data-key=valveModel]').select_option('')
 page.locator('[data-key=valveCapModel]').select_option('valve_caps')
 page.wait_for_function('__offsetWorks.root.children.find(x=>x.userData.component==="valve")?.children.some(c=>c.userData.localAsset==="valve_caps")',timeout=120000)
 print('Valve cap verified',flush=True)
 page.locator('[data-key=valveModel]').select_option('rays_air_valve')
 page.locator('[data-key=lugModel]').select_option('muteki_sr48_lug_nut')
 page.locator('[data-tab=tires]').click();page.locator('[data-key=tireModel]').select_option('falken_azenis_rt615k_tire')
 page.wait_for_function('__offsetWorks.root.children.find(x=>x.userData.component==="tire")?.children[0]?.userData.localAsset==="falken_azenis_rt615k_tire"')
 page.reload();page.wait_for_function('__offsetWorks?.localAssets?.available.size===29');page.wait_for_function('__offsetWorks.root.children.find(x=>x.userData.component==="tire")?.children[0]?.userData.localAsset==="falken_azenis_rt615k_tire"',timeout=120000)
 page.locator('[data-tab=tires]').click();page.wait_for_timeout(500);page.screenshot(path=str(out/'complete.png'))
 with page.expect_download(timeout=180000) as dl:page.locator('#export').click()
 dest=out/'private-wheel.glb';dl.value.save_as(dest)
 data=dest.read_bytes();assert struct.unpack_from('<4sII',data)==(b'glTF',2,len(data))
 j=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
 assert any(n.get('extras',{}).get('localAsset')=='falken_azenis_rt615k_tire' for n in j['nodes'])
 assert any(n.get('extras',{}).get('localAsset')=='muteki_sr48_lug_nut' for n in j['nodes'])
 assert any(m.get('name','').startswith('Tire ') and 'normalTexture' in m for m in j['materials'])
 assert not errors,errors
 print('Private import persistence & actual fitted GLB export OK',len(data),flush=True)
 b.close()
