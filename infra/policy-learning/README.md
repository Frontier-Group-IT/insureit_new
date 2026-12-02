# Running native learning SQL schema validation

This is a **draft**, intentionally located outside `supabase/migrations/` and **not applied** to the hosted project.

Run the static contract check:

`node infra/policy-learning/tests/native-learning-private-schema.security.test.mjs`

Before converting to an executable migration, reproduce the same source on an isolated disposable Postgres/Supabase database and verify:
- schema exists and is not exposed in PostgREST;
- `has_schema_privilege('anon',...,'USAGE')`, `has_schema_privilege('authenticated',...,'USAGE')` and `has_schema_privilege('service_role',...,'USAGE')` are false;
- `pg_class.relrowsecurity` and `relforcerowsecurity` are true for all eight tables;
- zero policies and zero role grants on all private tables;
- positive and negative inserts satisfy constraints, and the reviewer cannot approve their own proposal;
- approvals are append-only, immutable and transactional, with a separate secure service-only API tested against unauthorized actors.

**Security warning:** the last two approval transaction guarantees are **not yet implemented** by the draft. This schema is not safe for production activation until DB-level immutability and privilege-separated service procedures are built and tested. The presence of a draft SQL file is not a migration, deployment or evidence of RLS security in a running database.

Source of truth and exact next steps: `docs/INSUREIT_PERMANENT_PARSER_LEARNING_HANDOFF.md`.
