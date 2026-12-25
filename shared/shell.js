(() => {
  'use strict';
  const NS='offset-works/v1', ORIGIN=location.origin, ids=['wheels','body','tunnel'];
  const names={wheels:'Wheel Studio',body:'Body Lab',tunnel:'Wind Tunnel'};
  const frames=new Map(), ready=new Set(), photoReady=new Set(), photoOpen=new Set();
  let current=null, operation=null;
  const $=id=>document.getElementById(id), tabs=[...document.querySelectorAll('[data-app]')];
  const status=(message,level='')=>{$('status').textContent=message;$('status').dataset.level=level};
  const post=(id,msg,transfer=[])=>frames.get(id)?.contentWindow.postMessage({ns:NS,...msg},ORIGIN,transfer);
  function makeFrame(id, handoff=false){
    if(frames.has(id))return frames.get(id);
    const f=document.createElement('iframe');f.id='frame-'+id;f.title=names[id];
    f.src=id+'/index.html'+(handoff?'?handoff=1':'');
    f.setAttribute('role','tabpanel');f.setAttribute('aria-labelledby','tab-'+id);
    frames.set(id,f);$('main').prepend(f);return f;
  }
  function refresh(){
    $('axle').classList.toggle('hidden',current!=='wheels');
    const ph=$('photoMode');ph.disabled=!photoReady.has(current)||!ready.has(current);ph.setAttribute('aria-pressed',String(photoOpen.has(current)));ph.querySelector('span').textContent=photoOpen.has(current)?'Exit Photo Mode':'Photo Mode';
    $('send').classList.toggle('hidden',current==='tunnel');
    $('send').textContent=current==='wheels'?'Send to Body Lab →':'Send to Wind Tunnel →';
    $('send').disabled=!!operation||!ready.has(current)||ORIGIN==='null';
    $('loading').classList.toggle('hidden',ready.has(current));
    for(const b of tabs){const on=b.dataset.app===current;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;}
    for(const [id,f] of frames){const on=id===current;f.classList.toggle('active',on);f.inert=!on;f.setAttribute('aria-hidden',String(!on));if(ready.has(id))post(id,{type:'active',active:on});}
  }
  function show(id, handoff=false){
    if(!ids.includes(id))return;current=id;makeFrame(id,handoff);
    if(location.hash!=='#'+id)history.replaceState(null,'','#'+id);
    if(!operation)status(ready.has(id)?names[id]+' · ready':'Opening '+names[id]+'…');
    refresh();
  }
  function finish(text,level){if(operation){clearTimeout(operation.timer);operation=null;}status(text,level);refresh()}
  function begin(){
    if(operation||!ready.has(current)||!['wheels','body'].includes(current))return;
    const from=current,to=from==='wheels'?'body':'tunnel',command=from==='wheels'?'wheel':'vehicle';
    const id=crypto.randomUUID?crypto.randomUUID():String(Date.now())+'-'+Math.random();
    const options={axle:$('axle').value};operation={id,from,to,command,options,stage:'export',timer:setTimeout(()=>finish('Handoff timed out. Retry when both studios are ready.','error'),180000)};
    status('Preparing '+(command==='wheel'?'wheel GLB…':'stock + cut host + kit GLBs…'));refresh();post(from,{type:'export',id,command,options});
  }
  function deliver(){
    if(!operation||operation.stage!=='queued'||!ready.has(operation.to))return;
    const o=operation;o.stage='import';
    status('Importing into '+names[o.to]+'…');post(o.to,{type:'import',id:o.id,command:o.command,meta:o.meta,buffers:o.buffers},o.buffers);o.buffers=null;
  }
  addEventListener('message',e=>{
    if(e.origin!==ORIGIN||ORIGIN==='null'||e.data?.ns!==NS)return;
    const from=[...frames].find(([,f])=>e.source===f.contentWindow)?.[0];if(!from)return;
    const m=e.data;
    if(m.type==='photo-ready'){photoReady.add(from);refresh();return;}
    if(m.type==='photo-state'){if(m.active)photoOpen.add(from);else photoOpen.delete(from);refresh();return;}
    if(m.type==='ready'){ready.add(from);refresh();if(operation)deliver();else if(from===current)status(names[from]+' · ready','ok');return;}
    const o=operation;if(!o||m.id!==o.id)return;
    if(m.type==='failure'&&((o.stage==='export'&&from===o.from)||(o.stage==='import'&&from===o.to))){finish(m.error||'Handoff failed','error');return;}
    if(m.type==='payload'&&o.stage==='export'&&from===o.from){
      const required=o.command==='wheel'?1:3;
      if(!Array.isArray(m.buffers)||m.buffers.length!==required||!m.buffers.every(b=>b instanceof ArrayBuffer&&b.byteLength>=20)||!m.meta||typeof m.meta!=='object'){finish('Invalid handoff payload','error');return;}
      o.meta=m.meta;o.buffers=m.buffers;o.stage='queued';
      status('Opening '+names[o.to]+' for transfer…');show(o.to,true);deliver();
    } else if(m.type==='complete'&&o.stage==='import'&&from===o.to){
      finish((typeof m.detail==='string'?m.detail:'Transfer complete')+' · ready','ok');
    }
  });
  tabs.forEach(b=>{b.onclick=()=>show(b.dataset.app);b.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const i=ids.indexOf(b.dataset.app),j=e.key==='Home'?0:e.key==='End'?2:(i+(e.key==='ArrowRight'?1:2))%3;show(ids[j]);tabs[j].focus();}}});
  $('photoMode').onclick=()=>{if(photoReady.has(current))post(current,{type:'photo-toggle'});};$('send').onclick=begin;addEventListener('hashchange',()=>show(ids.includes(location.hash.slice(1))?location.hash.slice(1):'wheels'));
  if(ORIGIN==='null'){status('Serve this folder over HTTP or Vercel to enable handoffs.','error');}
  show(ids.includes(location.hash.slice(1))?location.hash.slice(1):'wheels');
})();
