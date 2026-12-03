# Agent C → Agent B: isolated n8n integration contract (3 Dec 2026)

**Scope**: only these five source families, as currently declared in `agent-c-five-layout-native-source.mjs` and protected by `agent-c-source-candidate.mjs`. This is an integration proposal, **not approval to edit or activate the active workflow**. Agent B exclusively owns any inactive test workflow and eventual shared routing change; Agent A/coordinator owns finalizer/booking.

## Exact intake routing / field contract

| Intake | Exact expected parser layout / line / insurer / product | Required source fields and additional proposed typed payload |
|---|---|---|
| `PIR-261202-41FF80` | `iffco_cpm` / `non_motor` / IFFCO Tokio / Contractors Plant and Machinery | `policyNumber, insuredName, issuanceDate, startDate, endDate, sumInsuredPaise, equipmentSerial, riskLocation`; proposed `equipment.engineNumber, equipment.makeModel, equipment.year, equipment.financier, selectedCoverLimits[], excludedOperations[]`. Engineering risk, **no Motor policy/OD/TP**. |
| `PIR-261202-9A7F7D` | `iffco_flexi` / `non_motor` / IFFCO Tokio / Flexi Property Protector | `policyNumber, insuredName, issuanceDate, startDate, endDate, sumInsuredPaise, occupancy, riskLocation`; proposed `insuredPropertyItems[], coveragesCovered[], deductibles, endorsements`. Location-specific property risk. |
| `PIR-261202-26A988` | `iffco_marine` / `non_motor` / IFFCO Tokio / Marine Inland Specific Voyage | `policyNumber, insuredName, issuanceDate, startDate, expiryType='end_of_voyage', sumInsuredPaise, voyageFrom, voyageTo, transitMode`; proposed `consignmentNumber, invoiceDate, cargoDescription, consignee, excessClause, insuredLimit`. **No `endDate` inferred or supplied.** |
| `PIR-261202-D95E82` | `sompo_car` / `motor` / Universal Sompo / Private Car Package | `policyNumber, insuredName, issuanceDate, startDate, endDate, registration, engineNumber, chassisNumber, idvPaise`; `motor.odPaise,tpPaise,cpaPaise,addOnsPaise`; proposed `vehicle.make,model,variant,fuel,year,previousPolicy,financier,addOnNames[]`. Issued schedule is authoritative over proposal transcription. |
| `PIR-261202-C18AE5` | `oriental_class_d` / `motor` / Oriental Insurance / Miscellaneous Class D Package | `policyNumber, insuredName, issuanceDate, startDate, endDate, registration, engineNumber, chassisNumber, idvPaise`; `motor.odPaise,tpPaise,cpaPaise,printedStampDutyPaise,odRoundingPaise`; proposed `vehicle.make,model,class,GVW,body,year,fuel,nominee,financier,deductible`. |

**Source of truth**: independently authenticate the current original PDF binary from the *exact* production `document_id`, bucket/path and version; extract native text per page from that binary; pass pages to `classifyAgentCNativePages(pages)` and `parseAgentCNativePages(pages)`. Attach cryptographically verified signature/date evidence using the insurer's approved issuance-date policy, source SHA-256/fingerprint and observed policy document ID. **Do not set `sourceVerified=true` merely because the parser returned `ok:true`**.

The existing `assessAgentCCandidate(intakeNumber,evidence)` accepts an independent verifier attestation; **it does not recompute the PDF hash, validate CMS, or independently ensure `fields` match the parser output.** Integration must ensure `fields` and `premium` come from the exact parsed PDF and re-check their identity on the canonical write boundary. Booleans are not proof of source provenance.

## Premium invariants (integer paise)

`grossPaise = netPaise + taxPaise + stampPaise + roundingPaise`; `roundingPaise` must be explicit, not inferred by a booking default. These are source regression expectations (not generic tariff formulas):

| Layout | Net | GST/tax | Stamp included in payable | Rounding adjustment | Printed gross | Source-specific notes |
|---|---:|---:|---:|---:|---:|---|
| CPM | ₹14,830.00 | IGST ₹2,669.40 | ₹0 | ₹0 | ₹17,499.40 | No Motor OD/TP; multiple equipment cover limits must not be summed as independent sum insured |
| Flexi Property | ₹816.49 | IGST ₹146.97 | ₹0 | −₹0.46 | ₹963.00 | Store exact taxable value and whole-rupee displayed payable |
| Marine Voyage | ₹4,600.02 | IGST ₹828.00 | ₹1.00 | −₹0.02 | ₹5,429.00 | Event expiry; preserve stamp as separate component |
| Sompo Car | ₹10,113 | GST ₹1,820 | ₹0 | ₹0 | ₹11,933 | OD ₹7,909 = basic+add-on; TP ₹2,204; CPA ₹0 (explicit) |
| Oriental Class D | ₹8,703 | IGST ₹1,567 | ₹0 in printed total | ₹0 in total | ₹10,270 | OD ₹1,066; TP ₹7,637 incl CPA ₹320; printed stamp ₹0.50 **separate**; OD component rounding −₹0.40 |

Note: No tax jurisdiction should be guessed from an insurer-wide GST rate: preserve the printed CGST/SGST/IGST component type, explicit amount and payable-rounding context. The candidate currently exposes a combined `taxPaise`, not individual tax heads; Agent B must deliver source-resolved heads for canonical contracts or hold for review.

## Mandatory negative tests for Agent B inactive workflow

1. Cross-insurer/product: Oriental property PDF offered for any IFFCO ID, and IFFCO PDF offered to a different IFFCO product ID → **reject**.
2. Foreign intake ID or wrong business line; Motor document as Non-Motor; generic issuer mention only in renewal/previous-policy text → **reject**.
3. Wrong production document ID/path, replaced source, mismatched SHA-256, missing/invalid CMS or applicable issuance-date proof → **reject**.
4. Missing insured, policy number, risk location/occupancy/equipment serial or vehicle registration/chassis/engine → **hold**, never generate placeholders.
5. Tampered net/GST/stamp/gross or out-of-bound reconciliation; negative and fabricated CPA; zero-to-null or null-to-zero coercion → **reject**.
6. Marine with invented `endDate`, any non-event expiry, incomplete voyage/consignment identity → **hold**, **never Motor**.
7. Sompo proposal transcription conflicting with certificate schedule; broken multi-line chassis mapping; incorrect CNG/add-on/CPA splits → **hold**.
8. Oriental ambiguous vehicle engine/chassis, incorrect SIP discount, CPA vs TP overlap, double-added stamp → **hold**.
9. Repeat/duplicate policy, pre-existing customer with conflicting identity or machine/vehicle ownership, later concurrent terminal attempt → canonical reject without side effects.
10. Replay known-good ICICI/Tata/NIA/IFFCO/Godigit/other active source samples before/after candidate addition; expect unchanged output and routing. New candidates must never modify existing parser modules.

## Inactive integration protocol

1. Load read-only current PDF bytes through approved protected server/storage connection (not a public URL); compare SHA-256 and current metadata to locally held privately supplied original. Sensitive path/hash mapping stays **outside** GitHub and CI logs.
2. Independently validate signed byte range/date and trust status, and enforce existing insurer-specific business rule.
3. Route by **top-of-original-PDF issuer + specific product title**, then exact five-intake admission. Keep all unmatched cases on existing protected paths; do not activate active workflow `0uGscm0WUegvxa6V`.
4. Compare each extracted field with original schedule *and* product source; record evidence page/label and immutable current-document fingerprint. No policy writes or booking calls.
5. Run adversarial tests and active-parser regression. Publish de-identified results, field coverage and errors to PR #5461; propose actual shared dispatch diff separately to coordinator.
6. Never treat `ok:true` as auto-booking. Five source candidates remain `autoBookAllowed:false` pending Agent A canonical gates and coordinator authorization.

## Owned code and proven tests

- `infra/n8n-local/extensions/agent-c-five-layout-native-source.mjs`
- `infra/n8n-local/extensions/agent-c-source-candidate.mjs`
- `infra/n8n-local/tests/agent-c-five-layout-native-source.test.mjs`
- `infra/n8n-local/tests/agent-c-source-candidate.test.mjs`
- `infra/n8n-local/tests/agent-c-coordinator-admission-contract.test.mjs`

Coordinator PR #5462 added dedicated Node 22 CI and exact intake→insurer/product mismatch tests; both dedicated Agent C CI and web-portal verification were green on `3f4dd944fcfae1befee91be67de7ebb4637a2b80`. These do **not** cover protected inactive n8n or live original-PDF end-to-end.


## Final coordinator handoff update — 3 Dec 2026

Coordinator review `6165777143` on root PR #5459 selected **Marine Option B / manual review** for the current release. Agent B **should still replay the real Marine PDF in the inactive workflow solely to validate source extraction and its `expiryType="end_of_voyage"` hold path**; do not route that successful extraction to any automated canonical claim or create an artificial `endDate`. The four other candidates remain extraction-only pending canonical authorization. This is a binding release disposition, not a proposed choice.

Full web CI [run 47062660394](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47062660394) is **SUCCESS** on prior handoff commit `6b8e9feeca43905716021a356af98cb52625b9e6` (dedicated Agent C Node22 CI `47062660111` also SUCCESS). Separate inactive n8n binary/signature/identity and known-good parser tests remain unexecuted by Agent C.

Agent B should return a de-identified per-intake report of source bytes currentness, signed document verification, mapped mandatory fields with page evidence, premium equation, known-good regression, and any held fields. **Do not include private Storage paths, original PDF data or hashes in public GitHub discussion.**

## Reopened Agent C parser enrichment — 3 December 2026

Use the **additive** `parseAgentCCanonicalSourcePages(pages)` export from `infra/n8n-local/extensions/agent-c-five-layout-native-source.mjs`; it calls the accepted native five-layout parser and adds source-linked risk/vehicle/property/cargo/financial evidence via `agent-c-canonical-source-enrichment.mjs`. The original `parseAgentCNativePages` remains backward compatible and its exact-insurer intake admission gate is unchanged.

The enrichment adds `sourceRisk`, `sourceEvidence`, `baselineFieldEvidence`, `sourceTaxHeads` (null where not printed), `canonicalReviewDraft`, `canonicalExternalBlockers` and `extractionIssues`. **Nothing sets `autoBookAllowed:true`.** Critical tax/net/OD/TP source conflicts now return `ok:false`.

Private original-page-text replay yielded **5/5 matching parser candidates** with actual source risk fields; source financial equations match all five. This is not a protected current-source Storage binary identity check or n8n execution. Detailed per-intake report: `infra/n8n-local/AGENT_C_FIVE_INTAKE_CANONICAL_READINESS_20261203.md`.

**Agent B requested action:** Integrate this export into a **separate inactive** workflow only, replay all five protected original PDF binaries from the authorized current source, compare page labels and per-field evidence, test changed source tax/CPA/policy/product/IDV/GST/add-on tamper cases, and prove existing known-good routes unchanged. Return de-identified 5-row checks. Do not edit shared active workflow or book policies.

**Known source limit:** Universal Sompo prints a total GST but individual named GST heads as empty quoted entries. No claim of IGST/CGST/SGST split is made, and tax heads remain null pending accepted canonical accounting evidence. Oriental explicitly prints IGST; other heads remain unknown/null. IFFCO rows print all heads and can source-certify zeros. Marine remains coordinator-mandated manual review despite successful extraction.
