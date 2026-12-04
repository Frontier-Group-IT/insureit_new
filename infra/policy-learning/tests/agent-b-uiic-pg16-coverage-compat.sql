-- Disposable-only stand-in for the external policy table required by
-- exact repository coverage-overlap migrations. No external policy data inserted.
create table if not exists public.external_policies(
 id uuid primary key default gen_random_uuid(),
 vehicle_id uuid references public.vehicles(id),
 policy_no text not null,
 policy_type text not null,
 start_date date not null,
 end_date date not null
);
