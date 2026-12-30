# INSUREIT VAPT — Disposable priority Firebase security reconstruction, 2026-12-04

## Verified CI baseline and overlay

[Disposable SHA-pinned migration replay run #47388987425](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47388987425) completed **successfully**.

Two different results in that same disconnected run must not be conflated:

1. **Unmodified 606-file replay:** four required Firebase prerequisites were absent (`customer_firebase_identity_links`, `customer_firebase_profile_id()`, `customer_firebase_can_read_customer(uuid)`, `customer_canonical_indian_phone(text)`). Baseline had **0/6** named critical production policy identities. The fingerprint and hashed identities captured at this point remain the valid original local baseline.
2. **Post-baseline test-only overlay:** `scripts/security/vapt-disposable-priority-firebase-reconstruction.sql` created the empty Firebase identity-link table and approved mapping helpers and added the six narrowly selected policies (three permissive Firebase SELECT; three restrictive IT Super User DELETE). The script asserts a collision-free baseline, validates that all six expected policy **identity/mode/role** combinations exist and that zero Firebase identity rows exist. CI passed.

The overlay is stored under `scripts/security/`, **not** under `supabase/migrations/`, and is invoked only by the disconnected, branch-restricted VAPT workflow *after* the original migration reset and fingerprint. The SQL does not read, backfill or copy production customer mappings, users, claim records, policies, credentials or Storage objects. All local containers were discarded.

### Exact reconstruction scope

- Original Firebase link table structure and force-enabled RLS; direct anon/authenticated table grants revoked.
- Canonical India phone validation, currently deployed Firebase profile resolver and customer scope helper, using explicitly qualified PostgreSQL objects.
- Firebase SELECT policies for `claims`, `claim_documents`, and `policy_documents`; claim document SELECT checks the parent claim and customer match.
- IT Super User-only RESTRICTIVE DELETE policies on `claim_documents`, `policy_documents` and `claim_document_verifications`.
- A second independent synthetic PostgreSQL semantics test previously passed under [run #47386825050](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47386825050), but that model is not these exact reconstructed functions.

**Not yet reconstructed:** remaining Firebase SELECT policies, identity-link validation triggers and later updates, other missing production functions and triggers, full production RLS policy corpus, Storage bucket parity and intended claim-staff scopes. The reconstructed policy expressions and function grants have not been proven byte-for-byte or behaviorally equivalent to production; SHA-256 source history verification is a separate audit-only control.

## Continuing negative tests

`scripts/security/vapt-disposable-firebase-negative-claims.sql` exercises the newly reconstructed functions under an isolated `authenticated` role with fabricated JWT claims. It checks:
- Unmapped but correctly-shaped Firebase UID must not resolve a customer.
- Invalid issuer or audience must not resolve a customer.
- Empty claims must not resolve a customer.
- Direct client SELECT on private `customer_firebase_identity_links` remains denied.

The test does **not** establish live JWT signature verification. Its run result must be checked separately; a committed file is not evidence it passed.

## Risk and deployment

**STAGING PARITY NO-GO remains in place.** This is intentionally a test overlay and must not be merged into the production migration history as if it were historical source. No production writes, auth changes, live bucket access or deployments occurred. PR #5551 remains draft pending review and production-equivalent synthetic authorization coverage.

## Confirmed denial regression results

[Full detached 606-file replay + six-policy overlay + negative-claims run #47389561652](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47389561652) **completed successfully**, including the `Reject unmapped and fabricated Firebase claims in isolated reconstruction` step and container cleanup.

The real reconstructed helper functions were executed under the disposable `authenticated` Postgres role using fabricated `request.jwt.claims`, with *zero* identity-link rows. All three denial classes passed (unmapped but correctly shaped UID, untrusted issuer/audience, empty claim map). The separate table-grant assertion confirmed no direct authenticated/anon SELECT privilege on the identity-link table.

**Security boundary:** These are local SQL helper tests, **not signed Firebase token validation**; PostgreSQL `request.jwt.claims` set directly by test SQL is not a JWT verifier. No positive authorized mapping test, multi-user live session test, or Storage signed-URL test has yet been completed against production-equivalent staging. Overall VAPT parity remains **NO-GO**.
