"""Rendered ducktail/canard regression; serve repository root using HTTP.
Usage: CHROMIUM_PATH=/path/to/chromium python tests/aero-fit-audit.py --url http://localhost:8000/body/ [--vehicle path.glb]
"""
import argparse,json,os,pathlib,sys
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser();parser.add_argument('--url',default='http://localhost:8000/body/');parser.add_argument('--vehicle',default='');parser.add_argument('--output',default='test-results/aero-fit');parser.add_argument('--sweep',action='store_true');args=parser.parse_args()
out=pathlib.Path(args.output);out.mkdir(exist_ok=True,parents=True)
failures=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':1440,'height':900});page.on('pageerror',lambda e: failures.append(str(e)))
 page.goto(args.url,timeout=120000);page.wait_for_function('window.__bodylab && __bodylab.scan() && __bodylab.parts().length>0',timeout=180000)
 if args.vehicle:
  page.locator('#file').set_input_files(args.vehicle);page.wait_for_function('(n)=>document.querySelector("#projectName").textContent.includes(n)',arg=pathlib.Path(args.vehicle).stem,timeout=180000)
 def preset(name):
  page.evaluate('(n)=>{document.querySelector("#leftTabs [data-tab=kit]").click();document.querySelector("[data-preset=\\\""+n+"\\\"]").click()}',name)
  page.wait_for_function('(n)=>__bodylab.state.p.preset===n',arg=name,timeout=180000)
 def edit(family,params):
  page.evaluate('(f)=>{document.querySelector("#leftTabs [data-tab=kit]").click();document.querySelector("[data-family="+f+"]").click()}',family)
  page.evaluate('''(params)=>{for(const [name,value] of Object.entries(params)){let el=document.querySelector('select[data-path="'+name+'"],input[type=number][data-path="'+name+'"],input[type=checkbox][data-path="'+name+'"]');if(!el)throw Error(name);if(el.type==="checkbox")el.checked=value;else el.value=value;if(el.type==="number")el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));} __bodylab.build()}''',params)
 def report(name,screens=False):
  r=page.evaluate('''async()=>{const c=__bodylab.scan(),s=__bodylab.state,parts=__bodylab.parts(),V=c.min.constructor,BVH=c.body.bvh.constructor;
    const {Mesh,Manifold}=await (await import('/body/vendor/manifold.js')).default().then(k=>{k.setup();return k});
    let result=[],bvhs=new Map();
    const tree=p=>{if(!bvhs.has(p.id))bvhs.set(p.id,new BVH(p.group.children[0].geometry.clone()));return bvhs.get(p.id)};
    for(const part of parts.filter(p=>p.family==='canards'||p.id==='Rear_Ducktail')){
      const g=part.group.children[0].geometry,ix=g.index.array;let solid=new Manifold(new Mesh({numProp:3,vertProperties:Float32Array.from(g.attributes.position.array),triVerts:Uint32Array.from(ix)}).merge());
      result.push({id:part.id,status:solid.status(),vol:Math.abs(solid.volume()),box:part.box.min.toArray().concat(part.box.max.toArray())});solid.delete();
    }
    let contact=[];
    for(const f of c.canardFit){
      const part=parts.find(p=>p.id===f.id);if(!part)continue;
      const fascia=parts.filter(p=>p.family===(f.front?'frontBumper':'rearBumper')&&/_(Fascia|Corner_[LR])$/.test(p.id));
      let blade=0,host=0,n=0;
      for(const [i,root] of f.root.entries()){let q=new V(...root);
        blade=Math.max(blade,tree(part).closestPointToPoint(q)?.distance??99);
        const actualHost=f.wrap?parts.find(p=>p.id===f.rootHosts[i]):null;
        host=Math.max(host,f.wrap?(actualHost?tree(actualHost).closestPointToPoint(q)?.distance??99:c.body.bvh.closestPointToPoint(q)?.distance??99):f.installed?Math.min(...fascia.map(p=>tree(p).closestPointToPoint(q)?.distance??99)):c.body.bvh.closestPointToPoint(q)?.distance??99);n++;
      }
      const box=part.box;
      contact.push({id:f.id,n,front:f.front,wrap:f.wrap,bumperMm:(f.mountLengths?.bumper||0)*1000,fenderMm:(f.mountLengths?.fender||0)*1000,bladeMm:blade*1000,hostMm:host*1000,clearanceMm:(f.front?box.min.z-f.wheelLimit:f.wheelLimit-box.max.z)*1000})
    }
    let duckBounds=null;if(c.ducktailFit){const part=parts.find(p=>p.id==='Rear_Ducktail'),d=c.ducktailFit;if(part)duckBounds={width:part.box.max.x-part.box.min.x,leftLimit:d.left,rightLimit:d.right,left:part.box.min.x,right:part.box.max.x}}
    return {p:s.p.spoiler,enabled:s.p.enabled,canards:s.p.canards,duck:c.ducktailFit,blades:c.canardFit,parts:result,contact,duckBounds,skip:c.generationSkipped,fit:c.shellFit,seats:c.seats}}''')
  (out/(name+'.json')).write_text(json.dumps(r,indent=2))
  bad=[x for x in r['parts'] if x['status']!='NoError' or x['vol']<=0]
  expected=2*(r['canards']['count']+int(r['canards']['rear'])) if r['enabled']['canards'] else 0
  clearance=min([x['clearanceMm'] for x in r['contact']],default=999)
  host=max([x['hostMm'] for x in r['contact']],default=0);blade=max([x['bladeMm'] for x in r['contact']],default=0)
  print(name,'duck',r['duckBounds'],'blades',len(r['blades']),'clearance',round(clearance,2),'root-host',round(host,2),'root-blade',round(blade,2),'bad',bad,'skips',r['skip'],'unchecked',r['fit']['unchecked'],flush=True)
  if bad or any(x.startswith(('Canard_','Rear_Ducktail')) for x in r['fit']['unchecked']) or clearance<10 or host>3 or blade>3:failures.append(name+' mesh/contact checks')
  if r['duckBounds'] and (r['duckBounds']['left']<r['duckBounds']['leftLimit']-.001 or r['duckBounds']['right']>r['duckBounds']['rightLimit']+.001):failures.append(name+' deck width')
  if name.startswith(('V-Wide-duck','Duck-max')) and not r['duckBounds']:failures.append(name+' missing ducktail')
  if len(r['blades'])!=expected:failures.append(name+' missing blades')
  if any(x['front'] and (not x.get('wrap') or x['bumperMm']<58 or x['fenderMm']<14) for x in r['contact']):failures.append(name+' missing physical bumper-to-fender mounting length')
  if screens:
   for v in (['rear','side','tail'] if r['duckBounds'] else ['front','side','3d']):
    el=page.locator('[data-view="'+v+'"]')
    if el.count():
     el.click(timeout=120000);page.locator('#viewport').screenshot(path=str(out/(name+'-'+v+'.png')),timeout=120000)
  return r
 preset('V Wide');edit('spoiler',{'p.spoiler.type':'Ducktail'});report('V-Wide-duck',True)
 edit('spoiler',{'p.spoiler.width':100,'p.spoiler.height':230,'p.spoiler.chord':300});report('Duck-max',True)
 edit('spoiler',{'p.spoiler.setback':-350});report('Duck-max-rearward')
 edit('spoiler',{'p.spoiler.setback':350});report('Duck-max-forward')
 preset('R Time Attack');edit('canards',{'p.canards.form':'Original','p.canards.cup':55,'p.canards.tipFence':0,'p.canards.rootFlange':7,'p.canards.rear':True});report('Original-canards',True)
 edit('canards',{'p.canards.count':3,'p.canards.reach':150,'p.canards.length':350,'p.canards.sweep':120,'p.canards.attack':55,'p.canards.rootFlange':0,'p.canards.tipFence':70});report('Maximum-canards',True)
 if args.sweep:
  for name in ['S Touring','D Spec','Evo Club','Evo Sprint','Evo Rally','Evo Track','V Wide','D Pro','R Time Attack','Rivet Circuit','Flush Street','Box Touring','Attack Aero','Retro Club']:
   preset(name);report(name)
 b.close()
print('FAILURES',failures,flush=True)
if failures:sys.exit(1)
