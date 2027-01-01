(()=>{'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safe=s=>{try{const u=new URL(s);return u.protocol==='https:'?u.href:''}catch(_){return ''}};
const clean=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const state={items:[],filters:{year:'',country:'',genre:'',age:'',kind:''},errors:{}};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const norm=s=>String(s||'').normalize('NFKD').replace(/[^a-z0-9]/gi,'').toLowerCase();
async function get(url,attempt=0){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),11000);
 try{
  const response=await fetch(url,{headers:{Accept:'application/json'},signal:controller.signal});
  if((response.status===429||response.status>=500)&&attempt<2){await sleep(900*(attempt+1));return get(url,attempt+1)}
  if(!response.ok)throw Error('Catalogue request failed ('+response.status+')');
  return await response.json();
 }finally{clearTimeout(timer)}
}
function animeItem(a,kind){
 const rating=String(a.rating||'').match(/^(G|PG-13|PG|R\+|R|TV-14|TV-MA|TV-PG|TV-Y7|TV-Y)(?:\s|$)/i);
 return {title:a.title_english||a.title,poster:a.images?.jpg?.large_image_url||a.images?.jpg?.image_url||'',year:String(a.year||a.aired?.prop?.from?.year||''),country:'Japan',genre:(a.genres||[]).map(x=>x.name).filter(Boolean),age:rating?rating[1].toUpperCase():'Not provided',rating:a.score,kind,summary:clean(a.synopsis),url:a.url,members:a.members||0};
}
function tvItem(show,kind){
 const country=show.network?.country?.name||show.webChannel?.country?.name||'';
 return {title:show.name,poster:show.image?.original||show.image?.medium||'',year:(show.premiered||'').slice(0,4),country,genre:show.genres||[],age:'Not provided',rating:show.rating?.average,kind,summary:clean(show.summary),url:show.url};
}
function wikiItem(page,kind){
 const extract=clean(page.extract);
 const year=(extract.match(/\b(?:19|20)\d{2}\b/)||[])[0]||'';
 return {title:page.title,poster:page.thumbnail?.source||'',year,country:kind==='Nollywood'?'Nigeria':kind==='Bollywood'?'India':'',genre:[],age:'Not provided',rating:null,kind,summary:extract.slice(0,220),url:'https://en.wikipedia.org/?curid='+page.pageid};
}
function card(x){
 const poster=safe(x.poster),meta=[x.releaseDate,x.year,x.country,x.genre.slice(0,2).join(' · ')].filter(Boolean).join(' • '),rating=Number(x.rating);
 const image=poster?'<img loading="lazy" decoding="async" src="'+esc(poster)+'" alt="Poster or artwork for '+esc(x.title)+'" onerror="this.onerror=null;this.replaceWith(Object.assign(document.createElement(\'div\'),{className:\'dc-no-poster\',textContent:\'Artwork unavailable\'}))">':'<div class="dc-no-poster">Artwork unavailable</div>';
 const href=safe(x.url)||'https://www.google.com/search?q='+encodeURIComponent(x.title+' trailer and details');
 return '<article class="dc-poster-card" data-title="'+esc(x.title)+'"><a class="dc-poster-link" href="'+esc(href)+'" target="_blank" rel="noopener noreferrer" aria-label="Explore '+esc(x.title)+'">'+image+(Number.isFinite(rating)&&rating>0?'<span class="dc-rating">★ '+rating.toFixed(1)+'</span>':'')+'</a><div class="dc-poster-info"><h4>'+esc(x.title)+'</h4><p>'+esc(meta||x.kind)+'</p><small>'+(x.age!=='Not provided'?'Age: '+esc(x.age):'Age rating not provided by source')+'</small></div></article>';
}
function fillSelect(id,values,placeholder){
 const el=$(id);if(!el)return;
 const old=el.value,items=[...new Set(values.filter(v=>v!==''&&v!=null).map(String))];
 items.sort((a,b)=>id==='dc-year'?Number(b)-Number(a):a.localeCompare(b,undefined,{sensitivity:'base'}));
 el.innerHTML='<option value="">'+esc(placeholder)+'</option>'+items.map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join('');
 if(items.includes(old))el.value=old;
}
function populateFilters(){
 fillSelect('dc-year',state.items.map(x=>x.year),'All years');
 fillSelect('dc-country',state.items.map(x=>x.country),'All countries');
 fillSelect('dc-genre',state.items.flatMap(x=>x.genre),'All genres');
 fillSelect('dc-age',state.items.map(x=>x.age),'All age ratings');
 fillSelect('dc-kind',state.items.map(x=>x.kind),'All categories');
}
function matches(x){
 const f=state.filters;
 return (!f.year||x.year===f.year)&&(!f.country||x.country===f.country)&&(!f.genre||x.genre.includes(f.genre))&&(!f.age||x.age===f.age)&&(!f.kind||x.kind===f.kind);
}
function render(){
 const groups={'Anime':'dc-anime','Anime Movies':'dc-anime-movies','Movies':'dc-movies','C-Drama':'dc-cdrama','K-Drama':'dc-kdrama','J-Drama':'dc-jdrama','Hidden Gems':'dc-hidden-gems','Nollywood':'dc-nollywood','Bollywood':'dc-bollywood'};
 Object.entries(groups).forEach(([kind,id])=>{
  const root=$(id);if(!root)return;
  const items=state.items.filter(x=>x.kind===kind&&matches(x));
  root.innerHTML=items.length?items.map(card).join(''):'<p class="dc-empty">'+esc(state.errors[id]||'No verified titles match these filters in this collection. Clear a filter or try another category.')+'</p>';
 });
 const active=Object.values(state.filters).filter(Boolean).length;
 if($('dc-filter-count'))$('dc-filter-count').textContent=String(active);
 if($('dc-filter-status'))$('dc-filter-status').textContent=active?state.items.filter(matches).length+' matching titles across the catalogue.':'Filters apply to every collection below.';
}
async function pool(items,worker,limit=2){
 let next=0;
 const runners=Array.from({length:Math.min(limit,items.length)},async()=>{
  while(true){const index=next++;if(index>=items.length)return;try{await worker(items[index],index)}catch(_){}await sleep(400)}
 });
 await Promise.all(runners);
}
async function loadAnime(){
 try{
  const top=await get('https://api.jikan.moe/v4/seasons/now?limit=24');
  const anime=(top.data||[]).map(a=>animeItem(a,'Anime'));
  state.items.push(...anime);
  const hidden=anime.filter(x=>x.members<350000&&Number(x.rating)>=7.5).slice(0,12).map(x=>({...x,kind:'Hidden Gems'}));
  state.items.push(...hidden);
 }catch(_){state.errors['dc-anime']='Anime catalogue could not load. Refresh to retry.';state.errors['dc-hidden-gems']='Hidden gems could not load. Refresh to retry.'}
 try{
  await sleep(1100);
  const movies=await get('https://api.jikan.moe/v4/anime?type=movie&order_by=start_date&sort=desc&limit=24');
  state.items.push(...(movies.data||[]).filter(x=>x.type==='Movie').map(x=>animeItem(x,'Anime Movies')));
 }catch(_){state.errors['dc-anime-movies']='Anime film catalogue could not load. Refresh to retry.'}
 try{
  await sleep(1100);
  const gems=await get('https://api.jikan.moe/v4/anime?order_by=members&sort=asc&min_score=7.5&limit=18');
  const extra=(gems.data||[]).map(x=>animeItem(x,'Hidden Gems')).filter(x=>!state.items.some(y=>y.title===x.title));
  state.items.push(...extra);
 }catch(_){}
}
async function tvSearch(title,kind,expectedCountry){
 const rows=await get('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(title));
 const show=(rows||[]).map(x=>x.show).find(s=>s&&norm(s.name)===norm(title));
 if(!show)return null;
 const item=tvItem(show,kind);
 if(expectedCountry&&item.country.toLowerCase()!==expectedCountry.toLowerCase())return null;
 return item;
}
async function loadTV(kind,titles,country,id){
 const found=[];
 await pool(titles,async title=>{try{const item=await tvSearch(title,kind,country);if(item&&!found.some(x=>norm(x.title)===norm(item.title)))found.push(item)}catch(_){}},2);
 state.items.push(...found);
 if(!found.length)state.errors[id]=kind+' catalogue has no exact, country-verified matches right now.';
}
async function wikiSearch(title,kind,id){
 const url='https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch='+encodeURIComponent('intitle:"'+title+'"')+'&gsrlimit=6&prop=pageimages%7Cextracts&piprop=thumbnail&pithumbsize=500&exintro=1&explaintext=1&format=json&origin=*';
 const data=await get(url);
 const pages=Object.values(data.query?.pages||{});
 const target=norm(title);
 const exact=pages.find(page=>norm(page.title)===target||norm(page.title).startsWith(target)&&target.length>8);
 if(!exact)return null;
 return wikiItem(exact,kind);
}
async function loadWikiCollection(kind,titles,id){
 const found=[];
 await pool(titles,async details=>{
  try{
   const item=await wikiSearch(details.title,kind,id);
   const record=item||{title:details.title,poster:'',age:'Not provided',rating:null,summary:'',url:''};
   if(!found.some(x=>norm(x.title)===norm(details.title)))found.push({...record,title:details.title,year:String(details.year),releaseDate:details.date,country:details.country||'',genre:details.genre||[],kind});
  }catch(_){}
 },3);
 found.sort((a,b)=>String(b.releaseDate).localeCompare(String(a.releaseDate)));
 state.items.push(...found);
 if(!found.length)state.errors[id]=kind+' latest-film posters could not be verified from the public catalogue right now.';
}
function init(){
 const toggle=$('dc-filter-toggle'),panel=$('dc-filter-panel');
 toggle?.addEventListener('click',()=>{const open=panel.hidden;panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open))});
 $('dc-apply')?.addEventListener('click',()=>{['year','country','genre','age','kind'].forEach(k=>{const el=$('dc-'+k);state.filters[k]=el?el.value:''});render()});
 $('dc-reset')?.addEventListener('click',()=>{['year','country','genre','age','kind'].forEach(k=>{const el=$('dc-'+k);if(el)el.value='';state.filters[k]=''});render()});
 const jobs=[
  loadAnime(),
  loadTV('C-Drama',['The Double','The Legend of Shen Li','Blossoms in Adversity','Are You the One','Love Between Fairy and Devil','Hidden Love','The Untamed'],'China','dc-cdrama'),
  loadTV('K-Drama',['When Life Gives You Tangerines','Weak Hero','Moving','Lovely Runner','Queen of Tears','A Shop for Killers','Squid Game','The Glory'],'South Korea','dc-kdrama'),
  loadTV('J-Drama',['First Love','Alice in Borderland','House of Ninjas','The Makanai','Midnight Diner'],'Japan','dc-jdrama'),
  loadWikiCollection('Movies',[
   {title:'Godzilla Minus Zero',date:'2026-11-03',year:2026,country:'Japan',genre:['Science Fiction']},
   {title:'The Cat in the Hat',date:'2026-10-31',year:2026,country:'United States',genre:['Animation']},
   {title:'Wildwood',date:'2026-10-22',year:2026,country:'United States',genre:['Animation']},
   {title:'Clayface',date:'2026-10-19',year:2026,country:'United States',genre:['Drama']},
   {title:'You Can See Everything',date:'2026-10-16',year:2026,country:'United States',genre:['Documentary']},
   {title:'La Bola Negra',date:'2026-09-25',year:2026,country:'Spain',genre:['Drama']},
   {title:'The Odyssey',date:'2026-07-15',year:2026,country:'United States',genre:['Adventure']},
   {title:'The Invite',date:'2026-06-25',year:2026,country:'United States',genre:['Comedy']},
   {title:'Toy Story 5',date:'2026-06-17',year:2026,country:'United States',genre:['Animation']},
   {title:'Backrooms',date:'2026-05-27',year:2026,country:'United States',genre:['Horror']},
   {title:'Obsession',date:'2026-05-13',year:2026,country:'United States',genre:['Horror']},
   {title:'Project Hail Mary',date:'2026-03-15',year:2026,country:'United States',genre:['Science Fiction']},
   {title:'Fatherland',date:'2026-06-19',year:2026,country:'Poland',genre:['Drama']}
  ],'dc-movies'),
  loadWikiCollection('Nollywood',[
   {title:'The Four: No One Fights Alone',date:'2026-12-11',year:2026,country:'Nigeria',genre:['Drama']},
   {title:"The Secret Lives of Baba Segi's Wives",date:'2026-12-04',year:2026,country:'Nigeria',genre:['Drama']},
   {title:'Bestie',date:'2026-12-16',year:2026,country:'Nigeria',genre:['Drama']},
   {title:'Black Market',date:'2026-10-02',year:2026,country:'Nigeria',genre:['Thriller']},
   {title:'Call of My Life',date:'2026-05-01',year:2026,country:'Nigeria',genre:['Romance','Comedy']},
   {title:'Agbara Nla: The Return',date:'2026-10-01',year:2026,country:'Nigeria',genre:['Drama']},
   {title:'Love and New Notes',date:'2026-02-01',year:2026,country:'Nigeria',genre:['Romance']},
   {title:'The Return of Arinzo',date:'2026-04-03',year:2026,country:'Nigeria',genre:['Drama']}
  ],'dc-nollywood'),
  loadWikiCollection('Bollywood',[
   {title:'King',date:'2026-12-24',year:2026,country:'India',genre:['Action']},
   {title:'Chor Nikal Ke Bhaga 2',date:'2026-12-17',year:2026,country:'India',genre:['Thriller']},
   {title:'Ramayana: Part 1',date:'2026-11-05',year:2026,country:'India',genre:['Fantasy']},
   {title:'Drishyam: The Conclusion',date:'2026-10-02',year:2026,country:'India',genre:['Thriller']},
   {title:'Mirzapur: The Movie',date:'2026-09-04',year:2026,country:'India',genre:['Crime']},
   {title:'Toxic',date:'2026-08-26',year:2026,country:'India',genre:['Action']},
   {title:'Awarapan 2',date:'2026-08-14',year:2026,country:'India',genre:['Action','Drama']},
   {title:'Mardaani 3',date:'2026-01-30',year:2026,country:'India',genre:['Crime','Thriller']}
  ],'dc-bollywood')
 ];
 Promise.allSettled(jobs).then(()=>{
  for(const [id,kind] of [['dc-anime','Anime'],['dc-anime-movies','Anime Movies'],['dc-movies','Movies'],['dc-cdrama','C-Drama'],['dc-kdrama','K-Drama'],['dc-jdrama','J-Drama'],['dc-hidden-gems','Hidden Gems'],['dc-nollywood','Nollywood'],['dc-bollywood','Bollywood']]){
   if(!state.items.some(x=>x.kind===kind)&&!state.errors[id])state.errors[id]=kind+' collection is temporarily unavailable.';
  }
  populateFilters();render();
  document.querySelectorAll('.dc-loading').forEach(node=>node.remove());
  if($('dc-filter-status'))$('dc-filter-status').textContent=state.items.length+' verified titles loaded. Missing ratings and catalogue fields are not guessed.';
 });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();