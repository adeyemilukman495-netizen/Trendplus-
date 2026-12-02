(() => {
"use strict";
const $=s=>document.querySelector(s), form=$("#hs"), one=$("#h1"), two=$("#h2"), root=$("#hist");
if(!form||!root)return;
let days=90;
const esc=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=n=>new Intl.NumberFormat().format(Math.round(n||0));
const stamp=d=>d.toISOString().slice(0,10).replace(/-/g,"");
const parseDate=s=>new Date(Date.UTC(+s.slice(0,4),+s.slice(4,6)-1,+s.slice(6,8)));
const label=d=>d.toLocaleDateString(undefined,{day:"numeric",month:"short"});
function setRange(n){days=n;document.querySelectorAll("[data-r]").forEach(b=>b.setAttribute("aria-pressed",String(Number(b.dataset.r)===n)));}
document.querySelectorAll("[data-r]").forEach(b=>b.addEventListener("click",()=>{setRange(Number(b.dataset.r));if(one.value.trim())load();}));
const presets=["Solo Leveling","Bleach","One Punch Man","Kaiju No. 8","Dune: Part Two","Burna Boy","BTS","Minecraft"];
const presetRoot=$("#presets");
if(presetRoot){presetRoot.innerHTML=presets.map(t=>'<li><button class="chip" type="button" data-preset="'+esc(t)+'">'+esc(t)+'</button></li>').join("");presetRoot.querySelectorAll("[data-preset]").forEach(b=>b.addEventListener("click",()=>{one.value=b.dataset.preset;two.value="";load();}));}
async function fetchSeries(title,start,end){
 const article=title.trim().replace(/\s+/g,"_");
 const url="https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/all-agents/"+encodeURIComponent(article)+"/daily/"+start+"/"+end;
 const response=await fetch(url,{headers:{Accept:"application/json","Api-User-Agent":"TrendPulse/1.0 (https://adeyemilukman495-netizen.github.io/Trendplus-/)"}});
 if(!response.ok)throw new Error(response.status===404?"No page-view history was found for “"+title+"”. Check the spelling or try the article’s exact title.":"The Wikimedia history service returned "+response.status+". Please try again.");
 const data=await response.json();
 return {title,items:(data.items||[]).map(x=>({date:parseDate(x.timestamp),views:Number(x.views)||0})).sort((a,b)=>a.date-b.date)};
}
function summary(s){
 const values=s.items.map(x=>x.views),total=values.reduce((a,b)=>a+b,0);
 const peak=s.items.reduce((a,b)=>b.views>a.views?b:a,s.items[0]||{views:0,date:new Date()});
 const mid=Math.floor(values.length/2),first=values.slice(0,mid),last=values.slice(mid);
 const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
 const a=avg(first),b=avg(last);
 return {total,average:values.length?total/values.length:0,peak,change:a?((b-a)/a)*100:null};
}
function path(values,w,h,pad,max){
 const span=Math.max(1,values.length-1);
 return values.map((v,i)=>{const x=pad+i/span*(w-2*pad),y=h-pad-Math.max(0,v)/max*(h-2*pad);return (i?"L":"M")+x.toFixed(1)+" "+y.toFixed(1);}).join(" ");
}
function render(series){
 const values=series.flatMap(s=>s.items.map(x=>x.views)),max=Math.max(1,...values),w=900,h=300,p=36;
 const colors=["#b9f23d","#25d9f2"];
 const grid=[0,1,2,3].map(i=>{const y=p+i*(h-2*p)/3;return '<line x1="'+p+'" y1="'+y+'" x2="'+(w-p)+'" y2="'+y+'" stroke="#ffffff18"/><text x="'+(p-8)+'" y="'+(y+4)+'" text-anchor="end" fill="#9da3ae" font-size="11">'+fmt(max*(1-i/3))+'</text>';}).join("");
 const lines=series.map((s,i)=>'<path d="'+path(s.items.map(x=>x.views),w,h,p,max)+'" fill="none" stroke="'+colors[i]+'" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>').join("");
 const dates=series[0].items,first=dates[0]?.date,last=dates[dates.length-1]?.date;
 $("#history-chart").innerHTML='<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Daily Wikipedia page views over time">'+grid+lines+'<text x="'+p+'" y="'+(h-5)+'" fill="#9da3ae" font-size="11">'+(first?label(first):"")+'</text><text x="'+(w-p)+'" y="'+(h-5)+'" text-anchor="end" fill="#9da3ae" font-size="11">'+(last?label(last):"")+'</text></svg>';
 const cards=series.map((s,i)=>{const x=summary(s),change=x.change===null?"Not enough earlier data":(x.change>=0?"+":"")+x.change.toFixed(1)+"% vs first half";return '<article class="history-stat"><h3><span class="history-legend" style="--history-color:'+colors[i]+'"></span>'+esc(s.title)+'</h3><div class="history-stat-grid"><div><small>Total views</small><b>'+fmt(x.total)+'</b></div><div><small>Daily average</small><b>'+fmt(x.average)+'</b></div><div><small>Peak day</small><b>'+fmt(x.peak.views)+'</b><small>'+label(x.peak.date)+'</small></div><div><small>Momentum</small><b>'+esc(change)+'</b></div></div></article>';}).join("");
 $("#history-stats").innerHTML=cards;
}
async function load(){
 const titles=[one.value.trim(),two.value.trim()].filter(Boolean);
 if(!titles.length){root.innerHTML='<p class="demo">Enter at least one topic.</p>';return;}
 const end=new Date();end.setUTCDate(end.getUTCDate()-2);
 const start=new Date(end);start.setUTCDate(start.getUTCDate()-(days-1));
 root.innerHTML='<p class="demo">Loading '+days+' days of daily page views…</p>';
 try{
  const series=await Promise.all(titles.map(t=>fetchSeries(t,stamp(start),stamp(end))));
  if(series.some(s=>!s.items.length))throw new Error("The API returned no daily observations for this date range.");
  root.innerHTML='<div class="history-range-note">Showing '+days+' days · '+label(start)+' to '+label(end)+' · latest complete data snapshot</div><div id="history-chart" class="history-chart"></div><div id="history-stats" class="history-stats"></div><p class="history-disclaimer">Momentum compares average daily views in the second half of this selected period with the first half. It is not a prediction. Wikipedia page views measure article attention, not streaming, sales, box office or total audience size.</p>';
  render(series);
  const params=new URLSearchParams(location.search);params.set("topic",titles[0]);if(titles[1])params.set("compare",titles[1]);else params.delete("compare");history.replaceState(null,"",location.pathname+"?"+params.toString());
 }catch(e){root.innerHTML='<p class="demo history-error">'+esc(e.message||"History could not be loaded.")+'</p>';}
}
form.addEventListener("submit",e=>{e.preventDefault();load();});
setRange(90);
const params=new URLSearchParams(location.search);
if(params.get("topic"))one.value=params.get("topic");
if(params.get("compare"))two.value=params.get("compare");
if(one.value.trim())load();
})();