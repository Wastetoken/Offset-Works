"""Check the actual combined or standalone Wheel Studio in Chromium.
Run with --url http://127.0.0.1:8000/wheels/ or the standalone root.
"""
import argparse
import json
import os
from pathlib import Path
import struct

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--url', default='http://127.0.0.1:8000/wheels/')
parser.add_argument('--output', default='test-results/wheel-design')
args = parser.parse_args()
out = Path(args.output)
out.mkdir(exist_ok=True, parents=True)

# Probe the mesh directly. Ensure the front annulus, seat and through
# opening have the expected radii, even without lug hardware.
pockets = """()=>{
 const w=__offsetWorks,d=w.dimensions(),s=w.state();
 const g=w.root.children.find(a=>a.userData.component==='center').children[0].geometry;
 const p=g.attributes.position;
 const points=Array.from({length:s.lugs},(_,k)=>{
  const angle=Math.PI/2+2*Math.PI*(k/s.lugs+s.clock/360);
  return [Math.cos(angle)*d.lugR,Math.sin(angle)*d.lugR];
 });
 const found=points.map(()=>[false,false,false]),eps=.002;
 for(let j=0;j<p.count;j++){
  const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
  if(!Number.isFinite(x+y+z))throw Error("Invalid face coordinate");
  if(Math.abs(Math.hypot(x,y)-d.lugR)>d.mouth+eps)continue;
  points.forEach(([a,b],k)=>{
   const r=Math.hypot(x-a,y-b);
   if(r<d.lugH-.08)throw Error('Closed lug bore');
   if(Math.abs(r-d.mouth)<eps&&Math.abs(z-d.deck)<eps)found[k][0]=true;
   if(Math.abs(r-d.lugH-.65)<eps&&Math.abs(z-d.seat)<eps)found[k][1]=true;
   if(Math.abs(r-d.lugH)<eps&&z<d.seat)found[k][2]=true;
  });
 }
 return found;
}"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
        args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width':390,'height':740}, is_mobile=True, has_touch=True)
    page.set_default_timeout(150000)
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    page.goto(args.url)
    page.wait_for_function('window.__offsetWorks && __offsetWorks.root.children.length')
    for width in (320,360,390):
        page.set_viewport_size(dict(width=width,height=740))
        page.wait_for_timeout(220)
        clipped = page.evaluate("""()=>[...document.querySelectorAll("header button,.tabs button,.scroll,.preset,.finishOption,.mobileViews")].filter(el=>{
          let r=el.getBoundingClientRect();return r.width&&(r.left<-.5||r.right>innerWidth+.5||el.scrollWidth>el.clientWidth+2)
        }).map(el=>el.id||el.innerText.slice(0,15))""")
        assert not clipped,(width,clipped)
    print("Mobile layout OK",flush=True)
    def wait_build():
        page.evaluate('()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))')
        assert not errors,errors
    def state():
        return page.evaluate('__offsetWorks.state()')
    def change(fields):
        page.evaluate("""fields=>{
         for(const [k,v] of Object.entries(fields)){
          const el=document.querySelector('[data-key="'+k+'"]');
          if(el.type==='checkbox')el.checked=v;else el.value=v;
          if(el.type==='number')el.dispatchEvent(new Event('input'));
          el.dispatchEvent(new Event('change'));
         }
        }""",fields)
        wait_build()
    def verify():
        result=page.evaluate(pockets)
        assert all(all(row) for row in result),result
    initial=state()
    for name in ('Bronze twin','Circuit ten','Blade five','Split mesh','Deep five','Rally six'):
        page.locator('[data-series="'+name+'"]').tap()
        wait_build()
        s=state()
        assert s['series']==name and all(s[k]==initial[k] for k in ('pcd','diameter','width','offset','lugs','bore'))
        verify()
        print(name, page.locator('#polyCount').inner_text(),flush=True)
    page.locator('[data-tab=hardware]').tap()
    # Exercise both flange placements and the thickest shell in the UI.
    for mount, profile, style, size, wall in [
        ('Rear','Stepped','Round',14,9),('Front','Reverse','Hex',7,3),
        ('Front','Stepped','12-point',9,5.5)
    ]:
        page.locator('[data-tab=fit]').tap()
        change(dict(centerMount=mount))
        page.locator('[data-tab=halves]').tap()
        change(dict(profile=profile,wall=wall))
        page.locator('[data-tab=hardware]').tap()
        change(dict(boltStyle=style,boltSize=size))
        clearance = page.evaluate("""()=>{
          const w=__offsetWorks, d=w.dimensions(), s=w.state();
          let gap=Infinity;
          for(const name of ['Perimeter bolt heads','Perimeter washers']){
            const attr=w.root.getObjectByName(name).geometry.attributes;
            const p=attr.position, n=attr.normal;
            const top=(s.centerMount==='Rear'?d.joint+4:d.centerTop+d.bevel)+(name.endsWith('heads')?6:1);
            let land=0;
            for(let i=0;i<p.count;i++){
              gap=Math.min(gap,d.seatR-2-s.wall-Math.hypot(p.getX(i),p.getY(i)));
              if(Math.abs(p.getZ(i)-top)<.0001){
                land++;
                if(n.getZ(i)<.99999)throw Error('Sloping fastener land');
              }
            }
            if(!land)throw Error('Missing top land');
          }
          return gap;
        }""")
        assert clearance>=.999, (profile, mount, style, clearance)
        print(mount,profile,style,'washer clearance (mm)',round(clearance,3),flush=True)
    change(dict(showLugs=False,lugs=4,pcd=90,lugHole=19,pocket=42,recess=26,relief=15,clock=-31))
    verify()
    assert page.evaluate('__offsetWorks.root.children.find(x=>x.userData.component==="lugs").children.length')==0
    change(dict(showLugs=True,lugs=6,pcd=139.7,recess=0,pocket=30,valveClock=-90))
    verify()
    for style in ['Open hex','Acorn','Spline drive','12-point','Extended tuner','Closed hex']:
        change(dict(lugStyle=style))
        assert page.evaluate('n=>!!__offsetWorks.root.getObjectByName(n+" lug nuts")',style)
    change(dict(valveStyle='Flush',valveClock=90,capStyle='Domed',recess=15))
    assert page.evaluate('!!__offsetWorks.root.getObjectByName("Flush valve")')
    print('4/6 lug fitment, seat, valve and lug styles OK',flush=True)
    page.locator('#undo').tap()
    assert state()['recess']==0
    page.locator('#redo').tap()
    assert state()['recess']==15
    page.locator('#showRight').tap()
    page.locator('[data-finish="Textured black"]').tap()
    page.locator('#finishSurface').select_option('Fine powder')
    page.locator('#partColor').fill('#9f282d')
    page.locator('#partColor').dispatch_event('change')
    page.locator('[data-mat=scale]').fill('0.76')
    page.locator('[data-mat=scale]').dispatch_event('change')
    recipe=state()
    assert recipe['finishes']['center']['color']=='#9f282d'
    with page.expect_download() as dl:
        page.locator('#save').tap()
    project=out/'recipe.json'
    dl.value.save_as(project)
    assert json.loads(project.read_text())['design']==recipe
    page.reload()
    page.wait_for_function('window.__offsetWorks')
    assert state()==recipe
    page.locator('[data-series="Deep five"]').tap()
    page.locator('#fileInput').set_input_files(str(project))
    page.wait_for_function('__offsetWorks.state().series==="Rally six"')
    assert state()==recipe
    print('Paint, undo, redo, save, reload and JSON import OK',flush=True)
    with page.expect_download(timeout=210000) as dl:
        page.locator('#export').tap()
    target=out/'Powder.glb'
    dl.value.save_as(target)
    data=target.read_bytes()
    assert struct.unpack_from('<4sII',data)==(b'glTF',2,len(data))
    doc=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
    center=next(m for m in doc['materials'] if m.get('name')=='center')
    assert center['pbrMetallicRoughness']['metallicFactor']==0
    assert all('bufferView' in img for img in doc['images'])
    strength = recipe['finishes']['center']['grain']*.24
    assert abs(center['normalTexture']['scale']-strength)<1e-6
    coat = center['extensions']['KHR_materials_clearcoat']
    assert abs(coat['clearcoatNormalTexture']['scale']-.68*strength)<1e-6
    assert coat['clearcoatRoughnessFactor']>=.35
    seal = next(m for m in doc['materials'] if m.get('name')=='EPDM seal')
    assert seal['pbrMetallicRoughness']['metallicFactor']==0
    assert seal['pbrMetallicRoughness']['roughnessFactor']>=.55
    assert 'metallicRoughnessTexture' in center['pbrMetallicRoughness']
    assert 'clearcoatNormalTexture' in center['extensions']['KHR_materials_clearcoat']
    assert next(n['extras']['designRecipe'] for n in doc['nodes'] if 'designRecipe' in n.get('extras',{}))==recipe
    assert not errors,errors
    print('Assembled powder GLB OK',len(data),flush=True)
    browser.close()
