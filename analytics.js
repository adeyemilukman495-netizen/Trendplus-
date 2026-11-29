/* TrendPulse first-party traffic analytics.
 * Stores random anonymous visitor/session IDs only; never records names, emails,
 * full referrers, query strings, or page content.
 */
(()=>{'use strict';
 const cfg=window.TRENDPULSE_SUPABASE_URL&&window.TRENDPULSE_SUPABASE_PUBLISHABLE_KEY;
 if(!cfg||!window.supabase)return;
 const uuid=()=>crypto.randomUUID?crypto.randomUUID(): 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16)});
 const get=(key,store)=>{try{let value=store.getItem(key);if(!value){value=uuid();store.setItem(key,value)}return value}catch(e){return uuid()}};
 const visitor=get('tp_analytics_visitor_v1',localStorage);
 const session=get('tp_analytics_session_v1',sessionStorage);
 const path=location.pathname.slice(0,300)||'/';
 const dedupe='tp_analytics_last_'+path;
 let shouldSendPageView=true;
 try{const last=Number(sessionStorage.getItem(dedupe)||0);if(Date.now()-last<30000)shouldSendPageView=false;else sessionStorage.setItem(dedupe,String(Date.now()))}catch(e){}
 const referrer=(()=>{try{return document.referrer?new URL(document.referrer).hostname.slice(0,255):null}catch(e){return null}})();
 const db=()=>window.TPBackend?.client||window.supabase.createClient(window.TRENDPULSE_SUPABASE_URL,window.TRENDPULSE_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 const sendEvent=async(eventType,eventPath)=>{
  try{
   const client=db();
   const {data}=await client.auth.getSession();
   await client.from('site_analytics_events').insert({visitor_id:visitor,session_id:session,event_type:eventType,page_path:eventPath,referrer_host:eventType==='page_view'?referrer:null,user_id:data?.session?.user?.id||null});
  }catch(e){/* Analytics must never interrupt the site. */}
 };
 window.TPAnalytics=window.TPAnalytics||{};
 window.TPAnalytics.trackShortView=shortId=>{
  const id=String(shortId||'');
  if(!/^[0-9a-f-]{36}$/i.test(id))return;
  const key='tp_short_view_'+id;
  try{if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,'1')}catch(e){}
  sendEvent('short_view','/shorts/'+id);
 };
 const send=()=>{if(shouldSendPageView)sendEvent('page_view',path)};
 if(document.readyState==='complete')send();else window.addEventListener('load',send,{once:true});
})();