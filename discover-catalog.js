(()=>{'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safe=s=>{try{const u=new URL(s);return u.protocol==='https:'?u.href:''}catch(_){return ''}};
const clean=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const norm=s=>String(s||'').normalize('NFKD').replace(/[^a-z0-9]/gi,'').toLowerCase();
const ids=['dc-anime','dc-anime-movies','dc-movies','dc-cdrama','dc-kdrama','dc-jdrama','dc-hidden-gems','dc-nollywood','dc-bollywood'];
const groups={'Anime':'dc-anime','Anime Movies':'dc-anime-movies','Movies':'dc-movies','C-Drama':'dc-cdrama','K-Drama':'dc-kdrama','J-Drama':'dc-jdrama','Hidden Gems':'dc-hidden-gems','Nollywood':'dc-nollywood','Bollywood':'dc-bollywood'};
const state={items:[],filters:{year:'',country:'',genre:'',age:'',kind:''},status:{},errors:{}};
ids.forEach(id=>state.status[id]='loading');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function get(url){
 let last;
 for(let attempt=0;attempt<3;attempt++){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
  try{
   const response=await fetch(url,{headers:{Accept:'application/json'},signal:controller.signal});
   if(response.status===429||response.status>=500){
    const retry=response.headers.get('Retry-After');
    if(attempt<2){await sleep(Math.min(5000,Math.max(1200,retry?Number(retry)*1000:1200*(attempt+1))));continue}
   }
   if(!response.ok)throw Error('HTTP '+response.status);
   return await response.json();
  }catch(error){last=error;if(attempt===2)throw error;if(error.name==='AbortError')await sleep(500)}
  finally{clearTimeout(timer)}
 }
 throw last||Error('Catalogue unavailable');
}
function animeItem(a,kind){
 const rating=String(a.rating||'').match(/^(PG-13|PG|R\+|R|TV-14|TV-MA|TV-PG|TV-Y7|TV-Y|G)(?:\s|$)/i);
 return {title:a.title_english||a.title,poster:a.images?.webp?.large_image_url||a.images?.jpg?.large_image_url||a.images?.jpg?.image_url||'',year:String(a.year||a.aired?.prop?.from?.year||''),country:'Japan',genre:(a.genres||[]).map(x=>x.name).filter(Boolean),age:rating?rating[1].toUpperCase():'Not provided',rating:a.score,kind,summary:clean(a.synopsis),url:a.url,members:a.members||0};
}
function tvItem(show,kind){
 return {title:show.name,poster:show.image?.original||show.image?.medium||'',year:(show.premiered||'').slice(0,4),country:show.network?.country?.name||show.webChannel?.country?.name||'',genre:show.genres||[],age:'Not provided',rating:show.rating?.average,kind,summary:clean(show.summary),url:show.url};
}
function wikiItem(page,kind){
 return {title:page.title,poster:page.thumbnail?.source||'',year:'',country:kind==='Nollywood'?'Nigeria':kind==='Bollywood'?'India':'',genre:[],age:'Not provided',rating:null,kind,summary:clean(page.extract).slice(0,220),url:'https://en.wikipedia.org/?curid='+page.pageid};
}
function card(x){
 const poster=safe(x.poster),meta=[x.releaseDate,x.year,x.country,(x.genre||[]).slice(0,2).join(' · ')].filter(Boolean).join(' • '),rating=Number(x.rating);
 const image=poster?'<img loading="lazy" decoding="async" src="'+esc(poster)+'" alt="Poster or artwork for '+esc(x.title)+'" onerror="const rail=this.closest(\'.dc-poster-rail\');this.closest(\'.dc-poster-card\')?.remove();if(rail&&!rail.querySelector(\'.dc-poster-card\'))rail.innerHTML=\'<p class=&quot;dc-empty&quot;>No verified poster artwork is available in this collection right now.</p>\'">' :'';
 const href=safe(x.url)||'https://www.google.com/search?q='+encodeURIComponent(x.title+' trailer and details');
 return '<article class="dc-poster-card" data-title="'+esc(x.title)+'"><a class="dc-poster-link" href="'+esc(href)+'" target="_blank" rel="noopener noreferrer" aria-label="Explore '+esc(x.title)+'">'+image+(Number.isFinite(rating)&&rating>0?'<span class="dc-rating">★ '+rating.toFixed(1)+'</span>':'')+'</a><div class="dc-poster-info"><h4>'+esc(x.title)+'</h4><p>'+esc(meta||x.kind)+'</p><small>'+(x.age!=='Not provided'?'Age: '+esc(x.age):'Age rating not provided by source')+'</small></div></article>';
}
function fillSelect(id,values,placeholder){
 const el=$(id);if(!el)return;
 const old=el.value,items=[...new Set(values.filter(v=>v!==''&&v!=null).map(String))];
 items.sort((a,b)=>id==='dc-year'?Number(b)-Number(a):a.localeCompare(b,undefined,{sensitivity:'base'}));
 el.innerHTML='<option value="">'+esc(placeholder)+'</option>'+items.map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join('');
 if(items.includes(old))el.value=old;else el.value='';
}
function populateFilters(){
 const years=Array.from({length:48},(_,i)=>String(2027-i));
 const countries=['Argentina','Australia','Brazil','Canada','China','Egypt','France','Germany','Ghana','India','Indonesia','Italy','Japan','Kenya','Malaysia','Mexico','Nigeria','Pakistan','Philippines','Poland','South Africa','South Korea','Spain','Taiwan','Thailand','Turkey','Uganda','United Kingdom','United States','Vietnam'];
 const genres=['Action','Adventure','Animation','Comedy','Crime','Documentary','Drama','Fantasy','Horror','Mystery','Romance','Science Fiction','Thriller'];
 fillSelect('dc-year',[...years,...state.items.map(x=>x.year)],'All years');
 fillSelect('dc-country',[...countries,...state.items.map(x=>x.country)],'All countries');
 fillSelect('dc-genre',[...genres,...state.items.flatMap(x=>x.genre||[])],'All genres');
 fillSelect('dc-age',['G','PG','PG-13','R','R+','TV-Y','TV-Y7','TV-PG','TV-14','TV-MA','Not provided',...state.items.map(x=>x.age)],'All age ratings');
 fillSelect('dc-kind',Object.keys(groups),'All categories');
}
function matches(x){
 const f=state.filters;
 return (!f.year||x.year===f.year)&&(!f.country||x.country===f.country)&&(!f.genre||(x.genre||[]).includes(f.genre))&&(!f.age||x.age===f.age)&&(!f.kind||x.kind===f.kind);
}
function render(){
 Object.entries(groups).forEach(([kind,id])=>{
  const root=$(id);if(!root)return;
  const items=state.items.filter(x=>x.kind===kind&&!!safe(x.poster)&&matches(x));
  if(items.length){root.innerHTML=items.map(card).join('');return}
  const active=Object.values(state.filters).some(Boolean);
  const message=state.status[id]==='loading'?'Loading this collection…':state.errors[id]|| (active?'No titles in this collection match all selected filters. Try clearing one filter.':'No titles are available in this collection right now.');
  root.innerHTML='<p class="dc-empty">'+esc(message)+'</p>';
 });
 const active=Object.values(state.filters).filter(Boolean).length;
 if($('dc-filter-count'))$('dc-filter-count').textContent=String(active);
 if($('dc-filter-status'))$('dc-filter-status').textContent=active?state.items.filter(matches).length+' matching titles across '+new Set(state.items.filter(matches).map(x=>x.kind)).size+' categories.':'Filters apply across every collection. '+state.items.length+' titles loaded so far.';
 renderActiveFilters();
}
function applyFilters(){['year','country','genre','age','kind'].forEach(k=>{const el=$('dc-'+k);state.filters[k]=el?el.value:''});render()}
function renderActiveFilters(){
 const actions=document.querySelector('.dc-filter-actions');if(!actions)return;
 let bar=$('dc-active-filters');if(!bar){bar=document.createElement('div');bar.id='dc-active-filters';bar.className='dc-active-filters';bar.setAttribute('aria-label','Active filters');actions.after(bar)}
 const labels={year:'Year',country:'Country',genre:'Genre',age:'Age',kind:'Category'};
 const active=Object.entries(state.filters).filter(([,value])=>value);bar.replaceChildren();bar.hidden=!active.length;
 active.forEach(([key,value])=>{const chip=document.createElement('span');chip.className='dc-active-chip';chip.textContent=labels[key]+': '+value;const remove=document.createElement('button');remove.type='button';remove.setAttribute('aria-label','Remove '+labels[key]+' filter');remove.textContent='×';remove.addEventListener('click',()=>{state.filters[key]='';const select=$('dc-'+key);if(select)select.value='';render()});chip.append(remove);bar.append(chip)});
}
function updateCollection(id,items,error){
 if(items?.length)state.items.push(...items);
 state.status[id]='done';
 if(error)state.errors[id]=error;
 populateFilters();render();
}
async function pool(items,worker,limit=2){
 let next=0;
 await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{
  while(true){const index=next++;if(index>=items.length)return;try{await worker(items[index],index)}catch(_){}await sleep(350)}
 }));
}
async function loadAnimeMovies(){
 const movieId='dc-anime-movies';state.status[movieId]='loading';render();
 try{
  const year=new Date().getFullYear();
  const data=await get('https://api.jikan.moe/v4/anime?type=movie&start_date='+(year-1)+'-01-01&order_by=start_date&sort=desc&limit=24');
  const movies=(data.data||[]).filter(x=>x.type==='Movie').map(x=>animeItem(x,'Anime Movies')).filter(x=>safe(x.poster));
  updateCollection(movieId,movies,movies.length?'':'No recent anime films with verified poster artwork were returned by the source.');
 }catch(_){updateCollection(movieId,[],'Anime film catalogue could not load. Check your connection and tap Refresh.')}
}
async function loadAnime(){
 const movieJob=loadAnimeMovies();
 const id='dc-anime';state.status[id]='loading';render();
 let mapped=[];
 try{
  const years=[new Date().getFullYear(),new Date().getFullYear()-1];
  const payloads=await Promise.all(years.map(async year=>{
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
   try{
    const url='https://kitsu.io/api/edge/anime?filter%5BseasonYear%5D='+encodeURIComponent(String(year))+'&include=genres&sort=-startDate&page%5Blimit%5D=40';
    const response=await fetch(url,{headers:{Accept:'application/vnd.api+json'},signal:controller.signal});
    if(!response.ok)throw Error('Kitsu HTTP '+response.status);
    return await response.json();
   }finally{clearTimeout(timer)}
  }));
  const rows=payloads.flatMap(payload=>Array.isArray(payload.data)?payload.data:[]);
  const included=payloads.flatMap(payload=>payload.included||[]);
  const genreMap=new Map(included.filter(x=>x.type==='genres').map(x=>[String(x.id),x.attributes?.name]));
  mapped=Array.from(new Map(rows.filter(row=>row&&row.id).map(row=>[String(row.id),row])).values()).map(row=>{
   const a=row.attributes||{},date=String(a.startDate||''),year=Number(date.slice(0,4));
   return {title:a.titles?.en||a.titles?.en_jp||a.canonicalTitle||'',poster:a.posterImage?.large||a.posterImage?.medium||a.coverImage?.large||'',year:String(year||''),country:'Japan',genre:(row.relationships?.genres?.data||[]).map(g=>genreMap.get(String(g.id))).filter(Boolean),age:a.ageRating||'Not provided',rating:Number.isFinite(Number(a.averageRating))?Number(a.averageRating)/10:null,kind:'Anime',summary:clean(a.synopsis||a.description),url:'https://kitsu.io/anime/'+encodeURIComponent(a.slug||row.id),members:Number(a.userCount)||0,startDate:date};
  }).filter(x=>x.title&&Number(x.year)>=new Date().getFullYear()-1&&Number(x.year)<=new Date().getFullYear()+1&&safe(x.poster));
 }catch(_){mapped=[]}
 if(!mapped.length){
  try{
   const year=new Date().getFullYear(),startDate=(year-1)+'-01-01',endDate=(year+1)+'-12-31';
   const [catalogue,now,upcoming]=await Promise.all([
    get('https://api.jikan.moe/v4/anime?start_date='+startDate+'&end_date='+endDate+'&order_by=start_date&sort=desc&limit=25'),
    get('https://api.jikan.moe/v4/seasons/now?limit=25'),
    get('https://api.jikan.moe/v4/seasons/upcoming?limit=25')
   ]);
   const rows=[...(catalogue.data||[]),...(now.data||[]),...(upcoming.data||[])];
   const seen=new Set();
   mapped=rows.filter(x=>{const key=x.mal_id||x.url;if(!key||seen.has(key))return false;seen.add(key);return true})
    .map(x=>({...animeItem(x,'Anime'),members:Number(x.members)||0}))
    .filter(x=>x.title&&x.poster&&Number(x.year)>=year-1&&Number(x.year)<=year+1);
  }catch(_){mapped=[]}
 }
 mapped.sort((a,b)=>String(b.startDate||'').localeCompare(String(a.startDate||''))||Number(b.year)-Number(a.year)||Number(b.rating)-Number(a.rating));
 const hidden=mapped.filter(x=>x.members>0&&x.members<=250000&&Number(x.rating)>=6.8)
  .sort((a,b)=>Number(b.rating)-Number(a.rating)||Number(a.members)-Number(b.members));
 const gems=hidden.length>=4?hidden:mapped.filter(x=>x.members>0&&x.members<=500000&&Number(x.rating)>=6.2)
  .sort((a,b)=>Number(b.rating)-Number(a.rating)||Number(a.members)-Number(b.members));
 if(mapped.length){
  updateCollection(id,mapped,'No recent anime with verified poster artwork are available.');
  updateCollection('dc-hidden-gems',gems.map(x=>({...x,kind:'Hidden Gems'})),'No recent hidden gems currently meet the rating, audience and poster-artwork checks.');
 }else{
  updateCollection(id,[],'The live anime catalogue could not load. Check your connection and refresh.');
  updateCollection('dc-hidden-gems',[],'Hidden gems are unavailable because the anime catalogue did not respond.');
 }
 await movieJob;
}
async function tvSearch(title,kind,expectedCountry){
 const rows=await get('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(title));
 const show=(rows||[]).map(x=>x.show).find(s=>s&&norm(s.name)===norm(title));
 if(!show)return null;
 const item=tvItem(show,kind);
 if(!safe(item.poster))return null;
 if(expectedCountry){if(!item.country)item.country=expectedCountry;if(item.country.toLowerCase()!==expectedCountry.toLowerCase())return null;}
 return item;
}
async function loadTV(kind,titles,country,id){
 state.status[id]='loading';render();const found=[];
 await pool(titles,async title=>{try{const item=await tvSearch(title,kind,country);if(item&&!found.some(x=>norm(x.title)===norm(item.title)))found.push(item)}catch(_){}},2);
 const minYear=new Date().getFullYear()-2;const recent=found.filter(item=>Number(item.year)>=minYear&&safe(item.poster));
 updateCollection(id,recent,recent.length?'':kind+' has no recent, country-verified titles with poster artwork right now. Older titles are intentionally excluded.');
}
async function wikiSearch(title){
 const url='https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch='+encodeURIComponent('intitle:"'+title+'"')+'&gsrlimit=6&prop=pageimages%7Cextracts&piprop=thumbnail&pithumbsize=500&exintro=1&explaintext=1&format=json&origin=*';
 const data=await get(url),pages=Object.values(data.query?.pages||{}),target=norm(title);
 return pages.find(page=>norm(page.title)===target)||null;
}
async function loadWikiCollection(kind,titles,id){
 state.status[id]='loading';render();const found=[];
 await pool(titles,async details=>{
  try{
   const page=await wikiSearch(details.title);
   if(!page?.thumbnail?.source||Number(details.year)<new Date().getFullYear()-1||Number(details.year)>new Date().getFullYear())return;
   const record=wikiItem(page,kind);
   if(!safe(record.poster))return;
   found.push({...record,title:details.title,year:String(details.year),releaseDate:details.date,country:details.country||record.country,genre:details.genre||[],kind});
  }catch(_){
   // Omit the title rather than showing a card without verified artwork.
  }
 },2);
 found.sort((a,b)=>String(b.releaseDate).localeCompare(String(a.releaseDate)));
 updateCollection(id,found,found.length?'':kind+' has no titles with verified poster artwork right now. Try again later.');
}
function init(){
 const toggle=$('dc-filter-toggle'),panel=$('dc-filter-panel');
 toggle?.addEventListener('click',()=>{const open=panel.hidden;panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open))});
 $('dc-apply')?.addEventListener('click',applyFilters);
 ['year','country','genre','age','kind'].forEach(k=>$('dc-'+k)?.addEventListener('change',applyFilters));
 $('dc-reset')?.addEventListener('click',()=>{['year','country','genre','age','kind'].forEach(k=>{const el=$('dc-'+k);if(el)el.value='';state.filters[k]=''});render()});
 populateFilters();render();
 const jobs=[
  loadAnime(),
  loadTV('C-Drama',['The First Frost','The Legend of Zang Hai','The Prisoner of Beauty','Love in the Clouds','The Blossoming Love','Flourished Peony','The Immortal Ascension','Speed and Love'],'China','dc-cdrama'),
  loadTV('K-Drama',['100 Days of Deception','The Judge Returns','To My Beloved Thief','Spring Fever','Can This Love Be Translated?','No Tail to Tell','Undercover Miss Hong','Recipe for Love','When Life Gives You Tangerines','Weak Hero Class 2','Study Group','Bon Appétit, Your Majesty'],'South Korea','dc-kdrama'),
  loadTV('J-Drama',['Asura','Alice in Borderland: Season 3','Gannibal Season 2','Glass Heart','Last Samurai Standing','The Hot Spot','Tokyo Salad Bowl','Who Saw the Peacock Dance in the Jungle?'],'Japan','dc-jdrama'),
  loadWikiCollection('Movies',[
   {title:'Godzilla Minus Zero',date:'2026-11-03',year:2026,country:'Japan',genre:['Science Fiction']},{title:'The Cat in the Hat',date:'2026-10-31',year:2026,country:'United States',genre:['Animation']},{title:'Wildwood',date:'2026-10-22',year:2026,country:'United States',genre:['Animation']},{title:'Clayface',date:'2026-10-19',year:2026,country:'United States',genre:['Drama']},{title:'You Can See Everything',date:'2026-10-16',year:2026,country:'United States',genre:['Documentary']},{title:'La Bola Negra',date:'2026-09-25',year:2026,country:'Spain',genre:['Drama']},{title:'The Odyssey',date:'2026-07-15',year:2026,country:'United States',genre:['Adventure']},{title:'The Invite',date:'2026-06-25',year:2026,country:'United States',genre:['Comedy']},{title:'Toy Story 5',date:'2026-06-17',year:2026,country:'United States',genre:['Animation']},{title:'Backrooms',date:'2026-05-27',year:2026,country:'United States',genre:['Horror']},{title:'Obsession',date:'2026-05-13',year:2026,country:'United States',genre:['Horror']},{title:'Project Hail Mary',date:'2026-03-15',year:2026,country:'United States',genre:['Science Fiction']},{title:'Fatherland',date:'2026-06-19',year:2026,country:'Poland',genre:['Drama']}
  ],'dc-movies'),
  loadWikiCollection('Nollywood',[
   {title:'The Four: No One Fights Alone',date:'2026-12-11',year:2026,country:'Nigeria',genre:['Drama']},{title:"The Secret Lives of Baba Segi's Wives",date:'2026-12-04',year:2026,country:'Nigeria',genre:['Drama']},{title:'Bestie',date:'2026-12-16',year:2026,country:'Nigeria',genre:['Drama']},{title:'Black Market',date:'2026-10-02',year:2026,country:'Nigeria',genre:['Thriller']},{title:'Call of My Life',date:'2026-05-01',year:2026,country:'Nigeria',genre:['Romance','Comedy']},{title:'Agbara Nla: The Return',date:'2026-10-01',year:2026,country:'Nigeria',genre:['Drama']},{title:'Love and New Notes',date:'2026-02-01',year:2026,country:'Nigeria',genre:['Romance']},{title:'The Return of Arinzo',date:'2026-04-03',year:2026,country:'Nigeria',genre:['Drama']}
  ],'dc-nollywood'),
  loadWikiCollection('Bollywood',[
   {title:'King',date:'2026-12-24',year:2026,country:'India',genre:['Action']},{title:'Chor Nikal Ke Bhaga 2',date:'2026-12-17',year:2026,country:'India',genre:['Thriller']},{title:'Ramayana: Part 1',date:'2026-11-05',year:2026,country:'India',genre:['Fantasy']},{title:'Drishyam: The Conclusion',date:'2026-10-02',year:2026,country:'India',genre:['Thriller']},{title:'Mirzapur: The Movie',date:'2026-09-04',year:2026,country:'India',genre:['Crime']},{title:'Toxic',date:'2026-08-26',year:2026,country:'India',genre:['Action']},{title:'Awarapan 2',date:'2026-08-14',year:2026,country:'India',genre:['Action','Drama']},{title:'Mardaani 3',date:'2026-01-30',year:2026,country:'India',genre:['Crime','Thriller']}
  ],'dc-bollywood')
 ];
 Promise.allSettled(jobs).then(()=>{
  ids.forEach(id=>{if(state.status[id]!=='done'&&!state.errors[id]){state.status[id]='done';state.errors[id]='This collection is temporarily unavailable. Refresh to retry.'}});
  populateFilters();render();
 });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();