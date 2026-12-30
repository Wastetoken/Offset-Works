import base64
from playwright.sync_api import sync_playwright
from pathlib import Path
import time,json,os,subprocess
root=Path(__file__).resolve().parent.parent
out=root/"test-results"/"canard-reference";out.mkdir(parents=True,exist_ok=True)
server=subprocess.Popen(["python","-m","http.server","8761"],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(.5)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 pg=b.new_page(viewport={'width':1500,'height':1000})
 pg.on('pageerror',lambda e: print('ERR',e,flush=True))
 s=(root/'body/index.html').read_text().replace('window.__bodylab={','window.__bodylab={camera:uB,controls:pC,')
 pg.route('**/body/',lambda r:r.fulfill(body=s,content_type='text/html'))
 pg.goto('http://localhost:8761/body/',timeout=120000);pg.wait_for_function('window.__bodylab && __bodylab.scan() && __bodylab.parts().length>0',timeout=180000)
 def report(label,screen=False):
  res=pg.evaluate('''async()=>{const a=__bodylab,c=a.scan(),parts=a.parts(),V=c.min.constructor,BVH=c.body.bvh.constructor,tree=new Map();const {Mesh,Manifold}=await(await import('/body/vendor/manifold.js')).default().then(k=>{k.setup();return k});let out=[];for(const f of c.canardFit){let p=parts.find(p=>p.id===f.id);if(!p)continue;let g=p.group.children[0].geometry,solid=new Manifold(new Mesh({numProp:3,vertProperties:Float32Array.from(g.attributes.position.array),triVerts:Uint32Array.from(g.index.array)}).merge());let result={id:p.id,solid:solid.status(),volume:solid.volume(),lengths:f.mountLengths,clearance:p.box.min.z-f.wheelLimit,hosts:[...new Set(f.rootHosts||[])],rootMax:0,hostMax:0};solid.delete();const blade=new BVH(g.clone());for(let i=0;i<f.root.length;i++){let v=new V(...f.root[i]),host=parts.find(p=>p.id===f.rootHosts?.[i]);if(host&&!tree.has(host.id))tree.set(host.id,new BVH(host.group.children[0].geometry.clone()));result.rootMax=Math.max(result.rootMax,blade.closestPointToPoint(v).distance);result.hostMax=Math.max(result.hostMax,(host?tree.get(host.id):c.body.bvh).closestPointToPoint(v).distance)}out.push(result)}return {out,preset:a.state.p.preset,canards:a.state.p.canards,skip:c.generationSkipped.filter(x=>x.id.startsWith("Canard")),fit:c.shellFit.unchecked.filter(x=>x.startsWith("Canard"))}}''')
  print(label,json.dumps(res),flush=True)
  assert len(res['out'])==4 and not res['skip'] and not res['fit'],res
  assert all(q['solid']=='NoError' and q['volume']>0 and q['lengths']['fender']>=.03 and q['lengths']['bumper']>=.1 and q['clearance']>=.012 and q['rootMax']<.001 and q['hostMax']<.001 for q in res['out']),res
  if screen:
   pg.evaluate('''()=>{let a=__bodylab,c=a.scan(),p=a.parts().find(p=>p.id==="Canard_L_1");if(!p)return;let center=p.box.getCenter(c.min.clone());a.camera.position.set(center.x-2.3,center.y+1.1,center.z+2.9);a.controls.target.copy(center).add(new c.min.constructor(.15,.1,-.12));a.controls.update();a.renderer.render(a.scene,a.camera)}''')
   import base64; data=pg.evaluate("()=>{let a=__bodylab;a.renderer.render(a.scene,a.camera);return a.renderer.domElement.toDataURL('image/png').split(',')[1]}");(out/f'{label}-macro.png').write_bytes(base64.b64decode(data))
  return res
 report('BMW-V22FINAL-INTEGRATED-V-Wide',True)
 collisions=pg.evaluate((root/'tests/canard-reference-collision.js').read_text());print('BMW COLLISIONS',collisions,flush=True);assert all(not q['meshInside'] and not q['floorInside'] for q in collisions)

 data=pg.evaluate("""()=>{let a=__bodylab,c=a.scan();let m=a.parts().filter(p=>p.family==='canards'&&p.id.startsWith('Canard_L'));let materials=[];for(let p of m){let mesh=p.group.children[0];mesh.material=mesh.material.clone();mesh.material.map=null;mesh.material.normalMap=null;mesh.material.roughnessMap=null;mesh.material.metalness=.28;mesh.material.roughness=.40;mesh.material.color.set('#e3a648');materials.push(mesh)}var v=c.min.constructor;let center=m[0].box.clone().union(m[1].box).getCenter(new v);a.camera.position.set(center.x-1.15,center.y+.55,center.z+1.3);a.controls.target.copy(center);a.controls.update();a.renderer.render(a.scene,a.camera);return {image:a.renderer.domElement.toDataURL('image/png').split(',')[1],root:c.canardFit}}""");(out/'BMW-V22FINAL-INTEGRATED-clay-macro.png').write_bytes(base64.b64decode(data['image']));(out/'V22FINAL-INTEGRATED-roots.json').write_text(json.dumps(data['root']))

 pg.locator('#file').set_input_files(os.environ['OFFSET_QA_VEHICLE'])
 pg.wait_for_function('(n)=>document.querySelector("#projectName").textContent.includes(n)',arg=Path(os.environ['OFFSET_QA_VEHICLE']).stem,timeout=180000)
 report('Chevelle-V22FINAL-INTEGRATED',True)
 collisions=pg.evaluate((root/'tests/canard-reference-collision.js').read_text());print('Chevelle COLLISIONS',collisions,flush=True);assert all(not q['meshInside'] and not q['floorInside'] for q in collisions)
 b.close()
server.terminate()
