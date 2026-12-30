import sys,pathlib,json,subprocess,time,os
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parent.parent
out=root/'test-results'/'fender-reference';out.mkdir(exist_ok=True,parents=True)
version=sys.argv[1];car=sys.argv[2];presets=sys.argv[3:] or ['V Wide','Evo Track']
src=(subprocess.check_output(['git','-C',str(root),'show','6740187:body/index.html']).decode() if version=='before' else (root/'body/index.html').read_text()).replace('window.__bodylab={get state()', 'window.__bodylab={camera:uB,controls:pC,setSplit(){IQ.rearFlare.split=true;IQ.frontFlare.split=true;iP()},get state()')
server=subprocess.Popen(['python','-m','http.server','8204'],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(.5)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':1600,'height':1050});page.on('pageerror',lambda e:print('PAGEERROR',e,flush=True))
 page.route('**/body/index.html',lambda r:r.fulfill(body=src,content_type='text/html'))
 page.goto('http://127.0.0.1:8204/body/index.html',timeout=120000)
 page.wait_for_function('window.__bodylab && __bodylab.scan() && __bodylab.parts().length>0',timeout=180000)
 if car=='Chevelle':
  page.locator('#file').set_input_files(os.environ['OFFSET_QA_VEHICLE'])
  page.wait_for_function('(n)=>document.querySelector("#projectName").textContent.includes(n)',arg=pathlib.Path(os.environ["OFFSET_QA_VEHICLE"]).stem,timeout=180000)
 for preset in presets:
  page.evaluate('(n)=>{document.querySelector("#leftTabs [data-tab=kit]").click();document.querySelector("[data-preset=\\\""+n+"\\\"]").click()}', preset)
  page.wait_for_function('(n)=>__bodylab.state.p.preset===n && __bodylab.parts().some(p=>p.id.startsWith("Rear_Fender"))',arg=preset,timeout=180000)
  if preset=='Evo Track':
   page.evaluate('()=>__bodylab.setSplit()');page.wait_for_function('()=>__bodylab.parts().some(p=>p.id.includes("Rear_Fender_L_Trailing_Return"))',timeout=180000)
  data=page.evaluate('''async()=>{let b=__bodylab,parts=b.parts().filter(p=>/^(Front|Rear)_Fender/.test(p.id)),k=await (await import('/body/vendor/manifold.js')).default();k.setup();let res=parts.map(p=>{let g=p.group.children[0].geometry,m=new k.Manifold(new k.Mesh({numProp:3,vertProperties:g.attributes.position.array,triVerts:Uint32Array.from(g.index.array)}).merge());let r={id:p.id,status:m.status(),tri:g.index.count/3,volume:m.volume(),terminalFit:p.group.userData.terminalFit,archFit:p.group.userData.archFit,rail:g.userData.archRingVertices?.[0]?.map(i=>Array.from(g.attributes.position.array.slice(i*3,i*3+3))),outer:p.group.children[0].geometry.userData.shoulder?.[0]?.map(i=>Array.from(g.attributes.position.array.slice(i*3,i*3+3))),box:p.box.min.toArray().concat(p.box.max.toArray())};m.delete();return r});return {parts:res,fit:b.scan().shellFit,seat:b.scan().v13Seat}}''')
  if version!='before':
   assert all(x['status']=='NoError' and x['volume']>0 for x in data['parts']),preset
   assert all(t['unsupported']==0 for x in data['parts'] for t in x.get('terminalFit') or []),preset
   assert all(x['archFit']['unsupported']==0 for x in data['parts'] if x.get('archFit')),preset
  # On the new full-panel rear taper, the outward attachment must rise
  # away from the tire, not make a concave-up scallop or overshoot in height.
  if version!='before' and preset=='V Wide':
   for part in data['parts']:
    if part['id'].startswith('Rear_Fender') and part['rail'] and part['outer']:
     inner,outer=part['rail'][-1],part['outer'][-1]
     rise=outer[1]-inner[1]
     assert rise>=-.020 and rise<=.15, (part['id'],rise)
  suffix=version+'-'+car+'-'+preset
  (out/(suffix+'.json')).write_text(json.dumps(data,indent=2))
  print(suffix,[(x['id'],x['status'],x['terminalFit']) for x in data['parts']],flush=True)
  for family,name,off in [('Rear','rear-quarter',-1.5),('Front','front-quarter',1.5),('Rear','rear-side',0),('Front','front-side',0)]:
   page.evaluate("""([family,off])=>{let b=__bodylab,c=b.camera,p=b.parts().find(x=>x.id.startsWith(family+"_Fender_L")),bb=p.box,v=bb.getCenter(bb.min.clone());v.y-=.08;b.controls.target.copy(v);c.position.set(v.x-2.6,v.y+.10,v.z+off);c.zoom=1;c.updateProjectionMatrix();b.controls.update()}""",[family,off]);page.wait_for_timeout(400);page.locator('#viewport').screenshot(path=str(out/(suffix+'-'+name+'.png')),timeout=120000)
 b.close()
server.terminate()
