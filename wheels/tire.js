/* Offset Works — Parametric visual tire generator. All lengths in mm.
   Brand lettering is plain-text user-selected identification; the original
   procedural tread families are not replicas of named commercial products. */
(() => {
 const TAU=Math.PI*2, clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), mix=(a,b,t)=>a+(b-a)*t;
 const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
 const brands=['OFFSET','MICHELIN','BRIDGESTONE','YOKOHAMA','TOYO TIRES','FALKEN','NITTO','PIRELLI','DUNLOP','GOODYEAR','CONTINENTAL','HANKOOK','KUMHO','FEDERAL','MAXXIS','NEXEN','BFGOODRICH','ACHILLES','GT RADIAL','UNBRANDED'];
 const patterns=['Street asymmetric','Directional sport','Semi-slick','Competition slick','All-terrain'];
 const lettering=['Molded black','White raised','Muted grey','None'];
 const defaults={tireEnabled:false,tirePrivate:false,tireBrand:'TOYO TIRES',tirePattern:'Street asymmetric',tireWidth:235,tireAspect:30,tireDepth:7,tireWear:0,tireLettering:'Molded black',tireRubber:0.82};
 // Original catalog designs. The eight patterns are authored as distinct
 // drainage/layout families, not imported assets, traced texture maps or replicas.
 const catalog={
  falken_azenis_rt615k_tire:{brand:'FALKEN',model:'AZENIS RT615K+',style:'Staggered zigzag ribs',depth:6.3,pitch:74},
  'federal_595rs-rr_tire':{brand:'FEDERAL',model:'595RS-RR',style:'Directional flame channels',depth:5.5,pitch:48},
  gt_radial_champiro_sx2_rs_tire:{brand:'GT RADIAL',model:'CHAMPIRO SX2 RS',style:'Twin rails & offset shoulder slots',depth:5.8,pitch:49},
  kenda_vezda_uhp_max_kr20a_tire:{brand:'KENDA',model:'VEZDA KR20A',style:'Swept diagonal rib channels',depth:6.7,pitch:46},
  kumho_ecsta_v730_tire:{brand:'KUMHO',model:'ECSTA V730',style:'Asymmetric three-rib competition',depth:5.3,pitch:53},
  nexen_nfera_sur4g_tire:{brand:'NEXEN',model:'N’FERA SUR4G',style:'Long swept asymmetric grooves',depth:6.0,pitch:52},
  nitto_nt555_g2_tire:{brand:'NITTO',model:'NT555 G2',style:'Four straight water rails',depth:7.2,pitch:45},
  toyo_proxes_r888r:{brand:'TOYO TIRES',model:'PROXES R888R',style:'Wide asymmetric semi-slick blocks',depth:5.4,pitch:95}
 };
 const spec=s=>catalog[s.tireModel]||null;
 const catalogState=s=>{const a=spec(s);return a?{...s,tireBrand:a.brand,tirePattern:a.style}:s};
 function fit(s,d){
  const requested=+s.tireWidth, min=s.tirePrivate?d.W+4:Math.max(155,d.W*.72), max=d.W+85;
  const section=clamp(requested,min,max);
  const height=Math.max(s.tireAspect*.01*section,s.flange+24);
  const outer=d.bead+height;
  const depth=s.tirePattern==='Competition slick'&&!spec(s)?0:Math.min(s.tireDepth*(1-.0085*s.tireWear),height*.19);
  return {section,height,outer,depth,diameter:2*outer,requested,bead:d.bead,width:d.W,stretchMm:Math.max(0,d.W-section),mountedWidth:Math.max(d.W+2,section),aspect:100*height/section,label:`${Math.round(section)}/${Math.round(100*height/section)} R${s.diameter}`};
 }
 // Smooth periodic groove profiles. Shoulder slots taper naturally into the
 // sidewall; depth and pitch are millimeter-scaled rather than UV dependent.
 function groove(x,y,pattern,pitch){
  const ax=Math.abs(x), p=((y%pitch)+pitch)%pitch/pitch;
  const wave=(a,b,w)=>1-smooth(w*.42,w,Math.abs(a-b));
  const line=(offset,slant,width)=>{let q=((p+offset+slant*x)%1+1)%1;return 1-smooth(width*.45,width,Math.min(q,1-q))};
  if(pattern==='Competition slick')return 0;
  let g=0;
  if(pattern==='Semi-slick'){
   for(const c of [-.27,.31])g=Math.max(g,wave(x,c,.055));
   g=Math.max(g,line(.19,.58,.105)*smooth(.49,.83,ax),line(.7,-.35,.085)*smooth(.52,.93,ax));
  }else if(pattern==='Directional sport'){
   g=Math.max(wave(x,0,.045),wave(ax,.49,.055),line(.5,-.64*Math.sign(x||1),.118)*smooth(.06,.19,ax),line(.12,.77*Math.sign(x||1),.09)*smooth(.54,.9,ax));
  }else if(pattern==='All-terrain'){
   g=Math.max(wave(ax,.45,.073),wave(x,0,.055),line(.28,.37,.115),line(.72,-.52,.088)*smooth(.55,.8,ax));
  }else{
   for(const c of [-.61,-.18,.23,.63])g=Math.max(g,wave(x,c,.055));
   const outer=smooth(.23,.48,ax);
   g=Math.max(g,line(x<0?.10:.42,x<0?.48:-.37,.112)*smooth(.46,.62,ax),line(x<0?.64:.15,-.30,.085)*smooth(.16,.27,ax)*(1-smooth(.48,.61,ax)),line(.75,.67,.075)*smooth(.72,.90,ax));
  }
  return g*(1-smooth(.94,1.12,ax));
 }
 // Normalized periodic channels. Curved slanted strokes are analytic and
 // physically recessed; the shoulder breaks remain continuous across the seam.
 function catalogGroove(x,y,id,pitch){
  const p=((y%pitch)+pitch)%pitch/pitch, ax=Math.abs(x);
  const rail=(c,w=.055)=>1-smooth(w*.52,w,Math.abs(x-c));
  const path=(a,b,phase,slope,bend,width,weight=1)=>{
   const u=clamp((x-a)/(b-a),0,1),v=phase+slope*u+bend*Math.sin(Math.PI*u);
   const d=Math.abs(((p-v+.5)%1+1)%1-.5);
   const end=smooth(0,.07,u)*(1-smooth(.93,1,u));
   return (1-smooth(width*.61,width,d))*end*weight;
  };
  const saw=(c,shift,w)=>rail(c+shift*(1-4*Math.abs(p-.5)),w);
  let g=0;const add=(...a)=>g=Math.max(g,...a);
  switch(id){
   case 'falken_azenis_rt615k_tire':
    add(saw(-.30,.095,.060),saw(.10,.10,.060),rail(.58,.043),path(-1,-.26,.10,.26,-.10,.083),path(-1,-.26,.58,.23,-.10,.083),path(.14,.62,.11,.38,.02,.068),path(.14,.62,.65,.25,.04,.064),path(.58,1,.30,.17,-.03,.078),path(.58,1,.80,.17,-.03,.076));break;
   case 'federal_595rs-rr_tire':
    add(path(-1,-.06,.02,.69,-.20,.094),path(.06,1,.84,-.78,-.14,.094),path(-.91,-.51,.58,.26,-.07,.048,.65),path(.48,.94,.71,-.22,.08,.048,.65));break;
   case 'gt_radial_champiro_sx2_rs_tire':
    add(rail(-.49,.066),rail(-.08,.059),rail(.19,.057),rail(.48,.026),path(-1,-.49,.21,.16,.03,.084),path(-.49,-.08,.11,.53,-.05,.052),path(.48,1,.75,.28,-.035,.065));break;
   case 'kenda_vezda_uhp_max_kr20a_tire':
    add(rail(-.13,.064),rail(.13,.064),path(-1,-.13,.08,.86,-.24,.086),path(.13,1,.90,-.86,-.24,.086),path(-.89,-.67,.56,.08,.02,.065),path(.67,.91,.39,-.09,.025,.065));break;
   case 'kumho_ecsta_v730_tire':
    add(rail(-.38,.028),rail(0,.077),rail(.62,.032),path(-1,-.38,.16,.34,-.20,.053),path(-.38,-.04,.72,.12,.01,.046,.77),path(.08,.62,.29,.25,.03,.056),path(.62,1,.40,.17,.025,.041));break;
   case 'nexen_nfera_sur4g_tire':
    add(rail(-.19,.045),rail(.19,.045),path(-1,-.29,.08,.88,-.18,.085),path(.29,1,.88,-.85,-.18,.085),path(-.33,-.19,.74,.17,-.03,.028,.70),path(.19,.33,.61,-.17,.03,.028,.70));break;
   case 'nitto_nt555_g2_tire':
    add(rail(-.66,.063),rail(-.25,.089),rail(.25,.089),rail(.66,.063),path(-1,-.66,.10,.12,.01,.095),path(-.66,-.25,.29,.60,.02,.081),path(.25,.66,.80,-.60,.02,.081),path(.66,1,.90,-.12,.01,.095),path(-.60,-.38,.73,.11,.04,.034,.70),path(.38,.60,.31,-.11,-.04,.034,.70));break;
   case 'toyo_proxes_r888r':
    add(rail(-.17,.057),path(-.89,-.43,.02,-.37,.065,.072),path(.10,.97,.91,-1.02,-.18,.108));break;
  }
  return g*(1-smooth(.97,1.14,ax));
 }
 function profile(s,d,f){
  // Beads are on the wheel's bead seats, below the rolled rim flange.
  // The sidewall opens around the flange, not through the wheel barrel.
  const r=f.bead, R=f.outer, h=f.height, z=d.W/2, b=f.section/2, flange=s.flange;
  const shoulder=Math.min(b*.94,b-5), maxZ=Math.max(z+1,b);
  const a=[];
  const push=(rad,axial,region)=>a.push({r:rad,z:axial,region});
  const cubic=(p0,p1,p2,p3,t)=>{let v=1-t;return v*v*v*p0+3*v*v*t*p1+3*v*t*t*p2+t*t*t*p3};
  // Traverse the outboard bead, sidewall, tread, inboard sidewall, inner cavity.
  const side=(sign,reverse=false)=>{
   let v=[];
   const bulge=f.stretchMm>0?mix(z+1,b,.70):b;
   const B=[ [r-1,z-9],[r+flange+2,z+1],[r+Math.max(h*.48,flange+2+Math.max(4,h*.08)),bulge],[R-h*.14,Math.min(maxZ,shoulder+5)],[R-h*.035,shoulder],[R,shoulder*.90] ];
   // Catmull-Rom interpolation avoids flat facets at the shoulder.
   for(let j=0;j<B.length-1;j++)for(let k=0;k<8;k++){
    const t=k/8, p0=B[Math.max(0,j-1)],p1=B[j],p2=B[j+1],p3=B[Math.min(B.length-1,j+2)];
    const p=p1.map((x,i)=>cubic(x,x+(p2[i]-p0[i])/6,p2[i]-(p3[i]-x)/6,p2[i],t));
    v.push({r:clamp(p[0],p1[0],p2[0]),z:sign*Math.min(maxZ,p[1]),region:j>=4?'shoulder':'side'});
   }
   v.push({r:R,z:sign*shoulder*.90,region:'tread'});
   if(reverse)v.reverse();
   return v;
  };
  a.push(...side(1));
  const crownWidth=shoulder*.90;
  for(let j=1;j<110;j++){
   let u=1-2*j/110;
   push(R-Math.pow(Math.abs(u),4)*h*.012,crownWidth*u,'tread');
  }
  a.push(...side(-1,true));
  // Inset cavity sampled against the positive outer sidewall at each
  // radius. This avoids both fixed-envelope intersections on narrow/tall
  // sizes and local normal-offset loops at the tight bead fillet.
  const skin=a.slice(0,41),innerTop=R-f.depth-7-h*.015;
  const zAt=rad=>{
   let axial=Infinity;
   for(let j=0;j<skin.length-1;j++){
    const p=skin[j],q=skin[j+1];if(rad<Math.min(p.r,q.r)||rad>Math.max(p.r,q.r)||Math.abs(q.r-p.r)<1e-8)continue;
    axial=Math.min(axial,mix(p.z,q.z,(rad-p.r)/(q.r-p.r)));
   }
   return Number.isFinite(axial)?axial:shoulder;
  };
  const wall=[];
  for(let k=0;k<=24;k++){
   const t=k/24,rad=mix(r-1,innerTop,t);
   wall.push([rad,Math.max(1,zAt(rad)-5-2*smooth(.65,1,t))]);
  }
  for(const [rad,axial] of wall)push(rad,-axial,'inner');
  for(let k=wall.length-1;k>=0;k--)push(wall[k][0],wall[k][1],'inner');
  return a;
 }
 function factory(T){
  const cache=new Map();
  function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
  function maps(s,f,side){
   const key=JSON.stringify([side,s.tireBrand,s.tireModel,s.tireLettering,f.label,s.tireWear,s.tirePattern,s.tireRubber]);
   if(cache.has(key))return cache.get(key);
   const w=side?2048:1024,h=side?256:256, c=canvas(w,h), n=canvas(w,h), rough=canvas(w,h), height=canvas(w,h), hc=height.getContext('2d',{willReadFrequently:true}), ctx=c.getContext('2d'),rc=rough.getContext('2d');
   hc.fillStyle='#101010';hc.fillRect(0,0,w,h);
   if(side){
    // Text is molded into the rubber via a tangent-space height map and
    // matching restrained color variation, not a floating decal plane.
    hc.font='bold italic 94px Arial, sans-serif';hc.textAlign='center';hc.textBaseline='middle';hc.fillStyle='#c5c5c5';
    if(s.tireBrand!=='UNBRANDED'&&s.tireLettering!=='None')hc.fillText(s.tireBrand,w*.25,106,w*.39);
    if(spec(s)&&s.tireLettering!=='None'){hc.font='bold italic 40px Arial, sans-serif';hc.fillText(spec(s).model,w*.25,168,w*.36);}
    hc.save();hc.translate(w*.75,128);hc.rotate(Math.PI);hc.font='bold 67px Arial, sans-serif';hc.fillText(f.label,0,0,w*.32);hc.font='bold 24px Arial, sans-serif';hc.fillText('OUTSIDE  •  RADIAL',0,80,w*.30);hc.restore();
    hc.font='bold 21px Arial, sans-serif';hc.fillText('RADIAL  •  TUBELESS  •  OUTSIDE',w*.25,213,w*.32);
    hc.fillStyle='#565656';
    for(const y of [15,28,236,244])hc.fillRect(0,y,w,2);
    for(let k=0;k<w;k+=28){hc.fillRect(k,42,1.5,16);hc.fillRect(k,223,1.5,8)}
   }
   const letters=hc.getImageData(0,0,w,h).data, color=ctx.createImageData(w,h), normal=n.getContext('2d').createImageData(w,h), rm=rc.createImageData(w,h);
   const seed=(x,y)=>{let a=(Math.imul(x+31,1597334677)^Math.imul(y+47,3812015801))|0;a=Math.imul(a^(a>>>16),0x45d9f3b);return ((a^(a>>>16))>>>0)/4294967295};
   const value=(x,y)=>letters[((y+h)%h*w+(x+w)%w)*4]/255;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const j=(y*w+x)*4,q=seed(x,y),mark=side?smooth(.12,.77,value(x,y)):0;
    const v=(side?30:33)+q*5.5+Math.sin(x*.191+y*.22)*.45+Math.sin(x*.035+y*.055)*.6 +s.tireWear*.07;
    const brandInk=side&&x>w*.065&&x<w*.435&&y>71&&y<176;
    const paint=brandInk&&s.tireLettering==='White raised'?215:brandInk&&s.tireLettering==='Muted grey'?118:v+8;
    const shade=side?mix(v,paint,mark):v;
    color.data.set([shade,shade*.988,shade*.964,255],j);
    const noiseX=(seed(x+1,y)-seed(x-1,y))*.045,noiseY=(seed(x,y+1)-seed(x,y-1))*.045;
    const dx=side?(value(x+1,y)-value(x-1,y))*1.3:0,dy=side?(value(x,y+1)-value(x,y-1))*.80:0;
    const a=-dx+noiseX,b=dy+noiseY,l=Math.hypot(a,b,1);
    normal.data.set([127.5+127.5*a/l,127.5+127.5*b/l,127.5+127.5/l,255],j);
    const roughness=clamp((side?220:236)+(q-.5)*15+s.tireWear*.12-mark*17,0,255);rm.data.set([255,roughness,0,255],j);
   }
   ctx.putImageData(color,0,0);n.getContext('2d').putImageData(normal,0,0);rc.putImageData(rm,0,0);
   const tex=(image,srgb=false)=>{let m=new T.CanvasTexture(image);m.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;m.anisotropy=8;m.wrapS=T.RepeatWrapping;return m;};
   const result={map:tex(c,true),normalMap:tex(n),roughnessMap:tex(rough)};
   cache.set(key,result);if(cache.size>12){const [k,v]=cache.entries().next().value;for(const t of Object.values(v))t.dispose();cache.delete(k)}
   return result;
  }
  function material(s,f,side){
   const m=new T.MeshStandardMaterial({name:side?'Tire sidewall rubber':'Tire tread rubber',color:0xffffff,metalness:0,roughness:s.tireRubber, ...maps(s,f,side)});
   m.normalScale.setScalar(side?.64:.32);m.userData={role:'tireRubber',physicalMaterial:'dielectric rubber'};return m;
  }
  function create(s,d,photo=false){
   s=catalogState(s);const a=spec(s),f=fit(s,d),profilePts=profile(s,d,f),P=profilePts.length,pitches=Math.max(32,Math.round(TAU*f.outer/(a?.pitch||(s.tirePattern==='All-terrain'?50:36)))),N=pitches*(photo?48:matchMedia('(max-width:900px)').matches?24:32);
   const vertices=[],uv=[],colors=[],index=[],groups=[];
   const pitch=TAU*f.outer/pitches;
   const treadHalf=Math.max(...profilePts.filter(p=>p.region==='tread').map(p=>Math.abs(p.z)));
   // UV sidewall uses the actual band from bead to shoulder, both sides.
   for(let i=0;i<=N;i++){
    const u=i/N,theta=u*TAU, cs=Math.cos(theta),sn=Math.sin(theta);
    for(let j=0;j<=P;j++){
     const p=profilePts[j%P],x=p.z/treadHalf;
     const tread=p.region==='tread'||p.region==='shoulder';
     let depth=tread?(a?catalogGroove(x,u*TAU*f.outer,s.tireModel,pitch):groove(x,u*TAU*f.outer,s.tirePattern,pitch))*f.depth:0;
     if(p.region==='shoulder')depth*=smooth(1.15,1.0,Math.abs(x));
     const rr=p.r-depth;
     vertices.push(rr*cs,rr*sn,p.z);
     const v=p.region==='side'?clamp((p.r-f.bead)/(f.height*.97),0,1):clamp(.5+.5*x,0,1);
     let uu=p.region==='side'?(p.z>0?.5-u:u):u;
     uv.push(uu,v);
     const shade=1-depth/Math.max(1,f.depth)*.32;
     colors.push(shade,shade,shade);
    }
   }
   for(let type=0;type<3;type++){
    const start=index.length;
    for(let i=0;i<N;i++)for(let j=0;j<P;j++){
     const p=profilePts[j],q=profilePts[(j+1)%P],typeOf=p.region==='inner'||q.region==='inner'?2:p.region==='side'&&q.region==='side'?0:1;
     if(typeOf!==type)continue;
     const a=i*(P+1)+j,b=a+1,c=a+P+1,e=c+1;
     index.push(a,b,c,b,e,c);
    }
    groups.push([start,index.length-start,type]);
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(index);g.computeVertexNormals();
   // Average periodic seam normals without welding discontinuous UVs.
   const nm=g.attributes.normal;
   function join(a,b){let x=nm.getX(a)+nm.getX(b),y=nm.getY(a)+nm.getY(b),z=nm.getZ(a)+nm.getZ(b),l=Math.hypot(x,y,z)||1;nm.setXYZ(a,x/l,y/l,z/l);nm.setXYZ(b,x/l,y/l,z/l)}
   for(let j=0;j<=P;j++)join(j,N*(P+1)+j);for(let i=0;i<=N;i++)join(i*(P+1),i*(P+1)+P);
   groups.forEach(a=>g.addGroup(...a));g.computeBoundingBox();g.computeBoundingSphere();
   const mat=[material(s,f,true),material(s,f,false),new T.MeshStandardMaterial({name:'Tire inner liner',color:0x232323,metalness:0,roughness:.91})];mat.forEach(m=>m.vertexColors=true);
   const mesh=new T.Mesh(g,mat);mesh.name='Tire | '+s.tireBrand+' '+f.label;mesh.castShadow=true;mesh.receiveShadow=true;
   mesh.userData={role:'tire',brand:s.tireBrand,tread:s.tirePattern,factoryCatalog:s.tireModel||null,catalogModel:a?.model||null,source:'Original Offset parametric geometry',sectionWidthMm:f.section,aspectRatio:f.aspect,overallDiameterMm:f.diameter,treadDepthMm:f.depth,visualDesignOnly:true};
   return mesh;
  }
  return {create,fit,defaults,brands,patterns,lettering,catalog};
 }
 window.OffsetTires={factory,fit,defaults,brands,patterns,lettering,catalog};
})();
