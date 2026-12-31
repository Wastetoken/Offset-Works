from pathlib import Path
import sys
p=Path(sys.argv[1]);mode=sys.argv[2];s=p.read_text()
assert "window.__bodylab={" in s
global_helper='window.__v36Audit=()=>({fenders:aQ.filter(p=>p.family==="rearFlare"||p.family==="frontFlare").filter(p=>/Full_Panel|Leading_Return|Trailing_Return|Shoulder/.test(p.id)).map(p=>p.id),unchecked:CA.shellFit?.unchecked,notes:CA.generationSkipped?.map(n=>({id:n.id,reason:n.reason})),canards:aQ.filter(p=>p.family==="canards").length,nonfinite:aQ.flatMap(p=>p.group.children).filter(m=>m.geometry?.attributes.position?.array.some(v=>!Number.isFinite(v))).length,seat:CA.seats?.map(x=>({id:x.id,misses:x.misses,maxMm:x.maxMm})),outlines:Object.keys(IQ.zoneOutlines||{})});\nwindow.__v36TraceAll=()=>{let errors=[],traces={};for(const family of ["frontFlare","rearFlare"]){const {z,y,K}=v13FenderParameters(ZQ,IQ,family),r=K+.070;let p=Array.from({length:26},(_,i)=>{const a=bA(-.1,Math.PI+.10,i/25);return [z+r*Math.cos(a),y+r*Math.sin(a)]});for(let side of ["L","R"]){const key=family+side;let err=v13Validate(key,p,CA,ZQ,IQ);if(err)errors.push({key,err});else traces[key]=p.map(x=>x.slice())}}\nif(!errors.length){IQ.zoneOutlines={...IQ.zoneOutlines,...traces};iP();UB()}return {errors,lengths:Object.fromEntries(Object.entries(traces).map(([k,p])=>[k,p.length]))}};\n'
seam='seamSnap:(front,side,cut)=>{if(cut)v6ApplyCuts(CA,true);else v6RestoreCuts(CA);v31ClearIssue();const target=hA(side*CA.bodyW*.47,(front?ZQ.fy:ZQ.ry)+.17,(front?ZQ.fZ:ZQ.rZ));$o("3d");pC.enableDamping=false;pC.target.copy(target);uB.position.copy(target.clone().add(hA(side*1.9,.13,0)));uB.lookAt(target);pC.update();BC.render(vP,uB);return BC.domElement.toDataURL("image/png")},seamInfo:()=>({seats:CA.v13Seat.length,cuts:CA.v6Cuts.map(r=>({kind:r.kind,axis:r.axis,keep:r.keep?.length})),preview:CA.v6Preview.map(x=>({mesh:x.obj.name,clipped:x.cut?.userData.v6Clipped}))}),'
if mode=="global":
 s=s.replace("window.__bodylab={",global_helper+"window.__bodylab={"+seam,1)
elif mode=="seam":
 s=s.replace("window.__bodylab={","window.__bodylab={"+seam,1)
elif mode=="trace":
 s=s.replace("window.__bodylab={", "window.__traceTestSet=p=>{v13UI.draft=p;v13UI.selected=-1;v13SetMessage(\"\");FD()};window.__traceTestCoords=p=>{const r=DA(\"draft\").getBoundingClientRect();return p.map(q=>{const [x,y]=v13UI.layout.pt(q);return [x+r.left,y+r.top]})};window.__traceTestDraft=()=>v13UI.draft;window.__bodylab={",1)
else: raise ValueError(mode)
p.write_text(s)
