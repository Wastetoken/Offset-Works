/* Offset Works Photo Studio. Shared isolated, non-destructive visualisation layer.
   Uses the host app's bundled Three.js; no CDN, paid service or model upload. */
(()=>{'use strict';
let adapter=null,openState=null;
const presets={
 'Softbox':{bg:'#222830',floor:'#30363d',exposure:1.03,key:2.5,fill:1.0,rim:2.8,strip:3.2,env:1.45,warm:0},
 'Editorial':{bg:'#0b1015',floor:'#12191e',exposure:1.05,key:2.4,fill:.55,rim:4.0,strip:4.2,env:1.05,warm:-.12},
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
.offset-photo-open{background:#252e36;color:#ffd1a8;border:1px solid #61717b;border-radius:5px;padding:7px 11px;font:600 12px system-ui,sans-serif;white-space:nowrap;cursor:pointer;flex-shrink:0;position:fixed;z-index:850;right:14px;bottom:15px;box-shadow:0 3px 15px #0008}.offset-photo-open:hover{border-color:#ffa96a}
`;
const style=document.createElement('style');style.textContent=css;document.head.appendChild(style);
function register(a){adapter=a;if(document.querySelector('.offset-photo-open'))return;const b=document.createElement('button');b.className='offset-photo-open';b.type='button';b.textContent='◉ Photo Mode';b.title='Open non-destructive photo studio';b.addEventListener('click',()=>open().catch(e=>{console.error(e);if(openState)close();alert('Photo Mode: '+e.message)}));document.body.appendChild(b);}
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
 if(openState||!adapter)return;const a=adapter,T=a.THREE,src=a.getSubject(),roots=(Array.isArray(src)?src:[src]).filter(Boolean);if(!roots.length)throw Error('Load or build a model first.');
 const ui=document.createElement('div');ui.id='offset-photo';ui.setAttribute('role','dialog');ui.setAttribute('aria-label','Offset Photo Studio');
 ui.innerHTML=`<div class="phbar"><div><strong>OFFSET / PHOTO STUDIO</strong><small>${a.name.toUpperCase()} · REAL-TIME RENDER</small></div><div class="spacer"></div><button id="ph-reset">Reset shot</button><button class="primary" id="ph-capture">Save PNG</button><button id="ph-close">Close ✕</button></div><div class="phstage"><div class="phframe"></div><div class="phhint">Drag to orbit · pinch / scroll to zoom · click Focus pick for a focal point</div></div><aside class="phside"><section class="phsection"><h3>01 / Composition</h3><div class="phshots" id="ph-shots"></div><div class="phrow"><label for="ph-aspect">Frame</label><select id="ph-aspect"><option value="1.5">3:2 / Photo</option><option value="1.7777778">16:9 / Wide</option><option value="1">1:1 / Square</option><option value=".8">4:5 / Portrait</option><option value=".5625">9:16 / Story</option></select></div>${range('focal','Lens / full frame',24,135,1,55)}<button id="ph-focusPick" style="width:100%;margin-top:7px">Pick focus point</button>${range('focus','Focus distance',.1,30,.05,4)}${range('aperture','Aperture',1.4,16,.1,5.6)}<label class="phcheck"><input id="ph-dof" type="checkbox" checked> Lens depth of field</label></section><section class="phsection"><h3>02 / Lighting & set</h3><div class="phrow"><label for="ph-look">Setup</label><select id="ph-look">${Object.keys(presets).map(k=>'<option>'+k+'</option>').join('')}</select></div>${a.getContext?'<label class="phcheck"><input id="ph-context" type="checkbox" checked> Retain test chamber / solved ribbon</label>':''}${range('key','Key',0,6,.1,2.5)}${range('fill','Fill',0,4,.1,1)}${range('rim','Rim',0,6,.1,2.8)}${range('strip','Reflection panels',0,6,.1,3.2)}${range('azimuth','Rig rotation',-180,180,1,0)}${range('exposure','Exposure',-2,2,.05,0)}${range('vignette','Vignette',0,0.6,.01,.11)}<p class="phdesc">Softbox reflections, PBR materials and real shadow maps. Lighting controls affect the photo only.</p></section><section class="phsection"><h3>03 / Output</h3><div class="phrow"><label for="ph-size">Long edge</label><select id="ph-size"><option value="1600">1600 px</option><option value="2048" selected>2048 px</option><option value="3840">3840 px / 4K</option></select></div><div class="phstatus" id="ph-status" role="status">Preparing studio…</div><p class="phdesc">PNG export contains only the rendered image. Your lab geometry, fitment, settings and solver results are unchanged.</p></section></aside>`;
 document.body.appendChild(ui);const $=id=>ui.querySelector('#ph-'+id),frame=ui.querySelector('.phframe'),stage=ui.querySelector('.phstage');let r;
 openState={ui,close:()=>{ui.remove()}};a.onEnter?.();
 try{r=new T.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});}catch(e){throw Error('WebGL photo renderer unavailable on this device. Close other 3D tabs and retry.');}
 r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap??T.PCFSoftShadowMap;r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true;
 frame.appendChild(r.domElement);openState.close=()=>{r.dispose();r.forceContextLoss?.();ui.remove();a.onClose?.();};
 const scene=new T.Scene(),subject=new T.Group(),context=new T.Group(),rig=new T.Group();
 roots.forEach(x=>subject.add(copyVisible(T,x)));scene.add(subject,context,rig);
 const box=new T.Box3().setFromObject(subject,true),center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3()),R=Math.max(size.x,size.y,size.z)*.5;
 if(!Number.isFinite(R)||R<=0)throw Error('The current model has no renderable bounds.');
 const unit=a.unitScale||1,base=Math.max(.01,R*unit),isWheel=a.kind==='wheel';
 const camera=new T.PerspectiveCamera(40,1,Math.max(R*.0008,.00001),R*120);
 const controls=new a.OrbitControls(camera,r.domElement);controls.enableDamping=true;controls.dampingFactor=.10;controls.minDistance=R*.25;controls.maxDistance=R*25;
 controls.target.copy(center);
 const envgen=new T.PMREMGenerator(r);
 let envTarget=null,envTimer=0,roomMode=!!a.getContext,focusPicking=false,disposed=false,capturing=false,dirty=true,lastDraw=0,raf=0;
 if(a.getContext){for(const o of a.getContext()||[]){const c=copyVisible(T,o);if(c){c.traverse(n=>{if(n.name.startsWith('offset-photo-'))n.traverse(x=>x.visible=true)});context.add(c);}}}
 const floorGeo=new T.PlaneGeometry(R*80,R*80),floorMaterial=new T.MeshStandardMaterial({color:0x33383d,roughness:.38,metalness:.12});
 const floor=new T.Mesh(floorGeo,floorMaterial);floor.rotation.x=-Math.PI/2;floor.position.set(center.x,box.min.y-R*.001,center.z);floor.receiveShadow=true;scene.add(floor);
 // Wheel front is along axle; put it on a subtle circular display plinth only if it stands upright.
 // Contact shadow fade on studio ground through an unlit texture, in addition to the real shadow map.
 const hemi=new T.HemisphereLight(0xe7f1ff,0x2b2825,.3);scene.add(hemi);
 const lights=['key','fill','rim'].map(()=>{const d=new T.DirectionalLight(0xffffff,1);rig.add(d,d.target);return d;});
 lights[0].castShadow=true;lights[0].shadow.mapSize.set(1536,1536);Object.assign(lights[0].shadow.camera,{left:-R*2,right:R*2,top:R*2,bottom:-R*2,near:R*.01,far:R*18});lights[0].shadow.normalBias=R*.004;lights[0].shadow.bias=-.00012;lights[0].shadow.radius=3;
 let settings={...presets.Softbox};
 const V=(x,y,z)=>new T.Vector3(x,y,z);
 function warmColor(t){let c=new T.Color(1,1,1);if(t>0)c.setRGB(1,1-.17*t,1-.4*t);else c.setRGB(1+.23*t,1+.08*t,1);return c;}
 function panelEnv(){
  if(disposed)return;const es=new T.Scene();es.background=new T.Color(roomMode?'#52606b':settings.bg==='#e1e4e8'?'#353c46':settings.bg);const panelGeo=new T.PlaneGeometry(1,1);
  // Large rectangular emissive modifiers create continuous highlights and visible metal shape.
  let rot=+$('azimuth').value*Math.PI/180;
  for(const [x,y,z,w,h,power,tint] of [[-3,3,2,3.1,5.2,+$('key').value*.90,settings.warm],[3,1.5,4,2.8,3.9,+$('fill').value,0],[2.3,2.3,-3.6,1.3,4.4,+$('rim').value, -settings.warm*.4],[0,4.5,0,4.2,2.2,+$('strip').value,0],[-3.2,.4,-.5,.60,4.5,+$('strip').value*.65,0],[3.2,1.7,-.4,.45,3.8,+$('strip').value*.52,0],[0,2.1,4.3,3.8,1.4,(+$('key').value+ +$('fill').value)*.52,0]]){
   const m=new T.MeshBasicMaterial({color:warmColor(tint).multiplyScalar(Math.max(.001,power)),side:T.DoubleSide});
   const mesh=new T.Mesh(panelGeo,m);mesh.position.set(x*Math.cos(rot)+z*Math.sin(rot),y,-x*Math.sin(rot)+z*Math.cos(rot));mesh.lookAt(0,0,0);mesh.scale.set(w,h,1);es.add(mesh);
  }
  const previous=envTarget;envTarget=envgen.fromScene(es,.035);scene.environment=envTarget.texture;scene.environmentIntensity=settings.env;previous?.dispose();es.traverse(o=>o.material?.dispose());panelGeo.dispose();dirty=true;
 }
 function lighting(rebuild=true){
  const rot=+$('azimuth').value*Math.PI/180;
  [[-3,4,3],[3,2,3],[2,3,-4]].forEach(([x,y,z],i)=>{let l=lights[i],k=['key','fill','rim'][i];l.position.copy(center).add(V((x*Math.cos(rot)+z*Math.sin(rot))*R,y*R,(-x*Math.sin(rot)+z*Math.cos(rot))*R));l.target.position.copy(center);l.intensity=+$ (k).value;l.color.copy(warmColor(i===0?settings.warm:i===2?-settings.warm*.4:0));});
  scene.background=new T.Color(roomMode?'#333b43':settings.bg);floorMaterial.color.set(settings.floor);floor.visible=!roomMode;context.visible=roomMode;hemi.intensity=roomMode?.70:.32;
  r.toneMappingExposure=settings.exposure*2**(+$('exposure').value);
  r.shadowMap.needsUpdate=true;dirty=true;
  if(rebuild){clearTimeout(envTimer);envTimer=setTimeout(panelEnv,150);}
 }
 // A proper depth-aware post pass: signed thin-lens CoC in pixels, nearer taps
 // don't bleed far background over a sharp edge. Only photo render is affected.
 // Low-resolution planar floor reflection, blurred and mixed with PBR shading.
 const mirrorRT=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:true,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 const mirrorCam=camera.clone(),mirrorSize=new T.Vector2(1,1),mirrorReady={value:0};
 const floorGroup=context.getObjectByName('offset-photo-floor'),floorMats=new Set([floorMaterial]);
 floorGroup?.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m?.isMeshStandardMaterial)floorMats.add(m)});
 const mu={photoReflection:{value:mirrorRT.texture},photoScreen:{value:mirrorSize},photoReflectReady:mirrorReady};
 for(const m of floorMats){m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,mu);sh.fragmentShader='uniform sampler2D photoReflection;uniform vec2 photoScreen;uniform float photoReflectReady;\n'+sh.fragmentShader;
  sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`vec2 uvR=gl_FragCoord.xy/photoScreen;uvR.x=1.-uvR.x;vec2 du=vec2(.003,.004);
  vec3 refl=texture2D(photoReflection,uvR).rgb*.4+(texture2D(photoReflection,uvR+vec2(du.x,0.)).rgb+texture2D(photoReflection,uvR-vec2(du.x,0.)).rgb+texture2D(photoReflection,uvR+vec2(0.,du.y)).rgb+texture2D(photoReflection,uvR-vec2(0.,du.y)).rgb)*.15;
  float fresnel=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.0);
  outgoingLight=mix(outgoingLight,refl,photoReflectReady*(.06+.25*fresnel));
  #include <opaque_fragment>`);};m.customProgramCacheKey=()=> 'offset-photo-floor-v1';}
 function reflection(sz){
  const y=roomMode?.02:floor.position.y;if(camera.position.y<y+R*.02){mirrorReady.value=0;return;}
  mirrorSize.copy(sz);let k=Math.min(.5,960/Math.max(sz.x,sz.y)),w=Math.max(1,Math.round(sz.x*k)),h=Math.max(1,Math.round(sz.y*k));if(mirrorRT.width!==w||mirrorRT.height!==h)mirrorRT.setSize(w,h);
  mirrorCam.copy(camera,false);mirrorCam.position.y=2*y-camera.position.y;mirrorCam.up.set(camera.up.x,-camera.up.y,camera.up.z);const target=controls.target.clone();target.y=2*y-target.y;mirrorCam.lookAt(target);mirrorCam.updateMatrixWorld(true);
  const fv=floor.visible,cv=floorGroup?.visible,clip=r.clippingPlanes,prev=r.getRenderTarget();floor.visible=false;if(floorGroup)floorGroup.visible=false;
  // Three.Plane is absent in the small wheel bundle; hiding the ground is sufficient there.
  if(T.Plane)r.clippingPlanes=[new T.Plane(V(0,1,0),-y)];
  try{r.setRenderTarget(mirrorRT);r.render(scene,mirrorCam);mirrorReady.value=1;}
  finally{r.setRenderTarget(prev);r.clippingPlanes=clip;floor.visible=fv;if(floorGroup)floorGroup.visible=cv;}
 }
 const rt=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:true,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 rt.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);rt.samples=Math.min(4,r.capabilities.maxSamples||0);
 const pp=new T.Scene(),pc=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const post=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{colorTex:{value:rt.texture},depthTex:{value:rt.depthTexture},res:{value:new T.Vector2(1,1)},nearP:{value:camera.near},farP:{value:camera.far},unitScale:{value:unit},focusM:{value:base*3},lens:{value:55},fnum:{value:5.6},dof:{value:1},vignette:{value:.11}},vertexShader:`varying vec2 vUV;void main(){vUV=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`
 precision highp float;varying vec2 vUV;uniform sampler2D colorTex,depthTex;uniform vec2 res;uniform float nearP,farP,unitScale,focusM,lens,fnum,dof,vignette;
 float depthAt(vec2 uv){float z=texture2D(depthTex,uv).r*2.-1.;return (2.*nearP*farP)/(farP+nearP-z*(farP-nearP))*unitScale;}
 float coc(float dist){float f=lens*.001;float c=f*f/max(.001,fnum*(focusM-f))*(1.-focusM/max(.0001,dist));return clamp(c/max(.0001,.036/res.x)*.5,-12.,12.)*dof;}
 void main(){vec3 original=texture2D(colorTex,vUV).rgb;float d=depthAt(vUV),c=coc(d),rad=abs(c);vec3 sum=original;float weight=1.;
 if(rad>.55){for(int j=0;j<16;j++){float i=float(j);float theta=i*2.399963;vec2 off=vec2(cos(theta),sin(theta))*sqrt((i+.5)/16.)*rad/res;vec2 uv=clamp(vUV+off,vec2(.001),vec2(.999));float sd=depthAt(uv),sc=coc(sd);float w=exp(-abs(sd-d)/max(.012,.12*d));if(c>0.&&sd<d*.94)w*=.04;w*=smoothstep(.25,1.,abs(sc));sum+=texture2D(colorTex,uv).rgb*w;weight+=w;}}
 vec2 q=(vUV-.5)*2.;vec3 rgb=mix(original,sum/weight,smoothstep(.4,1.5,rad));rgb*=1.-vignette*smoothstep(.45,1.35,length(q));gl_FragColor=vec4(rgb,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),post);pp.add(quad);
 let postOK=true;try{if(r.extensions?.has&&!r.extensions.has('EXT_color_buffer_float'))postOK=false;}catch{}
 function updateProjection(){const f=+$('focal').value;camera.fov=2*Math.atan(36/(2*f*camera.aspect))*180/Math.PI;camera.updateProjectionMatrix();dirty=true;}
 const focusTarget=()=>Math.max(.001,camera.position.distanceTo(controls.target)*unit);
 function setFocus(v){const el=$('focus');el.max=Math.max(2,base*10,v*2);el.min=Math.max(.01,base*.04);el.step=Math.max(.001,base*.004);el.value=Math.max(+el.min,Math.min(+el.max,v));}
 function fitDistance(direction){
  const n=direction.clone().normalize(),right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),n).normalize(),up=new T.Vector3().crossVectors(n,right).normalize(),tv=Math.tan(camera.fov*Math.PI/360),th=tv*camera.aspect;
  if(right.lengthSq()<.01)return R/(Math.tan(Math.min(camera.fov*Math.PI/360,Math.atan(th))))*1.15;
  let d=R*.3;for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
    const q=V(x,y,z).sub(controls.target),depth=q.dot(n);d=Math.max(d,depth+Math.abs(q.dot(right))/Math.max(.001,th*.84),depth+Math.abs(q.dot(up))/Math.max(.001,tv*.82));}
  return d;
 }
 function shot(id){
  const shots=isWheel?{Hero:[.48,.28,1],Face:[0,0,1],Profile:[1,.12,.05],Macro:[.44,.12,1],Rear:[-.31,.22,-1],Top:[.10,1,.10]}:{Hero:[.79,.34,1],Front:[0,.17,1],Rear:[.76,.26,-1],Side:[1,.15,.02],Low:[.8,.07,1],Top:[.18,1,.1]};
  ui.querySelectorAll('[data-shot]').forEach(b=>b.classList.toggle('active',b.dataset.shot===id));
  if(id==='Current'&&a.getCamera?.()?.isPerspectiveCamera){const cam=a.getCamera();camera.position.copy(cam.position);controls.target.copy(a.getTarget?.()||center);$('focal').value=Math.min(135,Math.max(24,Math.round(36/(2*Math.tan(cam.fov*Math.PI/360)*cam.aspect))));}
  else{const v=shots[id]||shots.Hero;controls.target.copy(center);if(id==='Low')controls.target.y=box.min.y+size.y*.35;
   const f=id==='Macro'?95:id==='Top'?42:id==='Low'?38:isWheel?85:55;$('focal').value=f;
   updateProjection();let vf=camera.fov*Math.PI/180;let hf=2*Math.atan(Math.tan(vf/2)*camera.aspect);
   let dis=fitDistance(V(...v));if(id==='Macro')dis*=.55;
   camera.position.copy(controls.target).add(V(...v).normalize().multiplyScalar(dis));
   if(roomMode&&a.kind==='tunnel'&&id==='Hero'){camera.position.copy(center).add(V(.65,.24,2.65).multiplyScalar(R));$('focal').value=34;}
  }
  camera.lookAt(controls.target);controls.update();setFocus(focusTarget());updateProjection();r.shadowMap.needsUpdate=true;dirty=true;readouts();
 }
 const shotNames=isWheel?['Hero','Face','Profile','Macro','Rear','Top','Current']:['Hero','Front','Rear','Side','Low','Top','Current'];
 $('shots').innerHTML=shotNames.map(n=>`<button type="button" data-shot="${n}">${n}</button>`).join('');
 $('shots').addEventListener('click',e=>{const n=e.target.dataset.shot;if(n)shot(n)});
 function readouts(){for(const id of ['focal','focus','aperture','key','fill','rim','strip','azimuth','exposure','vignette']){let v=+$(id).value;$(id+'-v').textContent=id==='focal'?v+' mm':id==='focus'?v.toFixed(2)+' m':id==='aperture'?'f/'+v.toFixed(1):id==='azimuth'?v+'°':id==='exposure'?(v>=0?'+':'')+v.toFixed(2)+' EV':v.toFixed(2)}}
 function applyLook(name){settings={...presets[name]};for(const k of ['key','fill','rim','strip'])$(k).value=settings[k];$('exposure').value=0;lighting();readouts();}
 function resize(){if(disposed)return;let a=+$('aspect').value,s=stage.getBoundingClientRect(),w=Math.max(1,Math.min(s.width-14,(s.height-14)*a)),h=w/a;frame.style.width=w+'px';frame.style.height=h+'px';r.setPixelRatio(Math.min(devicePixelRatio,1.35));r.setSize(w,h,false);camera.aspect=w/h;updateProjection();dirty=true;}
 const ro=new ResizeObserver(resize);ro.observe(stage);
 $('aspect').addEventListener('change',resize);$('look').addEventListener('change',()=>applyLook($('look').value));
 for(const id of ['key','fill','rim','strip','azimuth','exposure','vignette','focus','aperture','focal','dof'])$(id).addEventListener('input',()=>{if(['key','fill','rim','strip','azimuth','exposure'].includes(id))lighting(id!=='exposure');if(id==='focal')updateProjection();dirty=true;readouts();});
 $('context')?.addEventListener('change',e=>{roomMode=e.target.checked;lighting();shot('Hero');});
 controls.addEventListener('change',()=>{dirty=true;});
 $('focusPick').onclick=()=>{focusPicking=!focusPicking;$('focusPick').textContent=focusPicking?'Click the subject to focus…':'Pick focus point';};
 r.domElement.addEventListener('pointerup',e=>{if(!focusPicking)return;const rect=r.domElement.getBoundingClientRect();if(T.Raycaster){let ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera);let hit=ray.intersectObject(subject,true).find(h=>h.object.visible);if(hit){const forward=camera.getWorldDirection(new T.Vector3());setFocus(hit.point.clone().sub(camera.position).dot(forward)*unit);}}else {
   // Wheel bundle omits Raycaster: project the pointer ray and intersect visible triangles.
   const o=camera.position.clone(),dir=new T.Vector3((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2,.5).unproject(camera).sub(o).normalize(),P=new T.Vector3(),Q=new T.Vector3(),A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),E1=new T.Vector3(),E2=new T.Vector3(),D=new T.Vector3();let best=Infinity;subject.updateMatrixWorld(true);
   subject.traverseVisible(m=>{if(!m.isMesh||!m.geometry?.attributes.position)return;const p=m.geometry.attributes.position,ix=m.geometry.index,n=ix?.count||p.count;for(let i=0;i+2<n;i+=3){A.fromBufferAttribute(p,ix?ix.getX(i):i).applyMatrix4(m.matrixWorld);B.fromBufferAttribute(p,ix?ix.getX(i+1):i+1).applyMatrix4(m.matrixWorld);C.fromBufferAttribute(p,ix?ix.getX(i+2):i+2).applyMatrix4(m.matrixWorld);E1.subVectors(B,A);E2.subVectors(C,A);P.crossVectors(dir,E2);let det=E1.dot(P);if(Math.abs(det)<1e-10)continue;D.subVectors(o,A);let u=D.dot(P)/det;if(u<0||u>1)continue;Q.crossVectors(D,E1);let v=dir.dot(Q)/det;if(v<0||u+v>1)continue;let t=E2.dot(Q)/det;if(t>0&&t<best)best=t;}});
   if(Number.isFinite(best))setFocus(best*dir.dot(camera.getWorldDirection(new T.Vector3()))*unit);
 }focusPicking=false;$('focusPick').textContent='Pick focus point';readouts();dirty=true;});
 function draw(){if(roomMode&&a.kind==='tunnel'){context.traverse(o=>{
 if(o.name==='offset-photo-left')o.visible=camera.position.x>-2.07;
 if(o.name==='offset-photo-right')o.visible=camera.position.x<2.07;
 if(o.name==='offset-photo-roof')o.visible=camera.position.y<3.018;
 if(o.name==='offset-photo-upstream')o.visible=camera.position.z<8.779;
 });}const sz=r.getDrawingBufferSize(new T.Vector2());if(postOK)reflection(sz);if(!postOK){r.setRenderTarget(null);r.render(scene,camera);return;}
  if(rt.width!==sz.x||rt.height!==sz.y)rt.setSize(sz.x,sz.y);
  const u=post.uniforms;u.res.value.copy(sz);u.focusM.value=+$('focus').value;u.lens.value=+$('focal').value;u.fnum.value=+$('aperture').value;u.dof.value=$('dof').checked?1:0;u.vignette.value=+$('vignette').value;
  r.setRenderTarget(rt);r.render(scene,camera);r.setRenderTarget(null);r.render(pp,pc);
 }
 function loop(now){if(disposed)return;raf=requestAnimationFrame(loop);if(window.OffsetBridge?.active===false||capturing)return;controls.update();if(dirty&&now-lastDraw>33){dirty=false;lastDraw=now;draw();}}
 $('capture').onclick=async()=>{if(disposed)return;const b=$('capture');b.disabled=true;capturing=true;$('status').textContent='Rendering full-resolution PNG…';await new Promise(resolve=>requestAnimationFrame(resolve));const old=r.getSize(new T.Vector2()),dpr=r.getPixelRatio(),ratio=+$('aspect').value,cap=Math.min(+$('size').value,r.capabilities.maxTextureSize,Math.max(1024,r.capabilities.maxRenderbufferSize||4096));const w=Math.round(ratio>=1?cap:cap*ratio),h=Math.round(ratio>=1?cap/ratio:cap);try{
  r.setPixelRatio(1);r.setSize(w,h,false);camera.aspect=w/h;updateProjection();r.shadowMap.needsUpdate=true;draw();
  const blob=await new Promise(resolve=>r.domElement.toBlob(resolve,'image/png'));if(!blob)throw Error('PNG capture failed.');
  const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='Offset-'+a.name.replace(/\s+/g,'-')+'-'+w+'x'+h+'.png';link.textContent='Download '+w+' × '+h+' PNG';link.style.color='#ffad70';link.style.display='block';$('status').replaceChildren(document.createTextNode('Rendered '+w+' × '+h+' PNG. '),link);link.click();setTimeout(()=>URL.revokeObjectURL(url),180000);
 }catch(e){$('status').textContent=e.message;}finally{r.setPixelRatio(dpr);r.setSize(old.x,old.y,false);camera.aspect=old.x/old.y;updateProjection();b.disabled=false;capturing=false;dirty=true;}};
 $('reset').onclick=()=>{$('look').value='Softbox';$('aspect').value='1.5';$('azimuth').value=0;$('vignette').value=.11;$('aperture').value=5.6;$('dof').checked=true;resize();applyLook('Softbox');shot('Hero');};
 if(a.getContextNote?.()){const note=document.createElement('p');note.className='phdesc';note.textContent=a.getContextNote();$('context')?.closest('label')?.after(note);}
 const onKey=e=>{if(e.key==='Escape'){e.preventDefault();close()}};window.addEventListener('keydown',onKey);
 openState.close=()=>{disposed=true;cancelAnimationFrame(raf);clearTimeout(envTimer);window.removeEventListener('keydown',onKey);ro.disconnect();controls.dispose();envTarget?.dispose();envgen.dispose();mirrorRT.dispose();rt.dispose();rt.depthTexture?.dispose();post.dispose();quad.geometry.dispose();floorGeo.dispose();floorMaterial.dispose();disposeMats(subject);disposeMats(context);lights[0].shadow.map?.dispose();r.dispose();r.forceContextLoss?.();ui.remove();a.onExit?.();a.onClose?.();};
 $('close').onclick=close;resize();applyLook('Softbox');panelEnv();shot('Hero');$('status').textContent=postOK?'Ready · depth-aware lens and PBR studio.':'Ready · basic rendering on this GPU; depth effects unavailable.';
 raf=requestAnimationFrame(loop);
}
function close(){const s=openState;openState=null;try{s?.close();}catch(e){console.warn(e)}}
window.OffsetPhoto={register,get active(){return!!openState},close};
})();
