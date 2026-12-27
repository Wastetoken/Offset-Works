from playwright.sync_api import sync_playwright
import pathlib,sys,json,zipfile,struct,time,os,argparse
parser=argparse.ArgumentParser(description="Body Lab rendered seam and solid regression. Start a local HTTP server first.")
parser.add_argument("--url",default="http://localhost:8000/body/")
parser.add_argument("--output",default="test-results/offset-body")
parser.add_argument("--vehicle",default="",help="Optional local GLB to test; warnings are recorded, not hidden.")
parser.add_argument("--preset",action="append",help="Repeat to restrict presets.")
args=parser.parse_args()
out=pathlib.Path(args.output);out.mkdir(exist_ok=True,parents=True)
vehicle=args.vehicle
names=args.preset or ['S Touring','D Spec','Evo Club','Evo Sprint','Evo Rally','Evo Track','V Wide','D Pro','R Time Attack','Rivet Circuit','Flush Street','Box Touring','Attack Aero','Retro Club']
failures=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':1200,'height':760},accept_downloads=True);page.on('pageerror',lambda e: print('PAGEERROR',e,flush=True));page.on('console',lambda e: print('WARN',e.text[:250],flush=True) if e.type in ['warning','error'] and 'WebGL' not in e.text else None)
 page.goto(args.url,timeout=120000);page.wait_for_function('window.__bodylab && __bodylab.scan() && __bodylab.parts().length>0',timeout=180000)
 if vehicle:
  page.locator('#file').set_input_files(vehicle,timeout=120000)
  page.wait_for_function('(n)=>document.querySelector("#projectName").textContent.includes(n)',arg=pathlib.Path(vehicle).stem,timeout=180000)
 page.locator('#leftTabs [data-tab=kit]').click(timeout=120000)
 for name in names:
  page.evaluate('(n)=>document.querySelector("[data-preset=\\\""+n+"\\\"]").click()',name)
  page.wait_for_function('(n)=>__bodylab.state.p.preset===n && __bodylab.parts().length>0',arg=name,timeout=180000)
  r=page.evaluate('''()=>{const c=__bodylab.scan();return {preset:__bodylab.state.p.preset,seats:c.seats,skipped:c.generationSkipped,fit:c.shellFit,parts:__bodylab.parts().length}}''')
  print(name,[(x['id'],x['misses'],x['maxMm']) for x in r['seats']],'skipped',r['skipped'],'unchecked',r['fit']['unchecked'],flush=True)
  (out/(name+'.json')).write_text(json.dumps(r,indent=2))
  if not r['seats'] or any(seat['misses'] for seat in r['seats']) or r['fit']['unchecked'] or r['skipped']: failures.append(name)
  if name in ('Evo Club','Evo Sprint','Evo Rally','Evo Track'):
   style='Club' if name=='Evo Track' else name.split()[1]
   actual=page.evaluate('()=>{const p=__bodylab.state.p;return [p.frontBumper.profile,p.skirts.profile]}')
   if actual!=[style,'Club']: failures.append(name+' profile selection')
  if name in ('V Wide','Evo Club','Evo Sprint','Evo Rally','Evo Track'):
   page.locator('[data-view=front]').click(timeout=120000);page.wait_for_timeout(400)
   page.locator('#viewport').screenshot(path=str(out/(name+'-front.png')),timeout=120000)
   # Rebuild real solid geometry from generated scene: bounds, positivity,
   # and Boolean overlap, independently of the fitter's own report.
   results=page.evaluate('''async()=>{
     const kernel=await (await import('/body/vendor/manifold.js')).default();kernel.setup();
     const {Mesh,Manifold}=kernel,solids=[],bad=[],overlaps=[];let triangles=0,worst=0,pairs=0,nonFinite=0;
     for(const part of __bodylab.parts()){
       const g=part.group.children[0].geometry,p=g.attributes.position,n=g.attributes.normal,ix=g.index.array;
       triangles+=ix.length/3;
       for(const v of ix)if(!Number.isFinite(p.getX(v)+p.getY(v)+p.getZ(v)+n.getX(v)+n.getY(v)+n.getZ(v)))nonFinite++;
       let body=new Manifold(new Mesh({numProp:3,vertProperties:Float32Array.from(p.array),triVerts:Uint32Array.from(ix)}).merge());
       if(body.volume()<0){body.delete();let rev=Uint32Array.from(ix);for(let i=0;i<rev.length;i+=3){let x=rev[i];rev[i]=rev[i+1];rev[i+1]=x}body=new Manifold(new Mesh({numProp:3,vertProperties:Float32Array.from(p.array),triVerts:rev}).merge())}
       if(body.status()!=='NoError'||!(body.volume()>0)){bad.push([part.id,body.status(),body.volume()]);body.delete();continue}
       solids.push({id:part.id,body,box:g.boundingBox})
     }
     for(let i=0;i<solids.length;i++)for(let j=i+1;j<solids.length;j++){
       let a=solids[i],b=solids[j];if(!a.box.intersectsBox(b.box))continue;pairs++;
       const q=a.body.intersect(b.body);let volume=q.volume()*1e9;
       if(volume>worst)worst=volume;if(volume>.1)overlaps.push([a.id,b.id,volume]);q.delete();
     }
     for(const p of solids)p.body.delete();
     return {solids:solids.length,pairs,triangles,nonFinite,bad,worst,overlaps}
   }''')
   if results['bad'] or results['nonFinite'] or results['worst']>.1: failures.append(name+' solid audit')
   print('SOLID AUDIT',json.dumps(results),flush=True);(out/('solid-audit.json' if name=='V Wide' else name+'-solids.json')).write_text(json.dumps(results,indent=2))
   if name!='V Wide': continue
   with page.expect_download(timeout=180000) as d: page.locator('#exportAll').click(timeout=120000)
   path=out/'V-Wide.zip';d.value.save_as(path)
   with zipfile.ZipFile(path) as z:
    assert z.testzip() is None
    glbs=[n for n in z.namelist() if n.endswith('.glb')]
    for n in glbs:
     data=z.read(n);assert data[:4]==b'glTF' and struct.unpack_from('<I',data,8)[0]==len(data),n
    print('ZIP',len(glbs),'GLBs',flush=True)
 b.close()

if failures: raise SystemExit('Fit or solid checks require review: '+', '.join(failures))
