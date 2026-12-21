begin;
create table if not exists public.jt_atlas (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object')
);
alter table public.jt_atlas enable row level security;
revoke all on public.jt_atlas from public, anon, authenticated;
grant select, insert, update, delete on public.jt_atlas to authenticated;
drop policy if exists atlas_owner on public.jt_atlas;
create policy atlas_owner on public.jt_atlas for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
commit;
