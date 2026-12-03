# INSUREIT Permanent Parser Learning — Agent Handoff and Continuation

**Updated:** 2026-12-02 Asia/Kolkata  
**Repo:** `Frontier-Group-IT/insureit_new`  
**Branch:** `feat/policy-learning-registry-phase1-20261202`  
**Draft PR:** https://github.com/Frontier-Group-IT/insureit_new/pull/5430  
**Verified head when starting handoff:** `b896eab7399e23b5ac5a03e875e3d7ac30dfe175` (check newer HEAD/CI before work).  
**Authorization:** User approved continued implementation of the full architecture without repeated trivial confirmations. Continue through meaningful coding, tests and documented milestones in each session. Do not claim to work after a response ends or describe a feature as live without independent verification.

## Objective — approved business vision

Build a **permanently improving insurer-aware native PDF policy parser**. A source-verified correction to a PDF layout, label, registration format, fuel/model, date or premium treatment should become reusable across subsequent genuinely equivalent documents instead of another one-off insurer edit. Distinct insurers/products still require corroborated source evidence.

Target loop: (1) independently verify the current PDF/insurer/product, document fingerprint, exact parser version and source fields; (2) match the approved learned registry; (3) generate safe **candidate-only** corrections for unknown variations; (4) run private positive/negative/cross-insurer/historical and blind-holdout regressions; (5) obtain appropriate reviewer approval with version/audit/rollback; (6) shadow compare against current parser before any controlled activation; (7) independently check canonical booking source/date/identity/OD/TP/CPA/GST/duplicates/transaction idempotency; (8) preserve verified lessons and feedback. No model-generated executable regex, raw confidential PDF text in Git, self-authorized approval or automatic uncertain booking.

**First real acceptance test:** correct one previously unsupported variation from current privately verified PDFs; an unseen same-family PDF succeeds with the persisted approved lesson **without editing the bespoke insurer parser**; unaffected layouts remain green, with demonstrated rollback.

## Actual status at handoff creation

PR #5430 was **draft/open/unmerged/undeployed**, 38 changed files and both GitHub workflows **passed** at `b896eab7399e23b5ac5a03e875e3d7ac30dfe175`. Check latest state because commits may advance after this timestamp.

### Implemented + tested in development, not live

- `packages/policy-learning/policy-learning-registry.mjs`: versioned approved matcher, candidate/retired isolation, ambiguity review.
- `policy-learning-shadow.mjs`, `approved-registry.json`: audited, write-disabled shadow comparison. **Approved production rules file is deliberately empty.**
- `policy-learning-corpus.mjs`: synthetic/sanitized positive/negative and ambiguity regressions for promotion preflight.
- `policy-learning-n8n-shadow-adapter.mjs`: offline adapter requiring caller attestation of current verified n8n source; **not yet connected to PDF or live queue**.
- `policy-learning-native-result.mjs`: recognizes the exact 18 named Magma parser checks, reports safe failure categories, no customer/vehicle/policy values.
- `policy-learning-candidate-aggregate.mjs`, `policy-learning-native-report.mjs`: deduplicate recurring diagnostic types and a local stdin-only privacy-safe batch report; no DB/webhook/booking writes.
- `policy-learning-failure-stage.mjs`: distinguish source/identity, unsupported layout, extraction-review and canonical-booking failure.
- `policy-learning-field-alias.mjs`: tested insurer/product-specific label variants, not values.
- `policy-learning-registration-pattern.mjs`: standard + Delhi class-C one-digit private-car plate shape, BH held for separate verified year evidence.
- `policy-learning-model-fuel.mjs`: exact make/model/engine-cc/manufacturing-year certification with conflicting fuel held.
- `policy-learning-legacy-benchmark.mjs`, `policy-learning-legacy-report.mjs`, `legacy-metadata-query.sql`: metadata-only read bridge to historic OCR truth; blind holdouts never train or authorize new native rules.
- `infra/n8n-local/extensions/magma-private-car-package-source-candidate.js`: **isolated, un-published candidate** accepts Delhi one-digit class-C format with positive/negative regression and unchanged premium/fuel checks. Current active/saved local n8n workflow was **not** edited.
- `learning-backlog.json` holds non-active Oriental/BH/Magma source and booking lessons. `.github/workflows/verify-policy-learning.yml` plus full Web Portal CI cover test safety.

Review `docs/INSUREIT_PERMANENT_PARSER_LEARNING_PHASE1.md`, `docs/INSUREIT_LEGACY_OCR_EVIDENCE_BRIDGE.md`, `.github/skills/insureit-n8n-policy-extractor-training/references/acceptance-gates.md` and current PR before modifying code.

### Not yet implemented

No production Supabase native rule tables or secure approvals/history, no trusted real-PDF private evidence mapping, no AI candidate agent, no actual holdout/field-level native regression service, no live n8n/portal shadow integration, no auto-applied approved extraction rules, no automatic feedback/reparse closure, no Operations rule UI/rollback, no feature rollout or resolved canonical bookings. This is still a tested **foundation**. Do not mistake synthetic tests for actual PDF onboarding.

## Relevant live architecture

- `apps/web-portal/lib/policy-intake-n8n-validation.ts`: insurer-specific original n8n source contract.
- `apps/web-portal/lib/ai-policy-onboarding-eligibility.ts`: certified parser identities and exact check counts (13, 16, 17, 18, 20); extraction is not booking.
- `apps/web-portal/lib/policy-intake-semi-auto-n8n.ts`: current signed PDF preview/reparse and review logic.
- `apps/web-portal/lib/ai-policy-onboarding-queue-server.ts`: queue status and evidence.
- `apps/web-portal/lib/ai-policy-auto-booking-server.ts`: independent transaction-safe canonical conversion.
- Local n8n workflow ID `0uGscm0WUegvxa6V`, name `INSUREIT - ICICI 3005 Policy Intake OCR - LOCAL READ ONLY TEST`; compare latest draft/published versions before any change. Read n8n preferences first.
- Supabase project `ilzhsfqqjyppzzvfscmh` (production; do not mutate casually), current OCR training tables `policy_ocr_training_samples`, `policy_ocr_training_feedback`, `policy_ocr_training_candidates`, `policy_ocr_training_change_proposals`, `policy_ocr_benchmark_items`, `policy_ocr_benchmark_runs`. **Do not repurpose as newly approved native-rule store without access/isolation design.**
- 2026-12-02 read-only legacy inventory: 973 OCR samples, 43 feedback rows, 19 candidates, 2 benchmark runs, **40 operator-verified items** = 20 training + **20 untouched blind holdout**. These records are NOT proof that the native n8n parser passes.

## Four user acceptance intakes — refresh live state

| Intake | Last verified issue | Appropriate next move |
|---|---|---|
| `PIR-261201-8D0360` | Tata AIG SAOD 18/18 extraction/queue verified, yet canonical booking held | investigate independent booking preflight/transaction; do not retrain parser. |
| `PIR-261201-4A0A08` | Tata AIG `tata_aig_not_fully_verified` + disputed 26 BH registration vs 2025 first registration | preserve hold; obtain source resolution, no fabricated date. |
| `PIR-261202-075015` | Magma two failed checks: Delhi one-digit class-C registration and vehicle fuel source | isolated plate candidate fixed; 2018 Maruti Baleno Sigma 1.2, 1197cc petrol manufacturer-family **research candidate**, not current vehicle-specific verification; do not auto-fill fuel. |
| `PIR-261202-C18AE5` | Oriental Misc Class D Package untrained | source-train with ≥2 distinct private original PDFs, negative GCCV/SAOD, issue-date/premium/identity reconciliation and independent holdout. |

No actual bookings for these four were verified. The current queue and n8n executions must be re-read, not inferred from this handoff.

## Non-negotiable safety and correctness

- Preserve already agreed **Tata AIG verified original embedded PDF-signature timestamp as final issuance date** when the appropriate specific verified-document rule applies; do not impose an arbitrary renewed trust-chain block. Respect existing printed-date precedence and insurer-specific logic elsewhere. No guessing dates from metadata/coverage start.
- Reparse the **current PDF** and replace stale parser-generated drafts only according to the approved overwrite semantics; don't combine evidence across document versions.
- Registration-only initials must follow existing new/unregistered logic. BH registration-year discrepancies require independently supported source review. Do not invent or complete plates.
- Canonical booking rechecks customer identity, ownership, duplicates, dates, financial splits and transaction status independently; no uncertain automatic retry.
- Source fingerprints, accurate per-field source provenance, version pinning, reviewer identity, RLS/minimum privilege, immutable audit/rollback; never expose admin/service-role secrets in browser.
- Candidates never auto-promote. Repeated observations are not independent PDFs. Private holdouts never train. Do not publish model-generated raw executable regex.
- Keep original PDFs/PII and n8n output out of Git and public logs; sanitized test fixtures only.
- User approval allows **development progression**; do not shortcut production safety, deployment review or verification.

## Approved remaining implementation sequence

1. **Native persistent rule registry + approval design**: versioned insurer/product/layout candidates, evidence references, reviewer separation, audit/rollback; implement in isolated, reviewable code or non-production DB; explicit RLS and least privilege; do not touch existing OCR business tables.
2. **Trusted real current-PDF source ingestion**: server-only verified document fingerprint and native n8n result mapping, safely store private evidence, fail closed on mismatches/stale copies.
3. **AI-assisted candidate generation**: analyze unknown layout differences using real source evidence, produce safe inspectable proposals only.
4. **Independent test/approval service**: two+ distinct real positive examples, negatives, unrelated insurer regression, reserved blind holdout, canonical field/monetary/date checks, reviewer audit, rollback.
5. **Read-only live shadow integration**: feature-flagged no-write measurements, latency/false positives/false negatives. Existing parser remains authoritative.
6. **Controlled activation and correction-feedback closure**: reviewed approved rules assist extraction only under verified source/strict existing checks; safe reparse/idempotent booking remains separate.
7. **Operations dashboard, real-intake acceptance, release**: candidate visibility/approval/rollback/coverage; verify all four cases by actual failing stage, full CI, controlled merge/deployment and live status.

### Immediate next agent actions

- Read PR #5430 and rerun check status, examine commits that may have landed since this file.
- Implement source-evidence/approval store contracts with tests; ideally security-reviewed native rule storage **without performing an unreviewed production schema write**.
- Build a private real-PDF evidence adapter, not another hardcoded insurer-specific patch; add negative regression. Progress through the sequence autonomously.
- After each significant commit: both dedicated learning and full Web Portal CI, fix failures and **update this handoff with actual new head/status**.
- No need to ask for fresh approval for minor coding/testing; ask only for true external dependency or material risky production decision.

**Tests:** `node packages/policy-learning/*.test.mjs` is illustrative (Node may not support this wildcard as intended): instead use the explicit test steps in `.github/workflows/verify-policy-learning.yml`. Also run `node infra/n8n-local/tests/magma-private-car-source-regression.mjs` and full Web Portal CI.

## Resume prompt for another agent

> Continue INSUREIT Permanent Policy Parser Learning development from `docs/INSUREIT_PERMANENT_PARSER_LEARNING_HANDOFF.md` on branch `feat/policy-learning-registry-phase1-20261202` and PR #5430. User approved implementing the whole system and prefers substantial work sessions without repeated instructions. Check latest GitHub commit, tests, live read-only evidence and this handoff; then IMPLEMENT the next missing phase, beginning with secure native rule registry / true PDF evidence / approval contracts, not merely another plan. Preserve the existing parsers, signed PDF issuance-date business rule, privacy and canonical booking safeguards. Run CI, update this same handoff, and report exact code, tests and production state. Never claim an intake was automatically onboarded when it was not.

**Maintenance:** Keep this file updated after every milestone, including date, latest PR head/CI, new approved rules, rollout switches, blockers and next actions. It must stand on its own if this conversation disappears.

## Implementation progress after creating this handoff — 2 Dec 2026

**Committed:** `packages/policy-learning/policy-learning-evidence-gate.mjs` and `.test.mjs`. This is an offline **advisory promotion preflight**, not authorization. It requires a scoped candidate with allowlisted layout markers, **two different source-attested positive PDF references and at least one distinct negative reference**, unique source-document SHA-256 fingerprints and case IDs, distinct proposer/reviewer IDs, successful cross-insurer/canonical-field/premium/issuance-date/identity checks and a sealed blind holdout. A pass still returns **`approved:false`, `autoPromote:false`, `bookingAllowed:false`**. The live future service must independently authenticate reviewers and actually validate current PDF bytes/provenance; this code does not.

**Committed:** `docs/INSUREIT_NATIVE_PDF_LEARNING_REGISTRY_SECURITY_DESIGN.md`. Specifies isolated private Supabase rule families/versions/case references, append-only decisions, activation/rollback history, RLS, least privilege and required migration/security tests. **No production migration, live rule activation, n8n publication or intake booking was performed.**

**Verification:** Dedicated learning CI passed following the new evidence-gate tests. Full Web Portal CI was still running at the time of this entry. The PR head now advances beyond the historic SHA at the top of this handoff; always fetch the current GitHub head and checks.

**Next missing implementation:** Secure isolated native-rule schema tested against disposable DB, then trusted private current-PDF and native-n8n provenance ingestion. No PDF attestation or model-generated metadata can authorize a rule without this.

### Additional development: current PDF byte-source binding — 2 Dec 2026

- **Committed:** `packages/policy-learning/policy-learning-source-binding.mjs` and `.test.mjs`, wired into dedicated CI.
- The helper computes SHA-256 from the **actual supplied PDF bytes**, checks a trusted current-document SHA-256, UUID, revision, a matching n8n `document_id`/parser ID/version and a correlated existing server-side validation attestation; mismatches fail closed.
- The result contains no original PDF bytes, source customer fields, policy identifiers or document hash, and always has `bookingAllowed:false` and `writeAllowed:false`.
- **Critical limitation:** it only establishes the correlation of bytes and reported metadata. It does **not** parse a real PDF, verify cryptographic signatures, authenticate a trusted service, produce certified layout markers, or authorize booking. Do not label this module as a live connected ingestion pipeline.
- Security design reference: `docs/INSUREIT_NATIVE_PDF_LEARNING_REGISTRY_SECURITY_DESIGN.md`.
- The latest head at this time follows the initial verified SHA; fetch PR #5430 current head and GitHub CI before continuing. Full integration and non-production DB migration testing remain outstanding.

## New milestone — persistent native rule schema draft with executable PostgreSQL security checks

**Date:** 2 December 2026. **Development-only; no production Supabase schema was changed.**

- Added `infra/policy-learning/native-learning-private-schema.draft.sql`, deliberately **outside** `supabase/migrations/`. It defines eight private-schema tables for versioned rules, verified document references, case links, regression runs, append-only reviewer decisions, activation events and shadow aggregate counters.
- The SQL denies schema/table/function privileges to `PUBLIC`, `anon`, `authenticated` and `service_role`, enables and forces RLS on each table, and creates **no browser-access policies or privileged API functions**.
- Added `SECURITY INVOKER` trigger guards against modifying approved/versioned records. Reviewer must differ from proposer; approval references the exact rule hash and successful cross-insurer/field/premium/date/identity/holdout regression; ≥2 distinct positive source PDFs and ≥1 negative PDF required; conflicting positive/negative document fingerprints rejected; activation requires an approved review.
- Added `infra/policy-learning/tests/native-learning-private-schema.security.test.mjs` for static safety checks, plus `infra/policy-learning/tests/native-learning-private-schema.postgres-smoke.sql` exercising actual approval, RLS, append-only and activation contracts against **disposable PostgreSQL 16** in dedicated GitHub Actions CI.
- An initial disposable PostgreSQL job passed after correcting a SQL dollar-quote syntax error. Subsequent tests also explicitly check contradictory source evidence and missing API grants; **check latest CI run before considering the current revision green**.
- No trusted service identity, real current-PDF evidence attestation, append-only external approval API, migration, live n8n integration, or booking activation has been implemented yet. A privileged database owner can still bypass some protections by changing schema; the future production service must follow least privilege and audit access.

**Immediate continuation:** monitor and fix the latest disposable Postgres and full portal CI; then implement a tested server-only source attestation/approval pathway connected to this isolated registry on a non-production database. Only after end-to-end tests should this draft be promoted to a formally generated migration.

**Never** claim this draft or a passing CI means the production database was modified.

## Milestone: trusted approval orchestration and exact regression source coverage — 2 Dec 2026

**Code committed (development only):**
- `packages/policy-learning/policy-learning-review-service.mjs` and its tests: server-side review orchestration *contract*, not a deployed HTTP route. Only three fields are accepted from a review request (`ruleVersionId`, `expectedContentSha256`, `reasonCode`). Reviewer identity and role must be resolved by a separately trusted, protected server identity provider; rule snapshot, verified original PDF case metadata and regressions must be loaded from a private repository. The caller cannot provide or override reviewer ID, evidence, test verdict or activation choice. It runs the existing independent native-evidence preflight and demands an **atomic SQL revalidation**; successful review returns `activated:false`, `bookingAllowed:false`.
- `policy-learning-evidence-gate.mjs` now accepts server-authenticated **UUID** reviewer/proposer identities to match the PostgreSQL design, while preserving fail-closed source restrictions.
- The eight-table private `infra/policy-learning/native-learning-private-schema.draft.sql` gained an explicit `regression_runs.passed_case_keys` array. The database approval trigger rejects a green regression if any linked positive/negative PDF case was omitted, if a sealed holdout was included, or if a case key appeared twice.
- `infra/policy-learning/tests/native-learning-private-schema.postgres-smoke.sql` now includes a negative case proving omission of a negative PDF blocks approval, even with every regression boolean true.

**CI verification:** At commit `2b43294474f1f046abe994f22d6c3e8cd346cef4`, dedicated `Verify policy learning registry` succeeded in both jobs: `Policy learning shadow safety tests` and actual disposable `PostgreSQL approval / private RLS checks`. Other commits or Web Portal jobs after this date must be rechecked before merge.

**What remains:** These are server-adapter *interfaces* and verified SQL gates, not an installed server route. No trusted authenticated repository implementation, non-production Supabase migration, original-PDF private store, real ingestion, active n8n rule evaluation, or production approval path has been deployed. Develop an actual server-only identity-aware DB adapter next, test transaction atomicity and RLS against an isolated environment; then add trusted PDF provenance, holdout and safe live shadow integration. Preserve the existing insurer parser, duplicate, issuance-date and canonical booking checks.

## Milestone — trusted review service and private PostgreSQL repository (2 Dec 2026)

**New development code committed in draft PR #5430 (no live runtime wiring):**
- `packages/policy-learning/policy-learning-review-service.mjs`: a server-only **review orchestration contract**. The request is restricted to `ruleVersionId`, expected rule hash and reason code. Actor identity/permissions are obtained via a trusted identity resolver; candidate, evidence and regression are loaded from a protected repository, not browser/model claims. The existing source-evidence preflight enforces distinct reviewer/author, distinct verified PDFs, negative fixtures, issuer-specific regressions and protected holdout. A successful approval explicitly does **not** activate a rule or allow booking.
- `packages/policy-learning/policy-learning-review-postgres.mjs`: a private-pool PostgreSQL adapter implementing the above repository interface with parameterized queries and a **SERIALIZABLE** transaction. It locks the immutable rule revision, confirms its hash/state and inserts an approval event subject to the existing database triggers. On errors/conflicts it rolls back; it never writes activation events or canonical policy bookings. This adapter is **not** connected to an HTTP route, environment secret, production database or n8n.
- `packages/policy-learning/policy-learning-evidence-gate.mjs` supports actual UUID actor IDs used by the database.
- `infra/policy-learning/native-learning-private-schema.draft.sql` now records `regression_runs.passed_case_keys`, and the SQL approval trigger requires coverage of *all* linked positive/negative evidence cases, prohibits duplicates, and ensures blind-holdout examples are excluded from the training run. Passing booleans alone are insufficient.
- `infra/policy-learning/tests/native-learning-private-schema.postgres-smoke.sql` verifies the above using an intentionally incomplete passing regression.

**Verified test checkpoint:** GitHub Actions `Verify policy learning registry` run **46852116388** passed both the offline safety-test job (including real adapter calls with a fake private pool and rollback cases) and the **disposable PostgreSQL** security/approval job at commit `07045a984c6d8474090a999475111990f0f13d0b`. Always check current HEAD and newer runs.

**Remaining practical implementation:** authenticated server route and actual protected identity resolver; private, independently original-PDF-verified evidence ingestion; source provenance and audit; proper least-privilege database service configuration and non-production Supabase migration tests; read-only live shadow integration, private real-PDF holdout evaluations, explicit release activation and rollback. Do not infer that any previously blocked live intake has been booked.

**Important:** Even though the repository adapter uses a serializable transaction, the route must never pass client-selected reviewer identities or unverified evidence into it. The database trigger is a second-line safeguard, not a replacement for authenticating the reviewer or verifying the actual current PDF.

## Current development milestone — dedicated private reviewer authorization (2 Dec 2026)

**Changes made to draft PR #5430 (development and disposable DB only):**
- `infra/policy-learning/native-learning-private-schema.draft.sql`: a ninth private forced-RLS table, `policy_learning_private.review_authorizations`, containing separately granted active/revoked approval permission. The review trigger now rejects unlisted, inactive or revoked reviewers; self-review remains forbidden and is checked first. Broad Operations roles and user-modifiable JWT claims do **not** grant approval. No browser/API role has table or function privileges.
- `infra/policy-learning/tests/native-learning-private-schema.postgres-smoke.sql`: disposable PostgreSQL negative cases for absent/revoked grants and existing positive approval. No real production grants were issued.
- `packages/policy-learning/policy-learning-review-identity.mjs`: server-only identity resolver contract requiring verified Operations access token and protected private grant lookup; ignores session-provided actor IDs, role flags and approval booleans.
- `packages/policy-learning/policy-learning-review-postgres.mjs`: parameterized `lookupApprovalGrant` private-schema read, linked into a test of the review service and SQL transaction adapter.
- CI now checks spoofed reviewer identity, inactive/revoked authorization and transaction rollback.

**Critical release boundaries still open:** There is no live HTTP route, no actual JWT verification dependency wired into the resolver, no independent secure grant-administration/audit workflow, no production Supabase migration or service connection, no private current-PDF ingestion, no n8n runtime reading approved rules and no rule activation. The SQL draft is not in `supabase/migrations`; a disposable Postgres test is not a production deployment. Explicitly design/review grant audit/revocation and least-privilege database roles before enabling any approval endpoint.

**CI:** Fetch latest head/verification; the last code fix corrected a test fixture that lacked the required authenticated token in a rollback scenario. Run `Verify policy learning registry` and full Web Portal CI on the final head. All four held intake cases remain unresolved and must be rechecked independently.

**Next agent action:** Implement a real, protected (non-production) server identity adapter using verified Operations authentication plus a privileged *read-only* reviewer grant service, and test the full approve flow in an isolated Supabase-compatible environment. Do not authorize approval based solely on `profiles.role` or any browser property.

## New milestone — private reviewer authorization and insurer/product evidence isolation (2 Dec 2026)

**Latest verified code checkpoint:** `fbcfb2fc5c457146e2ef9d20de4802facdb1af77`. Dedicated `Verify policy learning registry` GitHub run **46853973615** passed **both** the offline safety-test job and actual disposable PostgreSQL 16 tests. Check a newer head and the Web Portal workflow before merging.

**Implemented, development-only:**
- Nine-table `infra/policy-learning/native-learning-private-schema.draft.sql` now includes `policy_learning_private.review_authorizations` (separately granted and revocable reviewer privileges, forced RLS, no browser or service-role grants). Database approval trigger fails closed if a reviewer is not independently authorized, inactive or revoked, and rejects self-approval.
- Verified source cases record `insurer_code` and `product_code`; approval fails if even one linked PDF's certified codes differ from the intended rule family. Cross-insurer or cross-product training evidence cannot count toward approval.
- `packages/policy-learning/policy-learning-review-identity.mjs` is a **server-side identity adapter contract**: requires a cryptographically verified token/active Operations profile from a trusted authenticator **and** an active, independent private grant. Browser-provided actor ID, role, and permission fields are ignored.
- `packages/policy-learning/policy-learning-review-postgres.mjs` exposes parameterized private approval-grant lookup and checks every source case's insurer/product against the exact rule family, before returning an approval snapshot.
- Tests cover spoofed roles, missing/revoked grants, stale source identity, mismatched insurer/product, correct review denial and rollback. The disposable PostgreSQL tests include a different-product PDF that would otherwise have been counted as verified evidence.
- During testing an automated edit corrupted the SQL draft via a JavaScript dollar-sign replacement; the excess trailing content and malformed evidence case fields were corrected. Current schema has **one BEGIN, one COMMIT and exactly nine CREATE TABLE definitions**, and the actual PostgreSQL test succeeded.

**Still not implemented/deployed:** actual Supabase Operations JWT verifier connected to this adapter, secure reviewer grant administration/audit service, least-privilege app DB identity, non-production Supabase migration, verified real-PDF field provenance, active n8n integration, live private approval endpoint, learning feedback automation, rule activation, dashboard, or canonical booking of the four held policies. The private database schema remains a GitHub **draft only**, outside production migration directories; no production grants, schema or bookings were changed.

**Next recommended work:** implement grant-administration audit, true independent PDF source verification, and the authenticated Operations approval API in an isolated environment. Do not grant approval based only on a staff role. Verify full portal CI independently and keep PR #5430 draft until end-to-end safety review.

## Production-data milestone — real pending intake triage and published targeted parser repairs (2 Dec 2026)

**Read first:** `docs/INSUREIT_LIVE_INTAKE_TRIAGE_2026-12-02.md` contains the exact **13** unbooked non-duplicate Dec 1–2 intakes, 2 additional duplicates, current Supabase queue/auto-booking ledger stages, and privacy-safe next steps. This replaces older claims that the 4-case cohort was the entire active backlog.

**Production Supabase:** connected project `ilzhsfqqjyppzzvfscmh` via `Insureit_Pro_Plan`. Read-only queries established 3 verified, 7 exception, 3 unsupported unbooked intakes, plus 2 duplicate submissions. Verified parser results are not canonical bookings. Do not use direct SQL to force a queue state or policy registration.

**Actual live read-only n8n publish:** workflow `0uGscm0WUegvxa6V` active version `a5c25ba9-4634-46a2-bf1a-1d0187df62b4`. Two changes were published **without publishing unrelated previously saved draft edits**:
1. Normalize IFFCO Tokio company-name spaces/hyphens in the routing IF condition. D95E82 now reaches IFFCO parser, but that PDF is a **different layout**: only **3/18** checks passed in archived-PDF replay. Do not treat routed as verified.
2. Add exact EV models **Chetak 2443 Urbane** and **Chetak Blue 2901** to ICICI 3005 OD model-evidence regex; all other exact check, premium and date logic preserved.

**Archived production PDF-text replays after publication:** ICICI 15C491 (n8n test 3874), 083DC5 (3875), C5CCC9 (3876) each **13/13 native checks**, 26 fields, 0 warnings. Known-good Blue 2903 control (3878) remained 13/13. D95E82 (3877) correctly reached IFFCO but only 3/18 passed. SBI 148AAF (3879) stayed unsupported. All runs are read-only; zero new canonical policy bookings. The signed URL from an old execution was expired (HTTP 400), so historical PDF text was pinned to the test workflow; **fresh-current-PDF verification by the portal is still required before booking**.

**Other significant production-source findings:** Tata 8D0360 extracted a verified full BH-series registration but saved draft is marked registered with empty plate (stale/incorrect draft handoff); two verified ICICI records 62A411/0FC191 each have 79 existing customer masters sharing a branch mobile and **0 exact name+phone matches**, so no arbitrary customer association. IFFCO 797E39 blocked at commercial identity, 90CD57 missing independently sourced fuel; Magma 075015 blocked by single-digit Delhi plate + fuel; Tata 4A0A08 chronology issue; Oriental Misc Class D untrained; SBI D95 routing above. See triage for complete IDs.

**What is still needed:** Reprocess exact **current** PDFs for the three ICICI cases through the original controlled worker (not directly overriding saved queue or immutable auto-booking ledger). Diagnose canonical preflight stage for other 3 verified and IFFCO. Train IFFCO D95 and SBI 148 layouts and Oriental Class D with original source positives/negatives. Verify vehicle-specific fuel; never invent plate, insured or date. Confirm booked only by `final_policy_id` in production after independent canonical engine and no duplicate.

**Handoff release note:** This is a limited production read-only n8n parser publish, **not** a merge or deployment of the offline permanent-learning PR. PR #5430 remains draft and unmerged; new isolated private learning registry is not installed in production. Previously stated "no n8n production changes" applies to pre-2-Dec milestones only.

## Fresh live production reparse outcome — 2 Dec 2026 (16 pending, 3 duplicates)

**User action:** reran the current website's reparser across pending policies. Screenshots showed three ICICI action-required items separated from a list of 13 other pending intakes.

**Read-only production verification:** In project `ilzhsfqqjyppzzvfscmh`, for intakes created since 1 Dec with no final policy and excluding rejected status, the queue now contains **4 verified**, **7 exception**, **5 unsupported**, **3 duplicate**. Exactly **16 non-duplicate pending**. Do not interpret the 3 duplicate entries as 3 more policies to create. This represents 3 newly added non-motor unsupported cases on top of the previous 13-case cohort, not 16 failures introduced by reparse.

**Three corrected ICICI two-wheeler policies** `PIR-261202-C5CCC9`, `PIR-261202-083DC5`, `PIR-261202-15C491`: native n8n parser **13/13 checks**, saved onboarding draft revision 1, but after user's production reparse queue state **exception**, `last_error_code=bulk_conversion_review_required`, `exception_codes=['booking_review_required']`. Their unique immutable auto-booking ledgers each record `state=review_required`, `failure_code=canonical_booking_review`. **None booked; no recovery attempt recorded.** The remaining obstacle is *canonical booking*, not missing model recognition. Retrying the parser again will not fix this booking hold. Find exact field-level canonical engine error without invoking an irreversible repeat booking.

**New non-motor** `PIR-261202-41FF80`, `PIR-261202-9A7F7D`, `PIR-261202-26A988`: all `policy_type=non_motor`, `processing_lane=automation`, one attached PDF each, zero `ocr_fields`, queue `state=unsupported` / `exception_codes=['unsupported_layout']`, no saved onboarding drafts and no auto-booking attempts. Each needs source-specific non-motor insurer/product classification, extraction rules, reconciliation and a non-motor canonical booking path; do not force a motor parser.

**Other unchanged current source categories:**
- Verified/unbooked (4): `797E39` IFFCO commercial `commercial_identity_review`; `62A411`, `0FC191` ICICI `canonical_booking_review`; `8D0360` Tata SAOD `canonical_booking_review`.
- Exceptions (7): three ICICI above + SBI `148AAF` classifier miss, IFFCO `90CD57` missing field, Magma `075015` source/identity hold, Tata `4A0A08` n8n review required.
- Unsupported (5): three non-motor above + IFFCO `D95E82` untrained current commercial layout + Oriental `C18AE5` miscellaneous Class D.
- Duplicates (3): including `11F787` IFFCO and `7F266E`/`7D5BF4` ICICI; never create duplicate canonical policies.

**Next priority:** (1) add privacy-safe *dry-run* canonical booking preflight to return exact field/code for `C5CCC9`, `083DC5`, `15C491` and other verified cases, without an irrevocable booking claim; (2) correct the underlying source/draft/canonical mapping and run new-current-document verification; (3) independently support non-motor PDFs; (4) retest insurer/product regressions and allow existing idempotent booking only after all gates pass. The database state was **read only** in this check; no policy booked or queue altered.

**Reference:** `docs/INSUREIT_LIVE_INTAKE_TRIAGE_2026-12-02.md` remains the prior baseline (13 cases) and should be interpreted alongside this newer update.

## Phase implementation — independent canonical booking diagnostics PR (2 Dec 2026)

**Hotfix PR:** https://github.com/Frontier-Group-IT/insureit_new/pull/5435 (branch `fix/ai-intake-readonly-booking-diagnostics-20261202` from main). **Do not merge the larger, unfinished learning PR #5430 merely to deploy this hotfix.**

**Implemented in the hotfix (9 isolated portal/CI files):**
- Authorized IT-only `Diagnose booking` button in the AI Intake exception dialog. Read-only server action `diagnoseAiCanonicalBooking` in `app/development/ai-policy-onboarding/actions.ts`, using existing canonical `validatePayload` via the exported `inspectCanonicalPolicyPayloadFields` helper. SELECTs intake, parser queue, saved draft, immutable auto-booking ledger, and separately verifies the RM using the existing intermediary/partner mapping. **It never claims a booking ledger, reparses a PDF, retries, creates a customer, writes a draft or invokes `onboardPolicy`.**
- `lib/policy-canonical-booking-reason.mjs` maps only **exact, server-owned, static canonical validation errors** into durable privacy-safe codes for future attempts (registration, class, fuel, chassis, capacity, CPA, date, intermediary, etc.). Unknown or dynamic messages remain generic; no text, phone, policy number or vehicle identity is logged.
- Auto-booking review reason mapping preserves existing `classifyCanonicalHandoffReview` precedence, then tries `classifyCanonicalBookingReview`, then generic stable fields. Existing terminal review ledger records are **not** reset or rewritten.
- Added focused no-write diagnostic and exact-code regression scripts to the full Web Portal CI. The previous regression expected only the old classifier; the static assertion was updated to verify new precedence instead. Dedicated n8n/learning PR #5430 remains draft and undeployed.

**Production read-only investigation accompanying hotfix:**
- `C5CCC9`, `083DC5`, `15C491` all have full ICICI 13/13 extraction, draft revision 1, immutable auto-booking ledger `review_required` / `canonical_booking_review`; none booked. Exact canonical transaction error has not been proven by the ledger.
- 7 examined motor saved drafts have empty `rmName`, but the active partner intermediary for **each** has a partner application mapping to exactly **one assigned employee**. Thus empty draft RM is NOT proof of a missing RM assignment; the diagnostic uses the existing active source resolver to distinguish them. No forced RM assignment was performed.
- All seven have current or previous-month-allowed issue dates under `policyDateDecision` as of 2 Dec, verified relevant main draft fields, and in limited read-only master checks no direct normalized existing policy-no, registration or chassis match. These are **partial checks**, not proof of canonical booking eligibility.
- The three new non-motor `41FF80`, `9A7F7D`, `26A988` remain source-unsupported and require non-motor PDF ingestion/parser + canonical non-motor path. Do not apply motor booking diagnostics/financial splits to non-motor.
- Final confirmed baseline: **16 unbooked nonduplicate open intakes** (4 verified, 7 exception, 5 unsupported) plus 3 duplicate queue records. No production policy booking or database update occurred in this development pass.

**Next:** Wait for PR #5435 full Web Portal CI. Fix failures and release this *scoped hotfix* only once green and reviewed. Then run the new read-only diagnostic for the three ICICI and other saved motor drafts, capture exact stable reason category, and implement independently verified remediation per stage. Canonical `onboardPolicy` remains the sole booking transaction. PR #5430 needs separate security and real-PDF learning integration before merge.

### Release checkpoint — scoped booking diagnostics merged to main (2 Dec 2026)

After initial CI found a stale code-pattern regression and a missing TypeScript `.d.mts` declaration, both were corrected. **Full Web Portal CI run 46863632252 succeeded** on PR #5435 head `673535b6cc8b22a8fbb2646c90ddda0c74ec511a` (regressions, typecheck, lint, Next production build). **PR #5435 was squashed and merged to main at `cf4e21ff65608498c93f72151604d1b880363fa4`**. This hotfix only adds the authorized read-only `Diagnose booking` UI/action, exact safe canonical error-classification for future attempts and tests; **no customer/policy insert, auto-booking retry, queue reset or direct production SQL change**. The permanent-learning PR #5430 is still open/draft and must not be merged just to release this.

**Deployment evidence is separate**: inspect Vercel `insureit_new` production build and its commit. Do not claim the new diagnostic is available at `portal.insureit.in` until its deployed commit can be tied to the main merge.

The live pending baseline remains **16 nonduplicate unbooked + 3 duplicates** at last Supabase check. For all seven examined stored motor drafts, RM name is blank but the active partner intermediary references an assigned employee through the partner application; do not infer missing assignment. The three corrected ICICI policies pass canonical *basic* plate/mobile/CPA/date-window checks and have no direct existing policy number or vehicle master match in bounded database checks. Their exact deeper canonical transaction blocker is **not established** and must not be bypassed. A retained booking ledger `review_required` means a reparse cannot authorize a new booking.

**Next:** Once Vercel production commit is confirmed, run the authorized read-only diagnostic from each intake's exception dialog. Investigate the exact reported issue and extend the existing canonical validation/identity/financial rules carefully; use idempotent production booking only when fresh original-PDF verification, ownership, and all required gates pass. For non-motor (3), independent non-motor source/PDF training and canonical path remain missing.

### Production deployment blocker — Vercel intentionally skips builds

On 2 Dec 2026 an explicit, exactly pinned Vercel **production deployment** for the safely merged diagnostic hotfix `cf4e21ff65608498c93f72151604d1b880363fa4` was attempted on project `insureit_new` (`prj_OLXA2UB1LwMd0UidP8MNa1O9MLuq`), deployment `dpl_4nyV7pDH2HjUc4qsG2j2XdSXHgg2`. Vercel cloned exactly the expected commit and then **CANCELED** it because the configured *Ignored Build Step* executes `exit 0`. The Vercel build events explicitly say: `The deployment was canceled because the Ignored Build Step command returned exit code 0.` This is an intentional platform/project configuration, **not application build failure**. No new portal deployment has been verified: last observed production deployment remained SHA `95d455b5dbb6baad1697e4f8937f24c81f682b40`. Full GitHub Web Portal CI for merged hotfix head passed.

**Do not claim the Diagnose booking button is live** until Vercel serves the merged version. To release: review intended CI/CD policy, authorize a one-time build override or follow the repo's standard alternate deployment pipeline, verify production alias and commit, then run authorized read-only diagnostics. Do not silently modify the project-wide Ignored Build Step or falsely treat a canceled build as success. The learning registry PR remains draft.

## 3 Dec 2026 — production deployment verified; 22 pending and exact-5 ICICI OD recovery

**Production portal deployed:** Vercel `insureit_new` had a **READY production** deployment serving SHA `808631f94d5f353c6be5d8c104a34dbbd41e224f` at `portal.insureit.in`. Earlier scoped canonical diagnostic PR #5435 is present on `main`. The previous 2 Dec note saying diagnostic was not live is superseded by this verification. Subsequent commits must be verified individually against Vercel before claiming they are live.

**Live read-only Supabase baseline:** for Intakes submitted since 1 Dec and not already finalized/rejected, queue now has **8 verified, 9 exception, 5 unsupported (22 nonduplicate unbooked)**, plus **12 marked duplicate**. This supersedes old 16+3 baseline; duplicate cases must never be blindly booked.

**Exact five ICICI Own Damage case identifiers:** `C5CCC9`, `083DC5`, `15C491`, `62A411`, `0FC191`. Each has `icici_3005_od_n8n_native_pdf`, 13/13, queue `verified`, an unchanged current PDF document ID and extraction fingerprint, one old `review_required / canonical_booking_review` terminal auto booking attempt, no canonical policy, no reviewer ownership, and no existing ICICI or canonical recovery attempt as of the live SELECT. **No new booking is claimed.**

**Actual DB finalizer rule inspected:** `public.finalize_policy_intake_motor_v1` permits an unassigned intake to finalize only if an actor-bound *active* `claimed` automatic booking or approved recovery ledger matches the current queue/document/fingerprint; it otherwise raises the exception `Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.` Production PostgreSQL logs for **2 Dec 2026** contain this exact error at 08:00Z and several instances at 10:21Z. Those log lines cannot conclusively be assigned to each of the five individual intakes without tracing, so do not overclaim the cause of every historical attempt. They establish that missing *active claim authority* occurred during the incident, not an OCR error.

**Existing recovery gap:** `claim_ai_auto_booking_canonical_recovery_v1` and `claim_ai_auto_booking_icici_recovery_v1` whitelist old standard parser `icici_3005_n8n_native_pdf`, not `icici_3005_od_n8n_native_pdf`; none of these five OD policies can currently receive a canonical recovery claim through those RPCs.

**Released code:** Scoped deeper read-only diagnostics PR https://github.com/Frontier-Group-IT/insureit_new/pull/5441 **merged into main** at `65ee967854d7538a90cf958fa8849ce1c6df99e8` after full Web Portal CI. Diagnostic now checks current PDF metadata, in-review state, exact name+mobile customer identity (bounded), and manufacturer/vehicle/coverage conflict via the existing read-only canonical function. No queued state, customer, policy or immutable ledger can be changed by that diagnostic. **Deployment of this newer commit is unverified until Vercel readiness and SHA are confirmed.**

**Proposed release, not active yet:** https://github.com/Frontier-Group-IT/insureit_new/pull/5442 `fix/ai-icici-od-one-time-recovery-20261203` adds a narrowly scoped **exact-five, once-only** canonical recovery claim SQL RPC plus default-OFF worker opt-in `INSUREIT_ENABLE_ICICI_OD_ONCE_RECOVERY=1`. Strict source hash/PDF, 13/13 certified parser, recorded terminal deterministic review, no existing policy/previous recovery, actor role/service-role, and 2-per-batch limit. Existing finalizer/finisher and authenticated IT actor unchanged. A disposable PostgreSQL CI suite checks positive/negative cases, idempotency, service-role-only permissions, no original ledger reset. This is **not permission to enable blindly**: review all CI, apply migration through audited Supabase migration, independently assess current PDF and canonical ownership/coverage, then controlled activation and per-case booked verification. If any outcome is uncertain, halt and reconcile before further retry.

**Outstanding:** Many motor extraction failures, untrained SBI/IFFCO/Oriental layouts, three nonmotor PDFs without a native nonmotor extraction+canonical mapping, and additional newer exceptions. Do not merge the incomplete permanent-learning draft PR #5430 just to deploy targeted fixes. Maintain source- and parser-specific regressions.

### 3 Dec — exact-five ICICI OD recovery merge, production migration and activation staging

**PR #5442 fully green and merged:** both the standalone disposable PostgreSQL claim/permissions/idempotency workflow and the full Web Portal regression/typecheck/lint/production-build CI succeeded. PR https://github.com/Frontier-Group-IT/insureit_new/pull/5442 was squash-merged into `main` at SHA `88c42c42d14e9b572ed17f05ee6b7605856bcb74`.

**Production Supabase migration applied successfully:** `ai_icici_od_one_time_canonical_recovery_20261203` installs `public.claim_ai_auto_booking_icici_od_once_v1(uuid,integer)` from `supabase/migrations/20261203054500_ai_icici_od_one_time_canonical_recovery.sql`. Post-apply verification: function exists, `anon` execute **false**, `authenticated` execute **false**, `service_role` execute **true**, and there were **zero canonical OD recovery claims** at verification. Applying this DDL did not run the claim function or book a policy.

**Production Vercel feature flag staged:** project `insureit_new`, Production only, encrypted env `INSUREIT_ENABLE_ICICI_OD_ONCE_RECOVERY=1` has been configured (one instance; do not expose other env values). The deployment *observed at the time* still served SHA `808631f94d5f353c6be5d8c104a34dbbd41e224f`, **not** the new recovery implementation. A NEW production deployment of the merged main commit is necessary; do not claim that these OD cases have automatically booked until Vercel serves a SHA containing `88c42c4`, the automatic worker has run, and Supabase `final_policy_id`/canonical policy records are confirmed. Vercel has an intentional ignored-build rule; do not silently alter project build settings or treat canceled builds as published.

**Live read-only evidence:** all five exactly allowlisted OD intakes have current source PDF+fingerprint, eligible 13/13 parser, unassigned `in_review` state, prior deterministic terminal `review_required`, active identical `it_super_user` booking actor, complete minimal drafts, no matching registered policy number, no existing OD canonical recovery, no identical external policy number and no registered engine match in the bounded queries. No actual retry/booking was performed. Existing PostgreSQL logs had several `Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.` errors; claims cannot be attributed to each intake individually.

**Next action once main is deployed:** Verify active Vercel aliases and exact commit, inspect the automatic worker's actor/claims, run bounded automatic booking, verify each of the five's final policy ID and absence of duplicates, and stop on any uncertain/review-required classification. The flag is restricted by SQL to the five intake numbers and two claims per batch; no new intakes can be claimed under it. After verification, disable the one-time flag to avoid leaving unnecessary recovery capability armed. All other pending intake parser/identity/source issues remain separately outstanding.
