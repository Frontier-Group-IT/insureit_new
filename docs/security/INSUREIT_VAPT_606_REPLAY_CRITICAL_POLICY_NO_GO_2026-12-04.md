# INSUREIT VAPT — latest disposable 606 migration replay authorization checkpoint (2026-12-04)

## Verified CI run

[SHA-pinned disposable full replay #47385543995](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47385543995) **completed successfully**. It applied the full current **606-file** corpus using the previously reviewed, SHA-pinned three test-only version remaps and two exact data-only incident-block omissions, then performed a clean local database reset, captured the 15-category catalog fingerprint, produced hashed object identities, and discarded the local Supabase containers.

The new read-only checkpoint executed against this isolated database reported:

`LOCAL_CRITICAL_POLICY_IDENTITIES_PRESENT=0/6`

The workflow emitted a GitHub warning:

`STAGING PARITY NO-GO: isolated replay lacks required production Firebase / restrictive DELETE RLS identities (0/6). No security equivalence claim.`

The six required identities were previously confirmed present in production (RLS enabled, role `authenticated`, matching command and restrictive/permissive mode) through read-only catalog queries.

**Interpretation:** the migration replay is healthy, but production authorization equivalence is **not established**. CI workflow success means migration/replay-checkpoint execution succeeded; it does **not** mean RLS parity or synthetic-user authorization tests passed.

## Source recovery

- Eight production recorded statement hashes are pinned under `scripts/security/recovered-production-security-migrations.sha256.json`.
- The eight SHA-256 values were independently rechecked against read-only production `schema_migrations.statements[1]`; all **8/8 matched**.
- `audit-recovered-security-migrations.mjs` strictly validates privately supplied recovered SQL files; it never executes SQL or enables replay. Unlisted entries and filesystem symlinks are rejected before reading source content.
- Offline regression CI for source tampering, unlisted SQL, manifest approval escalation, and policy metadata negative cases passed: [run #47385904482](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47385904482).

## Remaining gates

1. Recover and review exact historical SQL from the recorded, verified production migration statements into a private location; isolate production DML and any data-specific identities.
2. Create an **independently reviewed, disposable-only** ordered prerequisite replay mechanism. Import verified SQL only after reviewing execution safety, dependencies, object identity collisions and chronological ordering.
3. Repeat catalog and critical policy parity checks. Continue fail-closed until all relevant definitions and grants match; restoring policy *names* alone is insufficient.
4. Run two-customer synthetic document, claim, Storage URL, and privileged-delete negative tests only after authorization-relevant parity has been established.

No production SQL has been executed, no migration history has been modified, and no claims about production authorization test outcomes have been made.
