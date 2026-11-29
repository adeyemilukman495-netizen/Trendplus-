-- Correct owner analytics active-day aggregation across activity sources.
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
    select user_id,created_at from events30 where user_id is not null
    union all select author_id,created_at from public.posts where created_at >= now()-interval '30 days'
    union all select sender_id,created_at from public.group_messages where created_at >= now()-interval '30 days'
    union all select author_id,created_at from public.comments where created_at >= now()-interval '30 days'
    union all select author_id,created_at from public.short_comments where created_at >= now()-interval '30 days'
    union all select author_id,created_at from public.shorts where created_at >= now()-interval '30 days'
  ),
  user_totals as (select user_id,count(*)::int activity_count,count(distinct created_at::date)::int active_days from activity group by user_id),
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
    'daily_engagement',(select coalesce(jsonb_agg(jsonb_build_object('date',to_char(g.d,'YYYY-MM-DD'),'views',coalesce(a.views,0),'visitors',coalesce(a.visitors,0),'active_users',coalesce(a.active_users,0)) order by g.d),'[]'::jsonb)
      from generate_series(current_date-29,current_date,interval '1 day') g(d)
      left join (select created_at::date as d,count(*) filter(where event_type='page_view')::int views,count(distinct visitor_id) filter(where event_type='page_view')::int visitors,count(distinct user_id) filter(where user_id is not null)::int active_users from public.site_analytics_events where created_at >= current_date-29 group by created_at::date) a on a.d=g.d::date),
    'monthly_engagement',(select coalesce(jsonb_agg(jsonb_build_object('month',to_char(g.m,'YYYY-MM'),'views',coalesce(a.views,0),'visitors',coalesce(a.visitors,0),'active_users',coalesce(a.active_users,0)) order by g.m),'[]'::jsonb)
      from generate_series(date_trunc('month',current_date)-interval '11 months',date_trunc('month',current_date),interval '1 month') g(m)
      left join (select date_trunc('month',created_at) as m,count(*) filter(where event_type='page_view')::int views,count(distinct visitor_id) filter(where event_type='page_view')::int visitors,count(distinct user_id) filter(where user_id is not null)::int active_users from public.site_analytics_events where created_at >= date_trunc('month',current_date)-interval '11 months' group by 1) a on a.m=g.m),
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
