/* Offset Works Photo Studio. Shared isolated, non-destructive visualisation layer.
   Uses the host app's bundled Three.js; no CDN, paid service or model upload. */
(()=>{'use strict';
let adapter=null,openState=null;
const diagnosticsURL=new URL('./diagnostics.js',document.currentScript.src);
const presets={
 'Machined metal':{bg:'#111419',floor:'#171a1f',exposure:.74,key:1.95,fill:.92,rim:2.20,strip:1.60,env:.88,warm:0,hdr:1,ground:false},
 'Dark studio':{bg:'#08090b',floor:'#101318',exposure:.88,key:2.25,fill:1.05,rim:3.0,strip:2.35,env:.95,warm:.06,hdr:1,ground:false},
 'Automotive':{bg:'#41464c',floor:'#15191f',exposure:.82,key:1.9,fill:1.35,rim:2.3,strip:2.25,env:.80,warm:0,hdr:1,ground:true},
 'Softbox':{bg:'#42474e',floor:'#343a43',exposure:1.0,key:2.2,fill:1.65,rim:2.6,strip:2.7,env:1.4,warm:0},
 'Editorial':{bg:'#0b1015',floor:'#12191e',exposure:1.05,key:2.4,fill:1.45,rim:3.5,strip:4.2,env:1.05,warm:-.12},
 'White sweep':{bg:'#e1e4e8',floor:'#c8ced4',exposure:1.12,key:2.3,fill:1.7,rim:2.0,strip:3.0,env:1.25,warm:0},
 'Golden hour':{bg:'#292020',floor:'#302927',exposure:1.08,key:2.9,fill:.65,rim:3.5,strip:2.7,env:.9,warm:.6},
 'Blue hour':{bg:'#101b2c',floor:'#162333',exposure:1.15,key:2.1,fill:.65,rim:3.8,strip:3.9,env:1.05,warm:-.7}
};
const css=`
#offset-photo{position:fixed;inset:0;z-index:2147483000;background:#101317;color:#e5ebf0;font:13px/1.4 Inter,system-ui,sans-serif;display:grid;grid-template-columns:minmax(0,1fr) 310px;grid-template-rows:57px minmax(0,1fr);isolation:isolate}
#offset-photo *{box-sizing:border-box}#offset-photo button,#offset-photo select,#offset-photo input{font:inherit;color:#e5ebf0}
#offset-photo button,#offset-photo select{border:1px solid #394652;background:#202832;border-radius:5px;padding:8px 10px;cursor:pointer}
#offset-photo button:hover,#offset-photo select:hover{border-color:#ffad70}#offset-photo button:disabled{opacity:.5;cursor:wait}
#offset-photo .phbar{display:flex;align-items:center;gap:12px;grid-column:1/-1;padding:8px 14px;background:#161b21;border-bottom:1px solid #34414b}
#offset-photo .phbar strong{font-size:14px;letter-spacing:.09em}#offset-photo .phbar small{display:block;font:10px monospace;color:#9eabb9;margin-top:2px}
#offset-photo .phbar .spacer{flex:1}#offset-photo .primary{background:#fba66a;color:#16120f;border-color:#fba66a;font-weight:750}
#offset-photo .phstage{min-width:0;min-height:0;position:relative;display:grid;place-items:center;overflow:hidden;background:#090c10}
#offset-photo .phframe{position:relative;overflow:hidden;box-shadow:0 0 0 1px #55626f,0 14px 50px #0007}
#offset-photo canvas{display:block!important;width:100%!important;height:100%!important;touch-action:none}
#offset-photo .phhint{position:absolute;left:12px;bottom:12px;padding:7px 9px;border:1px solid #4c5b65;background:#111820cc;border-radius:4px;color:#c1ccd6;font:10px monospace;pointer-events:none}
#offset-photo .phside{padding:14px;overflow:auto;background:#151b22;border-left:1px solid #34414b}
#offset-photo .phsection{padding:12px 0;border-bottom:1px solid #2d3842}#offset-photo .phsection:first-child{padding-top:0}
#offset-photo h3{font:700 11px monospace;letter-spacing:.115em;color:#9daebd;margin:0 0 8px;text-transform:uppercase}
#offset-photo .phrow{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:7px}
#offset-photo output{font:11px monospace;color:#ffad70}#offset-photo input[type=range]{width:100%;accent-color:#ffad70;margin:3px 0}
#offset-photo .phshots{display:grid;grid-template-columns:repeat(2,1fr);gap:5px}
#offset-photo .phshots button.active{background:#fba66a;color:#15110c;border-color:#fba66a}
#offset-photo .phstatus{font:10px/1.5 monospace;color:#97d5dd;margin-top:10px;overflow-wrap:anywhere}
#offset-photo .phdesc{font:11px/1.5 system-ui;color:#a5b2be;margin:8px 0 0}
#offset-photo .phcheck{display:flex;align-items:center;gap:8px;margin:6px 0}#offset-photo input[type=checkbox]{accent-color:#ffad70}
@media(max-width:760px){#offset-photo{grid-template-columns:1fr;grid-template-rows:49px minmax(220px,49dvh) minmax(0,1fr)}#offset-photo .phbar{padding:6px 8px;gap:6px}#offset-photo .phbar strong{font-size:11px}#offset-photo .phbar small{font-size:9px}#offset-photo .phbar button{font-size:11px;padding:7px}#offset-photo .phside{border-left:0;border-top:1px solid #34414b;padding:12px}#offset-photo .phhint{font-size:9px}}
.offset-photo-open{background:#252e36;color:#ffd1a8;border:1px solid #e6a06d;border-radius:5px;padding:7px 11px;font:600 12px system-ui,sans-serif;white-space:nowrap;cursor:pointer;flex-shrink:0;position:static}.offset-photo-open:hover{border-color:#ffa96a}
`;
/* RGBE scanline decoder for the bundled CC0 measured studio environment. */
let hdrPromise=null;
function loadHDR(T){
 if(hdrPromise)return hdrPromise;
 hdrPromise=(async()=>{
 const response=await fetch('../shared/photo-studio.hdr');if(!response.ok)throw Error('HDRI unavailable');
 const bytes=new Uint8Array(await response.arrayBuffer());let offset=0;
 function line(){let start=offset;while(offset<bytes.length&&bytes[offset]!==10)offset++;let val=new TextDecoder().decode(bytes.subarray(start,offset));offset++;return val;}
 let header;do{header=line();if(offset>=bytes.length)throw Error('Invalid HDR header')}while(header.trim()!=='');
 const m=line().match(/^-Y (\d+) \+X (\d+)$/);if(!m)throw Error('Unsupported HDR orientation');
 const h=+m[1],w=+m[2],data=new Uint16Array(w*h*4),row=new Uint8Array(w*4);
 // IEEE half conversion with clamping, rounded normal and subnormal values.
 function half(n){if(!(n>0))return 0;n=Math.min(n,65504);let e=Math.floor(Math.log2(n));if(e<-14)return Math.min(1023,Math.round(n*16777216));let mant=Math.round((n/2**e-1)*1024);if(mant===1024){mant=0;e++}return ((e+15)<<10)|mant;}
 for(let y=0;y<h;y++){
 if(bytes[offset++]!==2||bytes[offset++]!==2||((bytes[offset++]<<8)|bytes[offset++])!==w)throw Error('Invalid HDR scanline');
 for(let c=0;c<4;c++){let x=0;while(x<w){let count=bytes[offset++];if(!count||offset>=bytes.length)throw Error('Invalid HDR RLE');if(count>128){let n=count-128,v=bytes[offset++];if(x+n>w)throw Error('Invalid HDR run');row.fill(v,c*w+x,c*w+x+n);x+=n;}else{if(x+count>w)throw Error('Invalid HDR literal');row.set(bytes.subarray(offset,offset+count),c*w+x);offset+=count;x+=count;}}}
 for(let x=0;x<w;x++){let e=row[x+3*w],scale=e?2**(e-136):0,k=(y*w+x)*4;data[k]=half(row[x]*scale);data[k+1]=half(row[w+x]*scale);data[k+2]=half(row[2*w+x]*scale);data[k+3]=15360;}
 }
 return {data,w,h};
 })();return hdrPromise;
}
const style=document.createElement('style');style.textContent=css;document.head.appendChild(style);
const parentToolbar=()=>{try{return window.parent!==window&&location.origin!=='null'&&!!parent.document.getElementById('photoMode')}catch{return false}};
 const reportPhoto=(type,active)=>{if(parentToolbar())parent.postMessage({ns:'offset-works/v1',type,active},location.origin)};
 let opening=false;
 async function togglePhoto(){if(openState){close();return;}if(opening||!adapter)return;opening=true;try{await open();reportPhoto('photo-state',true)}catch(e){console.error(e);if(openState)close();reportPhoto('photo-state',false);alert('Photo Mode: '+e.message)}finally{opening=false;}}
 window.addEventListener('message',e=>{if(parentToolbar()&&e.source===parent&&e.origin===location.origin&&e.data?.ns==='offset-works/v1'&&e.data?.type==='photo-toggle')togglePhoto();});
 function register(a){adapter=a;import(diagnosticsURL.href).then(m=>m.register(a)).catch(e=>console.error('Diagnostics unavailable',e));if(parentToolbar()){reportPhoto('photo-ready',false);return;}if(document.querySelector('.offset-photo-open'))return;const b=document.createElement('button');b.className='offset-photo-open';b.type='button';b.textContent='◉ Photo Mode';b.title='Open non-destructive photo studio';b.addEventListener('click',togglePhoto);
 const bar=document.querySelector('header .header-actions,header .actions,header .header-controls,header');if(bar){const anchor=bar.querySelector('#export,#exportAll');(anchor?.parentElement||bar).insertBefore(b,anchor||null);}else{document.body.prepend(b);}
 }
function copyVisible(T,root){
 if(!root)return null;
 root.updateWorldMatrix(true,true);
 const copy=root.clone(true);copy.matrix.copy(root.matrixWorld);copy.matrixAutoUpdate=false;
 // Copy world-space placement, keep actual per-part material state without ever modifying original.
 function visit(a,b,visible){b.visible=visible&&a.visible!==false;
  if(b.isMesh){b.castShadow=true;b.receiveShadow=true; b.material=Array.isArray(a.material)?a.material.map(m=>m.clone()):a.material?.clone();for(let m of (Array.isArray(b.material)?b.material:[b.material]))if(m){if('envMap' in m)m.envMap=null;if('envMapIntensity' in m)m.envMapIntensity=1;}}
  for(let i=0;i<a.children.length;i++)visit(a.children[i],b.children[i],b.visible);
 }
 // selected active configuration can be cloned as a root; no hidden parts are brought back.
 visit(root,copy,true);return copy;
}
function disposeMats(root){root?.traverse(o=>{if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])m?.dispose()});}
const range=(id,label,min,max,step,value)=>`<div class="phrow"><label for="ph-${id}">${label}</label><output id="ph-${id}-v"></output></div><input id="ph-${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}">`;
async function open(){
 if(openState||!adapter)return;const a=adapter,T=a.THREE,src=(a.getPhotoSubject?.()||a.getSubject()),roots=(Array.isArray(src)?src:[src]).filter(Boolean);if(!roots.length)throw Error('Load or build a model first.');
 const ui=document.createElement('div');ui.id='offset-photo';ui.setAttribute('role','dialog');ui.setAttribute('aria-label','Offset Photo Studio');
 ui.innerHTML=`<div class="phbar"><div><strong>OFFSET / PHOTO STUDIO</strong><small>${a.name.toUpperCase()} · PRODUCT PHOTOGRAPHY / V2.5 · OPTICAL</small></div><div class="spacer"></div><button id="ph-reset">Reset shot</button><button class="primary" id="ph-capture">Save PNG</button><button id="ph-close">Close ✕</button></div><div class="phstage"><div class="phframe"></div><div class="phhint">Drag to orbit · pinch / scroll to zoom · click Focus pick for a focal point</div></div><aside class="phside"><section class="phsection"><h3>01 / Composition</h3><div class="phshots" id="ph-shots"></div><div class="phrow"><label for="ph-aspect">Frame</label><select id="ph-aspect"><option value="1.5">3:2 / Photo</option><option value="1.7777778">16:9 / Wide</option><option value="1">1:1 / Square</option><option value=".8">4:5 / Portrait</option><option value=".5625">9:16 / Story</option></select></div>${range('focal','Lens / full frame',24,135,1,55)}<button id="ph-focusPick" style="width:100%;margin-top:7px">Pick focus point</button>${range('focus','Focus distance',.1,30,.05,4)}${range('aperture','Aperture',1.4,16,.1,5.6)}<label class="phcheck"><input id="ph-dof" type="checkbox"> Lens depth of field</label></section><section class="phsection"><h3>02 / Lighting & set</h3><div class="phrow"><label for="ph-look">Setup</label><select id="ph-look">${Object.keys(presets).map(k=>'<option>'+k+'</option>').join('')}</select></div>${a.getContext?'<label class="phcheck"><input id="ph-context" type="checkbox" checked> Retain test chamber / solved ribbon</label>':''}<label class="phcheck"><input id="ph-ground" type="checkbox" checked> Studio floor / reflection</label><label class="phcheck"><input id="ph-hdr" type="checkbox"> Measured HDRI + adjustable softboxes</label>${range('key','Key',0,6,.1,2.5)}${range('fill','Fill',0,4,.1,1)}${range('rim','Rim',0,6,.1,2.8)}${range('strip','Reflection panels',0,6,.1,3.2)}${range('azimuth','Rig rotation',-180,180,1,0)}${range('environment','Environment strength',0,3,.025,1.4)}<div class="phrow"><label for="ph-background">Backdrop</label><input type="color" id="ph-background" value="#42474e"></div>${range('exposure','Exposure',-2,2,.05,0)}${range('vignette','Vignette',0,0.6,.01,.11)}<p class="phdesc">Softbox reflections, PBR materials and real shadow maps. Lighting controls affect the photo only.</p></section><section class="phsection"><h3>03 / Surface & optics</h3><div class="phrow"><label for="ph-material">Material</label><select id="ph-material"></select></div><div class="phrow"><label for="ph-color">Base color</label><input type="color" id="ph-color" value="#a0a0a0"></div>${range('rough','Roughness',.025,1,.005,.25)}${range('metal','Metalness',0,1,.01,1)}${range('coat','Clear coat',0,1,.01,.15)}${range('detail','Microdetail',0,1,.01,.25)}<button id="ph-material-reset" style="width:100%;margin-top:8px">Restore original material</button>${range('ao','Contact occlusion',0,1,.02,.60)}${range('softness','Softbox size',0,1,.02,.52)}${range('grain','Film grain',0,.035,.001,.006)}${range('bloom','Highlight bloom',0,.30,.005,.06)}<div class="phrow"><label for="ph-tone">Tone mapping</label><select id="ph-tone"><option value="aces">ACES Filmic</option><option value="neutral">Neutral</option></select></div><div class="phrow"><label for="ph-quality">Render quality</label><select id="ph-quality"><option value="fast">Interactive</option><option value="studio" selected>Studio / 24 samples</option><option value="ultra">Ultra / 48 samples</option></select></div><p class="phdesc">Studio and Ultra integrate an optical aperture when the camera is still. Interactive is a sharp preview. Original design/export materials do not change.</p></section><section class="phsection"><h3>04 / Performance</h3><div class="phrow"><label for="ph-aa">Anti-aliasing</label><select id="ph-aa"><option value="0">Off</option><option value="2">MSAA 2x</option><option value="4" selected>MSAA 4x</option></select></div><div class="phrow"><label for="ph-dofquality">Minimum optical samples</label><select id="ph-dofquality"><option value="12">Low / 12</option><option value="24">Medium / 24</option><option value="48" selected>High / 48</option></select></div><div class="phrow"><label for="ph-pixel">Preview pixel ratio cap</label><select id="ph-pixel"><option value="1">1.0</option><option value="1.5">1.5</option><option value="2" selected>2.0</option></select></div><div class="phrow"><label for="ph-aniso">Anisotropic filtering</label><select id="ph-aniso"><option value="1">1x</option><option value="4">4x</option><option value="8" selected>8x</option><option value="16">16x</option></select></div><button id="ph-profile" style="width:100%;margin-top:10px">Run GPU profiler</button><button id="ph-cancelprofile" style="display:none;width:100%;margin-top:4px">Cancel profiling</button><pre id="ph-profileresult" style="white-space:pre-wrap;font:10px/1.5 monospace;margin:8px 0;color:#97d5dd">GPU measurements on demand. Static preview stops drawing after refinement.</pre></section><section class="phsection"><h3>05 / Output</h3><div class="phrow"><label for="ph-size">Long edge</label><select id="ph-size"><option value="1600">1600 px</option><option value="2048" selected>2048 px</option><option value="3840">3840 px / 4K</option></select></div><div class="phstatus" id="ph-status" role="status">Preparing studio…</div><p class="phdesc">PNG export contains only the rendered image. Your lab geometry, fitment, settings and solver results are unchanged.</p><details style="margin-top:12px"><summary>Look / camera JSON</summary><div style="display:flex;gap:5px;margin:8px 0"><button id="ph-copylook">Build JSON</button><button id="ph-pastelook">Apply JSON</button></div><textarea id="ph-lookjson" rows="5" style="width:100%;background:#0f151b;color:#e5ebf0;font:11px monospace"></textarea></details></section></aside>`;
 document.body.appendChild(ui);const $=id=>ui.querySelector('#ph-'+id),frame=ui.querySelector('.phframe'),stage=ui.querySelector('.phstage');let r;
 openState={ui,close:()=>{ui.remove()}};a.onEnter?.();
 try{r=new T.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});}catch(e){throw Error('WebGL photo renderer unavailable on this device. Close other 3D tabs and retry.');}
 r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap??T.PCFSoftShadowMap;r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true;
 frame.appendChild(r.domElement);openState.close=()=>{r.dispose();r.forceContextLoss?.();ui.remove();a.onClose?.();};
 const scene=new T.Scene(),subject=new T.Group(),context=new T.Group(),rig=new T.Group();const ownedGeometry=new Set();if(a.getPhotoSubject)roots.forEach(o=>o.traverse(n=>{if(n.geometry)ownedGeometry.add(n.geometry)}));
 roots.forEach(x=>subject.add(copyVisible(T,x)));subject.traverse(m=>{if(m.name==='Cap machined accent'){m.castShadow=false;m.receiveShadow=false;}});scene.add(subject,context,rig);
 const box=new T.Box3().setFromObject(subject,true),center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3()),R=Math.max(size.x,size.y,size.z)*.5;
 if(!Number.isFinite(R)||R<=0)throw Error('The current model has no renderable bounds.');
 const unit=a.unitScale||1,base=Math.max(.01,R*unit),isWheel=a.kind==='wheel';
 const rubber=m=>(isWheel&&m.name==='EPDM seal')||/^Tire (sidewall rubber|tread rubber|inner liner)$/.test(m.name);
 function finishLimits(m){
  if(rubber(m)){
   m.metalness=0;m.roughness=Math.max(.55,m.roughness);
   if('clearcoat' in m)m.clearcoat=0;
  }
  // A matte powder base needs a broad coat lobe even when a look was
  // created on a high-gloss preset. Always derive this from the original.
  if(isWheel&&a.getFinish?.(m.name)?.surface?.includes('powder')){
   m.clearcoatRoughness=Math.max(materialDefaults.get(m).coatRough,.12+.32*m.roughness);
  }
 }
 const materialGroups=new Map(),materialDefaults=new Map(),photoDetail=new Map(),photoTextures=new Map();
 subject.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m?.isMeshStandardMaterial)continue;const name=m.name||('Material '+(materialGroups.size+1));if(!materialGroups.has(name))materialGroups.set(name,[]);materialGroups.get(name).push(m);
 a.configureSurfaceMaterial?.(m,o);const finish=a.getFinish?.(name),strength=m.name==='EPDM seal'?0:finish?.grain??.25;materialDefaults.set(m,{color:m.color.clone(),roughness:m.roughness,metalness:m.metalness,clearcoat:m.clearcoat||0,normalScale:m.normalScale?.clone(),detail:strength,coatRough:m.clearcoatRoughness});finishLimits(m);
 let amount=strength;
 const coat=m.clearcoatNormalScale?.clone(),base=m.normalScale?.clone();
 const u={get value(){return amount},set value(x){
  amount=x;
  if(isWheel&&m.normalMap&&base&&(finish?.surface!=="Turned"||name==="bolts")){
   m.normalScale.copy(base).multiplyScalar(x/Math.max(.001,strength));
   if(coat)m.clearcoatNormalScale.copy(coat).multiplyScalar(x/Math.max(.001,strength));
  }
 }};photoDetail.set(m,u);
 if(isWheel&&name!=="bolts"&&finish&&(!finish.surface||finish.surface==="Turned")){m.normalMap=null;m.roughnessMap=null;m.metalnessMap=null;m.flatShading=false;m.envMapIntensity=1;
 // Millimetre-space analytic machining lines, bandlimited by actual projected footprint.
 const radial=name==='center'||name==='cap',axial=name==='barrel'||name==='lip';const prev=m.onBeforeCompile,prevKey=m.customProgramCacheKey();
 m.onBeforeCompile=sh=>{prev?.(sh);sh.uniforms.photoDetail=u;sh.vertexShader='varying vec3 phPartP;\n'+sh.vertexShader;sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nphPartP=position;');
 sh.fragmentShader='varying vec3 phPartP;uniform float photoDetail;\n'+sh.fragmentShader;
 sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 float phR=length(phPartP.xy),phCoord=${radial?'phR':axial?'phPartP.z':'phPartP.y'};
 float phPhase=phCoord*93.0+sin(phCoord*2.71)*.19+sin(phCoord*17.1)*.11;float phFilter=1.0-smoothstep(1.0,6.283,fwidth(phPhase));float phFine=sin(phPhase)*phFilter;
 float phPhase2=phCoord*8.7+sin(phR*0.12)*0.8;float phSlow=sin(phPhase2)*(1.0-smoothstep(1.0,6.283,fwidth(phPhase2)));
 roughnessFactor=clamp(roughnessFactor+photoDetail*(phFine*.035+phSlow*.004),.035,1.0);`);
 sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 vec3 phDx=dFdx(phPartP),phDy=dFdy(phPartP);vec3 phAxis=${radial?'normalize(vec3(phPartP.xy+vec2(1e-6),0.0))':axial?'vec3(0.,0.,1.)':'vec3(0.,1.,0.)'};
 float phH=cos(phPhase)*phFilter*photoDetail*.00038;vec3 phSX=dFdx(-vViewPosition),phSY=dFdy(-vViewPosition),phR1=cross(phSY,normal),phR2=cross(normal,phSX);float phDet=dot(phSX,phR1);vec3 phSurfGrad=sign(phDet)*(phH*dFdx(phPhase)*phR1+phH*dFdy(phPhase)*phR2)/max(abs(phDet),1e-8);normal=normalize(normal-phSurfGrad);`);
 };m.customProgramCacheKey=()=> 'offset-macro-metal-v2-'+name+'|'+prevKey;m.needsUpdate=true;
 }else {for(const key of ['map','normalMap','roughnessMap','metalnessMap','aoMap','clearcoatNormalMap','clearcoatRoughnessMap','emissiveMap','alphaMap']){const t=m[key];if(!t?.isTexture)continue;let c=photoTextures.get(t);if(!c){c=t.clone();c.anisotropy=Math.min(8,r.capabilities.getMaxAnisotropy?.()||1);c.needsUpdate=true;photoTextures.set(t,c);}m[key]=c;}}
 }});
 const materialSelect=$('material');for(const name of materialGroups.keys()){const opt=document.createElement('option');opt.value=opt.textContent=name;materialSelect.append(opt)}
 function materialUI(){const ms=materialGroups.get(materialSelect.value)||[],m=ms[0];if(!m)return;
 const seal=rubber(m);$('rough').min=seal?.55:.025;
 $('metal').disabled=seal;$('coat').disabled=seal||!('clearcoat' in m);
 $('detail').disabled=m.name==='EPDM seal'||m.name==='Tire inner liner';
 $('color').value='#'+m.color.getHexString();$('rough').value=m.roughness;$('metal').value=m.metalness;$('coat').value=m.clearcoat||0;$('detail').value=photoDetail.get(m)?.value??0;readouts();}
 materialSelect.onchange=materialUI;$('color').oninput=()=>{for(const m of materialGroups.get(materialSelect.value)||[])m.color.set($('color').value);dirty=true;};
 for(const [id,key] of [['rough','roughness'],['metal','metalness'],['coat','clearcoat'],['detail','detail']])$(id).oninput=()=>{for(const m of materialGroups.get(materialSelect.value)||[]){if(key==='detail'){const d=photoDetail.get(m);if(d)d.value=+$(id).value;if(!isWheel&&m.normalMap&&m.normalScale){const orig=materialDefaults.get(m).normalScale;m.normalScale.copy(orig).multiplyScalar(+$('detail').value/.25);}}else if(key in m)m[key]=+$(id).value;finishLimits(m);}dirty=true;materialUI();};
 $('material-reset').onclick=()=>{for(const m of materialGroups.get(materialSelect.value)||[]){const d=materialDefaults.get(m);m.color.copy(d.color);m.roughness=d.roughness;m.metalness=d.metalness;if('clearcoat' in m)m.clearcoat=d.clearcoat;if(d.normalScale)m.normalScale.copy(d.normalScale);photoDetail.get(m).value=d.detail;finishLimits(m);}materialUI();dirty=true;};

 const camera=new T.PerspectiveCamera(40,1,Math.max(R*.005,.00001),R*82);
 const controls=new a.OrbitControls(camera,r.domElement);controls.enableDamping=true;controls.dampingFactor=.10;controls.minDistance=R*.25;controls.maxDistance=R*25;
 controls.target.copy(center);
 const envgen=new T.PMREMGenerator(r);
 let envTarget=null,envTimer=0,roomMode=!!a.getContext,focusPicking=false,disposed=false,capturing=false,dirty=true,lastDraw=0,raf=0;
 if(a.getContext){for(const o of a.getContext()||[]){const c=copyVisible(T,o);if(c){c.traverse(n=>{if(n.name.startsWith('offset-photo-'))n.traverse(x=>x.visible=true);if(n.isMesh)n.castShadow=false;});context.add(c);}}}
 const floorGeo=new T.PlaneGeometry(R*80,R*80),floorMaterial=new T.MeshStandardMaterial({color:0x33383d,roughness:.34,metalness:.03});
 const floor=new T.Mesh(floorGeo,floorMaterial);floor.rotation.x=-Math.PI/2;floor.position.set(center.x,box.min.y-R*.001,center.z);floor.receiveShadow=true;scene.add(floor);
 // Wheel front is along axle; put it on a subtle circular display plinth only if it stands upright.
 // Contact shadow fade on studio ground through an unlit texture, in addition to the real shadow map.
 const hemi=new T.HemisphereLight(0xe7f1ff,0x2b2825,.3);scene.add(hemi);
 const lights=['key','fill','rim'].map(()=>{const d=new T.DirectionalLight(0xffffff,1);rig.add(d,d.target);return d;});
 lights[0].castShadow=true;lights[0].shadow.mapSize.set(2048,2048);Object.assign(lights[0].shadow.camera,{left:-R*1.6,right:R*1.6,top:R*1.6,bottom:-R*1.6,near:R*.01,far:R*18});lights[0].shadow.normalBias=R*.0016;lights[0].shadow.bias=-.00008;lights[0].shadow.radius=2;const keyHome=lights[0].position.clone();
 let settings={...presets.Softbox},hdrTexture=null,hdrWanted=false;
 const V=(x,y,z)=>new T.Vector3(x,y,z);
 function warmColor(t){let c=new T.Color(1,1,1);if(t>0)c.setRGB(1,1-.17*t,1-.4*t);else c.setRGB(1+.23*t,1+.08*t,1);return c;}
 function panelEnv(){
  if(disposed)return;const es=new T.Scene();es.background=new T.Color(roomMode?'#52606b':settings.bg==='#e1e4e8'?'#454a51':settings.bg==='#42474e'?'#606875':settings.bg);const panelGeo=new T.PlaneGeometry(1,1);
  // Large rectangular emissive modifiers create continuous highlights and visible metal shape.
  let rot=+$('azimuth').value*Math.PI/180;
  if($('hdr').checked&&hdrTexture){const geo=new T.BoxGeometry(30,30,30);
   const hm=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{env:{value:hdrTexture},rotation:{value:rot}},vertexShader:'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 vDir;uniform sampler2D env;uniform float rotation;void main(){vec3 n=normalize(vDir);float u=atan(n.z,n.x)/6.2831853+.5+rotation/6.2831853;float v=asin(clamp(n.y,-1.,1.))/3.14159265+.5;gl_FragColor=vec4(texture2D(env,vec2(fract(u),v)).rgb*.62,1.);}`});
   const bgMesh=new T.Mesh(geo,hm);es.add(bgMesh);
  }
  for(const [x,y,z,w,h,power,tint] of [[-3,3,2,3.1,5.2,+$('key').value*.90,settings.warm],[3,1.5,4,2.8,3.9,+$('fill').value,0],[2.3,2.3,-3.6,1.3,4.4,+$('rim').value, -settings.warm*.4],[0,4.5,0,4.2,2.2,+$('strip').value,0],[-3.2,.4,-.5,.60,4.5,+$('strip').value*.65,0],[3.2,1.7,-.4,.45,3.8,+$('strip').value*.52,0],[0,2.1,4.3,3.8,1.4,(+$('key').value+ +$('fill').value)*.52,0],[0,-1.2,4.1,4.5,1.8,+$('fill').value*.38,0]]){
   const m=new T.ShaderMaterial({side:T.DoubleSide,depthWrite:true,uniforms:{tint:{value:warmColor(tint).multiplyScalar(Math.max(.001,power))}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 vUv;uniform vec3 tint;void main(){vec2 q=abs(vUv-.5)*2.;float e=(1.-smoothstep(.72,1.,q.x))*(1.-smoothstep(.75,1.,q.y));float center=1.-.12*dot(q,q);gl_FragColor=vec4(tint*max(.0,center)*e,1.);}`});
   const mesh=new T.Mesh(panelGeo,m);mesh.position.set(x*Math.cos(rot)+z*Math.sin(rot),y,-x*Math.sin(rot)+z*Math.cos(rot));mesh.lookAt(0,0,0);mesh.scale.set(w,h,1);es.add(mesh);
  }
  const previous=envTarget;envTarget=envgen.fromScene(es,.035);scene.environment=envTarget.texture;scene.environmentIntensity=+$('environment').value;previous?.dispose();es.traverse(o=>{o.material?.dispose();if(o.geometry&&o.geometry!==panelGeo)o.geometry.dispose();});panelGeo.dispose();dirty=true;
 }
 function lighting(rebuild=true){
  const rot=+$('azimuth').value*Math.PI/180;
  [[-3,4,3],[3,2,3],[2,3,-4]].forEach(([x,y,z],i)=>{let l=lights[i],k=['key','fill','rim'][i];l.position.copy(center).add(V((x*Math.cos(rot)+z*Math.sin(rot))*R,y*R,(-x*Math.sin(rot)+z*Math.cos(rot))*R));l.target.position.copy(center);l.intensity=+$ (k).value;l.color.copy(warmColor(i===0?settings.warm:i===2?-settings.warm*.4:0));});
  keyHome.copy(lights[0].position);scene.background=new T.Color(roomMode?'#333b43':$('background').value);scene.environmentIntensity=+$('environment').value;floorMaterial.color.set(settings.floor);floor.visible=!roomMode&&$('ground').checked;$('ground').disabled=roomMode;context.visible=roomMode;hemi.intensity=roomMode?1.05:.32;
  r.toneMappingExposure=settings.exposure*2**(+$('exposure').value);
  r.shadowMap.needsUpdate=true;dirty=true;
  if(rebuild){clearTimeout(envTimer);envTimer=setTimeout(panelEnv,150);}
 }
 // Planar reflection in linear HDR. Reflect the *same* optical camera
 // used by this sample, not the unjittered orbit camera. Project actual
 // floor world positions into that view, so a lens shift, zoom or resize
 // cannot leave a stale screen-space imprint.
 const mipFilter=T.LinearMipmapLinearFilter??1008; // Three.js enum, omitted by the small wheel bundle.
 function mipTarget(depth=false){
  const t=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:depth,minFilter:mipFilter,magFilter:T.LinearFilter});
  t.texture.generateMipmaps=true;return t;
 }
 const mirrorRaw=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:true,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 const mirrorRT=mipTarget(false);
 const mirrorFilterScene=new T.Scene();
 const mirrorFilterMat=new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,
  uniforms:{raw:{value:mirrorRaw.texture},fallback:{value:new T.Color(0x22262a)}},
  vertexShader:'varying vec2 vUV;void main(){vUV=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 vUV;uniform sampler2D raw;uniform vec3 fallback;
  bool finiteColor(vec3 c){return !any(isnan(c))&&!any(isinf(c))&&all(greaterThanEqual(c,vec3(-.001)))&&all(lessThanEqual(c,vec3(65504.)));}
  void main(){ivec2 size=textureSize(raw,0),p=clamp(ivec2(vUV*vec2(size)),ivec2(0),size-1);vec3 c=texelFetch(raw,p,0).rgb;
    // Invalid specular arithmetic on tiny imported chrome/normal-map
    // triangles must not contaminate an entire reflection mip texel.
    // Repair only non-finite samples before spatial filtering.
    if(!finiteColor(c)){vec3 sum=vec3(0.);float count=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
      vec3 q=texelFetch(raw,clamp(p+ivec2(x,y),ivec2(0),size-1),0).rgb;
      if(finiteColor(q)){float w=1./(1.+float(x*x+y*y));sum+=clamp(q,vec3(0.),vec3(256.))*w;count+=w;}}
      c=count>0.?sum/count:fallback;
    }
    gl_FragColor=vec4(clamp(c,vec3(0.),vec3(256.)),1.);
  }`});
 const mirrorCam=camera.clone(),mirrorVP=new T.Matrix4(),mirrorSize=new T.Vector2(1,1),mirrorReady={value:0};
 let reflectionFrames=0;
 const floorGroup=context.getObjectByName('offset-photo-floor'),floorMats=new Set([floorMaterial]);
 floorGroup?.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m?.isMeshStandardMaterial)floorMats.add(m)});
 const mu={photoReflection:{value:mirrorRT.texture},photoMirrorVP:{value:mirrorVP},photoMirrorSize:{value:mirrorSize},photoReflectReady:mirrorReady};
 for(const m of floorMats){
  const before=m.onBeforeCompile;
  m.onBeforeCompile=sh=>{
   before?.(sh);Object.assign(sh.uniforms,mu);
   sh.vertexShader='uniform mat4 photoMirrorVP; varying vec4 photoMirrorClip;\n'+sh.vertexShader;
   sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nphotoMirrorClip=photoMirrorVP*modelMatrix*vec4(transformed,1.);');
   sh.fragmentShader='uniform sampler2D photoReflection; uniform vec2 photoMirrorSize; uniform float photoReflectReady; varying vec4 photoMirrorClip;\n'+sh.fragmentShader;
   sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`if(photoReflectReady>.5 && photoMirrorClip.w>0.){
    vec2 uvR=photoMirrorClip.xy/photoMirrorClip.w*.5+.5;
    // A continuous mip-filtered footprint represents surface roughness.
    // A five-tap cross at fixed UV offsets used to reproduce each small
    // chrome/highlight detail five times, as visible detached speckles.
    vec2 texel=uvR*photoMirrorSize;
    float fp=max(length(dFdx(texel)),length(dFdy(texel)));
    float roughPx=roughnessFactor*roughnessFactor*18.*max(photoMirrorSize.x,photoMirrorSize.y)/1200.;
    float lod=clamp(log2(max(1.,sqrt(fp*fp+roughPx*roughPx))),0.,log2(max(1.,min(photoMirrorSize.x,photoMirrorSize.y)))-.5);
    float valid=smoothstep(0.,.012,min(min(uvR.x,uvR.y),min(1.-uvR.x,1.-uvR.y)));
    vec3 refl=textureLod(photoReflection,clamp(uvR,vec2(.001),vec2(.999)),lod).rgb;
    float fresnel=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.0);
    outgoingLight=mix(outgoingLight,refl,valid*(.035+.13*fresnel));
   }
   #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=> 'offset-photo-floor-v2-projective-mip';m.needsUpdate=true;
 }
 function reflection(sz,source){
  if(!roomMode&&!floor.visible){mirrorReady.value=0;return;}
  const y=roomMode?.02:floor.position.y;if(source.position.y<y+R*.02){mirrorReady.value=0;return;}
  // Interactive/mobile use a bounded target; a still photo receives
  // full-sized antialiased reflections up to a separate memory budget.
  const limit=capturing?2048:(innerWidth<=900?960:1536),k=Math.min(1,limit/Math.max(sz.x,sz.y));
  const w=Math.max(2,Math.round(sz.x*k)),h=Math.max(2,Math.round(sz.y*k));
  const msaa=supportedAA(Math.min(4,+$('aa').value));
  if(mirrorRaw.samples!==msaa){mirrorRaw.dispose();mirrorRaw.samples=msaa;}
  if(mirrorRaw.width!==w||mirrorRaw.height!==h){mirrorRaw.setSize(w,h);mirrorRT.setSize(w,h);}
  mirrorSize.set(w,h);
  mirrorCam.copy(source,false);mirrorCam.position.y=2*y-source.position.y;
  const dir=source.getWorldDirection(V(0,0,0));dir.y=-dir.y;
  mirrorCam.up.setFromMatrixColumn(source.matrixWorld,1);mirrorCam.up.y=-mirrorCam.up.y;
  mirrorCam.lookAt(mirrorCam.position.clone().add(dir));
  // Reflecting the camera basis reverses its horizontal axis. Reflect
  // the off-axis aperture and pixel offset too; projective UVs handle
  // the corresponding texture orientation without a fragile screen flip.
  mirrorCam.projectionMatrix.elements[8]*=-1;
  mirrorCam.projectionMatrixInverse.copy(mirrorCam.projectionMatrix).invert();mirrorCam.updateMatrixWorld(true);
  mirrorVP.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
  const fv=floor.visible,cv=floorGroup?.visible,clip=r.clippingPlanes,prev=r.getRenderTarget();
  floor.visible=false;if(floorGroup)floorGroup.visible=false;mirrorReady.value=0;
  if(T.Plane)r.clippingPlanes=[new T.Plane(V(0,1,0),-y)];
  try{
   r.setRenderTarget(mirrorRaw);r.render(scene,mirrorCam);
   // Resolve MSAA into mirrorRaw, sanitize the linear result, and only
   // then generate the mip chain on a single-sample color target.
   r.clippingPlanes=[];mirrorFilterMat.uniforms.fallback.value.copy(scene.background);
   r.setRenderTarget(mirrorRT);r.render(mirrorFilterScene,pc);mirrorReady.value=1;reflectionFrames++;
  }
  finally{r.setRenderTarget(prev);r.clippingPlanes=clip;floor.visible=fv;if(floorGroup)floorGroup.visible=cv;}
 }
 const rt=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:true,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 rt.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);const gl=r.getContext(),aaModes=(()=>{try{
  const color=Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES));
  const depth=Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,gl.SAMPLES));
  return color.filter(n=>depth.includes(n)&&n<=4)}catch{return []}})();
 const supportedAA=n=>Math.max(0,...aaModes.filter(x=>x<=n));rt.samples=supportedAA(4);rt.resolveDepthBuffer=true;
 const pp=new T.Scene(),pc=new T.OrthographicCamera(-1,1,1,-1,0,1);
 // Soft-knee HDR bright pass, integrated over a 3x3 tent, then mip
 // prefilter. Unlike sparse radial offsets, every level is a contiguous
 // low-pass footprint: a pinpoint highlight cannot create little copies.
 const bloomRT=mipTarget(false),bloomScene=new T.Scene();
 const bloomMat=new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,
  uniforms:{source:{value:rt.texture},texel:{value:new T.Vector2(1,1)}},
  vertexShader:'varying vec2 vUV;void main(){vUV=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 vUV;uniform sampler2D source;uniform vec2 texel;
  vec3 bright(vec3 c){c=clamp(c,vec3(0.),vec3(32.));float l=max(max(c.r,c.g),c.b);float knee=.45,t=1.15;float soft=clamp(l-t+knee,0.,2.*knee);soft=soft*soft/(4.*knee+.0001);return c*max(soft,l-t)/max(l,.0001);}
  void main(){vec3 sum=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=float((2-abs(x))*(2-abs(y)));sum+=bright(texture2D(source,clamp(vUV+vec2(float(x),float(y))*texel,vec2(0.),vec2(1.))).rgb)*w;}gl_FragColor=vec4(sum/16.,1.);}`});
 function prepareBloom(sz){
  const w=Math.max(2,Math.ceil(sz.x*.5)),h=Math.max(2,Math.ceil(sz.y*.5));
  if(bloomRT.width!==w||bloomRT.height!==h)bloomRT.setSize(w,h);
  bloomMat.uniforms.texel.value.set(1/sz.x,1/sz.y);r.setRenderTarget(bloomRT);r.render(bloomScene,pc);
 }
 const post=new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,uniforms:{history:{value:null},colorTex:{value:rt.texture},bloomTex:{value:bloomRT.texture},projShift:{value:new T.Vector2()},depthTex:{value:rt.depthTexture},res:{value:new T.Vector2(1,1)},nearP:{value:camera.near},farP:{value:camera.far},unitScale:{value:unit},focusM:{value:base*3},aperturePx:{value:0},vignette:{value:.11},ao:{value:.60},aoRadius:{value:base*.055},tanHalf:{value:.5},aspect:{value:1.5},bloom:{value:.06},sampleIndex:{value:0}},vertexShader:`varying vec2 vUV;void main(){vUV=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`
 precision highp float;varying vec2 vUV;uniform sampler2D colorTex,depthTex,bloomTex,history;uniform vec2 res,projShift;uniform float nearP,farP,unitScale,focusM,aperturePx,vignette,ao,aoRadius,tanHalf,aspect,bloom,sampleIndex;
 float depthAt(vec2 uv){float z=texture2D(depthTex,uv).r*2.-1.;return (2.*nearP*farP)/(farP+nearP-z*(farP-nearP))*unitScale;}
 vec3 viewP(vec2 uv,float d){vec2 xy=(uv*2.-1.+projShift)*vec2(aspect,1.)*tanHalf*d;return vec3(xy,-d);}
 float occ(vec2 uv,float d){
 if(d>farP*unitScale*.96||ao<.001)return 1.;
 vec3 p=viewP(uv,d);vec2 px=vec2(1./res.x,0.),py=vec2(0.,1./res.y);
 vec3 dx1=viewP(uv+px,depthAt(uv+px))-p,dx2=p-viewP(uv-px,depthAt(uv-px));
 vec3 dy1=viewP(uv+py,depthAt(uv+py))-p,dy2=p-viewP(uv-py,depthAt(uv-py));
 vec3 dx=abs(dx1.z)<abs(dx2.z)?dx1:dx2,dy=abs(dy1.z)<abs(dy2.z)?dy1:dy2;
 vec3 n=cross(dx,dy);if(dot(n,n)<1.e-20)return 1.;n=normalize(n);if(n.z<0.)n=-n;
 float pixels=clamp(aoRadius*res.y/(max(d,.001)*2.*tanHalf),2.,70.);float sum=0.,ws=0.;
 float theta0=sampleIndex*2.399963;
 for(int j=0;j<12;j++){float k=float(j);float theta=k*2.399963+theta0;vec2 off=vec2(cos(theta),sin(theta))*sqrt((k+.75)/12.)*pixels/res;vec2 suv=clamp(uv+off,vec2(.001),vec2(.999));float sd=depthAt(suv);
 vec3 v=viewP(suv,sd)-p;float dist=length(v);float fall=1.-smoothstep(aoRadius*.1,aoRadius*1.4,dist);float c=max(0.,dot(n,v/max(dist,.00001))-.10);sum+=c*fall;ws+=1.;
 }return 1.-clamp(sum/ws*ao*2.15,0.,.42);
 }
 void main(){
 vec3 original=texture2D(colorTex,vUV).rgb;
 float d=depthAt(vUV);
 vec2 q=(vUV-.5)*2.;vec3 rgb=original*occ(vUV,d);
 if(bloom>.001){float scale=max(0.,log2(max(res.x,res.y)/1000.));vec3 halo=textureLod(bloomTex,vUV,1.+scale).rgb*.50+textureLod(bloomTex,vUV,2.5+scale).rgb*.32+textureLod(bloomTex,vUV,4.+scale).rgb*.18;rgb+=halo*bloom;}

 if(any(isnan(rgb))||any(isinf(rgb)))rgb=vec3(0.);
 rgb=clamp(rgb,vec3(0.),vec3(256.));
 rgb*=1.-vignette*smoothstep(.45,1.35,length(q));
 // Same perspective projection and axial focus plane as the shifted camera.
 // Signed pixel radius of ONE aperture cell, not the entire lens again.
 float cell=aperturePx*(1./focusM-1./max(.00001,d));
 float limit=max(2.,res.x*.012);
 vec4 ray=vec4(rgb,clamp(cell,-limit,limit));
 if(sampleIndex>0.){
  vec4 prev=textureLod(history,vUV,0.);
  float weight=1./(sampleIndex+1.);
  ray.rgb=mix(prev.rgb,ray.rgb,weight);
  // Preserve the chief ray's near/far classification. Average magnitudes
  // so a foreground silhouette over a distant surface cannot cancel out.
  ray.a=(prev.a<0.?-1.:1.)*mix(abs(prev.a),abs(ray.a),weight);
 }
 gl_FragColor=ray;
 }`});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),post);pp.add(quad);bloomScene.add(new T.Mesh(quad.geometry,bloomMat));mirrorFilterScene.add(new T.Mesh(quad.geometry,mirrorFilterMat));
 const makeRT=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 const accum=[makeRT(),makeRT()];let samples=0,accIndex=0;
 const displayScene=new T.Scene();
 // Resolve after the complete linear HDR sum. Pixel coverage now includes
 // occluders and highlights from every lens position. The residual filter
 // shrinks with the sample spacing and is bypassed at the focal plane.
 const displayMat=new T.ShaderMaterial({depthTest:false,depthWrite:false,
  uniforms:{image:{value:accum[0].texture},grain:{value:0},pixel:{value:new T.Vector2()}},
  vertexShader:'varying vec2 uvP;void main(){uvP=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 uvP;uniform sampler2D image;uniform float grain;uniform vec2 pixel;
  float binomial(int n){return n==0?6.:(abs(n)==1?4.:1.);}
  vec3 resolveLens(){
   vec4 center=textureLod(image,uvP,0.);
   float sigma=abs(center.a)*1.46;
   if(sigma<.34)return center.rgb;
   float lod=max(0.,log2(sigma*.9));
   // Overlapping trilinear footprints avoid repeating sparse point samples.
   // Reject taps beyond the frame and protect focused and nearer surfaces.
   vec3 sum=vec3(0.);float norm=0.;
   for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
    vec2 q=uvP+vec2(float(x),float(y))*pixel*exp2(lod);
    if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.))))continue;
    vec4 tap=textureLod(image,q,lod);
    float edge=abs(tap.a-center.a)/max(.85,abs(center.a));
    float w=binomial(x)*binomial(y)*(1.-smoothstep(.4,1.,edge));
    sum+=tap.rgb*w;norm+=w;
   }
   return mix(center.rgb,sum/max(norm,.0001),smoothstep(.34,.81,sigma)*smoothstep(1.,24.,norm));
  }
  void main(){
   float noise=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
   gl_FragColor=vec4(resolveLens()*(1.+noise*grain),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
 displayScene.add(new T.Mesh(quad.geometry,displayMat));
 function halton(n,b){let f=1,v=0;while(n>0){f/=b;v+=f*(n%b);n=Math.floor(n/b)}return v;}
 // Keep phone previews responsive. PNG capture has a separate full sample budget.
 const sampleLimit=()=> $('quality').value==='fast'?1:
  innerWidth<=900&&!$('dof').checked?($('quality').value==='ultra'?8:4):Math.max($('quality').value==='ultra'?48:24,$('dof').checked?+$('dofquality').value:0);
 const lensCamera=camera.clone();
 const captureLimit=()=>Math.max($('quality').value==='ultra'?64:$('quality').value==='studio'?32:12,$('dof').checked?+$('dofquality').value:0);
 const opticalCount=()=>capturing?captureLimit():sampleLimit();
 function sampleCamera(n,sz,count,focus,aperture){
  lensCamera.copy(camera,false);lensCamera.updateMatrixWorld(true);const P=lensCamera.projectionMatrix.elements;
  if(n>0){
   if(aperture>0){
    // Equal-area golden-angle disk. Interleave the radii during refinement
    // independently of light jitter. All supported budgets are coprime to 5.
    const i=(n*5)%count,theta=i*2.399963229728653,radius=Math.sqrt(i/(count-.5))*aperture,
     x=Math.cos(theta)*radius,y=Math.sin(theta)*radius;
    lensCamera.translateX(x);lensCamera.translateY(y);P[8]-=P[0]*x/focus;P[9]-=P[5]*y/focus;
   }
   P[8]+=2*(halton(n,2)-.5)/sz.x;P[9]+=2*(halton(n,3)-.5)/sz.y
  }
  lensCamera.projectionMatrixInverse.copy(lensCamera.projectionMatrix).invert();lensCamera.updateMatrixWorld(true);return lensCamera
 }

 let postOK=true;try{if(r.extensions?.has&&!r.extensions.has('EXT_color_buffer_float'))postOK=false;}catch{}
 function updateProjection(){const f=+$('focal').value;camera.fov=2*Math.atan(36/(2*f*camera.aspect))*180/Math.PI;camera.updateProjectionMatrix();dirty=true;}
 const focusTarget=()=>Math.max(.001,camera.position.distanceTo(controls.target)*unit);
 function setFocus(v){const el=$('focus');el.max=Math.max(2,base*10,v*2);el.min=Math.max(.01,Math.min(v*.95,focusTarget()-R*unit*1.06));el.step='any';el.value=Math.max(+el.min,Math.min(+el.max,v));}
 function fitDistance(direction){
  const n=direction.clone().normalize(),right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),n).normalize(),up=new T.Vector3().crossVectors(n,right).normalize(),tv=Math.tan(camera.fov*Math.PI/360),th=tv*camera.aspect;
  if(right.lengthSq()<.01)return R/(Math.tan(Math.min(camera.fov*Math.PI/360,Math.atan(th))))*1.15;
  let d=R*.3;for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
    const q=V(x,y,z).sub(controls.target),depth=q.dot(n);d=Math.max(d,depth+Math.abs(q.dot(right))/Math.max(.001,th*.84),depth+Math.abs(q.dot(up))/Math.max(.001,tv*.82));}
  return d;
 }
 function shot(id){
  const shots=isWheel?{Hero:[.48,.28,1],Face:[0,0,1],Profile:[1,.12,.05],Macro:[.44,.12,1],Hardware:[-.12,-.08,1],Machining:[-.08,.06,1],Rear:[-.31,.22,-1],Top:[.10,1,.10]}:{Hero:[.79,.34,1],Front:[0,.17,1],Rear:[.76,.26,-1],Side:[1,.15,.02],Low:[.8,.07,1],Top:[.18,1,.1]};
  ui.querySelectorAll('[data-shot]').forEach(b=>b.classList.toggle('active',b.dataset.shot===id));
  if(id==='Current'&&a.getCamera?.()?.isPerspectiveCamera){const cam=a.getCamera();camera.position.copy(cam.position);controls.target.copy(a.getTarget?.()||center);$('focal').value=Math.min(135,Math.max(24,Math.round(36/(2*Math.tan(cam.fov*Math.PI/360)*cam.aspect))));}
  else{const v=shots[id]||shots.Hero;controls.target.copy(center);if(id==='Low')controls.target.y=box.min.y+size.y*.35;
   const f=(id==='Hardware'||id==='Machining')?110:id==='Macro'?95:id==='Top'?42:id==='Low'?38:isWheel?85:55;$('focal').value=f;
   updateProjection();let vf=camera.fov*Math.PI/180;let hf=2*Math.atan(Math.tan(vf/2)*camera.aspect);
   let dis=fitDistance(V(...v));if(id==='Macro')dis*=.55;if((id==='Hardware'||id==='Machining')&&a.getMacroTarget){$('aperture').value=16;$('dof').checked=false;$('look').value='Machined metal';applyLook('Machined metal');$('bloom').value=.005;$('grain').value=0;const t=a.getMacroTarget(id);controls.target.set(...t);dis=R*(id==='Hardware'?1.05:1.65);}
   camera.position.copy(controls.target).add(V(...v).normalize().multiplyScalar(dis));
   if(roomMode&&a.kind==='tunnel'&&id==='Hero'){camera.position.copy(center).add(V(.65,.24,2.65).multiplyScalar(R));$('focal').value=34;}
  }
  camera.lookAt(controls.target);controls.update();setFocus(focusTarget());updateProjection();r.shadowMap.needsUpdate=true;dirty=true;readouts();
 }
 const shotNames=isWheel?['Hero','Face','Profile','Macro','Hardware','Machining','Rear','Top','Current']:['Hero','Front','Rear','Side','Low','Top','Current'];
 $('shots').innerHTML=shotNames.map(n=>`<button type="button" data-shot="${n}">${n}</button>`).join('');
 $('shots').addEventListener('click',e=>{const n=e.target.dataset.shot;if(n)shot(n)});
 function readouts(){for(const id of ['focal','focus','aperture','key','fill','rim','strip','azimuth','environment','exposure','vignette','rough','metal','coat','detail','ao','softness','grain','bloom']){let v=+$(id).value;$(id+'-v').textContent=id==='focal'?v+' mm':id==='focus'?(isWheel&&v<1?(v*1000).toFixed(2)+' mm':v.toFixed(3)+' m'):id==='aperture'?'f/'+v.toFixed(1):id==='azimuth'?v+'°':id==='exposure'?(v>=0?'+':'')+v.toFixed(2)+' EV':v.toFixed(2)}}
 function applyLook(name){settings={...presets[name]};$('ground').checked=settings.ground!==false;$('hdr').checked=!!settings.hdr;if(settings.hdr)ensureHDR();$('background').value=settings.bg;$('environment').value=settings.env;for(const k of ['key','fill','rim','strip'])$(k).value=settings[k];$('exposure').value=0;lighting();readouts();}
 function resize(){if(disposed||(capturing&&!profiling))return;let a=+$('aspect').value,s=stage.getBoundingClientRect(),w=Math.max(1,Math.min(s.width-14,(s.height-14)*a)),h=w/a;frame.style.width=w+'px';frame.style.height=h+'px';r.setPixelRatio(Math.min(+$('pixel').value,$('quality').value==='fast'?Math.min(devicePixelRatio,1.25):$('quality').value==='ultra'?2:Math.min(Math.max(devicePixelRatio,((navigator.deviceMemory&&navigator.deviceMemory<=4)||innerWidth<760)?1.05:1.4),2)));r.setSize(w,h,false);camera.aspect=w/h;updateProjection();dirty=true;}
 const ro=new ResizeObserver(resize);ro.observe(stage);
 $('aspect').addEventListener('change',resize);$('look').addEventListener('change',()=>applyLook($('look').value));
 for(const id of ['key','fill','rim','strip','azimuth','exposure','vignette','focus','aperture','focal','dof','ao','softness','grain'])$(id).addEventListener('input',()=>{if(['key','fill','rim','strip','azimuth','exposure'].includes(id))lighting(id!=='exposure');if(id==='focal'){
   updateProjection();
   // Keep full-car presets framed while changing perspective. Allow free macro shots.
   if(!isWheel&&ui.querySelector('[data-shot].active')?.dataset.shot!=='Current'){
    const direction=camera.position.clone().sub(controls.target).normalize();
    camera.position.copy(controls.target).addScaledVector(direction,fitDistance(direction));
    controls.update();setFocus(focusTarget())
   }
  }dirty=true;readouts();});
 $('environment').oninput=()=>{scene.environmentIntensity=+$('environment').value;dirty=true;readouts();};$('background').oninput=()=>{scene.background.set($('background').value);dirty=true;};$('quality').onchange=()=>{resize();dirty=true;};
 function updateAA(){let v=supportedAA(+$('aa').value);if(rt.samples!==v){rt.dispose();rt.samples=v;}dirty=true;}
 function updateAniso(){for(const t of photoTextures.values()){let n=Math.min(+$('aniso').value,r.capabilities.getMaxAnisotropy?.()||1);if(t.anisotropy!==n){t.anisotropy=n;t.needsUpdate=true;}}dirty=true;}
 $('aa').onchange=updateAA;$('pixel').onchange=resize;$('aniso').onchange=updateAniso;$('dofquality').onchange=()=>{dirty=true;};

 function ensureHDR(){if(hdrTexture){panelEnv();return;}if(hdrWanted)return;hdrWanted=true;loadHDR(T).then(({data,w,h})=>{if(disposed)return;hdrTexture=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType);hdrTexture.mapping=T.EquirectangularReflectionMapping;hdrTexture.colorSpace=T.LinearSRGBColorSpace;hdrTexture.flipY=true;hdrTexture.magFilter=T.LinearFilter;hdrTexture.minFilter=T.LinearFilter;hdrTexture.needsUpdate=true;panelEnv();}).catch(err=>{console.warn(err);$('hdr').checked=false;$('status').textContent='Measured studio map unavailable; procedural softboxes retained.';}).finally(()=>{hdrWanted=false;});}
 $('hdr').onchange=()=>{if($('hdr').checked)ensureHDR();else panelEnv();};
 $('ground').onchange=()=>{lighting(false);dirty=true;};
 $('bloom').oninput=()=>{dirty=true;readouts();};
 $('tone').onchange=()=>{r.toneMapping=$('tone').value==='neutral'?(T.NeutralToneMapping??T.ACESFilmicToneMapping):T.ACESFilmicToneMapping;dirty=true;};
$('context')?.addEventListener('change',e=>{roomMode=e.target.checked;lighting();shot('Hero');});
 controls.addEventListener('change',()=>{dirty=true;});
 $('focusPick').onclick=()=>{focusPicking=!focusPicking;$('focusPick').textContent=focusPicking?'Click the subject to focus…':'Pick focus point';};
 r.domElement.addEventListener('pointerup',e=>{if(!focusPicking)return;const rect=r.domElement.getBoundingClientRect();if(T.Raycaster){let ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera);let hit=ray.intersectObject(subject,true).find(h=>h.object.visible);if(hit){const forward=camera.getWorldDirection(new T.Vector3());setFocus(hit.point.clone().sub(camera.position).dot(forward)*unit);}}else {
   // Wheel bundle omits Raycaster: project the pointer ray and intersect visible triangles.
   const o=camera.position.clone(),dir=new T.Vector3((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2,.5).unproject(camera).sub(o).normalize(),P=new T.Vector3(),Q=new T.Vector3(),A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),E1=new T.Vector3(),E2=new T.Vector3(),D=new T.Vector3();let best=Infinity;subject.updateMatrixWorld(true);
   subject.traverseVisible(m=>{if(!m.isMesh||!m.geometry?.attributes.position)return;const p=m.geometry.attributes.position,ix=m.geometry.index,n=ix?.count||p.count;for(let i=0;i+2<n;i+=3){A.fromBufferAttribute(p,ix?ix.getX(i):i).applyMatrix4(m.matrixWorld);B.fromBufferAttribute(p,ix?ix.getX(i+1):i+1).applyMatrix4(m.matrixWorld);C.fromBufferAttribute(p,ix?ix.getX(i+2):i+2).applyMatrix4(m.matrixWorld);E1.subVectors(B,A);E2.subVectors(C,A);P.crossVectors(dir,E2);let det=E1.dot(P);if(Math.abs(det)<1e-10)continue;D.subVectors(o,A);let u=D.dot(P)/det;if(u<0||u>1)continue;Q.crossVectors(D,E1);let v=dir.dot(Q)/det;if(v<0||u+v>1)continue;let t=E2.dot(Q)/det;if(t>0&&t<best)best=t;}});
   if(Number.isFinite(best))setFocus(best*dir.dot(camera.getWorldDirection(new T.Vector3()))*unit);
 }focusPicking=false;$('focusPick').textContent='Pick focus point';readouts();dirty=true;});
 function updateDepthRange(){const direction=camera.getWorldDirection(new T.Vector3());let minDepth=Infinity,maxDepth=-Infinity;
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){const d=V(x,y,z).sub(camera.position).dot(direction);minDepth=Math.min(minDepth,d);maxDepth=Math.max(maxDepth,d);}
  // With a 24-bit depth buffer, the previous 0.19 mm near plane at 2.66 m quantized
  // adjacent surfaces to millimetres. Fit near conservatively to the visible subject.
  // The chamber must include walls close to camera, so use a small fixed clearance there.
  camera.near=roomMode?Math.max(R*.004,.009):Math.max(R*.005,minDepth>0?minDepth*.55:R*.005);
  camera.far=Math.max(camera.near*2,maxDepth+R*(roomMode?35:(floor.visible?85:5)));
  camera.updateProjectionMatrix();
  post.uniforms.nearP.value=camera.near;post.uniforms.farP.value=camera.far;
 }
 function draw(reset=false){if(reset){samples=0;accIndex=0;}updateDepthRange();if(roomMode&&a.kind==='tunnel'){context.traverse(o=>{
 if(o.name==='offset-photo-left')o.visible=camera.position.x>-2.07;
 if(o.name==='offset-photo-right')o.visible=camera.position.x<2.07;
 if(o.name==='offset-photo-roof')o.visible=camera.position.y<3.018;
 if(o.name==='offset-photo-upstream')o.visible=camera.position.z<8.779;
 });}const sz=r.getDrawingBufferSize(new T.Vector2());if(!postOK){r.setRenderTarget(null);r.render(scene,camera);samples=1;return;}
  if(rt.width!==sz.x||rt.height!==sz.y){rt.setSize(sz.x,sz.y);accum.forEach(x=>x.setSize(sz.x,sz.y));samples=0;accIndex=0;}
  const count=opticalCount(),opticalDOF=$('dof').checked&&count>1;
  const focus=Math.max(camera.near*1.01,Math.max(+$('focus').value,focusTarget()-R*unit*1.06)/unit);
  const aperture=opticalDOF?(+$('focal').value*.001)/(2*+$('aperture').value*unit):0;
  for(const target of accum)if(target.texture.generateMipmaps!==opticalDOF){
   target.dispose();
   target.texture.minFilter=opticalDOF?mipFilter:T.LinearFilter;
   target.texture.generateMipmaps=opticalDOF;
  }
  const u=post.uniforms;u.res.value.copy(sz);u.focusM.value=focus*unit;u.vignette.value=+$('vignette').value;
  // P[0] * width/2 is projection distance in pixels. The camera already
  // integrates parallax. Only filter the spacing between its aperture rays.
  u.aperturePx.value=.96*aperture*unit*camera.projectionMatrix.elements[0]*sz.x*.5/Math.sqrt(count);
  u.ao.value=+$('ao').value;u.aspect.value=camera.aspect;u.tanHalf.value=Math.tan(camera.fov*Math.PI/360);
  displayMat.uniforms.grain.value=+$('grain').value;u.bloom.value=+$('bloom').value;u.sampleIndex.value=samples;
  displayMat.uniforms.pixel.value.set(1/sz.x,1/sz.y);
  const soft=+$('softness').value;
  if(samples>0){const theta=2*Math.PI*halton(samples,5),rad=Math.sqrt(halton(samples,7))*soft*R*.8;lights[0].position.copy(keyHome).add(V(Math.cos(theta)*rad,Math.sin(theta)*rad*.45,Math.sin(theta)*rad));}else lights[0].position.copy(keyHome);
  r.shadowMap.needsUpdate=true;
  const optical=sampleCamera(samples,sz,count,focus,aperture);u.projShift.value.set(optical.projectionMatrix.elements[8],optical.projectionMatrix.elements[9]);
  reflection(sz,optical);
  r.setRenderTarget(rt);r.render(scene,optical);
  if(u.bloom.value>.001)prepareBloom(sz);
  const next=1-accIndex;
  u.history.value=samples?accum[accIndex].texture:null;
  r.setRenderTarget(accum[next]);r.render(pp,pc);accIndex=next;samples++;
  if(capturing&&!profiling&&samples<count&&samples!==1&&samples%16!==0)return;
  displayMat.uniforms.image.value=accum[accIndex].texture;r.setRenderTarget(null);r.render(displayScene,pc);
 }
 function loop(now){if(disposed)return;raf=requestAnimationFrame(loop);if(window.OffsetBridge?.active===false||capturing)return;controls.update();if(dirty&&now-lastDraw>33){dirty=false;lastDraw=now;draw(true);}else if(postOK&&samples<sampleLimit()&&now-lastDraw>80){lastDraw=now;draw();if(samples===sampleLimit()&&!$('status').querySelector('a'))$('status').textContent='Refined · '+samples+' samples · '+r.domElement.width+' × '+r.domElement.height+' preview';}}
 $('capture').onclick=async()=>{if(disposed)return;const b=$('capture');b.disabled=true;capturing=true;controls.enabled=false;const frozen=[...ui.querySelectorAll('input,select,button')].filter(el=>el!==$('close')&&el!==b).map(el=>[el,el.disabled]);for(const [el] of frozen)el.disabled=true;$('status').textContent='Rendering locked optical samples…';if($('hdr').checked&&hdrPromise)await hdrPromise.catch(()=>{});await new Promise(resolve=>requestAnimationFrame(resolve));const old=r.getSize(new T.Vector2()),dpr=r.getPixelRatio(),ratio=+$('aspect').value,cap=Math.min(+$('size').value,r.capabilities.maxTextureSize,Math.max(1024,r.capabilities.maxRenderbufferSize||4096));const w=Math.round(ratio>=1?cap:cap*ratio),h=Math.round(ratio>=1?cap/ratio:cap);try{
  r.setPixelRatio(1);r.setSize(w,h,false);camera.aspect=w/h;updateProjection();r.shadowMap.needsUpdate=true;draw(true);const count=postOK?captureLimit():1;
  for(let sample=1;sample<count;sample++){if(disposed)throw Error('Photo Mode closed');$('status').textContent='Refining '+(sample+1)+' / '+count+' · '+w+' × '+h;await new Promise(resolve=>requestAnimationFrame(resolve));draw();}

  const blob=await new Promise(resolve=>r.domElement.toBlob(resolve,'image/png'));if(!blob)throw Error('PNG capture failed.');
  const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='Offset-'+a.name.replace(/\s+/g,'-')+'-'+w+'x'+h+'.png';link.textContent='Download '+w+' × '+h+' PNG';link.style.color='#ffad70';link.style.display='block';$('status').replaceChildren(document.createTextNode('Rendered '+w+' × '+h+' PNG. '),link);link.click();setTimeout(()=>URL.revokeObjectURL(url),180000);
 }catch(e){$('status').textContent=e.message;}finally{r.setPixelRatio(dpr);r.setSize(old.x,old.y,false);camera.aspect=old.x/old.y;updateProjection();b.disabled=false;controls.enabled=true;for(const [el,disabled] of frozen)el.disabled=disabled;capturing=false;dirty=true;}};
 let profiling=false,cancelProfile=false;$('cancelprofile').onclick=()=>{cancelProfile=true};
 $('profile').onclick=async()=>{
 if(capturing||profiling||disposed)return;const gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2'),el=$('profileresult');
 if(!ext||!postOK){el.textContent='GPU timer queries are unavailable on this browser/GPU. No GPU time estimate is reported.';return;}
 const saved={aa:$('aa').value,dof:$('dof').checked,dofquality:$('dofquality').value,bloom:$('bloom').value,ao:$('ao').value,pixel:$('pixel').value,aniso:$('aniso').value,ground:$('ground').checked};
 const restore=()=>{for(const [k,v] of Object.entries(saved)){if(typeof v==='boolean')$(k).checked=v;else $(k).value=v;}updateAA();updateAniso();resize();lighting(false);};
 const nextFrame=()=>new Promise(res=>requestAnimationFrame(res));
 async function runOne(){
 await nextFrame();if(disposed||cancelProfile)throw Error('Profiling cancelled');
 let q=gl.createQuery();try{gl.beginQuery(ext.TIME_ELAPSED_EXT,q);try{draw()}finally{gl.endQuery(ext.TIME_ELAPSED_EXT)}
 const start=performance.now();for(;;){await nextFrame();if(disposed||cancelProfile)throw Error('Profiling cancelled');if(gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('GPU timer became disjoint. Try again.');if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))return gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;if(performance.now()-start>10000)throw Error('GPU timer timed out.');}
 }finally{gl.deleteQuery(q);}
 }
 async function measure(change){restore();if(change)change();await nextFrame();draw(true);await nextFrame();const times=[];for(let i=0;i<4;i++)times.push(await runOne());times.sort((x,y)=>x-y);return (times[1]+times[2])*.5;}
 const cases=[['AA off',()=>{$('aa').value='0';updateAA()}],['MSAA 2x',()=>{$('aa').value='2';updateAA()}],['MSAA 4x',()=>{$('aa').value='4';updateAA()}],['DOF off',()=>{$('dof').checked=false}],['Optical lens enabled',()=>{$('dof').checked=true}],['Bloom off',()=>{$('bloom').value=0}],['Contact AO off',()=>{$('ao').value=0}],['DPR cap 1.0',()=>{$('pixel').value='1';resize()}],['Anisotropy 1x',()=>{$('aniso').value='1';updateAniso()}]];
 profiling=true;cancelProfile=false;capturing=true;controls.enabled=false;$('cancelprofile').style.display='block';$('profile').disabled=true;$('capture').disabled=true;
 try{el.textContent='Warming and timing GPU…';const start=await measure(),sz=r.getDrawingBufferSize(new T.Vector2()),rows=[];
 for(const [label,change] of cases){el.textContent='Profiling '+label+'\n'+rows.join('\n');const m=await measure(change);rows.push(label.padEnd(21)+(m-start>=0?'+':'')+(m-start).toFixed(2)+' ms');}
 const end=await measure(),base=(start+end)*.5;el.textContent=`Canvas ${sz.x} × ${sz.y}\nGPU: ${base.toFixed(2)} ms / redraw\n${(1000/base).toFixed(0)} fps GPU headroom (not measured FPS)\n60 fps budget 16.67 ms; 120 fps 8.33 ms\n\n${rows.join('\n')}\n\nBaseline drift ${Math.abs(end-start).toFixed(2)} ms. Small differences below drift are noise.\nOne full redraw, not the full optical capture.`;
 }catch(e){if(!disposed)el.textContent='Profiler: '+e.message;}finally{if(!disposed){restore();controls.enabled=true;$('cancelprofile').style.display='none';$('profile').disabled=false;$('capture').disabled=false;capturing=false;profiling=false;dirty=true;}}
 };
 const lookKeys=['focal','focus','aperture','key','fill','rim','strip','azimuth','environment','exposure','vignette','ao','softness','grain','bloom','aspect','background','look','quality','tone','size','aa','pixel','dofquality','aniso'];
 $('copylook').onclick=()=>{let controlsState={};for(const k of lookKeys)controlsState[k]=$(k).value;for(const k of ['dof','ground','hdr'])controlsState[k]=$(k).checked;let mats={};for(const [name,arr] of materialGroups){const m=arr[0];mats[name]={color:'#'+m.color.getHexString(),roughness:m.roughness,metalness:m.metalness,clearcoat:m.clearcoat||0,detail:photoDetail.get(m).value};}
 $('lookjson').value=JSON.stringify({version:2,scene:{look:controlsState.look,background:controlsState.background},controls:controlsState,camera:{position:camera.position.toArray(),target:controls.target.toArray()},materials:mats},null,2);$('lookjson').select();};
 $('pastelook').onclick=()=>{try{const obj=JSON.parse($('lookjson').value);if(obj.version!==2||!obj.controls)throw Error('Expected Offset Photo JSON v2');const q=obj.controls;if(Object.hasOwn(presets,q.look))applyLook(q.look);
 for(const k of lookKeys){if(k==='focus'||q[k]==null)continue;const el=$(k);if(el.tagName==='SELECT'&&![...el.options].some(o=>o.value===String(q[k])))continue;if(el.type==='color'&&!/^#[0-9a-f]{6}$/i.test(q[k]))continue;if(el.type==='range'&&!Number.isFinite(+q[k]))continue;el.value=q[k];}
 for(const k of ['dof','ground','hdr'])if(typeof q[k]==='boolean')$(k).checked=q[k];
 for(const [name,arr] of materialGroups){const v=obj.materials?.[name];if(!v)continue;for(const m of arr){if(/^#[0-9a-f]{6}$/i.test(v.color))m.color.set(v.color);for(const k of ['roughness','metalness','clearcoat'])if(k in m&&Number.isFinite(v[k]))m[k]=Math.max(0,Math.min(1,v[k]));if(m.name!=='EPDM seal'&&m.name!=='Tire inner liner'&&Number.isFinite(v.detail))photoDetail.get(m).value=Math.max(0,Math.min(1,v.detail));finishLimits(m);}}
 for(const [v,arr] of [[camera.position,obj.camera?.position],[controls.target,obj.camera?.target]])if(Array.isArray(arr)&&arr.length===3&&arr.every(Number.isFinite))v.fromArray(arr);
 $('tone').onchange();$('hdr').onchange();updateAA();updateAniso();lighting();resize();controls.update();
 // A saved macro may be much closer than the previous shot's slider minimum.
 if(q.focus!=null&&Number.isFinite(+q.focus)&&+q.focus>0)setFocus(+q.focus);
 materialUI();dirty=true;readouts();$('status').textContent='Look restored.';
 }catch(e){$('status').textContent='Invalid photo JSON: '+e.message;}};
 $('reset').onclick=()=>{if(capturing)return;$('look').value=isWheel?'Dark studio':'Softbox';$('aspect').value='1.5';$('azimuth').value=0;$('vignette').value=.11;$('aperture').value=5.6;$('dof').checked=false;resize();applyLook($('look').value);shot('Hero');};
 if(a.getContextNote?.()){const note=document.createElement('p');note.className='phdesc';note.textContent=a.getContextNote();$('context')?.closest('label')?.after(note);}
 const onKey=e=>{if(e.key==='Escape'){e.preventDefault();close()}};window.addEventListener('keydown',onKey);
 openState.stats=()=>({samples,focusM:post.uniforms.focusM.value,apertureFilter:accum[accIndex].texture.generateMipmaps,reflectionFrames,mirrorReady:!!mirrorReady.value,mirrorSize:[mirrorRT.width,mirrorRT.height],reflectionAA:mirrorRaw.samples,mainAA:rt.samples,reflectionMipmaps:mirrorRT.texture.generateMipmaps,bloomMipmaps:bloomRT.texture.generateMipmaps});
 openState.close=()=>{disposed=true;cancelAnimationFrame(raf);clearTimeout(envTimer);window.removeEventListener('keydown',onKey);ro.disconnect();controls.dispose();envTarget?.dispose();hdrTexture?.dispose();envgen.dispose();mirrorRaw.dispose();mirrorRT.dispose();mirrorFilterMat.dispose();bloomRT.dispose();bloomMat.dispose();rt.dispose();rt.depthTexture?.dispose();accum.forEach(t=>t.dispose());displayMat.dispose();post.dispose();quad.geometry.dispose();floorGeo.dispose();floorMaterial.dispose();disposeMats(subject);disposeMats(context);ownedGeometry.forEach(g=>g.dispose());photoTextures.forEach(t=>t.dispose());lights[0].shadow.map?.dispose();r.dispose();r.forceContextLoss?.();ui.remove();a.onExit?.();a.onClose?.();};
 $('close').onclick=close;resize();const initial=isWheel?'Dark studio':a.kind==='tunnel'?'Softbox':'Automotive';$('look').value=initial;applyLook(initial);panelEnv();shot('Hero');materialUI();$('status').textContent=postOK?'Ready · depth-aware lens and PBR studio.':'Ready · basic rendering on this GPU; depth effects unavailable.';
 raf=requestAnimationFrame(loop);
}
function close(){const s=openState;openState=null;try{s?.close();}catch(e){console.warn(e)}finally{reportPhoto('photo-state',false)}}
window.OffsetPhoto={register,get active(){return!!openState},diagnostics:()=>openState?.stats?.()||null,close};
})();
