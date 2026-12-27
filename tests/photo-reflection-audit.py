"""Actual Photo Studio framebuffer/PNG regression. Run against an HTTP-served repo.
CHROMIUM_PATH=/path/to/chromium python tests/photo-reflection-audit.py --capture
Requires Python Playwright and Pillow. --capture renders a real 1600 px PNG.
"""
import argparse,base64,json,os,pathlib,struct
from PIL import Image
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser();parser.add_argument('--url',default='http://localhost:8000');parser.add_argument('--output',default='test-results/photo-reflection');parser.add_argument('--capture',action='store_true');args=parser.parse_args()
out=pathlib.Path(args.output);out.mkdir(parents=True,exist_ok=True);errors=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':1440,'height':1000},accept_downloads=True);page.set_default_timeout(180000)
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.on('console',lambda e: errors.append(e.text[:250]) if e.type=='error' and ('Shader Error' in e.text or 'WebGL' in e.text) else None)
 page.goto(args.url+'/body/',timeout=120000);page.wait_for_function('window.__bodylab&&__bodylab.parts().length',timeout=180000)
 page.evaluate('''()=>{document.querySelector("#leftTabs [data-tab=kit]").click();document.querySelector('[data-preset="R Time Attack"]').click();document.querySelector('.offset-photo-open').click()}''')
 page.wait_for_selector('#ph-capture',timeout=120000)
 page.evaluate('''()=>{const $=id=>document.querySelector('#ph-'+id);$('quality').value='fast';$('quality').dispatchEvent(new Event('change'));$('pixel').value='1';$('pixel').dispatchEvent(new Event('change'));document.querySelector('[data-shot=Front]').click();$('copylook').click();let j=JSON.parse($('lookjson').value);let t=j.camera.target,p=j.camera.position;
 j.camera.target=[t[0],t[1]-.60,t[2]];j.camera.position=[p[0]+.68,p[1]-.1,p[2]-.18];Object.assign(j.controls,{quality:'fast',pixel:'1',ground:true,dof:false,aa:'4',grain:'0',bloom:'0.01',ao:'0.45'});$('lookjson').value=JSON.stringify(j);$('pastelook').click()}''')
 page.wait_for_timeout(1300)
 stats=page.evaluate('OffsetPhoto.diagnostics()');print('Preview',stats,flush=True)
 assert stats['mirrorReady'] and stats['reflectionMipmaps'] and stats['bloomMipmaps'],stats
 assert stats['reflectionFrames']>=1 and stats['reflectionAA']==stats['mainAA'],stats
 png=page.evaluate("document.querySelector('.phframe canvas').toDataURL('image/png')")
 preview=out/'Front-preview.png';preview.write_bytes(base64.b64decode(png.split(',')[1]))
 def dark_pixels(file):
  img=Image.open(file).convert('RGB');w,h=img.size
  floor=img.crop((int(w*.20),int(h*.73),int(w*.75),h))
  return sum(max(rgb)<5 for rgb in floor.getdata()),floor.width*floor.height
 print('Reflection near-black outliers',dark_pixels(preview),flush=True)
 # The neutral-gray studio floor is never pure black in this view.
 black,n=dark_pixels(preview);assert black/n<.0005,(black,n)
 if args.capture:
  page.evaluate('''()=>{const $=id=>document.querySelector('#ph-'+id);for(const [k,v] of [['dofquality','12'],['size','1600']]){$(k).value=v;$(k).dispatchEvent(new Event('change'))}$('dof').checked=true;$('dof').dispatchEvent(new Event('input'));$('aperture').value='2.8';$('aperture').dispatchEvent(new Event('input'))}''')
  before=page.evaluate('OffsetPhoto.diagnostics()')
  with page.expect_download(timeout=300000) as d:page.evaluate("document.querySelector('#ph-capture').click()")
  file=out/'Front-1600.png';d.value.save_as(file);data=file.read_bytes()
  assert data[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack_from('>II',data,16)==(1600,1067)
  after=page.evaluate('OffsetPhoto.diagnostics()');assert after['reflectionFrames']-before['reflectionFrames']>=12,(before,after)
  print('Export reflection frames',after['reflectionFrames']-before['reflectionFrames'], 'near-black outliers',dark_pixels(file),flush=True)
  black,n=dark_pixels(file);assert black/n<.0005,(black,n)
  (out/'diagnostics.json').write_text(json.dumps({'preview':stats,'before':before,'after':after},indent=2))
 page.evaluate("document.querySelector('#ph-close').click()")
 b.close();assert not errors,errors
