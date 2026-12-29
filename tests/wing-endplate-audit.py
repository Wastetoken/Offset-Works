"""Macro/render and exported wing-solid regression. Serve repo root via HTTP."""
import argparse,json,pathlib,os,subprocess
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('--url',default='http://127.0.0.1:8140/body/');p.add_argument('--output',default='/tmp/offset-v20-wing');p.add_argument('--vehicle',default='');p.add_argument('--only',default='',help='Run named case only; baseline is always BMW-chassis');a=p.parse_args();out=pathlib.Path(a.output);out.mkdir(exist_ok=True,parents=True)
root=pathlib.Path(__file__).resolve().parent.parent
src=root.joinpath('body/index.html').read_text()
baseline=subprocess.check_output(['git','-C',str(root),'show','1fc78d4:body/index.html']).decode()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 for version,source in [('after',src),('before',baseline)]:
  pg=b.new_page(viewport={'width':1600,'height':1050});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
  pg.route(a.url,lambda r:r.fulfill(body=source.replace('window.__bodylab={get state()', 'window.__bodylab={camera:uB,controls:pC,get recipe(){return IQ},get state()',1),content_type='text/html'))
  pg.goto(a.url,timeout=120000);pg.wait_for_function('window.__bodylab?.scan()&&__bodylab.parts().length>0',timeout=180000)
  print(version,'loaded',flush=True)
  cases=[('BMW-chassis',{'type':'Cross-braced GT','mount':'Chassis','duckbill':True})]
  if version=='after':cases += [('BMW-extreme',{'type':'Swan neck','mount':'Chassis','incidence':22,'plate':75,'chord':300,'bow':-80}),('BMW-deck',{'type':'GT wing','mount':'Deck','duckbill':False})]
  if a.vehicle and version=='after':cases += [('Chevelle-chassis',{'type':'Cross-braced GT','mount':'Chassis','duckbill':True,'incidence':12,'plate':160,'chord':220,'bow':0})]
  pg.evaluate('''()=>{document.querySelector("#leftTabs [data-tab=kit]").click();document.querySelector('[data-preset="R Time Attack"]').click()}''')
  for name,opts in cases:
   if a.only and version=='after' and name!=a.only:continue
   if name.startswith('Chevelle'):
    pg.locator('#file').set_input_files(a.vehicle);pg.wait_for_function('n=>document.querySelector("#projectName").textContent.includes(n)',arg=pathlib.Path(a.vehicle).stem,timeout=180000)
   pg.evaluate('''opts=>{const b=__bodylab,p=b.recipe;p.enabled.spoiler=true;Object.assign(p.spoiler,opts);b.build()}''',opts)
   print(version,name,'built',flush=True)
   if name=='BMW-chassis':
    for side in ['L','R']:
     pg.evaluate('''side=>{let b=__bodylab,c=b.camera,p=b.parts().find(x=>x.id==='Wing_Endplate_'+side),v=p.box.getCenter(p.box.min.clone()),s=side==='R'?1:-1;b.controls.target.copy(v);c.position.set(v.x+s*.95,v.y+.22,v.z-.36);c.zoom=1.65;c.updateProjectionMatrix();b.controls.update()}''',side)
     pg.wait_for_timeout(500);pg.locator('#viewport').screenshot(path=str(out/(name+'-'+side+'-'+version+'.png')),timeout=120000)
    pg.evaluate('''()=>{let b=__bodylab,c=b.camera,p=b.parts().filter(x=>x.family==='spoiler'),v=p[0].box.clone();p.forEach(x=>v.union(x.box));let q=v.getCenter(v.min.clone());b.controls.target.copy(q);c.position.set(q.x+2,q.y+.85,q.z-2.8);c.zoom=1.1;c.updateProjectionMatrix();b.controls.update()}''')
    pg.wait_for_timeout(500);pg.locator('#viewport').screenshot(path=str(out/(name+'-assembly-'+version+'.png')),timeout=120000)
   if version=='before':continue
   r=pg.evaluate('''async()=>{let b=__bodylab,p=b.parts().filter(x=>x.family==='spoiler'&&(/^(Wing_|Rear_GT_Wing)/.test(x.id))),c=b.scan(),V=c.min.constructor,BVH=c.body.bvh.constructor,{Manifold,Mesh}=await (await import('/body/vendor/manifold.js')).default().then(k=>{k.setup();return k}),stats=[];let solid=new Map();
   for(const x of p){const g=x.group.children[0].geometry,m=new Manifold(new Mesh({numProp:3,vertProperties:Float32Array.from(g.attributes.position.array),triVerts:Uint32Array.from(g.index.array)}).merge());solid.set(x.id,m);stats.push({id:x.id,status:m.status(),volume:m.volume()});}const blade=p.find(x=>x.id==='Rear_GT_Wing_Blade'),g=blade.group.children[0].geometry,pos=g.attributes.position,checks=[];
   for(const [s,id] of [[-1,'L'],[1,'R']]){const end=p.find(x=>x.id==='Wing_Endplate_'+id),eg=end.group.children[0].geometry,outer=s===1?end.box.max.x:end.box.min.x,tip=s===1?blade.box.max.x:blade.box.min.x,inner=s===1?end.box.min.x:end.box.max.x,tree=new BVH(eg.clone()),samples=[],seats=[];for(let k=0;k<pos.count;k++)if(Math.abs(pos.getX(k)-tip)<.0001){const pt=new V(outer,pos.getY(k),pos.getZ(k)),d=tree.closestPointToPoint(pt).distance;samples.push(d*1000);seats.push(tree.closestPointToPoint(new V(tip,pos.getY(k),pos.getZ(k))).distance*1000)}let normalMax=0,faceCount=0;const ep=eg.attributes.position,en=eg.attributes.normal,eu=eg.attributes.uv,ei=eg.index;for(let j=0;j<ei.count;j+=3){const ii=[ei.getX(j),ei.getX(j+1),ei.getX(j+2)];if(ii.every(n=>Math.abs(ep.getX(n)-outer)<.00005)){faceCount++;for(const n of ii)normalMax=Math.max(normalMax,Math.acos(Math.max(-1,Math.min(1,en.getX(n)*s)))*180/Math.PI)}}const cut=solid.get(blade.id).intersect(solid.get(end.id));checks.push({id,gapMm:(outer-tip)*s*1000,seatMm:(tip-inner)*s*1000,coveredMaxMm:Math.max(...samples),faceCount,normalMax,samples:samples.length,contactMm:Math.max(...seats),overlapMm3:cut.volume()*1e9});cut.delete()}
   let errors=[];for(const x of p.filter(x=>/Wing_(Pedestal|Clevis|Hook)_/.test(x.id))){let m=solid.get(x.id),q=m.intersect(solid.get(blade.id));if(q.volume()*1e9>0.1)errors.push({id:x.id,contactMm3:q.volume()*1e9});q.delete()}for(let m of solid.values())m.delete();
   const glb=await b.glb(p),dv=new DataView(glb.buffer,glb.byteOffset,glb.byteLength),j=JSON.parse(new TextDecoder().decode(glb.subarray(20,20+dv.getUint32(12,true))));return {stats,checks,bladeMountOverlaps:errors,bytes:glb.length,names:j.nodes.map(n=>n.name)} }''')
   (out/(name+'.json')).write_text(json.dumps(r,indent=2));print(name,r['checks'],r['bladeMountOverlaps'],[(x['id'],x['status'],x['volume']) for x in r['stats'] if x['status']!='NoError' or x['volume']<=0],flush=True)
   assert all(x['status']=='NoError' and x['volume']>0 for x in r['stats']),r
   assert all(4<x['gapMm']<5.7 and .3<x['seatMm']<2 and x['coveredMaxMm']<.2 and abs(x['overlapMm3'])<.1 and x['contactMm']<.2 and x['normalMax']<.1 and x['faceCount']>0 for x in r['checks']),r
   assert len([n for n in r['names'] if n.startswith('Wing_Endplate_') and n.endswith('_shell')])==2,r
  assert not errors,errors
  pg.close()
 b.close()
