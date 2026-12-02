-- Privacy-safe landing attribution RPC used by analytics.js.
create or replace function public.record_growth_landing_touch(
 p_visitor_id uuid,p_session_id uuid,p_landing_path text,p_referrer_host text default null,
 p_utm_source text default null,p_utm_medium text default null,p_utm_campaign text default null,
 p_referral_code text default null,p_device_type text default 'unknown'
) returns boolean language plpgsql security definer set search_path=public as $$
begin
 if p_visitor_id is null or p_session_id is null then return false; end if;
 if p_landing_path is null or char_length(p_landing_path) not between 1 and 300 or left(p_landing_path,1)<>'/' then return false; end if;
 if p_referrer_host is not null and char_length(p_referrer_host)>255 then return false; end if;
 if p_utm_source is not null and p_utm_source !~ '^[A-Za-z0-9_.-]{1,100}$' then return false; end if;
 if p_utm_medium is not null and p_utm_medium !~ '^[A-Za-z0-9_.-]{1,100}$' then return false; end if;
 if p_utm_campaign is not null and p_utm_campaign !~ '^[A-Za-z0-9_.-]{1,100}$' then return false; end if;
 if p_referral_code is not null and p_referral_code !~ '^[A-Z0-9]{6,12}$' then p_referral_code:=null; end if;
 if p_device_type not in ('mobile','tablet','desktop','unknown') then p_device_type:='unknown'; end if;
 insert into public.growth_landing_touches(visitor_id,session_id,landing_path,referrer_host,utm_source,utm_medium,utm_campaign,referral_code,device_type)
 values(p_visitor_id,p_session_id,p_landing_path,p_referrer_host,p_utm_source,p_utm_medium,p_utm_campaign,p_referral_code,p_device_type)
 on conflict(session_id) do nothing;
 return true;
end $$;
revoke all on function public.record_growth_landing_touch(uuid,uuid,text,text,text,text,text,text,text) from public;
grant execute on function public.record_growth_landing_touch(uuid,uuid,text,text,text,text,text,text,text) to anon,authenticated;
