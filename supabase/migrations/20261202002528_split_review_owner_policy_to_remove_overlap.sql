-- The public read policy already lets creators read their own reviews.
-- Split owner write access from the old ALL policy to avoid overlapping SELECT grants.
drop policy if exists "Authors manage their reviews" on public.reviews;

create policy "Authors create their own reviews"
  on public.reviews for insert to authenticated
  with check (author_id = (select auth.uid()));

create policy "Authors update their own reviews"
  on public.reviews for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));

create policy "Authors delete their own reviews"
  on public.reviews for delete to authenticated
  using (author_id = (select auth.uid()));
