(()=>{'use strict';
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=(n,c)=>new Intl.NumberFormat(undefined,{style:'currency',currency:c||'NGN',maximumFractionDigits:2}).format(Number(n)||0);
const client=()=>window.TPBackend?.client;
let rightsCache=[];
let availableBalance=0,availableCurrency='NGN',singleCurrency=true;
const loading=$('#admin-loading'),denied=$('#admin-denied'),app=$('#admin-app'),signout=$('#admin-signout');
function deny(msg){loading.hidden=true;app.hidden=true;denied.hidden=false;$('#admin-denied-message').textContent=msg;}
async function boot(){
 try{
  if(!window.TPBackend?.ready)throw Error('Supabase is not configured. Please try again after the backend is available.');
  const user=await window.TPBackend.currentUser();
  if(!user){deny('You are not signed in. Sign in with the owner account first.');return}
  const {data:allowed,error}=await client().rpc('is_trendpulse_admin');
  if(error)throw error;
  if(!allowed){deny('This account is not on the TrendPulse owner allowlist. Ask the owner setup step to authorise this account.');return}
  loading.hidden=true;denied.hidden=true;app.hidden=false;signout.hidden=false;
  await refresh();
 }catch(e){deny(e.message||'Could not verify owner access.')}
}
async function refresh(){
 const db=client();
 const [{data:entries,error:e1},{data:services,error:e2},{data:analytics,error:e3},{data:growth,error:e5},{data:rights,error:e4},{data:engagement,error:e6}]=await Promise.all([
  db.from('admin_finance_entries').select('*').order('entry_date',{ascending:false}).limit(300),
  db.from('admin_services').select('*').order('updated_at',{ascending:false}),
  db.rpc('get_trendpulse_analytics'),
  db.rpc('get_trendpulse_growth_analytics'),
  db.from('admin_media_rights').select('*').order('updated_at',{ascending:false}).limit(200),
  db.rpc('get_trendpulse_engagement_analytics')
 ]);
 if(e1)throw e1;if(e2)throw e2;if(e3)throw e3;if(e5)throw e5;if(e6)throw e6;
 const totals={income:0,expense:0,ads:0,tools:0,points:0};
 for(const x of entries){const amount=Number(x.amount)||0;if(x.entry_type==='income'){totals.income+=amount;if(x.source in totals)totals[x.source]+=amount}else totals.expense+=amount}
 // Totals are separated by currency; show a total only when the ledger uses one currency.
 const currencies=[...new Set(entries.map(x=>x.currency))];
 const fmt=(key)=>currencies.length>1?'Multiple currencies':money(totals[key],currencies[0]||'NGN');
 availableBalance=totals.income-totals.expense;availableCurrency=currencies[0]||'NGN';singleCurrency=currencies.length<=1;
 $('#open-withdrawal').disabled=!singleCurrency||availableBalance<=0;
 $('#open-withdrawal').textContent=singleCurrency?'Withdraw':'Withdraw (one currency at a time)';
 $('#total-income').textContent=fmt('income');$('#ads-income').textContent=fmt('ads');$('#tools-income').textContent=fmt('tools');$('#points-income').textContent=fmt('points');$('#total-expenses').textContent=fmt('expense');$('#net-balance').textContent=currencies.length>1?'Multiple currencies':money(totals.income-totals.expense,currencies[0]||'NGN');
 
 const number=n=>new Intl.NumberFormat().format(Number(n)||0);
 $('#growth-registrations').textContent=number(growth.registrations_30d);
 $('#growth-registrations-today').textContent=number(growth.registrations_today)+' today · '+number(growth.registrations_7d)+' this week';
 $('#growth-accounts').textContent=number(growth.registered_accounts);
 $('#growth-active-users').textContent=number(growth.active_signed_in_30d);
 $('#growth-returning').textContent=number(growth.returning_visitors_30d);
 $('#growth-pageviews').textContent=number(growth.page_views_30d);
 $('#growth-sessions').textContent=number(growth.sessions_30d);
 $('#growth-shorts-uploaded').textContent=number(growth.public_shorts_total);
 $('#growth-shorts-views').textContent=number(growth.short_views_total);
 $('#growth-shorts-views-month').textContent=number(growth.short_views_30d);
 $('#growth-community-posts').textContent=number(growth.community_posts_30d);
 $('#growth-community-messages').textContent=number(growth.community_messages_30d);
 $('#growth-community-comments').textContent=number(growth.community_comments_30d);
 const eventLabels={short_view:'Shorts watched',short_like:'Shorts liked',short_comment:'Shorts comments',community_create:'Communities created',community_post:'Community posts',community_comment:'Community comments',community_message:'Community messages',message_sent:'Private messages sent',battle_vote:'Trend Battle votes',challenge_answer:'Daily Duel answers',challenge_complete:'Daily Duel completions',daily_challenge_answer:'Pulse Points answers',daily_challenge_complete:'Pulse Points challenge completions'};
 const recentEvents=engagement?.last_30_days||{},allEvents=engagement?.all_time||{};
 $('#growth-event-actions').innerHTML=Object.entries(eventLabels).map(([key,label])=>'<tr><td>'+label+'</td><td>'+number(recentEvents[key])+'</td><td>'+number(allEvents[key])+'</td></tr>').join('');
 $('#growth-updated').textContent='Updated '+new Date().toLocaleTimeString();
 const daily=growth.daily_engagement||[], dailyMax=Math.max(1,...daily.map(x=>Number(x.views)||0));
 $('#growth-daily').innerHTML=daily.map(x=>{const h=Math.max(2,Math.round((Number(x.views)||0)/dailyMax*100));return '<div class="growth-day" title="'+esc(x.date)+': '+number(x.views)+' views, '+number(x.visitors)+' visitors, '+number(x.active_users)+' active accounts"><i style="height:'+h+'%"></i><small>'+esc(x.date.slice(5))+'</small></div>'}).join('');
 $('#growth-monthly').innerHTML=(growth.monthly_engagement||[]).map(x=>'<tr><td>'+esc(x.month)+'</td><td>'+number(x.views)+'</td><td>'+number(x.visitors)+'</td><td>'+number(x.active_users)+'</td></tr>').join('')||'<tr><td colspan="4">No monthly activity yet.</td></tr>';
 $('#growth-top-users').innerHTML=(growth.top_users||[]).length?(growth.top_users||[]).map(x=>'<tr><td><strong>'+esc(x.display_name||'TrendPulse member')+'</strong><small class="growth-handle">'+(x.username?'@'+esc(x.username):'Account')+' · …'+esc(x.account_ref)+'</small></td><td>'+number(x.activity_count)+'</td><td>'+number(x.active_days)+'</td><td>'+number(x.shorts_count)+'</td><td>'+number(x.community_count)+'</td></tr>').join(''):'<tr><td colspan="5">No signed-in activity has been recorded yet.</td></tr>';
 $('#traffic-today-visitors').textContent=number(analytics.today_visitors);
 $('#traffic-today-views').textContent=number(analytics.today_views);
 $('#traffic-total-visitors').textContent=number(analytics.total_visitors);
 $('#traffic-total-views').textContent=number(analytics.total_views);
 $('#traffic-week-visitors').textContent=number(analytics.seven_day_visitors);
 $('#traffic-week-views').textContent=number(analytics.seven_day_views);
 $('#traffic-month-visitors').textContent=number(analytics.thirty_day_visitors);
 $('#traffic-month-views').textContent=number(analytics.thirty_day_views);
 $('#analytics-updated').textContent='Updated '+new Date().toLocaleTimeString();
 const days=analytics.daily||[], max=Math.max(1,...days.map(d=>Number(d.views)||0));
 $('#traffic-chart').innerHTML=days.map(d=>{const h=Math.max(2,Math.round((Number(d.views)||0)/max*100));const v=Math.max(1,Math.round((Number(d.visitors)||0)/max*100));return '<div class="traffic-day" title="'+esc(d.date)+': '+number(d.visitors)+' visitors, '+number(d.views)+' views"><div class="traffic-bars"><i class="traffic-view-bar" style="height:'+h+'%"></i><i class="traffic-visitor-bar" style="height:'+v+'%"></i></div><small>'+esc(d.date.slice(5))+'</small></div>'}).join('');
 $('#traffic-top-pages').innerHTML=(analytics.top_pages||[]).length?analytics.top_pages.map(p=>'<tr><td><span class="traffic-path">'+esc(p.path)+'</span></td><td>'+number(p.views)+'</td></tr>').join(''):'<tr><td colspan="2">No page views recorded yet.</td></tr>';

 $('#finance-rows').innerHTML=entries.length?entries.map(x=>'<tr><td>'+esc(x.entry_date)+'</td><td><span class="pill '+esc(x.entry_type)+'">'+esc(x.entry_type)+'</span></td><td>'+esc(x.source)+'</td><td>'+esc(x.note||'—')+'</td><td class="amount">'+(x.entry_type==='expense'?'−':'+')+money(x.amount,x.currency)+'</td></tr>').join(''):'<tr><td colspan="5">No financial entries yet. Add your first record above.</td></tr>';
 $('#service-list').innerHTML=services.length?services.map(x=>{const low=Number(x.points_remaining)<=Number(x.low_points_at);return '<article class="service-item '+(low?'low':'')+'"><div><strong>'+esc(x.service_name)+'</strong><small>'+(x.website_url?'<a href="'+esc(x.website_url)+'" target="_blank" rel="noopener">Open website ↗</a>':'No website link')+'</small><p>'+esc(x.notes||'')+'</p></div><div class="service-balance"><b>'+Number(x.points_remaining).toLocaleString()+' pts</b><span>'+ (low?'LOW BALANCE':'Balance OK')+'</span><small>Alert at '+Number(x.low_points_at).toLocaleString()+' pts</small><small>Top-up estimate: '+money(x.topup_cost,x.currency)+'</small></div><button type="button" class="remove-service" data-delete-service="'+x.id+'" aria-label="Remove '+esc(x.service_name)+'">×</button></article>'}).join(''):'<p class="empty-admin">No services added yet.</p>';
 document.querySelectorAll('[data-delete-service]').forEach(b=>b.onclick=async()=>{if(!confirm('Remove this service from monitoring?'))return;const {error}=await db.from('admin_services').delete().eq('id',b.dataset.deleteService);if(error)alert(error.message);else refresh()});
 rightsCache=rights||[];
 const statusLabels={not_contacted:'Not contacted',contacted:'Contacted',under_review:'Under review',approved:'Approved',rejected:'Rejected',expired:'Expired'};
 $('#rights-rows').innerHTML=e4?'<tr><td colspan="6">Permission tracker database migration has not been applied yet. Apply 20261129100000_commercial_download_permissions.sql in Supabase, then refresh.</td></tr>':rightsCache.length?rightsCache.map(x=>'<tr><td>'+esc(x.title)+'<small class="rights-category">'+esc(x.category)+'</small></td><td>'+esc(x.rights_holder||'—')+'</td><td><span class="rights-status '+esc(x.status)+'">'+esc(statusLabels[x.status]||x.status)+'</span></td><td>'+esc((x.allowed_territories||[]).join(', ')||'—')+'</td><td>'+esc((x.updated_at||'').slice(0,10))+'</td><td><button class="admin-button secondary rights-edit" type="button" data-edit-right="'+esc(x.id)+'">Edit</button></td></tr>').join(''):'<tr><td colspan="6">No permission requests recorded yet.</td></tr>';
 document.querySelectorAll('[data-edit-right]').forEach(b=>b.onclick=()=>loadRightsRecord(b.dataset.editRight));
}
$('#finance-form').addEventListener('submit',async e=>{e.preventDefault();const status=$('#finance-status');status.textContent='Saving…';try{const {error}=await client().from('admin_finance_entries').insert({entry_type:$('#entry-type').value,source:$('#entry-source').value,amount:Number($('#entry-amount').value),currency:$('#entry-currency').value,note:$('#entry-note').value.trim(),entry_date:$('#entry-date').value||new Date().toISOString().slice(0,10)});if(error)throw error;e.target.reset();$('#entry-date').value=new Date().toISOString().slice(0,10);status.textContent='Financial record saved.';await refresh()}catch(err){status.textContent=err.message}});
$('#service-form').addEventListener('submit',async e=>{e.preventDefault();const status=$('#service-status');status.textContent='Saving…';try{const {error}=await client().from('admin_services').insert({service_name:$('#service-name').value.trim(),website_url:$('#service-url').value.trim(),points_remaining:Number($('#service-points').value),low_points_at:Number($('#service-threshold').value),topup_cost:Number($('#service-cost').value),currency:$('#service-currency').value,notes:$('#service-notes').value.trim(),updated_by:(await window.TPBackend.currentUser()).id});if(error)throw error;e.target.reset();$('#service-points').value='0';$('#service-threshold').value='100';$('#service-cost').value='0';status.textContent='Service added to monitoring.';await refresh()}catch(err){status.textContent=err.message}});

const rightsFields={
 title:'rights-title',category:'rights-category',rights_holder:'rights-holder',contact_email:'rights-email',
 contact_url:'rights-contact-url',status:'rights-status',request_sent_at:'rights-request-date',
 permission_reference:'rights-reference',permission_date:'rights-permission-date',expires_at:'rights-expiry',
 approved_source_url:'rights-source-url',approved_filename:'rights-filename',approved_content_type:'rights-content-type',
 required_attribution:'rights-attribution',licence_conditions:'rights-conditions',internal_notes:'rights-notes'
};
function clearRightsForm(){
 $('#rights-form').reset();$('#rights-record-id').value='';$('#rights-status-message').textContent='';
 $('#rights-save').textContent='Save permission record';
}
function loadRightsRecord(id){
 const record=rightsCache.find(x=>x.id===id);if(!record)return;
 clearRightsForm();$('#rights-record-id').value=record.id;
 Object.entries(rightsFields).forEach(([key,id])=>{const el=$('#'+id);if(el)el.value=record[key]??''});
 $('#rights-territories').value=(record.allowed_territories||[]).join(', ');
 $('#rights-uses').value=(record.permitted_uses||[]).join(', ');
 $('#rights-save').textContent='Update permission record';
 $('#rights-status-message').textContent='Editing '+record.title+'.';
 $('#rights-form').scrollIntoView({behavior:'smooth',block:'start'});
}
$('#rights-form').addEventListener('submit',async e=>{
 e.preventDefault();const status=$('#rights-status-message');status.textContent='Saving private permission record…';
 const split=id=>$('#'+id).value.split(',').map(x=>x.trim()).filter(Boolean);
 const payload={
  title:$('#rights-title').value.trim(),category:$('#rights-category').value,rights_holder:$('#rights-holder').value.trim(),
  contact_email:$('#rights-email').value.trim(),contact_url:$('#rights-contact-url').value.trim(),status:$('#rights-status').value,
  request_sent_at:$('#rights-request-date').value||null,permission_reference:$('#rights-reference').value.trim(),
  permission_date:$('#rights-permission-date').value||null,expires_at:$('#rights-expiry').value||null,
  allowed_territories:split('rights-territories'),permitted_uses:split('rights-uses'),
  approved_source_url:$('#rights-source-url').value.trim(),approved_filename:$('#rights-filename').value.trim(),
  approved_content_type:$('#rights-content-type').value.trim(),required_attribution:$('#rights-attribution').value.trim(),
  licence_conditions:$('#rights-conditions').value.trim(),internal_notes:$('#rights-notes').value.trim()
 };
 try{
  if(payload.status==='approved'&&(!payload.rights_holder||!payload.permission_reference||!payload.permission_date||!payload.allowed_territories.length||!payload.permitted_uses.length||!payload.approved_source_url||!payload.approved_filename||!payload.approved_content_type||!payload.required_attribution||!payload.licence_conditions)){
   throw Error('Approval requires written evidence, rights holder, permission date, territories, permitted uses, approved source file, filename, file type, attribution and licence conditions.');
  }
  const id=$('#rights-record-id').value;
  const query=id?client().from('admin_media_rights').update(payload).eq('id',id):client().from('admin_media_rights').insert(payload);
  const {error}=await query;if(error)throw error;
  status.textContent='Permission record saved. Public downloads remain disabled until a separately reviewed Worker allowlist update is deployed.';
  clearRightsForm();status.textContent='Permission record saved. Public downloads remain disabled until a separately reviewed Worker allowlist update is deployed.';
  await refresh();
 }catch(err){status.textContent=err.message||'Could not save permission record.'}
});
$('#rights-reset').onclick=clearRightsForm;
$('#rights-copy-request').onclick=async()=>{
 const title=$('#rights-title').value.trim()||'[Film / series title]';
 const holder=$('#rights-holder').value.trim()||'[Rights holder]';
 const subject='Permission request: authorised digital downloads of '+title+' on TrendPulse';
 const body='Hello '+holder+' licensing team,\n\nI am contacting you on behalf of TrendPulse, an entertainment discovery platform, to request written permission to make '+title+' available for direct download to users.\n\nPlease confirm whether you control the relevant digital distribution rights and whether you can grant TrendPulse permission to host or link to an authorised downloadable file and allow end-user downloads. Please specify: permitted territories (including Nigeria), file/source and formats, hosting and bandwidth conditions, commercial/advertising restrictions, required attribution, technical restrictions, licence duration and renewal/termination terms, and any licence fee.\n\nWe will not enable downloads unless and until we receive written approval and verify the authorised file and licence conditions.\n\nThank you,\nTrendPulse Licensing Team';
 try{await navigator.clipboard.writeText('Subject: '+subject+'\n\n'+body);$('#rights-status-message').textContent='Permission request email copied. Review it and send it to the verified official licensing contact.'}
 catch(_){$('#rights-status-message').textContent='Clipboard unavailable on this browser. You can prepare the request using the wording in the licensing section.'}
};

$('#admin-refresh').onclick=()=>refresh().catch(e=>alert(e.message));
signout.onclick=async()=>{await window.TPBackend.signOut();location.href='./profile.html'};
$('#entry-date').value=new Date().toISOString().slice(0,10);
$('#withdrawal-date').value=new Date().toISOString().slice(0,10);
$('#open-withdrawal').onclick=()=>{if(!singleCurrency||availableBalance<=0)return;$('#withdrawal-available').value=money(availableBalance,availableCurrency);$('#withdrawal-currency').value=availableCurrency;$('#withdrawal-amount').max=availableBalance.toFixed(2);$('#withdrawal-amount').value='';$('#withdrawal-note').value='Owner withdrawal';$('#withdrawal-status').textContent='';$('#withdrawal-panel').hidden=false;$('#withdrawal-panel').scrollIntoView({behavior:'smooth',block:'start'});};
$('#cancel-withdrawal').onclick=()=>{$('#withdrawal-panel').hidden=true;};
$('#withdrawal-form').addEventListener('submit',async e=>{e.preventDefault();const status=$('#withdrawal-status');const amount=Number($('#withdrawal-amount').value);status.textContent='Checking balance…';try{await refresh();if(!singleCurrency)throw Error('Withdrawals require a single ledger currency.');if(!(amount>0))throw Error('Enter a withdrawal amount greater than zero.');if(amount>availableBalance+0.000001)throw Error('The withdrawal cannot exceed the current available balance of '+money(availableBalance,availableCurrency)+'.');const note=$('#withdrawal-note').value.trim()||'Owner withdrawal';const {error}=await client().from('admin_finance_entries').insert({entry_type:'expense',source:'other',amount,currency:availableCurrency,note:'Owner withdrawal — '+note,entry_date:$('#withdrawal-date').value||new Date().toISOString().slice(0,10)});if(error)throw error;status.textContent='Withdrawal recorded in the ledger. No bank or wallet transfer was made.';await refresh();$('#withdrawal-amount').value='';$('#withdrawal-available').value=money(availableBalance,availableCurrency);}catch(err){status.textContent=err.message||'Could not record withdrawal.'}});
boot();
setInterval(()=>{if(!document.hidden&&!app.hidden)refresh().catch(()=>{});},60000);
})();