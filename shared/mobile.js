(()=>{
 const strip=document.getElementById('viewButtons');
 if(!strip)return;
 const views=[...strip.querySelectorAll('[data-view]')];
 const select=document.createElement('select');
 select.className='mobileViews';
 select.setAttribute('aria-label','View');
 for(const button of views)select.add(new Option(button.textContent,button.dataset.view));
 select.onchange=()=>views[select.selectedIndex].click();
 const sync=()=>{select.value=views.find(b=>b.classList.contains('active'))?.dataset.view||'3d'};
 new MutationObserver(sync).observe(strip,{attributes:true,subtree:true,attributeFilter:['class']});
 sync(); strip.before(select);
})();
