// Generic measured overlap clearance: only in the interior of an actual
// installed shell's projected silhouette. No model whitelist or named
// trim assumption; retain the mounting margin and protected materials.
function v35ExposureRegions(car,parts){
 const index=v34SurfaceIndex(v34RetainedRecords(car));if(!index)return [];
 let result=[];
 try{
  for(const part of parts.filter(p=>p.group.visible&&(/^(Front|Rear)_(Fender|Bumper_Fascia)|^Side_Skirt_[LR]_1/.test(p.id))&&!/Joint|Upper_Mount|Support|Return|Bracket/.test(p.id))){
   const mesh=part.group.children[0];if(!mesh?.geometry?.attributes.position)continue;
   const copy=mesh.geometry.clone(),bvh=new H8(copy,{strategy:2,maxLeafSize:12}),box=part.box,dir=part.family==="frontBumper"?"F":part.family==="rearBumper"?"B":box.getCenter(hA()).x<0?"L":"R",side=dir==="R"||dir==="F"?1:-1,
    axis=dir==="R"||dir==="L"?"x":"z",aKey=axis==="x"?"y":"x",bKey=axis==="x"?"z":"y",size=box.getSize(hA()),
    n=Math.max(10,Math.min(68,Math.ceil(size[aKey]/.013))),m=Math.max(10,Math.min(68,Math.ceil(size[bKey]/.013))),da=size[aKey]/n,db=size[bKey]/m;
   const ray=new Pz(),grid=[];
   for(let i=0;i<=n;i++){
    let row=[];for(let j=0;j<=m;j++){
     let a=box.min[aKey]+i*da,b=box.min[bKey]+j*db;
     if(axis==="x"){ray.origin.set(side>0?car.max.x+1:car.min.x-1,a,b);ray.direction.set(-side,0,0)}
     else{ray.origin.set(a,b,side>0?car.max.z+1:car.min.z-1);ray.direction.set(0,0,-side)}
     const kit=bvh.raycastFirst(ray,2,0,20+car.L),host=kit&&index.bvh.raycastFirst(ray,2,0,20+car.L);
     row.push(kit?{depth:kit.point[axis]*side,poke:host&&kit.distance-host.distance>.005?kit.distance-host.distance:0}:null);
    }grid.push(row)
   }
   const cells=Array.from({length:n+1},()=>Array(m+1).fill(null));
   // Erode the mask by two samples (~26 mm) on every side so attachment
   // lands, openings and the actual silhouette are never blindly trimmed.
   for(let i=2;i<n-1;i++)for(let j=2;j<m-1;j++){
    const c=grid[i][j];if(!c?.poke)continue;
    const neighbors=[grid[i-2][j],grid[i+2][j],grid[i][j-2],grid[i][j+2],grid[i-1][j-1],grid[i-1][j+1],grid[i+1][j-1],grid[i+1][j+1]];
    if(neighbors.some(h=>!h))continue;
    const t=Math.min(c.depth,...neighbors.map(h=>h.depth));
    if(c.depth-t>.05)continue; // near an abrupt vent, angle or trim edge
    cells[i][j]={depth:c.depth-.003,poke:c.poke};
   }
   // Group contiguous measured cells into runs at comparable depth.
   for(let i=2;i<n-1;i++)for(let j=2;j<m-1;){
    const c=cells[i][j];if(!c){j++;continue}let k=j+1,depth=c.depth,poke=c.poke;
    while(k<m-1&&cells[i][k]&&Math.abs(cells[i][k].depth-c.depth)<.006){depth=Math.min(depth,cells[i][k].depth);poke=Math.max(poke,cells[i][k].poke);k++}
    const low={},high={};low[aKey]=box.min[aKey]+(i-.52)*da;high[aKey]=box.min[aKey]+(i+.52)*da;low[bKey]=box.min[bKey]+(j-.52)*db;high[bKey]=box.min[bKey]+(k-.48)*db;
    low[axis]=side>0?depth:car.min[axis]-.03;high[axis]=side>0?car.max[axis]+.03:-depth;
    if(low[axis]<high[axis]){
     result.push({kind:"projection-overlap",axis,side,threshold:depth,x0:low.x,x1:high.x,y0:low.y,y1:high.y,z0:low.z,z1:high.z,partId:part.id,poke,planes:[[1,0,0,-low.x],[-1,0,0,high.x],[0,1,0,-low.y],[0,-1,0,high.y],[0,0,1,-low.z],[0,0,-1,high.z]]})
    }j=k
   }
   copy.dispose();
  }
 }finally{bo(index)}
 // Clip deepest measured collisions first. Budget is explicit and leaves
 // unprocessed exposures to the final audit; never imply fully repaired.
 return result.sort((a,b)=>b.poke-a.poke).slice(0,160);
}
function v35ApplyProjectionTrim(car,parts,Q){
 if(!Q.trimPreview)return 0;
 const extra=v35ExposureRegions(car,parts);
 if(!extra.length)return 0;car.v6Cuts.push(...extra);car.v35ProjectionCount=extra.length;
 return v6ApplyCuts(car,true)
}
