SET LOCAL lock_timeout = '3s';
create index if not exists policy_intermediary_payouts_policy_id_idx on public.policy_intermediary_payouts (policy_id);
create index if not exists policies_accounts_issuance_date_idx on public.policies (issuance_date);
create index if not exists policies_accounts_start_fallback_idx on public.policies (start_date) where issuance_date is null;
create index if not exists policies_accounts_created_fallback_idx on public.policies (created_at) where issuance_date is null and start_date is null;
