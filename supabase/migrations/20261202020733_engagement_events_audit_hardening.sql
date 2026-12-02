-- Privacy-safe product engagement events and owner-only action totals.
alter table public.site_analytics_events
  drop constraint if exists site_analytics_events_event_type_check;
alter table public.site_analytics_events
  add constraint site_analytics_events_event_type_check
  check (event_type in (
    'page_view','short_view','short_like','short_comment',
    'community_create','community_post','community_comment','community_message',
    'message_sent','battle_vote','challenge_answer','challenge_complete','daily_challenge_answer','daily_challenge_complete'
  ));

drop policy if exists "Public can record privacy-safe analytics events" on public.site_analytics_events;
create policy "Public can record privacy-safe analytics events"
on public.site_analytics_events
for insert
to anon, authenticated
with check (
  event_type = any (array[
    'page_view','short_view','short_like','short_comment',
    'community_create','community_post','community_comment','community_message',
    'message_sent','battle_vote','challenge_answer','challenge_complete','daily_challenge_answer','daily_challenge_complete'
  ]::text[])
  and char_length(page_path) between 1 and 300
  and (referrer_host is null or char_length(referrer_host) <= 255)
  and (user_id is null or user_id = (select auth.uid()))
);

create or replace function public.get_trendpulse_engagement_analytics()
returns jsonb
language plpgsql stable security definer
set search_path = pg_catalog
as $function$
declare result jsonb;
begin
  if not public.is_trendpulse_admin() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'last_30_days', coalesce((
      select jsonb_object_agg(event_type,event_count)
      from (
        select event_type,count(*)::int as event_count
        from public.site_analytics_events
        where created_at >= now()-interval '30 days'
          and event_type not in ('page_view')
        group by event_type
      ) e
    ),'{}'::jsonb),
    'all_time', coalesce((
      select jsonb_object_agg(event_type,event_count)
      from (
        select event_type,count(*)::int as event_count
        from public.site_analytics_events
        where event_type not in ('page_view')
        group by event_type
      ) e
    ),'{}'::jsonb)
  ) into result;
  return result;
end;
$function$;
revoke all on function public.get_trendpulse_engagement_analytics() from public;
grant execute on function public.get_trendpulse_engagement_analytics() to authenticated;

-- Trigger-only conversion writer uses fully qualified table references.
alter function public.record_growth_conversion() set search_path to pg_catalog;
