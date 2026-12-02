-- Restrict public tournament reads to fields needed by the interface.
revoke select on public.pulse_tournaments from anon, authenticated;
grant select(id,title,category,description,status,current_round,total_rounds,champion_entry_id,created_at,updated_at) on public.pulse_tournaments to anon,authenticated;
revoke select on public.pulse_tournament_entries from anon, authenticated;
grant select(id,tournament_id,entry_name,seed,created_at) on public.pulse_tournament_entries to anon,authenticated;
revoke select on public.pulse_tournament_votes from anon, authenticated;
grant select(match_id,entry_id) on public.pulse_tournament_votes to anon,authenticated;

create or replace function public.get_my_pulse_tournament_votes(p_tournament_id uuid)
returns table(match_id uuid,entry_id uuid)
language sql stable security definer set search_path=public,auth
as $$ select v.match_id,v.entry_id from public.pulse_tournament_votes v join public.pulse_tournament_matches m on m.id=v.match_id where m.tournament_id=p_tournament_id and v.user_id=auth.uid() $$;

create or replace function public.is_pulse_tournament_creator(p_tournament_id uuid)
returns boolean language sql stable security definer set search_path=public,auth
as $$ select exists(select 1 from public.pulse_tournaments where id=p_tournament_id and created_by=auth.uid()) $$;

revoke all on function public.get_my_pulse_tournament_votes(uuid) from public,anon;
revoke all on function public.is_pulse_tournament_creator(uuid) from public,anon;
grant execute on function public.get_my_pulse_tournament_votes(uuid) to authenticated;
grant execute on function public.is_pulse_tournament_creator(uuid) to authenticated;