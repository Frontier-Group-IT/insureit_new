# Agent E — independent canonical onboarding verification (2026-12-03)

## Scope, separation and safety
Exact primary scope: 23 distinct intakes (A:8, B:10, C:5), as enumerated by `assigned-intakes.json` from Agents A/B/C's own current draft handoffs. No synthetic source document is substituted for the original. No production booking/write/retry/flag/deployment/merge permitted. The production Supabase connection is used only for SELECT catalog and aggregated intake-state reads.

## First executed evidence (read-only production)
- Database: connected INSUREIT project `ilzhsfqqjyppzzvfscmh`. Inspected catalog `pg_proc` and `pg_class` with SELECT only.
- `public.finalize_policy_intake_motor_v1(uuid,jsonb,integer)` and `public.onboard_motor_policy_commercial_status_v2(jsonb)` are both existing PostgreSQL `SECURITY DEFINER` functions, returning `jsonb`.
- Confirmed tables: `customers`, `vehicles`, `policies`, `policy_documents`, `policy_intake_requests`, `policy_intake_documents`, `policy_intake_onboarding_drafts`, `policy_intake_ai_processing_queue`, `policy_intake_ai_auto_booking_attempts`.
- Rechecked all 23 intake IDs by independent SELECT left join. **23/23 present; 0/23 with a linked finalized policy on the intake row**. This is NOT proof that no matching policy already exists: Agent A identified TWO registered duplicates by independent canonical number/chassis checks. No attempted booking.
- A: 8/8 queue `verified`, fingerprint present, no intake final policy; B: 1 exception with 16 checks and fingerprint (New India), 1 exception with 18 checks and fingerprint (IFFCO 90CD57), other 8 exceptions with no fingerprint; C: 5/5 `unsupported`, zero queue checks/fingerprint. This is a point-in-time observation, not a source signature check.
- Source-backed Agent A evidence: 3 vehicle ownership conflicts; 2 previously booked duplicate identities requiring reconciliation; IFFCO recovery requires exact-once finalizer gate; Tata BH original revision is stale; ICICI HTTP502 canonical confirmation not proven.
- B: untrained product routes, endorsements, missing source fuel, inconsistent BH dates. C: original-upload source text extraction candidates only, no original PDF n8n binary replay or live-current hash attestation. Marine stays manual.

## Implemented first harness
- `assigned-intakes.json`: immutable-scope registry with eight separately tracked statuses and explicit ownership/blockers.
- `readiness.test.mjs`: scope cardinality, duplicate-free ID, negative release gate and manual/duplicate/ownership disposition tests.
- `verify-agent-e-onboarding.yml`: disposable PostgreSQL 16 running Agent A's **unmodified exact pinned branch** candidate SQL and two independent real-session locked-row adversarial tests, in separate databases for IFFCO and Tata. This exercises real claim/CAS database functions, **NOT** the complete `onboard_motor_policy_commercial_status_v2` booking function. CI completion must be read from the actual run before calling it passed.

## Required next canonical end-to-end gates
The current A claim fixtures are intentionally minimal and omit the full canonical tables, source-backed product/customer/vehicle masters and commercial transaction implementation. They cannot demonstrate a policy insert; replacing the commercial finalizer with a stub or JS mock would be invalid evidence. An isolated fully migrated, Supabase-compatible schema with synthetic or privacy-safe source-backed customer/vehicle/policy fixtures is required, including authentic policy-copy linking and role context. Then test an actual call to `finalize_policy_intake_motor_v1` and all dependent real booking functions: success policy+document+customer+vehicle commit; rollback on downstream failure; exact duplicate; cross-customer chassis ownership; forged fingerprint/document source drift; stale draft revision; invalid actor; concurrent attempts; known-good insurers; and manual booking regressions. Capture `txid_current()`, SQLSTATE, row-count before/after, role, hash and CI commit SHA; never export PII.

## Release disposition
**0/23 canonical booking transaction proofs**; **0/23 production release approvals**; **0/23 actual production dispositions verified**. Agent C Marine is manual-review-only; duplicate identities must reconcile and ownership cases need audited human resolution. This independent verifier does not alter Agent A/B/C/D implementation or grant permission to book. Coordinator makes final release decisions.
