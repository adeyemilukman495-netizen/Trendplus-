-- Remove overlapping permissive policies without changing who can read or modify rows.
-- Reviews: the existing owner-managed ALL policy already includes INSERT.
drop policy if exists "Members publish their own reviews" on public.reviews;

-- Shorts: the visibility SELECT policy already includes the creator's own rows.
-- Split the old owner ALL policy into write-only policies so SELECT is not granted twice.
drop policy if exists "Members manage their own shorts" on public.shorts;

create policy "Creators insert their own shorts"
  on public.shorts for insert to authenticated
  with check (author_id = (select auth.uid()));

create policy "Creators update their own short settings"
  on public.shorts for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));

create policy "Creators delete their own shorts"
  on public.shorts for delete to authenticated
  using (author_id = (select auth.uid()));
