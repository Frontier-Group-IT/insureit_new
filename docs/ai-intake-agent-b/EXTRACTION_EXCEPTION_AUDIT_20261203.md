# Agent B — production intake exception evidence (2026-12-03)

Read-only production Supabase project `ilzhsfqqjyppzzvfscmh`. n8n active workflow `0uGscm0WUegvxa6V`. Source evidence below was inspected from original native PDF text captured by the named n8n execution, NOT a newly generated synthetic PDF. No production replay was performed. No policy records or queue states were modified.

## Case-by-case source audit

| Intake | Actual source/layout | Evidence and exact observed failure | Proposed correction / disposition |
| --- | --- | --- | --- |
| PIR-261202-265C52 | United India, COMMERCIAL PACKAGE POLICY **ENDORSEMENT SCHEDULE**, n8n execution 4049 (7 pages) | Parser `united_india_gcv_native_pdf`; false `vehicle_make_model_verified`, `gross_net_tax_reconciled`, `stamp_charge_reconciled`. Source contains endorsement charges at 0%, separate base schedule IGST-Others 656.00, IGST-Basic TP 802.00, stamp duty 1.00 and base gross 21,151.00. Mixed endorsement/base accounting must not be assumed interchangeable. | Route endorsement to explicit review pending source-specific endorsement/base reconciliation; never force gross/stamp equality to a guessed amount. Candidate fail-closed classification guard included. **Review still required.** |
| PIR-261202-A76C08 | United India PRIVATE CAR-1 YEAR OWN DAMAGE COVER BUNDLED WITH 3 YEARS LIABILITY COVER, execution 4047 (3 pages) | Incorrectly routed via UIIC GCV parser. False `policy_start_end_verified`, `vehicle_identification_verified`, `vehicle_make_model_verified`, `gst_independently_evidenced`, `gross_net_tax_reconciled`, `uiic_layout`, `igst_components_printed`, `stamp_charge_reconciled`. PDF prints an IGST(18%) 6,807.00 line and gross OD 26,701.00 / gross TP 11,115.00. | Classify as bundled private car, not GCV. Dedicated product-specific extraction and date/tax validation required. **Review still required.** |
| PIR-261202-EF9191 | United India MOTORCYCLE / SCOOTER - LIABILITY ONLY, execution 4048 (4 pages) | Incorrect GCV parser. False `vehicle_identification_verified`, `vehicle_make_model_verified`, `vehicle_idv_verified`, `gst_independently_evidenced`, `gross_net_tax_reconciled`, `uiic_layout`, `igst_components_printed`, `stamp_charge_reconciled`. Source shows OD 0.00, TP 714.00, CGST(9%) 64.00, SGST(9%) 64.00, payable 842.00. IDV must not be required merely because GCV requires it; full source identity still must be verified. | Product-specific two-wheeler TP route and independent amounts/identity checks; **review still required.** |
| PIR-261202-0801B5 | United India MOTORCYCLE / SCOOTER - LIABILITY ONLY, execution 4052 (4 pages) | Same GCV mismatch and failed check set as EF9191; PDF prints OD 0, TP 714, CGST 64, SGST 64, total 842. | Same candidate route, independent source/identity validation; **review still required.** |
| PIR-261202-BC71C0 | United India MOTORCYCLE / SCOOTER - LIABILITY ONLY, execution 4051 (4 pages) | Same GCV mismatch and failed check set as EF9191; PDF prints OD 0, TP 714, CGST 64, SGST 64, total 842. | Same candidate route, independent source/identity validation; **review still required.** |
| PIR-261201-4A0A08 | Tata AIG Auto Secure Standalone Own Damage Private Car, execution 4056 (13 pages) | Actual Tata AIG 18-check parser passed **17/18**; only `vehicle_registration_status_verified=false`. Source text shows PETROL and a chassis number, but this does not by itself establish a registered/unregistered state. Response `tata_aig_not_fully_verified`. | The printed BH series is **26 BH 1117 B**, while the independently printed registration date is **29/12/2025**. Existing BH source-consistency rule correctly rejects a 2026-series plate with a 2025 registration date; retain this hold and preserve all signed-date rules. **Review still required; no basis for parser relaxation.** |
| PIR-261202-148AAF | IFFCO Tokio **Commercial Vehicle Package Endorsement**, execution 4050 (2 pages) | Incorrectly fed ordinary `iffco_tokio_cv_native_pdf` route. False `policy_identity_verified`, `insured_name_verified`, `policy_start_end_verified`, `issuance_date_evidenced`, `vehicle_make_model_verified`, `vehicle_registration_printed`, `vehicle_idv_verified`, `od_tp_components_printed`, `net_od_tp_reconciled`, `gst_independently_evidenced`, `gross_net_tax_reconciled`, `iffco_layout`, `printed_tax_table`, `invoice_taxable_matches`, `invoice_gross_matches`. The PDF includes `Transfer Fee Taxable Value CGST SGST IGST K.F.CESS`, not a normal standalone policy certificate. | Require endorsement/base-source reconciliation and explicit endorsement layout; do not reinterpret transfer fee as initial premium. **Review still required.** |
| PIR-261202-90CD57 | IFFCO Tokio CV policy certificate, execution 4053 (4 pages) | n8n 18/18 successful, zero warnings and 24 field keys, but production queue `exception_codes=['missing_field']`. Queue lacks `vehicle_fuel_type` even though make/model/vehicle capacity are captured. Text search sees a general `Fiber Glass Fuel Tank` premium line, not a positively identified vehicle fuel value. | Check exact downstream missing-field requirement and obtain document-backed fuel evidence; never set Diesel solely from JCB model. **Not extraction-verified; review required.** |
| PIR-261202-075015 | Magma General Private Car Package, execution 4055 (12 pages) | Parser 16/18: `vehicle_registration_verified=false`, `vehicle_fuel_source_verified=false`. Source prints spaced vehicle registration both in risk letter `Vehicle Registration No.` and certificate schedule `Registration No. & RTA Location`; existing parser does not accept that printed spacing. Fuel list `Petrol Diesel Bi Fuel LPG/CNG Electric Hybrid` in form is NOT selected fuel evidence. | Candidate two-source spaced plate agreement extractor included; fuel stays unknown until source confirms selected fuel. Existing source identity hold must not be bypassed. **Review still required.** |
| PIR-261027-81042D | New India Assurance commercial vehicle, manual assigned; current queue is `new_india_cv_native_pdf` 16 checks | Queue exceptions: `manufacturer_unmatched`, `date_approval`, `draft_conflict`, `booking_review_required`; last error `nia_nia_missing_verified_cpa_premium`. Queue field keys include make/model but no `cpa_premium`. Historical original PDF not independently retrieved in this session; prior OCR cannot substitute for direct PDF proof. | Require direct PDF evidence for CPA and manufacturer normalization; date approval and draft conflict belong to existing manual process. **Assigned; remain manual.** |

## Changes staged exclusively on Agent B branch

- `scripts/ai-intake-agent-b/uiic-layout-guard.cjs`: strict United India first-page source product classifier, keeping existing GCV and private-car classification while identifying two-wheeler TP, bundled private car and endorsements. **No values, premiums, dates or booking states generated.**
- `scripts/ai-intake-agent-b/uiic-layout-guard.test.cjs`: 10 synthetic positive, negative and existing-route cases.
- `scripts/ai-intake-agent-b/magma-registration-evidence.cjs`: require independent agreement between letter and certificate vehicle plate; does not supply fuel.
- `scripts/ai-intake-agent-b/magma-registration-evidence.test.cjs`: six agreement/mismatch/missing-source cases.

All candidate code is inert: not imported into application, CI or active n8n workflow. It is intentionally not claimed as an end-to-end parser fix or as successful onboarding. No shared release plan, shared CI, worker, finalizer, main branch, active n8n workflow, production records or manual assignments changed.

## Test and release gates

- UIIC synthetic guard: 10/10 local Node assertions passed.
- Magma synthetic agreement/mismatch tests: 6/6 local Node assertions passed. No real PDF end-to-end regression acceptance claimed yet.
- Required before coordinator integration: offline source replay for all nine recent PDFs, old known-good UIIC GCV and IFFCO policy fixtures, positive/negative withholding for malformed signatures/dates, printed tax and rounded totals, registration conflicts, endorsement with base source missing, and existing Tata AIG/NIA nonregression. The old n8n active workflow must remain unchanged until coordinator accepts tested isolated candidate.
- No intake has become extraction-verified due to these staged files; the manual assigned NIA remains manual.

## Agent B follow-up — source-execution verification, 3 Dec 2026

- Requeried production: all exact ten remain unbooked; only `PIR-261027-81042D` is assigned/manual. No intake status, queue or booking data changed.
- n8n execution **4049** original PDF native text: `Endorsement Premium 0.00`, `Endorsement IGST 0.00`, `Endorsement Stamp Duty 0.00`, `Total Endorsement Premium 0.00`; base schedule prints `Gross OD(A) 3219.00`, `Gross TP(B) 16474.00`, `Premium(A+B) 19693.00`, `IGST-Others 656.00`, `IGST-Basic TP 802.00`, `TOTAL PAYABLE PREMIUM 21151.00`, and separately `Stamp Duty 1.00`. Source-matched extraction probe confirmed all eleven numbers are present with no missing amounts. This verifies the **arithmetic evidence** `3219 + 16474 = 19693` and `19693 + 656 + 802 = 21151`; it does not prove vehicle/master identity or endorsement booking approval.
- Added `scripts/ai-intake-agent-b/endorsement-source-guards.cjs` and `.test.cjs`: require separate exact endorsement/base invoice checks; classify IFFCO endorsement separately from CV certificate. Negative tests retain gross/stamp, net, tax, issuer and missing source blockers. The zero-premium endorsement is not automatically treated as equivalent to initial policy premium.
- n8n execution **4055** actual Magma native PDF: two independently printed spaced vehicle plate headings agree, as required by isolated Magma candidate. No selected fuel evidence located; the form lists multiple choices. No auto extraction verification claim.
- n8n execution **4056** actual Tata AIG native PDF: BH-series plate `26 BH 1117 B` conflicts with `Date of Registration 29/12/2025`; existing 18-check parser's `vehicle_registration_status_verified=false` is **correct**. Added `scripts/ai-intake-agent-b/tata-bh-registration-guard.cjs` and `.test.cjs` to retain year/date negative cases. This is not a justified parser repair.
- n8n original UIIC executions 4047/4048/4051/4052 and endorsement 4049 were read through source-text response: isolated UIIC classifier returned `private_car_bundled`, `two_wheeler_liability` (three), and `commercial_endorsement` respectively. IFFCO endorsement 4050 is expressly outside UIIC classification.
- New targeted test files are staged in GitHub but not executed via connected GitHub CI or n8n candidate replay; only source-probe arithmetic and live text classification were executed during this continuation. Full native Node test, known-good regression and isolated n8n candidate remain release gates.
- Active n8n workflow ID and active version were read but not modified or activated. No migrations, policy dates, finalizer, worker, coordinator plan or shared CI edited. No cross-agent files touched.

## Follow-up evidence — executed candidate tests and original n8n source text

**Repeat production read-only query:** 10/10 remain unbooked, nine automation/one assigned manual (New India); no queue changes.

**Candidate suite actually executed in isolated JavaScript evaluation of exact committed sources and tests:**
- UIIC source layout classifier: **20/20 assertions pass** (10 positive/negative test scenarios, two assertions per scenario)
- Magma independent printed registration agreement: **12/12 assertions pass** (6 scenarios)
- Endorsement separation / IFFCO classifier: **14/14 assertions pass**, including an additional known-good IFFCO `CO.LTD` formatting fixture
- Tata BH source-date consistency: **8/8 assertions pass**
- **Total 54/54 assertions passed.** This is isolated JavaScript test execution, not GitHub Actions CI or full n8n workflow replay.

**Original production n8n execution text evaluated against the candidate functions (no new workflow executions):**
- UIIC bundled **4047** → `private_car_bundled`
- UIIC two-wheeler TP **4048, 4051, 4052** → `two_wheeler_liability`
- UIIC commercial endorsement **4049** → `commercial_endorsement`; independent zero-premium endorsement and original invoice reconciliation both passed, while `extractionVerified=false` and `requiresReview=true`
- IFFCO endorsement **4050** → `cv_endorsement` / review
- IFFCO working CV policy certificate **4053** → `cv_certificate` after fixing `IFFCO-TOKIO GENERAL INSURANCE CO.LTD` (no space). Initial stricter pattern rejected the known-good certificate; this regression was corrected with a dedicated test and rerun. Parser still not modified.
- Magma policy **4055** → independent letter/certificate registration match `DL8CAV9750`; this only verifies plate evidence, NOT vehicle fuel or overall source identity
- Tata AIG **4056** → `bh_registration_year_or_date_conflict` (2026 BH code against printed 2025 registration date); existing review remains correct

**Remaining required verification:** approved original source-PDF binaries and known-good insurer fixture suite in an *isolated inactive n8n candidate*, full end-to-end review-only response validation, and coordinator approval before any shared workflow change. No booked policies or queue rows altered. No branch merge, activation or deploy.

## Inactive n8n candidate workflow — executed 3 December 2026

- Created **new** isolated n8n workflow `Oum88IdV3q25yJwW`, name **Agent B - Isolated Parser Evidence Guards (INACTIVE)**, in personal project **Nishant Mishra <it@insureit.in>** (`Eu4byrc9vIMRi3WJ`), accessible at `https://mcp.nishant.uk/workflow/Oum88IdV3q25yJwW`.
- Used n8n Workflow SDK validation and creation. Manual trigger → JavaScript Code guard test, with exact committed candidate guard logic embedded. Zero credentials, HTTP requests, webhook, database operations, policy booking or external side effects.
- Read back settings: **active=false**, **activeVersion=null**, only two nodes and one manual trigger. The production shared workflow `0uGscm0WUegvxa6V` was **not** updated.
- Executed **manual** run **4059** with success; Code output confirms `passed=10`, `total=10`, `failed=0`, `bookingAllowed=false`, `productionWrites=false`, `originalPdfReplay=false`. This establishes actual execution in the local n8n runtime, **not** source-PDF end-to-end parser coverage.
- Previously, 54/54 standalone assertions passed, and nine original n8n executions' saved native text was used to evaluate the isolated JavaScript guards outside n8n (source IDs 4047–4053, 4055 and 4056). This is a **separate** validation layer. Do not misreport synthetic n8n execution as an original-PDF n8n replay.
- Next coordinator gate: authorize safe original source-PDF replay into the inactive candidate, then compare payload/checks against historically working insurer routes, followed by specific candidate corrections in existing shared parser routes and explicit serial integration approval. New workflow stays inactive until that process finishes.

## 3 December continuation — product-specific United India liability/bundled evidence

- Observed the current active `United India GCV Parser` source: it has GCV and one private-car package path but no dedicated two-wheeler liability or one-year OD bundled with three-year liability branch. Its generic fallback is GCV-oriented and incorrectly applies positive IDV assumptions to a third-party-only product. This is a **routing and product-specific parser contract** issue, not an approval to weaken GCV checks.
- Added `scripts/ai-intake-agent-b/uiic-product-premium-guards.cjs` and `.test.cjs`, two standalone **read-only financial evidence** guards. These deliberately return `extractionVerified:false`, `requiresReview:true`, never policy fields or booking clearance. Source TP-only requires printed OD exactly zero, positive TP, net=TP, CGST/SGST invoice tax and independent certificate receipt agreement, without adding separately disclosed stamp to invoice gross. Bundled car requires independent OD/TP, their net sum and separately printed IGST gross.
- Executed **18/18** new synthetic assertions (positive, missing tax, wrong tax, wrong gross, wrong issuer/product, receipt mismatch). Previously **54/54** assertions passed; **72/72** accumulated, not yet GitHub Actions CI.
- Applied exact new committed guards to historical original extracted native text: n8n **4048/4051/4052** TP-only each returned `valid=true`, `tp_invoice_receipt_reconciled`; **4047** private-car bundled returned `valid=true`, `bundled_source_invoice_reconciled`. These verify only premiums; insured, dates, VIN and product-specific booking contract remain separately unverified.
- Extended inactive local n8n `Oum88IdV3q25yJwW` with the newly committed UIIC candidate module and four new synthetic tests. First run **4060** returned 13/14 because the negative test fixture did not actually mutate the gross amount, exposing a **test-only** error. Corrected its mutation to target the printed `TOTAL PAYABLE PREMIUM` amount and changed the n8n script to **throw on any test failure**, so n8n execution status cannot falsely imply all tests pass. Repeated manual execution **4061** succeeded and returned **14/14** assertion passes, 0 failures, `bookingAllowed=false`, `productionWrites=false`, `originalPdfReplay=false`.
- This is not a release-ready n8n parser; it remains two nodes, inactive, no production connectivity. Original PDF bytes were not reprocessed by the inactive workflow. Active shared production n8n is untouched, the 10 intakes remain review holds; coordinator still owns integration and release.

## Agent B additional regression cross-check and safety audit — 3 December

- Re-ran **all five current** synthetic suites from their GitHub branch content, in isolated JavaScript: UIIC layout **20**, Magma registration **12**, endorsement/IFFCO **14**, Tata BH **8**, new UIIC TP/bundled **18**. **72/72 passed**.
- Original n8n native text runs **4048**, **4051**, **4052** all returned TP-only invoice and receipt reconciliation pass with `extractionVerified=false`. Original bundled **4047** returned bundled net/IGST reconciliation pass with `extractionVerified=false`.
- Additional historical comparison: n8n original run **4037** reported **18/18** IFFCO CV checks and no warnings; exact current IFFCO classifier on its source text returned `cv_certificate`, not endorsement. Historical run **4030** returned `commercial_endorsement`, not GCV, matching its source document.
- New inactive workflow code run **4061** succeeded **14/14** with zero failed checks after a deliberately caught incorrect negative fixture in run **4060** was fixed; the code now throws errors on failed tests to avoid false-green runs.
- Final read-only production count for Agent B's ten exact intake numbers: **10 total, 10 without final_policy_id, one manual assigned**, no booking or assignment changes.
- Integration state unchanged: source premium evidence is not vehicle/insured/date source verification; no active workflow update, no new insurer-compatible full parser, no original PDF binary replay, no CI, no deployment or policy onboarding. Exact fixes require source-validated product-specific parser and coordinator review.

## 3 December continuation — full source-field validator for UIIC TP and bundled

**Implemented** `scripts/ai-intake-agent-b/uiic-product-full-source-validator.cjs` and `.test.cjs` on the isolated branch. This is a *candidate source-field validator*, not an enabled n8n production parser, and it preserves `review_required=true`, `auto_finalize_allowed=false`, `booking_allowed=false`.

**Actual validation gates:** exact United India issuer/product; independently printed policy/certificate match; insured-source label; valid printed issue date and independently consistent receipt date; correct primary coverage and separate three-year liability period where bundled; printed registration in schedule and vehicle details agrees; engine/chassis independently agree across two sections; manufacturer/model, petrol fuel, manufacturing year and capacity independently agree; TP-only IDV exactly zero versus bundled positive IDV; product-specific OD/TP; net, GST, gross and separate stamp reconciliation; certificate receipt independently agrees with TP invoice; bundled CPA has its own correctly matching coverage dates and positive printed premium.

**Saved native text results (original historical n8n executions, NO new source PDF fetch or booking):**

| Original execution | Product | Candidate strict source checks | Outcome |
|---|---|---:|---|
| 4048 | UIIC two-wheeler liability | 23 / 23 | Source checks pass, review-only |
| 4051 | UIIC two-wheeler liability | 23 / 23 | Source checks pass, review-only |
| 4052 | UIIC two-wheeler liability | 23 / 23 | Source checks pass, review-only |
| 4047 | UIIC private car 1-year OD + 3-year TP bundled | 23 / 23 | Source checks pass, review-only |

**Local source regression tests:** six independent suites now **98/98 assertions passed**, including **26/26** full validator positive/negative fixtures. Fail-closed tests cover mismatched policy/certificate, registration, chassis, engine, manufacturer, fuel, year, CC, issuer, invalid issuance/receipt dates, 3-year liability mismatch, bundled CPA premium, absent IDV, tax and gross discrepancies.

**Actual inactive n8n regression:** updated `Oum88IdV3q25yJwW` with the exact full validator module and synthetic product fixtures. Manual run **4063** executed successfully with **22/22 checks passed**, zero failed assertions. Read-only test; **no original PDF binary replay, no external HTTP/database, no auto-book**.

**Unfinished integration and safety:** The product-specific source candidate lacks approved complete n8n response/field-evidence contract, mapped finalizer mandatory-field treatment for liability-only IDV=0, and verified existing-insurer full regression PDF replay. A source checks pass result **does not mean production verified**. Keep all original ten intake rows and review statuses unchanged. The coordinator must review the candidate and schedule serialized integration after full original-PDF fixture tests and cross-insurer regression. NIA manual assignment remains untouched.
