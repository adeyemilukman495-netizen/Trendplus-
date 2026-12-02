-- Harden the fan-voting tournament functions and global topic policies.
alter policy global_pulse_topics_authenticated_insert
  on public.global_pulse_topics
  with check ((select auth.uid()) = user_id);

alter policy global_pulse_topics_owner_delete
  on public.global_pulse_topics
  using ((select auth.uid()) = user_id);

alter function public.advance_pulse_tournament(uuid) set search_path to pg_catalog;
alter function public.create_pulse_tournament(text,text,text,text[]) set search_path to pg_catalog;
alter function public.vote_pulse_tournament_match(uuid,uuid) set search_path to pg_catalog;
alter function public.limit_global_pulse_topic_posts() set search_path to pg_catalog;

revoke all on function public.advance_pulse_tournament(uuid) from public, anon;
revoke all on function public.create_pulse_tournament(text,text,text,text[]) from public, anon;
revoke all on function public.vote_pulse_tournament_match(uuid,uuid) from public, anon;
revoke all on function public.limit_global_pulse_topic_posts() from public, anon, authenticated;

grant execute on function public.advance_pulse_tournament(uuid) to authenticated;
grant execute on function public.create_pulse_tournament(text,text,text,text[]) to authenticated;
grant execute on function public.vote_pulse_tournament_match(uuid,uuid) to authenticated;

create index if not exists global_pulse_topics_user_created_idx
  on public.global_pulse_topics(user_id, created_at desc);
create index if not exists pulse_tournament_entries_submitted_by_idx
  on public.pulse_tournament_entries(submitted_by);
create index if not exists pulse_tournament_matches_entry_a_idx
  on public.pulse_tournament_matches(entry_a_id);
create index if not exists pulse_tournament_matches_entry_b_idx
  on public.pulse_tournament_matches(entry_b_id);
create index if not exists pulse_tournament_matches_winner_entry_idx
  on public.pulse_tournament_matches(winner_entry_id);
create index if not exists pulse_tournament_votes_user_idx
  on public.pulse_tournament_votes(user_id);
create index if not exists pulse_tournament_votes_entry_idx
  on public.pulse_tournament_votes(entry_id);
create index if not exists pulse_tournaments_created_by_idx
  on public.pulse_tournaments(created_by);
create index if not exists pulse_tournaments_champion_entry_idx
  on public.pulse_tournaments(champion_entry_id);