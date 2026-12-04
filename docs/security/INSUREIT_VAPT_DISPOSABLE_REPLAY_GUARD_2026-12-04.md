# INSUREIT VAPT — Disposable migration replay guard (2026-12-04)

This is a **test-only** replay-file preparation utility. It must never point at a live database, run migration SQL, edit `supabase/migrations`, or update `supabase_migrations.schema_migrations`.

## Current known blockers
- `202608210001_new_unregistered_vehicle_prefix.sql` and `202608210001_policy_ocr_training_labels.sql`
- `20260915143000_group_branch_access_hardening.sql` and `20260915143000_partner_activity_policy_event_timestamp.sql`
- `20260918134500_partner_associate_accounts.sql` and `20260918134500_partner_customer_activity.sql`

The three companion migrations are not recorded by their logical names in the production history checked on December 4. This is **not** evidence that the corresponding schema objects are absent: the OCR training table and both partner activity functions already exist. OCR has RLS enabled but no table-specific policies, which requires a separate permissions audit.

The preceding 603-file replay reportedly used three test-only version overrides and two exclusions of production-specific one-time repairs. **The exact overridden versions and excluded repair filenames have not yet been recovered from prior replay evidence. No manifest is approved or populated in this PR.**

## Manifest contract
Provide a private JSON manifest (never production credentials/data) with:
```json
{
  "environment": "disposable-ci-only",
  "overrides": [
    {"file":"202608210001_policy_ocr_training_labels.sql","sha256":"<actual SHA-256>","testVersion":"<reviewed unique version>","reviewed":true}
  ],
  "omissions": [
    {"file":"<exact verified production-only data repair>.sql","sha256":"<actual SHA-256>","category":"production-data-repair","reason":"<at least 20 characters explaining required production-only source rows>","reviewed":true}
  ]
}
```
The example is illustrative and cannot run with placeholder values. An executable manifest must contain the **exact reviewed bytes, versions and filenames**. The tool checks hashes and rejects unlisted duplicate versions. It copies SQL bytes without changing their content.

Example: `node scripts/security/prepare-disposable-migration-replay.mjs supabase/migrations /private/reviewed.json /tmp/insureit-vapt-migrations-new`

## No-go gates
Until exact history evidence is gathered, do **not** interpret a disposable replay as production schema parity or run claim cross-customer access testing against assumed-parity staging. This change adds neither live migration execution nor RLS/GRANT modifications. The next work items are reconcile exact exceptions, capture schema fingerprint, and seed synthetic identities in an isolated project. 
