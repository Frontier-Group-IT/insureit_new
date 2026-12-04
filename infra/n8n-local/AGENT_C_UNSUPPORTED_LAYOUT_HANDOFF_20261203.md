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

---

## Agent C coordinator follow-up audit — 3 December 2026 (current authoritative status)

**This section supersedes the provisional opening description above.** The uploaded five originals have now been inspected; dedicated Agent C and web Node 22 GitHub Actions both passed on coordinator merge commit `3f4dd944fcfae1befee91be67de7ebb4637a2b80`. The admission gate was corrected to **exact intake → insurer → product → source layout → business line**, preventing cross-IFFCO/Oriental acceptance. These results establish **candidate readiness for inactive n8n tests only**, not verified canonical onboarding or production deployment.

Read-only production recheck on 2026-12-03: `41FF80, 9A7F7D, 26A988, D95E82, C18AE5` each remains `processing` / `unsupported`, unbooked (`final_policy_id=NULL`). The queue `extraction_fingerprint` is **NULL for all five**, so no current-source fingerprint is available from that queue field. Each exact current `document_id` / bucket / path / size was read for a **private local manifest**; don't publish full private Storage paths or uploaded PDF SHA-256 values to GitHub. All five uploaded sample sizes match recorded production sizes, **not yet hashes**.

| Intake | Production document ID | Recorded original size | Queue extraction fingerprint |
|---|---|---:|---|
| `41FF80` | `3282a45a-f44b-4545-a3ec-cc559018bc40` | 454151 bytes | NULL |
| `9A7F7D` | `efea6664-3d4b-4cb8-b242-ebb46d2fe779` | 1487786 bytes | NULL |
| `26A988` | `3459599f-91f9-4ee0-9649-7c5d88005d06` | 438145 bytes | NULL |
| `D95E82` | `dc6788e3-2381-455f-b8e2-b8c9bf3b85ff` | 299522 bytes | NULL |
| `C18AE5` | `5f9c06ce-d313-4004-a0ce-5fdc7d5d669c` | 920923 bytes | NULL |

Private offline procedure: the coordinator or an authorized Storage reader downloads **the current protected object bytes** for the exact `document_id` + source path + Storage version into a secure local folder (no public/signed Storage URLs in GitHub comments). Then use `infra/n8n-local/tests/agent-c-private-pdf-sha256-compare.py` with a separate untracked private JSON manifest, uploaded original directory and production download directory; the utility checks exact five identities, byte sizes, uploaded-sample SHA-256 and downloaded-production SHA-256 and prints only a redacted PASS/BLOCKED per intake. Keep the manifest, hashes and originals out of source control and CI logs. On an offline synthetic copy of the five uploaded originals, the procedure returned five matches; a deliberate one-byte same-size tamper returned a SHA-256 mismatch. This **is a procedure unit check, not a real production match**. Even after a match, re-read the live intake source identity immediately before any booking authorization.

Known source reader limitations (Agent B must gate, not silently accept):
- Source scripts are pure native-text parsers. They **do not** perform PDF binary extraction, signature CMS verification, certificate trust/revocation, storage-byte identity, duplicate/ownership checks or canonical policy writes. They do not yet return per-field provenance pages/coordinates or split all GST tax heads. `sourceVerified` is externally supplied and must come only from a trusted verifier that validates the actual current source bytes.
- `iffco_cpm`: captures policy/term/insured/limit/equipment serial/risk location and premium; does **not yet emit** equipment engine, model/year, financier, selected coverage limits and exclusions needed for complete risk booking.
- `iffco_flexi`: captures occupancy/location/property limit/premium; needs coverage/peril selection, premises precision and deductibles mapping before canonical creation. Its location regexp depends on this source's `Plot No` presentation.
- `iffco_marine`: captures end-of-voyage event, route, insured, sum insured and premium incl stamp; does **not yet output** consignment ID/cargo description/invoice/excess. No calendar expiry exists; **cannot be auto-booked with current date-only non-motor creator**.
- `sompo_car`: captures core Motor schedule, registration/chassis/engine/IDV/OD/TP/CPA/add-ons and total. The chassis reader uses a broad wrapped-column span, so require independent exact source-field reconciliation and avoid taking values from another row/proposal. It currently lacks make/model/fuel/variant/financier and full add-on names in its output.
- `oriental_class_d`: captures core vehicle/IDV, OD/TP/CPA, discount arithmetic and printed stamp. The vehicle extraction assumes this one wrapped registration/engine/SONALIKA layout and requires separate vehicle class/make/model/GVW/seating/financier/coverage limits/deductibles before canonical creation.
- `assessAgentCCandidate` independently checks intake/line/layout and some fields but does **not** cryptographically bind caller-supplied fields to actual PDF text; the protected n8n bridge must do that. It must fail closed on unverified source, mismatches or missing product-specific fields.

New tracked safe integration documents:
- `infra/n8n-local/AGENT_C_TO_AGENT_B_INTEGRATION_CONTRACT_20261203.md`: exact parser paths, fields, premium rules, negative tests, inactive workflow order, source attestation gaps.
- `infra/n8n-local/AGENT_C_TO_AGENT_A_CANONICAL_CONTRACT_20261203.md`: separate product-specific Motor/Non-Motor canonical proposal with source-current immutability and voyage-event expiry choice.
- `infra/n8n-local/tests/agent-c-private-pdf-sha256-compare.py`: offline, credential-free **read-only** byte comparison; requires an untracked private manifest and private copies.

**Remaining blockers:** (1) real production PDF SHA-256 vs privately supplied original, (2) inactive real-PDF n8n round trips and previously-working-parser regressions (Agent B), (3) mandatory supplemental field extraction with source provenance, (4) canonical Motor and Non-Motor authorization and ownership/duplicate checks (Agent A), (5) coordinator decision to support event-based Marine term or keep Marine manual. No new automatic booking permission requested. No production data, active workflow, deployment, shared finalizer or main merge changed.


---

## FINAL Coordinator Marine disposition and head CI — 3 Dec 2026

This section overrides any earlier statement that Marine `PIR-261202-26A988` awaits a product decision.

**Coordinator review #5459, review ID `6165777143`: Option B approved for this release.** Marine Inland Specific Voyage is **extraction-validation only / manual review / not auto-bookable** until a genuinely typed voyage-event expiry schema, validation, policy display, reporting and claims contract is developed, tested and separately approved. Preserve the printed `Till the End of the Voyage` wording. Never fabricate an `endDate`, invent annual coverage, use the existing calendar-dated Non-Motor creator, or perform any production state change on the strength of this decision. Its independent parser remains available for Agent B's inactive, read-only PDF round trip, with no booking claim.

**Final CI for prior code/document head `6b8e9feeca43905716021a356af98cb52625b9e6`:**
- [Verify Agent C Node 22](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47062660111): **SUCCESS**.
- [Verify web portal, run 47062660394](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47062660394): **SUCCESS**, completed at `2026-12-03T08:04:38Z`.
- This final audit-only commit will need its **own** checks; the prior run is not proof of subsequent head validation.

**Evidence and integration readiness**: Agent B contract is `infra/n8n-local/AGENT_C_TO_AGENT_B_INTEGRATION_CONTRACT_20261203.md`; Agent A's separate canonical contract is `infra/n8n-local/AGENT_C_TO_AGENT_A_CANONICAL_CONTRACT_20261203.md`. Five isolated layout candidates and synthetic positive/negative cases are available. C18AE5/Class D and D95E82/Sompo stay candidate-only until approved Motor authorization; CPM and Flexi remain candidate-only until a secure distinct Non-Motor engine is approved. Marine stays manual even if its source extraction passes. Agent B owns inactive n8n workflow; Agent A owns canonical finalizer. Agent C does not modify either.

**Current blocking facts (unchanged)**: No actual production Storage PDF bytes were independently compared against privately supplied source SHA-256 values; source `extraction_fingerprint` is null for all five; same-size evidence does not establish byte identity. Current parser text candidates lack exhaustive risk/peril/vehicle/consignment and tax-head source mappings and do not themselves verify PDF CMS signature, field-to-PDF provenance, deduplication or ownership. Therefore **0/5 approved for production auto-booking**.

**Outstanding release gates**:
1. Coordinator or authorized private Storage reader: current exact PDF bytes vs privately held originals' SHA-256, followed by source version and signed-date verification; do not disclose sensitive byte paths/hashes publicly.
2. Agent B: protected inactive n8n PDF round trips with all five, field-level proof, negative tamper/mismatch fixtures and unchanged known-good parser routes.
3. Agent A: separate Motor/Non-Motor canonical product and authorization/ownership/duplicate/financial contracts for four candidates; confirm Marine remains manual only.
4. Coordinator: release review and serial integration; no agent may self-merge, activate workflows, deploy, execute live policy booking, or change database state under this audit.

**No new coordinator decision is required for Marine in this release**; it is settled as manual review. No new user approval is required for this documentation handoff.

---

## Reopened extraction implementation status — 3 December 2026

Actual Agent C code was extended; this is **not merely a handoff**. New owned module `extensions/agent-c-canonical-source-enrichment.mjs`, additive export `parseAgentCCanonicalSourcePages(pages)` and dedicated tests `tests/agent-c-canonical-source-enrichment.test.mjs` are staged on this draft branch. Existing source-classification/insurer mismatch admission rules and live shared workflow remain unchanged.

All five privately uploaded original source PDFs' pages 1–3 were replayed through the updated current code: **5/5 `ok:true` and exact source financial reconciliation**, with original signed-file CMS integrity verified locally by `pdfsig` (not live production bytes). The core canonical review payload still returns `autoBookAllowed:false` and source-current/CMS runtime flags false. Original-structure evidence page labels are attached where present. The current production intake audit remains 5/5 `processing/unsupported`, no linked final policy and NULL extraction fingerprints.

**Current authoritative per-intake field/canonical/n8n report:** `infra/n8n-local/AGENT_C_FIVE_INTAKE_CANONICAL_READINESS_20261203.md`.

The last open source-accounting evidence issue is Sompo's *unprinted individual GST tax-head amounts*; this requires an insurer invoice/addendum or an approved total-GST canonical rule, **not** inferred CGST/SGST/IGST allocation. All other remaining readiness gates are current production PDF bytes/fingerprint, protected n8n integration, customer and intermediary master resolution, Motor product master, separate Non-Motor canonical finalizer and coordinator Marine manual restriction.

Node 22 tests now include the new dedicated enrichment fixtures (added to `.github/workflows/verify-agent-c-layouts.yml`). Full web CI is required on final change head. No production writes, n8n activation, deploy or merge authorized.
