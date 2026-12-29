"""Run against the actual Wheel Studio URL with Playwright Chromium.
--capture uses the normal 64-ray Ultra PNG path. --width overrides only
the output dimensions for slow software renderers. The 576 px capture
uses Pillow to check for repeated chrome edges and loss of focus.
"""
import argparse
import json
import os
from pathlib import Path
import struct

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--url', default='http://127.0.0.1:8000/wheels/')
parser.add_argument('--output', type=Path, default=Path('test-results/wheel-macro'))
parser.add_argument('--capture', action='store_true')
parser.add_argument('--width', type=int, default=3840)
args = parser.parse_args()
args.output.mkdir(parents=True, exist_ok=True)

# A sharp four-corner window, repeated three times. Deliberately omit the
# new values to check older saved projects. The cap surface is at 42.8 mm.
design = dict(pattern='Custom Cut', spokes=3, rotation=-22, windowRound=0,
              custom=[[.047, -.22], [.99, -.318], [.99, .318], [.047, .22]],
              lugs=6, clock=30, offset=19, pcd=114.3, bevel=1.8, capLift=5,
              faceThickness=17, lipDepth=88, boltStyle='Round', signature='Cap stamp',
              finishes={k: dict(preset='Gloss black' if k in ('center', 'barrel')
                                else 'Polished') for k in ('center', 'barrel', 'cap', 'bolts')})
focus = .192582396240234
metal = dict(color='#dce0e3', roughness=.025, metalness=1, clearcoat=1, detail=1)
look = dict(version=2, controls=dict(
    focal=135, focus=focus, aperture=16, key=2, fill=.9, rim=2.2, strip=2.2,
    azimuth=32, environment=.875, exposure=0, vignette=.6, ao=.6, softness=.5,
    grain=0, bloom=.005, aspect=1.5, background='#111419', look='Machined metal',
    quality='ultra', tone='aces', size=args.width, aa=4, pixel=2, dofquality=48,
    aniso=16, dof=True, ground=False, hdr=True),
    camera=dict(position=[-1.3806119335386162, -184.5052782608651, 96.80484828819797],
                target=[-.016241836498905773, 16.911849511474337, 37.97713279432657]),
    materials={'center': dict(color='#17191e', roughness=.915, metalness=0, clearcoat=.46, detail=1),
               'lip': {**metal, 'clearcoat': .39}, 'barrel': {**metal, 'color': '#17191e', 'clearcoat': .95},
               'bolts': {**metal, 'color': '#ffffff', 'metalness': .94},
               'lugs': metal, 'cap': {**metal, 'roughness': .055},
               'EPDM seal': {**metal, 'color': '#212328', 'clearcoat': 0}})

probe = """()=>{
 const w=__offsetWorks,d=w.dimensions(),s=w.state();
 const get=name=>w.root.getObjectByName(name);
 const face=get('CNC face • radial cutouts + drilled bore'),m=face.material;
 const {position:p,normal:n}=face.geometry.attributes;
 const stats={count:p.count,bevel:0,top:0,scale:m.normalScale.x,coat:m.clearcoatNormalScale.x};
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=Math.hypot(x,y);
  if(!Number.isFinite(x+y+z+n.getX(i)+n.getY(i)+n.getZ(i)))throw Error('Invalid vertex');
  if(r>d.hub+10&&r<d.outer-8&&Math.abs(n.getZ(i))>.25&&Math.abs(n.getZ(i))<.94)stats.bevel++;
 }
 for(const [part,add] of [['Perimeter bolt heads',6],['Perimeter washers',1]]){
  const partMesh=get(part),a=partMesh.geometry.attributes;
  if(partMesh.material.normalScale.x>.018)throw Error('Fastener normal too strong');
  for(let i=0;i<a.position.count;i++){
   if(Math.abs(a.position.getZ(i)-d.centerTop-d.bevel-add)>.0001)continue;
   if(a.normal.getZ(i)<.99999)throw Error('Non-planar hardware land');
   stats.top++;
  }
 }
 if(get('Valve grommet').material.metalness!==0)throw Error('Metallic seal');
 return stats;
}"""

def check_bands(target):
    # These normalized bands are specific to the fixed 576 x 384 camera above.
    # RMS second differences spike on repeated chrome edges. Check the stamp
    # separately so a blank frame or full-frame blur cannot pass.
    from PIL import Image
    with Image.open(target) as png:
        img = png.convert('L')
        w,h = img.size
        l = img.load()
        def band(x0,y0,x1,y1):
            x0,y0,x1,y1=int(w*x0),int(h*y0),int(w*x1),int(h*y1)
            energy = sum((l[x,y-1]-2*l[x,y]+l[x,y+1])**2
                         for y in range(y0,y1) for x in range(x0,x1))
            return (energy / ((x1-x0)*(y1-y0)))**.5
        far, near, stamp = band(.16,.23,.84,.31), band(.06,.77,.94,.87), band(.18,.46,.82,.53)
        print('Far ring, near ring, stamp',far,near,stamp,flush=True)
        assert max(far,near)<11 and stamp>5, (far,near,stamp)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
        args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport=dict(width=790,height=480),accept_downloads=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda e: errors.append(e.text) if e.type=='error' else None)
    page.add_init_script("localStorage.setItem('offset-works-v1',"+json.dumps(json.dumps(design))+")")
    page.set_default_timeout(240000)
    page.goto(args.url)
    page.wait_for_function('window.__offsetWorks && __offsetWorks.root.children.length')
    initial = page.evaluate(probe)
    print('Angular wheel',initial,flush=True)
    assert initial['bevel']>100 and initial['top']>100
    assert abs(initial['scale']-.19*.24)<1e-6
    assert abs(initial['coat']-.19*.24*.68)<1e-6

    def edges(radius, width):
        page.evaluate("""([r,w])=>{
         for(const [key,v] of Object.entries({cornerRadius:r,windowBevel:w})){
          const e=document.getElementById(key+'-r');e.value=v;
          e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));
         }
         return new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))
        }""", [radius, width])
        return page.evaluate(probe)

    sharp = edges(0,.5)
    assert sharp['count']!=initial['count']
    assert edges(3,1.2)==initial
    before = page.evaluate('__offsetWorks.state()')
    page.evaluate("document.querySelector('.offset-photo-open').click()")
    page.wait_for_selector('#ph-capture')
    restored = page.evaluate("""cfg=>{
     const $=id=>document.getElementById('ph-'+id);
     const width=String(cfg.controls.size);
     if(![...$('size').options].some(o=>o.value===width))$('size').add(new Option(width,width));
     $('lookjson').value=JSON.stringify(cfg);$('pastelook').click();
     $('material').value='EPDM seal';$('material').dispatchEvent(new Event('change'));
     if(!$('metal').disabled||+$('metal').value!==0)throw Error('EPDM control');
     $('material').value='center';$('material').dispatchEvent(new Event('change'));
     if($('metal').disabled)throw Error('Metal slider remained disabled');
     $('copylook').click();
     return JSON.parse($('lookjson').value);
    }""", look)
    assert abs(float(restored['controls']['focus'])-focus)<1e-9
    seal = restored['materials']['EPDM seal']
    assert seal['metalness']==0 and seal['roughness']>=.55 and seal['clearcoat']==0
    print('Look round trip',restored['controls']['focus'],seal,flush=True)
    if args.capture:
        with page.expect_download(timeout=1800000) as dl:
            page.evaluate("document.querySelector('#ph-capture').click()")
        target = args.output/'macro.png'
        dl.value.save_as(target)
        width,height = struct.unpack('>II',target.read_bytes()[16:24])
        assert width==args.width and height==round(width/1.5)
        print('Ultra PNG',width,height,flush=True)
        if width==576:
            check_bands(target)
    page.wait_for_function('OffsetPhoto.diagnostics()?.apertureFilter && Math.abs(OffsetPhoto.diagnostics().focusM - 0.192582396240234) < 1e-9')
    page.evaluate("""()=>{const d=document.getElementById('ph-dof');d.checked=false;
                     d.dispatchEvent(new Event('input'))}""")
    page.wait_for_function('OffsetPhoto.diagnostics()?.apertureFilter===false')
    page.evaluate('OffsetPhoto.close()')
    assert page.evaluate('__offsetWorks.state()')==before
    assert not errors,errors
    browser.close()
