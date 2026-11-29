-- Owner-only growth analytics, signed-in activity attribution and Shorts view events.
-- No emails or message bodies are returned to the browser dashboard.
alter table public.site_analytics_events
  add column if not exists user_id uuid references auth.users(id) on delete set null;

alter table public.site_analytics_events drop constraint if exists site_analytics_events_event_type_check;
alter table public.site_analytics_events add constraint site_analytics_events_event_type_check
  check (event_type in ('page_view','short_view'));

drop policy if exists "Public can record page views" on public.site_analytics_events;
create policy "Public can record privacy-safe analytics events"
on public.site_analytics_events for insert
with check (
  event_type in ('page_view','short_view')
  and char_length(page_path) between 1 and 300
  and (referrer_host is null or char_length(referrer_host) <= 255)
  and (user_id is null or user_id = (select auth.uid()))
);
create index if not exists site_analytics_events_user_created_idx
  on public.site_analytics_events(user_id, created_at desc) where user_id is not null;
create index if not exists site_analytics_events_type_created_idx
  on public.site_analytics_events(event_type, created_at desc);

create or replace function public.get_trendpulse_analytics()
returns jsonb
language plpgsql stable security definer
set search_path = public
as $function$
declare result jsonb;
begin
  if not public.is_trendpulse_admin() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'total_visitors',(select count(distinct visitor_id) from public.site_analytics_events where event_type='page_view'),
    'total_views',(select count(*) from public.site_analytics_events where event_type='page_view'),
    'today_visitors',(select count(distinct visitor_id) from public.site_analytics_events where event_type='page_view' and created_at >= date_trunc('day',now())),
    'today_views',(select count(*) from public.site_analytics_events where event_type='page_view' and created_at >= date_trunc('day',now())),
    'seven_day_visitors',(select count(distinct visitor_id) from public.site_analytics_events where event_type='page_view' and created_at >= now()-interval '7 days'),
    'seven_day_views',(select count(*) from public.site_analytics_events where event_type='page_view' and created_at >= now()-interval '7 days'),
    'thirty_day_visitors',(select count(distinct visitor_id) from public.site_analytics_events where event_type='page_view' and created_at >= now()-interval '30 days'),
    'thirty_day_views',(select count(*) from public.site_analytics_events where event_type='page_view' and created_at >= now()-interval '30 days'),
    'daily',(select coalesce(jsonb_agg(jsonb_build_object('date',to_char(gs.day,'YYYY-MM-DD'),'visitors',coalesce(v.visitors,0),'views',coalesce(v.views,0)) order by gs.day),'[]'::jsonb)
      from generate_series(current_date-29,current_date,interval '1 day') gs(day)
      left join (select created_at::date day,count(distinct visitor_id)::int visitors,count(*)::int views from public.site_analytics_events where event_type='page_view' and created_at >= current_date-29 group by created_at::date) v on v.day=gs.day::date),
    'top_pages',(select coalesce(jsonb_agg(jsonb_build_object('path',page_path,'views',views) order by views desc),'[]'::jsonb) from (select page_path,count(*)::int views from public.site_analytics_events where event_type='page_view' and created_at >= now()-interval '30 days' group by page_path order by count(*) desc limit 10) p),
    'last_event_at',(select max(created_at) from public.site_analytics_events where event_type='page_view')
  ) into result;
  return result;
end;
$function$;

create or replace function public.get_trendpulse_growth_analytics()
returns jsonb
language plpgsql stable security definer
set search_path = public, auth
as $function$
declare result jsonb;
begin
  if not public.is_trendpulse_admin() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  with
  events30 as (select * from public.site_analytics_events where created_at >= now()-interval '30 days'),
  activity as (
    select user_id,count(*)::int activity_count,count(distinct created_at::date)::int active_days from events30 where user_id is not null group by user_id
    union all select author_id,count(*)::int,count(distinct created_at::date)::int from public.posts where created_at >= now()-interval '30 days' group by author_id
    union all select sender_id,count(*)::int,count(distinct created_at::date)::int from public.group_messages where created_at >= now()-interval '30 days' group by sender_id
    union all select author_id,count(*)::int,count(distinct created_at::date)::int from public.comments where created_at >= now()-interval '30 days' group by author_id
    union all select author_id,count(*)::int,count(distinct created_at::date)::int from public.short_comments where created_at >= now()-interval '30 days' group by author_id
    union all select author_id,count(*)::int,count(distinct created_at::date)::int from public.shorts where created_at >= now()-interval '30 days' group by author_id
  ),
  user_totals as (
    select user_id,sum(activity_count)::int activity_count,sum(active_days)::int active_days from activity group by user_id
  ),
  user_shorts as (select author_id,count(*)::int shorts_count from public.shorts where created_at >= now()-interval '30 days' group by author_id),
  user_community as (
    select user_id,sum(n)::int community_count from (
      select author_id user_id,count(*) n from public.posts where created_at >= now()-interval '30 days' group by author_id
      union all select sender_id,count(*) from public.group_messages where created_at >= now()-interval '30 days' group by sender_id
      union all select author_id,count(*) from public.comments where created_at >= now()-interval '30 days' group by author_id
      union all select author_id,count(*) from public.short_comments where created_at >= now()-interval '30 days' group by author_id
    ) c group by user_id
  )
  select jsonb_build_object(
    'registered_accounts',(select count(*) from auth.users),
    'registrations_today',(select count(*) from auth.users where created_at >= date_trunc('day',now())),
    'registrations_7d',(select count(*) from auth.users where created_at >= now()-interval '7 days'),
    'registrations_30d',(select count(*) from auth.users where created_at >= now()-interval '30 days'),
    'active_signed_in_30d',(select count(distinct user_id) from events30 where user_id is not null),
    'returning_visitors_30d',(select count(*) from (select visitor_id from events30 where event_type='page_view' group by visitor_id having count(distinct created_at::date)>1) r),
    'page_views_30d',(select count(*) from events30 where event_type='page_view'),
    'sessions_30d',(select count(distinct session_id) from events30 where event_type='page_view'),
    'daily_engagement',(select coalesce(jsonb_agg(jsonb_build_object('date',to_char(g.day,'YYYY-MM-DD'),'views',coalesce(a.views,0),'visitors',coalesce(a.visitors,0),'active_users',coalesce(a.active_users,0)) order by g.day),'[]'::jsonb)
      from generate_series(current_date-29,current_date,interval '1 day') g(day)
      left join (select created_at::date day,count(*) filter(where event_type='page_view')::int views,count(distinct visitor_id) filter(where event_type='page_view')::int visitors,count(distinct user_id) filter(where user_id is not null)::int active_users from public.site_analytics_events where created_at >= current_date-29 group by created_at::date) a on a.day=g.day::date),
    'monthly_engagement',(select coalesce(jsonb_agg(jsonb_build_object('month',to_char(g.month,'YYYY-MM'),'views',coalesce(a.views,0),'visitors',coalesce(a.visitors,0),'active_users',coalesce(a.active_users,0)) order by g.month),'[]'::jsonb)
      from generate_series(date_trunc('month',current_date)-interval '11 months',date_trunc('month',current_date),interval '1 month') g(month)
      left join (select date_trunc('month',created_at) month,count(*) filter(where event_type='page_view')::int views,count(distinct visitor_id) filter(where event_type='page_view')::int visitors,count(distinct user_id) filter(where user_id is not null)::int active_users from public.site_analytics_events where created_at >= date_trunc('month',current_date)-interval '11 months' group by 1) a on a.month=g.month),
    'public_shorts_total',(select count(*) from public.shorts where visibility='public'),
    'short_views_total',(select count(*) from public.site_analytics_events where event_type='short_view'),
    'short_views_30d',(select count(*) from events30 where event_type='short_view'),
    'community_posts_30d',(select count(*) from public.posts where created_at >= now()-interval '30 days'),
    'community_messages_30d',(select count(*) from public.group_messages where created_at >= now()-interval '30 days'),
    'community_comments_30d',(select (select count(*) from public.comments where created_at >= now()-interval '30 days')+(select count(*) from public.short_comments where created_at >= now()-interval '30 days')),
    'top_users',(select coalesce(jsonb_agg(jsonb_build_object('display_name',coalesce(p.display_name,'TrendPulse member'),'username',p.username,'account_ref',right(replace(u.user_id::text,'-',''),6),'activity_count',u.activity_count,'active_days',u.active_days,'shorts_count',coalesce(s.shorts_count,0),'community_count',coalesce(c.community_count,0)) order by u.activity_count desc,u.active_days desc),'[]'::jsonb)
      from (select * from user_totals order by activity_count desc limit 10) u
      left join public.profiles p on p.id=u.user_id
      left join user_shorts s on s.author_id=u.user_id
      left join user_community c on c.user_id=u.user_id)
  ) into result;
  return result;
end;
$function$;
revoke all on function public.get_trendpulse_growth_analytics() from public;
grant execute on function public.get_trendpulse_growth_analytics() to authenticated;
