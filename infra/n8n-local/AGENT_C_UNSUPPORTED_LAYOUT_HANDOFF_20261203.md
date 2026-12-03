# Agent C — unsupported intake source classification and integration handoff (2026-12-03)

## Scope / evidence
Read `docs/AI_POLICY_AUTO_BOOKING_RELEASE_PLAN.md` on `main` including its parallel-work charter; queried five production intake+queue rows **read-only** in Supabase `ilzhsfqqjyppzzvfscmh`. Storage objects were **not accessible through the linked read-only Supabase tool**, so source PDFs have not been inspected. This is a **blocked source-evidence report**, not an insurer/premium certificate or onboarding approval.

| Intake | Registered line | Current original PDF filename | Production queue | Source classification | Outcome |
|---|---|---|---|---|---|
| PIR-261202-41FF80 | non_motor | 32287994.pdf | unsupported / unsupported_layout | insurer/product unknown until original inspected | needs further source evidence |
| PIR-261202-9A7F7D | non_motor | 12B75350.pdf | unsupported / unsupported_layout | insurer/product unknown until original inspected | needs further source evidence |
| PIR-261202-26A988 | non_motor | 22T40119.pdf | unsupported / unsupported_layout | insurer/product unknown until original inspected | needs further source evidence |
| PIR-261202-D95E82 | motor | DOC-20261202-WA0044.pdf | unsupported / n8n_untrained_layout | insurer/product unknown until original inspected | needs further source evidence |
| PIR-261202-C18AE5 | motor | policy_document_271702-31-2027-6110.pdf | unsupported / n8n_layout_untrained_oriental_misc_class_d_package | *queue diagnostic* suggests Oriental Class D; original has not been independently read | needs further source evidence |

All five: `status=processing`, `processing_lane=automation`, no final policy, `checks_passed=0`, `ocr_parser_id=NULL`. No source-derived policy numbers, prices, dates, insured details, tax, endorsements or coverage can be attested. Metadata filenames are not evidence of product. Never claim these five are ready to book.

## Existing canonical path evaluation
The existing `apps/web-portal/lib/non-motor-policy-creation-engine.ts` is a manual/reviewer-verified Non Motor engine. It validates policy number, insurer ID, product, category, issuance/coverage dates, positive sum insured, gross premium, customer and source, duplicate policy number, date approvals and assigned reviewer intake linkage; it does **not** grant an autonomous unassigned intake conversion. It also defaults blank net premium to zero and missing GST to gross minus net, which is unsafe for unattended source-verified booking. Do not call this creator automatically with incomplete data or zero-default tax.

The motor finalizer is a distinct authorization path owned by Agent A. Source parsing is owned by Agent B for the shared active n8n workflow. This candidate does not touch either.

## Own code
- `infra/n8n-local/extensions/agent-c-source-candidate.mjs`: independent candidate **admission gate**, checking exact Agent C intake scope, current original PDF identity evidence, business line, document-specific insurer/product layout, printed identity/dates, integer-paise premium equation, risk/vehicle evidence. It never books. It only detects two *synthetic* Oriental variants using source-text markers and is not a general insurance extraction engine.
- `infra/n8n-local/tests/agent-c-source-candidate.test.mjs`: independent positive and negative tests for each non-motor case, Oriental Class D motor and D95E82 unknown layout, plus issuer mismatch, stale source, dates, identity, premium reconciliation and product-line confusion.
- No real PDFs, customer identifiers, real extracted premium values or credentials were committed.

**Important limitation:** Synthetic positive tests demonstrate contract behavior only; they do not prove the actual five PDFs match these variants. The candidate does not perform PDF-to-text/CMS verification or insurance field extraction. It requires a separate source verifier and trusted extracted field evidence. The existing Oriental original-PDF handoff (`docs/policy-intake/ORIENTAL_ORIGINAL_PDF_LAYOUT_HANDOFF_2026-11-30.md`) describes earlier *different* sample documents and cannot certify these five intakes.

## Exact coordinator integration contract (proposal, not a shared-file change)
1. Obtain each exact current original PDF via an authorized private channel; preserve its `policy_intake_requests.storage_path`, queue `document_id`, fingerprint and version; compare current source again immediately before processing.
2. For each document, classify issuer, full product title, source layout edition, policy vs proposal vs certificate, insured, policy number, signed issuance date (using approved source verification), start/end dates, sum insured/limits, exclusions, deductibles, and itemized premium/tax/stamp and total. Record evidence per extracted field; unknown stays null, never zero.
3. Add product-specific standalone extractors in Agent C's isolated extensions with positive **and tampered/mismatched** original-PDF replays; do not pass the source text markers as a substitute for actual field extraction. D95E82 remains unknown until source inspected.
4. **Agent B integration window only:** mount candidate extractor into a separate inactive test workflow, run full current-original-PDF replay through protected endpoint, compare prior known-good insurer route regressions, then propose exact dispatch registration in active n8n. Agent C does not modify/activate workflow `0uGscm0WUegvxa6V`.
5. **Agent A/coordinator only:** design source-current unassigned non-motor claim + canonical transaction authorization separate from Motor, with immutable once-only ledger, customer/insured/ownership/duplicate and policy coverage guards; protect arbitrary product admission, verified commercial terms, date approvals, exact signed PDF and rollback. Propose independent `verified_non_motor_candidate` contract with `businessLine: "Non Motor"`, `productCategory`, product `riskDetails`, verified numeric premiums (no defaults), source provenance and `autoBookAllowed:false` pending release. Do not modify `non-motor-policy-creation-engine.ts` here.
6. Coordinator to add `node --test infra/n8n-local/tests/agent-c-source-candidate.test.mjs` to shared CI after ownership review; no child edits `.github/workflows/verify-web-portal.yml`.
7. Merge via reviewed isolated PR; coordinator handles serial B then C workflow integration, approved migration/flags, non-production end-to-end test, protected production release and one-at-a-time reconciliation.

## Requested coordinator actions
- Provide secure **read-only retrieval** of the five exact original storage PDF objects to the child; without PDF bytes, insurer/product fields and successful onboarding cannot be verified.
- Decide canonical non-motor admitted product categories and approved consumer contract with Agent A.
- Review and integrate any shared n8n dispatch change only after Agent B's work is merged/serialized.

No production update, booking attempt, workflow activation, shared file edits, deployment or merge performed.


---

## Actual uploaded original-PDF source continuation — 3 Dec 2026 (supersedes earlier source-access blocker)

The five original PDFs were uploaded to this chat and inspected privately. **No real policy PDFs or policyholder data are committed.** The earlier "PDF unavailable" statements above remain historical, not the current blocker. Their names/policy identifiers/insured identities are never used as parser classifier authority.

| Exact intake | Source insurer and layout | Source line | Printed premium/net + tax + payable (₹) | Classification outcome |
|---|---|---|---|---|
| PIR-261202-41FF80 | IFFCO Tokio, Contractors Plant & Machinery (CPM) | Non Motor / Engineering | 14,830.00 + 2,669.40 = 17,499.40 | source-text candidate pass; **canonical non-motor route not approved** |
| PIR-261202-9A7F7D | IFFCO Tokio, Flexi Property Protector | Non Motor / Property | 816.49 + 146.97 = 963.46, printed 963 (−0.46 rounding) | source-text candidate pass; **canonical non-motor route not approved** |
| PIR-261202-26A988 | IFFCO Tokio, Marine Inland Specific Voyage | Non Motor / Marine | 4,600.02 + 828 + 1 stamp = 5,429.02, printed 5,429 (−0.02 rounding) | source-text candidate pass; **event expiry requires new booking schema/contract or manual review** |
| PIR-261202-D95E82 | Universal Sompo, Motor Private Car Package | Motor | OD 7,909 + TP 2,204 = net 10,113; GST 1,820; gross 11,933 | source-text candidate pass; canonical Motor onboarding tests still pending |
| PIR-261202-C18AE5 | Oriental, Miscellaneous Class D Vehicles Package Zone C | Motor | OD 1,066 + TP 7,637 = net 8,703; IGST 1,567; gross 10,270 | source-text candidate pass; canonical Motor onboarding tests still pending |

Unique source handling:
- CPM is an engineering property risk, **not** Motor merely because the machinery has chassis/engine numbers. All-India work-location and equipment identifiers are required; do not invent Motor OD/TP.
- Flexi Property Protector requires occupancy and risk location; preserve −46 paise rounding and source-printed coverage selection.
- Marine Specific Voyage expires **on voyage completion**; no fabricated calendar end-date is acceptable. Its insured legal name, invoice/consignment identifiers, origin and destination require document-source matching. The current legacy Non Motor creator requires an endDate; Marine remains held.
- Sompo Private Car must use the issued insurance certificate schedule rather than the later proposal form; source has **zero CPA**, separate CNG and add-on cover premium.
- Oriental Class D uses a wrapped vehicle engine/chassis, ₹320 CPA, an SIP discount, −40 paise OD rounding, and printed 50 paise stamp **not added to gross a second time**.

New owned files:
- \`infra/n8n-local/extensions/agent-c-five-layout-native-source.mjs\` — pure candidate reader for five independently distinguished insurer/product native-text layouts; returns exact integer-paise breakdown and source fields. No production network, no booking, no workflow write, no storage writes, no secret access.
- \`infra/n8n-local/tests/agent-c-five-layout-native-source.test.mjs\` — 18 positive/negative synthetic assertions covering all five layouts, missing/wrong insurer, premium tampering, zero-CPA, event-expiry, stamp and separate insurer rules.

Validation executed:
1. Five original **uploaded** PDFs' source page text (pages 1–2) independently re-read and replayed against the committed exact source module: **5/5 return \`ok:true\` and required field keys**, reconciliation matches printed totals. Replay occurred through connected file/page text and the repo's module evaluated in an isolated V8 function, **not** through an active n8n workflow or CI.
2. Same module and committed synthetic test script evaluated directly in V8: **18/18 passed**. These are assertion results, **not a claim of \`node --test\` CI execution**.
3. Fresh read-only Supabase production recheck: all five remain \`processing\`, \`automation\`, \`unsupported\`, no linked final policy and no reviewer assignment. No production write or claim.
4. Original uploaded files locally hashed for private reconciliation; **their SHA-256 against the exact current production Storage object was not verified**. The uploaded original may have changed or been replaced in production; real source-current identity must still be checked before protected onboarding.

Remaining coordinator-owned integration gates:
- Agent B to serially connect standalone candidates to an **inactive** n8n test workflow, perform real signed-original-PDF round trip, preserve all existing working routes and test negative/tampered cases, then request active shared workflow diff review.
- Agent A/coordinator to design independent Non Motor canonical booking support with unassigned automation claim authorization, complete risk/product/insured/customer/commission validation, exact current PDF identity, dates and insurer product approval. **Do not reuse the Motor finalizer.** Marine may need event-expiry schema/booking contract or manual review.
- A verified reviewer must assess duplicate policy number, any prior existing policies, customer matching/ownership, policy period, tax rounding and signed-source currentness for each exact five before release. No unattended claim before approved integration.
- Coordinator to add separate tests to shared CI after review and run Node tests, full web regression and exact sample PDF e2e in serial integration window.

**Per-ID outcome as of this handoff:** Five source text extraction candidates work, but **zero are approved ready for production automatic booking**. 41FF80/9A7F7D/D95E82/C18AE5 require canonical integration + current-original verification; 26A988 also needs marine event-expiry contract or manual handling. No booking, migration, deploy, active workflow change, shared file change, merge or terminal-ledger retry occurred.
