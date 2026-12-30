import os,pathlib,json,time,subprocess,sys,hashlib,struct
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parent.parent
out=root/'test-results'/'rear-bumper-release';out.mkdir(parents=True,exist_ok=True)
html=(root/'body/index.html').read_text().replace('window.__bodylab={get state()', 'window.__bodylab={camera:uB,controls:pC,get recipe(){return IQ},get state()',1)
server=subprocess.Popen(['python','-m','http.server','8221'],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(.5)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 pg=b.new_page(viewport={'width':1600,'height':1050});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.route('**/body/index.html',lambda r:r.fulfill(body=html,content_type='text/html'))
 pg.goto('http://127.0.0.1:8221/body/index.html',timeout=120000);pg.wait_for_function('window.__bodylab?.scan()&&__bodylab.parts().length>0',timeout=180000)
 def report(label,changes={},screen=False,ui=False,export=False):
  if changes:
   if ui:pg.evaluate("""changes=>{for(const [key,val] of Object.entries(changes)){const el=document.querySelector('[data-path="p.rearBumper.'+key+'"]');if(!el||el.disabled)throw Error(key);if(typeof val==='boolean')el.checked=val;else el.value=val;el.dispatchEvent(new Event(el.type==='range'||el.type==='number'?'input':'change',{bubbles:true}));}__bodylab.build()}""",changes)
   else:pg.evaluate("""changes=>{Object.assign(__bodylab.recipe.rearBumper,changes);__bodylab.build()}""",changes)
  res=pg.evaluate('''async(ex)=>{let b=__bodylab,c=b.scan(),parts=b.parts().filter(x=>x.family==='rearBumper'),k=await(await import('/body/vendor/manifold.js')).default();k.setup();let r=[];for(const p of parts){let g=p.group.children[0].geometry;let a=g.attributes.position.array,h=2166136261;for(const x of new Uint32Array(a.buffer,a.byteOffset,a.length))h=Math.imul(h^x,16777619);let m=new k.Manifold(new k.Mesh({numProp:3,vertProperties:Float32Array.from(a),triVerts:Uint32Array.from(g.index.array)}).merge());r.push({id:p.id,hash:h,tri:g.index.count/3,volume:m.volume(),status:m.status(),box:p.box.min.toArray().concat(p.box.max.toArray())});m.delete()}let glb=null;if(ex&&parts.length){const d=await b.glb(parts),a=new DataView(d.buffer,d.byteOffset,d.byteLength),j=JSON.parse(new TextDecoder().decode(d.subarray(20,20+a.getUint32(12,true))));glb={bytes:d.length,nodes:j.nodes.map(n=>n.name)}}return {current:b.state.p.rearBumper,parts:r,skips:c.generationSkipped.filter(x=>/(rear.*bumper|quarter.*gills|rear.*fascia|rear.*valance)/i.test(x.id)),status:document.querySelector('#status').textContent,cuts:c.v6Cuts.filter(x=>x.axis==='z'&&x.side===-1).length,fit:c.shellFit.unchecked.filter(x=>/rear.*bumper|rear.*valance|rear.*socket/i.test(x)),glb,disabled:[...document.querySelectorAll('[data-path^="p.rearBumper."]:disabled')].map(q=>q.dataset.path)}}''',export)
  (out/(label+'.json')).write_text(json.dumps(res,indent=2));print(label,len(res['parts']),[(x['id'],x['status']) for x in res['parts'] if x['status']!='NoError'],res['skips'],res['fit'],res['cuts'],flush=True)
  assert not res['skips'] and not res['fit'] and all(x['status']=='NoError' and x['volume']>0 for x in res['parts']),res
  if screen:
   pg.evaluate('''()=>{let b=__bodylab,c=b.camera,p=b.parts().find(x=>x.family==='rearBumper'&&x.id.includes("Fascia")),v=p?p.box.getCenter(p.box.min.clone()):b.scan().min.clone();b.controls.target.copy(v);c.position.set(v.x-2.0,v.y+.65,v.z-3.2);c.zoom=1.15;c.updateProjectionMatrix();b.controls.update()}''');pg.wait_for_timeout(350);pg.locator('#viewport').screenshot(path=str(out/(label+'.png')),timeout=120000)
  return res
 pg.evaluate("""()=>{document.querySelector('#leftTabs [data-tab=kit]').click();document.querySelector('[data-family=rearBumper]').click()}""")
 base=report('BMW-full-wide',screen=True,export=True)
 assert base['glb']['bytes']>1000 and any('Valance' in x for x in base['glb']['nodes'])
 pg.evaluate("()=>{__bodylab.recipe.enabled.diffuser=false;__bodylab.build()}")
 assert any(x['id']=='Rear_Bumper_Valance' for x in report('BMW-diffuser-off',screen=True)['parts'])
 pg.evaluate("()=>{__bodylab.recipe.enabled.diffuser=true;__bodylab.build()}")
 c=report('BMW-center-only',{'center':True,'corners':False},screen=True,ui=True)
 assert any(x['id']=='Rear_Bumper_Center' for x in c['parts']) and not any('Corner_' in x['id'] for x in c['parts'])
 c=report('BMW-corner-only',{'center':False,'corners':True,'gills':True,'cornerIntake':True},screen=True,ui=True)
 assert not any('Valance' in x['id'] or x['id']=='Rear_Bumper_Center' for x in c['parts']) and sum('Gills' in x['id'] for x in c['parts'])==6 and sum('Quarter_Exit_Liner' in x['id'] for x in c['parts'])==2
 c=report('BMW-addon-touring',{'center':True,'corners':True,'gills':False,'construction':'Add-on lip','profile':'Touring'},screen=True,ui=True)
 assert c['cuts']==0 and 'p.rearBumper.gills' in c['disabled']
 d=report('BMW-addon-circuit',{'profile':'Circuit'},screen=True,ui=True);assert d['parts'][0]['hash']!=c['parts'][0]['hash']
 pg.evaluate("()=>{__bodylab.recipe.enabled.rearBumper=false;__bodylab.build()}")
 assert not report('BMW-bumper-off')['parts']
 # For style coverage isolate the rear kit; exercise real profile dropdowns.
 pg.evaluate("""()=>{for(const x in __bodylab.recipe.enabled)__bodylab.recipe.enabled[x]=x==='rearBumper';Object.assign(__bodylab.recipe.rearBumper,{center:true,corners:true,construction:'Molded fascia',gills:false,cornerIntake:true});__bodylab.build();document.querySelector('[data-family=rearBumper]')?.click()}""")
 hashes=set()
 for profile in ['Original','Touring','Drift','Circuit','Wide','Sprint']:
  r=report('BMW-style-'+profile,{'profile':profile},screen=False,ui=False);h=next(x['hash'] for x in r['parts'] if x['id']=='Rear_Bumper_Fascia');hashes.add(h)
 assert len(hashes)==6,hashes
 lo=report('BMW-height-90',{'height':90});hi=report('BMW-height-390',{'height':390});assert lo['parts'][0]['hash']!=hi['parts'][0]['hash']
 if len(sys.argv)>1:
  pg.locator('#file').set_input_files(sys.argv[1]);pg.wait_for_function('n=>document.querySelector("#projectName").textContent.includes(n)',arg=pathlib.Path(sys.argv[1]).stem,timeout=180000)
  pg.evaluate("""()=>{document.querySelector('#leftTabs [data-tab=kit]').click();document.querySelector('[data-preset="V Wide"]').click();document.querySelector('[data-family=rearBumper]').click()}""")
  report('Chevelle-full-wide',screen=True,export=True)
  report('Chevelle-sprint-gills',{'profile':'Sprint','gills':True,'cornerIntake':True},screen=True,ui=True)
  pg.evaluate("()=>{__bodylab.recipe.enabled.diffuser=false;__bodylab.build()}")
  report('Chevelle-diffuser-off',screen=True)
 assert not errors,errors
 print('PASS rear bumper modes, all six profile shapes, height adjustment, export, reversibility controls',flush=True)
 b.close()
server.terminate()
