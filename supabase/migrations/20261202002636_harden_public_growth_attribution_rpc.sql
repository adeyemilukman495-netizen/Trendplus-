-- Harden anonymous landing attribution: respect privacy signals, rate-limit visitor IDs,
-- validate host/referral values, and use an empty search_path in privileged code.
create or replace function public.record_growth_landing_touch(
 p_visitor_id uuid,
 p_session_id uuid,
 p_landing_path text,
 p_referrer_host text default null,
 p_utm_source text default null,
 p_utm_medium text default null,
 p_utm_campaign text default null,
 p_referral_code text default null,
 p_device_type text default 'unknown'
) returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
 v_headers jsonb;
 v_referrer text;
 v_referral text;
 v_device text;
begin
 if p_visitor_id is null or p_session_id is null then return false; end if;

 begin
  v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
 exception when others then
  v_headers := null;
 end;
 if coalesce(v_headers ->> 'sec-gpc','') = '1'
    or coalesce(v_headers ->> 'dnt','') = '1' then
  return false;
 end if;

 if char_length(coalesce(p_landing_path,'')) not between 1 and 300
    or left(p_landing_path,1) <> '/' then return false; end if;
 if (select count(*) from public.growth_landing_touches t
     where t.visitor_id = p_visitor_id
       and t.created_at > now() - interval '1 day') >= 20 then
  return false;
 end if;

 v_referrer := left(lower(btrim(coalesce(p_referrer_host,''))),255);
 if v_referrer !~ '^[a-z0-9.-]+(:[0-9]{1,5})?$' then v_referrer := null; end if;

 if p_utm_source is not null and p_utm_source !~ '^[A-Za-z0-9_.-]{1,100}$' then return false; end if;
 if p_utm_medium is not null and p_utm_medium !~ '^[A-Za-z0-9_.-]{1,100}$' then return false; end if;
 if p_utm_campaign is not null and p_utm_campaign !~ '^[A-Za-z0-9_.-]{1,100}$' then return false; end if;

 v_referral := upper(btrim(coalesce(p_referral_code,'')));
 if not exists (
  select 1 from public.admin_referral_codes c
  where c.code = v_referral and c.status = 'active'
 ) then v_referral := null; end if;

 v_device := lower(btrim(coalesce(p_device_type,'unknown')));
 if v_device not in ('mobile','tablet','desktop','unknown') then v_device := 'unknown'; end if;

 insert into public.growth_landing_touches(
  visitor_id,session_id,landing_path,referrer_host,utm_source,utm_medium,
  utm_campaign,referral_code,device_type
 ) values (
  p_visitor_id,p_session_id,p_landing_path,v_referrer,p_utm_source,p_utm_medium,
  p_utm_campaign,v_referral,v_device
 ) on conflict(session_id) do nothing;
 return true;
end;
$function$;

-- The previous RPC is not called by the current site; keep it unavailable to browser roles.
revoke all on function public.record_growth_landing(uuid,uuid,text,text,text,text,text,text,text)
 from public, anon, authenticated;
grant execute on function public.record_growth_landing(uuid,uuid,text,text,text,text,text,text,text)
 to service_role;

revoke all on function public.record_growth_landing_touch(uuid,uuid,text,text,text,text,text,text,text)
 from public;
grant execute on function public.record_growth_landing_touch(uuid,uuid,text,text,text,text,text,text,text)
 to anon, authenticated;
