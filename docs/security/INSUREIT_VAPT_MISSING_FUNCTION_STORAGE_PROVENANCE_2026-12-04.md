# INSUREIT VAPT — production-only function and Storage dependency mapping (2026-12-04)

Read-only provenance search of 19 function identities present in production but absent from the checksum-pinned isolated migration replay. Results locate **name occurrences** in recorded Supabase migration SQL, not necessarily the statement that created the installed function.

## Production-only functions with recorded migration-name references (13 / 19)

| Function | Recorded source candidates (version; abbreviated name) |
|---|---|
| `can_access_intermediary` | `20261020182715` — IT user operational compatibility |
| `customer_canonical_indian_phone` | `20261009080425` — Firebase canonical phone binding |
| `customer_firebase_can_read_customer` | `20261009075121` (scoped reads), `20261009123110` (scoped documents), `20261009123504` (dashboard reads) |
| `customer_firebase_data_api_pre_request` | `20261009122037` (pre-request function), `20261009123304` (guarded activation) |
| `customer_firebase_phone_collision_counts` | `20261017111218` — review and phone conflict guard |
| `customer_firebase_profile_id` | `20261009073353` (profile resolver) and downstream Firebase 2026-10-09 patches |
| `customer_firebase_registration_preflight` | `20261012095459`, `20261012102902`, `20261012111923` |
| `customer_firebase_review_append_only` | `20261017111218` |
| `customer_firebase_review_insert_guard` | `20261017111218` |
| `customer_firebase_session_exchange_consume` | `20261015061234` |
| `guard_sole_it_super_user_role` | `20261021044451` |
| `partner_app_save_intake_draft_atomic` | `20261123090812` |
| `validate_customer_firebase_identity_link` | `20261009051414`, `20261009080425` |

## Production-only functions NOT found by exact-name search in recorded migration statements (6 / 19)

- `can_access_intermediary_application`
- `claim_ai_auto_booking_icici_precommit_v1`
- `rls_auto_enable`
- `sync_profile_manager_from_employee_change`
- `sync_profile_manager_from_employee_link`
- `sync_reports_when_manager_profile_linked`

The ICICI precommit function has a repository SQL source in `infra/sql/claim_ai_auto_booking_icici_precommit_v1.sql`, outside the migration directory; the other five origins remain unverified. A missing name in `statements` is **not proof that a production migration never created the function** (older history can be incomplete; some changes may be applied by external SQL).

## Storage dependency: private POSP bucket

Production `storage.buckets` metadata read-only:
- ID and name: `posp-documents`
- Public: **false**
- File size limit: **10,485,760 bytes (10 MiB)**
- Allowed MIME: `application/pdf`, `image/jpeg`, `image/png`

No Storage objects, paths, or contents were queried.

The version `20261007130000_internal_security_boundary_hardening.sql` present in the repo matches the production recorded statement **exactly**. It updates existing `posp-documents` metadata and drops legacy anonymous policies; it does **not create the bucket**. Do not assume the staging bucket is equivalent by adding an empty bucket with guessed policy or visibility settings.

## Root cause and next safe remediation step

The clean 605-file replay has proven its migration chain can run; it has **not proven production parity**. The lack of some recorded historical migrations and non-migration SQL execution paths explains several concrete differences. To close parity:

1. Review recovered historical SQL bodies for non-synthetic DML, secrets, role/claims dependencies, object ordering and migration versions.
2. Add only **checksum-pinned, reviewed, disposable-only** prerequisites (not a production history rewrite) and run them in the correct historical order.
3. Compare catalog fingerprints and function/ACL/policy identities again. A failing exact match remains a NO-GO.
4. Only after relevant RLS / function / Storage parity is verified, create synthetic users, claims and documents for negative cross-customer access tests.

This document neither certifies VAPT nor authorizes live changes.
