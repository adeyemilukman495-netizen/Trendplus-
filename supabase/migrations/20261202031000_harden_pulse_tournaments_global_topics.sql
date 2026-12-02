revoke all on function public.create_pulse_tournament(text,text,text,text[]) from public,anon;
revoke all on function public.vote_pulse_tournament_match(uuid,uuid) from public,anon;
revoke all on function public.advance_pulse_tournament(uuid) from public,anon;
grant execute on function public.create_pulse_tournament(text,text,text,text[]) to authenticated;
grant execute on function public.vote_pulse_tournament_match(uuid,uuid) to authenticated;
grant execute on function public.advance_pulse_tournament(uuid) to authenticated;
revoke select on public.global_pulse_topics from anon,authenticated;
grant select(id,country_code,country_name,category,topic,created_at) on public.global_pulse_topics to anon,authenticated;