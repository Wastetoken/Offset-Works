const fs=require('fs'),vm=require('vm'),w={};vm.runInNewContext(fs.readFileSync('wheels/tire.js','utf8').replace('window.OffsetTires={','window.OffsetTires={profile,'),{window:w});
const {profile,fit,defaults}=w.OffsetTires;function cross(a,b,c){return (b.r-a.r)*(c.z-a.z)-(b.z-a.z)*(c.r-a.r)}
let failures=[],n=0,dups=[];
for(let W of [165.1,215.9,266.7,381])for(let width of [155,225,275,415])for(let asp of [25,30,35,50,75])for(let flange of [8,14,20]){
 const d={W,bead:228.6},s={...defaults,tireWidth:width,tireAspect:asp,flange},f=fit(s,d),p=profile(s,d,f);n++;
 for(let j=0;j<p.length;j++){let a=p[j],b=p[(j+1)%p.length];if(Math.hypot(a.r-b.r,a.z-b.z)<1e-7)dups.push({W,width,asp,flange,j});}
 for(let j=0;j<p.length;j++)for(let k=j+2;k<p.length;k++){if(j===0&&k===p.length-1)continue;const a=p[j],b=p[(j+1)%p.length],c=p[k],e=p[(k+1)%p.length];if(cross(a,b,c)*cross(a,b,e)<-1e-10&&cross(c,e,a)*cross(c,e,b)<-1e-10)failures.push({W,width,asp,flange,j,k,regions:[a.region,b.region,c.region,e.region]});}
}
console.log('cases',n,'crossings',failures.length,failures.slice(0,8),'duplicates',dups.length,dups.slice(0,8));if(failures.length||dups.length)process.exit(1)
