const {chromium}=require('playwright'),fs=require('fs');
(async()=>{
 const b=await chromium.launch({executablePath:'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:1440,height:900},acceptDownloads:true}),errors=[],checks={};
 p.on('pageerror',e=>{errors.push(e.stack);console.log(e.message)});
 await p.route('**/wheels/',async route=>{const rsp=await route.fetch();let html=await rsp.text();html=html.replace('window.__offsetWorks={','window.__cadQAPoints=()=>Ci;window.__offsetWorks={');await route.fulfill({response:rsp,body:html})});
 await p.goto('http://127.0.0.1:8776/wheels/');await p.waitForFunction(()=>window.__offsetWorks);
 const old=JSON.parse(fs.readFileSync('reference-v1.json')).design;
 const shape={...old,name:'UI edit test',pattern:'Custom Cut',quality:96,windowRound:0,cornerRadius:0,custom:[[.15,-.4],[.45,-.4],[.45,-.15],[.15,-.15]],customExtra:[[[.2,.05],[.55,.05],[.55,.25],[.2,.25]]],signature:'None'};
 async function load(d){await p.locator('#fileInput').setInputFiles({name:'case.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'offset-works-wheel',version:2,design:d}))});await p.waitForTimeout(500)}
 const state=()=>p.evaluate(()=>__offsetWorks.state());
 await load(shape);await p.locator('[data-tab=cad]').click();await p.locator('#cadSector').selectOption('2');await p.waitForTimeout(500);
 let points=await p.evaluate(()=>__cadQAPoints().points),box=await p.locator('#drawing').boundingBox();let entry=points[1];await p.mouse.move(box.x+entry.x,box.y+entry.y);await p.mouse.down();await p.mouse.move(box.x+entry.x+3,box.y+entry.y-2,{steps:5});await p.mouse.up();await p.waitForTimeout(600);
 const after=await state();checks.directAsymmetricHandle=!!after.sectorOverrides[2]&&JSON.stringify(after.custom)===JSON.stringify(shape.custom);
 await p.locator('#undo').click();await p.waitForTimeout(300);checks.undo=!((await state()).sectorOverrides[2]);await p.locator('#redo').click();await p.waitForTimeout(300);checks.redo=!!(await state()).sectorOverrides[2];
 await p.locator('[data-tab=cad]').click();await p.locator('#cadSector').selectOption('-1');await p.locator('#cadCutterShift').fill('-30');await p.locator('#cadUnion').click();await p.waitForTimeout(500);checks.union=(await state()).customExtra.length===0;console.log('UNION',checks.union,(await state()).custom);
 await load(shape);await p.locator('[data-tab=cad]').click();await p.locator('#cadCutterShift').fill('-30');await p.locator('#cadSubtract').click();await p.waitForTimeout(500);checks.difference=(await state()).customExtra.length===0;console.log('DIFF',checks.difference,(await state()).custom);
 await p.locator('#cadReferenceFile').setInputFiles('testref.png');await p.waitForTimeout(500);checks.imageOverlay=(await state()).referenceImage.startsWith('data:image/jpeg');await p.locator('#referenceOpacity-n').fill('25');await p.locator('#referenceOpacity-n').press('Tab');checks.opacity=(await state()).referenceOpacity===25;
 // Actual profile handle drag; use only public canvas hit coordinates calculated by UI itself.
 await p.locator('#cadInner').click();await p.locator('#cadCanvas').scrollIntoViewIfNeeded();const cp=await p.locator('#cadCanvas').evaluate(c=>({p:c._cad.pos(c._cad.points[3]),w:c.width,h:c.height}));const cb=await p.locator('#cadCanvas').boundingBox();await p.mouse.move(cb.x+cp.p[0]*cb.width/cp.w,cb.y+cp.p[1]*cb.height/cp.h);await p.mouse.down();await p.mouse.move(cb.x+cp.p[0]*cb.width/cp.w+2,cb.y+cp.p[1]*cb.height/cp.h-2,{steps:4});await p.mouse.up();await p.waitForTimeout(500);console.log("PROFILE",JSON.stringify((await state()).profileOffsets));checks.axialHandle=Object.keys((await state()).profileOffsets.inner||{}).length>0;
 await p.locator('[data-pocket="1"]').selectOption('Hex');await p.waitForTimeout(500);checks.independentPocket=(await state()).pocketProfiles[1]==='Hex';
 await p.locator('[data-seat="1"]').fill('10');await p.locator('[data-seat="1"]').press('Tab');checks.independentSeat=(await state()).pocketDepths[1]===10;
 await p.locator('[data-tab=cad]').click();await p.locator('[data-key=assemblyMode]').selectOption('Raised face + plate');await p.waitForTimeout(500);await p.locator('#plateHole-n').fill('8');await p.locator('#plateHole-n').press('Tab');await p.locator('#plateBoltSize-n').fill('5');await p.locator('#plateBoltSize-n').press('Tab');await p.waitForTimeout(500);checks.invalidFeedback=await p.locator('#cadInfo').innerText();checks.invalidExport=await p.evaluate(async()=>{try{await __offsetWorks.exportGLB('bridge');return false}catch(e){return e.message.includes('drill')}}); 
 console.log(checks);fs.writeFileSync('ui-checks.json',JSON.stringify({checks,errors},null,2));await b.close();
})().catch(e=>{console.error(e);process.exit(1)})
