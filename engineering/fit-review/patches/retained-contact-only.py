"""Only retained contact search. Apply to V33 or shared V34 query base, no skin changes."""
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text()
a='const x=car.sample(dir,y,z);\n  if(x===null||!Number.isFinite(x)||x<E*(config.rearFit?.72:.48)||x>Math.abs(p.x)+(config.rearFit?.030:.012)||insideCut(x,y,z))return null;'
b='''let x=car.sample(dir,y,z);
  if(config.archLanding&&(x==null||insideCut(x,y,z))){
   // First hit is correct for visible exterior; only an arch return
   // mounting onto a cut-away host can search for a retained inner skin.
   const accept=(point)=>{let xx=side*point.x;return xx>=E*.48&&xx<=Math.abs(p.x)+.012&&Math.abs(p.x)-xx<.22&&!insideCut(xx,y,z)};
   if(typeof v34ExteriorRay==="function"){
    const hit=v34ExteriorRay(car,dir,y,z,{kinds:["body","fender","bumper","door","trunk"],strict:true,minNormal:.05,searchBehind:.22,accept});
    x=hit?side*hit.point.x:null
   }else{
    const ray=new Pz();ray.origin.set(side>0?car.max.x+2:car.min.x-2,y,z);ray.direction.set(-side,0,0);
    const hit=car.body.bvh.raycast(ray,mQ,0,20+car.L).sort((a,b)=>a.distance-b.distance).find(h=>accept(h.point));
    x=hit?side*hit.point.x:null
   }
  }
  if(x===null||!Number.isFinite(x)||x<E*(config.rearFit?.72:.48)||x>Math.abs(p.x)+(config.rearFit?.030:.012)||insideCut(x,y,z))return null;'''
assert s.count(a)==1;s=s.replace(a,b)
a='const archBase=v12FenderReturn(a=>q(a,0),V,P,E,T,Q.skirts,false,{y:G,z:h},z,M);'
b='const archBase=v12FenderReturn(a=>q(a,0),V,P,E,{...T,archLanding:true},Q.skirts,false,{y:G,z:h},z,M);'
assert s.count(a)==1;s=s.replace(a,b)
p.write_text(s)
