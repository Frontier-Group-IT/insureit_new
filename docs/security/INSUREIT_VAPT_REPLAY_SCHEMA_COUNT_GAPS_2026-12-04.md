# INSUREIT VAPT — Isolated replay versus production catalog counts (2026-12-04)

## Evidence
- [Local SHA-pinned 605-file replay and isolated schema capture (successful)](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47378832796)
- Local fingerprint captured from PostgreSQL catalog after `supabase start` and `supabase db reset --no-seed`. Both replay and cleanup passed.
- Production read-only baseline from `scripts/security/supabase-schema-fingerprint.sql` executed against INSUREIT production on 2026-12-04, via connected Supabase project. No data rows or authentication secrets retrieved.
- Matching object counts do NOT prove matching fingerprints, RLS behavior or authorization.

## Count comparison

| Category | Production | Disposable local | Delta (local minus production) |
| --- | ---: | ---: | ---: |
| public_columns | 2868 | 2882 | +14 |
| public_constraints | 1266 | 1276 | +10 |
| public_default_acl | 6 | 6 | 0 |
| public_enum_values | 95 | 95 | 0 |
| public_function_effective_grants | 513 | 496 | -17 |
| public_functions | 513 | 496 | -17 |
| public_indexes | 711 | 715 | +4 |
| public_policies | 252 | 197 | -55 |
| public_table_effective_grants | 213 | 213 | 0 |
| public_tables | 213 | 213 | 0 |
| public_triggers | 179 | 171 | -8 |
| public_views | 4 | 4 | 0 |
| storage_buckets | 10 | 9 | -1 |
| storage_object_permissions | 1 | 1 | 0 |
| storage_object_policies | 37 | 37 | 0 |

## Interpretation
**STAGING PARITY NO-GO.** The disposable replay can reproduce the selected SQL path, but the resulting catalog differs materially from production. The missing 55 policies and 17 functions must be classified by object identity and actual definitions/grants before using this isolated database for production-representative cross-customer claim-document security tests. Storage bucket difference must also be investigated: equal storage-policy counts do not imply equal bucket configuration. Do not assume every difference is a missing repository migration or silently backfill from production.

Previously observed production document metadata: `claim_documents` RLS enabled, 16 policies, SELECT table grants for anon and authenticated roles. Those grants alone do not bypass RLS or prove exposure. `policy_ocr_training_labels` RLS enabled, no table-specific policies and no anon/authenticated SELECT table grant.

## Next safe diagnostic actions
1. Produce a **name-and-policy-metadata-only** inventory from isolated catalog, with no policy bodies or tenant data in public logs. Privately compare against production equivalents.
2. Classify each mismatch as expected Supabase-local default drift, unapplied/recorded migration, one-off production customization, or current source evolution. Do not auto-repair production migration history.
3. Use *synthetic-only* users and data to test authorization after the relevant objects match or justified differences are documented. Retain fail-closed NO-GO for unknown discrepancies.

## Safety
No production writes, auth changes, RLS edits, schema migration execution on production, or billable staging creation. PR should remain draft/unmerged until diagnostic scope is reviewed.
