(()=>{'use strict';
if(window.__TP_NAV_READY)return;
window.__TP_NAV_READY=true;
const file=(location.pathname.split('/').pop()||'index.html').toLowerCase();
const logoMark = `<svg class="tp-logo-mark" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="tpLogoPurple" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e879f9"/><stop offset=".55" stop-color="#9333ea"/><stop offset="1" stop-color="#5b21b6"/></linearGradient><linearGradient id="tpLogoSilver" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#aeb8ca"/></linearGradient></defs><rect x="2" y="2" width="60" height="60" rx="17" fill="#11101d" stroke="#8b5cf6" stroke-width="2"/><path d="M10 17h27v8H27v28h-9V25h-8z" fill="url(#tpLogoSilver)"/><path d="M35 17h10c9 0 13 5 13 12s-5 12-14 12h-4v12h-9V17zm9 8h-4v8h4c3 0 5-1 5-4s-2-4-5-4z" fill="url(#tpLogoPurple)"/><path d="M9 47c15 4 30 1 45-10" fill="none" stroke="#e879f9" stroke-width="3" stroke-linecap="round"/><path d="m42 35 10 1-5 8" fill="none" stroke="#e879f9" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="tp-brand-word">Trend<span class="tp-brand-pulse">Pulse</span></span>`;
document.querySelectorAll('a.logo').forEach(a=>{a.innerHTML=logoMark;a.setAttribute('aria-label','TrendPulse home');});
if(!document.getElementById('tp-logo-brand-style')){
 const s=document.createElement('style');s.id='tp-logo-brand-style';s.textContent=`.logo{display:inline-flex!important;align-items:center!important;gap:.55rem!important}.tp-logo-mark{display:block;width:38px;height:38px;flex:0 0 38px;filter:drop-shadow(0 0 10px rgba(139,92,246,.25))}.logo .tp-brand-word{color:inherit!important;letter-spacing:-.045em!important}.logo .tp-brand-pulse{color:#a78bfa!important}`;document.head.append(s);
}

const page=file.replace(/\.html?$/,'');
const active={
 'index':'home','':'home','discover':'discover','shorts':'shorts','community':'community',
 'messages':'community','members':'community','football':'football','earn':'profile','points':'profile','challenge':'profile','leaderboard':'profile',
 'profile':'profile','watchlist':'profile','reviews':'profile',
 'trending':'discover','rising':'discover','battles':'discover','history':'discover','catalog':'discover',
 'movies':'discover','tv-series':'discover','anime':'discover','k-drama':'discover','c-drama':'discover','j-drama':'discover',
 'nollywood':'discover','bollywood':'discover','animation':'discover','gaming':'discover','music':'discover',
 'technology':'discover','sports':'discover','internet-culture':'discover'
}[page]||'';
const items=[
 ['home','Home','./','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.8 12 3l9 7.8v9a1.2 1.2 0 0 1-1.2 1.2h-5.1v-6.2H9.3V21H4.2A1.2 1.2 0 0 1 3 19.8z"/></svg>'],
 ['discover','Discover','./discover.html','<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="7.2"/><path d="m16.2 16.2 5 5"/></svg>'],
 ['shorts','Shorts','./shorts.html','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.8 19.5 11a1.2 1.2 0 0 1 0 2L7 20.2A1.2 1.2 0 0 1 5.2 19V5a1.2 1.2 0 0 1 1.8-1.2Z"/></svg>'],
 ['community','Community','./community.html','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.5 20v-1.4a4 4 0 0 0-4-4h-5a4 4 0 0 0-4 4V20"/><circle cx="10" cy="7.5" r="3.5"/><path d="M20.5 20v-1.4a4 4 0 0 0-3-3.9M16 4.2a3.5 3.5 0 0 1 0 6.7"/></svg>'],
 ['football','Football','./football.html','<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.2"/><path d="m12 7 3.2 2.3-1.2 3.8h-4L8.8 9.3zM12 7V3M8.8 9.3 5 8M14 13.1l3.6 2.2M10 13.1l-2.2 3.4M15.2 9.3 19 8M7.8 16.5l1 4M17.6 15.3l-1 4"/></svg>'],
 ['profile','Profile','./profile.html','<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.5" r="4"/><path d="M4 21a8 8 0 0 1 16 0z"/></svg>']
];
const nav=document.createElement('nav');
nav.className='tp-bottom-nav';
nav.setAttribute('aria-label','Primary navigation');
nav.setAttribute('data-tp-global-nav','true');
for(const [key,label,href,icon] of items){
 const a=document.createElement('a');a.href=href;a.dataset.section=key;
 const glyph=document.createElement('span');glyph.className='tp-nav-icon';glyph.setAttribute('aria-hidden','true');glyph.innerHTML=icon;
 const text=document.createElement('small');text.textContent=label;
 a.append(glyph,text);
 if(active===key){a.setAttribute('aria-current','page');a.setAttribute('aria-label',label+' (current page)');}
 nav.append(a);
}
document.querySelectorAll('.tp-bottom-nav').forEach(existing=>existing.remove());
document.body.append(nav);
function applyNavLayout(){
 const mobile=window.matchMedia('(max-width:760px)').matches;
 nav.style.setProperty('position','fixed','important');
 if(mobile){
  nav.style.setProperty('display','grid','important');
  nav.style.setProperty('grid-template-columns','repeat(4,minmax(0,1fr))','important');
  nav.style.setProperty('grid-template-rows','repeat(2,58px)','important');
  nav.style.setProperty('grid-auto-flow','row','important');
  nav.style.setProperty('left','0','important');nav.style.setProperty('right','0','important');
  nav.style.setProperty('top','auto','important');nav.style.setProperty('bottom','0','important');
  nav.style.setProperty('width','100%','important');
 }else{
  nav.style.setProperty('display','flex','important');
  ['grid-template-columns','grid-template-rows','grid-auto-flow'].forEach(k=>nav.style.removeProperty(k));
  nav.style.setProperty('left','0','important');nav.style.setProperty('top','0','important');
  nav.style.setProperty('right','auto','important');nav.style.setProperty('bottom','0','important');
  nav.style.setProperty('width','78px','important');
 }
}
applyNavLayout();
window.addEventListener('resize',applyNavLayout,{passive:true});
const style=document.createElement('style');style.id='tp-global-navigation-style';
style.textContent=`.tp-bottom-nav{display:flex!important}`;
document.head.append(style);
function makeLink(href,label){const a=document.createElement('a');a.href=href;a.textContent=label;return a;}
function addMore(nav,asList){
 const more=document.createElement('details');more.className='nav-more';
 const summary=document.createElement('summary');summary.textContent='More';more.append(summary);
 const menu=document.createElement('div');menu.className='nav-menu';
 const extras=[
  ['./trending.html','Trending'],['./rising.html','Rising'],['./battles.html','Battles'],
  ['./challenge.html','Daily Duel'],['./history.html','Trend History'],['./catalog.html','Explore catalogue'],
  ['./watchlist.html','Watchlist'],['./reviews.html','Reviews'],['./messages.html','Messages'],
  ['./members.html','Members'],['./football.html','Football'],['./profile.html','Profile']
 ];
 extras.forEach(([href,label])=>menu.append(makeLink(href,label)));
 more.append(menu);
 if(asList){const li=document.createElement('li');li.append(more);nav.querySelector('ul')?.append(li);}
 else nav.append(more);
}
const legacyNav=document.querySelector('header.top nav');
if(legacyNav&&!legacyNav.querySelector('.nav-more')&&legacyNav.querySelector('ul')){
 const ul=legacyNav.querySelector('ul');ul.replaceChildren();
 const entries=[['./','Home'],['./discover.html','Discover'],['./shorts.html','Shorts'],['./community.html','Community']];
 entries.forEach(([href,label])=>{const li=document.createElement('li');li.append(makeLink(href,label));ul.append(li);});
 addMore(legacyNav,true);
}
if(legacyNav){
 legacyNav.id=legacyNav.id||'tp-main-navigation';
 const bar=legacyNav.closest('.bar');
 if(bar&&!bar.querySelector('.site-menu-toggle')){
  const toggle=document.createElement('button');
  toggle.type='button';toggle.className='site-menu-toggle';
  toggle.setAttribute('aria-label','Open navigation menu');
  toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',legacyNav.id);
  toggle.innerHTML='<span></span><span></span><span></span>';
  toggle.addEventListener('click',()=>{
   const open=legacyNav.classList.toggle('is-open');
   toggle.setAttribute('aria-expanded',String(open));
   toggle.setAttribute('aria-label',open?'Close navigation menu':'Open navigation menu');
  });
  bar.insertBefore(toggle,legacyNav);
 }
}
const featureNav=document.querySelector('header nav.feature-nav');
if(featureNav&&!featureNav.querySelector('.nav-more')){
 featureNav.replaceChildren();
 [['./','Home'],['./discover.html','Discover'],['./shorts.html','Shorts'],['./community.html','Community']].forEach(([href,label])=>featureNav.append(makeLink(href,label)));
 addMore(featureNav,false);
}
document.querySelectorAll('header.top nav a,header nav.feature-nav a').forEach(a=>{
 a.addEventListener('click',()=>{const details=a.closest('details');if(details)details.open=false;const n=a.closest('nav');n?.classList.remove('is-open');const toggle=n?.closest('.bar')?.querySelector('.site-menu-toggle');if(toggle){toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Open navigation menu');}});
});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&legacyNav?.classList.contains('is-open')){legacyNav.classList.remove('is-open');const toggle=legacyNav.closest('.bar')?.querySelector('.site-menu-toggle');toggle?.setAttribute('aria-expanded','false');toggle?.setAttribute('aria-label','Open navigation menu');toggle?.focus();}});
const smartTextScript=document.createElement('script');
smartTextScript.src='./smart-text.js?v=20261202-smarttext1';
smartTextScript.defer=true;
document.head.append(smartTextScript);
})();
