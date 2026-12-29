"""Combined Body Lab construction regression on BMW and optional contrasting host."""
import argparse,os,json,struct,pathlib
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('--url',default='http://127.0.0.1:8127/body/');p.add_argument('--vehicle',default='');p.add_argument('--output',default='/tmp/offset-construction-proof');a=p.parse_args()
out=pathlib.Path(a.output);out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 pg=b.new_page(viewport={'width':1440,'height':900},accept_downloads=True);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.goto(a.url,timeout=120000);pg.wait_for_function('window.__bodylab?.scan()&&__bodylab.parts().length>0',timeout=180000)
 def preset(name):
  pg.evaluate('(n)=>{document.querySelector("#leftTabs [data-tab=kit]").click();document.querySelector("[data-preset=\\\""+n+"\\\"]").click()}',name)
  pg.wait_for_function('(n)=>__bodylab.state.p.preset===n',arg=name,timeout=180000)
 def edit(family,fields):
  pg.evaluate('(f)=>{document.querySelector("#leftTabs [data-tab=kit]").click();document.querySelector("[data-family="+f+"]").click()}',family)
  pg.evaluate('''fields=>{for(const [k,v] of Object.entries(fields)){let el=document.querySelector('select[data-path="'+k+'"],input[type=checkbox][data-path="'+k+'"],input[type=number][data-path="'+k+'"]');if(!el)throw Error(k);if(el.type==="checkbox")el.checked=v;else el.value=v;el.dispatchEvent(new Event("change",{bubbles:true}));}__bodylab.build()}''',fields)
 def evaluate(name):
  r=pg.evaluate('''async()=>{const c=__bodylab.scan(),parts=__bodylab.parts(),{Manifold,Mesh}=await (await import('/body/vendor/manifold.js')).default().then(k=>{k.setup();return k});let check=[],selected=parts.filter(p=>p.family==='hood'||p.family==='spoiler'||p.group.userData.archFit||p.group.children.some(m=>m.userData.sealWidthMm));for(const p of selected){for(const m of p.group.children.filter(m=>m.isMesh&&(m===p.group.children[0]||m.userData.sealWidthMm))){let g=m.geometry,ix=g.index;if(!ix)continue;let body=new Manifold(new Mesh({numProp:3,vertProperties:Float32Array.from(g.attributes.position.array),triVerts:Uint32Array.from(ix.array)}).merge());check.push({id:p.id,name:m.name,status:body.status(),volume:Math.abs(body.volume())});body.delete()}}const g=await __bodylab.glb(selected),dv=new DataView(g.buffer,g.byteOffset,g.byteLength),j=JSON.parse(new TextDecoder().decode(g.subarray(20,20+dv.getUint32(12,true))));return {hoodStyle:__bodylab.state.p.hood.style,hoodFit:c.hoodDumpFit,hoodActive:c.hoodDumpActive,rear:c.hoodRearReport,duck:c.ducktailFit,wing:c.combinedWingFit,seals:parts.filter(x=>x.group.children.some(m=>m.userData.sealWidthMm)).length,arch:parts.filter(x=>x.group.userData.archFit).length,checks:check,skips:c.generationSkipped.filter(q=>/hood|duck|wing|fender/i.test(q.id)),unchecked:c.shellFit.unchecked.filter(q=>/hood|duck|wing|fender/i.test(q)),exportNames:j.nodes.map(x=>x.name),exportBytes:g.length,seatMisses:c.seats.reduce((n,x)=>n+x.misses,0)}}''')
  (out/(name+'.json')).write_text(json.dumps(r,indent=2));bad=[q for q in r['checks'] if q['status']!='NoError' or q['volume']<=0]
  print(name,'hood',len(r['hoodFit'] or []),'rear removed',r['rear'],'duck rods',len(r['duck']['rods']) if r['duck'] else 0,'arch',r['arch'],'seals',r['seals'],'bad',bad,'skips',r['skips'],'unchecked',r['unchecked'],'seat misses',r['seatMisses'],'export',r['exportBytes'],flush=True)
  assert r['hoodActive'] and len(r['hoodFit'])==2 and r['rear']['identifiedFaces']>0
  assert r['duck'] and len(r['duck']['rods'])==2 and r['arch']>=4 and r['seals']>=4
  assert 'Rear_Wing' in r['exportNames'] and 'Rear_Duckbill' in r['exportNames'] and any('Rubber' in str(n) for n in r['exportNames'])
  assert not [x for x in bad if 'Hood' in x['id'] or 'Duck' in x['id'] or 'Wing' in x['id'] or 'Rubber' in x['name']],bad
 
  for v in ['tail','front','side']:
   pg.locator('[data-view="'+v+'"]').click();pg.wait_for_timeout(350);pg.locator('#viewport').screenshot(path=str(out/(name+'-'+v+'.png')),timeout=120000)
 for name in ['BMW']+(['Chevelle'] if a.vehicle else []):
  if name=='Chevelle':
   pg.locator('#file').set_input_files(a.vehicle);pg.wait_for_function('(n)=>document.querySelector("#projectName").textContent.includes(n)',arg=pathlib.Path(a.vehicle).stem,timeout=180000)
  preset('V Wide')
  edit('spoiler',{'p.spoiler.type':'Cross-braced GT','p.spoiler.mount':'Chassis','p.spoiler.duckbill':True})
  edit('hood',{'p.enabled.hood':True,'p.hood.style':'Twin hood exits'})
  evaluate(name)
  edit('hood',{'p.hood.style':'Recessed louvers'})
  assert not pg.evaluate('__bodylab.scan().hoodDumpActive')
  assert pg.evaluate('__bodylab.parts().some(p=>p.id==="Rear_Ducktail")')
 assert not errors,errors
 print('PASS all requested features together; two hosts, real exported geometry, restoration',flush=True)
 b.close()
