-- Proposed Partner feedback schema, NOT applied to production.
-- Generate a tracked migration with the Supabase CLI before release.
begin;
create table public.partner_app_feedback (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  sentiment text not null check (sentiment in ('positive','negative')),
  app_version text not null check (char_length(app_version) between 1 and 32),
  created_at timestamptz not null default now()
);
alter table public.partner_app_feedback enable row level security;
revoke all on public.partner_app_feedback from public, anon, authenticated;
grant insert (auth_user_id,sentiment,app_version) on public.partner_app_feedback to authenticated;
grant select on public.partner_app_feedback to service_role;
create policy "Authorized Partner actor submits own feedback"
on public.partner_app_feedback for insert to authenticated
with check (
  auth_user_id = (select auth.uid())
  and (select public.partner_app_current_identity()->>'actor_kind') in ('employee','intermediary')
  and (select public.partner_app_current_identity()->>'auth_user_id') = (select auth.uid())::text
);
commit;
-- Review using a trusted administrative connection only; no client-side read access.
-- Before release test both actor kinds, spoofed identity, anon denial, and cross-account read denial.
