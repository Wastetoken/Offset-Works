import os, json, argparse
from playwright.sync_api import sync_playwright
from pathlib import Path
args=argparse.ArgumentParser()
args.add_argument('--proxes',required=True)
args.add_argument('--tires',required=True)
args.add_argument('--url',default='http://127.0.0.1:8128/wheels/')
opts=args.parse_args()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':1200,'height':850},accept_downloads=True)
 p.on('pageerror',lambda e: print('ERROR',e,flush=True))
 p.on('console',lambda msg: print('CONSOLE',msg.text[:400],flush=True) if msg.type=='error' else None)
 p.goto(opts.url);p.wait_for_function('window.__offsetWorks?.localAssets',timeout=90000);p.locator('[data-tab=tires]').click()
 p.locator('#localAssetFiles').set_input_files([opts.proxes,opts.tires])
 p.wait_for_function('__offsetWorks.localAssets.available.size===8',timeout=90000)
 p.locator('[data-key=tireEnabled]').check();p.locator('[data-key=tireModel]').select_option('toyo_proxes_r888r')
 try: print('SOURCE',p.evaluate('''async()=>{const a=await __offsetWorks.localAssets.ensure('toyo_proxes_r888r');return {rMin:a.rMin,rMax:a.rMax,beadZ:a.beadZ,bounds:a.bounds,parts:a.parts.map(x=>({name:x.name,tri:x.g.index.count/3,mat:x.mat.name,map:!!x.mat.map,rough:!!x.mat.roughnessMap}))}}'''),flush=True)
 except Exception as e: print('DECODE ERROR',e,flush=True); raise
 p.wait_for_function('__offsetWorks.root.children.find(x=>x.userData.component==="tire")?.children[0]?.userData.localAsset==="toyo_proxes_r888r"',timeout=90000)
 p.wait_for_timeout(1000);p.screenshot(path='/tmp/proxes-preview.png')
 q=p.evaluate('''()=>{const w=__offsetWorks,t=w.root.children.find(x=>x.userData.component==='tire').children[0];let max=0,min=Infinity,z0=Infinity,z1=-Infinity,bad=0,tri=0;t.traverse(m=>{if(!m.isMesh)return;const p=m.geometry.attributes.position,n=m.geometry.attributes.normal;tri+=(m.geometry.index?.count||p.count)/3;for(let i=0;i<p.count;i++){const r=Math.hypot(p.getX(i),p.getY(i)),z=p.getZ(i);max=Math.max(max,r);min=Math.min(min,r);z0=Math.min(z0,z);z1=Math.max(z1,z);if(!Number.isFinite(r+z+n.getX(i)+n.getY(i)+n.getZ(i)))bad++}});return {max,min,width:z1-z0,bad,tri,f:w.tireFit(),d:w.dimensions()}}''')
 print('FIT',q,flush=True);assert not q['bad'] and abs(q['max']-q['f']['outer'])<.1 and abs(q['width']-q['f']['section'])<.1 and abs(q['min']-(q['d']['R']-.8))<.1
 p.reload();p.wait_for_function('__offsetWorks?.localAssets?.available.size===8');p.wait_for_function('__offsetWorks.root.children.find(x=>x.userData.component==="tire")?.children[0]?.userData.localAsset==="toyo_proxes_r888r"',timeout=90000)
 with p.expect_download(timeout=180000) as dl:p.locator('#export').click()
 dl.value.save_as('/tmp/proxes-wheel.glb')
 data=Path('/tmp/proxes-wheel.glb').read_bytes()
 import struct
 j=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
 assert any(n.get('extras',{}).get('localAsset')=='toyo_proxes_r888r' for n in j['nodes'])
 assert any(m.get('name')=='Tire sidewall rubber' and m.get('pbrMetallicRoughness',{}).get('baseColorTexture') for m in j['materials'])
 print('EXPORT',len(data),flush=True)
 b.close()
