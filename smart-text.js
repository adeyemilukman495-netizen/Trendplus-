(()=>{'use strict';
const KEY='tp-smarttext-preferences';
const defaults={style:'casual',length:'balanced',language:'en'};
const allowed={style:['casual','simple','professional','detailed'],length:['short','balanced','detailed'],language:['en','pcm','fr']};
function read(){try{const saved=JSON.parse(localStorage.getItem(KEY)||'{}');return Object.fromEntries(Object.keys(defaults).map(k=>[k,allowed[k].includes(saved[k])?saved[k]:defaults[k]]));}catch(_){return {...defaults};}}
let prefs=read();
const samples={
 en:{
  casual:{short:'Here’s the latest buzz.',balanced:'Here’s what’s trending today, with the key details in one place.',detailed:'Catch up on the latest entertainment and sports conversations, with useful context to help you understand what is happening.'},
  simple:{short:'See today’s top topics.',balanced:'These are the topics getting attention today.',detailed:'Explore the topics people are following today and read the main facts about each one.'},
  professional:{short:'Today’s leading topics.',balanced:'Explore the topics currently attracting the most attention.',detailed:'Review current entertainment and sports topics, with concise context on the developments attracting audience attention.'},
  detailed:{short:'Your daily trend update.',balanced:'Get a clearer picture of today’s entertainment and sports trends.',detailed:'Explore today’s entertainment and sports trends with additional context, useful background and clear explanations of why each topic matters.'}
 },
 pcm:{
  casual:{short:'See wetin dey trend today.',balanced:'See wetin dey trend today, plus the main gist wey matter.',detailed:'Catch up with the latest entertainment and sports gist, with extra context to help you understand wetin dey happen.'},
  simple:{short:'See today top topics.',balanced:'These na the topics wey people dey talk about today.',detailed:'Check the topics people dey follow today and read the main facts about each one.'},
  professional:{short:'Today important trending topics.',balanced:'Explore the topics wey dey get the most attention right now.',detailed:'Review current entertainment and sports topics, with clear context about the updates people dey pay attention to.'},
  detailed:{short:'Your daily trend update.',balanced:'Understand today entertainment and sports trends better.',detailed:'Explore today entertainment and sports trends with more background, useful details and clear explanations of why each topic matter.'}
 },
 fr:{
  casual:{short:'Voici les dernières tendances.',balanced:'Découvrez les tendances du jour et les informations essentielles.',detailed:'Suivez les dernières actualités du divertissement et du sport, avec le contexte nécessaire pour comprendre ce qui se passe.'},
  simple:{short:'Voir les sujets du jour.',balanced:'Voici les sujets qui attirent le plus d’attention aujourd’hui.',detailed:'Découvrez les sujets suivis aujourd’hui et les faits essentiels à connaître pour chacun.'},
  professional:{short:'Les principaux sujets du jour.',balanced:'Découvrez les sujets qui suscitent actuellement le plus d’intérêt.',detailed:'Consultez les tendances actuelles du divertissement et du sport, avec un contexte clair sur les actualités qui retiennent l’attention.'},
  detailed:{short:'Votre résumé quotidien.',balanced:'Mieux comprendre les tendances du divertissement et du sport.',detailed:'Explorez les tendances du divertissement et du sport avec davantage de contexte, des informations utiles et des explications sur leur importance.'}
 }
};
function clean(value){const box=document.createElement('div');box.innerHTML=String(value??'');return (box.textContent||'').replace(/\\s+/g,' ').trim();}
function rewrite(input,options={}){
 const source=clean(input);if(!source)return '';
 const style=allowed.style.includes(options.style)?options.style:prefs.style;
 const length=allowed.length.includes(options.length)?options.length:prefs.length;
 let sentences=(source.match(/[^.!?]+[.!?]?/g)||[source]).map(x=>x.trim()).filter(Boolean);
 const limit=length==='short'?1:length==='balanced'?2:4;
 let output=sentences.slice(0,limit).join(' ');
 if(style==='simple'){
  output=output.replace(/in order to/gi,'to').replace(/at this point in time/gi,'now').replace(/a large number of/gi,'many').replace(/is able to/gi,'can').replace(/approximately/gi,'about').replace(/currently/gi,'now');
 }
 if(style==='casual'){
  output=output.replace(/approximately/gi,'about').replace(/purchase/gi,'buy').replace(/commence/gi,'start').replace(/demonstrates/gi,'shows').replace(/individuals/gi,'people');
 }
 if(style==='professional'){
  output=output.replace(/a lot of/gi,'many').replace(/really/gi,'notably').replace(/stuff/gi,'details');
 }
 if(style==='detailed'&&sentences.length>limit)output+=' More context is available in the full update.';
 if(length==='short'&&output.length>190)output=output.slice(0,187).replace(/\\s+\\S*$/,'')+'…';
 return output;
}
function apply(){
 document.documentElement.dataset.tpTextStyle=prefs.style;
 document.documentElement.dataset.tpTextLength=prefs.length;
 document.documentElement.dataset.tpLanguage=prefs.language;
}
function preview(){const node=document.getElementById('tp-smarttext-preview');if(node)node.textContent=samples[prefs.language][prefs.style][prefs.length];}
function save(){
 const controls={style:'tp-smarttext-style',length:'tp-smarttext-length',language:'tp-smarttext-language'};
 for(const [key,id] of Object.entries(controls)){const el=document.getElementById(id);if(el&&allowed[key].includes(el.value))prefs[key]=el.value;}
 try{localStorage.setItem(KEY,JSON.stringify(prefs));}catch(_){}
 apply();preview();refreshContent();
 const status=document.getElementById('tp-smarttext-status');
 if(status)status.textContent='Saved on this device. Your personalised text preview has been updated. Live article rewrites use the original published facts.';
}
function refreshContent(){
 document.querySelectorAll('[data-tp-smarttext]').forEach(node=>{
  if(!node.dataset.tpSmartOriginal)node.dataset.tpSmartOriginal=node.textContent||'';
  const rewritten=rewrite(node.dataset.tpSmartOriginal);
  if(rewritten&&node.textContent!==rewritten)node.textContent=rewritten;
 });
}
function init(){
 apply();
 const controls={style:'tp-smarttext-style',length:'tp-smarttext-length',language:'tp-smarttext-language'};
 for(const [key,id] of Object.entries(controls)){const el=document.getElementById(id);if(el){el.value=prefs[key];el.addEventListener('change',save);}}
 preview();refreshContent();
 const observer=new MutationObserver(()=>refreshContent());
 observer.observe(document.body,{childList:true,subtree:true});
}
window.TPSmartText={getPreferences:()=>({...prefs}),rewrite,refresh:()=>{apply();refreshContent();}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();