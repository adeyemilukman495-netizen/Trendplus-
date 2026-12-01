(()=>{'use strict';
if(document.body?.dataset.page!=='home'||document.getElementById('tp-for-you'))return;
const topics=(window.TP_TOPICS||[]).filter(t=>t&&t.title&&t.article);
if(!topics.length)return;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=()=>{try{const x=JSON.parse(localStorage.getItem('tp-follows')||'[]');return Array.isArray(x)?[...new Set(x.filter(v=>typeof v==='string'))]:[]}catch(_){return[]}};
const write=x=>{try{localStorage.setItem('tp-follows',JSON.stringify(x))}catch(_){}};
const label=c=>String(c||'Entertainment').replace(/-/g,' ').replace(/\b\w/g,x=>x.toUpperCase());
const root=document.createElement('section');root.id='tp-for-you';root.className='tp-for-you';
root.innerHTML='<div class="wrap"><div class="tp-for-you-head"><div><p class="pina-eyebrow">PERSONALISED DISCOVERY · NO AI</p><h2>For <span>your interests</span></h2><p id="tp-for-you-copy">Follow topics to shape the entertainment picks shown here.</p></div><a href="./trending.html">Explore all trends →</a></div><div class="tp-for-you-grid" id="tp-for-you-grid"></div></div>';
const style=document.createElement('style');style.textContent=`
.tp-for-you{padding:1.4rem 0 1.8rem;background:linear-gradient(180deg,#080b0e,#000)}
.tp-for-you-head{display:flex;align-items:end;justify-content:space-between;gap:1rem;margin-bottom:1rem}
.tp-for-you-head h2{font-size:clamp(1.55rem,4vw,2.2rem);margin:.2rem 0}
.tp-for-you-head h2 span{color:#25f4ee}
.tp-for-you-head p:not(.pina-eyebrow){color:#a1a1aa;margin:.35rem 0 0}
.tp-for-you-head>a{color:#25f4ee;font-weight:800;text-decoration:none;white-space:nowrap}
.tp-for-you-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.75rem}
.tp-for-you-card{display:flex;align-items:center;justify-content:space-between;gap:.75rem;min-width:0;padding:1rem;border:1px solid #292929;border-radius:16px;background:#111}
.tp-for-you-card strong{display:block;font-size:1rem;overflow-wrap:anywhere}
.tp-for-you-card small{display:block;color:#a1a1aa;text-transform:capitalize;margin-top:3px}
.tp-for-you-card a{color:#f5f5f5;text-decoration:none}
.tp-for-you-card button{flex:0 0 auto;border:1px solid #3b4a4c;border-radius:999px;background:#102326;color:#25f4ee;padding:.5rem .7rem;font-weight:800;cursor:pointer}
.tp-for-you-card button[aria-pressed=true]{background:#24202a;color:#ff7893;border-color:#553341}
@media(max-width:720px){.tp-for-you-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:440px){.tp-for-you-head{align-items:flex-start;flex-direction:column}.tp-for-you-grid{grid-template-columns:1fr}}
`;document.head.appendChild(style);
const anchor=document.querySelector('.pina-trends');
if(anchor)anchor.before(root);else document.querySelector('main')?.prepend(root);
function render(){
 const followed=read(),followedTopics=topics.filter(t=>followed.includes(t.article));
 const preferred=new Set(followedTopics.map(t=>t.category));
 let picks;
 if(followedTopics.length){
  picks=topics.filter(t=>preferred.has(t.category)&&!followed.includes(t.article)).slice(0,6);
  if(picks.length<6)picks=picks.concat(topics.filter(t=>!followed.includes(t.article)&&!picks.includes(t)).slice(0,6-picks.length));
  document.getElementById('tp-for-you-copy').textContent='Based on the topics you follow on this device. Change your interests any time.';
 }else{
  const order=['movies','anime','k-drama','c-drama','nollywood','tv-series','gaming','music'];
  picks=order.flatMap(c=>topics.filter(t=>t.category===c)).slice(0,6);
  if(!picks.length)picks=topics.slice(0,6);
  document.getElementById('tp-for-you-copy').textContent='Start by following topics you enjoy. Your choices are saved on this device.';
 }
 const grid=document.getElementById('tp-for-you-grid');
 grid.innerHTML=picks.map(t=>{const yes=followed.includes(t.article);return '<article class="tp-for-you-card"><div><a href="https://en.wikipedia.org/wiki/'+encodeURIComponent(t.article)+'" target="_blank" rel="noopener noreferrer"><strong>'+esc(t.title)+'</strong></a><small>'+esc(label(t.category))+'</small></div><button type="button" data-follow="'+esc(t.article)+'" aria-pressed="'+yes+'">'+(yes?'Following':'＋ Follow')+'</button></article>'}).join('')||'<p class="pina-empty">No recommendations are available yet.</p>';
 grid.querySelectorAll('[data-follow]').forEach(button=>button.addEventListener('click',()=>{const id=button.dataset.follow;const next=read();write(next.includes(id)?next.filter(x=>x!==id):[...next,id]);render()}));
}
render();
})();