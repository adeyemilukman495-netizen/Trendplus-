/* TrendPulse first-party traffic analytics.
 * Stores random anonymous visitor/session IDs only; never records names, emails,
 * full referrers, query strings, or page content.
 */
(()=>{'use strict';
 const url=window.TRENDPULSE_SUPABASE_URL;
 const key=window.TRENDPULSE_SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key||!window.supabase)return;
 const uuid=()=>crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16)});
 const get=(name,store)=>{try{let value=store.getItem(name);if(!value){value=uuid();store.setItem(name,value)}return value}catch(e){return uuid()}};
 const visitor=get('tp_analytics_visitor_v1',localStorage);
 const session=get('tp_analytics_session_v1',sessionStorage);
 const path=(location.pathname||'/').slice(0,300);
 const dedupe='tp_analytics_last_'+path;
 let shouldSendPageView=true;
 try{const last=Number(sessionStorage.getItem(dedupe)||0);if(Date.now()-last<30000)shouldSendPageView=false}catch(e){}
 const referrer=(()=>{try{return document.referrer?new URL(document.referrer).hostname.slice(0,255):null}catch(e){return null}})();
 const client=window.TPBackend?.client||window.supabase.createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 const sendEvent=async(type,eventPath)=>{
  try{
   let userId=null,accessToken=key;
   try{const result=await client.auth.getSession();if(result.error)console.warn('TrendPulse analytics session lookup:',result.error.message);const current=result.data?.session;if(current?.user?.id)userId=current.user.id;if(current?.access_token)accessToken=current.access_token}catch(error){console.warn('TrendPulse analytics session lookup failed:',error)}
   const response=await fetch(url.replace(/\/$/,'')+'/rest/v1/site_analytics_events',{
    method:'POST',keepalive:true,headers:{'Content-Type':'application/json','apikey':key,'Authorization':'Bearer '+accessToken,'Prefer':'return=minimal'},
    body:JSON.stringify({visitor_id:visitor,session_id:session,event_type:type,page_path:eventPath,referrer_host:type==='page_view'?referrer:null,user_id:userId})
   });
   if(!response.ok){const detail=await response.text().catch(()=> '');throw new Error('HTTP '+response.status+' '+detail.slice(0,300))}
   if(type==='page_view'){try{sessionStorage.setItem(dedupe,String(Date.now()))}catch(e){}}
   return true;
  }catch(error){console.error('TrendPulse analytics event was not saved:',error);return false}
 };
 window.TPAnalytics=window.TPAnalytics||{};
 window.TPAnalytics.trackShortView=id=>{
  id=String(id||'');if(!/^[0-9a-f-]{36}$/i.test(id))return;
  const marker='tp_short_view_'+id;try{if(sessionStorage.getItem(marker))return;sessionStorage.setItem(marker,'1')}catch(e){}
  sendEvent('short_view','/shorts/'+id).then(ok=>{if(!ok){try{sessionStorage.removeItem(marker)}catch(e){}}});
 };
 // Start tracking immediately. The auth gate waits briefly for this request before
 // redirecting a first-time visitor to the sign-in page.
 window.TPAnalytics.ready=shouldSendPageView?sendEvent('page_view',path):Promise.resolve(true);
})();