# VAPT parity — confirmed source-path provenance (2026-12-04)

This supplements `INSUREIT_VAPT_OBJECT_IDENTITY_GAPS_2026-12-04.md`. **Read-only investigation: no live database changes.**

## Verified repository paths outside `supabase/migrations/`

1. **Production-only function:** `public.claim_ai_auto_booking_icici_precommit_v1(uuid,integer)` has a concrete SQL definition in `infra/sql/claim_ai_auto_booking_icici_precommit_v1.sql`. Its source has a service-role guard and narrow recovery checks. This file is outside the `supabase/migrations` replay path. That explains why the migration-only replay does not necessarily recreate this function; it does **not** prove the currently installed production definition matches that file.
2. **Production-only policy:** `life health policy details parent policy read` is defined in `supabase/release-sql/20260930_customer_life_health_policy_details_read.sql` and is absent from the migration-only catalog. This file is outside the replay path. This is only a filename/textual provenance match; production policy predicate has not been compared.
3. **`posp-documents` bucket** exists in production and not in isolated replay. Source of bucket creation and its production settings remain unconfirmed; do not silently create an equivalent bucket based solely on the ID.
4. **IT Super User deletion restriction policies:** 34 distinct production-only policy identities (per hashed identity comparison). Original SQL deploy path is still unconfirmed; do not assume they came from `20261019120000_it_group_safe_delete.sql`, which concerns a different group deletion RPC.

## Evidentiary limits

- Names and content of source SQL were fetched from repository files; do not assert those sources were executed in production without release logs or applied-object definition comparisons.
- 184 shared function identities have different textual/ACL metadata hashes; no conclusion about semantic difference or exploitability is justified.
- `claim_documents` has two production-only policy identities: Firebase customer SELECT and an IT Super User DELETE restriction. Both must be present or explicitly accounted for before production-representative cross-customer claim-doc tests.
- Offline replay success does not certify production parity.

## Next gates

Use private production and isolated inventories with the fail-closed object comparison, including exact identity hashes and separately verified metadata hashes; classify missing identities. Verify source-to-installed-definition hashes for high-risk functions/policies. Then run *synthetic-only* positive/negative authorization checks in isolated environment after security-critical parity is established.

## Additional read-only check: critical DELETE policy semantics

Production `claim_documents` has three **PERMISSIVE** DELETE policies (customer-own-claim, effective-manage-claims, manager-delete), plus a separate **RESTRICTIVE** `staff_delete_reserved_for_it_super_user` DELETE policy for authenticated roles. Likewise, `policy_documents` has a **RESTRICTIVE** staff-delete policy. The named restrictive policies are production-only identities missing from the isolated replay. Because PostgreSQL combines restrictive policies with permissive policies by AND, these missing rules may materially change DELETE behavior in synthetic staging. Their presence in production is **not evidence of an exploitable policy**; exact predicate behavior still needs synthetic-user testing.

This check only read `pg_policies` metadata (policy names, mode, command, roles and predicate hashes). It did not execute DELETE, retrieve policy bodies, or access customer records.
