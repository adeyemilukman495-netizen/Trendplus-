-- Growth Centre: creator pipeline and first-action conversion events.
create table if not exists public.growth_creator_leads (
 id uuid primary key default gen_random_uuid(),
 creator_name text not null check (char_length(btrim(creator_name)) between 1 and 120),
 handle text not null default '' check (char_length(handle) <= 120),
 platform text not null default 'tiktok' check (platform in ('tiktok','instagram','youtube','facebook','x','other')),
 profile_url text not null default '' check (profile_url = '' or profile_url ~ '^https?://'),
 category text not null default 'General' check (char_length(category) <= 80),
 source text not null default 'manual' check (source in ('manual','referral','campaign','organic','other')),
 status text not null default 'new' check (status in ('new','contacted','interested','onboarded','declined')),
 notes text not null default '' check (char_length(notes) <= 2000),
 created_by uuid not null default auth.uid(),
 updated_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.growth_creator_leads enable row level security;
drop policy if exists "Owners manage creator leads" on public.growth_creator_leads;
create policy "Owners manage creator leads" on public.growth_creator_leads for all to authenticated using (public.is_trendpulse_admin()) with check (public.is_trendpulse_admin());
grant select,insert,update,delete on public.growth_creator_leads to authenticated;
create table if not exists public.growth_conversion_events (
 id bigint generated always as identity primary key,
 user_id uuid references auth.users(id) on delete set null,
 conversion_type text not null check (conversion_type in ('signup','short_upload','community_post')),
 created_at timestamptz not null default now(),
 unique(user_id,conversion_type)
);
alter table public.growth_conversion_events enable row level security;
drop policy if exists "Owners read growth conversions" on public.growth_conversion_events;
create policy "Owners read growth conversions" on public.growth_conversion_events for select to authenticated using (public.is_trendpulse_admin());
grant select on public.growth_conversion_events to authenticated;
create or replace function public.record_growth_conversion()
returns trigger language plpgsql security definer set search_path = public, auth as $$
declare v_user uuid; declare v_type text;
begin
 if tg_table_name = 'profiles' then v_user := new.id; v_type := 'signup';
 elsif tg_table_name = 'shorts' then v_user := new.author_id; v_type := 'short_upload';
 elsif tg_table_name = 'posts' then v_user := new.author_id; v_type := 'community_post';
 else return new; end if;
 if v_user is not null then insert into public.growth_conversion_events(user_id,conversion_type) values(v_user,v_type) on conflict(user_id,conversion_type) do nothing; end if;
 return new;
end $$;
revoke all on function public.record_growth_conversion() from public, anon, authenticated;
drop trigger if exists growth_conversion_profile_signup on public.profiles;
create trigger growth_conversion_profile_signup after insert on public.profiles for each row execute function public.record_growth_conversion();
drop trigger if exists growth_conversion_short_upload on public.shorts;
create trigger growth_conversion_short_upload after insert on public.shorts for each row execute function public.record_growth_conversion();
drop trigger if exists growth_conversion_community_post on public.posts;
create trigger growth_conversion_community_post after insert on public.posts for each row execute function public.record_growth_conversion();
create index if not exists growth_creator_leads_status_created_idx on public.growth_creator_leads(status,created_at desc);
create index if not exists growth_conversion_events_type_created_idx on public.growth_conversion_events(conversion_type,created_at desc);
