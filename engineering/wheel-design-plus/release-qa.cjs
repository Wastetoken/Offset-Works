const {chromium}=require('playwright'),fs=require('fs');
const old=JSON.parse(fs.readFileSync('reference-v1.json')).design;
const cases=[
['reference-v1',old],
['deep-dish',{...old,name:'Deep dish 3 piece',diameter:19,width:12.5,lipDepth:130,offset:-30,spokes:5,pattern:'Classic 5',quality:96,tireEnabled:true,tireWidth:275,tireAspect:30,construction:'Exposed'}],
['layered',{...old,name:'Layered reference',assemblyMode:'Raised face + plate',plateThickness:5,plateSpacing:18,plateBolts:40,plateBoltSize:8,plateHole:5,plateClock:0,quality:96,showLugs:false,cap:true,signature:'None',splitGap:21,rootWidth:22,tipWidth:12,midWidth:15,relief:0,pocketDepths:[10,12,14,12,10],pocketShape:'Round',pocketProfiles:['Round','Round','Round','Round','Round'],hubScallop:55,rotation:54,web:8,finishes:{...old.finishes,cap:{...old.finishes.lugs}}}],
['custom',{...old,name:'Independent sector',assemblyMode:'Two-piece',pattern:'Custom Cut',custom:[[.05,-.25],[.4,-.33],[.9,-.28],[.96,0],[.9,.28],[.4,.33],[.05,.25]],customExtra:[],sectorOverrides:{2:[[[.08,-.18],[.45,-.24],[.85,-.26],[.92,0],[.85,.23],[.45,.3],[.08,.18]]]},twist:14,spokeDepthMid:4,spokeDepth:2,pocketShape:'Round',pocketProfiles:[null,'Hex',null,null,null],quality:96,outerWall:5,innerWall:6,profileOffsets:{inner:{3:[1,1]}},signature:'None'}],
['one-piece',{...old,assemblyMode:'One-piece visual',construction:'Smooth',quality:96,pattern:'Classic 5',lipDepth:65,signature:'None'}]
];
(async()=>{const b=await chromium.launch({executablePath:'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1440,height:900},acceptDownloads:true});let errors=[];p.on('pageerror',e=>errors.push(e.stack));p.on('console',m=>{if(m.type()==='error')console.log('ERROR',m.text())});await p.goto('http://127.0.0.1:8777/wheels/');await p.waitForFunction(()=>window.__offsetWorks,{timeout:90000});let results=[];
for(const [id,design] of cases){
 let start=Date.now();await p.locator('#fileInput').setInputFiles({name:id+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'offset-works-wheel',version:id==='reference-v1'?1:2,design}))});
 await p.waitForFunction(name=>window.__offsetWorks.state().name===name,design.name);await p.waitForTimeout(1900);
 const meta=await p.evaluate(()=>({state:__offsetWorks.state(),d:__offsetWorks.dimensions(),error:window.__offsetWheelBuildError,checks:__offsetWorks.checks(),parts:__offsetWorks.root.children.map(g=>[g.name,g.children.length])}));
 console.log(id,JSON.stringify({error:meta.error,checks:meta.checks,parts:meta.parts}),Date.now()-start);
 if(meta.error){results.push({id,...meta});continue}
 await p.locator('[data-view=front]').click();await p.waitForTimeout(200);await p.screenshot({path:id+'-front.png'});
 if(id==='layered'){await p.locator('[data-view="3d"]').click();await p.waitForTimeout(200);await p.screenshot({path:id+'-perspective.png'});}
 const saved=await Promise.all([p.waitForEvent('download'),p.locator('#save').click()]).then(a=>a[0]);await saved.saveAs(id+'-saved.json');
 const read=JSON.parse(fs.readFileSync(id+'-saved.json'));
 await p.locator('#fileInput').setInputFiles(id+'-saved.json');await p.waitForTimeout(500);
 const same=await p.evaluate(s=>JSON.stringify(__offsetWorks.state())===JSON.stringify(s),read.design);
 const exportStart=Date.now();const dl=await Promise.all([p.waitForEvent('download',{timeout:100000}),p.locator('#export').click()]).then(a=>a[0]);await dl.saveAs(id+'.glb');
 results.push({id,checks:meta.checks,parts:meta.parts,roundTrip:same,d:meta.d,bytes:fs.statSync(id+'.glb').size,exportMs:Date.now()-exportStart});
 console.log('EXPORTED',id,JSON.stringify(results.at(-1)));
}
fs.writeFileSync('qa-results.json',JSON.stringify({results,errors},null,2));console.log('ERRORS',errors);await b.close()
})().catch(e=>{console.error(e);process.exit(1)})
