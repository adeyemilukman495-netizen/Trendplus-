(()=> {
 'use strict';
 const $=s=>document.querySelector(s);
 const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const jump=$('#discover-search-jump');
 if(jump) jump.addEventListener('click',()=>{const input=$('#query');input?.scrollIntoView({behavior:'smooth',block:'center'});setTimeout(()=>input?.focus(),180)});
 const open=$('#shorts-search-open'),dialog=$('#shorts-search-dialog'),close=$('#shorts-search-close'),form=$('#shorts-search-form'),input=$('#shorts-search-input'),status=$('#shorts-search-status'),results=$('#shorts-search-results');
 if(!open||!dialog||!form||!input||!results)return;
 let scope='all',requestNo=0;
 const scopeButtons=[...dialog.querySelectorAll('[data-search-scope]')];
 const setScope=value=>{scope=value;scopeButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.searchScope===scope)));if(input.value.trim())runSearch()};
 scopeButtons.forEach(b=>b.addEventListener('click',()=>setScope(b.dataset.searchScope)));
 const show=()=>{dialog.showModal();setTimeout(()=>input.focus(),50)};
 const hide=()=>dialog.close();
 open.addEventListener('click',show);close.addEventListener('click',hide);
 dialog.addEventListener('click',e=>{if(e.target===dialog)hide()});
 const render=(heading,html)=>{const section=document.createElement('section');section.className='shorts-search-group';const h=document.createElement('h3');h.textContent=heading;section.append(h);section.insertAdjacentHTML('beforeend',html);results.append(section)};
 async function runSearch(){
  const q=input.value.trim(),mine=++requestNo;
  results.replaceChildren();
  if(q.length<2){status.textContent='Type at least 2 characters to search.';return}
  status.textContent='Searching TrendPulse…';
  const wantsCreators=scope==='all'||scope==='creators',wantsShorts=scope==='all'||scope==='shorts',wantsTitles=scope==='all'||scope==='titles';
  const tasks=[];
  if(wantsCreators)tasks.push((async()=>{if(!window.TPBackend?.searchProfiles)throw Error('Creator search is unavailable.');return ['creators',await window.TPBackend.searchProfiles(q)]})());
  if(wantsShorts)tasks.push((async()=>{if(!window.TPBackend?.getShorts)throw Error('Shorts search is unavailable.');let user=null;try{user=await window.TPBackend.currentUser()}catch(e){}const rows=await window.TPBackend.getShorts(user);const term=q.toLowerCase();return ['shorts',rows.filter(x=>[x.title,x.caption,x.category,x.profiles?.display_name,x.profiles?.username].some(v=>String(v||'').toLowerCase().includes(term))).slice(0,12)]})());
  const settled=await Promise.allSettled(tasks);
  if(mine!==requestNo)return;
  let count=0,errors=0;
  for(const item of settled){
   if(item.status!=='fulfilled'){errors++;continue}
   const [kind,rows]=item.value;
   if(kind==='creators'){
    const unique=[...new Map((rows||[]).map(p=>[p.id,p])).values()];
    if(unique.length){count+=unique.length;render('Creators',unique.slice(0,10).map(p=>'<a class="shorts-search-result" href="./profile.html?user='+encodeURIComponent(p.id)+'"><span class="search-avatar">'+escapeHtml((p.display_name||p.username||'T').trim().charAt(0).toUpperCase())+'</span><span><b>'+escapeHtml(p.display_name||'TrendPulse member')+'</b><small>@'+escapeHtml(p.username||'member')+'</small></span><span class="search-result-arrow">›</span></a>').join(''))}
   }else{
    if(rows.length){count+=rows.length;render('Shorts',rows.map(x=>'<a class="shorts-search-result" href="./shorts.html#'+encodeURIComponent(x.id)+'"><span class="search-result-play">▶</span><span><b>'+escapeHtml(x.title||'TrendPulse Short')+'</b><small>'+escapeHtml(x.profiles?.display_name||x.profiles?.username||'TrendPulse creator')+' · '+escapeHtml(x.category||'Entertainment')+'</small></span><span class="search-result-arrow">›</span></a>').join(''))}
   }
  }
  if(wantsTitles){
   count++;
   render('Films, anime & series','<a class="shorts-search-result search-title-link" href="./discover.html?q='+encodeURIComponent(q)+'"><span class="search-result-play">⌕</span><span><b>Search “'+escapeHtml(q)+'” in Discover</b><small>Find films, anime, dramas, TV series and more</small></span><span class="search-result-arrow">›</span></a>');
  }
  if(!count){status.textContent=errors?'Some search services are temporarily unavailable. Try again in a moment.':'No matches found. Try another name or title.'}
  else status.textContent='Search results for “'+q+'”.'+(errors?' Some results could not be loaded.':'');
 }
 form.addEventListener('submit',e=>{e.preventDefault();runSearch()});
 let timer;input.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(runSearch,280)});
})();
