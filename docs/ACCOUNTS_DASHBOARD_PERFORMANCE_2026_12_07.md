# Accounts Dashboard period performance

Production read-only investigation 2026-12-07: MTD 135, November 1204, October to date 2149 policies. A 500-policy payout lookup EXPLAIN ANALYZE showed 500 sequential scans of policy_intermediary_payouts, 102852 shared buffer hits, 196.45 ms. Matching PostgREST queries averaged 178–371 ms. Browser end-to-end timings not measured.

## Phase 1
Render 50 matching Business MIS rows per page; all rows remain available to status counts, search, reconciliation and export. Reuse Intl formatters; coalesce prefetch and invalidate stale in-flight cache generations after posting. Keep existing exact financial calculations and complete 500-row backend pagination.

## Database index migration (APPLIED and verified)
Production migration `20261207120755_accounts_dashboard_lookup_indexes` was applied with explicit approval through Supabase MCP. The repository mirrors the exact recorded migration version and SQL; no new migration ID was generated.

```sql
SET LOCAL lock_timeout = '3s';
create index if not exists policy_intermediary_payouts_policy_id_idx on public.policy_intermediary_payouts (policy_id);
create index if not exists policies_accounts_issuance_date_idx on public.policies (issuance_date);
create index if not exists policies_accounts_start_fallback_idx on public.policies (start_date) where issuance_date is null;
create index if not exists policies_accounts_created_fallback_idx on public.policies (created_at) where issuance_date is null and start_date is null;
```

All four indexes valid and ready. Identical 500-policy payout lookup changed from sequential scans to indexed lookups, 196.45 ms to 7.40 ms. Policy count 3329, payout count 3326, gross payout and retention totals identical before and after. No RLS or financial record changes. Rollback only the newly created indexes if necessary.

## Pending
Independent summary and paged server detail loading require canonical aggregate/reconciliation parity tests, scoped authorization and authenticated browser timings. Not implemented in phase 1. Frontend deployment and authenticated browser verification pending; database index migration is live.
