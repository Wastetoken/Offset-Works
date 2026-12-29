"""Combined front-aero quality audit on a generated kit, not donor geometry."""
import os,argparse,json,pathlib,struct
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('--url',default='http://127.0.0.1:8127/body/');p.add_argument('--vehicle',default='');p.add_argument('--output',default='/tmp/offset-v18-proof');a=p.parse_args();out=pathlib.Path(a.output);out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 pg=b.new_page(viewport={'width':1600,'height':1050});errors=[];pg.on('pageerror',lambda e: errors.append(str(e)))
 html=pathlib.Path(__file__).resolve().parent.parent.joinpath('body/index.html').read_text().replace('window.__bodylab={get state()', 'window.__bodylab={camera:uB,controls:pC,get state()',1)
 pg.route(a.url,lambda r:r.fulfill(body=html,content_type='text/html'))
 pg.goto(a.url,timeout=120000);pg.wait_for_function('window.__bodylab?.scan()&&__bodylab.parts().length>0',timeout=180000)
 for car in ['BMW']+(['Chevelle'] if a.vehicle else []):
  if car=='Chevelle':
   pg.locator('#file').set_input_files(a.vehicle);pg.wait_for_function('n=>document.querySelector("#projectName").textContent.includes(n)',arg=pathlib.Path(a.vehicle).stem,timeout=180000)
  pg.evaluate('''()=>{document.querySelector("#leftTabs [data-tab=kit]").click();document.querySelector('[data-preset="V Wide"]').click();document.querySelector("[data-family=hood]").click();let e=document.querySelector('[data-path="p.enabled.hood"]');if(!e.checked){e.checked=true;e.dispatchEvent(new Event("change",{bubbles:true}))}e=document.querySelector('[data-path="p.hood.style"]');e.value="Twin hood exits";e.dispatchEvent(new Event("change",{bubbles:true}));__bodylab.build()}''')
  q=pg.evaluate('''async()=>{const b=__bodylab,c=b.scan(),parts=b.parts(),{Manifold,Mesh}=await (await import('/body/vendor/manifold.js')).default().then(k=>{k.setup();return k});let check=[],selected=parts.filter(p=>p.family==='hood'||p.family==='canards'||p.family==='frontBumper'&&/Liner|Intercooler|Grille|Surround/.test(p.id));for(const p of selected){const g=p.group.children[0].geometry;let m=new Manifold(new Mesh({numProp:3,vertProperties:Float32Array.from(g.attributes.position.array),triVerts:Uint32Array.from(g.index.array)}).merge());check.push({id:p.id,status:m.status(),volume:Math.abs(m.volume())});m.delete()}const front=c.canardFit.filter(x=>x.front),tree=new Map(),BVH=c.body.bvh.constructor,V=c.min.constructor;let mounts=front.map(x=>{const part=parts.find(p=>p.id===x.id),mesh=part.group.children[0].geometry,bvh=new BVH(mesh.clone());let max=0,host=0;for(const [i,v] of x.root.entries()){const p=new V(...v);max=Math.max(max,bvh.closestPointToPoint(p)?.distance??99);const name=x.rootHosts[i];if(!tree.has(name)){const target=parts.find(t=>t.id===name);tree.set(name,target?new BVH(target.group.children[0].geometry.clone()):c.body.bvh)}host=Math.max(host,tree.get(name).closestPointToPoint(p)?.distance??99)}return {id:x.id,bumper:x.mountLengths.bumper,fender:x.mountLengths.fender,rootMm:max*1000,hostMm:host*1000,clearanceMm:(part.box.min.z-x.wheelLimit)*1000}});const g=await b.glb(selected),dv=new DataView(g.buffer,g.byteOffset,g.byteLength),j=JSON.parse(new TextDecoder().decode(g.subarray(20,20+dv.getUint32(12,true))));return {check,mounts,rear:c.hoodRearReport,hood:c.hoodDumpFit,skips:c.generationSkipped.filter(e=>/hood|canard|intake|intercooler/i.test(e.id)),unchecked:c.shellFit.unchecked.filter(id=>/hood|canard|intake|intercooler/i.test(id)),bytes:g.length,names:j.nodes.map(n=>n.name)}}''')
  (out/(car+'.json')).write_text(json.dumps(q,indent=2));print(car,'mounts',q['mounts'],'parts',len(q['check']),'skips',q['skips'],'unchecked',q['unchecked'],'bytes',q['bytes'],flush=True)
  assert len(q['mounts'])==4 and all(x['bumper']>.058 and x['fender']>.014 and x['rootMm']<3 and x['hostMm']<3 and x['clearanceMm']>=10 for x in q['mounts']),q['mounts']
  assert len(q['hood'])==2 and q['rear']['identifiedFaces']>0
  assert all(x['status']=='NoError' and x['volume']>0 for x in q['check']),q['check']
  assert not q['skips'] and not q['unchecked'],q
  pg.evaluate('''()=>{let b=__bodylab,c=b.camera,p=b.parts().find(x=>x.id==="Front_Bumper_Fascia"),v=p.box.getCenter(p.box.min.clone());b.controls.target.copy(v);c.position.set(v.x+3.0,v.y+1.5,v.z+3.4);c.zoom=1.8;c.updateProjectionMatrix();b.controls.update()}''')
  pg.wait_for_timeout(500);pg.locator('#viewport').screenshot(path=str(out/(car+'-combined.png')),timeout=120000)
 assert not errors,errors
 print('PASS combined new canards, intake liner, TIG hood exits and GLB export',flush=True)
 b.close()
