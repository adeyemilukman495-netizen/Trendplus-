(()=>{'use strict';
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const safe=s=>{try{const u=new URL(s);return u.protocol==='https:'?u.href:''}catch(_){return ''}};
const region=()=>localStorage.getItem('tp-film-region')||'ng';
const watchUrl=t=>'https://www.justwatch.com/'+region()+'/search?q='+encodeURIComponent(t);
const detailUrl=t=>safe(t.url)||'https://www.google.com/search?q='+encodeURIComponent(t.title+' series details trailer');
async function get(url){const c=new AbortController(),timer=setTimeout(()=>c.abort(),12000);try{const r=await fetch(url,{headers:{Accept:'application/json'},signal:c.signal});if(!r.ok)throw new Error('Catalogue request failed: '+r.status);return await r.json()}finally{clearTimeout(timer)}}
function card(x){const title=x.title||x.name||'Untitled',poster=safe(x.poster||x.image),rating=Number(x.rating),meta=[x.year,x.kind,x.genres].filter(Boolean).join(' · '),summary=clean(x.summary||x.synopsis||'Explore the title, its story and available viewing options.').slice(0,170),detail=safe(x.url)||detailUrl(x);return '<article class="tp-ent-card"><div class="tp-ent-poster-wrap">'+(poster?'<img loading="lazy" decoding="async" src="'+esc(poster)+'" alt="Poster for '+esc(title)+'" onerror="const rail=this.closest(\'.tp-ent-rail\');this.closest(\'.tp-ent-card\')?.remove();if(rail&&!rail.querySelector(\'.tp-ent-card\'))rail.innerHTML=\'<p class=&quot;tp-ent-empty&quot;>No verified poster artwork is available right now.</p>\'">' :'')+(Number.isFinite(rating)&&rating>0?'<span class="tp-ent-rating">★ '+rating.toFixed(1)+'</span>':'')+'</div><div class="tp-ent-card-body"><h3>'+esc(title)+'</h3><p class="tp-ent-card-meta">'+esc(meta||'Entertainment discovery')+'</p><p class="tp-ent-card-summary">'+esc(summary)+'</p><div class="tp-ent-card-actions"><a class="tp-ent-watch" href="'+esc(watchUrl(title))+'" target="_blank" rel="noopener noreferrer">Watch options ↗</a><a class="tp-ent-details" href="'+esc(detail)+'" target="_blank" rel="noopener noreferrer">Details & trailer ↗</a></div></div></article>'}
function render(id,items,message){const root=$(id);if(!root)return;const verified=(items||[]).filter(item=>safe(item.poster||item.image));root.innerHTML=verified.length?verified.map(card).join(''):'<p class="tp-ent-empty">'+esc(message||'No verified poster artwork is available right now. Try again later.')+'</p>'}
function tvItem(s,kind){return {title:s.name,poster:s.image?.original||s.image?.medium,rating:s.rating?.average,year:(s.premiered||'').slice(0,4),kind,type:s.type||'',genres:(s.genres||[]).slice(0,2).join(' · '),summary:clean(s.summary)||'Explore the story, cast and episode information.',url:s.url}}
function animeItem(a){return {title:a.title_english||a.title,startDate:a.aired?.from||a.aired?.prop?.from?.year&&String(a.aired.prop.from.year)||'',poster:a.images?.webp?.large_image_url||a.images?.jpg?.large_image_url||a.images?.webp?.image_url||a.images?.jpg?.image_url,rating:a.score,members:Number(a.members)||0,year:Number(a.year||a.aired?.prop?.from?.year||String(a.aired?.from||'').slice(0,4))||'',kind:'Anime',genres:(a.genres||[]).slice(0,2).map(g=>g.name).join(' · '),summary:a.synopsis,url:a.url}}
const WIKI_CACHE='tp-home-wiki-v1',WIKI_TTL=3*864e5;let wikiCache={};try{const saved=JSON.parse(localStorage.getItem(WIKI_CACHE)||'null');if(saved&&Date.now()-saved.time<WIKI_TTL)wikiCache=saved.data||{}}catch(_){}
const topicRows=Array.isArray(window.TP_TOPICS)?window.TP_TOPICS:[];
async function wikiItem(t,kind){if(wikiCache[t.article])return {...wikiCache[t.article],title:t.title,kind};const fallback={title:t.title,kind,url:'https://en.wikipedia.org/wiki/'+encodeURIComponent(t.article),summary:'Explore this title and its background.'};try{const d=await get('https://en.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(decodeURIComponent(t.article).replace(/_/g,' ')));const item={title:t.title,kind,poster:d.thumbnail?.source||d.originalimage?.source||'',year:((d.extract||'').match(/\b(?:19|20)\d{2}\b/)||[])[0]||'',summary:clean(d.extract||fallback.summary).slice(0,190),url:d.content_urls?.desktop?.page||fallback.url};wikiCache[t.article]=item;return item}catch(_){return fallback}}
async function loadTopicRail(id,categories,kind,limit=16){const rows=topicRows.filter(t=>categories.includes(t.category)).slice(0,limit*2);const items=[];for(let i=0;i<rows.length;i+=5){items.push(...await Promise.all(rows.slice(i,i+5).map(t=>wikiItem(t,kind))));if(i+5<rows.length)await new Promise(r=>setTimeout(r,120))}try{localStorage.setItem(WIKI_CACHE,JSON.stringify({time:Date.now(),data:wikiCache}))}catch(_){}const recent=items.filter(item=>Number(item.year)>=2024).slice(0,limit);render(id,recent,'No recent '+kind+' releases with verified details are available right now. Older titles are intentionally left out.')}
const dramaFallback={
cdrama:[['The First Frost',2025,'A recent Chinese romance series.'],['The Legend of Zang Hai',2025,'A recent historical mystery and revenge drama.'],['The Prisoner of Beauty',2025,'A recent historical romance series.'],['Love in the Clouds',2025,'A recent fantasy romance series.'],['The Blossoming Love',2025,'A recent fantasy romance series.'],['Flourished Peony',2025,'A recent historical drama.']],
kdrama:[['When Life Gives You Tangerines',2025,'A recent story of love and family across generations.'],['Weak Hero Class 2',2025,'A recent school action drama.'],['The Trauma Code: Heroes on Call',2025,'A recent medical action drama.'],['Study Group',2025,'A recent school action series.'],['Bon Appétit, Your Majesty',2025,'A recent Korean historical fantasy series.'],['Dear X',2025,'A recent psychological drama.']]
};
const collections={
'J-Drama':['Alice in Borderland','First Love','House of Ninjas','Gannibal'],
'Nollywood':['The Black Book','A Tribe Called Judah','Anikulapo','Jagun Jagun'],
'Bollywood':['12th Fail','Maharaja','Animal','Laapataa Ladies'],
'Animation':['Arcane','Blue Eye Samurai','Castlevania','Invincible']
};
const normal=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
async function findTv(title,kind){try{const rows=await get('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(title));const hit=(rows||[]).map(x=>x.show).find(s=>s&&normal(s.name)===normal(title));return hit&&(kind!=='Movie'||hit.type==='Movie')?tvItem(hit,kind):null}catch(_){return null}}
async function lookupMany(titles,kind){const out=[];for(let i=0;i<titles.length;i+=4){const batch=await Promise.all(titles.slice(i,i+4).map(t=>findTv(t,kind)));out.push(...batch.filter(Boolean));if(i+4<titles.length)await new Promise(r=>setTimeout(r,250))}return out}
const KITSU_CACHE='tp-home-kitsu-2026-v2',KITSU_TTL=20*60*1000;
async function getKitsu(sort,year=new Date().getFullYear()){const key=KITSU_CACHE+':'+year+':'+sort;try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(saved&&Date.now()-saved.time<KITSU_TTL&&Array.isArray(saved.value?.data))return saved.value}catch(_){}let lastError;for(let attempt=0;attempt<2;attempt++){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);try{const url='https://kitsu.io/api/edge/anime?filter%5BseasonYear%5D='+encodeURIComponent(String(year))+'&sort='+encodeURIComponent(sort)+'&page%5Blimit%5D=40';const response=await fetch(url,{headers:{Accept:'application/vnd.api+json'},signal:controller.signal});if(!response.ok)throw new Error('Kitsu catalogue returned '+response.status);const value=await response.json();if(!Array.isArray(value.data))throw new Error('Kitsu returned no anime list');try{localStorage.setItem(key,JSON.stringify({time:Date.now(),value}))}catch(_){}return value}catch(error){lastError=error;if(attempt===0)await new Promise(r=>setTimeout(r,900))}finally{clearTimeout(timer)}}throw lastError||new Error('Anime catalogue unavailable')}
function kitsuAnimeItem(row){const a=row?.attributes||{},date=String(a.startDate||''),year=Number(date.slice(0,4))||0,rating=Number(a.averageRating);return {title:a.titles?.en||a.titles?.en_jp||a.canonicalTitle||'Untitled anime',poster:a.posterImage?.large||a.posterImage?.medium||a.coverImage?.large||'',rating:Number.isFinite(rating)?rating/10:0,members:Number(a.userCount)||0,year,kind:'Anime',genres:'Anime',summary:a.synopsis||a.description||'Explore this anime and its latest updates.',url:'https://kitsu.io/anime/'+encodeURIComponent(a.slug||row.id),startDate:date}}
function uniqueAnime(items){const seen=new Set();return items.filter(a=>{if(!a||!a.mal_id||seen.has(a.mal_id))return false;seen.add(a.mal_id);return true})}
function recentAnime(items){const currentYear=new Date().getFullYear();return uniqueAnime(items).filter(a=>{const year=Number(a.year||a.aired?.prop?.from?.year||0);return year>=currentYear-1&&year<=currentYear+1&&(a.images?.jpg?.large_image_url||a.images?.jpg?.image_url)})}
async function loadAnime(){
 const currentYear=new Date().getFullYear(),years=[currentYear,currentYear-1];
 const requests=years.flatMap(year=>[getKitsu('-startDate',year),getKitsu('-averageRating',year)]);
 const results=await Promise.allSettled(requests);
 const rows=results.filter(x=>x.status==='fulfilled').flatMap(x=>x.value.data||[]);
 const uniqueRows=Array.from(new Map(rows.filter(row=>row&&row.id).map(row=>[String(row.id),row])).values());
 let recent=uniqueRows.map(kitsuAnimeItem).filter(a=>a.title&&a.poster&&a.year>=currentYear-1&&a.year<=currentYear+1);
 if(!recent.length){
  const request=async path=>{try{const response=await get('https://api.jikan.moe/v4/'+path);return Array.isArray(response.data)?response.data:[]}catch(_){return []}};
  const startDate=(currentYear-1)+'-01-01',endDate=(currentYear+1)+'-12-31';
  const [catalogue,now,upcoming]=await Promise.all([
   request('anime?start_date='+startDate+'&end_date='+endDate+'&order_by=start_date&sort=desc&limit=25'),
   request('seasons/now?limit=25'),
   request('seasons/upcoming?limit=25')
  ]);
  recent=recentAnime(catalogue.concat(now,upcoming)).map(animeItem).filter(a=>a.title&&a.poster);
 }
 const latest=recent.slice().sort((a,b)=>String(b.startDate||'').localeCompare(String(a.startDate||''))||Number(b.year||0)-Number(a.year||0)||Number(b.rating||0)-Number(a.rating||0));
 const anime=latest.slice().sort((a,b)=>Number(b.year||0)-Number(a.year||0)||String(b.startDate||'').localeCompare(String(a.startDate||''))||Number(b.rating||0)-Number(a.rating||0));
 let gems=recent.filter(a=>a.poster&&a.members>0&&a.members<=250000&&Number(a.rating)>=6.8)
  .sort((a,b)=>Number(b.rating)-Number(a.rating)||Number(a.members)-Number(b.members));
 if(gems.length<6)gems=recent.filter(a=>a.poster&&a.members>0&&a.members<=500000&&Number(a.rating)>=6.2)
  .sort((a,b)=>Number(b.rating)-Number(a.rating)||Number(a.members)-Number(b.members));
 if(gems.length<6)gems=recent.filter(a=>a.poster&&a.members>0)
  .sort((a,b)=>Number(a.members)-Number(b.members)||Number(b.rating)-Number(a.rating));
 render('tp-ent-anime',anime.slice(0,12),'The live anime catalogue is temporarily unavailable. Please retry shortly.');
 render('tp-ent-gems',gems.slice(0,12),'No recent lower-audience anime with verified poster artwork are available right now.');
 render('tp-ent-latest',latest.slice(0,12),'Current and upcoming anime releases could not be loaded right now. Please check again shortly.');
}

const latest2026Movies=[
 ['Godzilla Minus Zero','Godzilla_Minus_Zero', '2026-11-03'],
 ['The Cat in the Hat','The_Cat_in_the_Hat_(2026_film)','2026-10-31'],
 ['Wildwood','Wildwood_(film)','2026-10-22'],
 ['Clayface','Clayface_(film)','2026-10-19'],
 ['You Can See Everything','You_Can_See_Everything','2026-10-16'],
 ['La Bola Negra','La_Bola_Negra','2026-09-25'],
 ['The Odyssey','The_Odyssey_(2026_film)','2026-07-15'],
 ['The Invite','The_Invite_(2026_film)','2026-06-25'],
 ['Toy Story 5','Toy_Story_5','2026-06-17'],
 ['Backrooms','Backrooms_(film)','2026-05-27'],
 ['Obsession','Obsession_(2026_film)','2026-05-13'],
 ['Project Hail Mary','Project_Hail_Mary_(film)','2026-03-15'],
 ['Fatherland','Fatherland_(2026_film)','2026-06-19']
];
async function loadLatestMovies(){
 const items=await Promise.all(latest2026Movies.map(async ([title,article,date])=>{
  const item=await wikiItem({title,article},'Movie');
  return {...item,title,year:item.year,startDate:date,kind:'Movie'};
 }));
 const verified=items.filter(x=>x.year==='2026'&&!!safe(x.poster)).sort((a,b)=>String(b.startDate).localeCompare(String(a.startDate)));
 render('tp-ent-movies',verified,'No 2026 film posters could be verified right now. Please try again later.');
}

async function loadTv(){const cNames=dramaFallback.cdrama.map(x=>x[0]),kNames=dramaFallback.kdrama.map(x=>x[0]);const [cRaw,kRaw]=await Promise.all([lookupMany(cNames,'C-Drama'),lookupMany(kNames,'K-Drama')]);const c=cRaw.filter(x=>Number(x.year)>=2025),k=kRaw.filter(x=>Number(x.year)>=2025);render('tp-ent-cdrama',c,'No recent C-drama posters are available from the connected public catalogue right now. Older titles are intentionally left out.');render('tp-ent-kdrama',k,'No recent K-drama posters are available from the connected public catalogue right now. Older titles are intentionally left out.');await Promise.all([loadTopicRail('tp-ent-jdrama',['j-drama'],'J-Drama',8),loadTopicRail('tp-ent-nollywood',['nollywood'],'Nollywood',8),loadTopicRail('tp-ent-bollywood',['bollywood'],'Bollywood',8),loadTopicRail('tp-ent-animation',['animation'],'Animation',8)]);const recent=[...c,...k].filter(x=>Number(x.year)>=2025);render('tp-ent-trending',recent.slice(0,10));await loadLatestMovies()}
function setupSearch(){const form=$('tp-ent-search-form'),input=$('tp-ent-search'),root=$('tp-ent-search-results');if(!form)return;form.addEventListener('submit',async e=>{e.preventDefault();const q=input.value.trim();if(!q){root.innerHTML='<p class="tp-ent-empty">Enter a title to search.</p>';return}root.innerHTML='<p class="tp-ent-loading">Searching anime and series…</p>';const [anime,tv]=await Promise.allSettled([get('https://api.jikan.moe/v4/anime?q='+encodeURIComponent(q)+'&limit=6'),get('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(q))]);const items=[];if(anime.status==='fulfilled')items.push(...(anime.value.data||[]).slice(0,6).map(animeItem));if(tv.status==='fulfilled')items.push(...(tv.value||[]).slice(0,6).map(x=>tvItem(x.show,'Series')));root.innerHTML=items.length?items.map(card).join(''):'<p class="tp-ent-empty">No results found or the catalogue is temporarily unavailable. Try another title.</p>'})}
function init(){setupSearch();loadAnime().catch(()=>{['tp-ent-anime','tp-ent-gems','tp-ent-latest'].forEach(id=>render(id,[],'Live anime updates are temporarily unavailable. Please try again shortly.'))});loadTv().catch(()=>{render('tp-ent-cdrama',[],'Recent C-drama updates are temporarily unavailable.');render('tp-ent-kdrama',[],'Recent K-drama updates are temporarily unavailable.')})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();