(() => {
 const FN = "https://ndldroodunoxlitifymo.supabase.co/functions/v1/football-api";
 const API_KEY = "sb_publishable_SVfXK8tYaYhRHp3tgQL3Mw_tg2F2DKl";
 const SPORT_SCORE = window.TrendPulseSportScore;
 const ACTIVE_PROVIDER = "sportscore";
 const $ = id => document.getElementById(id);
 const today = new Date(); const localDate = new Date(today.getTime()-today.getTimezoneOffset()*60000).toISOString().slice(0,10);
 $("match-date").value = localDate;
 let view="today", selected=null, matches=[], gender="all";
 const filterHome=$("filter-home"),filterAway=$("filter-away"),filterTime=$("filter-time");
 const matchHour=m=>{const d=new Date(m.fixture?.date||"");return Number.isNaN(d.getTime())?null:d.getHours()};
 function populateTeamFilters(){
  const previousHome=filterHome.value,previousAway=filterAway.value,teams=new Map();
  matches.forEach(m=>[m.teams?.home,m.teams?.away].forEach(t=>{if(t?.id!=null&&t?.name)teams.set(String(t.id),t.name)}));
  const options=[...teams.entries()].sort((a,b)=>a[1].localeCompare(b[1])).map(([id,name])=>'<option value="'+safe(id)+'">'+safe(name)+'</option>').join("");
  filterHome.innerHTML='<option value="">Any home team</option>'+options;
  filterAway.innerHTML='<option value="">Any away team</option>'+options;
  filterHome.value=teams.has(previousHome)?previousHome:"";
  filterAway.value=teams.has(previousAway)?previousAway:"";
 }
 function timeMatches(m){
  const bucket=filterTime.value;if(bucket==="all")return true;
  const hour=matchHour(m);if(hour===null)return false;
  return bucket==="morning"?hour>=6&&hour<12:bucket==="afternoon"?hour>=12&&hour<17:bucket==="evening"?hour>=17&&hour<21:hour>=21||hour<6;
 }
 function clearMatchFilters(){filterHome.value="";filterAway.value="";filterTime.value="all";renderFixtures();}

 const status = (message,error=false) => { $("status").textContent=message; $("status").className="status"+(error?" error":""); };
 async function api(route,params={}) {
   const url=new URL(FN); url.searchParams.set("route",route); Object.entries(params).forEach(([k,v])=>{if(v!==undefined&&v!==null&&v!=="")url.searchParams.set(k,v)});
   const controller=new AbortController();
   const timeout=setTimeout(()=>controller.abort(),12000);
   let res;
   try {
    res=await fetch(url,{headers:{apikey:API_KEY},signal:controller.signal});
   } catch(err) {
    if(err?.name==="AbortError") throw new Error("Football data request timed out. Please try again.");
    throw new Error("Unable to connect to the football data service. Check your connection and try again.");
   } finally {
    clearTimeout(timeout);
   }
   const body=await res.json().catch(()=>null);
   if(!res.ok) throw new Error(body?.error||body?.message||"Football service request failed ("+res.status+")");
   if(body?.errors&&Object.keys(body.errors).length) throw new Error(JSON.stringify(body.errors));
   if(!body||!Array.isArray(body.response)) throw new Error("The football service returned an unexpected response. Please try again.");
   return body.response;
 }
 const safe = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function isWomensMatch(m) {
  const league=String(m.league?.name||"");
  return /women|womens|female|femen[ií]|feminin|frauen|ladies|girls|\bwsl\b|\bnwsl\b|\bd1f\b|liga f|serie a fem|bundesliga women|uwcl/i.test(league);
 }
 function visibleMatches() {
  return matches.filter(m=>(gender==="all"||(gender==="women"?isWomensMatch(m):!isWomensMatch(m)))&&(!filterHome.value||String(m.teams?.home?.id)===filterHome.value)&&(!filterAway.value||String(m.teams?.away?.id)===filterAway.value)&&timeMatches(m));
 }
 function renderFixtures() {
  const shown=visibleMatches();
  $("match-count").textContent=shown.length+" matches";
  if(!shown.length){
   $("fixtures").innerHTML='<div class="empty">No matches found for this selection.</div>';
   return;
  }
  const groups=new Map();
  shown.forEach(m=>{
   const league=m.league||{};
   const key=String(league.id??(league.name||"Other")+"|"+(league.country||""));
   if(!groups.has(key))groups.set(key,{name:league.name||"Other competitions",country:league.country||"International",matches:[]});
   groups.get(key).matches.push(m);
  });
  $("fixtures").innerHTML=[...groups.entries()].map(([key,group])=>
   '<section class="competition-group" aria-label="'+safe(group.name)+'">'+
    '<div class="competition-heading"><span class="competition-country">'+safe(group.country)+'</span><h3>'+safe(group.name)+'</h3><small>'+group.matches.length+' '+(group.matches.length===1?'match':'matches')+'</small></div>'+
    group.matches.map(m=>{
     const f=m.fixture||{},t=m.teams||{},g=m.goals||{},live=["1H","HT","2H","ET","P","LIVE"].includes(f.status?.short);
     return '<button class="fixture '+(selected===f.id?'selected':'')+'" data-id="'+safe(f.id)+'"><div class="fixture-top"><span>'+safe(group.name)+' · '+safe(group.country)+'</span><span class="'+(live?'fixture-live':'')+'">'+(live?'● LIVE · ':'')+safe(f.status?.long||f.status?.short||"Scheduled")+' '+safe(f.status?.elapsed?f.status.elapsed+"'":"")+'</span></div><div class="teams"><span class="team"><img src="'+safe(t.home?.logo)+'" alt=""><span class="team-name">'+safe(t.home?.name)+'</span></span><span class="score">'+safe(g.home??"-")+' : '+safe(g.away??"-")+'</span><span class="team away"><span class="team-name">'+safe(t.away?.name)+'</span><img src="'+safe(t.away?.logo)+'" alt=""></span></div></button>';
    }).join("")+
   '</section>'
  ).join("");
  document.querySelectorAll(".fixture").forEach(b=>b.addEventListener("click",()=>loadEvents(String(b.dataset.id))));
 }
 async function loadEvents(id) {
  selected=String(id);
  renderFixtures();
  const chosen=matches.find(m=>String(m.fixture?.id)===selected);
  const home=chosen?.teams?.home?.name||"Home team";
  const away=chosen?.teams?.away?.name||"Away team";
  $("events-title").textContent=home+" vs "+away;
  $("events-hint").textContent="Loading match details…";
  $("events").innerHTML='<p class="empty">Loading match details…</p>';
  try {
   const detail=ACTIVE_PROVIDER==="sportscore"?await SPORT_SCORE.getMatch(selected):{events:await api("fixtures/events",{fixture:selected})};
   const list=Array.isArray(detail.events)?detail.events:[];
   $("events-hint").textContent=list.length?list.length+" recorded events":"Match details loaded. No events have been recorded yet.";
   $("events").innerHTML=list.length?list.map(e=>'<div class="event"><span class="minute">'+safe(e.time?.elapsed??"—")+(e.time?.extra?"+"+safe(e.time.extra):"")+'’</span><div><strong>'+safe(e.type||"Match event")+" · "+safe(e.detail||"")+'</strong><small>'+safe(e.team?.name||"")+(e.player?.name?" · "+safe(e.player.name):"")+(e.assist?.name?" · Assist: "+safe(e.assist.name):"")+'</small></div></div>').join(""):'<p class="empty">Match details loaded. No goals, cards or substitutions are available yet.</p>';
  } catch(err) {
   $("events-hint").textContent="Could not load match details.";
   status("Match selected, but its timeline could not load: "+(err.message||"Please try again."),true);
   $("events").innerHTML='<p class="empty">'+safe(err.message||"Match details unavailable. Try Refresh.")+'</p>';
  }
 }
 let loadSequence=0;
 async function load() {
  const currentLoad=++loadSequence;
  selected=null;$("events-title").textContent="Select a match";$("events-hint").textContent="Choose any fixture to view goals, cards and substitutions.";$("events").innerHTML='<p class="empty">No match selected.</p>';
  $("fixture-title").textContent=view==="live"?"Live matches":view==="today"?"Today's fixtures":"Fixtures on "+$("match-date").value;
  $("fixtures").innerHTML='<div class="empty">Loading matches…</div>';status("Loading football data…");
  try {
   const data=ACTIVE_PROVIDER==="sportscore"?(view==="live"?await SPORT_SCORE.getLive():await SPORT_SCORE.getFixtures($("match-date").value)): (view==="live"?await api("fixtures",{live:"all"}):await api("fixtures",{date:$("match-date").value,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone}));
   if(currentLoad!==loadSequence)return;
   matches=data;populateTeamFilters();renderFixtures();status("Updated just now · Match data provided by SportScore.");
  } catch(err) {
   if(currentLoad!==loadSequence)return;
   matches=[];renderFixtures();status(err.message||"Football data could not be loaded. Please try again.",true);
  }
 }
 document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{
  document.querySelectorAll(".tab").forEach(x=>{const active=x===b;x.classList.toggle("active",active);x.setAttribute("aria-selected",String(active));});
  view=b.dataset.view;
  if(view==="today")$("match-date").value=localDate;
  if(view==="date"&&!$("match-date").value)$("match-date").value=localDate;
  load();
 }));
 document.querySelectorAll(".gender-tab").forEach(b=>b.addEventListener("click",()=>{
  gender=b.dataset.gender;
  selected=null;$("events-title").textContent="Select a match";$("events-hint").textContent="Choose any fixture to view goals, cards and substitutions.";$("events").innerHTML='<p class="empty">No match selected.</p>';
  document.querySelectorAll(".gender-tab").forEach(x=>{const active=x===b;x.classList.toggle("active",active);x.setAttribute("aria-pressed",String(active));});
  renderFixtures();
 }));
 $("match-date").addEventListener("change",()=>{
  view="date";
  document.querySelectorAll(".tab").forEach(x=>{const active=x.dataset.view==="date";x.classList.toggle("active",active);x.setAttribute("aria-selected",String(active));});
  load();
 });
 filterHome.addEventListener("change",()=>{selected=null;renderFixtures()});
 filterAway.addEventListener("change",()=>{selected=null;renderFixtures()});
 filterTime.addEventListener("change",()=>{selected=null;renderFixtures()});
 $("clear-match-filters").addEventListener("click",clearMatchFilters);
 const filterToggle=$("toggle-match-filters"),filterPanel=$("match-filters");
 filterToggle.addEventListener("click",()=>{const open=filterToggle.getAttribute("aria-expanded")!=="true";filterToggle.setAttribute("aria-expanded",String(open));filterToggle.setAttribute("aria-label",open?"Close match filters":"Open match filters");filterPanel.hidden=!open;});
 $("refresh").addEventListener("click",load);
 load();
})();