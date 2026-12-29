"""Wheel Studio tire integration audit using the actual entry point."""
import argparse, json, os, struct
from pathlib import Path
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser()
ap.add_argument('--url',default='http://127.0.0.1:8000/wheels/')
ap.add_argument('--output',default='test-results/tire')
args=ap.parse_args()
out=Path(args.output);out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=b.new_page(viewport={'width':960,'height':720},accept_downloads=True)
    err=[];page.on('pageerror',lambda e:err.append(str(e)))
    page.goto(args.url);page.wait_for_function('window.__offsetWorks && __offsetWorks.root.children.length')
    get=lambda:page.evaluate('__offsetWorks.state()')
    assert not get()['tireEnabled']
    page.locator('[data-tab=tires]').click()
    page.locator('[data-key=tireEnabled]').check()
    page.wait_for_function("__offsetWorks.root.children.find(x=>x.userData.component==='tire').children.length===1")
    def select(k,v):
        page.locator('[data-key='+k+']').select_option(v)
        page.wait_for_function("([k,v])=>__offsetWorks.state()[k]===v",arg=[k,v])
        page.wait_for_function('([k,v])=>{const o=__offsetWorks.root.children.find(c=>c.userData.component==="tire")?.children[0];return o && (k==="tirePattern"?o.userData.tread===v:k==="tireBrand"?o.userData.brand===v:true)}',arg=[k,v],timeout=60000)
        page.wait_for_timeout(300)
    def probe():
        return page.evaluate("""()=>{const w=__offsetWorks,f=w.tireFit(),o=w.root.children.find(c=>c.userData.component==='tire').children[0],g=o.geometry,p=g.attributes.position,n=g.attributes.normal;let max=0,min=Infinity,bad=0;
        for(let i=0;i<p.count;i++){const r=Math.hypot(p.getX(i),p.getY(i));max=Math.max(max,r);min=Math.min(min,r);if(!Number.isFinite(r+n.getX(i)+n.getY(i)+n.getZ(i)))bad++;}
        return {max,min,bad,width:g.boundingBox.max.z-g.boundingBox.min.z,expected:f,depth:o.userData.treadDepthMm,metal:o.material.map(m=>m.metalness)};}""")
    select('tireBrand','MICHELIN');select('tirePattern','Semi-slick');select('tireLettering','White raised')
    r=probe();assert r['bad']==0 and abs(r['max']-r['expected']['outer'])<.1 and abs(r['width']-r['expected']['section'])<.1,r
    assert r['metal']==[0,0,0]
    page.locator('#tireWear-n').fill('80');page.locator('#tireWear-n').dispatch_event('change');page.wait_for_function('()=>__offsetWorks.root.children.find(c=>c.userData.component==="tire").children[0].userData.treadDepthMm<3.5')
    assert probe()['depth']<r['depth']*.5
    page.locator('#tireWear-n').fill('0');page.locator('#tireWear-n').dispatch_event('change');page.wait_for_function('()=>__offsetWorks.root.children.find(c=>c.userData.component==="tire").children[0].userData.treadDepthMm>6.9')
    assert abs(probe()['depth']-r['depth'])<.01
    select('tirePattern','Competition slick');assert probe()['depth']==0
    page.locator('#undo').click();assert get()['tirePattern']=='Semi-slick'
    page.locator('#redo').click();assert get()['tirePattern']=='Competition slick'
    select('tirePattern','Directional sport')
    saved=get();page.reload();page.wait_for_function('window.__offsetWorks && __offsetWorks.root.children.length')
    assert get()==saved
    page.locator('[data-tab=tires]').click()
    for width in (320,360,390):
        page.set_viewport_size({'width':width,'height':740});page.wait_for_timeout(150)
        clipped=page.evaluate("()=>[...document.querySelectorAll('#leftTabs button')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>e.textContent)")
        assert not clipped,(width,clipped)
    with page.expect_download(timeout=180000) as dl:page.locator('#export').click()
    target=out/'tire.glb';dl.value.save_as(target)
    data=target.read_bytes();assert struct.unpack_from('<4sII',data)==(b'glTF',2,len(data))
    j=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
    root=next(n['extras'] for n in j['nodes'] if 'designRecipe' in n.get('extras',{}))
    assert root['tire']['brand']=='MICHELIN'
    assert next(n for n in j['nodes'] if n.get('extras',{}).get('role')=='tire')
    for name in ('Tire sidewall rubber','Tire tread rubber'):
        m=next(m for m in j['materials'] if m.get('name')==name)
        assert m['pbrMetallicRoughness']['metallicFactor']==0 and 'normalTexture' in m and 'metallicRoughnessTexture' in m['pbrMetallicRoughness']
    assert not err,err
    print('Tire options, sizing, slick/wear geometry, undo/reload, mobile navigation and embedded PBR GLB OK',len(data),flush=True)
    b.close()
