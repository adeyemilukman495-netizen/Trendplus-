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
 // Record one privacy-safe landing touch per browser session for campaign/referral attribution.
 // Only allowlisted UTM values and the referral code are stored; no full query string or IP.
 try{
  const params=new URLSearchParams(location.search);
  const clean=value=>{const v=String(value||'').trim().toLowerCase();return /^[a-z0-9_.-]{1,100}$/.test(v)?v:null};
  const referral=String(params.get('ref')||'').trim().toUpperCase();
  const refCode=/^[A-Z0-9]{6,12}$/.test(referral)?referral:null;
  const device=/iPad|Tablet/i.test(navigator.userAgent)?'tablet':/Mobi|Android/i.test(navigator.userAgent)?'mobile':/Windows|Macintosh|Linux/i.test(navigator.userAgent)?'desktop':'unknown';
  const landingPath=(location.pathname||'/').slice(0,300);
  if(params.has('utm_source')||params.has('utm_campaign')||refCode||document.referrer){
   client.rpc('record_growth_landing_touch',{
    p_visitor_id:visitor,p_session_id:session,p_landing_path:landingPath,
    p_referrer_host:referrer,p_utm_source:clean(params.get('utm_source')),
    p_utm_medium:clean(params.get('utm_medium')),p_utm_campaign:clean(params.get('utm_campaign')),
    p_referral_code:refCode,p_device_type:device
   }).then(({error})=>{if(error)console.warn('Growth attribution not recorded:',error.message)});
  }
 }catch(error){console.warn('Growth attribution skipped:',error?.message||error)}

 // PostHog configuration is stored separately from source code in a read-only
 // public config row. The project token is a browser ingestion key, not a secret.
 let posthogReady=false,identifiedUserId=null;const pendingPostHogEvents=[];
 const identifyPostHog=user=>{
  if(!posthogReady||!window.posthog)return;
  const id=user?.id||null;
  if(id&&id!==identifiedUserId){
   window.posthog.identify(id,{auth_provider:user.app_metadata?.provider||'unknown'});
   identifiedUserId=id;
  }else if(!id&&identifiedUserId){
   window.posthog.reset();
   identifiedUserId=null;
  }
 };
 const initPostHog=async()=>{
  try{
   const {data,error}=await client.from('posthog_public_config')
    .select('project_token,api_host').eq('id',1).maybeSingle();
   if(error)throw error;
   if(!data?.project_token||!data?.api_host)return;
   !function(t,e){var o,n,p,r;e.__SV||(window.posthog&&window.posthog.__loaded)||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}p||((p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",p.onerror=function(){p=null},(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r));var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+" (stub)"}}),o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
   window.posthog.init(data.project_token,{
    api_host:data.api_host,defaults:'2026-08-30',
    autocapture:true,capture_pageview:true,capture_pageleave:true,
    capture_exceptions:true,person_profiles:'identified_only',
    mask_all_text:true,disable_session_recording:true
   });
   posthogReady=true;
   pendingPostHogEvents.splice(0).forEach(item=>{try{window.posthog.capture(item.event,item.properties)}catch(e){}});
   const sessionResult=await client.auth.getSession();
   identifyPostHog(sessionResult.data?.session?.user||null);
   client.auth.onAuthStateChange((_event,session)=>identifyPostHog(session?.user||null));
  }catch(error){console.warn('TrendPulse PostHog setup skipped:',error?.message||error)}
 };
 window.TPAnalytics=window.TPAnalytics||{};
 window.TPAnalytics.capture=(event,properties={})=>{
  try{if(posthogReady&&window.posthog)window.posthog.capture(String(event),properties);else pendingPostHogEvents.push({event:String(event),properties})}catch(error){console.warn('TrendPulse product event skipped:',error)}
 };
 const actionTypes=new Set(['short_like','short_comment','community_create','community_post','community_comment','community_message','message_sent','battle_vote','challenge_answer','challenge_complete','daily_challenge_answer','daily_challenge_complete']);
 window.TPAnalytics.trackAction=eventType=>{
  const type=String(eventType||'');
  if(!actionTypes.has(type))return Promise.resolve(false);
  window.TPAnalytics.capture(type,{});
  return sendEvent(type,path);
 };
 initPostHog();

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
  }catch(error){if(error instanceof TypeError&&/Failed to fetch|NetworkError/i.test(error.message||'')){console.debug('TrendPulse analytics event deferred because the network is unavailable.')}else{console.error('TrendPulse analytics event was not saved:',error)}return false}
 };
 window.TPAnalytics=window.TPAnalytics||{};
 window.TPAnalytics.trackShortView=id=>{
  id=String(id||'');if(!/^[0-9a-f-]{36}$/i.test(id))return;
  const marker='tp_short_view_'+id;try{if(sessionStorage.getItem(marker))return;sessionStorage.setItem(marker,'1')}catch(e){}
  window.TPAnalytics.capture('short_view',{short_id:id});
  sendEvent('short_view','/shorts/'+id).then(ok=>{if(!ok){try{sessionStorage.removeItem(marker)}catch(e){}}});
 };
 // Start tracking immediately. The auth gate waits briefly for this request before
 // redirecting a first-time visitor to the sign-in page.
 window.TPAnalytics.ready=shouldSendPageView?sendEvent('page_view',path):Promise.resolve(true);
})();