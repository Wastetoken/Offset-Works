from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text()
def rep(old,new,count=1):
 global s
 n=s.count(old)
 if n!=count: raise RuntimeError((old[:120],n,count))
 s=s.replace(old,new)
# Pure open-path model, separate from closed footprints for other panel families.
i=s.index('function v13Span')
s=s[:i]+'''// V36: fender attachment traces are open paths, not closed perimeter polygons.
const v36IsFender=key=>v13ZoneDefs[key]?.family==="frontFlare"||v13ZoneDefs[key]?.family==="rearFlare";
function v36OpenSimple(p){
 if(!Array.isArray(p)||p.length<3||p.length>160||p.some(q=>!Array.isArray(q)||q.length!==2||q.some(x=>!Number.isFinite(x)||Math.abs(x)>30)))return false;
 const eps=1e-8, on=(a,b,c)=>Math.abs(v13Cross(a,b,c))<eps&&c[0]>=Math.min(a[0],b[0])-eps&&c[0]<=Math.max(a[0],b[0])+eps&&c[1]>=Math.min(a[1],b[1])-eps&&c[1]<=Math.max(a[1],b[1])+eps;
 for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1];if(Math.hypot(a[0]-b[0],a[1]-b[1])<.001)return false;
  for(let j=i+2;j<p.length-1;j++){const c=p[j],d=p[j+1];if(v13Cross(a,b,c)*v13Cross(a,b,d)<-eps*eps&&v13Cross(c,d,a)*v13Cross(c,d,b)<-eps*eps||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b))return false}
 }
 return true;
}
function v36OpenPath(key,p,A){
 if(!v36IsFender(key)||!p||!A)return p;
 const front=v13ZoneDefs[key].family==="frontFlare",z=front?A.fZ:A.rZ,y=front?A.fy:A.ry;
 // Old guides appended the hub as a fake polygon vertex. Migrate only that
 // exact legacy sentinel; do not delete a deliberate ordinary endpoint.
 if(p.length>=4&&Math.hypot(p.at(-1)[0]-z,p.at(-1)[1]-y)<.003)p=p.slice(0,-1);
 return p;
}
function v36TraceModel(key,p,A,Q){
 p=v36OpenPath(key,p,A);
 const {z,y,K}=v13FenderParameters(A,Q,v13ZoneDefs[key].family),r=K+.008;
 if(!v36OpenSimple(p))return {p,bad:[],error:"Draw at least 3 distinct points in path order, without crossing the attachment curve."};
 if(p[0][0]<p.at(-1)[0])p=p.slice().reverse();
 const bad=[],clearance=p.slice(0,-1).map((a,i)=>{let b=p[i+1],dx=b[0]-a[0],dy=b[1]-a[1],t=kA(((z-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy),0,1),x=a[0]+dx*t,h=a[1]+dy*t,miss=r-Math.hypot(x-z,h-y);if(miss>1e-6)bad.push({i,point:[x,h],mm:miss*1000});return miss});
 const angle=q=>{let a=Math.atan2(q[1]-y,q[0]-z);return a<-Math.PI/2?a+2*Math.PI:a};
 const O=angle(p[0]),R=angle(p.at(-1));
 if(bad.length)return {p,bad,O,R,error:"Red segment intersects wheel clearance by "+Math.ceil(Math.max(...bad.map(x=>x.mm)))+" mm. Move the highlighted segment outward."};
 if(!(p[0][0]>z&&p.at(-1)[0]<z&&R-O>.45&&R-O<Math.PI*1.7))return {p,bad:[],O,R,error:"Place one endpoint on each side of the wheel, following the desired upper attachment path."};
 const lengths=[0];for(let j=1;j<p.length;j++)lengths.push(lengths.at(-1)+Math.hypot(p[j][0]-p[j-1][0],p[j][1]-p[j-1][1]));
 const point=a=>{let t=kA(a,0,1)*lengths.at(-1),i=0;while(i<lengths.length-2&&lengths[i+1]<t)i++;let u=(t-lengths[i])/(lengths[i+1]-lengths[i]);return [bA(p[i][0],p[i+1][0],u),bA(p[i][1],p[i+1][1],u)]};
 return {p,bad:[],O,R,point,error:""};
}
''' +s[i:]
rep('const d=v13ZoneDefs[key];if(!d||!v13Simple(p))return "Draw at least 3 distinct points, in boundary order, with no crossed edges.";','const d=v13ZoneDefs[key];if(!d)return "Unknown region.";if(v36IsFender(key)){p=v36OpenPath(key,p,A);const model=v36TraceModel(key,p,A,Q);if(model.error)return model.error;}else if(!v13Simple(p))return "Draw at least 3 distinct points, in boundary order, with no crossed edges.";')
a=s.index(' if(d.family==="frontFlare"||d.family==="rearFlare"){const {z,y,K,O,R}=v13FenderParameters');b=s.index(' else {const axis=',a)
s=s[:a]+' if(v36IsFender(key))return "";\n'+s[b:]
rep('if(v13ZoneDefs[k]&&v13Simple(p))','if(v13ZoneDefs[k]&&(v36IsFender(k)?v36OpenSimple(p):v13Simple(p)))')
rep('return null}return p}\nfunction v13RememberOutline','return null}return v36OpenPath(key,p,A)}\nfunction v13RememberOutline')
# Preserve default scope and assign a side-local authored sweep/geometry endpoint rather than forcing auto-ray coverage.
rep('for(let[V,cA]of wI){const zoneKey=U+cA,zone=v13ActiveZone(P,A,Q,zoneKey,g);if(Q.zoneOutlines?.[zoneKey]&&!zone)continue;','const autoO=O,autoR=R;for(let[V,cA]of wI){const zoneKey=U+cA,zone=v13ActiveZone(P,A,Q,zoneKey,g);if(Q.zoneOutlines?.[zoneKey]&&!zone)continue;const trace=zone?v36TraceModel(zoneKey,zone,A,Q):null;let O=trace?.O??autoO,R=trace?.R??autoR;')
# Actual sampled path point sets the outer contact from the beginning; do not base coverage on hidden automatic geometry.
rep('oA=Math.min(oA,KA),TA=kA(TA,P.min.z+.02,P.max.z-.02);let sA=', 'oA=Math.min(oA,KA),TA=kA(TA,P.min.z+.02,P.max.z-.02);if(trace){[TA,oA]=trace.point(mA)}let sA=')
rep('MA=OC(MA,KA,22,.5,2);fA=OC(fA,h,28,.5,1);MA[0]=MA[X]=iA;', 'if(!trace){MA=OC(MA,KA,22,.5,2);fA=OC(fA,h,28,.5,1);MA[0]=MA[X]=iA;}')
# No hidden old fallback ray/polygon, and use real attachment rail exactly.
a=s.index(' if(zone){\n  const issue=v13Validate(zoneKey');b=s.index(' if(l&&!zone){',a)
s=s[:a]+s[b:]
rep('const lipTheta=a=>bA(O,R,a);','const lipTheta=a=>{if(!trace)return bA(O,R,a);const p=trace.point(a);let angle=Math.atan2(p[1]-G,p[0]-h);return angle<-Math.PI/2?angle+2*Math.PI:angle};')
rep('const z0=h+K*(low?Math.sign(cos):cos),y1=oB(MA,a),z1=oB(fA,a);','const z0=h+K*(low?Math.sign(cos):cos),outer=trace?.point(a),y1=outer?outer[1]:oB(MA,a),z1=outer?outer[0]:oB(fA,a);')
rep('if(!l)fA=fA.map((zz,j)=>zz-lampDir*corrections[j]);','if(!l&&!zone)fA=fA.map((zz,j)=>zz-lampDir*corrections[j]);')
rep('if(l&&lamp&&a<.46){','if(l&&lamp&&!zone&&a<.46){')
rep('if(lamp){\n   // Solve after custom zone placement.', 'if(lamp&&!zone){\n   // Solve after automatic zone placement.')
# automatic guides have no hub vertex (the former invalid closure)
rep('.concat([[h,G]])','',6)
# UI migrates old uploaded recipes without showing hub sentinel; actual path remains open in all modes
rep('function v13Guide(){return IQ.zoneOutlines?.[v13UI.key]||CA.v13AutoZones?.[v13UI.key]||null}', 'function v13Guide(){return v36OpenPath(v13UI.key,IQ.zoneOutlines?.[v13UI.key]||CA.v13AutoZones?.[v13UI.key],ZQ)||null}')
rep('Trace the full outer fender attachment boundary around the dashed clearance arc. The wheel opening, flat arch lip, vents and rubber mounting seal are generated separately.', 'Draw the OPEN outer attachment curve from one end of the fender to the other. The ends are independent; the wheel opening and terminal returns are generated separately.')
rep('v13Explain(d)+" Click to add, drag to move, click an edge to insert, Remove point to delete. Apply closes the trace and regenerates."','v13Explain(d)+" Click to add, drag to move, click an edge to insert, Remove point to delete. "+(v36IsFender(v13UI.key)?"Apply uses your open curve.":"Apply closes the outline.")')
rep('const applied=IQ.zoneOutlines?.[v13UI.key],guide=CA.v13AutoZones?.[v13UI.key],draft=v13UI.draft;', 'const open=v36IsFender(v13UI.key),applied=v36OpenPath(v13UI.key,IQ.zoneOutlines?.[v13UI.key],ZQ),guide=CA.v13AutoZones?.[v13UI.key],draft=v13UI.draft;')
rep('draw(p,"#6ca9c27f","#77bcd009",[4,5]);','draw(v36OpenPath(k,p,ZQ),"#6ca9c27f","#77bcd009",[4,5],false,!v36IsFender(k));')
rep('if(draft!==null){draw(applied||guide,"#78adb4a0",null,[4,6]);draw(draft,"#f5ad7a","#f3a17124",[],true,true)}\n else draw(applied||guide,applied?"#f4ae7b":"#7cbbc9",applied?"#f0aa7526":"#6cabb519",applied?[]:[5,5],!!applied,true);','''if(draft!==null){if(!open)draw(applied||guide,"#78adb4a0",null,[4,6]);draw(draft,"#f5ad7a","#f3a17124",[],true,!open)}
 else draw(applied||guide,applied?"#f4ae7b":"#7cbbc9",applied?"#f0aa7526":"#6cabb519",applied?[]:[5,5],!!applied,!open);
 if(open&&draft?.length>=3){const model=v36TraceModel(v13UI.key,draft,ZQ,IQ),p=model.p||draft;
  for(const b of model.bad||[]){draw([p[b.i],p[b.i+1]],"#ff535f",null,[],false,false);let [x,y]=pt(b.point);C.fillStyle="#ff535f";C.beginPath();C.arc(x,y,6,0,Math.PI*2);C.fill();C.font="bold 12px monospace";C.fillText(Math.ceil(b.mm)+" mm",x+9,y+13)}
  if(model.error&&!v13UI.message){DA("zoneFeedback").textContent=model.error;DA("zoneFeedback").classList.add("warn")}
 }''')
rep('const p=IQ.zoneOutlines?.[v13UI.key];v13UI.draft=p?JSON.parse(JSON.stringify(p)):[];', 'const p=v36OpenPath(v13UI.key,IQ.zoneOutlines?.[v13UI.key],ZQ);v13UI.draft=p?JSON.parse(JSON.stringify(p)):[];')
rep('const key=v13UI.key,p=v13UI.draft.map(a=>a.map(x=>Math.round(x*10000)/10000)),other=', 'const key=v13UI.key,p=v36OpenPath(key,v13UI.draft,ZQ).map(a=>a.map(x=>Math.round(x*10000)/10000)),other=')
rep('v13SetMessage("New trace · click points along the perimeter in order");','v13SetMessage(v36IsFender(v13UI.key)?"New trace · click along the open attachment curve":"New trace · click points along the perimeter in order");')
rep('stop=a.length>=3?a.length:a.length-1;', 'stop=!v36IsFender(v13UI.key)&&a.length>=3?a.length:a.length-1;')
# Higher zoomed scan raster; keep lazy cache, no per-pointer rescan. A later real render can replace depth shading.
rep('360*Math.min(1,width/height)','840*Math.min(1,width/height)')
rep('360*Math.min(1,height/width)','840*Math.min(1,height/width)')
# Expose exact model for QA without changing the production drawing.
rep('window.__bodylab={canardEditor:', 'window.__bodylab={trace:{model:(key,p)=>v36TraceModel(key,p,ZQ,IQ),guide:key=>v36OpenPath(key,CA.v13AutoZones?.[key],ZQ),pending:()=>v26Pending(),validate:(key,p)=>v13Validate(key,p,CA,ZQ,IQ)},canardEditor:')
p.write_text(s)
