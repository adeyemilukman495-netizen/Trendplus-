(()=>{'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const CACHE='tp-media-details-v3',TTL=3*864e5;
const CATEGORIES=new Set(['movies','hollywood','international-movies','bollywood','nollywood','animation','anime','k-drama','c-drama','j-drama','tv-series']);
const REGIONS=[['ng','Nigeria'],['gh','Ghana'],['za','South Africa'],['ke','Kenya'],['ug','Uganda'],['tz','Tanzania'],['in','India'],['ph','Philippines'],['us','United States'],['gb','United Kingdom'],['ca','Canada'],['au','Australia'],['jp','Japan'],['kr','South Korea']];
let cache={};
try{const x=JSON.parse(localStorage.getItem(CACHE)||'null');if(x&&Date.now()-x.time<TTL&&x.data)cache=x.data}catch(_){}
const all=(window.TP_TOPICS||[]).filter(t=>t&&t.title&&t.article&&CATEGORIES.has(t.category));
const current=(document.body.dataset.cat||'movies').toLowerCase();
const media=all.filter(t=>t.category===current);
const movies=all.filter(t=>['movies','hollywood','international-movies','bollywood','nollywood','animation'].includes(t.category));
function safeHttps(v){try{const u=new URL(v);return u.protocol==='https:'?u.href:''}catch(_){return ''}}
function region(){const v=localStorage.getItem('tp-film-region')||'ng';return REGIONS.some(x=>x[0]===v)?v:'ng'}
function summaryDate(s){const m=s.match(/\b(?:19|20)\d{2}\b/);return m?m[0]:''}
async function details(t){
 if(cache[t.article])return cache[t.article];
 const fallback={image:'',summary:'Film and series information is temporarily unavailable.',year:'',article:'https://en.wikipedia.org/wiki/'+encodeURIComponent(t.article)};
 try{
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),8000);let r;
  try{r=await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(t.article.replace(/_/g,' ')),{headers:{Accept:'application/json'},signal:c.signal})}finally{clearTimeout(timer)}
  if(!r.ok)throw new Error('summary unavailable');const d=await r.json(),extract=clean(d.extract||'');
  let releaseDate='';
  if(d.wikibase_item){
   try{
    const wr=await fetch('https://www.wikidata.org/wiki/Special:EntityData/'+encodeURIComponent(d.wikibase_item)+'.json',{headers:{Accept:'application/json'}});
    if(wr.ok){
     const entity=(await wr.json()).entities?.[d.wikibase_item];
     const claim=entity?.claims?.P577?.find(x=>x.mainsnak?.datavalue?.value?.time);
     const raw=claim?.mainsnak?.datavalue?.value?.time;
     const match=raw&&raw.match(/^[+]?([0-9]{4})-([0-9]{2})-([0-9]{2})/);
     if(match){const [_,y,m,day]=match;releaseDate=Number(m)===0?y:new Date(Date.UTC(Number(y),Number(m)-1,Number(day)||1)).toLocaleDateString('en',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})}
    }
   }catch(_){}
  }
  const item={image:safeHttps(d.thumbnail?.source||d.originalimage?.source),summary:extract||fallback.summary,year:summaryDate(extract),releaseDate,article:safeHttps(d.content_urls?.desktop?.page)||fallback.article};
  cache[t.article]=item;return item;
 }catch(_){return fallback}
}
function authorised(t){
 const slug=String(t.downloadSlug||'');
 const validCommon=(/^[a-z0-9-]+$/.test(slug)&&t.downloadLicense&&safeHttps(t.downloadLicenseUrl)&&t.downloadAttribution&&safeHttps(t.downloadSourceUrl)&&t.downloadFormat);
 if(!validCommon)return null;
 if(t.mediaKind==='open-licence'&&t.downloadAuthorised===true){
  return {url:'https://trendpulse.adigunlukman259.workers.dev/download/'+slug,name:t.downloadFilename||slug+'.webm',license:t.downloadLicense,licenseUrl:safeHttps(t.downloadLicenseUrl),attribution:t.downloadAttribution,sourceUrl:safeHttps(t.downloadSourceUrl),format:t.downloadFormat,provider:t.downloadProvider||'Open-licence publisher',label:'Download open-licence film'};
 }
 if(t.mediaKind==='rights-holder-approved'&&t.permissionStatus==='approved'&&t.permissionReference&&t.permissionDate&&Array.isArray(t.allowedTerritories)&&(t.allowedTerritories.includes('Nigeria')||t.allowedTerritories.includes('NG')||t.allowedTerritories.includes('Worldwide'))&&t.rightsHolder&&Array.isArray(t.permittedUses)&&t.permittedUses.includes('end-user-downloads')){
  return {url:'https://trendpulse.adigunlukman259.workers.dev/download/'+slug,name:t.downloadFilename||slug+'.webm',license:t.downloadLicense,licenseUrl:safeHttps(t.downloadLicenseUrl),attribution:t.downloadAttribution,sourceUrl:safeHttps(t.downloadSourceUrl),format:t.downloadFormat,provider:t.downloadProvider||t.rightsHolder,label:'Download authorised film'};
 }
 return null;
}
function downloadMarkup(file){
 if(!file)return '<p class="tp-film-download-note">Downloads appear only when the rights holder or an open licence explicitly permits them. Otherwise, use the viewing providers above.</p>';
 return '<a class="tp-film-download" href="'+esc(file.url)+'" download="'+esc(file.name)+'">'+esc(file.label||'Download authorised film')+' ↓</a><div class="tp-film-license"><strong>'+esc(file.license)+'</strong><p>Required credit: '+esc(file.attribution)+'</p><p>File: '+esc(file.format)+' · supplied by '+esc(file.provider)+'.</p><p><a href="'+esc(file.licenseUrl||file.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Read licence</a>'+(file.sourceUrl?' · <a href="'+esc(file.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Original source and file details</a>':'')+'</p><small>Attribution is displayed for reuse under the listed licence.</small></div>';
}
function viewingMarkup(title){
 const r=region(),country=REGIONS.find(x=>x[0]===r)[1],q=encodeURIComponent(title);
 const providers='https://www.justwatch.com/'+r+'/search?q='+q;
 const youtube='https://www.youtube.com/results?search_query='+encodeURIComponent(title+' official full movie');
 const trailer='https://www.youtube.com/results?search_query='+encodeURIComponent(title+' official trailer');
 return '<div class="tp-film-provider-panel"><p class="tp-film-provider-heading">Watch options · '+esc(country)+'</p><div class="tp-film-provider-actions"><a class="tp-film-watch" href="'+esc(providers)+'" target="_blank" rel="noopener noreferrer">Find streaming providers ↗</a><a class="tp-film-youtube" href="'+esc(youtube)+'" target="_blank" rel="noopener noreferrer">Find official YouTube uploads ↗</a><a class="tp-film-trailer" href="'+esc(trailer)+'" target="_blank" rel="noopener noreferrer">Official trailer ↗</a></div><small>Provider availability varies by country. On YouTube, choose uploads from the film studio, distributor or verified rights-holder channel.</small></div>';
}
function card(t,d,compact){
 const file=authorised(t),text=(d.summary||'Details are not available yet.').slice(0,compact?155:290);
 return '<article class="tp-film-card">'+(d.image?'<img class="tp-film-poster" loading="lazy" decoding="async" src="'+esc(d.image)+'" alt="Artwork for '+esc(t.title)+'">':'<div class="tp-film-poster tp-film-no-poster" aria-hidden="true">🎬<span>Poster unavailable</span></div>')+'<div class="tp-film-copy"><span class="tp-film-category">'+esc(t.category.replace(/-/g,' '))+'</span><h3>'+esc(t.title)+'</h3><p class="tp-film-release">'+esc(d.releaseDate?'Release date: '+d.releaseDate:(d.year?'Release year: '+d.year:'Release date not confirmed'))+'</p><p class="tp-film-summary" data-tp-smarttext>'+esc(text)+(d.summary&&d.summary.length>(compact?155:290)?'…':'')+'</p><div class="tp-film-actions"><a href="'+esc(d.article)+'" target="_blank" rel="noopener noreferrer">Title details ↗</a></div>'+viewingMarkup(t.title)+downloadMarkup(file)+'</div></article>';
}
const renderTokens=new WeakMap();
let lastHomeSignature='';
async function render(root,list,compact){
 if(!root)return;
 const token=(renderTokens.get(root)||0)+1;renderTokens.set(root,token);
 if(!list.length){root.innerHTML='<p class="pina-empty">No titles are listed in this category yet.</p>';return}
 if(!root.children.length)root.innerHTML='<p class="pina-loading">Loading title information…</p>';
 const result=await Promise.all(list.map(async t=>({t,d:await details(t)})));
 if(renderTokens.get(root)!==token)return;
 try{localStorage.setItem(CACHE,JSON.stringify({time:Date.now(),data:cache}))}catch(_){}
 root.innerHTML=result.map(x=>card(x.t,x.d,compact)).join('');
}
function mount(){
 const root=document.querySelector('[data-media-library]');
 if(root){const title=root.querySelector('[data-media-title]');if(title)title.textContent=(current==='anime'?'Anime':current.replace(/-/g,' ').replace(/\b\w/g,x=>x.toUpperCase()))+' · discover and watch';render(root.querySelector('[data-media-grid]'),media,false)}
 const home=document.getElementById('home-movies');let homeRenderTimer=0;
 const renderTrendingHome=()=>{if(!home)return;clearTimeout(homeRenderTimer);homeRenderTimer=setTimeout(renderTrendingHomeNow,650)};
 const renderTrendingHomeNow=()=>{
  if(!home)return;
  const rows=Array.isArray(window.TP_TREND_RECORDS)?window.TP_TREND_RECORDS:[];
  const rank=new Map(rows.map(item=>[item.article,Number(item.avg)||0]));
  const ranked=movies.slice().sort((a,b)=>(rank.get(b.article)||0)-(rank.get(a.article)||0));
  const selected=ranked.slice(0,8),signature=selected.map(t=>t.article+':'+(rank.get(t.article)||0)).join('|');
  if(signature===lastHomeSignature&&home.children.length)return;
  lastHomeSignature=signature;render(home,selected,true);
 };
 if(home){renderTrendingHome();window.addEventListener('trendpulse:trend-data-updated',renderTrendingHome)}
 const selector=document.querySelector('[data-film-region]');
 if(selector){selector.value=region();selector.addEventListener('change',()=>{localStorage.setItem('tp-film-region',selector.value);if(root)render(root.querySelector('[data-media-grid]'),media,false);lastHomeSignature='';renderTrendingHome()})}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();