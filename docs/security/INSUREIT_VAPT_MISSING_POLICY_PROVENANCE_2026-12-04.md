# INSUREIT VAPT — production recorded migration provenance for missing RLS controls (2026-12-04)

**Status: source-traced, not yet replayed; authorization parity NO-GO.** This assessment used only read-only production catalog and migration-history queries; no production records, policies, Auth users, Storage objects or credentials were changed.

## Full Firebase customer SELECT policy family

All **13** production `firebase_customer_%` SELECT policy names were located in exactly three recorded migration statements:

| Production migration version | Recorded name | Policy identities whose names occur in its recorded SQL |
| --- | --- | --- |
| `20261009075121` | `customer_firebase_scoped_reads_phase4_20261009` | `firebase_customer_accounts_select`, `firebase_customer_claims_select`, `firebase_customer_memberships_select`, `firebase_customer_policies_select`, `firebase_customer_profile_select`, `firebase_customer_vehicles_select` |
| `20261009123110` | `customer_firebase_scoped_document_reads_phase6_20261009` | `firebase_customer_claim_documents_select`, `firebase_customer_onboarding_applications_select`, `firebase_customer_onboarding_documents_select` |
| `20261009123504` | `customer_firebase_dashboard_scoped_reads_phase8_20261009` | `firebase_customer_claim_financials_select`, `firebase_customer_claim_tasks_select`, `firebase_customer_external_policies_select`, `firebase_customer_policy_documents_select` |

Each of these production versions **lacks a matching versioned file under `supabase/migrations` on current `main`**.

The phase 6 recorded SQL was inspected read-only. It defines scoped claim document access requiring both a Firebase customer ownership helper and a claim whose customer matches the document customer, plus application/document policies requiring the approved Firebase profile and source `customer_app`. These are source assertions, **not evidence of successfully tested behavior**.

## IT Super User restrictive DELETE family

- `20260911075705` — `super_admin_full_non_delete_access` is the recorded origin of a dynamic creation loop for `staff_delete_reserved_for_it_super_user` policies. It also includes role-permission INSERT/UPDATE logic, so **it must not be blindly replayed into any environment containing actual operational records**.
- `20261007130000` — `internal_security_boundary_hardening` changes existing policies to a stronger IT Super User-only predicate. This exact **4,324-character** recorded SQL is **byte-for-byte text-identical** to `supabase/migrations/20261007130000_internal_security_boundary_hardening.sql`, verified through a read-only database text equality comparison.
- That hardening migration loops over `pg_policies` and alters *existing* policies. It does not recreate absent ones. As the `20260911075705` policy-creation migration is missing from the clean GitHub migration replay, the hardening loop cannot reproduce the production guards.
- The hardening migration also `UPDATE`s an existing `posp-documents` Storage bucket; it does not create that missing bucket. The original bucket creation remains to be traced.

### Possible direct customer DELETE behavior conflict

The current production restrictive policy on `claim_documents`, `policy_documents`, and `claim_document_verifications` requires a non-null `auth.uid()` and `current_app_role()='it_super_user'`. Because restrictive RLS policies are ANDed with applicable permissive policies, a regular authenticated customer will be denied direct RLS DELETE on these tables even where a permissive own-record-delete policy exists. This may be intentional (for example, if the app performs deletion through a separately authorized backend); it requires an application-path review, **not a blind change to production**.

## Additional recorded security objects

| Version | Recorded migration | Source artifact status |
| --- | --- | --- |
| `20261015061234` | `customer_firebase_session_exchange_limit_20261015_gate2` | No matching source migration file on main |
| `20261021044451` | `convert_secondary_it_super_users_to_it_users_20261021` | No matching source migration file on main |

These are relevant to missing isolated functions/triggers but may contain data-specific DML and require separate exact-statement review.

## Safe next step

1. Review each recovered production statement for schema-only content, operational DML, trusted role/JWT dependencies, service-role grants and sensitive literals.
2. Build a **disposable-test-only, checksum-pinned** historical prerequisite mechanism; no existing repo migration files should be renamed or silently edited, and production history must not be rewritten.
3. Replay prerequisites in chronological order *only* on a fresh synthetic local database, with explicit failures for unexpected collisions, definitions or changed hashes.
4. Repeat full 15-category fingerprints, identity and metadata differences; only then proceed with scoped synthetic two-customer/role authorization tests.
5. Do not merge this diagnostic PR as production-parity certification. Any later production/customer DELETE behavior change requires a separate independently reviewed change.

Reproduction: `scripts/security/vapt-critical-policy-migration-provenance.sql` can be run read-only against the connected production project; it outputs migration identity metadata only.
