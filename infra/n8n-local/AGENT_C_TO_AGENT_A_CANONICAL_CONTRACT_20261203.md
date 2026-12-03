# Agent C → Agent A / Coordinator: canonical product admission contract (3 Dec 2026)

**PROPOSAL ONLY.** No changes to Agent A's worker/finalizer, database schema, shared production policy code or active n8n. Parser success (`ok:true`) **never** means automatic booking eligibility. Candidate responses always `autoBookAllowed:false`.

## Common sealed candidate

The canonical consumer should accept one server-produced, verified candidate envelope (not client-defined input), with:
```ts
type SourceEvidence = {
  intakeId: string; intakeNumber: string; documentId: string;
  storageBucket: string; storagePath: string; storageVersion: string | null;
  sha256: string; extractionFingerprint: string;
  sourceSigner: string | null; signingInstant: string | null;
  signatureBytesVerified: boolean; issuanceRuleVerified: boolean;
  evidence: Record<string,{page: number; label: string; rawValue: string}>;
};
type Money = { netPaise: number; taxHeads: {CGST?:number; SGST?:number; IGST?:number; UGST?:number; CESS?:number};
  stampPaise:number; stampIncludedInPayable:boolean; roundingPaise:number; grossPaise:number };
type PolicyTerm = {startDate:string; expiry:
  | {kind:"calendar_date"; endDate:string}
  | {kind:"voyage_event"; event:"completion_of_insured_voyage"; actualEndDate:null}};
type VerifiedCandidate = {
  source:SourceEvidence; businessLine:"motor"|"non_motor";
  insurerId:string; policyProductId:string; policyNumber:string;
  insuredIdentity:{verifiedCustomerId:string|null; legalName:string; evidenceRef:string};
  term:PolicyTerm; amount:Money; sumInsuredPaise:number;
  risk:Record<string,unknown>; actorAuthorization:never; // resolved server-side
  autoBookAllowed:false;
};
```

This is an *interface proposal*, not a deployable payload. The actual type must be refined by Agent A to align with existing canonical tables, authorization and insurer master data. Do **not** equate an OCR string with a valid insurer/customer/vehicle FK. No unverified recipient ID, adviser/partner ownership or blank contact may be auto-filled. Source fingerprint is not a replacement for cryptographic current-PDF byte verification.

## Per-product canonical mapping

| Source layout | Canonical route | Never do | Additional admission checks |
|---|---|---|---|
| `iffco_cpm` | Non Motor → Engineering → Contractors Plant & Machinery | Do not create a Motor policy merely because excavator has chassis; do not misrepresent third-party-liability add-on as Motor TP | Identity and equipment ownership; serial/chassis/model/year, risk location all India, selected property/third-party sublimits and excluded activities, financier; exact tax |
| `iffco_flexi` | Non Motor → Property / Fire → Flexi Property | Do not create vehicle or treat multi-cover property value as Motor IDV | Premises, occupancy, insured item category, covered perils, deducted excess; preserve −₹0.46 rounding |
| `iffco_marine` | Non Motor → Marine → Inland Specific Voyage | **Do not invent annual/calendar expiry**; do not treat cargo vehicle as insured road vehicle | Actual voyage/consignment/invoice identity, start, origin/destination and cargo; event expiry and −₹0.02 rounding incl ₹1 stamp; hold until schema supports event term |
| `sompo_car` | Motor → Private Car Package | Do not use proposal form as definitive certificate; do not default CPA | Registration, chassis, engine, fuel CNG, make/model/variant, owner identity and legal ownership; OD 7909/TP 2204, CPA 0, add-ons 2366; exact tax |
| `oriental_class_d` | Motor → Miscellaneous Class D Package (verify vehicle category) | Do not map blindly to ordinary car/tractor policy without insurer/class master match; do not add printed stamp 0.50 twice | Source vehicle class, wrapped engine/chassis, IDV, seating/GVW, usage, nominee, deductible; explicit CPA 320, SIP discount, OD rounding −0.40 |

## Canonical authorization / transaction requirements (Agent A ownership)
- Resolve policy product master/insurer code, customer identity and authorized partner/source/office assignment on **server**; if ambiguous, manual review.
- Enforce same-document identity `intake_id + document_id + storage version + sha256 + current fingerprint` at claim **and final commit**. Source may have been replaced between extraction and booking.
- Use existing approved issuance-date rule with actual signed PDF verification. Signature integrity on a private uploaded sample is not evidence that the currently stored production object is identical.
- Enforce duplicate normalized policy number across Motor and Non-Motor (including simultaneous attempts), existing booked intake and immutable once-only terminal ledger; actor/partner/customer ownership restrictions must remain.
- Reject unknown tax heads, guessed coverage, missing insured contact, conflicting dates, invalid dates and missing product-specific risk fields. Zero (e.g. Sompo CPA=0) must be explicit, not a missing-value fallback.
- Store tax/stamp/rounding components without introducing financial drift or hiding insurer schedule's displayed payable.
- Existing manual Non-Motor creator requires `endDate` and a reviewer assigned to an `in_review` intake; **it is not an unattended auto-booking API**. A separate authorized engine or transaction-backed adapter is required.

## Marine disposition — Coordinator decision made 3 December 2026

**Option B selected for current release** (PR #5459 coordinator review `6165777143`). Exact `PIR-261202-26A988` remains **manual review, not auto-bookable**. Agent B may validate its extraction candidate only in an inactive workflow. Do not synthesize a calendar `endDate`, mutate production state to represent this decision, or use the existing calendar-based Non-Motor booking engine for Marine.

A future typed `voyage_event` expiry schema/validation/Policy Register/reporting/claims design requires a separate approved project and regression tests. No Marine canonical automated booking is in the current release. For the **other four** source layouts, existing canonical safety gates remain required; their source parser success does not prove booking eligibility. **No additional coordinator product decision remains pending for this release.**

## Release negative tests
- Two different customers with same phone but distinct names; name collision; mismatch between insurer policyholder and existing customer → refuse automatic association.
- Same policy number in another intake or policies table; concurrent booking; already terminal ledger → refuse.
- Product mismatch, source binary mutated between extraction and commit, absent signature verification, different current document ID → refuse.
- Negative, missing, inferred or unbalanced tax/stamp/rounding, omitted product-specific sum insured, missing mode/route or equipment risk → refuse.
- Marine `endDate` populated without source support or event expired incorrectly → refuse.
- Motor chassis/registration mismatch vs ownership/master; CPM serial mistakenly treated as road-registration → refuse.
- Re-run old insurer working variants and manual approvals before enabling any new intake family.

**Coordinator release gate**: Only coordinator authorizes merge, migration, flags, production claim, deployment and end-to-end finalizer tests after Agent B isolated n8n and exact-current-PDF verification. Agent C only proposes this contract.

## Reopened five-layout parser-to-canonical implementation (3 Dec 2026)

Agent C now exports `parseAgentCCanonicalSourcePages(pages)`, producing `canonicalReviewDraft` with exact source `policy`, `insured`, `motor` **or** `nonMotor`, risk, premium, itemized printed tax heads, source pages, and explicit external blockers. Its `autoBookAllowed` and `provenance.currentProductionPdfHashVerified` are **always false**. No application master foreign keys or unmasked customer phones are fabricated.

Motor review mapping:
- Sompo `D95E82`: registered plate/chassis/engine, make/model/variant/year/CNG, IDV, own damage + TP, true zero CPA, separately charged CNG OD/TP, paid driver liability, named add-ons and printed total tax. **Tax head split not printed:** require insurer invoice evidence or coordinator-approved canonical total-GST-only rule; no guessing.
- Oriental `C18AE5`: registered plate/chassis/engine, SONALIKA model, manufacturing year, fuel, GVW, seating, model/body, IDV, SIP discount, premium and owner driver CPA; IGST printed, separate stamp `0.50` **not charged in total**. Product title says Misc Class D; vehicle-class master mapping to an existing canonical category is **not evidenced** and needs Agent A approval.

Non Motor mapping:
- CPM `41FF80`: engineering equipment data (engine, serial, financier, year/model, seven cover limits and exclusions), all-India risk and premium, not a road Motor policy.
- Flexi `9A7F7D`: risk premises, occupancy, plant/machinery property sum insured, fire/earthquake/terrorism/storm-flood selected covers, add-on list, −₹0.46 payable rounding.
- Marine `26A988`: full voyage/cargo/transit/invoice data and typed `voyage_event` expiry; **manual-review-only binding Option B**, no `endDate` and no automated booking.

**Agent A required evidence:** protect product/insurer/vehicle master mapping, authorized intermediary ID and policyholder/customer matching, source-current PDF identity/CMS, duplicate conflict, customer/partner ownership, booking ledger and canonical transaction. Four prioritized intakes cannot be declared auto-bookable solely through extraction. The current Non Motor manual creator is not a service-role autonomous path; do not reuse it for unassigned automation.
