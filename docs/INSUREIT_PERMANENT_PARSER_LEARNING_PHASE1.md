# INSUREIT Permanent Parser Learning — Phase 1 (2 Dec 2026)

## Goal
Make verified extractor improvements reusable across future policy PDFs, without permitting an AI suggestion or unknown layout to silently book incorrect policies.

## Current delivered scope (review-only)
- A dependency-free matcher that recognizes approved insurer/product/layout signals.
- Exact version references for matching, and deterministic ambiguity handling.
- A candidate-rule constructor; **candidates never execute** until verified and approved.
- Regression coverage for known, candidate, retired, ambiguous and cross-insurer rules.
- No production wiring, database mutation, n8n publishing, new insurer enablement or booking writes.

Run: `node packages/policy-learning/policy-learning-registry.test.mjs`

## Next integration gates
1. Inspect current parser contracts and migrate representative known-good evidence into a versioned registry (avoid including personal identifiers or raw private PDFs).
2. Add immutable example fixture references, approvals, rule history, regression results and rollback state.
3. Wire a **shadow-only** reader into n8n/portal; compare outcomes against current deterministic parsers, never bypass field or source checks.
4. Introduce AI proposed extraction mappings with provenance and field-level verification; proposals default to `candidate`.
5. Promote only verified changes after regression on unrelated insurers, negative samples and historical documents, and a human approval for material changes.
6. Keep canonical booking, duplicate, issue-date, signature, identity and monetary validations unchanged.

## Existing blocked cases
- PIR-261201-8D0360 — parser passed 18/18; canonical booking review is a separate unresolved issue.
- PIR-261201-4A0A08 — disputed BH registration-date evidence; must not be inferred.
- PIR-261202-075015 — source/identity verification hold.
- PIR-261202-C18AE5 — Oriental Misc Class D Package unsupported; candidate learning must not count as supported until confirmed.

## Safety
No unverified auto-promotion, no unrestricted regex supplied by external models, no sensitive PDF text in logs, no changing past parsed evidence without explicit reparse semantics, no automatic retry of uncertain bookings. Rule selection does not itself imply successful extraction or booking.
