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

## Added in follow-up: audited shadow engine and corpus gate

- `packages/policy-learning/policy-learning-shadow.mjs` validates versioned rule snapshots and compares rule-match status with the existing parser without changing or persisting its decision.
- `packages/policy-learning/approved-registry.json` is deliberately empty. There is **no trained or automatically active policy layout** in the new registry.
- `packages/policy-learning/policy-learning-corpus.mjs` evaluates synthetic/sanitized positive, negative and ambiguous examples. It produces only case IDs and match outcomes, never policy document text.
- The corpus promotion preflight is a prerequisite for **human review**, not an automatic rule approval. Real, private current-document tests, parser contract review and regression results are separate necessary gates.
- `.github/workflows/verify-policy-learning.yml` runs all dedicated tests on PR changes. Full website CI remains independently required.

### Important limitations

This is a reusable **foundation**, not production self-training. There is no PDF ingestion, learned-rule database, AI provider, feedback collection from real intake corrections, or portal/n8n integration in this PR. No actual outstanding policy is resolved by these files alone. A future integration must not use a layout match as a surrogate for field-level evidence, premium reconciliation, identity matching, or booking authorization.

### Integration sequence after CI

1. Capture a private, access-controlled corpus of actual PDF variations; publish only sanitized assertions to Git.
2. Inventory currently certified parser families and their negative tests; register safe copies as candidates before promoting any rule.
3. Develop a read-only adapter that can evaluate the real workflow output, with independent insurer/product identity corroboration from the PDF body.
4. Report shadow divergences and categorize extraction, adapter, queue, draft and canonical-booking failures separately.
5. Implement AI-assisted candidate suggestions and review workflow only after the above is measured. Do not let a model silently override an existing trusted parser.

## Integration checkpoint — current source contracts (2 December 2026)

Read-only inspection confirms the production-related insurer extraction contracts are split between:
- `apps/web-portal/lib/policy-intake-n8n-validation.ts` — remote response and source identity checks, validated `fields` array with `insurer_name` and `policy_product`.
- `apps/web-portal/lib/ai-policy-onboarding-eligibility.ts` — trained parser IDs, exact expected check counts and separate eligibility.
- `apps/web-portal/lib/ai-policy-onboarding-queue-server.ts` — extracted evidence versus queue state, distinct from booking.
- Existing local n8n workflow `0uGscm0WUegvxa6V` — **active** with a saved draft version different from its published version at inspection. No edits to it were made.

### Offline bridge adapter added

`packages/policy-learning/policy-learning-n8n-shadow-adapter.mjs` is a *standalone, unconnected* source-aware comparison adapter. Its caller must provide evidence that the CURRENT document and existing n8n validator have already passed. It requires a known parser ID, its exact expected check count, a parser version and document fingerprint, verified current-document status, a single insurer and product extracted field, and predefined layout marker IDs. It returns no PDF field values or private identifiers. Unknown, stale, unverified or contradictory input stays review-only.

The markers are **explicit enums**, not user-supplied arbitrary PDF text or unrestricted regex. They are placeholders for future certified layout signals, not evidence that a real policy layout has been certified. No live ingestion, learning model, Supabase schema or workflow modification is part of this PR.

Before connecting live: define a source-certified marker producer, verify published n8n contract and exact document SHA/canonical fingerprint semantics, test independently with private real PDFs, and compare actual current queue/draft/booking states. Do not use the adapter's `sourceVerified` flag as independent proof; its caller must establish this through existing trusted validation.

This is deliberately not a policy booking path. Four previously blocked intakes remain open until individually resolved by their actual failing stage.

## Failure-stage routing (read-only)

`packages/policy-learning/policy-learning-failure-stage.mjs` distinguishes:
- unsupported or untrained layouts → candidate parser training;
- held source/identity evidence → verify current source, not retrain blindly;
- n8n review → inspect extraction contract and discrepancy;
- verified extraction with canonical booking review → trace preflight, financial/master/identity checks, not parsing;
- verified extraction with no booking result → independently assess booking, never call this completed onboarding.

The stage classifier is tested against sanitized synthetic examples corresponding to the four reported failure categories, without embedding private policy documents. It is not connected to live queue updates or automatic retries. Its recommendations are diagnostic only, and exceptions stay held until the actual failing stage is corrected and canonical validation succeeds.

## Reusable field-label alias proposals (offline only)

`packages/policy-learning/policy-learning-field-alias.mjs` supports controlled correction memory for insurer/product-specific **field labels**. For example, a verified source label `Engine No.` may propose mapping to the canonical `vehicle_engine_number` key. The proposal retains no engine number, personal name, VIN, policy identifier or raw document content. Unsupported/unsafe labels are rejected.

Only approved aliases carrying regression references can be resolved, and conflicting target fields fail closed. Resolution returns `valueVerified:false` and `bookingAuthority:false`. It DOES NOT read the document, validate extracted values, map a financial bucket, or authorize policy registration. Any real auto-applied alias must first be integrated behind verified source-evidence and field-level tests.

## Live Magma example — why reusable rules matter (2 Dec 2026)

Read-only n8n execution 3772 (current queue still held) for intake PIR-261202-075015 used the Magma Private Car Package parser. Its two failed checks were `vehicle_registration_verified` and `vehicle_fuel_source_verified`, although other extracted fields were present. The registration is a **Delhi class-C, one-digit RTO** pattern, which INSUREIT's Tata AIG website validator already explicitly supports (DL9C-style). The Magma Code node currently accepts only a two-digit RTO pattern; therefore the same existing business format is incorrectly rejected in another insurer's parser.

The model is Maruti Baleno Sigma 1.2. Magma's model-fuel verifier currently certifies only Renault Triber RXE MT 999cc and Kia Seltos G1.5 iMT HTK Plus 1497cc Petrol families. The Baleno fuel must NOT be inferred from the make or model name alone. Printed fuel or independently certified model/variant/capacity evidence is required.

**New reusable candidate modules (not published):**
- `packages/policy-learning/policy-learning-registration-pattern.mjs`: privately scoped syntax recognition for standard and Delhi class-C single-digit registration, with BH date evidence left in review. Matching syntax alone never authorizes policy booking.
- `packages/policy-learning/policy-learning-model-fuel.mjs`: cross-insurer, exact make/model/capacity fuel evidence with independent-manufacturer-proof and negative-case requirements. Uncertified or conflicting variants remain held.

These modules prove that we can avoid repeating a narrow format fix in every insurer's code, but are **not wired into the Magma live n8n node**, and intake 075015 remains unresolved. Before publishing, inspect the CURRENT private PDF and independently verify the engine/chassis, source labels, fuel, registration and premium. Run two positive variants, negative non-Delhi one-digit plate cases, and full Magma + Tata regression tests. Only then update Magma's isolated draft and coordinate website acceptance; do not modify published workflow prematurely.

### Model generation safeguard added

The Magma source PDF describes a 2018 vehicle, while many publicly available Baleno brochures describe later generations. Thus a contemporary fuel specification is not enough to certify this specific vehicle. The reusable model/fuel resolver now requires **exact make, model, engine capacity and manufacturing-year range**, plus independent manufacturer evidence and at least two regression references; an explicit conflicting printed fuel blocks resolution. The currently observed Maruti Baleno remains a candidate, **not approved**.

Maruti's [official genuine-parts catalogue](https://www.marutisuzuki.com/genuine-parts/sitemap/baleno) distinguishes Sigma and separate CNG trim listings across year groups. That is useful discovery evidence but is not itself policy-specific fuel verification. For this 2018 policy, inspect the original current PDF plus a vehicle-specific authoritative source before supplying a certified fuel value; aftermarket fuel conversions and source contradictions must not be silently ignored.

## Real native parser result bridge and deduplicated correction backlog (next milestone)

The shared synthetic Magma document fixture was moved to `infra/n8n-local/tests/fixtures/magma-private-car-synthetic-fixture.mjs`, so source parser regression and learning tests reuse a single source rather than duplicate document samples.

- `packages/policy-learning/policy-learning-native-result.mjs` consumes the **actual return shape** of the isolated native Magma parser, requires exactly the insurer's 18 named boolean checks and recognizes registration versus independently certified fuel evidence failures. The result contains only permitted check names and candidate types, never PDF text, policyholder values, n8n warnings, registration numbers, VIN, customer identity or signed URLs.
- `packages/policy-learning/policy-learning-candidate-aggregate.mjs` deduplicates repeated diagnostic categories into a single reusable candidate type and lists affected parser families. The number of observations **cannot** be interpreted as independent PDFs or sufficient approval evidence: replays of the same policy may be duplicated.
- A passing native extraction check-set is still only an extraction outcome, **never** a canonical booking approval.
- These components run offline against existing synthetic fixture output. Neither module has a database connection, automatic rule promotion, booking writes, webhook, or production runtime call.

### Next source-certification gates
To make this live, a trusted current-PDF ingestion layer must verify original insurer identity, exact document fingerprint, per-field provenance and version-matched parser output **before** passing any normalized metadata to the learning service. A separate secured native-PDF rule store, human-reviewed rule promotion and tested n8n adapter integration will be required. A layout match or repeated failure category alone must not overwrite a working parser or resolve a held policy.

## Reusable training task deduplication and safe local diagnostic command

- `policy-learning-native-result.mjs` consumes the actual isolated Magma native-PDF parser's 18-boolean-check output. The exact names are independently allowlisted, so remote data cannot fabricate an unexpected check key. It produces only diagnostic categories and never emits full field values, policy IDs, VINs, OCR text or warning strings.
- `policy-learning-candidate-aggregate.mjs` merges repeated failure categories across reports into one candidate per issue type. The observation count is **not** evidence of distinct documents or sufficient training proof.
- `policy-learning-native-report.mjs` accepts a local JSON array via stdin and emits a privacy-restricted grouped report, with a 1 MB and 500-response limit, generic errors and no network or database writes.

Usage (on an authorized local machine with a private response file that is never committed):

`node packages/policy-learning/policy-learning-native-report.mjs < private-n8n-responses.json`

Only use **already trusted** n8n response objects. The script cannot independently verify a private PDF or its source fingerprint, and does not resolve booking eligibility. Never upload a raw policy PDF or live response to the Git repository.

Synthetic regression fixtures are shared between the isolated Magma parser and the new learning tests to avoid duplicated training examples. The dedicated CI verifies that the parser checker, candidate aggregation and CLI maintain the review-only/no-PII boundary.
