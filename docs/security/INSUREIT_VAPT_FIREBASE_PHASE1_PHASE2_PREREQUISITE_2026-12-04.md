# INSUREIT VAPT — Firebase identity-link historical prerequisite root cause (2026-12-04)

## Confirmed historical production SQL sources (catalog read-only)

The original Firebase identity-link prerequisite is **earlier than** the previously pinned customer-select policies. These production recorded statements have been inspected in full; both hashes were pinned to `scripts/security/recovered-production-security-migrations.sha256.json` with `reviewedForExecution:false`.

| Version | Recorded migration | SHA-256 | Source characteristics |
| --- | --- | --- | --- |
| `20261008133756` | `customer_firebase_identity_links_phase1_20261008` | `055b11f74bbd97fa95e4ff84b52ac5da4fa7b37752a608b647aaf01ea6da816c` | Creates `public.customer_firebase_identity_links` with FK to profiles, unique approved Firebase identities, E.164 phone constraint, enabled+forced RLS, and revokes all grants from PUBLIC/anon/authenticated |
| `20261009051414` | `customer_firebase_binding_guard_phase2_20261009` | `e63c9cd439fa83126f36487d442da046bb4302884dd00bc8fa63589b9d071a8e` | Defines SECURITY DEFINER identity-link validation trigger (empty search_path), revokes function execution from public/client roles and adds a before INSERT/UPDATE trigger |

The recorded text of these two statements consists of schema DDL and trigger function code with no explicit INSERT/UPDATE/DELETE of tenant rows. The second historical trigger function was later updated by `20261009080425`, which changes phone canonicalization and profile eligibility. Simply replaying the phase 2 function without the later replacement would NOT reproduce the final production behavior.

**Both migration versions are absent from the current repository's `supabase/migrations/` directory**. Their creation prerequisites and final deployed definitions must be checked before execution on a disposable test database.

## Dependency order relevant to the isolated replay

`20261008133756` identity table → `20261009051414` trigger guard → `20261009073353` profile resolver → `20261009075121` customer scope policy/helper → `20261009080425` canonical phone resolver/guard replacement → `20261009123110` claim-document policies → `20261009123504` policy-document/claim-related policies.

All original historical source hashes remain audit-only. The local 606-file replay still lacks six required production policy identities unless further evidence proves otherwise.

## New objective prerequisite test

`scripts/security/vapt-firebase-prerequisite-readonly.sql` performs catalog-only existence checks of 13 critical functions/tables. It is run directly against production and against the disconnected isolated database during CI. Production returned **13/13 present**. Any absent isolated relation/function is an independent blocker before historical policy creation.

Do not import production Firebase identity mappings or real users to fill the gap. Follow-on tests must use synthetic profiles/identities in a disposable database and verify both authorized and unauthorized JWT/identity mapping behavior.

No live schema, permission, Auth or customer-data mutations were performed.
