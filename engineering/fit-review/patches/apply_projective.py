from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text()
def rep(a,b):
 global s
 assert s.count(a)==1,(a[:180],s.count(a))
 s=s.replace(a,b,1)
rep('var N8=class{constructor(A,Q,B=[])',Path(__file__).with_name('projective_trim.js').read_text()+'\nvar N8=class{constructor(A,Q,B=[])')
# material-level clip check for every affected triangle, preserve other source regions/groups
rep('r.kind==="chassisSlot"?true:r.kind==="oldTips"?isPipe:', 'r.kind==="chassisSlot"?true:r.kind==="projection-overlap"?(Array.isArray(rec.o.material)?rec.o.material:[rec.o.material]).some(m=>v34SurfaceMaterial(rec,m)):r.kind==="oldTips"?isPipe:')
rep('const candidates=relevant.filter(r=>hy>=r.y0', 'const candidates=relevant.filter(r=>(r.kind!=="projection-overlap"||v34SurfaceMaterial(rec,Array.isArray(rec.o.material)?rec.o.material[mat]:rec.o.material))&&hy>=r.y0')
# existing spatial filter for projection region should include its actual bounding rectangle
# (axis=x uses broad side threshold; the prism planes enforce exact x/y/z).
rep('if(!eligible&&!intake&&!fascia&&!exhaustPart&&!regions.some','const projection=regions.some(r=>r.kind==="projection-overlap")&&(Array.isArray(rec.o.material)?rec.o.material:[rec.o.material]).some(m=>v34SurfaceMaterial(rec,m));if(!eligible&&!intake&&!fascia&&!projection&&!exhaustPart&&!regions.some')
rep('eligible?regions:regions.filter(r=>r.kind==="oldTips"||(intake&&r.replaceIntake)||(fascia&&r.kind==="bumper-skin"&&!r.lowAero))','eligible?regions:regions.filter(r=>r.kind==="oldTips"||(intake&&r.replaceIntake)||(fascia&&r.kind==="bumper-skin"&&!r.lowAero)||(projection&&r.kind==="projection-overlap"))')
# actual final source geometry, before the measured seating step
rep('CA.v6Trimmed=v6ApplyCuts(CA,IQ.trimPreview),seatFenders(CA,aQ,IQ),','CA.v6Trimmed=v6ApplyCuts(CA,IQ.trimPreview),CA.v35ProjectionCount=0,CA.v6Trimmed=v35ApplyProjectionTrim(CA,aQ,IQ)||CA.v6Trimmed,seatFenders(CA,aQ,IQ),')
# worker exact path has a separate call; don't modify until exact strings validated.
needle='car.v6Trimmed=v6ApplyCuts(car,recipe.trimPreview)'
if needle in s:
 rep(needle,needle+';car.v35ProjectionCount=0;car.v6Trimmed=v35ApplyProjectionTrim(car,aQ,recipe)||car.v6Trimmed')
else:
 print('worker exact path needs manual check')
p.write_text(s)
