# Agent B — Isolated web ↔ n8n response compatibility: tested handoff

**3 December 2026 · Existing-insurer intake scope only · DRAFT PR #5461**

## Exact result

The **web-shaped response compatibility candidate** has been implemented in
`scripts/ai-intake-agent-b/uiic-web-compatibility-preview.cjs` with
`uiic-web-compatibility-preview.test.cjs`. **31/31** fail-closed standalone assertions passed.
All **9 Agent B branch suites passed 179/179 standalone assertions**.

The inactive n8n `Oum88IdV3q25yJwW` (six nodes, manual-only, unpublished) now embeds this exact web-shaped compatibility checker *after* native extraction of the original PDF binary and the 23-check source validator. Each test run outputs **only sanitized evidence status and blockers**, not raw PDF/customer fields.

| Original PDF execution | Inactive re-extraction and web-preview execution | Native source validation | Isolated web-shaped response preview | Booking disposition |
|---|---|---|---|---|
| 4047 | **4102** | 23/23 | Compatible **review-only** response | **BLOCK**: NEW/unregistered canonical vehicle mapping not verified |
| 4048 | **4103** | 23/23 | Compatible **review-only** response | **BLOCK**: independent TP CPA disposition absent |
| 4051 | **4104** | 23/23 | Compatible **review-only** response | **BLOCK**: independent TP CPA disposition absent |
| 4052 | **4105** | 23/23 | Compatible **review-only** response | **BLOCK**: independent TP CPA disposition absent |
| 4037 | **4106** | UIIC source validator rejected | New web preview rejected unsupported parser ID; IFFCO reference parser **18/18** | No UIIC admission; known-good IFFCO unchanged |
| 4049 | **4107** | UIIC source validator correctly excludes commercial endorsement | New web preview rejected unsupported parser ID | No endorsement admission |

The isolated browser/server-shaped contract preview enforces exact issuer, source-key set and product, 3 UUID identity equality, 22 unique sourced fields, dates, registered/new status, zero IDV+OD for TP-only, positive bundled IDV, premium OD+TP/net/GST/gross, bundled CPA and explicit false booking flags. Negative tests reject forged `ok:true`, fake `validation_passed:true`, altered request identity, duplicate/missing fields, wrong fuel evidence, bad tax, bad gross, positive TP-only IDV, missing bundled CPA, NEW falsely marked registered and truncated 3-year liability. No raw customer fields or PDF bytes were checked in.

**Test scope limitation — must not be misrepresented:** This is **an independently implemented, inert web-shaped compatibility preview executing inside n8n**, not the actual server-side TypeScript `validate()` method or a website HTTP request. The existing production web reader still does **not** recognize parser IDs `united_india_two_wheeler_tp_native_pdf` and `united_india_private_car_bundled_native_pdf`. The staged response intentionally has `ok:false`, `validation_passed:false`, `review_required:true`, `auto_finalize_allowed:false`, `error_code:'agent_b_parser_admission_pending'`. The actual web-side `validateNewVariant` explicitly requires `ok:true` and its previously approved parser version; it must **not** accept this inert response as bookable merely by adding an allowlist.

## Web-side integration surfaces coordinator must change (not changed here)

1. `apps/web-portal/lib/policy-nontata-commercial-n8n.ts`: exact issuer + variant classifier; type declarations and strict **separate** check/response validator, all identity and source evidence; no substitution of GCV checks; do not weaken existing `REQUIRED_BASE` / `REQUIRED_EXTRA`, duplicate, timeout or URL restrictions.
2. `apps/web-portal/lib/policy-product-variant-direct-eligibility.ts`: **NOT** a generic promotion. Current product eligibility needs source-backed `cpa_premium` and registered plate. UIIC TP documents show zero OD/IDV and no independent CPA waiver/charge; do **not** invent CPA 0. Bundled document shows `NEW` and three-year liability; do **not** fake a registered plate or truncate TP period. Product-specific canonical mapping and independent source rule need Agent A/coordinator approval.
3. Shared active n8n 53-node workflow `0uGscm0WUegvxa6V`: preserve current published version and all working IFFCO, Tata, UIIC GCV and private-car package routes. Coordinator alone may integrate verified new source-specific branches serially. The current isolated test workflow has no HTTP trigger/credentials or booking side effects.
4. `apps/web-portal/lib/policy-intake-n8n-router.ts` and existing signed-source path: maintain bounded current-PDF upload, verified request/document bindings, zero customer writes and audit checks; do not switch production webhook URL or manually create policies.

## Exact next test to authorize (not yet executed)

After the coordinator provisions an isolated, authenticated, **non-booking** test endpoint and stages the web-side response validator in a serial integration branch:

- Send only approved original test PDFs through the **website File → signed-current-document binding → dedicated test HTTP bridge → isolated n8n parser → web response validator → non-persisted review preview**, never the production webhook/booking queue.
- Assert identity binding to current request/document, expected response, per-variant source check set, CPA and NEW vehicle holds, original PDF parity, error behavior (timeout, 403/502, stale document), exact duplicates, and unchanged known-good insurer baselines.
- Audit Vercel/web CI and tests plus Postgres safety queries in the coordinator window, then obtain explicit release approval separately. No PR merge, deploy, production n8n publish or live intake retry until then.

## Current safety read (3 December 2026)

- **All exact 10 Agent B intakes remain unbooked**; one New India intake stays assigned/manual.
- Shared published n8n version `a5c25ba9-4634-46a2-bf1a-1d0187df62b4` unchanged.
- Candidate n8n `Oum88IdV3q25yJwW` remains **inactive/unpublished**, six nodes.
- Branch `fix/ai-intake-exceptions-agent-b-20261203`; PR **#5461 remains draft**.
- **Zero** live booking, migration, new customer policy, release, web deployment or shared-workflow edits.

**Coordinator action:** review the new compatibility files and the exact per-product CPA/registration holds. Until the missing source evidence and canonical rules are resolved, **do not admit these parsers as booking-eligible**.
