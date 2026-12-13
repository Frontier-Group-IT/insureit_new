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

## Verified extended test — actual `public.claims` RLS

[Disposable 606-file replay run #47394959994](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47394959994): the **two-approved-identity SQL step passed**, including actual `public.claims` SELECT row visibility for two separate, synthetic customer claims and the parent helper tests.

- Synthetic customer A sees synthetic claim A but **not** synthetic claim B.
- Synthetic customer B sees synthetic claim B but **not** synthetic claim A.
- Both approved Firebase identities resolve to their respective synthetic profiles/accounts; wrong verified phone remains denied.
- All Auth users, profiles, customers, vehicles, claims, and Firebase identity-link rows are created within `BEGIN`/`ROLLBACK`. No production rows or real tokens are used.

### Why initial real-table runs failed

The first real-`claims` fixture omitted the mandatory vehicle FK. That was corrected with two synthetic vehicles. The existing claims RLS policies also depend on table/function privileges missing from the baseline migration replay, even though **production read-only grant metadata confirms** them:

- SELECT on the relevant `profiles`, `customers`, `customer_memberships`, `claims`, `claim_documents`, `policy_documents`, `vehicles`, and `policies` tables.
- EXECUTE on both `public.can_access_customer` overloads and `public.is_claim_portal_user()`.

The tests reproduce only those confirmed rights **within the rollback-only fixture transaction** and run a fail-fast grant preflight before executing RLS checks. This deliberately does not change any existing migration file, persistent staging ACL or production privilege. It also means the pass **does not prove that the unmodified 606-file replay matches production grants**.

The original unmodified baseline remains `0/6` critical Firebase/IT Super User policies, and additional function, trigger, Storage bucket and policy differences remain. The overlay plus transaction grant scaffolding is a targeted security regression, **not full production parity or certified VAPT**.
