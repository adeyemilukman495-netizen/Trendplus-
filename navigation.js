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
 'messages':'community','members':'community','football':'football','earn':'earn','points':'earn','challenge':'profile','leaderboard':'profile',
 'profile':'profile','watchlist':'profile','reviews':'profile',
 'trending':'discover','rising':'discover','battles':'discover','history':'discover','catalog':'discover',
 'movies':'discover','tv-series':'discover','anime':'discover','k-drama':'discover','c-drama':'discover','j-drama':'discover',
 'nollywood':'discover','bollywood':'discover','animation':'discover','gaming':'discover','music':'discover',
 'technology':'discover','sports':'discover','internet-culture':'discover'
}[page]||'';
const items=[
 ['home','🏠','Home','./'],
 ['discover','🔍','Discover','./discover.html'],
 ['shorts','▶️','Shorts','./shorts.html'],
 ['community','👥','Community','./community.html'],
 ['football','⚽','Football','./football.html'],
 ['earn','✦','Earn','./earn.html'],
 ['profile','👤','Profile','./profile.html']
];
const nav=document.createElement('nav');
nav.className='tp-bottom-nav';
nav.setAttribute('aria-label','Primary navigation');
nav.setAttribute('data-tp-global-nav','true');
for(const [key,icon,label,href] of items){
 const a=document.createElement('a');a.href=href;a.dataset.section=key;
 const glyph=document.createElement('span');glyph.setAttribute('aria-hidden','true');glyph.textContent=icon;
 const text=document.createElement('small');text.textContent=label;
 a.append(glyph,text);
 if(active===key){a.setAttribute('aria-current','page');a.setAttribute('aria-label',label+' (current page)');}
 nav.append(a);
}
document.querySelectorAll('.tp-bottom-nav').forEach(existing=>existing.remove());
document.body.append(nav);
const style=document.createElement('style');style.id='tp-global-navigation-style';
style.textContent=`
.tp-bottom-nav{display:none!important}
@media(max-width:760px){
 .tp-bottom-nav{position:fixed!important;left:0!important;right:0!important;bottom:0!important;z-index:1000!important;width:100%!important;height:calc(66px + env(safe-area-inset-bottom))!important;margin:0!important;padding:7px 5px calc(7px + env(safe-area-inset-bottom))!important;display:grid!important;grid-template-columns:repeat(7,minmax(0,1fr))!important;visibility:visible!important;opacity:1!important;align-items:center!important;gap:0!important;box-sizing:border-box!important;border:0!important;border-top:1px solid rgba(255,255,255,.14)!important;border-radius:0!important;background:rgba(18,17,16,.97)!important;box-shadow:0 -5px 22px rgba(0,0,0,.28)!important;-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px)}
 .tp-bottom-nav>a{min-width:0!important;width:100%!important;height:100%!important;margin:0!important;padding:3px 1px!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:3px!important;overflow:hidden!important;white-space:nowrap!important;text-decoration:none!important;color:#aaa!important;background:transparent!important;border:0!important;border-radius:0!important;font-size:11px!important;line-height:1!important}
 .tp-bottom-nav>a>span{display:block!important;font-size:21px!important;line-height:1.1!important;color:#f5f5f5!important}
 .tp-bottom-nav>a>small{display:block!important;font-size:10px!important;line-height:1.1!important;color:inherit!important}
 .tp-bottom-nav>a[aria-current=page]{color:#fff!important;font-weight:800!important}
 .tp-bottom-nav>a[aria-current=page]>span{color:#ffb18f!important}
 body{padding-bottom:calc(82px + env(safe-area-inset-bottom))!important}.tp-bottom-nav>a{box-sizing:border-box!important;flex:initial!important}.tp-bottom-nav>a>small{max-width:100%!important;overflow:hidden!important;text-overflow:ellipsis!important}
}
@media(prefers-reduced-motion:reduce){.tp-bottom-nav,.tp-bottom-nav *{animation:none!important;transition:none!important}}
.nav-more{position:relative}
.nav-more>summary{cursor:pointer;list-style:none;white-space:nowrap;padding:.45rem .7rem;border-radius:10px}
.nav-more>summary::-webkit-details-marker{display:none}
.nav-menu{display:grid;grid-template-columns:repeat(2,minmax(130px,1fr));gap:4px;min-width:280px;padding:10px;background:#211f1c;border:1px solid rgba(255,255,255,.16);border-radius:14px;box-shadow:0 16px 40px #0008}
.nav-menu a{display:block;padding:10px 12px;border-radius:9px;color:#f7f2e9;text-decoration:none}
.nav-menu a:hover,.nav-menu a:focus-visible{background:rgba(255,177,143,.12);color:#ffb18f}
header.top .nav-menu{position:absolute;right:0;top:calc(100% + 8px);z-index:50}
.feature-nav .nav-more{display:block}
.feature-nav .nav-menu{position:absolute;right:0;top:calc(100% + 8px);z-index:50}
@media(max-width:760px){header.top .nav-menu,.feature-nav .nav-menu{position:static;min-width:0;width:100%;grid-template-columns:repeat(2,minmax(0,1fr));box-shadow:none;margin-top:5px}.feature-nav .nav-more{width:100%}.feature-nav .nav-more>summary{padding:12px 14px}}
`;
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
