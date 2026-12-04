# INSUREIT VAPT — immutable historical statement recovery manifest (2026-12-04)

This is a **source-integrity recovery phase**, not a replay authorisation, restoration of production migration history, or VAPT certificate.

## Verification completed

Eight recorded production SQL statements from `supabase_migrations.schema_migrations.statements[1]` were fingerprinted with SHA-256 through a read-only SQL query. A second independent read-only hash-equality query confirmed **8/8 exact matches** against the pinned registry `scripts/security/recovered-production-security-migrations.sha256.json`.

| Production migration | Purpose | Handling before any executable replay |
|---|---|---|
| `20260911075705` | Original Super Admin permissions and restrictive DELETE-policy creation | **Requires isolation of role-permission DML** and review of dynamic policy creation |
| `20261009073353` | Firebase profile resolver | Audit SECURITY DEFINER, JWT checks, and function prerequisites |
| `20261009075121` | Firebase scoped SELECT policies | Audit policy predicates and dependency ordering |
| `20261009080425` | Firebase canonical phone check | Audit function and identity-link dependencies |
| `20261009123110` | Firebase claim/onboarding document SELECT policies | Audit claim-customer linkage and Firebase-helper dependencies |
| `20261009123504` | Firebase dashboard scope | Audit dependent table/function existence |
| `20261015061234` | Firebase session exchange limiting | Review any session or data-dependent operations |
| `20261021044451` | IT Super User role-conversion migration | **Contains production-account-specific conversion logic; do not replay blindly** |

No SQL bodies are included in the GitHub manifest. Digests are not proof of execution safety. The supplied SQL files must be kept in a *private local directory*, never checked in with customer records, keys, or hard-coded operational identity data.

## New offline integrity tool

`node scripts/security/audit-recovered-security-migrations.mjs scripts/security/recovered-production-security-migrations.sha256.json /private/verified-sql`

The private SQL directory must contain precisely the eight `VERSION_NAME.sql` files matching the manifest and its UTF-8 SHA-256 values. Unlisted, missing, duplicate, changed or non-UTF8 files fail closed. A success returns `integrityVerified:true`, **`executionAuthorized:false` and `eligibleForReplay:false`**.

This command never executes SQL, connects to a database, changes migration history or creates a Supabase project. Synthetic/isolated replay is a **separate** future task, after reviewed source content has been separated from any production DML. The code and unit tests intentionally prevent changing an audit-only source registry into execution approval.

## Known blockers

- Current disposable migration replay has known gaps compared with production: 60 production-only RLS policy identities, 19 production-only function identities, and one production-only Storage bucket before any source recovery.
- Several historical security changes were applied and recorded in production, but their versioned SQL files are missing from current GitHub migrations.
- The original Super Admin policy statement is mixed DDL/DML. A simple SQL-keyword search is insufficient to determine which statements are safe; manual content review and a dry-run in a completely disposable database are mandatory.
- The `posp-documents` bucket's creation provenance is not yet known. Its existence and published restrictions in production do not imply parity of an isolated bucket.
- **No cross-customer synthetic user isolation test has been run as production representative.**

## Safety policy

No writes to live Supabase, production role modifications, Auth account creation, data copying, production migration repair, or deployment. PR #5551 remains draft pending effective authorization parity.
