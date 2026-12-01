(function(){'use strict';
const base='./welcome.html';
function showFailure(message){
 document.documentElement.classList.remove('tp-auth-checking');
 document.body.insertAdjacentHTML('afterbegin','<section role="alert" style="position:fixed;inset:0;z-index:999999;display:grid;place-items:center;padding:24px;background:#000;color:#fff;font:16px/1.5 system-ui"><div style="max-width:420px;padding:26px;border:1px solid #333;border-radius:18px;background:#121212"><h1 style="font-size:22px">TrendPulse sign-in</h1><p>'+String(message||'We could not verify your account right now.')+'</p><button onclick="location.reload()" style="padding:12px 18px;border:0;border-radius:9px;background:#fe2c55;color:#fff;font-weight:700">Try again</button><p><a style="color:#25f4ee" href="./welcome.html">Open sign-in</a></p></div></section>');
}
(async function(){
 try{
  if(!window.supabase||!window.TRENDPULSE_SUPABASE_URL||!window.TRENDPULSE_SUPABASE_PUBLISHABLE_KEY)throw new Error('Account services are temporarily unavailable. Please try again.');
  const client=window.supabase.createClient(window.TRENDPULSE_SUPABASE_URL,window.TRENDPULSE_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  const {data,error}=await client.auth.getSession();
  if(error)throw error;
  if(data.session?.user){document.documentElement.classList.remove('tp-auth-checking');return;}
  // Give the page-view request a short chance to finish before navigation unloads.
  // Analytics failure must never prevent the sign-in redirect.
  // analytics.js is loaded after this gate in the static pages. Wait briefly for the parser to
  // initialise it before redirecting guests, otherwise the page-view request can be skipped.
  if(!window.TPAnalytics){
    await new Promise(resolve=>{
      let checks=0;
      const timer=setInterval(()=>{
        if(window.TPAnalytics||++checks>=30){clearInterval(timer);resolve();}
      },10);
    });
  }
  if(window.TPAnalytics?.ready)await Promise.race([window.TPAnalytics.ready,new Promise(resolve=>setTimeout(resolve,1800))]);
  location.replace(base+'?next='+encodeURIComponent(location.pathname+location.search+location.hash));
 }catch(error){showFailure('We could not check your saved sign-in. Check your connection and try again.');console.error('TrendPulse auth gate:',error);}
})();
})();