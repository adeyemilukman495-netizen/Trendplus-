(()=>{'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const CACHE='tp-media-details-v2',TTL=3*864e5;
const CATEGORIES=new Set(['movies','hollywood','international-movies','bollywood','nollywood','animation','anime','k-drama','c-drama','j-drama','tv-series']);
const REGIONS=[['ng','Nigeria'],['us','United States'],['gb','United Kingdom'],['ca','Canada']];
let cache={};
try{const x=JSON.parse(localStorage.getItem(CACHE)||'null');if(x&&Date.now()-x.time<TTL&&x.data)cache=x.data}catch(_){}
const all=(window.TP_TOPICS||[]).filter(t=>t&&t.title&&t.article&&CATEGORIES.has(t.category));
const current=(document.body.dataset.cat||'movies').toLowerCase();
const media=all.filter(t=>t.category===current);
const movies=all.filter(t=>['movies','hollywood','international-movies','bollywood','nollywood','animation'].includes(t.category));
function safeHttps(v){try{const u=new URL(v);return u.protocol==='https:'?u.href:''}catch(_){return ''}}
function region(){try{const v=localStorage.getItem('tp-film-region')||'ng';return REGIONS.some(x=>x[0]===v)?v:'ng'}catch(_){return 'ng'}}
function summaryDate(s){const m=s.match(/\b(?:19|20)\d{2}\b/);return m?m[0]:''}
async function details(t){
 if(cache[t.article])return cache[t.article];
 const fallback={image:'',summary:'Film and series information is temporarily unavailable.',year:'',article:'https://en.wikipedia.org/wiki/'+encodeURIComponent(t.article)};
 try{
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),8000);let r;
  try{r=await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(t.article.replace(/_/g,' ')),{headers:{Accept:'application/json'},signal:c.signal})}finally{clearTimeout(timer)}
  if(!r.ok)throw new Error('summary unavailable');const d=await r.json(),extract=clean(d.extract||'');
  const item={image:safeHttps(d.thumbnail?.source||d.originalimage?.source),summary:extract||fallback.summary,year:summaryDate(extract),article:safeHttps(d.content_urls?.desktop?.page)||fallback.article};
  cache[t.article]=item;return item;
 }catch(_){return fallback}
}
function authorised(t){
 if(t.title==='Big Buck Bunny')return {url:'https://trendpulse.adigunlukman259.workers.dev/download/big-buck-bunny',name:'Big-Buck-Bunny.webm',type:'video/webm'};
 const records=Array.isArray(window.TP_AUTHORIZED_DOWNLOADS)?window.TP_AUTHORIZED_DOWNLOADS:[];
 const x=records.find(x=>x&&x.title===t.title&&x.direct_download===true&&x.rights_basis&&x.provider&&safeHttps(x.url));
 return x?{url:safeHttps(x.url),name:(t.title.replace(/[^a-z0-9_-]/gi,'_')+'.'+(x.file_extension||'mp4')),type:x.content_type||'video/mp4'}:null;
}
function card(t,d,compact){
 const r=region(),country=REGIONS.find(x=>x[0]===r)[1];
 const file=authorised(t);
 const verifiedTrailer=t.officialTrailerVerified===true&&safeHttps(t.officialTrailerUrl)&&safeHttps(t.trailerSourceUrl);
 const trailerMarkup=verifiedTrailer?'<a href="'+esc(safeHttps(t.officialTrailerUrl))+'" target="_blank" rel="noopener noreferrer">Official trailer ↗</a>':'<span class="tp-film-unverified">Official trailer link not verified yet</span>';
 const watchMarkup=r==='ng'
  ?'<div class="tp-film-watch-group"><span class="tp-film-watch-label">Check official streaming services in Nigeria (availability varies by title)</span><div class="tp-film-provider-links"><a href="https://www.netflix.com/ng/" target="_blank" rel="noopener noreferrer">Netflix ↗</a><a href="https://www.primevideo.com/" target="_blank" rel="noopener noreferrer">Prime Video ↗</a><a href="https://www.showmax.com/" target="_blank" rel="noopener noreferrer">Showmax ↗</a></div></div>'
  :'<a class="tp-film-watch" href="'+esc('https://www.justwatch.com/'+r+'/search?q='+encodeURIComponent(t.title))+'" target="_blank" rel="noopener noreferrer">Search legal viewing options · '+esc(country)+' ↗</a>';
 const text=(d.summary||'Details are not available yet.').slice(0,compact?155:290);
 return '<article class="tp-film-card">'+(d.image?'<img class="tp-film-poster" loading="lazy" decoding="async" src="'+esc(d.image)+'" alt="Artwork for '+esc(t.title)+'">':'<div class="tp-film-poster tp-film-no-poster" aria-hidden="true">🎬<span>Poster unavailable</span></div>')+'<div class="tp-film-copy"><span class="tp-film-category">'+esc(t.category.replace(/-/g,' '))+'</span><h3>'+esc(t.title)+'</h3><p class="tp-film-release">'+esc(d.year?'Release year: '+d.year:'Release date not confirmed')+'</p><p class="tp-film-summary">'+esc(text)+(d.summary&&d.summary.length>(compact?155:290)?'…':'')+'</p><div class="tp-film-actions">'+trailerMarkup+'<a href="'+esc(d.article)+'" target="_blank" rel="noopener noreferrer">Title details ↗</a></div>'+watchMarkup+(file?'<a class="tp-film-download" href="'+esc(file.url)+'" '+(file.url.includes('trendpulse.adigunlukman259.workers.dev')?'':'target="_blank" rel="noopener noreferrer"')+' download="'+esc(file.name)+'">Download authorised file ↓</a>':'<p class="tp-film-download-note">Direct downloads appear only for files with verified redistribution rights. Commercial titles link to official viewing services instead.</p>')+'</div></article>';
}
async function render(root,list,compact){
 if(!root)return;
 if(!list.length){root.innerHTML='<p class="pina-empty">No titles are listed in this category yet.</p>';return}
 root.innerHTML=list.map(t=>card(t,{summary:'Loading title information…',article:'https://en.wikipedia.org/wiki/'+encodeURIComponent(t.article)},compact)).join('');
 const result=await Promise.all(list.map(async t=>({t,d:await details(t)})));
 try{localStorage.setItem(CACHE,JSON.stringify({time:Date.now(),data:cache}))}catch(_){}
 root.innerHTML=result.map(x=>card(x.t,x.d,compact)).join('');
}
function mount(){
 const root=document.querySelector('[data-media-library]');
 if(root){const title=root.querySelector('[data-media-title]');if(title)title.textContent=(current==='anime'?'Anime':current.replace(/-/g,' ').replace(/\b\w/g,x=>x.toUpperCase()))+' · discover and watch';render(root.querySelector('[data-media-grid]'),media,false)}
 const home=document.getElementById('home-movies');if(home)render(home,movies.slice(0,8),true);
 const selector=document.querySelector('[data-film-region]');
 if(selector){selector.value=region();selector.addEventListener('change',()=>{localStorage.setItem('tp-film-region',selector.value);if(root)render(root.querySelector('[data-media-grid]'),media,false);if(home)render(home,movies.slice(0,8),true)})}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();