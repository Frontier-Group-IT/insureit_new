# INSUREIT VAPT — Two approved synthetic Firebase customers (2026-12-04)

## Objective

Run **positive and negative customer authorization** checks against the reconstructed `public.customer_firebase_profile_id()` and `public.customer_firebase_can_read_customer(uuid)` helper functions, not just the earlier independent RLS model.

## Isolation and fixture plan

`scripts/security/vapt-disposable-firebase-two-approved-identities.sql` is invoked **after** the clean 606-file disposable Supabase reset, after unmodified baseline fingerprinting, and after the test-only six-policy overlay. It creates only synthetic Auth users, customer profiles, customers, and approved Firebase mapping rows inside an explicit PostgreSQL transaction. It ends with **ROLLBACK**, leaving no fixture data. Neither production accounts nor production credentials are read or reused. No production connection is established by the branch-restricted CI workflow.

### Required assertions

- Fabricated Firebase customer A claims (approved UID, phone, issuer and audience) resolve profile A and authorize customer A, never customer B.
- Fabricated Firebase customer B claims resolve profile B and authorize customer B, never customer A.
- A known approved UID with a mismatched verified phone number must not resolve or authorize customer access.
- Prior negative tests cover absent/unmapped links, wrong issuer/audience and empty claims, along with direct Auth/anon grants denial on the link table.

## Limitations

These SQL tests use `request.jwt.claims` injected by PostgreSQL `set_config`. They do **not** verify Firebase cryptographic signatures, Auth gateway session handling, browser or mobile login, or Storage signed URLs. The underlying PostgreSQL role is `authenticated` in an isolated Supabase test container; no live tokens or customer records are involved.

The overlay contains selected current production-derived function and RLS rules, **not every historical migration statement or all 252 production RLS policies**. A successful result only proves that the selected reconstructed helper supports two synthetic approved customers under those fabricated claims. It does not authorize merging the source-recovery logic into production migrations. Full production parity remains NO-GO.

The workflow run linked below must complete before declaring these new assertions passed:
https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47391014158
