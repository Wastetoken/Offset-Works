from pathlib import Path
import sys
p=Path(sys.argv[1])
s=p.read_text()
def replace(old,new):
 global s
 assert s.count(old)==1,(old[:70],s.count(old))
 s=s.replace(old,new)
# Explicitly distinguish old trim that must not occlude a new duct; preserve lamps,
# mirrors, actual radiators, intercoolers, chassis and wheels outside that cut.
replace('function stockIntakeDetail(rec){','''function stockIntakeObstruction34(rec){
 if(rec.wheel||rec.lensCandidate)return false;
 const n=rec.name+" "+rec.o.name+" "+(rec.o.material?.name||"");
 if(/head.?light|tail.?light|light.?cover|light.?glass|lamp|fanali|faro|fari|mirror|glass|brake|caliper|exhaust|tire|tyre|rim|wheel/i.test(n))return false;
 // Do not guess the trim name: limit the operation geometrically to the
 // aperture in front of the new modeled radiator/core. Generic GLBs
 // frequently assign the same opaque material to painted fascia and plate.
 return rec.o.material?.opacity!==0;
}
function stockIntakeDetail(rec){''')
replace('r.kind==="oldTips"?isPipe:r.axis==="y"?','r.kind==="oldTips"?isPipe:r.kind==="intake-clearance"?stockIntakeObstruction34(rec):r.kind==="bumper-skin"&&!r.lowAero&&stockIntakeObstruction34(rec)&&rec.kind!=="hood"?true:r.axis==="y"?')
replace('const eligible=v6CutEligible(rec),intake=stockIntakeDetail(rec)&&regions.some(r=>r.replaceIntake);','const eligible=v6CutEligible(rec),intake=(stockIntakeDetail(rec)||stockIntakeObstruction34(rec))&&regions.some(r=>r.replaceIntake),fascia=stockIntakeObstruction34(rec)&&rec.kind!=="hood"&&regions.some(r=>r.kind==="bumper-skin"&&!r.lowAero);')
replace('(intake&&r.replaceIntake)),exhaustPart?.removed)','(intake&&r.replaceIntake)),exhaustPart?.removed)') if False else None
replace('if(!eligible&&!intake&&!exhaustPart&&!regions.some', 'if(!eligible&&!intake&&!fascia&&!exhaustPart&&!regions.some')
replace('eligible?regions:regions.filter(r=>r.kind==="oldTips"||(intake&&r.replaceIntake))', 'eligible?regions:regions.filter(r=>r.kind==="oldTips"||(intake&&r.replaceIntake)||(fascia&&r.kind==="bumper-skin"&&!r.lowAero))')
# A projected clearance prism is made directly from the three-dimensional
# generated duct perimeter, only as deep as the core plane. Unlike an old
# broad bumper cut this does not remove intact upper grille or lamp material.
replace('function v7BumperCut(car,d,dir,u0,u1,replaceIntake=false){','''function v34ClearIntake(car,d,h,dir,p,fit){
 const loop=bumperLoop(d,h),mouth=loop.map(([u,v])=>d.surface(u,v));
 const mid=mouth.reduce((a,b)=>a.add(b),hA()).divideScalar(mouth.length);
 // Convex mouth hull in front projection; 2 mm seam margin.
 const pts=mouth.map(q=>[q.x+Math.sign(q.x-mid.x)*.002,q.y+Math.sign(q.y-mid.y)*.002]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const cross=(A,B,C)=>(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);
 const hull=arr=>{const a=[];for(const p of arr){while(a.length>1&&cross(a[a.length-2],a.at(-1),p)<=1e-10)a.pop();a.push(p)}return a};
 const poly=hull(pts).slice(0,-1).concat(hull([...pts].reverse()).slice(0,-1));
 if(poly.length<3)return;
 const axis=hA(h.id==="Center_Intake"?0:Math.sign((h.u0+h.u1)*.5-.5)*.46,0,dir).normalize();
 const pos=bumperDuctLoft(d,h,axis,fit.thickness,Math.max(.02,$A(p.throat)),q=>q,false).position;
 const c=pos(.5,.5,1),dx=pos(.9,.5,1).sub(pos(.1,.5,1)),dy=pos(.5,.9,1).sub(pos(.5,.1,1)),n=dx.cross(dy).normalize();
 if(n.z*dir<0)n.negate();
 const offset=-n.dot(c)+.012;
 const depth=Math.min(...poly.map(([x,y])=>dir*(-offset-n.x*x-n.y*y)/n.z))-.003,planes=[[n.x,n.y,n.z,offset]];
 for(let k=0;k<poly.length;k++){const A=poly[k],B=poly[(k+1)%poly.length],dx=B[0]-A[0],dy=B[1]-A[1],len=Math.hypot(dx,dy);if(len>1e-6)planes.push([-dy/len,dx/len,0,(dy*A[0]-dx*A[1])/len])}
 car.v6Cuts.push({kind:"intake-clearance",replaceIntake:true,axis:"z",side:dir,threshold:depth,poly,planes,x0:Math.min(...poly.map(a=>a[0])),x1:Math.max(...poly.map(a=>a[0])),y0:Math.min(...poly.map(a=>a[1])),y1:Math.max(...poly.map(a=>a[1])),z0:dir>0?depth:car.min.z-.2,z1:dir>0?car.max.z+.2:-depth})
}
function v7BumperCut(car,d,dir,u0,u1,replaceIntake=false){''')
replace('for(const hole of hs){if(hole.slot){aeroSlot(o,des,hole,T);continue}', 'for(const hole of hs){if(front&&!hole.slot)v34ClearIntake(P,des,hole,U,T,fit);if(hole.slot){aeroSlot(o,des,hole,T);continue}')
replace('function bumperDuctLoft(d,h,axis,thickness,depth,N){','function bumperDuctLoft(d,h,axis,thickness,depth,N,build=true){')
replace(' const wall=Math.min(.0032,Math.max(.0018,thickness*.72)),r=wall*.5;', ' if(!build)return {position:(u,v,t)=>loft(d.surface(bA(h.u0,h.u1,u),bA(h.v0,h.v1,v)),t)};\n const wall=Math.min(.0032,Math.max(.0018,thickness*.72)),r=wall*.5;')
# Local lamp boundary projection, rather than global minimum of all light meshes.
replace('function v7BumperDesign(car,mark,dir,p,corners,fit,zone=null){','''function v34FrontLampRail(car,mark,records){
 const W=car.bodyW*.5, H=car.H, pts=[];
 for(const r of records){
  const n=r.name+" "+r.o.name+" "+(r.o.material?.name||"");
  if(/fog.?light|indicator|turn.?signal|tail.?light|rear.?light|glass.?red|glass.?orange/i.test(n))continue;
  const v=r.geom.attributes.position, q=hA();
  for(let j=0;j<v.count;j++){
   q.fromBufferAttribute(v,j).applyMatrix4(r.m);
   if(q.z<mark.fZ+.15||q.y<H*.30||q.y>H*.72||Math.abs(q.x)<W*.25||Math.abs(q.x)>W*1.06)continue;
   pts.push([q.x,q.y]);
  }
 }
 const local=x=>{
  const ys=pts.filter(p=>Math.abs(p[0]-x)<W*.085).map(p=>p[1]).sort((a,b)=>a-b);
  if(ys.length<4)return null;
  return ys[Math.floor((ys.length-1)*.08)]-.008
 };
 const values=[];
 for(const f of [-.84,-.68,-.52,-.36,.36,.52,.68,.84]){let y=local(f*W);if(y!=null)values.push(y)}
 if(values.length<4)return null;
 const center=hQ(values);
 return {center,at:x=>local(x)}
}
function v7BumperDesign(car,mark,dir,p,corners,fit,zone=null){''')
replace('const lightFloor=lightRecords.length?Math.min(...lightRecords.map(r=>r.box.min.y))-.022:breakY??car.H*.46;', 'const lampRail=front&&full&&!zone?v34FrontLampRail(car,mark,lightRecords):null;const lightFloor=lampRail?lampRail.center:lightRecords.length?Math.min(...lightRecords.map(r=>r.box.min.y))-.022:breakY??car.H*.46;')
replace('const yTop=stations.map(()=>hi.y);','''let yTop=stations.map(()=>hi.y);
  if(lampRail){
   // Fit the upper shoulder under locally measured headlight geometry.
   // Keep the inside and fender endpoints anchored, not warped each row.
   yTop=stations.map((a,j)=>{
    if(j===0||j===stations.length-1)return hi.y;
    const measured=lampRail.at(side*topX[j]);
    return measured===null?hi.y:kA(measured,Math.max(floor+.11,hi.y-.07),Math.min(car.H*.58,hi.y+.07));
   });
  }''')
# Preserve lower edge flat. Correct hidden return only on FRONT as this patch has
# no rear-image acceptance for its proposed return change.
# Actual top seam seating, sourced from the same collision surface but
# suppresses per-ray shallow spikes and doesn't refit the class-A lower face.
replace('let fitEnvelope=null,rearJoin=null,frontLift=0;', 'let fitEnvelope=null,rearJoin=null,frontJoin=null,frontLift=0;')
replace('if(rearJoin){\n   const upper=', '''if(frontJoin){
   // Seat the exposed upper edge to the host, not to the bumper's maximum
   // protruding bounding depth. Blend displacement over the upper beam.
   const upper=tC((v-.48)/.52)*(1-tC((a-.91)/.09));
   z+=dir*oB(frontJoin,u)*upper;
  }
  if(rearJoin){
   const upper=''')
replace('if(front)frontLift=Math.min(.045,Math.max(...ext));','''if(front)frontLift=Math.min(.045,Math.max(...ext));
 if(front&&full&&!zone){
  const raw=Array.from({length:65},(_,j)=>{
   const u=j/64,q=surface(u,1,false),hits=[];
   for(const dx of [-.012,0,.012]) for(const dy of [.003,.009,.015]){
    const hit=sample(q.x+dx,q.y+dy);if(hit!=null)hits.push(hit);
   }
   if(hits.length<3)return null;
   return kA(hQ(hits)+.004-dir*q.z,-.14,.05)
  });
  // Host ray miss does not mean "shift the whole rail"; use neighboring
  // supported stations and suppress isolated narrow spikes.
  const fair=v27FairRail(raw,11);
  frontJoin=Array.from({length:65},(_,j)=>fair(j/64));
 }''')
# No mount pushed above the visible body where there's a deep hole.
replace('top.x*=1-.008*v;top.y+=.006*v-.002;return top','top.x*=1-.008*v;top.y+=(front?-.006:.006)*v-.002;return top')
p.write_text(s)
