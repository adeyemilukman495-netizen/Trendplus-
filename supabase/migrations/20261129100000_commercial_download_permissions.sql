-- Private owner-only register for commercial film/series download permissions.
-- This stores licence evidence references and terms; it does not itself enable a public download.
create table if not exists public.admin_media_rights (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 180),
  category text not null default 'other' check (length(trim(category)) between 1 and 60),
  rights_holder text not null default '',
  contact_email text not null default '',
  contact_url text not null default '' check (contact_url = '' or contact_url ~ '^https://'),
  status text not null default 'not_contacted'
    check (status in ('not_contacted','contacted','under_review','approved','rejected','expired')),
  request_sent_at date,
  permission_reference text not null default '',
  permission_date date,
  expires_at date,
  allowed_territories text[] not null default '{}',
  permitted_uses text[] not null default '{}',
  approved_source_url text not null default '' check (approved_source_url = '' or approved_source_url ~ '^https://'),
  approved_filename text not null default '' check (approved_filename = '' or (position('/' in approved_filename) = 0 and position(chr(92) in approved_filename) = 0)),
  approved_content_type text not null default '' check (approved_content_type = '' or approved_content_type like 'video/%'),
  required_attribution text not null default '',
  licence_conditions text not null default '',
  internal_notes text not null default '',
  created_by uuid not null default auth.uid() references auth.users(id),
  updated_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint approved_media_permission_complete check (
    status <> 'approved' or (
      length(trim(rights_holder)) > 0
      and length(trim(permission_reference)) > 0
      and permission_date is not null
      and cardinality(allowed_territories) > 0
      and cardinality(permitted_uses) > 0
      and length(trim(approved_source_url)) > 0
      and length(trim(approved_filename)) > 0
      and length(trim(approved_content_type)) > 0
      and length(trim(required_attribution)) > 0
      and length(trim(licence_conditions)) > 0
      and (expires_at is null or expires_at >= permission_date)
    )
  )
);

create index if not exists admin_media_rights_status_updated_idx
  on public.admin_media_rights(status, updated_at desc);
create index if not exists admin_media_rights_title_idx
  on public.admin_media_rights(title);

create or replace function public.set_admin_media_rights_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  new.updated_by = auth.uid();
  return new;
end;
$$;

drop trigger if exists admin_media_rights_updated_at on public.admin_media_rights;
create trigger admin_media_rights_updated_at
before update on public.admin_media_rights
for each row execute function public.set_admin_media_rights_updated_at();

alter table public.admin_media_rights enable row level security;
drop policy if exists "TrendPulse admins manage media rights" on public.admin_media_rights;
create policy "TrendPulse admins manage media rights" on public.admin_media_rights
  for all to authenticated
  using (public.is_trendpulse_admin())
  with check (public.is_trendpulse_admin());

grant select, insert, update, delete on public.admin_media_rights to authenticated;

-- A record marked approved is only evidence tracking. A public download remains
-- disabled until its approved file is separately added to the fixed Worker allowlist.
