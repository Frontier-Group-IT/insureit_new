# INSUREIT VAPT — Object-by-object production/replay identity gaps (2026-12-04)

> **STAGING PARITY NO-GO.** These are read-only metadata differences, not verified vulnerabilities. Do not apply live migrations, copy live auth/data, or certify cross-customer access tests from the isolated replay.

## Evidence and method

- Production: connected INSUREIT Supabase project `ilzhsfqqjyppzzvfscmh`; PostgreSQL catalog reads only. No user records, policy bodies, document contents, credentials or predicate SQL exported.
- Isolated test: [successful complete replay + object hash inventory](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47379935147), job `145204987811`.
- Script: `scripts/security/supabase-object-hash-inventory.sql`; hashes are stable equality markers, **not** a security or cryptographic authentication mechanism.
- Scope: public policy identities (table and policy name), public function signatures, public trigger identities, Storage bucket IDs. Definition hashes are diagnostic hints only, not semantically normalized SQL equivalence.

## Object identity parity

| Category | Production | Isolated | Production-only identities | Isolated-only identities | Matching identities, differing definitions/metadata |
|---|---:|---:|---:|---:|---:|
| Public RLS policies | 252 | 197 | 60 | 5 | 0 |
| Public functions | 513 | 496 | 19 | 2 | 184 |
| Storage buckets | 10 | 9 | 1 | 0 | 1 |
| Public triggers | 179 | 171 | 8 | 0 | 0 |

Policy count delta of -55 = 60 missing on the isolated side minus five isolated-only policies. **Do not** interpret the missing policies as missing from production.

## Missing production policy identities — impact

Missing-from-isolated counts by naming convention:
- IT Super User delete restriction policies: **34**
- Firebase customer authorization policies: **13**
- Intermediary/other ownership policies: **10**
- Other policy identities: **3**

Top affected public tables (production-only policy identity counts):
- `claim_documents`: 2
- `claim_financials`: 2
- `claim_tasks`: 2
- `customer_memberships`: 2
- `customer_onboarding_applications`: 2
- `customer_onboarding_documents`: 2
- `external_policies`: 2
- `insurance_companies`: 2
- `intermediaries`: 2
- `intermediary_commission_ledger`: 2
- `intermediary_customer_links`: 2
- `intermediary_documents`: 2
- `intermediary_onboarding_applications`: 2
- `intermediary_onboarding_contacts`: 2
- `intermediary_onboarding_documents`: 2
- `intermediary_referrals`: 2
- `intermediary_training_exam_assignments`: 2
- `policies`: 2
- `policy_documents`: 2
- `posp_misp_onboarding_profiles`: 2
- `vehicles`: 2
- `banks`: 1
- `claim_document_verifications`: 1
- `claims`: 1
- `customer_contacts`: 1
- `customer_documents`: 1
- `customer_onboarding_contacts`: 1
- `customer_relationships`: 1
- `customers`: 1
- `garages`: 1
- `insurance_company_aliases`: 1
- `life_health_policy_details`: 1
- `non_motor_policy_details`: 1
- `notifications`: 1
- `posp_misp_import_batches`: 1
- `posp_misp_import_row_documents`: 1
- `posp_misp_import_rows`: 1
- `profiles`: 1
- `surveyors`: 1

Policy predicate/USING/WITH CHECK bodies were deliberately not collected here; further read-only comparison is required to understand effective permissions.

## Production functions absent from isolated replay (names and signatures only)

- `customer_firebase_review_insert_guard()`
- `customer_firebase_session_exchange_consume(p_firebase_uid text, p_auth_time bigint, p_interval_seconds integer)`
- `customer_firebase_can_read_customer(p_customer_id uuid)`
- `partner_app_save_intake_draft_atomic(p_intake_id uuid, p_reviewer_id uuid, p_expected_revision integer, p_draft jsonb)`
- `can_access_intermediary(target_intermediary_id uuid)`
- `customer_firebase_review_append_only()`
- `customer_firebase_phone_collision_counts(p_customer_id uuid)`
- `sync_profile_manager_from_employee_link()`
- `validate_customer_firebase_identity_link()`
- `can_access_intermediary_application(target_application_id uuid)`
- `customer_firebase_data_api_pre_request()`
- `guard_sole_it_super_user_role()`
- `customer_canonical_indian_phone(p_phone text)`
- `customer_firebase_profile_id()`
- `sync_profile_manager_from_employee_change()`
- `customer_firebase_registration_preflight(p_phone text, p_identity_hash text, p_phone_hash text)`
- `rls_auto_enable()`
- `sync_reports_when_manager_profile_linked()`
- `claim_ai_auto_booking_icici_precommit_v1(p_operator_profile_id uuid, p_limit integer)`

Notable families: Firebase customer session/identity/phone handling, intermediary access functions, partner intake draft save, role/manager synchronization, and claim precommit. Some objects may be post-migration deploy changes or Supabase-environment differences. Do not invent matching migration history.

## Production triggers absent from isolated replay

- `policies / trg_sync_policy_customer_intermediary_assignment`
- `employees / sync_profile_manager_from_employee_change_trigger`
- `profiles / guard_sole_it_super_user_role`
- `customer_firebase_identity_links / validate_customer_firebase_identity_link_trigger`
- `customer_firebase_enrollment_reviews / trg_customer_firebase_reviews_immutable`
- `profiles / sync_reports_when_manager_profile_linked_trigger`
- `customer_firebase_enrollment_reviews / trg_customer_firebase_review_insert_guard`
- `profiles / sync_profile_manager_from_employee_link_trigger`

These include a sole-IT-Super-User role guard and Firebase identity immutability checks, so their absence in the isolated environment affects representativeness of role/identity security tests.

## Storage

Production-only bucket: `posp-documents`.
One shared bucket also differs in bucket metadata; compare visibility, MIME restrictions, and file-size settings **without accessing Storage objects**.

## Required gates

1. Compare exactly which migration or controlled deploy introduced production-only objects and which isolated-only objects differ, using hashes and source history, not guesses.
2. Classify the 184 function definition/ACL mismatches; some may reflect textual rather than semantic drift, but never ignore privileged function and search_path differences.
3. Establish authorization-relevant parity (especially claim-doc policies and Storage), then run **synthetic users and synthetic documents only** with negative cross-customer tests.
4. Keep the branch draft/unmerged until reviewer confirms what can be retained as safe diagnostic CI. No production writes, no paid staging project.
