/* Local-only GLB catalog. Sources never uploaded; original attribution retained.
   The catalog understands these static Sketchfab GLBs and their display-arrangement nodes.
   Geometry is fitted in wheel-local millimeters, not to the presentation rotation. */
window.OffsetLocalAssets=(()=>{
 const definitions=[
 ['tire','falken_azenis_rt615k_tire','Falken Azenis RT615K+','225/45 R17'],
 ['tire','federal_595rs-rr_tire','Federal 595RS-RR','215/45 R17'],
 ['tire','gt_radial_champiro_sx2_rs_tire','GT Radial Champiro SX2 RS','245/40 R18'],
 ['tire','kenda_vezda_uhp_max_kr20a_tire','Kenda Vezda KR20A','245/40 R20'],
 ['tire','kumho_ecsta_v730_tire','Kumho Ecsta V730','205/55 R16'],
 ['tire','nexen_nfera_sur4g_tire',"Nexen N’Fera SUR4G",'275/40 R20'],
 ['tire','nitto_nt555_g2_tire','Nitto NT555 G2','225/45 R17'],
 ['tire','toyo_proxes_r888r','Toyo Proxes R888R'],
 ['lug','bulge_acorn_lug_nut','Bulge acorn'],
 ['lug','extended_thread_acorn_lug_nut','Extended thread acorn'],
 ['lug','inner_hex_tuner_lug_nut','Inner hex tuner',null,'nut-only'],
 ['lug','mcgard_spline_drive_lug_nut','McGard Spline Drive',null,'nut-only'],
 ['lug','muteki_sr48_lug_nut','Muteki SR48'],
 ['lug','open_end_acorn_lug_nut','Open-end acorn'],
 ['lug','project_kics_r40_iconix_lug_nut','Project Kics R40 Iconix'],
 ['lug','rays_17_hex_racing_lug_nut','RAYS 17 Hex Racing L48',null,'l48'],
 ['lug','rays_dura-nut_l42_lug_nut','RAYS Dura-Nut L42'],
 ['lug','six-spline_tuner_lug_nut','Six-spline tuner',null,'nut-only'],
 ['lug','spike_lug_nut','Spike'],
 ['lug','standard_acorn_lug_nut','Standard acorn'],
 ['valve','bmw_rdci_tire_pressure_sensor','BMW RDCi TPMS'],
 ['valve','bmw_valve_stem_for_pressure_sensors','BMW sensor stem 43 mm',null,'43-mm'],
 ['valve','chrome_sleeve_snap-in_valve_stem','Chrome sleeve TR413C',null,'tr413c'],
 ['valve','metal_clamp-in_valve_stem','Metal clamp-in TR416',null,'tr416'],
 ['valve','moto-d_90_degree_valve_stem','Moto-D 90°'],
 ['valve','rays_air_valve','RAYS air valve'],
 ['valve','rubber_snap-in_valve_stem','Rubber snap-in TR413',null,'tr413'],
 ['valve','schrader_ez-sensor_33500_tire_pressure_sensor','Schrader EZ-sensor 33500'],
 ['valve','tr600hp_high_pressure_valve_stem','TR600HP high pressure'],
 ['cap','valve_caps','Aluminum valve cap',null,'aluminum']
 ].map(([kind,id,label,size,variant])=>({kind,id,label,size,variant}));
 const table=new Map(definitions.map(x=>[x.id,x]));
 function catalogId(name){
  const id=name.replace(/\.glb$/i,'').replace(/\s*\(\d+\)$/,'').toLowerCase();
  return /^toyo_proxes_r888r(?:_8k_texture_pbr_workflow)?$/.test(id)?'toyo_proxes_r888r':id;
 }
 const decoderURL=new URL('./draco/',document.currentScript.src);
 let decoderPromise;
 function draco(){
  if(!decoderPromise)decoderPromise=new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src=new URL('draco_wasm_wrapper.js',decoderURL);
   script.onerror=()=>reject(Error('Unable to load local Draco decoder'));
   script.onload=()=>window.DracoDecoderModule({locateFile:file=>new URL(file.endsWith('.wasm')?'draco_decoder.wasm':file,decoderURL).href,onModuleLoaded:resolve,onAbort:reject});
   document.head.appendChild(script);
  }).catch(e=>{decoderPromise=null;throw e});
  return decoderPromise;
 }
 const defaults={tireModel:'',lugModel:'',valveModel:'',valveCapModel:''};
 const maxFile=48*1024*1024, maxArchive=128*1024*1024;
 function parseGLB(buffer){
  const dv=new DataView(buffer);
  if(buffer.byteLength<28||dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2||dv.getUint32(8,true)!==buffer.byteLength)throw Error('Invalid GLB container');
  const n=dv.getUint32(12,true);if(n>buffer.byteLength-28||dv.getUint32(16,true)!==0x4e4f534a||dv.getUint32(24+n,true)!==0x004e4942)throw Error('GLB needs its embedded JSON and BIN');
  const j=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,n)));
  if(j.buffers?.length!==1||j.buffers[0].uri||j.images?.some(x=>x.uri)||j.extensionsRequired?.some(x=>!['KHR_draco_mesh_compression','EXT_texture_webp'].includes(x)))throw Error('Only self-contained static GLBs are supported here');
  return {j,bin:28+n,buffer};
 }
 async function zipEntries(file){
  if(file.size>maxArchive)throw Error('Archive exceeds 128 MiB');
  const b=await file.arrayBuffer(),v=new DataView(b);let e=b.byteLength-22;
  for(;e>=Math.max(0,b.byteLength-65557);e--)if(v.getUint32(e,true)===0x06054b50)break;
  if(e<0||v.getUint32(e,true)!==0x06054b50)throw Error('Invalid ZIP');
  let p=v.getUint32(e+16,true), count=v.getUint16(e+10,true), total=0,out=[];
  if(count>200)throw Error('Too many archive members');
  for(let i=0;i<count;i++){
   if(v.getUint32(p,true)!==0x02014b50)throw Error('Invalid ZIP directory');
   const method=v.getUint16(p+10,true),size=v.getUint32(p+20,true),raw=v.getUint32(p+24,true),nl=v.getUint16(p+28,true),xl=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),off=v.getUint32(p+42,true);
   const name=new TextDecoder().decode(new Uint8Array(b,p+46,nl)).split(/[\\/]/).pop();
   p+=46+nl+xl+cl;
   if(!name.toLowerCase().endsWith('.glb')||!table.has(catalogId(name)))continue;
   total+=raw;if(raw>maxFile||total>maxArchive)throw Error('Unpacked models exceed safe import budget');
   if(v.getUint32(off,true)!==0x04034b50)throw Error('Invalid ZIP member');
   const start=off+30+v.getUint16(off+26,true)+v.getUint16(off+28,true);
   let data=b.slice(start,start+size);
   if(method===8){
    const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const reader=stream.getReader(),chunks=[];let len=0;
    while(true){const {done,value}=await reader.read();if(done)break;len+=value.byteLength;if(len>raw){await reader.cancel();throw Error('Invalid ZIP expanded size')}chunks.push(value)}
    data=await new Blob(chunks).arrayBuffer();
   }else if(method!==0)throw Error('ZIP compression not supported');
   if(data.byteLength!==raw)throw Error('Truncated ZIP member');
   out.push({id:catalogId(name),data});
  }
  return out;
 }
 function factory(T,changed){
  const {Mesh,Group,Matrix4,Vector3,Quaternion,BufferGeometry,BufferAttribute,CanvasTexture,MeshStandardMaterial,MeshPhysicalMaterial,SRGBColorSpace,NoColorSpace,RepeatWrapping}=T;
  const available=new Set(), records=new Map(), cache=new Map(), pending=new Map(),errors=new Map();
  let db=null, ready=false, progress='';
  const notify=()=>changed?.();
  const open=new Promise((resolve,reject)=>{
   const r=indexedDB.open('offset-local-wheel-assets-v1',1);
   r.onupgradeneeded=()=>r.result.createObjectStore('models');
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  }).then(async x=>{db=x;const keys=await request('readonly',s=>s.getAllKeys());keys.forEach(k=>available.add(k));ready=true;notify()}).catch(e=>{ready=true;progress='Browser storage unavailable; imports stay in this session';notify()});
  function request(mode,op){return new Promise((resolve,reject)=>{const tx=db.transaction('models',mode),r=op(tx.objectStore('models'));tx.oncomplete=()=>resolve(r.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}
  async function importFiles(files){
   await open;let count=0,failed=[];
   for(const file of files){
    progress='Reading '+file.name+'…';notify();
    try{
     const id=catalogId(file.name);
     const entries=file.name.toLowerCase().endsWith('.zip')?await zipEntries(file):(table.has(id)&&file.size<=maxFile?[{id,data:await file.arrayBuffer()}]:[]);
     if(!entries.length)throw Error('No recognized catalog GLBs');
     for(const {id,data} of entries){
      parseGLB(data);
      if(db)try{await request('readwrite',s=>s.put(data,id))}catch{records.set(id,data)}
      else records.set(id,data);
      available.add(id);evict(id);errors.delete(id);count++;
     }
    }catch(e){failed.push(file.name+': '+e.message)}
   }
   progress=count+' model'+(count===1?'':'s')+' imported locally'+(failed.length?' · '+failed.join('; '):'');notify();
   return count;
  }
  function attr(glb,i){
   const a=glb.j.accessors[i], v=glb.j.bufferViews[a.bufferView], n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type], C={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
   if(!n||!C||a.sparse||v.buffer!==0||a.count>3e6)throw Error('Unsupported accessor');
   const size=C.BYTES_PER_ELEMENT, offset=glb.bin+(v.byteOffset||0)+(a.byteOffset||0),stride=v.byteStride||n*size;
   if(offset<glb.bin||offset+(a.count-1)*stride+n*size>glb.buffer.byteLength)throw Error('Accessor out of bounds');
   let out=new C(a.count*n),src=new Uint8Array(glb.buffer),dst=new Uint8Array(out.buffer);
   for(let k=0;k<a.count;k++)dst.set(src.subarray(offset+k*stride,offset+k*stride+n*size),k*n*size);
   return new BufferAttribute(out,n,!!a.normalized);
  }
  function matrix(n){return n.matrix?new Matrix4().fromArray(n.matrix):new Matrix4().compose(new Vector3(...(n.translation||[0,0,0])),new Quaternion(...(n.rotation||[0,0,0,1])),new Vector3(...(n.scale||[1,1,1])))}
  async function decode(id,data){
   const def=table.get(id),glb=parseGLB(data),j=glb.j,parts=[],textureCache=new Map(),materialCache=new Map();
   async function texture(ref,srgb){
    if(!ref)return null;
    const key=ref.index+':'+(ref.texCoord||0)+':'+srgb;
    if(!textureCache.has(key))textureCache.set(key,(async()=>{
     const t=j.textures[ref.index],im=j.images[t.extensions?.EXT_texture_webp?.source??t.source],view=j.bufferViews[im.bufferView];
     const bytes=data.slice(glb.bin+(view.byteOffset||0),glb.bin+(view.byteOffset||0)+view.byteLength);
     const url=URL.createObjectURL(new Blob([bytes],{type:im.mimeType}));
     try{
      const img=new Image();img.src=url;await img.decode();
      // Canvas-backed maps retain pixels during GLB export.
      const c=document.createElement('canvas'),factor=Math.min(1,2048/Math.max(img.width,img.height));c.width=Math.max(1,Math.round(img.width*factor));c.height=Math.max(1,Math.round(img.height*factor));c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      const tex=new CanvasTexture(c);tex.flipY=false;tex.colorSpace=srgb?SRGBColorSpace:NoColorSpace;tex.channel=ref.texCoord||0;tex.anisotropy=8;tex.wrapS=tex.wrapT=RepeatWrapping;tex.needsUpdate=true;return tex;
     }finally{URL.revokeObjectURL(url)}
    })());return textureCache.get(key);
   }
   async function material(i,col){
    const key=i+':'+col;
    if(!materialCache.has(key))materialCache.set(key,(async()=>{
     const m=j.materials[i]||{},p=m.pbrMetallicRoughness||{},f=p.baseColorFactor||[1,1,1,1];
     const spec=m.extensions?.KHR_materials_specular, C=spec?MeshPhysicalMaterial:MeshStandardMaterial;
     const mat=new C({name:def.kind==='tire'?(/sidewall/i.test(m.name||'')?'Tire sidewall rubber':'Tire tread rubber'):(m.name||def.label),roughness:p.roughnessFactor??1,metalness:def.kind==='tire'?0:p.metallicFactor??1,vertexColors:col});
     mat.color.setRGB(...f.slice(0,3));if(m.doubleSided)mat.side=2;if(m.alphaMode==='BLEND'){mat.transparent=true;mat.opacity=f[3]??1;}else if(m.alphaMode==='MASK')mat.alphaTest=m.alphaCutoff??.5;mat.map=await texture(p.baseColorTexture,true);mat.normalMap=await texture(m.normalTexture,false);
     if(spec){mat.specularIntensity=spec.specularFactor??1;mat.specularIntensityMap=await texture(spec.specularTexture,false);mat.specularColor.setRGB(...(spec.specularColorFactor||[1,1,1]));mat.specularColorMap=await texture(spec.specularColorTexture,true)}
     mat.roughnessMap=mat.metalnessMap=await texture(p.metallicRoughnessTexture,false);if(m.normalTexture?.scale!=null)mat.normalScale.setScalar(m.normalTexture.scale);
     mat.userData={sourceMaterial:m.name||'',sourceAsset:def.label};return mat;
    })());return materialCache.get(key);
   }
   const proxes=id==='toyo_proxes_r888r';
   const rootIndex=proxes?j.scenes[j.scene??0].nodes[0]:3,root=j.nodes[rootIndex];if(!root?.children?.length)throw Error('Missing catalog model root');
   let start=rootIndex;
   if(def.kind!=='tire'){
    start=def.variant?root.children.find(i=>j.nodes[i].name.toLowerCase().includes(def.variant)):root.children[0];
    if(start==null)throw Error('Missing catalog hardware variant');
    if(def.kind==='cap'){
     const scan=i=>j.nodes[i].name?.startsWith('cap_')?i:(j.nodes[i].children||[]).map(scan).find(x=>x!=null);
     start=scan(start);if(start==null)throw Error('Missing cap geometry');
    }
   }
   async function walk(i,parent,ignore=false,name=''){
    const n=j.nodes[i],world=ignore?parent:parent.clone().multiply(matrix(n)),label=n.name||name;
    // Shipping/display stickers are not molded rubber or tread.
    if(proxes&&/sticker/i.test(label))return;
    if(n.mesh!=null)for(const p of j.meshes[n.mesh].primitives){
     if(p.mode!=null&&p.mode!==4)throw Error('Non-triangle primitive');
     const g=new BufferGeometry(),names={POSITION:'position',NORMAL:'normal',TANGENT:'tangent',TEXCOORD_0:'uv',TEXCOORD_1:'uv1',COLOR_0:'color'};
     const ext=p.extensions?.KHR_draco_mesh_compression;
     if(ext){
      const D=await draco(),dec=new D.Decoder(),dm=new D.Mesh(),v=j.bufferViews[ext.bufferView],bytes=new Int8Array(data,glb.bin+(v.byteOffset||0),v.byteLength);
      try{
       const result=dec.DecodeArrayToMesh(bytes,bytes.length,dm);
       if(!result.ok()||!dm.ptr||dm.num_points()>3e6||dm.num_faces()>3e6)throw Error('Invalid compressed triangles');
       for(const [src,dst] of Object.entries(names)){
        if(p.attributes[src]==null)continue;
        if(ext.attributes[src]==null){g.setAttribute(dst,attr(glb,p.attributes[src]));continue}
        const a=dec.GetAttributeByUniqueId(dm,ext.attributes[src]),count=dm.num_points(),size=a.num_components(),tmp=new D.DracoFloat32Array();
        try{if(!dec.GetAttributeFloatForAllPoints(dm,a,tmp))throw Error('Invalid compressed attribute');const arr=new Float32Array(count*size);for(let k=0;k<arr.length;k++)arr[k]=tmp.GetValue(k);g.setAttribute(dst,new BufferAttribute(arr,size))}finally{D.destroy(tmp)}
       }
       const count=dm.num_faces()*3,ptr=D._malloc(count*4);
       try{if(!dec.GetTrianglesUInt32Array(dm,count*4,ptr))throw Error('Invalid compressed index');g.setIndex(new BufferAttribute(new Uint32Array(D.HEAPF32.buffer,ptr,count).slice(),1))}finally{D._free(ptr)}
      }finally{D.destroy(dm);D.destroy(dec)}
     }else{
      for(const [src,dst] of Object.entries(names))if(p.attributes[src]!=null)g.setAttribute(dst,attr(glb,p.attributes[src]));
      if(p.indices!=null)g.setIndex(attr(glb,p.indices));
     }
     if(!g.attributes.normal)g.computeVertexNormals();
     g.applyMatrix4(world);g.computeBoundingBox();const mat=await material(p.material,!!g.attributes.color);
     parts.push({g,mat,name:label});
    }
    for(const k of n.children||[])await walk(k,world,false,label);
   }
   // Single source models carry their physical scene scale on the first child.
   // Variant wrapper translations only arrange multiple products side-by-side.
   const keepRootScale=def.kind!=='tire'&&!def.variant&&def.kind!=='cap';
   let initial=new Matrix4();
   if(keepRootScale)initial=matrix(j.nodes[start]);
   if(def.kind==='cap'){
    // The selected cap is inside a millimeter CAD assembly; geometry itself is mm.
    initial.makeScale(.001,.001,.001);
   }
   await walk(start,initial,!proxes);
   if(!parts.length)throw Error('No model triangles');
   if(proxes){
    // Source is centimeters, with wheel axle on X. Center from the actual
    // carcass, not its scene origin or decorative balance marks.
    const core=parts.filter(p=>/sidewall|treads_outer|inner/i.test(p.name)),lo=new Vector3(Infinity,Infinity,Infinity),hi=new Vector3(-Infinity,-Infinity,-Infinity);
    for(const p of core){lo.min(p.g.boundingBox.min);hi.max(p.g.boundingBox.max)}
    const center=lo.clone().add(hi).multiplyScalar(.5);
    center.x=(Math.min(...parts.map(p=>p.g.boundingBox.min.x))+Math.max(...parts.map(p=>p.g.boundingBox.max.x)))/2;
    const axis=new Matrix4().set(0,.01,0,0,0,0,.01,0,.01,0,0,0,0,0,0,1);
    for(const {g} of parts){g.translate(-center.x,-center.y,-center.z);g.applyMatrix4(axis);g.computeBoundingBox()}
   }
   const bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
   let rMin=Infinity,rMax=0,beadZ=0;
   if(def.kind==='tire'){
    for(const {g} of parts){const p=g.attributes.position;for(let k=0;k<p.count;k++){const r=Math.hypot(p.getX(k),p.getY(k));rMin=Math.min(rMin,r);rMax=Math.max(rMax,r)}}
    for(const {g} of parts){const p=g.attributes.position;for(let k=0;k<p.count;k++)if(Math.hypot(p.getX(k),p.getY(k))<=rMin+.0004)beadZ=Math.max(beadZ,Math.abs(p.getZ(k)))}
   }
   for(const {g} of parts){const box=g.boundingBox;for(let k=0;k<3;k++){bounds.min[k]=Math.min(bounds.min[k],box.min.getComponent(k));bounds.max[k]=Math.max(bounds.max[k],box.max.getComponent(k))}}
   if(def.kind==='tire'&&!(rMin>.1&&rMax>rMin+.02&&beadZ>.04))throw Error('Unrecognized tire axis or bead');
   return {def,parts,bounds,rMin,rMax,beadZ,source:j.asset.extras||{}};
  }
  function evict(id){
   const model=cache.get(id);if(!model)return;cache.delete(id);
   const textures=new Set();for(const {g,mat} of model.parts){g.dispose();for(const key of ['map','normalMap','roughnessMap','metalnessMap','specularIntensityMap','specularColorMap'])if(mat[key])textures.add(mat[key]);mat.dispose()}
   for(const t of textures)t.dispose();
  }
  function retain(id,model){
   cache.set(id,model);
   const family=model.def.kind, max=family==='tire'?2:family==='lug'?4:family==='valve'?3:1;
   const entries=[...cache].filter(([k,v])=>v.def.kind===family&&k!==id);
   while(entries.length>=max)evict(entries.shift()[0]);
  }
  async function ensure(id){
   if(!id)return null;await open;
   if(cache.has(id))return cache.get(id);
   if(!available.has(id))throw Error('Import '+(table.get(id)?.label||id)+' first');
   if(!pending.has(id))pending.set(id,(async()=>{
    try{const data=records.get(id)||(db&&await request('readonly',s=>s.get(id)));const model=await decode(id,data);retain(id,model);errors.delete(id);return model}
    catch(e){errors.set(id,e.message);throw e}
    finally{pending.delete(id);notify()}
   })());
   return pending.get(id);
  }
  function get(id){if(!id)return null;if(cache.has(id))return cache.get(id);if(available.has(id)&&!errors.has(id)&&!pending.has(id))ensure(id).catch(()=>{});return null}
  function status(id){return !id?'':errors.get(id)||(!available.has(id)?'Import this GLB or its ZIP to load it.':pending.has(id)?'Loading original geometry…':cache.has(id)?'Original model · '+(table.get(id)?.size||'local geometry'):'Ready to load')}
  function group(model){const out=new Group();out.name=model.def.label;out.userData={sourceAsset:model.source,localAsset:model.def.id};return out}
  function mesh(part,g,mat){const m=new Mesh(g,mat);m.name=part.mat.name;m.castShadow=m.receiveShadow=true;return m}
  function tire(id,s,d,fit,wire){
   const model=get(id);if(!model)return null;
   const out=group(model),bead=d.R-.8,half=d.W/2-1,wide=fit.section/2,sourceWide=Math.max(Math.abs(model.bounds.min[2]),Math.abs(model.bounds.max[2]));
   const sr=(fit.outer-bead)/(model.rMax-model.rMin),innerZ=half/model.beadZ,outerZ=(wide-half)/Math.max(.001,sourceWide-model.beadZ);
   for(const part of model.parts){
    const g=part.g.clone(),p=g.attributes.position,n=g.attributes.normal,t=g.attributes.tangent;
    for(let k=0;k<p.count;k++){
     const x=p.getX(k),y=p.getY(k),z=p.getZ(k),r=Math.hypot(x,y),cx=x/r,cy=y/r,rr=bead+(r-model.rMin)*sr,az=Math.abs(z),sz=az<=model.beadZ?innerZ:outerZ,zz=Math.sign(z)*(az<=model.beadZ?az*innerZ:half+(az-model.beadZ)*outerZ),st=rr/r;
     p.setXYZ(k,cx*rr,cy*rr,zz);
     // Analytic normal and tangent transform for the radial/axial fit Jacobian.
     if(n){let a=n.getX(k)*cx+n.getY(k)*cy,b=-n.getX(k)*cy+n.getY(k)*cx,c=n.getZ(k);a/=sr;b/=st;c/=sz;let len=Math.hypot(a,b,c)||1;n.setXYZ(k,(a*cx-b*cy)/len,(a*cy+b*cx)/len,c/len)}
     if(t){let a=(t.getX(k)*cx+t.getY(k)*cy)*sr,b=(-t.getX(k)*cy+t.getY(k)*cx)*st,c=t.getZ(k)*sz,len=Math.hypot(a,b,c)||1;t.setXYZW(k,(a*cx-b*cy)/len,(a*cy+b*cx)/len,c/len,t.getW(k))}
    }
    g.computeBoundingBox();g.computeBoundingSphere();
    const mat=part.mat.clone();mat.roughness=Math.max(.35,Math.min(1,part.mat.roughness+(s.tireRubber-.82)*.5));mat.wireframe=wire;const m=mesh(part,g,mat);m.userData.role='tire';out.add(m);
   }
   out.userData.component='tire';return out;
  }
  function hardware(id,kind,d,s,wire){
   const model=get(id);if(!model)return null;
   const out=group(model),b=model.bounds;
   let radius=0;for(const {g} of model.parts){const p=g.attributes.position;for(let k=0;k<p.count;k++)radius=Math.max(radius,Math.hypot(p.getX(k),p.getY(k)))}
   const zmin=b.min[2],zmax=b.max[2],height=zmax-zmin;
   const factor=kind==='lug'?Math.min(d.headR,d.well-.8)/radius:1000;
   const zScale=kind==='lug'?factor:1000;
   out.userData.fittedHeightMm=height*zScale;
   for(const part of model.parts){
    const g=part.g.clone();g.scale(factor,factor,zScale);
    if(kind==='lug')g.translate(0,0,-zmin*zScale);
    const mat=part.mat.clone();mat.wireframe=wire;out.add(mesh(part,g,mat));
   }
   return out;
  }
  function attribution(id){return cache.get(id)?.source||null}
  return {definitions,defaults,available,importFiles,open,ensure,get,status,tire,hardware,attribution,progress:()=>progress};
 }
 return {factory,definitions,defaults};
})();
