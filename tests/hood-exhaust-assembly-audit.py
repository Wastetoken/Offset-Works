"""Regression: exported host exhaust disappears only for hood exit, then returns.
Run with Chromium and repository served on localhost. Optional --vehicle stock GLB.
The host's original mesh is preserved and all emitted model coordinates remain visual only.
"""
import argparse,json,os,pathlib,struct
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('--url',default='http://127.0.0.1:8127/body/');p.add_argument('--vehicle',default='');p.add_argument('--output',default='/tmp/offset-full-host-audit');a=p.parse_args()
out=pathlib.Path(a.output);out.mkdir(exist_ok=True,parents=True)
def glb_counts(path):
 data=path.read_bytes()
 assert data[:4]==b'glTF' and struct.unpack_from('<I',data,8)[0]==len(data)
 n=struct.unpack_from('<I',data,12)[0];j=json.loads(data[20:20+n]);counts={}
 for node in j['nodes']:
  if 'mesh' not in node:continue
  total=0
  for prim in j['meshes'][node['mesh']]['primitives']:
   if prim.get('mode',4)!=4:continue
   idx=prim.get('indices',prim['attributes']['POSITION']);total+=j['accessors'][idx]['count']//3
  name=node.get('name','');counts[name]=counts.get(name,0)+total
 return counts
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 pg=b.new_page(viewport={'width':1440,'height':900},accept_downloads=True);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.goto(a.url,timeout=120000);pg.wait_for_function('window.__bodylab?.scan() && __bodylab.parts().length>0',timeout=180000)
 def hood(style):
  pg.evaluate('''style=>{document.querySelector("#leftTabs [data-tab=kit]").click();document.querySelector("[data-family=hood]").click();let e=document.querySelector('[data-path="p.enabled.hood"]');if(!e.checked){e.checked=true;e.dispatchEvent(new Event("change",{bubbles:true}))}e=document.querySelector('[data-path="p.hood.style"]');e.value=style;e.dispatchEvent(new Event("change",{bubbles:true}));__bodylab.build()}''',style)
  pg.wait_for_function('s=>__bodylab.state.p.hood.style===s',arg=style,timeout=180000)
 def render_export(tag):
  pg.locator('#rightTabs [data-tab=export]').click()
  with pg.expect_download(timeout=180000) as dl:pg.locator('#assembledGLB').click(timeout=180000)
  path=out/(tag+'.glb');dl.value.save_as(path)
  return glb_counts(path)
 def mesh_report():
  return pg.evaluate('''()=>{const c=__bodylab.scan(),source=__bodylab.source(),nodes={};source.traverse(m=>{if(m.isMesh){const n=m.name;nodes[n]=(nodes[n]||0)+(m.visible?(m.geometry.index?.count??m.geometry.attributes.position.count)/3:0)}});return {rear:c.hoodRearReport,active:c.hoodDumpActive,nodes,preview:c.v6Preview?.map(e=>({name:e.obj.name,hidden:!!e.hidden}))}}''')
 for car in ['BMW']+(['Chevelle'] if a.vehicle else []):
  if car=='Chevelle':
   pg.locator('#file').set_input_files(a.vehicle);pg.wait_for_function('n=>document.querySelector("#projectName").textContent.includes(n)',arg=pathlib.Path(a.vehicle).stem,timeout=180000)
  pg.evaluate('''()=>{document.querySelector('#leftTabs [data-tab=kit]').click();let e=[...document.querySelectorAll('input[data-path]')].find(x=>x.dataset.path==='p.trimPreview');if(!e)throw Error('Missing preview cut control');if(e.checked){e.checked=false;e.dispatchEvent(new Event('change',{bubbles:true}))}__bodylab.build()}''')
  assert not pg.evaluate('__bodylab.state.p.trimPreview')
  hood('Recessed louvers');before=mesh_report();baseline=render_export(car+'-rear-exhaust')
  hood('Twin hood exits');edited=mesh_report();exits=render_export(car+'-hood-exhaust')
  hood('Recessed louvers');after=mesh_report();restored=render_export(car+'-restored')
  assert edited['active'] and edited['rear']['identifiedFaces']>0 and not after['active']
  targets=edited['rear']['removed'];details=[]
  for target in targets:
   name=target['name'];old=baseline.get(name,0);cut=exits.get(name,0);new=restored.get(name,0)
   # Exporter may remove hidden components altogether or leave an empty node.
   assert old>0 and old-cut==target['faces'] and new==old,(car,name,old,cut,new,target)
   assert before['nodes'][name]-edited['nodes'][name]==target['faces'] and after['nodes'][name]==before['nodes'][name]
   details.append({'name':name,'originalTriangles':old,'hoodExitTriangles':cut,'restoredTriangles':new})
  # Compare all host meshes outside the union of intentional cut regions.
  excluded={e['name'] for e in (before['preview'] or [])+(edited['preview'] or [])+(after['preview'] or [])}|{x['name'] for x in targets}
  comparable=[n for n,v in before['nodes'].items() if v and n not in excluded and n in baseline]
  assert comparable
  unchanged=[n for n in comparable if baseline.get(n)==exits.get(n)==restored.get(n)]
  assert len(unchanged)==len(comparable),(car,[n for n in comparable if n not in unchanged])
  result={'car':car,'targets':details,'unrelatedHostMeshesUnchanged':len(unchanged),'restored':True}
  (out/(car+'.json')).write_text(json.dumps(result,indent=2));print(json.dumps(result),flush=True)
 assert not errors,errors
 print('PASS actual full-host GLB exhaust removal and restoration',flush=True)
 b.close()
