(()=>{'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safe=s=>{try{const u=new URL(s);return u.protocol==='https:'?u.href:''}catch(_){return ''}};
const clean=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/\\s+/g,' ').trim();
const state={items:[],filters:{year:'',country:'',genre:'',age:'',kind:''},failed:new Set()};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function get(url,attempt=0){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const response=await fetch(url,{headers:{Accept:'application/json'},signal:controller.signal});
  if((response.status===429||response.status>=500)&&attempt<2){const retry=Number(response.headers.get('Retry-After'));await sleep(Number.isFinite(retry)&&retry>0?Math.min(retry*1000,5000):700*(attempt+1));return get(url,attempt+1)}
  if(!response.ok)throw Error('Catalogue request failed ('+response.status+')');
  return await response.json();
 }finally{clearTimeout(timer)}
}
function animeItem(a,kind){
 const rating=String(a.rating||'').match(/^(G|PG-13|PG|R\+|R|TV-14|TV-MA|TV-PG|TV-Y7|TV-Y)(?:\\s|$)/i);
 return {title:a.title_english||a.title,poster:a.images?.jpg?.large_image_url||a.images?.jpg?.image_url||'',year:String(a.year||a.aired?.prop?.from?.year||''),country:'Japan',genre:(a.genres||[]).map(x=>x.name).filter(Boolean),age:rating?rating[1].toUpperCase():'Not provided',rating:a.score,kind,summary:clean(a.synopsis),url:a.url,source:'Jikan'};
}
function tvItem(s,kind){
 const country=s.network?.country?.name||s.webChannel?.country?.name||'';
 return {title:s.name,poster:s.image?.original||s.image?.medium||'',year:(s.premiered||'').slice(0,4),country,genre:s.genres||[],age:'Not provided',rating:s.rating?.average,kind,type:s.type||'',summary:clean(s.summary),url:s.url,source:'TVmaze'};
}
function card(x){
 const poster=safe(x.poster),meta=[x.year,x.country,x.genre.slice(0,2).join(' · ')].filter(Boolean).join(' • '),rating=Number(x.rating);
 const image=poster?'<img loading="lazy" decoding="async" src="'+esc(poster)+'" alt="Poster for '+esc(x.title)+'" onerror="this.onerror=null;this.replaceWith(Object.assign(document.createElement(\'div\'),{className:\'dc-no-poster\',textContent:\'Poster unavailable\'}))">':'<div class="dc-no-poster">Poster unavailable</div>';
 const destination=safe(x.url)||'https://www.google.com/search?q='+encodeURIComponent(x.title+' trailer details');
 return '<article class="dc-poster-card" data-title="'+esc(x.title)+'"><a class="dc-poster-link" href="'+esc(destination)+'" target="_blank" rel="noopener noreferrer" aria-label="Details for '+esc(x.title)+'">'+image+(Number.isFinite(rating)&&rating>0?'<span class="dc-rating">★ '+rating.toFixed(1)+'</span>':'')+'</a><div class="dc-poster-info"><h4>'+esc(x.title)+'</h4><p>'+esc(meta||x.kind)+'</p><small>'+(x.age!=='Not provided'?'Age: '+esc(x.age):'Age rating not provided by source')+'</small></div></article>';
}
function fillSelect(id,values,placeholder){
 const el=$(id);if(!el)return;
 const old=el.value,unique=[...new Set(values.filter(v=>v!==''&&v!=null).map(String))];
 unique.sort((a,b)=>id==='dc-year'?Number(b)-Number(a):a.localeCompare(b,undefined,{sensitivity:'base'}));
 el.innerHTML='<option value="">'+esc(placeholder)+'</option>'+unique.map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join('');
 if(unique.includes(old))el.value=old;
}
function populateFilters(){
 fillSelect('dc-year',state.items.map(x=>x.year),'All years');
 fillSelect('dc-country',state.items.map(x=>x.country),'All countries');
 fillSelect('dc-genre',state.items.flatMap(x=>x.genre),'All genres');
}
function matches(x){
 const f=state.filters;
 return (!f.year||x.year===f.year)&&(!f.country||x.country===f.country)&&(!f.genre||x.genre.includes(f.genre))&&(!f.age||x.age===f.age)&&(!f.kind||x.kind===f.kind);
}
function render(){
 const groups={'Anime':'dc-anime','Anime Movies':'dc-anime-movies','Movies':'dc-movies','C-Drama':'dc-cdrama','K-Drama':'dc-kdrama'};
 Object.entries(groups).forEach(([kind,id])=>{
  const root=$(id);if(!root)return;
  const items=state.items.filter(x=>x.kind===kind&&matches(x));
  root.innerHTML=items.length?items.map(card).join(''):'<p class="dc-empty">No verified titles match these filters in this collection. Clear a filter or try another category.</p>';
 });
 const active=Object.values(state.filters).filter(Boolean).length;
 const count=$('dc-filter-count'),status=$('dc-filter-status');
 if(count)count.textContent=String(active);
 if(status)status.textContent=active?state.items.filter(matches).length+' matching titles across all collections.':'Filters apply to every collection below.';
}
async function loadAnime(){
 const top=await get('https://api.jikan.moe/v4/top/anime?limit=18');
 state.items.push(...(top.data||[]).map(a=>animeItem(a,'Anime')));
 await sleep(1100);
 const movies=await get('https://api.jikan.moe/v4/top/anime?type=movie&limit=18');
 state.items.push(...(movies.data||[]).filter(a=>a.type==='Movie').map(a=>animeItem(a,'Anime Movies')));
}
async function tvSearch(title,kind,expectedCountry=''){
 const rows=await get('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(title));
 const norm=s=>String(s||'').normalize('NFKD').replace(/[^a-z0-9]/gi,'').toLowerCase();
 const show=(rows||[]).map(x=>x.show).find(s=>s&&norm(s.name)===norm(title));
 if(!show)return null;
 if(kind==='Movies'&&show.type!=='Movie')return null;
 if(expectedCountry){
  const country=show.network?.country?.name||show.webChannel?.country?.name||'';
  if(country.toLowerCase()!==expectedCountry.toLowerCase())return null;
 }
 return tvItem(show,kind);
}
async function mapLimited(values,worker,limit=2){
 const output=new Array(values.length);let next=0;
 async function run(){while(true){const index=next++;if(index>=values.length)return;try{output[index]=await worker(values[index])}catch(_){output[index]=null}}}
 await Promise.all(Array.from({length:Math.min(limit,values.length)},run));
 return output.filter(Boolean);
}
async function loadDramas(){
 const lists=[
  ['C-Drama','China',['The Double','The Legend of Shen Li','Blossoms in Adversity','Are You the One','Love Between Fairy and Devil','Hidden Love','The Untamed']],
  ['K-Drama','South Korea',['When Life Gives You Tangerines','Weak Hero','Moving','Lovely Runner','Queen of Tears','A Shop for Killers','Squid Game']]
 ];
 for(const [kind,country,titles] of lists)state.items.push(...await mapLimited(titles,title=>tvSearch(title,kind,country),2));
}
async function loadMovies(){
 const titles=['Dune','Oppenheimer','Barbie','Parasite','The Batman','Everything Everywhere All at Once','The Menu','Poor Things'];
 state.items.push(...await mapLimited(titles,title=>tvSearch(title,'Movies'),2));
}
function setFailure(id,label){
 const root=$(id);if(root)root.innerHTML='<p class="dc-empty">'+esc(label)+' could not load right now. Please refresh or try again later; other collections remain available.</p>';
 state.failed.add(id);
}
function init(){
 const toggle=$('dc-filter-toggle'),panel=$('dc-filter-panel');
 toggle?.addEventListener('click',()=>{const open=panel.hidden;panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open))});
 $('dc-apply')?.addEventListener('click',()=>{
  ['year','country','genre','age','kind'].forEach(k=>{const el=$('dc-'+k);state.filters[k]=el?el.value:''});
  render();
 });
 $('dc-reset')?.addEventListener('click',()=>{
  ['year','country','genre','age','kind'].forEach(k=>{const el=$('dc-'+k);if(el)el.value='';state.filters[k]=''});
  render();
 });
 Promise.allSettled([loadAnime(),loadDramas(),loadMovies()]).then(results=>{
  if(results[0].status==='rejected'){setFailure('dc-anime','Anime');setFailure('dc-anime-movies','Anime films')}
  if(results[1].status==='rejected'){setFailure('dc-cdrama','Drama');setFailure('dc-kdrama','Drama')}
  if(results[2].status==='rejected')setFailure('dc-movies','Movies');
  populateFilters();render();
  for(const [id,label] of [['dc-anime','Anime'],['dc-anime-movies','Anime films'],['dc-movies','Movies'],['dc-cdrama','C-Dramas'],['dc-kdrama','K-Dramas']]){
   if(state.failed.has(id))continue;
   if(!state.items.some(x=>({'dc-anime':'Anime','dc-anime-movies':'Anime Movies','dc-movies':'Movies','dc-cdrama':'C-Drama','dc-kdrama':'K-Drama'})[id]===x.kind))setFailure(id,label);
  }
 });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();