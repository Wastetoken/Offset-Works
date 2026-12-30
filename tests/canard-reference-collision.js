()=>{const a=__bodylab,c=a.scan(),V=c.min.constructor,BVH=c.body.bvh.constructor,parts=a.parts(),canards=parts.filter(p=>p.family==="canards"&&p.id.startsWith("Canard_")&&!p.id.includes("Rear"));
 const trees=parts.filter(p=>p.family==="frontFlare"&&/(Full_Panel|Leading_Return|Blister|_1)$/.test(p.id)||p.family==="frontBumper"&&/_(Fascia|Corner_[LR])$/.test(p.id)||p.family==="splitter").map(p=>({id:p.id,box:p.box,family:p.family,bvh:new BVH(p.group.children[0].geometry.clone())}));
 const ray=c.ray.clone(),out=[];
 for(const p of canards){
 const g=p.group.children[0].geometry,v=g.attributes.position,side=p.id.includes("_L_")?-1:1,fit=c.canardFit.find(f=>f.id===p.id);
 let meshInside=0,floorInside=0,n=0,maxDepth=0,maxFloor=0;
 for(let i=0;i<v.count;i++){
  const q=new V().fromBufferAttribute(v,i);let rootX=null;for(let j=1;j<fit.root.length;j++){const a=fit.root[j-1],b=fit.root[j];if(q.z<=a[2]+.001&&q.z>=b[2]-.001){let f=Math.max(0,Math.min(1,(a[2]-q.z)/(a[2]-b[2])));rootX=a[0]+(b[0]-a[0])*f;break}}
  if(rootX!==null&&side*(q.x-rootX)<.012)continue;
  n++;ray.origin.set(side*(c.W+1),q.y,q.z);ray.direction.set(-side,0,0);
  let host=null;for(const t of trees){if(t.family==="splitter"||q.y<t.box.min.y||q.y>t.box.max.y||q.z<t.box.min.z||q.z>t.box.max.z)continue;const h=t.bvh.raycastFirst(ray,2,0,c.W+1);if(h&&(!host||h.distance<host.distance))host=h}
  if(host){let depth=side*(host.point.x-q.x);if(depth>.001){meshInside++;maxDepth=Math.max(maxDepth,depth)}}
  ray.origin.set(q.x,c.max.y+1,q.z);ray.direction.set(0,-1,0);
  for(const t of trees){if(t.family!=="splitter"||q.x<t.box.min.x||q.x>t.box.max.x||q.z<t.box.min.z||q.z>t.box.max.z)continue;const h=t.bvh.raycastFirst(ray,2,0,c.H+1);if(h&&h.point.y-q.y>.001){floorInside++;maxFloor=Math.max(maxFloor,h.point.y-q.y);break}}
 }
 out.push({id:p.id,n,meshInside,floorInside,maxDepthMm:maxDepth*1000,maxFloorMm:maxFloor*1000});
 }return out}
