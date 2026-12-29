"""Actual fender hardware: compare skin with and without visible fasteners."""
import os,argparse,json,pathlib,subprocess,hashlib
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('--url',default='http://127.0.0.1:8133/body/');p.add_argument('--vehicle',default='');p.add_argument('--output',default='/tmp/offset-v19-fender');a=p.parse_args();out=pathlib.Path(a.output);out.mkdir(exist_ok=True,parents=True)
base=pathlib.Path(__file__).resolve().parent.parent
html=base.joinpath('body/index.html').read_text().replace('window.__bodylab={get state()', 'window.__bodylab={camera:uB,controls:pC,get recipe(){return IQ},get state()',1)
old=subprocess.check_output(['git','show','8a22299:body/index.html'],cwd=base).decode().replace('window.__bodylab={get state()', 'window.__bodylab={camera:uB,controls:pC,get recipe(){return IQ},get state()',1)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 for version,source in [('after',html),('before',old)]:
  pg=b.new_page(viewport={'width':1600,'height':1050});errors=[];pg.on('pageerror',lambda e: errors.append(str(e)))
  pg.route(a.url,lambda r:r.fulfill(body=source,content_type='text/html'))
  pg.goto(a.url,timeout=120000);pg.wait_for_function('window.__bodylab?.scan()&&__bodylab.parts().length>0',timeout=180000)
  for car in ['BMW']+(['Chevelle'] if a.vehicle and version=='after' else []):
   if car=='Chevelle':
    pg.locator('#file').set_input_files(a.vehicle);pg.wait_for_function('n=>document.querySelector("#projectName").textContent.includes(n)',arg=pathlib.Path(a.vehicle).stem,timeout=180000)
   pg.evaluate('''()=>{document.querySelector("#leftTabs [data-tab=kit]").click();document.querySelector('[data-preset="V Wide"]').click();const p=__bodylab.recipe; for(const k of ['frontFlare','rearFlare']) {p[k].rivets=true;p[k].rivetSpacing=165}__bodylab.build()}''')
   # Camera facing rear right quarter with actual generated panel in focus.
   pg.evaluate('''()=>{let b=__bodylab,c=b.camera,p=b.parts().find(x=>x.id==='Rear_Fender_R_Full_Panel')||b.parts().find(x=>x.family==='rearFlare'&&x.id.includes('_R_')&&x.group.children[0].geometry.userData.shoulder),v=p.box.getCenter(p.box.min.clone());v.y+=.22;b.controls.target.copy(v);c.position.set(v.x+2.25,v.y+.36,v.z-.55);c.zoom=1.0;c.updateProjectionMatrix();b.controls.update()}''')
   pg.wait_for_timeout(500);pg.locator('#viewport').screenshot(path=str(out/(car+'-'+version+'.png')),timeout=120000)
   if version=='before':continue
   q=pg.evaluate('''async()=>{const b=__bodylab,c=b.scan(),parts=b.parts(),{Manifold,Mesh}=await (await import('/body/vendor/manifold.js')).default().then(k=>{k.setup();return k});let selected=parts.filter(p=>p.group.children[0].geometry.userData.shoulder),checks=[];const hash=async(g)=>{const bytes=new Uint8Array(g.attributes.position.array.byteLength+g.index.array.byteLength);bytes.set(new Uint8Array(g.attributes.position.array.buffer,g.attributes.position.array.byteOffset,g.attributes.position.array.byteLength));bytes.set(new Uint8Array(g.index.array.buffer,g.index.array.byteOffset,g.index.array.byteLength),g.attributes.position.array.byteLength);return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('')};for(let p of selected){let g=p.group.children[0].geometry,fast=p.group.children.find(m=>m.name.endsWith('_hardware')),meta=fast?.userData.fasteners||[],BVH=c.body.bvh.constructor,V=c.min.constructor,tree=new BVH(g.clone()),m=fast&&new Manifold(new Mesh({numProp:3,vertProperties:Float32Array.from(fast.geometry.attributes.position.array),triVerts:Uint32Array.from(fast.geometry.index.array)}).merge());checks.push({id:p.id,hash:await hash(g),count:meta.length,status:m?.status(),volume:m?.volume(),contact:meta.map(h=>tree.closestPointToPoint(new V(...h.center)).distance*1000),edge:meta.map(h=>new V(...h.center).distanceTo(new V(...h.edge))*1000),arc:meta.map(h=>h.arcMm),pitch:meta[0]?.pitchMm});m?.delete()}let glb=await b.glb(selected),dv=new DataView(glb.buffer,glb.byteOffset,glb.byteLength),j=JSON.parse(new TextDecoder().decode(glb.subarray(20,20+dv.getUint32(12,true))));for(const k of ['frontFlare','rearFlare'])b.recipe[k].rivets=false;b.build();let off=Object.fromEntries(await Promise.all(b.parts().filter(p=>p.group.children[0].geometry.userData.shoulder).map(async p=>[p.id,await hash(p.group.children[0].geometry)])));return {checks,off,bytes:glb.length,nodes:j.nodes.map(n=>n.name)}}''')
   print(car,json.dumps(q),flush=True);(out/(car+'.json')).write_text(json.dumps(q,indent=2));assert len(q['checks'])>=4
   assert all(x['count']>=2 and x['hash']==q['off'][x['id']] and x['status']=='NoError' and x['volume']>0 and max(x['contact'])<.2 for x in q['checks']),q
   assert all(14.49<=e<=18.1 for x in q['checks'] for e in x['edge']),q
   assert len([x for x in q['nodes'] if x.endswith('_hardware')])>=4,q
  assert not errors,errors
  pg.close()
 b.close()
