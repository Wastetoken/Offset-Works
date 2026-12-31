// V34 shared host query: record/material ownership, exterior-only triangle
// index, ray normals and local continuity. Works on imported GLBs without
// depending on a named car, and maintains source provenance through BVH.
function v34SurfaceMaterial(rec,mat){
 const m=mat||{},own=String(rec.o?.name||""),mn=String(m.name||""),label=own+" "+mn,
 protectedMaterial=/glass|window|windshield|windscreen|transparent|head.?lamp|head.?light|tail.?light|lamp.?lens|light.?glass|optic|projector|reflector|brake|caliper|rotor|grill(?:e)?|radiator|intercooler|honeycomb|mesh.?intake|license|number.?plate|exhaust|interior|cockpit|seat|dashboard|wheel.?liner|wheel.?well|undertray|underbody|chassis|engine|suspension|mirror/i,
 paint=/paint|livrea|livery|karosser|carrosser|body.?color|body.?shell|bodywork|bodycoat|primer/i,
 skin=/fender|quarter|bumper|fascia|valance|hood|bonnet|door|rocker|sill|skirt|trunk|bootlid|decklid|roof/i;
 if(rec.wheel||rec.lensCandidate||m.opacity<.90||m.transmission>.06||m.transparent&&m.opacity<.98)return null;
 // A material name is stronger evidence than an inherited object name.
 // Mixed primitives can retain paint while excluding their lens groups.
 if(protectedMaterial.test(mn)&&!paint.test(mn))return null;
 if(protectedMaterial.test(own)&&!paint.test(mn)&&!skin.test(own))return null;
 const explicit=paint.test(mn)||paint.test(own)||skin.test(label);
 if(rec.kind==="detail"&&!rec.mergedShell&&!explicit)return null;
 if(rec.kind==="detail"&&protectedMaterial.test(label)&&!paint.test(mn))return null;
 const kind=/fender|quarter|wheel.?arch/i.test(label)?"fender":/bumper|fascia|valance/i.test(label)?"bumper":/hood|bonnet/i.test(label)?"hood":/door|rocker|sill|skirt/i.test(label)?"door":/trunk|bootlid|decklid/i.test(label)?"trunk":/roof/i.test(label)?"roof":rec.kind==="detail"?"body":rec.kind;
 return {kind,confidence:explicit||rec.mergedShell?1:.7};
}
function v34SurfaceIndex(records){
 const sources=[];let nv=0,ni=0;
 for(const r of records){
  if(r.wheel||r.lensCandidate)continue;
  const g=r.geom,pa=g.attributes.position,total=g.index?.count||pa.count,mats=Array.isArray(r.o.material)?r.o.material:[r.o.material],ranges=[];
  const groups=g.groups.length?g.groups:[{start:0,count:total,materialIndex:0}];
  for(const group of groups){
   const mat=mats[group.materialIndex]||mats[0],tag=v34SurfaceMaterial(r,mat);
   if(!tag)continue;
   const start=Math.ceil(Math.max(0,group.start)/3)*3,end=Math.floor(Math.min(total,group.start+group.count)/3)*3;
   if(end>start){ranges.push({start,end,tag,mat});ni+=end-start}
  }
  if(ranges.length){sources.push({r,ranges});nv+=pa.count}
 }
 if(!nv||!ni)return null;
 if(nv>12e6||ni>36e6)throw Error("Exterior scan exceeds local mesh budget.");
 const pos=new Float32Array(nv*3),idx=new Uint32Array(ni),owners=[],v=hA();let vi=0,ii=0;
 for(const {r,ranges} of sources){
  const g=r.geom,a=g.attributes.position,ix=g.index;
  for(let i=0;i<a.count;i++){
   if(r.o.isSkinnedMesh||r.o.morphTargetInfluences?.some(n=>n!==0))r.o.getVertexPosition(i,v);
   else v.fromBufferAttribute(a,i);v.applyMatrix4(r.m).toArray(pos,(vi+i)*3);
  }
  for(const range of ranges){
   const first=ii/3;
   for(let j=range.start;j<range.end;j++)idx[ii++]=vi+(ix?ix.getX(j):j);
   owners.push({first,last:ii/3,record:r,kind:range.tag.kind,confidence:range.tag.confidence,material:range.mat?.name||""});
  }
  vi+=a.count;
 }
 const geo=new XA();geo.setAttribute("position",new _A(pos,3));geo.setIndex(new _A(idx,1));geo.computeBoundingBox();
 // Indirect BVH retains original triangle numbering for source attribution.
 const bvh=new H8(geo,{strategy:2,maxLeafSize:12,indirect:true});
 return {geo,bvh,triangles:ii/3,owners};
}
function v34Owner(index,face){
 if(!index?.owners||!Number.isInteger(face))return null;
 let a=0,b=index.owners.length-1;
 while(a<=b){const j=(a+b)>>1,r=index.owners[j];if(face<r.first)b=j-1;else if(face>=r.last)a=j+1;else return r}
 return null;
}
function v34TraceRay(car,ray,opts={}){
 const index=opts.index||(car.body?.owners?car.body:car.v34Exterior||(car.v34Exterior=v34SurfaceIndex(car.bodyRecords||car.records.filter((r,i)=>!car.excluded?.has(i)))));
 if(!index)return null;
 const max=opts.limit??(20+car.L),first=index.bvh.raycastFirst(ray,2,0,max);
 if(!first)return null;
 const owner=v34Owner(index,first.faceIndex),normal=first.face?.normal?.clone()||hA(0,0,0),alignment=Math.abs(normal.dot(ray.direction)),minNormal=opts.minNormal??.06;
 const sideOK=h=>opts.side==="R"?h.point.x>0:opts.side==="L"?h.point.x<0:true;
 const admitted=(h,o,n)=>o&&sideOK(h)&&(!opts.kinds||opts.kinds.includes(o.kind))&&(!opts.accept||opts.accept(h.point,o.record,n,o));
 const eligible=(h,o,n)=>admitted(h,o,n)&&Math.abs(n.dot(ray.direction))>=minNormal;
 const output=(h,o,n,aligned)=>({point:h.point.clone(),normal:n.clone(),record:o.record,kind:o.kind,confidence:o.confidence*(aligned?1:.5),distance:h.distance,material:o.material,alignment:Math.abs(n.dot(ray.direction))});
 if(eligible(first,owner,normal))return output(first,owner,normal,true);
 // Only look just behind the initial exterior hit. Never fall through
 // a grille or arch to an unrelated deep interior panel.
 const depth=opts.searchBehind??opts.maxBehind??.024,near=index.bvh.raycast(ray,2,Math.max(0,first.distance-.00001),Math.min(max,first.distance+depth)).sort((a,b)=>a.distance-b.distance);
 for(const h of near){const o=v34Owner(index,h.faceIndex),n=h.face?.normal||hA(0,0,0);if(eligible(h,o,n))return output(h,o,n,true)}
 if(!opts.strict&&admitted(first,owner,normal))return output(first,owner,normal,false);
 return null;
}
function v34ExteriorRay(car,side,a,b,opts={}){
 const ray=new Pz(),D=2;
 if(side==="R"){ray.origin.set(car.max.x+D,a,b);ray.direction.set(-1,0,0)}
 else if(side==="L"){ray.origin.set(car.min.x-D,a,b);ray.direction.set(1,0,0)}
 else if(side==="F"){ray.origin.set(a,b,car.max.z+D);ray.direction.set(0,0,-1)}
 else if(side==="B"){ray.origin.set(a,b,car.min.z-D);ray.direction.set(0,0,1)}
 else if(side==="T"){ray.origin.set(a,car.max.y+D,b);ray.direction.set(0,-1,0)}
 else return null;
 return v34TraceRay(car,ray,{...opts,side});
}
function v34ExteriorSample(car,side,a,b,opts={}){
 const h=v34ExteriorRay(car,side,a,b,opts);return h?side==="R"||side==="L"?Math.abs(h.point.x):side==="F"||side==="B"?h.point.z:h.point.y:null;
}
// Local support recovery is measured on a small neighborhood. Require
// a coherent cluster with multiple actual hits and no large depth jump.
function v34LocalFit(car,side,a,b,fallback,stats,accept=null){
 if(stats)stats.total++;
 const valid=v=>v!=null&&(!accept||accept(v));
 const directly=car.sample(side,a,b);if(valid(directly)){if(stats)stats.direct++;return directly}
 for(const r of [.008,.016,.028,.040]){
  const hits=[];for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1],[.707,.707],[-.707,.707],[.707,-.707],[-.707,-.707]]){
   const q=v34ExteriorRay(car,side,a+x*r,b+y*r,{strict:true,minNormal:.10});
   if(!q||q.confidence<.7)continue;const v=side==="R"||side==="L"?Math.abs(q.point.x):side==="F"||side==="B"?q.point.z:q.point.y;
   if(valid(v))hits.push({v,kind:q.kind,record:q.record,normal:q.normal});
  }
  if(hits.length<3)continue;
  hits.sort((x,y)=>x.v-y.v);
  const maxSpread=Math.min(.036,r*.9+.006);let best=[];
  for(let i=0;i<hits.length;i++){const cluster=hits.filter(h=>Math.abs(h.v-hits[i].v)<=maxSpread*.5&&Math.abs(h.normal.dot(hits[i].normal))>.65);if(cluster.length>best.length)best=cluster}
  if(best.length<3||best.length<hits.length*.6)continue;
  if(stats)stats.near++;return hQ(best.map(h=>h.v))
 }
 if(stats)stats.miss++;return fallback;
}
