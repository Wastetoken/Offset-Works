from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text()
def rep(a,b):
 global s
 assert s.count(a)==1,(a[:160],s.count(a))
 s=s.replace(a,b,1)
rep('var N8=class{constructor(A,Q,B=[])',Path(__file__).with_name('exterior_query.js').read_text()+'\nvar N8=class{constructor(A,Q,B=[])')
# Preserve real exterior record candidates; material-level index filters
# individual groups. Explicitly report absent geometry rather than full shell fallback.
rep('let A=this.records.filter((C,g)=>!this.excluded.has(g)&&!C.wheel&&!detachedWing(this,C)&&!["detail","wheel"].includes(C.kind));A.length||(A=this.records.filter((C,g)=>!this.excluded.has(g))),this.body=tl(A)||this.full,this.bodyRecords=A;', '''let A=this.records.filter((C,g)=>!this.excluded.has(g)&&!C.wheel&&!detachedWing(this,C)&&(Array.isArray(C.o.material)?C.o.material:[C.o.material]).some(m=>v34SurfaceMaterial(C,m)));this.body=v34SurfaceIndex(A);if(!this.body)throw Error("No measurable exterior body surfaces. Check source mesh and scan exclusions.");this.bodyRecords=A;''')
# Route all ordinary directional and radial sampling through the same provenance query.
rep('hit(A,Q,B,C=!1){let g=C?this.full:this.body;', 'hit(A,Q,B,C=!1){if(!C)return v34ExteriorRay(this,A,Q,B)?.point||null;let g=this.full;')
rep('let w=this.body.bvh.raycastFirst(D,mQ,0,this.L+1.1);return!w||A*(w.point.z-C)<-.1?null:w.point.clone()', 'let w=v34TraceRay(this,D,{limit:this.L+1.1});return!w||A*(w.point.z-C)<-.1?null:w.point.clone()')
a=s.index('fit(A,Q,B,C,g,I=null){',s.index('var N8=class'))
b=s.index('detect(){',a)
s=s[:a]+'fit(A,Q,B,C,g,I=null){return v34LocalFit(this,A,Q,B,C,g,I)}'+s[b:]
# Precision worker uses identical geometry and material provenance.
rep('car.bodyRecords=d.body.map(i=>car.records[i]);car.full=tl(car.records);car.body=tl(car.bodyRecords)||car.full;','car.bodyRecords=d.body.map(i=>car.records[i]);car.full=tl(car.records);car.body=v34SurfaceIndex(car.bodyRecords);if(!car.body)throw Error("Worker exterior index unavailable");')
rep('const mat=m=>({name:m.name,opacity:m.opacity,transparent:m.transparent,side:m.side,color:m.color?.getHex()??0xffffff});','const mat=m=>({name:m.name,opacity:m.opacity,transparent:m.transparent,side:m.side,color:m.color?.getHex()??0xffffff,transmission:m.transmission??0});')
# expose for audit, not as a user-facing unrelated control
rep('window.__bodylab={canardEditor:', 'window.__bodylab={exterior:{query:(side,a,b,opts)=>v34ExteriorRay(CA,side,a,b,opts),sample:(side,a,b,opts)=>v34ExteriorSample(CA,side,a,b,opts)},canardEditor:')
p.write_text(s)
