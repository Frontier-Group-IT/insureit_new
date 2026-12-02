# Running native learning SQL schema validation

This is a **draft**, intentionally located outside `supabase/migrations/` and **not applied** to the hosted project.

Run the static contract check:

`node infra/policy-learning/tests/native-learning-private-schema.security.test.mjs`

A dedicated GitHub Actions job now executes the draft against a **disposable PostgreSQL 16 service container**, with Supabase-like API roles and real SQL assertions from `infra/policy-learning/tests/native-learning-private-schema.postgres-smoke.sql`. It verifies:
- schema exists and does not grant API roles usage (PostgREST exposure still requires separate Supabase configuration checks);
- `has_schema_privilege('anon',...,'USAGE')`, `has_schema_privilege('authenticated',...,'USAGE')` and `has_schema_privilege('service_role',...,'USAGE')` are false;
- `pg_class.relrowsecurity` and `relforcerowsecurity` are true for all nine tables;
- zero browser-access policies and no private API table privileges;
- positive and negative inserts satisfy constraints, and the reviewer cannot approve their own proposal;
- approval/evidence records cannot be modified or deleted; activation requires a successful approved review;
- a direct PostgreSQL statement cannot approve a rule without distinct reviewer, correlated regression, two positive sources and one negative source; conflicting document fingerprints are rejected.

**Still pending:** trusted identity-attested server-only approval API, genuine PDF source attestation, Supabase-specific PostgREST/RLS tests, durable non-production environment tests, immutable event-chain integrity, production migration process and operational rollback.

**Security warning:** the SQL-level gates are implemented and tested on disposable PostgreSQL, but a server-only, least-privilege and identity-verified approval path is **not yet implemented**. This schema is not safe for production activation until Supabase-specific roles, source verification and application permissions are also tested. The presence of a draft SQL file is not a migration, deployment or evidence of RLS security in a running database.

Source of truth and exact next steps: `docs/INSUREIT_PERMANENT_PARSER_LEARNING_HANDOFF.md`.

## Dedicated native-PDF reviewer permission (development draft)

The ninth private table, `policy_learning_private.review_authorizations`, separates native-rule approvals from ordinary Operations staff access. Its table grants and RLS remain restricted; the PostgreSQL approval trigger checks the private grant for every decision, including rejection of absent, inactive, or revoked reviewers. The trusted identity adapter in `packages/policy-learning/policy-learning-review-identity.mjs` requires independent verified server authentication plus the private grant lookup and ignores role/approval assertions supplied with a request.

**Still required:** a protected grant administration and audit process, a least-privilege database runtime role, connection to Operations token verification, and non-production Supabase-specific tests before any route becomes available. No approval permission has been assigned to any real staff account.
