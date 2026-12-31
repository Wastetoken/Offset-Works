const assert=require("node:assert/strict"),kA=(x,a,b)=>Math.max(a,Math.min(b,x)),bA=(a,b,t)=>a+(b-a)*t;
const v13ZoneDefs={frontFlareR:{family:"frontFlare"},rearFlareR:{family:"rearFlare"}},v13Cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function v13FenderParameters(A,Q,family){return {z:A.rZ,y:A.ry,K:A.K}}
const v36IsFender=key=>v13ZoneDefs[key]?.family==="frontFlare"||v13ZoneDefs[key]?.family==="rearFlare";
function v36OpenSimple(p){
 if(!Array.isArray(p)||p.length<3||p.length>160||p.some(q=>!Array.isArray(q)||q.length!==2||q.some(x=>!Number.isFinite(x)||Math.abs(x)>30)))return false;
 const eps=1e-8, on=(a,b,c)=>Math.abs(v13Cross(a,b,c))<eps&&c[0]>=Math.min(a[0],b[0])-eps&&c[0]<=Math.max(a[0],b[0])+eps&&c[1]>=Math.min(a[1],b[1])-eps&&c[1]<=Math.max(a[1],b[1])+eps;
 for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1];if(Math.hypot(a[0]-b[0],a[1]-b[1])<.001)return false;
  for(let j=i+2;j<p.length-1;j++){const c=p[j],d=p[j+1];if(v13Cross(a,b,c)*v13Cross(a,b,d)<-eps*eps&&v13Cross(c,d,a)*v13Cross(c,d,b)<-eps*eps||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b))return false}
 }
 return true;
}
function v36OpenPath(key,p,A){
 if(!v36IsFender(key)||!p||!A)return p;
 const front=v13ZoneDefs[key].family==="frontFlare",z=front?A.fZ:A.rZ,y=front?A.fy:A.ry;
 // Old guides appended the hub as a fake polygon vertex. Migrate only that
 // exact legacy sentinel; do not delete a deliberate ordinary endpoint.
 if(p.length>=4&&Math.hypot(p.at(-1)[0]-z,p.at(-1)[1]-y)<.003)p=p.slice(0,-1);
 return p;
}
function v36TraceModel(key,p,A,Q){
 p=v36OpenPath(key,p,A);
 const {z,y,K}=v13FenderParameters(A,Q,v13ZoneDefs[key].family),r=K+.008;
 if(!v36OpenSimple(p))return {p,bad:[],error:"Draw at least 3 distinct points in path order, without crossing the attachment curve."};
 if(p[0][0]<p.at(-1)[0])p=p.slice().reverse();
 const bad=[],clearance=p.slice(0,-1).map((a,i)=>{let b=p[i+1],dx=b[0]-a[0],dy=b[1]-a[1],t=kA(((z-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy),0,1),x=a[0]+dx*t,h=a[1]+dy*t,miss=r-Math.hypot(x-z,h-y);if(miss>1e-6)bad.push({i,point:[x,h],mm:miss*1000});return miss});
 const angle=q=>{let a=Math.atan2(q[1]-y,q[0]-z);return a<-Math.PI/2?a+2*Math.PI:a};
 const O=angle(p[0]),R=angle(p.at(-1));
 if(bad.length)return {p,bad,O,R,error:"Red segment intersects wheel clearance by "+Math.ceil(Math.max(...bad.map(x=>x.mm)))+" mm. Move the highlighted segment outward."};
 if(!(p[0][0]>z&&p.at(-1)[0]<z&&R-O>.45&&R-O<Math.PI*1.7))return {p,bad:[],O,R,error:"Place one endpoint on each side of the wheel, following the desired upper attachment path."};
 const lengths=[0];for(let j=1;j<p.length;j++)lengths.push(lengths.at(-1)+Math.hypot(p[j][0]-p[j-1][0],p[j][1]-p[j-1][1]));
 const point=a=>{let t=kA(a,0,1)*lengths.at(-1),i=0;while(i<lengths.length-2&&lengths[i+1]<t)i++;let u=(t-lengths[i])/(lengths[i+1]-lengths[i]);return [bA(p[i][0],p[i+1][0],u),bA(p[i][1],p[i+1][1],u)]};
 return {p,bad:[],O,R,point,error:""};
}
let pass=0;
for(let i=0;i<420;i++){const K=.19+(i%30)*.011,y=.22+(i%10)*.024,z=-1.1+(i%9)*.07,A={rZ:z,ry:y,K},Q={};const start=-.6+(i%11)*.07,end=Math.PI+.55-(i%9)*.065,n=8+(i%28),R=K+.09;
const p=Array.from({length:n},(_,j)=>{const a=bA(start,end,j/(n-1)),r=R+.02*Math.sin(a*3+i);return [z+r*Math.cos(a),y+r*Math.sin(a)]});
const m=v36TraceModel("rearFlareR",p,A,Q);assert.equal(m.error,"");assert.deepEqual(m.point(0),p[0]);assert.ok(Math.hypot(m.point(1)[0]-p.at(-1)[0],m.point(1)[1]-p.at(-1)[1])<1e-12);assert.equal(v36TraceModel("rearFlareR",p.slice().reverse(),A,Q).error,"");assert.equal(v36TraceModel("rearFlareR",p.concat([[z,y]]),A,Q).error,"");
const q=p.map(v=>v.slice());q[Math.floor(n/2)]=[z,y+K*.8];assert.ok(v36TraceModel("rearFlareR",q,A,Q).bad.length>0);pass++}
console.log(JSON.stringify({arbitraryWheelAndEndpointCases:pass,reverse:pass,legacy:pass,actualSegmentViolations:pass}));
