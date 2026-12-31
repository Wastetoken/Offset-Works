/* Offset Works diagnostic inspector. Reads existing reports and the actual
   current scene; no geometry is changed, uploaded, or manufactured-certified. */
const elem=(tag,content,cls)=>{const e=document.createElement(tag);if(content!=null)e.textContent=content;if(cls)e.className=cls;return e};
const byId=id=>document.getElementById(id);
const nowText=id=>byId(id)?.textContent?.trim()||'';
const issue=(severity,part,problem,action='',location='',focus)=>({severity,part,problem,action,location,focus});
const sev={error:'Error',warning:'Warning',unchecked:'Not checked',note:'Note',ok:'Passed'};
const fmt=n=>Number.isFinite(n)?n.toLocaleString(undefined,{maximumFractionDigits:4}):String(n);
function wheelNotes(){
 const w=window.__offsetWorks,issues=[];
 if(window.__offsetWheelBuildError)issues.push(issue('error','Wheel geometry build',window.__offsetWheelBuildError,'Undo the last edit or reduce the setting that caused the error. Rebuild and rescan.'));
 if(!w){issues.push(issue('unchecked','Wheel model','Geometry engine is not ready yet.'));return issues}
 for(const note of w.checks()){
  const part=/bolt|fastener/i.test(note)?'Perimeter bolt assembly':/lug|pocket|seat|relief|recess|bore/i.test(note)?'Center hub / lug pockets':/rim band|lettering/i.test(note)?'Outer rim band':/outer depth|offset|bead flange/i.test(note)?'Rim / barrel fitment':'Wheel face';
  issues.push(issue('warning',part,note,'Adjust the corresponding dimension in the design controls and rescan.'));
 }
 if(!w.checks().length)issues.push(issue('ok','Wheel design clearances','No dimension warnings in the built-in clearance checks.','These are geometric preview checks, not a load or safety certification.'));
 const reconciled=w.startupFitCorrections?.()||[];
 for(const c of reconciled)issues.push(issue('note','Restored wheel · '+c.key,fmt(c.requested)+' → '+fmt(c.built)+' mm. The old recipe requested a value different from the already-generated geometry. The actual fitted dimension is now shown in the controls.','The model geometry and primary vehicle fitment were preserved; the previous recipe is backed up.'));
 return issues;
}
function bodyNotes(){
 const body=window.__bodylab,issues=[];
 if(!body){return [issue('unchecked','Body kit','Host scan has not completed.')]}
 const ca=body.scan(),parts=body.parts()||[],get=id=>parts.find(p=>p.id===id);
 const label=p=>p?.name||p?.id;
 const box=p=>p?.box?'Vehicle-local box (m): '+[p.box.min.toArray(),p.box.max.toArray()].map(v=>'('+v.map(fmt).join(', ')+')').join(' → '):'';
 const focus=(p,extra={})=>()=>body.diagnosticFocus?.({scan:ca,partId:p?.id,partRef:p?.group,label:p?.name,...extra});
 if(!ca||!parts.length)return [issue('unchecked','Body kit','No generated kit or host scan available.','Load a host vehicle and generate a kit.')];
 for(const x of ca.generationSkipped||[]){
  const id=String(x.id||'');
  const p=get(id)||get(id.replace(/_(?:Seat|Wheelhouse|Terminal_(?:leading|trailing))$/,''));
  const seat=/_Seat$/.test(id)?(ca.seats||[]).find(q=>q.id===p?.id):null;
  let points=[],segments=[],detail='';
  if(seat){
   points=(seat.issuePoints||[]).map(q=>Array.isArray(q)?q:q.point).filter(q=>Array.isArray(q)&&q.length===3&&q.every(Number.isFinite));
   if(points.length)detail='Recorded failing contact samples ('+points.length+')';
   else if(seat.ends?.length>=7&&seat.ends.slice(1,7).every(Number.isFinite)){
    const a=seat.ends.slice(1,4),b=seat.ends.slice(4,7);segments=[[a,b]];
    points=[a.map((v,k)=>(v+b[k])*.5)];detail='Worst measured contact segment';
   }
  }
  // Newer generation notes can report measured points natively.
  if(!seat&&x.issuePoints?.length){points=x.issuePoints.map(q=>Array.isArray(q)?q:q.point).filter(q=>Array.isArray(q)&&q.length===3&&q.every(Number.isFinite));detail='Recorded fit samples';}
  const known=!!p||!!body.inspectArea?.(id);
  const locate=known?focus(p,{id,kind:seat?'seat':p?'part':'region',points,segments,detail,label:x.name||label(p)||id}):undefined;
  const note=points.length?(detail+' · red marker in viewport'):p?'Part located; exact failing point not recorded.':known?'Part not generated; view its intended mounting region.':'No generated part or reliable inspection region recorded.';
  issues.push({...issue('warning',x.name||label(p)||id||'Unnamed panel',x.reason||'Generator flagged fit or support.',p?'Review this panel contour, width and scan landmarks.':'Review the relevant panel family and its scan outline.',[box(p),note].filter(Boolean).join(' · '),locate),focusText:p?'Show part':'Show area'});
 }
 for(const id of ca.shellFit?.unchecked||[]){
  const p=get(id);
  issues.push(issue('unchecked',label(p)||id,'Solid shell contact/intersection check was not completed for this part.','Review overlapping shells manually. This is not a verified clearance pass.',box(p),p?focus(p,{id,kind:'part'}):undefined));
 }
 if(!ca.shellFit)issues.push(issue('unchecked','Shell fit','Solid fitting has not been reported for this build.'));
 for(const p of parts)if(p.coverage<65)issues.push(issue('warning',label(p)||'Unnamed panel',fmt(p.coverage)+'% sampled perimeter support; below the 65% review threshold.','Review the panel outline, host seam and mount. Support coverage is not proof of collision-free fit.',box(p),focus(p,{id:p.id,kind:'part'})));
 if(!issues.length)issues.push(issue('ok','Generated fit checks','No low-support, skipped generation, or unchecked-shell warnings in this build.','Sampled/per-part check only; does not certify clearance or fabrication.'));
 if(/failed/i.test(nowText('status')))issues.unshift(issue('error','Body generation',nowText('toast')||nowText('status'),'Review the current controls and regenerate.'));
 return issues;
}
function windNotes(){
 const active=byId('showB')?.classList.contains('active')?'B':'A',name=nowText('name'+active),status=nowText('status'),solver=nowText('resultInfo');
 const issues=[];
 if(!name||name==='Not loaded')issues.push(issue('unchecked','Configuration '+active,'No model loaded.','Import a GLB and confirm alignment.'));
 else issues.push(issue('note','Configuration '+active+' · '+name,'Current import/solver status: '+status,'Run a solve only after inspecting mesh geometry and alignment.'));
 if(/error|fail|exceeds|invalid|not contain|empty/i.test(status))issues.push(issue('error','Import / solver',status,'Correct the reported geometry or grid issue and retry.'));
 if(solver&&/UNSETTLED|withheld|not solved|no computed|no calculated|failed|unreliable/i.test(solver))issues.push(issue(/UNSETTLED|withheld|failed|unreliable/i.test(solver)?'warning':'unchecked','Flow sampling / force indices',solver,'Check convergence and mass balance. Numerical flow results are not mesh-topology validation or certified CFD.'));
 else if(solver)issues.push(issue('note','Latest flow results',solver));
 return issues;
}
const sleep=()=>new Promise(r=>setTimeout(r,0));
function meshLabel(mesh,partmap){
 let o=mesh;while(o){const p=partmap?.get(o);if(p)return p.name+' / '+(mesh.name||'mesh');o=o.parent}
 const names=[];for(o=mesh;o&&names.length<4;o=o.parent){if(o.name)names.unshift(o.name)}return names.join(' / ')||'Unnamed mesh #'+mesh.id;
}
function getPoint(p,id){return [p.getX(id),p.getY(id),p.getZ(id)]}
function location(T,m,p,id,kind,number,units){
 const prefix=kind+' '+number+(id!=null?' · first vertex '+id:'');
 if(id==null||id<0||id>=p.count)return prefix;
 const v=getPoint(p,id);if(!v.every(Number.isFinite))return prefix+' (non-finite '+v.join(', ')+')';
 try{const point=new T.Vector3(...v).applyMatrix4(m.matrixWorld);return prefix+' · preview ('+point.toArray().map(fmt).join(', ')+') '+units}catch{return prefix+' · mesh-local ('+v.map(fmt).join(', ')+')'}
}
async function checkMesh(m,T,part,units,budget,signal){
 const g=m.geometry,p=g?.attributes?.position,index=g?.index,normal=g?.attributes?.normal,issues=[];
 const body=window.__bodylab;
 const makeFocus=(ids=[],detail='',connect=false)=>{
  if(!body?.diagnosticFocus)return undefined;
  let o=m;while(o&&!o.userData?.partId)o=o.parent;
  const partId=o?.userData?.partId,scan=body.scan(),partRef=o;
  const verts=ids.filter(i=>Number.isInteger(i)&&i>=0&&i<p?.count).map(i=>getPoint(p,i)).filter(v=>v.every(Number.isFinite));
  const points=verts.length?[verts.reduce((a,v)=>a.map((x,k)=>x+v[k]),[0,0,0]).map(x=>x/verts.length)]:[];
  const segments=connect&&verts.length>1?[verts.length>2?[...verts,verts[0]]:verts]:[];
  return ()=>body.diagnosticFocus({scan,partId,partRef,mesh:m,geometry:g,local:true,points,segments,label:part,kind:'mesh',detail:points.length?detail:''});
 };
 const located=(x,ids=[],detail='',connect=false)=>({...x,focus:makeFocus(ids,detail,connect),focusText:'Show part'});
 if(!p||!p.count)return {issues:[issue('note',part,'Empty geometry: no POSITION vertices. This mesh contributes no rendered triangles.','Delete only if it is an unintended empty object.')],tri:0,verts:0};
 if(p.itemSize!==3)return {issues:[issue('error',part,'POSITION attribute is not three-component.','Repair or re-export this mesh.')],tri:0,verts:p.count};
 const count=index?.count??p.count,tri=Math.floor(count/3);
 if(count%3)issues.push(issue('error',part,'Triangle index/vertex count '+count+' is not divisible by 3.','Re-triangulate this part before export.'));
 if(!tri){issues.push(issue('note',part,'Empty face list: mesh contributes zero triangles.','This may be an intentional material placeholder; remove only if unintended.'));return {issues,tri,verts:p.count};}
 if(!normal||normal.count!==p.count)issues.push(issue('warning',part,'NORMAL attribute is absent or does not match POSITION count.','Recalculate normals in the source modeling tool.'));
 const canCheck=p.count<=budget.vertices&&tri<=budget.triangles;
 if(!canCheck)return {issues:[...issues,issue('unchecked',part,'Skipped detailed vertex/triangle scan: report budget reached.','Hide unrelated large meshes or split the source model and rescan.')],tri,verts:p.count,skipped:true};
 budget.vertices-=p.count;budget.triangles-=tri;
 let invalid=0,badNormal=0,firstInvalid=-1,firstBadNormal=-1,mins=[Infinity,Infinity,Infinity],maxs=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z)){if(firstInvalid<0)firstInvalid=i;invalid++}
  else {mins[0]=Math.min(mins[0],x);mins[1]=Math.min(mins[1],y);mins[2]=Math.min(mins[2],z);maxs[0]=Math.max(maxs[0],x);maxs[1]=Math.max(maxs[1],y);maxs[2]=Math.max(maxs[2],z)}
  if(normal&&i<normal.count){const nx=normal.getX(i),ny=normal.getY(i),nz=normal.getZ(i);if(!Number.isFinite(nx+ny+nz)||nx*nx+ny*ny+nz*nz<1e-16){if(firstBadNormal<0)firstBadNormal=i;badNormal++}}
  if(i&&i%65536===0){await sleep();if(signal())return null}
 }
 if(invalid)issues.push(located(issue('error',part,fmt(invalid)+' non-finite position vertices.','Fix NaN/Infinity coordinates. Re-export this named mesh.',location(T,m,p,firstInvalid,'Vertex',firstInvalid,units))));
 if(badNormal)issues.push(located(issue('warning',part,fmt(badNormal)+' invalid or zero-length normals.','Recalculate the affected mesh normals.',location(T,m,p,firstBadNormal,'Vertex',firstBadNormal,units)),[firstBadNormal],'First invalid normal vertex'));
 let badIndex=0,degenerate=0,firstIndex=-1,firstDeg=null;
 const extent=Math.max(...maxs.map((v,i)=>v-mins[i]),1e-8),ep=Math.max(1e-30,extent**4*1e-24);
 const doEdges=tri<=budget.perMeshTopology&&tri<=budget.topology&&!invalid;
 const weld=doEdges?new Uint32Array(p.count):null,positions=new Map,edges=new Map,tol=extent*1e-7;
 let wc=0,boundary=0,nonmanifold=0,flipped=0,firstBoundary=null,firstNonmanifold=null,firstFlipped=null;
 if(doEdges){
  budget.topology-=tri;
  for(let k=0;k<p.count;k++){const key=getPoint(p,k).map((v,i)=>Math.round((v-mins[i])/tol)).join(',');let id=positions.get(key);if(id===undefined){id=wc++;positions.set(key,id)}weld[k]=id;if(k&&k%65536===0){await sleep();if(signal())return null}}
 }
 function addEdge(a,b,triIndex,vertex,otherVertex){if(a===b)return;const lo=Math.min(a,b),hi=Math.max(a,b),key=lo*wc+hi,sign=a===lo?1:-1,e=edges.get(key);if(e){e.n++;e.sum+=sign}else edges.set(key,{n:1,sum:sign,tri:triIndex,vertex,otherVertex})}
 for(let t=0;t<tri;t++){
  const ia=index?index.getX(t*3):t*3,ib=index?index.getX(t*3+1):t*3+1,ic=index?index.getX(t*3+2):t*3+2;
  if(![ia,ib,ic].every(i=>Number.isInteger(i)&&i>=0&&i<p.count)){if(firstIndex<0)firstIndex=t;badIndex++}
  else{
   const a=getPoint(p,ia),b=getPoint(p,ib),c=getPoint(p,ic),u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]),cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   if(cross.every(Number.isFinite)&&cross.reduce((sum,x)=>sum+x*x,0)<=ep){degenerate++;if(!firstDeg)firstDeg=[t,ia,ib,ic]}
   else if(doEdges&&cross.every(Number.isFinite)){addEdge(weld[ia],weld[ib],t,ia,ib);addEdge(weld[ib],weld[ic],t,ib,ic);addEdge(weld[ic],weld[ia],t,ic,ia)}
  }
  if(t&&t%32768===0){await sleep();if(signal())return null}
 }
 if(badIndex)issues.push(located(issue('error',part,fmt(badIndex)+' triangles reference invalid vertex indices.','Repair index data and re-export.',location(T,m,p,null,'Triangle',firstIndex,units))));
 if(degenerate)issues.push(located(issue('warning',part,fmt(degenerate)+' zero/near-zero area triangles.','Remove collapsed triangles or correct overlapping face vertices.',location(T,m,p,firstDeg[1],'Triangle',firstDeg[0],units)),firstDeg.slice(1),'First collapsed triangle',true));
 if(doEdges){
  for(const e of edges.values()){
   if(e.n===1){boundary++;firstBoundary??=e}
   else if(e.n>2){nonmanifold++;firstNonmanifold??=e}
   else if(Math.abs(e.sum)===2){flipped++;firstFlipped??=e}
  }
  const loc=e=>location(T,m,p,e.vertex,'Triangle',e.tri,units);
  if(nonmanifold)issues.push(located(issue('warning',part,fmt(nonmanifold)+' edges shared by more than two faces (position-grid welded).','Inspect overlapping faces/duplicate solids; separate shells when intentional.',loc(firstNonmanifold)),[firstNonmanifold.vertex,firstNonmanifold.otherVertex],'First nonmanifold edge',true));
  if(flipped)issues.push(located(issue('warning',part,fmt(flipped)+' shared edges have inconsistent face winding.','Recalculate winding/orientation or remove internal overlapping faces.',loc(firstFlipped)),[firstFlipped.vertex,firstFlipped.otherVertex],'First inconsistent-winding edge',true));
  if(boundary)issues.push(located(issue('note',part,fmt(boundary)+' open boundary edges (position-grid welded).','Check if this is an intentionally open panel, tire bead, or separate surface; close only unintended holes.',loc(firstBoundary)),[firstBoundary.vertex,firstBoundary.otherVertex],'First open boundary edge',true));
 }else if(tri)issues.push(issue('unchecked',part,'Boundary/winding check skipped for this mesh (topology budget or invalid coordinates).','Vertex and triangle validity were scanned; use Deep topology scan or inspect in a source modeling tool.'));
 return {issues,tri,verts:p.count,skipped:false};
}
function style(){
 if(byId('offset-diagnostic-style'))return;
 const e=elem('style');e.id='offset-diagnostic-style';e.textContent=`
 .offset-diag-trigger{border:1px solid #a87657!important;border-radius:5px;color:#ffd1af!important;background:#322a25!important;cursor:pointer;font:600 11px system-ui!important;white-space:nowrap;padding:4px 8px!important;flex:0 0 auto!important;min-height:24px;line-height:1!important}
 #status[data-diagnostics]{cursor:pointer;text-decoration:underline;text-underline-offset:3px}
 .statusbar #status{min-width:0;flex:1 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 .statusbar #statusDetail{flex:1;max-width:52%}
 #offset-diagnostics{color:#ecf0f3;background:#171b20;border:1px solid #57616c;border-radius:12px;padding:0;max-width:min(700px,calc(100vw - 24px));width:min(700px,calc(100vw - 24px));max-height:min(80dvh,800px);box-shadow:0 16px 64px #0009;font:14px/1.5 system-ui,sans-serif;overflow:hidden}
 #offset-diagnostics::backdrop{background:#0009;backdrop-filter:blur(3px)}
 .od-head{display:flex;align-items:center;gap:10px;justify-content:space-between;padding:16px;border-bottom:1px solid #373e47;background:#1e242a}
 .od-title{font-size:17px;font-weight:800;margin:0}.od-sub{color:#afbac4;font-size:12px}
 .od-count{display:flex;gap:6px;flex-wrap:wrap;padding:12px 16px;background:#14191e}
 .od-chip{border:1px solid #49545d;border-radius:4px;padding:3px 7px;font-size:11px;font-weight:650}
 .od-body{padding:14px 16px 20px;overflow:auto;max-height:calc(min(80dvh,800px) - 155px);overscroll-behavior:contain}
 .od-section{font-size:12px;font-weight:750;letter-spacing:.5px;text-transform:uppercase;color:#c3cdd7;margin:12px 0 8px}
 .od-card{border:1px solid #38424d;border-radius:7px;background:#20262d;padding:11px;margin:8px 0;overflow-wrap:anywhere}
 .od-card h4{font-size:14px;margin:0 0 3px}.od-card p{margin:4px 0;color:#dce5eb}.od-card small{display:block;color:#a1b1c1;margin:4px 0}
 .od-badge{font-size:10px;text-transform:uppercase;font-weight:800;letter-spacing:.55px;display:block;margin-bottom:3px}
 .od-error .od-badge,.od-error.od-chip{color:#ff9b95}.od-warning .od-badge,.od-warning.od-chip{color:#ffcf83}.od-unchecked .od-badge,.od-unchecked.od-chip{color:#a7c0d5}.od-note .od-badge,.od-note.od-chip{color:#c7cdd3}.od-ok .od-badge,.od-ok.od-chip{color:#8ee2bf}
 .od-actions{display:flex;gap:6px;flex-wrap:wrap}
 #offset-diagnostics button{border:1px solid #505d69;border-radius:6px;background:#303a43;color:#f5f5f5;cursor:pointer;min-height:34px;padding:6px 10px;font:650 12px system-ui}
 #offset-diagnostics button:focus-visible,.offset-diag-trigger:focus-visible{outline:2px solid #ffad75;outline-offset:2px}
 .od-summary{font-size:12px;color:#b9c6ce;margin:6px 0}
 @media(max-width:900px){.statusbar{gap:5px!important}.statusbar #statusDetail{display:none!important}.statusbar #polyCount{max-width:34%;font-size:9px}.offset-diag-trigger{font-size:10px!important;min-height:20px!important;padding:3px 6px!important}#offset-diagnostics{max-height:88dvh;width:calc(100vw - 16px);max-width:calc(100vw - 16px)}.od-head{padding:12px}.od-body{max-height:calc(88dvh - 160px);padding:10px}.od-count{padding:8px 10px}}
 `;document.head.append(e)
}
export function register(adapter){
 style();
 const status=byId('status');if(!status||byId('offset-diagnostics'))return;
 const kind=adapter.kind,isWind=kind==='tunnel';
 const dialog=elem('dialog');dialog.id='offset-diagnostics';dialog.setAttribute('aria-labelledby','od-title');
 const head=elem('div',null,'od-head'),heading=elem('div'),title=elem('h2',adapter.name+' · Mesh & fit details','od-title');title.id='od-title';heading.append(title,elem('div','Current model snapshot · no geometry is modified','od-sub'));
 const controls=elem('div',null,'od-actions'),refresh=elem('button','Rescan'),close=elem('button','Close');refresh.type=close.type='button';controls.append(refresh,close);head.append(heading,controls);
 const counts=elem('div',null,'od-count');counts.setAttribute('aria-live','polite');const body=elem('div',null,'od-body');
 dialog.append(head,counts,body);document.body.append(dialog);
 let run=0;
 function addCard(x,where=body){
  const card=elem('article',null,'od-card od-'+x.severity);card.append(elem('span',sev[x.severity],'od-badge'),elem('h4',x.part),elem('p',x.problem));
  if(x.location)card.append(elem('small',x.location));if(x.action)card.append(elem('small','What to do: '+x.action));
  if(x.focus){const b=elem('button',x.focusText||'Show part');b.type='button';b.onclick=()=>{dialog.close();requestAnimationFrame(()=>x.focus())};card.append(b)}
  where.append(card);
 }
 function tally(items){counts.replaceChildren(...['error','warning','unchecked','note','ok'].map(k=>{const n=items.filter(x=>x.severity===k).length;return elem('span',n+' '+(k==='unchecked'?'not checked':sev[k].toLowerCase()+(k==='ok'||n===1?'':'s')),'od-chip od-'+k)}))}
 async function scan(deep=false){
  deep=deep===true;
  const token=++run,stale=()=>token!==run||!dialog.open;let entries=[];
  body.replaceChildren();body.scrollTop=0;
  let carSubject,carSubjectError;
  if(kind==='car'){try{carSubject=adapter.getSubject?.()}catch(e){carSubjectError=e;}}
  const known=kind==='wheel'?wheelNotes():kind==='car'?bodyNotes():windNotes();entries.push(...known);
  body.append(elem('h3',kind==='wheel'?'Wheel fit and catalog notes':kind==='car'?'Body panel fit report':'Import / numerical solve status','od-section'));known.forEach(x=>addCard(x));if(kind==='wheel'&&window.__offsetWorks?.startupFitCorrections?.().length){const backup=elem('button','Download original saved recipe');backup.type='button';backup.onclick=()=>window.__offsetWorks.downloadStartupBackup();body.append(backup)}tally(entries);
  body.append(elem('h3','Current geometry scan','od-section'));
  const deepButton=elem('button',deep?'Standard scan':'Deep topology scan');deepButton.title='Check welded edges on larger meshes, using more memory and time';deepButton.onclick=()=>scan(!deep);body.append(deepButton,elem('p',deep?'High-memory topology budget · up to 900k tris per mesh and 2.5M in total.':'Standard scan checks vertex and triangle validity; use Deep topology scan to include larger meshes.','od-sub'));
  const progress=elem('p','Inspecting visible model meshes…','od-summary');progress.role='status';body.append(progress);
  await sleep();if(stale())return;
  try{
   if(carSubjectError)throw carSubjectError;const source=kind==='car'?carSubject:adapter.getSubject?.(),roots=(Array.isArray(source)?source:[source]).filter(Boolean);
   if(!roots.length){const x=issue('unchecked','Active model','No visible geometry selected.','Show the vehicle or kit and rescan.');entries.push(x);addCard(x);progress.textContent='No mesh scan performed.';tally(entries);return}
   const meshes=[],seen=new Set;
   for(const r of roots){r.updateWorldMatrix?.(true,true);r.traverseVisible?.(m=>{if(m.isMesh&&!seen.has(m)){meshes.push(m);seen.add(m)}})}
   if(!meshes.length){const x=issue('unchecked','Active model','No visible triangle meshes.','Show a loaded model and rescan.');entries.push(x);addCard(x);progress.textContent='No mesh scan performed.';tally(entries);return}
   const partmap=new Map((kind==='car'?(window.__bodylab?.parts()||[]):[]).map(p=>[p.group,p]));
   const budget={vertices:3000000,triangles:3000000,topology:deep?2500000:900000,perMeshTopology:deep?900000:160000};let scanned=0,tri=0,verts=0,skipped=0,meshissues=[];
   const units=kind==='wheel'?'mm':'m';
   for(let i=0;i<meshes.length;i++){
    if(stale())return;const m=meshes[i],label=meshLabel(m,partmap);progress.textContent='Scanning '+(i+1)+' / '+meshes.length+' meshes · '+label;
    const result=await checkMesh(m,adapter.THREE,label,units,budget,stale);if(!result||stale())return;
    tri+=result.tri;verts+=result.verts;if(result.skipped)skipped++;else scanned++;
    meshissues.push(...result.issues);if(i%4===0)await sleep();
   }
   if(stale())return;
   if(!meshissues.some(x=>x.severity==='error'||x.severity==='warning')&&scanned>0)meshissues.unshift(issue('ok','Scanned geometry','No invalid indexing, non-finite positions, collapsed triangle warnings, or detected winding/manifold warnings in checked data.','Unchecked topology and intentional open edges are listed separately. This does not prove the assembled model is watertight.'));
   else if(scanned===0)meshissues.unshift(issue('unchecked','Scanned geometry','No detailed triangle checks completed.'));
   progress.textContent=fmt(scanned)+' / '+fmt(meshes.length)+' meshes scanned · model '+fmt(tri)+' triangles / '+fmt(verts)+' vertices'+(skipped?' · '+skipped+' skipped':'')+'. Visual mesh checks only; contacts/self-intersections are not certified.';
   const order={error:0,warning:1,unchecked:2,note:3,ok:4};
   meshissues.sort((a,b)=>order[a.severity]-order[b.severity]);meshissues.forEach(x=>addCard(x));entries.push(...meshissues);tally(entries);
  }catch(e){if(stale())return;progress.textContent='Scan incomplete.';const x=issue('unchecked','Scene scan',e.message||String(e),'Finish loading geometry or show the model and rescan.');addCard(x);entries.push(x);tally(entries)}
 }
 const trigger=elem('button',isWind?'Mesh & solve details ▸':'Details ▸','offset-diag-trigger');trigger.type='button';trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-controls',dialog.id);
 function open(){if(dialog.open)return;if(kind==='car')window.__bodylab?.inspectClear?.();dialog.showModal();scan()}
 trigger.addEventListener('click',open);status.setAttribute('data-diagnostics','');status.setAttribute('role','button');status.setAttribute('tabindex','0');status.setAttribute('aria-haspopup','dialog');status.setAttribute('aria-controls',dialog.id);status.title='Open detailed mesh, fit and geometry report';status.addEventListener('click',open);status.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}});
 status.after(trigger);close.onclick=()=>dialog.close();refresh.onclick=scan;dialog.addEventListener('close',()=>{run++;trigger.focus()});dialog.addEventListener('click',e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()}});
}
