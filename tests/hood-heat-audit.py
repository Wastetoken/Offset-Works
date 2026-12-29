"""Rendered hood pipe macro and manifold regression for the measured stock BMW.
Start an HTTP server at the repository root.
CHROMIUM_PATH=/path/to/chromium python tests/hood-detail-audit.py --url http://127.0.0.1:8000/body/
Use --baseline-ref <revision> to compare an older revision's body source.
"""
import sys,os,pathlib,json,subprocess,argparse,time
parser=argparse.ArgumentParser()
parser.add_argument('--url',default='http://127.0.0.1:8000/body/')
parser.add_argument('--output',default='test-results/hood-detail')
parser.add_argument('--baseline-ref',default='')
args=parser.parse_args()
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parent.parent
output=pathlib.Path(args.output);output.mkdir(exist_ok=True,parents=True)
version='before' if args.baseline_ref else 'after'
old=subprocess.check_output(['git','-C',str(root),'show',args.baseline_ref+':body/index.html']).decode() if version=='before' else (root/'body/index.html').read_text()
src=old.replace('window.__bodylab={get state()', 'window.__bodylab={camera:uB,controls:pC,get state()')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':1600,'height':1050},accept_downloads=True)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.route(args.url,lambda r:r.fulfill(body=src,content_type='text/html'))
 page.goto(args.url,timeout=120000)
 page.wait_for_function('window.__bodylab && __bodylab.scan() && __bodylab.parts().length>0',timeout=180000)
 print('ready',flush=True)
 page.evaluate('''()=>{document.querySelector("#leftTabs [data-tab=kit]").click();document.querySelector("[data-family=hood]").click()}''')
 started=time.monotonic()
 page.evaluate('''()=>{let el=document.querySelector('input[type=checkbox][data-path="p.enabled.hood"]');if(el&&!el.checked){el.click()}let style=document.querySelector('select[data-path="p.hood.style"]');style.value='Twin hood exits';style.dispatchEvent(new Event('change',{bubbles:true}));__bodylab.build()}''')
 page.wait_for_function('window.__bodylab.parts().filter(x=>/Hood_Dump.*Pipe/.test(x.id)).length===2',timeout=180000)
 build_seconds=time.monotonic()-started
 print('parts ready',build_seconds,flush=True)
 r=page.evaluate('''async()=>{const c=__bodylab.scan(),parts=__bodylab.parts().filter(x=>/Hood_Dump/.test(x.id)),k=await (await import('/body/vendor/manifold.js')).default();k.setup();return {fit:c.hoodDumpFit,parts:parts.map(p=>{const g=p.group.children[0].geometry,m=new k.Manifold(new k.Mesh({numProp:3,vertProperties:g.attributes.position.array,triVerts:Uint32Array.from(g.index.array)}).merge()),v=m.volume(),status=m.status();m.delete();return {id:p.id,v,status,triangles:g.index.count/3,box:p.box.min.toArray().concat(p.box.max.toArray())}})}}''')
 r['buildSeconds']=build_seconds
 r['errors']=errors
 (output/(version+'.json')).write_text(json.dumps(r,indent=2));print(json.dumps(r),flush=True)
 page.evaluate('''()=>{let bl=__bodylab,c=bl.camera,parts=bl.parts().filter(x=>/Hood_Dump.*Pipe/.test(x.id)),b=parts[0].box.clone().union(parts[1].box),v=b.getCenter(b.min.clone());bl.controls.target.copy(v);v.y+=.055;bl.controls.target.copy(v);c.position.set(v.x+1.3,v.y+.95,v.z+1.95);c.zoom=3.6;c.updateProjectionMatrix();bl.controls.update()}''')
 page.wait_for_timeout(1800);page.locator('#viewport').screenshot(path=str(output/(version+'-macro.png')),timeout=120000)
 page.evaluate('''()=>{let bl=__bodylab,c=bl.camera,parts=bl.parts().filter(x=>/Hood_Dump.*Pipe/.test(x.id)),b=parts[0].box.clone().union(parts[1].box),v=b.getCenter(b.min.clone());v.y+=.06;bl.controls.target.copy(v);c.position.set(v.x+1.3,v.y+.50,v.z-1.8);c.zoom=5;c.updateProjectionMatrix();bl.controls.update()}''')
 page.wait_for_timeout(1800);page.locator('#viewport').screenshot(path=str(output/(version+'-close.png')),timeout=120000)
 # White-light neutral material check; geometry and camera are unchanged.
 page.evaluate('''()=>{let bl=__bodylab;bl.scene.traverse(o=>{if(o.isLight){o.color.setHex(0xffffff);if(o.groundColor)o.groundColor.setHex(0xc7c7c7)}});bl.scene.environmentIntensity=.50}''')
 page.wait_for_timeout(1500);page.locator('#viewport').screenshot(path=str(output/(version+'-neutral.png')),timeout=120000)
 result=page.evaluate('''async()=>{let bl=__bodylab,pipes=bl.parts().filter(p=>/Hood_Dump.*Pipe/.test(p.id)),g=await bl.glb(pipes),dv=new DataView(g.buffer,g.byteOffset,g.byteLength),j=JSON.parse(new TextDecoder().decode(g.subarray(20,20+dv.getUint32(12,true)))),bin=20+dv.getUint32(12,true)+8;
 return {bytes:g.length,meshes:j.meshes.flatMap(m=>m.primitives.map(p=>{let a=j.accessors[p.attributes.COLOR_0],v=j.bufferViews[a.bufferView],offset=bin+(v.byteOffset||0)+(a.byteOffset||0),step=v.byteStride||12,min=[1,1,1],max=[0,0,0],gold=0,purple=0,blue=0;for(let i=0;i<a.count;i++){let r=dv.getFloat32(offset+i*step,true),g=dv.getFloat32(offset+i*step+4,true),b=dv.getFloat32(offset+i*step+8,true);[r,g,b].forEach((x,k)=>{min[k]=Math.min(min[k],x);max[k]=Math.max(max[k],x)});if(r>1.7*g&&g>1.7*b)gold++;if(b>1.25*r&&r>1.5*g)purple++;if(b>2*r&&b>1.8*g)blue++}return {vertices:a.count,componentType:a.componentType,min,max,gold,purple,blue,material:j.materials[p.material],position:j.accessors[p.attributes.POSITION].count}}))}}''')
 (output/(version+'-export.json')).write_text(json.dumps(result,indent=2))
 print('EXPORT',json.dumps(result),flush=True)
 b.close()
 assert len(r['parts'])==12
 assert all(x['status']=='NoError' and x['v']>0 for x in r['parts']),r
 assert not errors,errors
 if not args.baseline_ref:
  assert all(m['gold']>0 and m['purple']>0 and m['blue']>0 and m['vertices']==m['position'] for m in result['meshes']),result
