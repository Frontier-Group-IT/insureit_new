# INSUREIT Native PDF Learning Registry — Storage, Approval and Security Contract

**State:** design specification and offline approval preflight. **NOT a production migration or deployed storage.**  
**Related code:** `packages/policy-learning/policy-learning-evidence-gate.mjs` and `docs/INSUREIT_PERMANENT_PARSER_LEARNING_HANDOFF.md`.  
**Date:** 2026-12-02.

## Why a separate store

The legacy `policy_ocr_training_*` and `policy_ocr_benchmark_*` tables are used for an earlier OCR system. Their verified evidence can inform comparisons, but must not automatically grant authority to an n8n **native-PDF** rule. The approved native registry in Git is currently empty. A new private store must preserve candidate suggestions and immutable approval history without exposing source documents.

## Proposed relational model (not yet applied)

Implement in a **non-exposed private schema**, e.g. `policy_learning_private`, with RLS enabled as additional defense in depth.

1. `rule_families`: immutable family key; normalized insurer and product; approved scope and parser contract version; owner team; creation metadata. Family is never a customer's policy, engine, registration or VIN.
2. `rule_versions`: family + strictly increasing integer version; state `candidate|under_review|approved|retired|rejected`; sanitized rule signals from a bounded allowlist; immutable content hash; provenance type and creation time. Never `UPDATE` rule payload in place after submission; new revision instead. Unique `(family_id, version)`.
3. `evidence_cases`: private references to authorized **current PDFs**, SHA-256 fingerprint, source-document version, native parser version, verifier identity/time and case role. **No full PDF text, insured name, registration, policy number, VIN, customer phone or signed URL in this table.** Link sensitive originals via separately authorized encrypted storage; do not expose direct document paths in API.
4. `rule_case_links`: join rule version and evidence case with `positive|negative|blind_holdout`. Holdouts remain logically sealed and not queryable by candidate generation. Enforce distinct source-document identity for independent positive examples; repeated execution of the same PDF is not independent evidence.
5. `regression_runs`: tested immutable version hash + exact parser/validator commit IDs; overall pass/fail; separate canonical-field, premium, issue-date, identity, cross-insurer and holdout verdicts; sanitized counts and signatures. Do not store raw extracted fields.
6. `review_decisions`: append-only decision events with authenticated reviewer, decision, reason category, evidence snapshot hash, rule version, timestamp, prior rule revision. **Proposer and approver must be different authorized principals**; server must verify identity, not accept client-supplied reviewer IDs.
7. `activation_events`: append-only `shadow_enabled|approved_for_extraction|paused|retired|rolled_back` and effective rule version, feature-flag scope and deployment commit; no direct booking authority. Only a specifically permissioned release process can activate.
8. `shadow_aggregates`: time-bucketed counters by insurer/product/parser family, rule version and failure category. Avoid policy identifiers and raw diagnostic text. Keep the data subject to retention policies.

## SQL constraints and authorization

- Use foreign keys, unique family/version and case-fingerprint constraints, `CHECK` for states, source status, role and allowed signal schema. Apply immutable/audit constraints in **database**, not only JavaScript.
- Private schema **not configured as Supabase Data API exposed schema**. `REVOKE ALL` on schema/tables from `PUBLIC`, `anon`, `authenticated` unless a separately audited narrowly scoped read endpoint is deliberately created. Enable RLS on all new tables regardless.
- No frontend writes directly to private rule tables, no service-role key in a browser, no model-generated `SQL` or unrestricted regex executed by Postgres or n8n.
- Authenticated operator API: server validates `auth.uid()` and proper server-side role membership (not user-editable JWT metadata), then uses minimal privileged server-only write transaction.
- Prefer invoker-based server functions. Avoid publicly exposed `SECURITY DEFINER` functions; if unavoidable, isolate them in private schemas, strictly validate auth and explicitly revoke default function execute permissions.
- Approval transaction must atomically verify candidate hash/unchanged revision, evidence diversity, full regression attestation, independent reviewer and holdout integrity; append a decision event and publish an *approved* version with optimistic concurrency protection. No auto-promotion based on occurrence count or model confidence.
- Retirement/reversion is an append-only activation event restoring the previously proven approved rule revision. Never silently rewrite the historical approval row.
- Preserve exact source document and parser version lineage. Require independent PDF body evidence, source fingerprint and page/label provenance in private secured records before rule activation.
- Add audit and privacy tests for RLS, `anon`/`authenticated` denial, unauthorized service functions, proposer-as-approver, tampered evidence, duplicate document fingerprints, cross-insurer collisions, stale revisions and rollback.

## Promotion requirements

`policy-learning-evidence-gate.mjs` is an **offline advisory preflight only**, not a trusted source-verifier. It currently requires:
- candidate status with exact insurer/product scope and **allowlisted** sanitized layout markers;
- >=2 independent source-attested **positive** training PDFs and >=1 independent **negative** PDF, each with unique fingerprint and metadata-only case ID;
- a different intended reviewer than proposer;
- successful cross-insurer, canonical-field, premium, issuance-date and identity regressions;
- sealed blind holdout;
- **no automatic approval, execution or booking**.

The live API must independently verify every attestation, hashes, requestedBy/reviewerId and source status rather than accepting submitted JSON as truth. Keep signed/PII evidence in private storage and restrict logging to approved audit metadata.

## Implementation milestones

1. Inventory existing private schema conventions, IAM/roles, audit tables and migration workflow. Check current Supabase docs and security advisors.
2. Implement migration against a disposable/test database and validate RLS + immutable approval event behavior. Do not test on production by changing schema.
3. Add server-only repository and explicit access-controlled API to read candidates and submit verified decisions, version-pin approved results.
4. Connect trusted current-PDF and n8n native source provenance. Add private real-PDF regression/holdout pipeline.
5. Shadow compare against authoritative existing parser. Only after signed-off acceptance, enable scoped approved extraction decisions with rollback switch.
6. Verify successful canonical onboarding independently. **A rule match never authorizes booking.**

## Blockers / explicit non-claims

No schema migration was applied by this specification. No live approval UI, database reviewer service or runtime registry reader exists yet. The synthetic regression evidence gate proves only fail-closed *input validation*, not independent PDF authenticity or secure approvals. No previously held policy was booked by this change.
