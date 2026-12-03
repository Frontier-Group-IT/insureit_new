# Agent B — Coordinator-controlled integration readiness, blockers and test matrix

**Date:** 3 December 2026, IST  
**Scope:** Agent B's exact 10 insurer exception intakes only.  
**Draft PR:** https://github.com/Frontier-Group-IT/insureit_new/pull/5461  
**Branch:** `fix/ai-intake-exceptions-agent-b-20261203`  
**Test workflow:** `Oum88IdV3q25yJwW` (unpublished, **inactive**)  
**Live n8n workflow:** `0uGscm0WUegvxa6V` (published `a5c25ba9-4634-46a2-bf1a-1d0187df62b4`, unchanged)

## Executive disposition

This PR is **NOT READY TO MERGE / DEPLOY / PUBLISH / AUTO-REPLAY**. It stages source-extraction, independent evidence and a strictly blocked coordinator preflight. Correctly passing the 23 product-specific checks does **not** establish mandatory CPA disposition, the bundled new-vehicle canonical mapping, shared parser admission, production finalizer or website↔n8n bridge compatibility.

**New files:** `scripts/ai-intake-agent-b/uiic-coordinator-preflight.cjs` and `scripts/ai-intake-agent-b/uiic-coordinator-preflight.test.cjs`. They do not write any state, admit any parser, change a policy, or return booking eligibility.

The source-only preflight returns precise blockers. It recognizes only the issuer-certified `MOTORCYCLE / SCOOTER - LIABILITY ONLY` and `PRIVATE CAR-1 YEAR OWN DAMAGE COVER BUNDLED WITH 3 YEARS LIABILITY COVER` headings. United India GCV, existing private-car package, commercial endorsements, and other insurers must **not** be redirected to these routes. `bookingEligible=false`, `admissionApproved=false`, and `autoFinalizeAllowed=false` in every candidate path.

## Exact scoped intake outcomes

| Intake | Original PDF n8n execution | New isolated PDF replay | Evidence | Remaining automatic-booking blockers |
|---|---:|---:|---|---|
| PIR-261202-EF9191 | 4048 | **4091** | 23/23 source checks, 22 contract fields | **TP CPA charge/waiver disposition not printed**; shared web/n8n admission absent; canonical booking not tested |
| PIR-261202-BC71C0 | 4051 | **4092** | 23/23, 22 fields | Same CPA and admission/booking blockers |
| PIR-261202-0801B5 | 4052 | **4093** | 23/23, 22 fields | Same CPA and admission/booking blockers |
| PIR-261202-A76C08 | 4047 | **4090** | 23/23, 22 fields; printed bundled CPA 325 | **NEW/unregistered** vehicle canonical registration mapping not confirmed; shared admission/booking not tested |
| PIR-261202-265C52 | 4049 | 4096 | Commercial endorsement, not TP/bundled | Base underlying policy/make/model verification; separate endorsement schema |
| PIR-261202-148AAF | 4050 | 4080 | IFFCO commercial endorsement, not TP/bundled | Endorsement-specific original policy proof |
| PIR-261202-90CD57 | 4053 | 4079 | IFFCO existing certificate **18/18** in isolated copy of unchanged known-good parser | Source-certified vehicle fuel not present; cannot infer diesel |
| PIR-261202-075015 | 4055 | 4082 | Magma plate agreement, no source fuel selection | Fuel remains unverified |
| PIR-261201-4A0A08 | 4056 | 4083 | Tata BH registration source discrepancy | 2026 BH series conflicts with printed 2025 registration date |
| PIR-261027-81042D | Historical NIA; no binary replay in this phase | Not replayed | Assigned manual | CPA/manufacturer/date/draft issues; assignment owner approval required |

**Validation in inactive n8n after adding the coordinator preflight:** Original binary replays **4090–4093**, plus IFFCO original **4094** and UIIC endorsement **4096** passed execution. The four target PDFs each have true source and review-only response checks, with `bookingEligible=false` and product-specific blocker names. The known-good IFFCO 4037→4094 stayed **18/18** using an unchanged reference parser copy. United India endorsement 4049→4096 was recognized as an out-of-scope endorsement. Earlier original-binary parity check: 10/10 re-extracted texts and page counts exactly matched historical originals (see `ORIGINAL_PDF_REPLAY_HANDOFF_20261203.md`).

**Tests:** Eight isolated JavaScript suites **148/148 assertions passed**, including 18 new coordinator preflight assertions. Existing 38/38 manual synthetic n8n regression run **4066** passed; the subsequently revised original-binary preflight branch was also exercised via the above actual n8n executions. These are NOT website↔n8n API end-to-end or production booking tests.

## Required shared n8n integration — coordinator-only

**Target:** shared `0uGscm0WUegvxa6V`, **currently 53 nodes**. Examine active version and branch draft as separate states; never overwrite other agents' edits. The `Is United India?` branch currently sends United India to generic `United India GCV Parser` whose fallback incorrectly interprets the two new products as GCV. Proposal:

1. Add **two mutually exclusive source-heading routes before any generic GCV fallback**, using only PDF-issued insurer + product evidence and preserving the existing GCV/private-car/trained/split-tax branches. Endorsements must retain a separate review route.
2. Introduce exact parser identifiers `united_india_two_wheeler_tp_native_pdf` and `united_india_private_car_bundled_native_pdf`. Their output must use variant-specific 23-key boolean checks (see `uiic-review-only-integration-contract.cjs`), original-file/evidence-bound fields, policy period differences, and source-reconciled invoice amounts.
3. Before any publication, test original PDFs 4047/4048/4051/4052 and exact negatives 4030/4049, plus known-good GCV UIIC and IFFCO/Tata routes. An endorsed policy **must never** be silently converted into a base policy.
4. Preserve global `review_required:true` and `auto_finalize_allowed:false`. Do not change shared webhook, credentials, environment flags, intake queue, or live bookings during this phase.

**Note:** The currently staged *review-only adapter* deliberately returns `ok:false / validation_passed:false / error_code:agent_b_parser_admission_pending`. Merely allowlisting its parser IDs is insufficient to admit the result; it is not a production n8n response and cannot be used as booking proof.

## Required web contract — coordinator-only

Reviewed actual `apps/web-portal/lib/policy-nontata-commercial-n8n.ts`, `apps/web-portal/lib/policy-product-variant-direct-eligibility.ts`, and shared n8n `Return Commercial Review-Only JSON`. Required coordinated changes:

1. Web PDF `insurerForText` classifier: use exact issuer+TP/bundled product headings and **unique-match** semantics, before generic GCV and private-car fallback. Preserve existing GCV, IFFCO, Tata AIG and established non-Tata routes.
2. Type/parser allowlist and strict response validator: dedicated variant identifiers and **exact 23-check** schema, request/document/intake UUID equality, source-proof field schema, duplicate-field rejection, page/evidence limits, insurer/period/vehicle/value validation; no generic `REQUIRED_BASE + REQUIRED_EXTRA` GCV acceptance for a TP-only layout.
3. **CPA source rule:** The three UIIC motorcycle TP PDFs print premium/CGST/SGST and IDV=0, OD=0, but no independent CPA charged/waived statement was established. **Do not fabricate `cpa_premium:0`** to satisfy `policy-product-variant-direct-eligibility.ts`, which presently requires `cpa_premium`. Keep in review until evidence/approved product-specific disposition is proved.
4. **Bundled registration rule:** Printed `NEW` is **registration_pending**. `policy-product-variant-direct-eligibility.ts` currently requires registered/complete plate for existing direct routes. Never treat NEW as registered; coordinate canonical new-vehicle handling with Agent A. Bundled TP expiry is three years while OD and CPA are one year.
5. **Premiums:** TP-only OD 0, TP/net 714, CGST+SGST 128, gross 842; stamp 1 separately disclosed, not added to gross. Bundled OD 26701, TP 11115, net 37816, IGST 6807, gross 44623; separately printed CPA **325** is **included in printed TP**, not added to net again. Preserve this accounting and add negative checks for double-counting.
6. Source extraction success never authorizes booking or overrides current-PDF/fingerprint, actor rights, duplicate policy, insurer/product, customer/RM, policy overlap, OTP, audit ledger, assigned manual review or atomic commit gates.

The coordinator must stage any shared file changes on a **separate serial integration branch**; Agent B must **not** modify `policy-nontata-commercial-n8n.ts`, `ai-policy-auto-booking-server.ts`, `handoff-actions.ts`, shared n8n active workflow, Vercel settings, `main` or PR merge under the parallel-work charter.

## Next gate: website ↔ n8n non-booking E2E

This end-to-end test is **NOT yet executed**, because the *live website does not recognize either new parser* and the candidate n8n workflow is deliberately unpublished, manual-only and has no accessible HTTP webhook. Do not send the originals to the production webhook or reinterpret rejection as success. Coordinator is to provision/authorize a separate ephemeral internal HTTP test endpoint with authentic request identity and current PDF bytes, and ensure the entire website→bridge→review validation is **read-only**. Rerun old registered IFFCO certificates, United India GCV and Tata routes; check timeout/502 behavior, field shape, duplicates and stage review only. Keep full binary and PII out of logs and GitHub.

## Safety and rollout

- Read-only production snapshot: **10/10 Agent B intakes unbooked**, one assigned to manual NIA review.
- Shared n8n active published version `a5c25ba9-4634-46a2-bf1a-1d0187df62b4` unchanged; inactive `Oum88IdV3q25yJwW` unpublished. PR #5461 stays draft.
- **No auto-onboarding yet**. Only after the remaining CPA and registration source issues, mandatory field mapping, coordinator-controlled shared integration, web CI/PG guards and authorized live-state reconciliation can eligible cases be considered for re-evaluation. Preserve all legitimate holds and duplicates. User/coordinator consent required for merge, publish, deploy or any live intake replay.
