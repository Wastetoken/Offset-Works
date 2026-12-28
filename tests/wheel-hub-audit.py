"""CNC dish regression using the real Wheel Studio and Photo Studio.
Serve the combined repository via HTTP, then run:
CHROMIUM_PATH=/path/to/chromium python tests/wheel-hub-audit.py --capture
Requires Python Playwright and Pillow. --capture saves a real PNG and GLB.
"""
import argparse, base64, json, os, pathlib, struct
from PIL import Image
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument('--url',default='http://localhost:8000')
parser.add_argument('--output',default='test-results/wheel-hub')
parser.add_argument('--capture',action='store_true')
args=parser.parse_args()
out=pathlib.Path(args.output);out.mkdir(exist_ok=True,parents=True)
cases=[
 dict(pattern='Touring 6',spokes=6,lugs=6,pcd=139.7,hubRadius=42,offset=-30,
      finishes={'center':dict(preset='Gold',color='#d3a45a',metal=1,rough=.22,coat=.2,grain=.24)}),
 dict(pattern='Classic 5',spokes=5,lugs=5,pcd=114.3,diameter=22,width=12,hubRadius=34,offset=-65,
      finishes={'center':dict(preset='Polished',color='#dce0e3',metal=1,rough=.12,coat=.18,grain=.12)})
]
# Measure centroid departure from the exact radial dish formula on planar
# front/back triangles, after deformation; exclude bevel/wall triangles.
audit="""()=>{
 const w=__offsetWorks,d=w.dimensions(),g=w.root.getObjectByName('CNC face • radial cutouts + drilled bore').geometry,
 p=g.attributes.position,lo=Math.max(d.hub*.86,d.lugR+d.mouth+.15),hi=d.outer,dish=d.centerBack-d.offset;
 const rad=(x,y)=>{let h=Math.max(0,Math.min(1,(Math.hypot(x,y)-lo)/(hi-lo)));return dish*h*h*(3-2*h)};
 let max=0,mean=0,N=0;
 for(let j=0;j<p.count;j+=3){
  const pts=[0,1,2].map(k=>[p.getX(j+k),p.getY(j+k),p.getZ(j+k)]),r=pts.map(v=>v[2]-rad(v[0],v[1]));
  if(Math.max(...r)-Math.min(...r)>0.001)continue;
  const m=pts.reduce((a,v)=>a.map((q,k)=>q+v[k]/3),[0,0,0]);
  const err=Math.abs(m[2]-rad(m[0],m[1])-r.reduce((a,b)=>a+b/3,0));
  max=Math.max(max,err);mean+=err;N++;
 }
 let cap;w.root.traverse(o=>{if(o.isMesh&&o.name==='Center cap')cap=o});
 const cp=cap.geometry.attributes.position,cn=cap.geometry.attributes.normal,axis=[];
 for(let j=0;j<cp.count;j++)if(Math.hypot(cp.getX(j),cp.getY(j))<1e-6)axis.push(Math.abs(cn.getZ(j)));
 return {faceTriangles:p.count/3,sampleCount:N,maxChordErrorMm:max,meanChordErrorMm:mean/N,
 axisNormalMin:axis.length?Math.min(...axis):null,capTriangles:cap.geometry.index.count/3};
}"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),headless=True,
  args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 for i,cfg in enumerate(cases):
  page=b.new_page(viewport={'width':1240,'height':840},accept_downloads=True);errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda e:errors.append(e.text) if e.type=='error' and ('Shader Error' in e.text or 'WebGL' in e.text) else None)
  page.add_init_script("localStorage.setItem('offset-works-v1',"+json.dumps(json.dumps(cfg))+")")
  page.goto(args.url+'/wheels/',timeout=120000)
  page.wait_for_function('window.__offsetWorks && __offsetWorks.root.children.length>0',timeout=120000)
  result=page.evaluate(audit);print(cfg['pattern'],result,flush=True)
  assert result['sampleCount']>10000 and result['maxChordErrorMm']<.23 and result['meanChordErrorMm']<.04,result
  assert result['axisNormalMin']>.999,result
  if i==0 and args.capture:
   with page.expect_download(timeout=120000) as dl:page.evaluate("document.querySelector('#export').click()")
   target=out/'Gold-six-lug.glb';dl.value.save_as(target)
   data=target.read_bytes();assert data[:4]==b'glTF' and struct.unpack_from('<I',data,8)[0]==len(data)
  page.locator('.offset-photo-open').click(timeout=120000);page.wait_for_selector('#ph-capture',timeout=120000)
  page.evaluate("""i=>{let d=__offsetWorks.dimensions(),z=d.offset+d.bevel+17,shot=i?{look:'Machined metal',position:[24,12,z+600]}:{look:'Softbox',position:[0,0,z+525]};
   document.querySelector('#ph-lookjson').value=JSON.stringify({version:2,controls:{look:shot.look,quality:'fast',pixel:1,dof:false,ground:false,focal:85,size:'1600'},camera:{position:shot.position,target:[0,0,z]}});
   document.querySelector('#ph-pastelook').click()}""",i)
  page.wait_for_timeout(1000)
  assert page.locator('#ph-status').inner_text()=='Look restored.'
  png=page.evaluate("document.querySelector('.phframe canvas').toDataURL('image/png')")
  (out/(cfg['pattern']+'.png')).write_bytes(base64.b64decode(png.split(',')[1]))
  if i==0 and args.capture:
   with page.expect_download(timeout=240000) as dl:page.evaluate("document.querySelector('#ph-capture').click()")
   target=out/'Gold-hub-1600.png';dl.value.save_as(target)
   assert Image.open(target).size==(1600,1067)
  assert not errors,errors
  page.close()
 b.close()
