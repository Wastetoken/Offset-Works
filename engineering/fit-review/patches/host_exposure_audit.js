// Independent visible-surface audit. It compares actual rays through
// final generated panels with the retained original triangles, not
// support percentages, and retains the specific offending source record.
function v34RetainedRecords(car){
 const map=new Map((car.v6Preview||[]).map(r=>[r.obj,r]));
 return car.records.filter(r=>!r.wheel&&!map.get(r.o)?.hidden&&!car.excluded?.has(car.records.indexOf(r))).map(r=>({...r,geom:map.get(r.o)?.cut||r.geom}));
}
function v34AuditHostExposure(car,parts,opts={}){
 const retained=v34RetainedRecords(car),index=v34SurfaceIndex(retained),report=[];
 if(!index)return {status:"unavailable",parts:[]};
 const targets=parts.filter(p=>p.group.visible&&(/^(Front|Rear)_(Fender|Bumper_Fascia)|^Side_Skirt_[LR]_1/.test(p.id))&&!/Joint|Upper_Mount|Support|Return|Bracket/.test(p.id));
 try{
  for(const p of targets){
   const mesh=p.group.children[0];if(!mesh?.geometry?.attributes.position)continue;
   const copy=mesh.geometry.clone(),bvh=new H8(copy,{strategy:2,maxLeafSize:12}),box=p.box,side=p.family==="frontBumper"?"F":p.family==="rearBumper"?"B":box.getCenter(hA()).x<0?"L":"R",
     spanA=side==="R"||side==="L"?"y":"x",spanB=side==="R"||side==="L"?"z":"y",dim=box.getSize(hA()),n=Math.max(12,Math.min(64,Math.ceil(dim[spanA]/.018))),m=Math.max(12,Math.min(64,Math.ceil(dim[spanB]/.018)));
   const ray=new Pz(),grid=[],points=[];let samples=0,exposed=0,maxMm=0;
   const draw=(a,b)=>{
    if(side==="R"){ray.origin.set(car.max.x+1,a,b);ray.direction.set(-1,0,0)}
    if(side==="L"){ray.origin.set(car.min.x-1,a,b);ray.direction.set(1,0,0)}
    if(side==="F"){ray.origin.set(a,b,car.max.z+1);ray.direction.set(0,0,-1)}
    if(side==="B"){ray.origin.set(a,b,car.min.z-1);ray.direction.set(0,0,1)}
   };
   for(let i=0;i<=n;i++){
    const row=[];for(let j=0;j<=m;j++){
     const a=bA(box.min[spanA],box.max[spanA],i/n),b=bA(box.min[spanB],box.max[spanB],j/m);
     draw(a,b);const kit=bvh.raycastFirst(ray,2,0,20+car.L),host=kit&&index.bvh.raycastFirst(ray,2,0,20+car.L);
     row.push(kit?{kit,host}:null)
    }grid.push(row)
   }
   for(let i=1;i<n;i++)for(let j=1;j<m;j++){
    const x=grid[i][j];if(!x||!grid[i-1][j]||!grid[i+1][j]||!grid[i][j-1]||!grid[i][j+1])continue;
    // Exclude the strip naturally occupied by the mating flange or
    // requested panel outline. Avoid interpreting a seam as poke-through.
    samples++;
    if(!x.host)continue;
    const protrude=x.kit.distance-x.host.distance;
    if(protrude<.004)continue;
    exposed++;maxMm=Math.max(maxMm,protrude*1000);
    const owner=v34Owner(index,x.host.faceIndex);if(points.length<100)points.push({point:x.host.point.toArray(),kitPoint:x.kit.point.toArray(),distanceMm:protrude*1000,source:owner?.record?.name||"unresolved source"});
   }
   copy.dispose();report.push({id:p.id,family:p.family,side,samples,exposed,maxMm,points})
  }
 }finally{bo(index)}
 return {status:"measured",parts:report};
}
