# Agent C — Five-intake exact source → canonical readiness (3 Dec 2026)

**Status: extraction improvements implemented and replayed on five privately uploaded original PDF source texts. No intake is authorized for automatic booking.** This file contains no uploaded PDFs, raw policyholder details, source hashes or private Storage URLs.

## Executable Agent C code

- `infra/n8n-local/extensions/agent-c-five-layout-native-source.mjs`: original independently distinct five-layout native-text parser and `parseAgentCCanonicalSourcePages(pages)` additive entrypoint.
- `infra/n8n-local/extensions/agent-c-canonical-source-enrichment.mjs`: source-page-backed product risk extraction, individual printed GST heads without guessing, premium subcomponent reconciliation, explicit discrepancy blocking and **review-only** canonical mapping.
- `infra/n8n-local/extensions/agent-c-source-candidate.mjs`: unchanged strict exact intake/insurer/product/line admission and no booking authorization.
- `infra/n8n-local/tests/agent-c-canonical-source-enrichment.test.mjs`: positive, negative/tamper, source evidence, financial conflict and cross-version compatibility tests; included in dedicated Node 22 workflow `.github/workflows/verify-agent-c-layouts.yml`.

**Source-native replay:** Re-read uploaded original PDFs pages 1–3 privately, evaluated current committed source parser + enrichment together, and checked each source layout/mapping/financial rule. Five of five returned `ok:true` on original page texts, with no fabricated input. This was an isolated in-memory V8 replay, **not** an inactive n8n original PDF workflow or verified production Storage byte replay. The PDF files' embedded signatures were separately verified locally using `pdfsig`; trust-chain and exact current production bytes remain unverified. All `signatureCryptographicallyVerified` and `currentProductionPdfIdentityVerified` fields correctly remain `false` until an independent authorized verifier attests exact bytes.

| Intake | Extraction completeness on original uploaded schedule | Source evidence | Financial reconciliation | Inactive n8n original PDF result | Canonical onboarding blocker | Ready for authorized auto-booking test? |
|---|---|---|---|---|---|---|
| `PIR-261202-41FF80` — IFFCO CPM | **Source extraction pass**: insured/policy/dates, machine type, model/year, engine, serial/chassis, financer, all-India location, seven printed cover/limit rows and excluded activities, printed broker code. Additional risk fields are source-backed, not Motor. | Original upload page mapping present. Uploaded CMS valid; production hash **NOT** verified. | Net ₹14,830 + IGST ₹2,669.40 = gross ₹17,499.40. Correct full IGST row, no OD/TP. | **Not run for Agent C case** (Agent B exclusively). | Non-Motor unattended creator not authorized; customer/phone/partner/product-master and current-PDF identity resolved by Agent A/coordinator. | **NO** |
| `PIR-261202-9A7F7D` — IFFCO Flexi Property | **Source extraction pass**: premises, occupancy, plant-and-machinery insured value, specified fire/earthquake/terrorism/storm-flood covers, no selected add-ons, base/add-on premium and broker code. No vehicle creation. | Uploaded source page evidence present; production hash **NOT** verified. | Net ₹816.49 + IGST ₹146.97 + rounding −₹0.46 = printed gross ₹963.00. | **Not run**. | Independent Non-Motor path, insured/customer/source authorization, product-master and current-PDF identity. | **NO** |
| `PIR-261202-D95E82` — Universal Sompo Private Car Package | **Source extraction pass**: car model/make/variant, CNG, year, engine, wrapped chassis, registration, IDV, basic OD/TP, CNG OD/TP surcharges, paid-driver liability, two named add-ons and zero charged CPA. | Uploaded source page evidence present; production hash **NOT** verified. | OD ₹7,909 + TP ₹2,204 = net ₹10,113; GST ₹1,820; gross ₹11,933. Two add-on source premiums total ₹2,366. **GST head fields are printed as empty quote markers; actual CGST/SGST/IGST individual allocation is NOT independently shown.** Do NOT infer allocation. | **Not run**. | Motor product/partner/customer/duplicate/source authorization. **Itemized GST head assignment needs insurer invoice evidence or an approved canonical rule that accepts only total GST**; no guessing. | **NO** |
| `PIR-261202-C18AE5` — Oriental Misc Class D | **Source extraction pass**: registered plate, wrapped engine/chassis, SONALIKA model, body, year, fuel, GVW, seating, displacement, hypothecation, nominee, deductible, basic OD, SIP discount and CPA. | Uploaded source page evidence present; production hash **NOT** verified. | OD ₹1,066 + TP ₹7,637 = net ₹8,703; IGST ₹1,567; gross ₹10,270. Insurer's discounted OD has −₹0.40 inner rounding; **printed stamp ₹0.50 is not payable a second time**. Only IGST head is explicitly shown, other heads left `null`. | **Not run**. | Motor canonical Class D vehicle/product mapping and current-PDF/customer/authority/duplicate checks. Do not invent ordinary car/tractor category. | **NO** |
| `PIR-261202-26A988` — IFFCO Marine Specific Voyage | **Source extraction pass**: policy identity/dates, origin/destination, container/transit, consignment/invoice/lorry details, JCB cargo count, printed goods value and scheduled sum insured as **separate different amounts**, coverage terms/excess, tax/stamp. | Uploaded source page evidence present; production hash **NOT** verified. | Net ₹4,600.02 + IGST ₹828 + stamp ₹1 − ₹0.02 rounding = gross ₹5,429. | **Not run**. | Coordinator's Option B binding: typed event-based expiry unavailable; **MANUAL REVIEW ONLY**. No calendar expiry. | **NO — manual release hold** |

### No-source invention policy

- The PDFs supply policy/insured names and many risk fields, but do not provide a uniformly verifiable unmasked policyholder mobile number or existing INSUREIT customer UUID; do not create fictitious contact details. Canonical customer matching must be performed with protected customer records by Agent A.
- PDF broker identifiers are extracted, **not** automatically trusted as application source/partner/intermediary master foreign keys.
- Current Storage object SHA-256 vs uploaded original is **not independently matched**; production extraction queue fingerprints were `NULL` at last read-only check. The private offline SHA-256 utility exists, but only an authorized actor with protected current production bytes can finish this check.
- Real document CMS and signing timestamp must be reverified from the exact currently stored bytes under the insurer-specific issuance-date rule. Printed signature annotation is evidence to compare, not a substitute.
- Sompo tax head split cannot be reliably extracted where source fields are literally empty. Any live source invoice/addendum or approved product-specific tax-accounting rule must be provided by authorized coordinator; never infer tax heads from a GSTIN or a rate alone.
- Non-Motor `apps/web-portal/lib/non-motor-policy-creation-engine.ts` expects a reviewer assignment, explicit product/category, calendar term, existing/verified customer and authorized phone; it is **not** an autonomous unassigned intake finalizer. Motor and Non-Motor booking authorization are solely Agent A/coordinator's scope.
- Existing parser code is preserved. The additive entrypoint returns a non-bookable canonical **review** draft and cannot itself route or activate an n8n workflow.

### Remaining exact external execution / ownership

**Agent B**: Execute all five originals in an **inactive** n8n workflow, with native PDF extract, signature/bytes read and source-field replay, negative insurer/product/risk/GST fixtures and known-good active-parser regression. Return redacted 5-row results and any field label differences for Agent C to fix.

**Agent A**: Validate review-only mapping against protected Motor canonical field set and new **separate** Non-Motor engine; specify product master/vehicle category, actual customer/partner/phone resolution, derivative TP term semantics, signed issuance time, tax head handling, duplicate/ownership/terminal ledger and booking-transaction safeguards. Marine remains manual.

**Coordinator**: Verify actual protected current Storage PDF SHA-256 and release order. No production mutation, booking, merge, deploy or active n8n activation from Agent C.

**Exit criterion for Agent C**: Real original PDF extraction-side coverage + negative tests proven in inactive workflow and Agent A's required field contract explicitly satisfied. Until B/A return evidence, parser-source replay is passed but overall auto-onboarding readiness is **not** established.

---

## Coordinator live integration checkpoint — 3 Dec 2026 (reopened follow-up)

**Actual code corrections since initial report:**
- The source admission gate incorrectly required `sumInsuredPaise` even for the two Motor layouts whose real source parser emits `idvPaise`. It now accepts positive verified Motor IDV as the source amount, rejects conflicting simultaneous IDV/sum-insured values, and still requires independently printed `sumInsuredPaise` for all three Non-Motor layouts. Dedicated positive/negative Node tests added.
- New `assessAgentCParsedOriginal` re-parses the authenticated current original page texts and compares any caller-supplied fields/financial values to those source-derived outputs; rejects missing signed-byte/current-document attestation and preserves Marine manual review, without ever making a booking call.
- New `agent-c-inactive-replay-preview.mjs` returns **sanitized, non-PII, no-write** extraction/financial/admission status for all five. `node infra/n8n-local/tests/agent-c-generate-inactive-code.mjs` generates a self-contained Code-node script for **Agent B's inactive workflow only**; not deployed. Tests verify compiled bundle, no-network/read-only output and Marine hold. Old native parser and production routes remain untouched.

**B's connected n8n workflow discovery:** `Oum88IdV3q25yJwW` is inactive (8 nodes); the inspected actual manual execution IDs `4112–4127` and `4140–4149` validate Agent B's United India source/negative families. **They are NOT Agent C five-PDF replay evidence.** This workflow currently uses `Extract Original PDF (TEST ONLY)` with `joinPages=true`, which loses actual per-page evidence attribution. Agent B must preserve an ordered array of real individual page texts (`item.json.pages`) in its inactive test branch to truthfully record page evidence. Five Agent C n8n execution IDs remain **not available**, and their inactive n8n status is **NOT TESTED**. Requested directly from B on PR #5461.

**A's canonical environment:** The connected INSUREIT Supabase account currently exposes `Insureit_Web` (production) and `Parts Connect Portal`, with **no distinct disposable INSUREIT test project visible**. This does not exclude an externally provisioned sandbox; Agent A/coordinator must identify an approved nonproduction booking database and canonical contract before a safe booking transaction is possible. Requested directly from A on PR #5460. No production booking experiment is authorized.

**Marine actual disposition:** Coordinator decision remains **MANUAL ONLY**; latest read-only production check still shows `status=processing`, `processing_lane=automation`, `queue_state=unsupported`, **no assigned reviewer**, no final policy and no extraction fingerprint. Thus manual decision has NOT yet been executed as an authorized reviewer-routing transaction. No Agent C production mutation permitted. Agent A/coordinator owns actual manual route after source verification.

**Per-intake integration readiness (unchanged auto-booking test status):**
| Intake | Source field/risk/financial extraction | Current production source fingerprint | B inactive PDF execution ID | Canonical dry-run | Exact blocker / owner | Automatic booking test approved |
|---|---|---|---|---|---|---|
| `41FF80` CPM | Original uploaded source replay **PASS** | NULL / hash unverified | **None** | **Not performed** | B protected PDF replay; A Non-Motor autonomous transaction + customer/partner; coordinator source identity | **NO** |
| `9A7F7D` Flexi Property | Original uploaded source replay **PASS** | NULL / hash unverified | **None** | **Not performed** | B protected PDF replay; A Non-Motor autonomous transaction + customer/partner; coordinator source identity | **NO** |
| `D95E82` Sompo Car | Original uploaded source replay **PASS**, Motor IDV admission corrected | NULL / hash unverified | **None** | **Not performed** | B PDF replay; A canonical Motor/insurer product/identities and approval of **unprinted GST head split**; coordinator source identity | **NO** |
| `C18AE5` Oriental Class D | Original uploaded source replay **PASS**, Motor IDV admission corrected | NULL / hash unverified | **None** | **Not performed** | B PDF replay; A correct Class D vehicle/product master + customer/partner; coordinator source identity | **NO** |
| `26A988` Marine Voyage | Original uploaded source replay **PASS**, voyage-event preserved | NULL / hash unverified | **None** | **Not applicable** | B extraction replay; coordinator/A actually route authorized **manual review** (no assigned reviewer yet) | **NO — manual hold** |

**Overall:** Agent C-owned admitted source parsing defects corrected and tested, but **0/4 end-to-end nonproduction canonical auto-booking proofs** and **0/5 original-binary Agent C inactive n8n runs** exist as of this checkpoint. No claim of task-wide completion. No live workflow, SQL, deployment, merge, or policy-booking mutation.


### Current website dispatch contract blocker (read-only, product-specific)

Inspection of main's `apps/web-portal/lib/policy-nontata-commercial-n8n.ts` (Insurer union and `insurerForText`) confirms there is currently **no native Universal Sompo Private Car or Oriental Miscellaneous Class D source parser ID/route**. The existing IFFCO classifier requires `COMMERCIAL VEHICLE CERTIFICATE` and cannot accept IFFCO Contractors Plant & Machinery or Flexi Property Non-Motor products. The generic `policy-intake-n8n-validation.ts` branch is specifically ICICI 3005/OD and cannot lawfully be repurposed as a generic Agent C response contract. These are **shared web dispatcher and canonical-admission blockers owned by Agent A/coordinator with Agent B n8n**, not a reason to modify working allowlists in Agent C's isolated branch. Requiring an exact new product route prevents accidental cross-insurer admission.

Agent C provided a fully self-contained **sanitized read-only n8n Code-node adapter generator** under `tests/agent-c-generate-inactive-code.mjs`; Agent B can generate it in a local checkout and put it in its **inactive** test workflow. The adapter does not expose source PII or authorize booking. The actual n8n workflow still requires B-owned page-preserving extraction and five original-binary replay. Integration instructions are on PR #5461; A's missing Motor/Non-Motor web contract is recorded on PR #5460. This checkpoint is **not** a claim that the four automatic booking paths have been tested end-to-end.

---

## Exact executable source→web / existing Non-Motor creator mapping checkpoint (3 Dec 2026)

**Additional code tested in this branch, no live dispatcher modifications:**
- `extensions/agent-c-web-review-candidate.mjs` + `tests/agent-c-web-review-candidate.test.mjs`: separate exact-five non-bookable `agent-c-web-review-v1` source-to-web field contract (Motor IDV and zero CPA, printed tax/rounding, structured engineering/property/marine risk, source-page hints, no guessed TP dates, no invented Oriental master class).
- `extensions/agent-c-non-motor-manual-contract.mjs` + `tests/agent-c-non-motor-manual-contract.test.mjs`: actual field mapping to `NonMotorPolicyPayload` in `apps/web-portal/lib/non-motor-policy-creation-engine.ts`. It returns **a preview with unresolved fields set to null, not an executable booked policy**. The manual creator expects reviewer assignment, source intermediary/lead, insurerId/category, and verified customer/phone, none automatically evidenced by the PDF.
- `extensions/agent-c-inactive-replay-preview.mjs` accepts Agent B's existing `joinPages:true` `item.json.text` for extraction smoke replay **without** page-proof or source admission. Independently verified original `item.json.pages` is still required for source identity certification.

Original privately uploaded PDF page-text replay using current code (no synthetic data filled) yielded **5/5 valid review-only web candidates**. The relevant field counts were CPM 7 standard web fields / 15 source-derived manual-creator risk values; Flexi 7 standard fields / 10 risk values; Sompo 22 Motor standard fields; Oriental 21 Motor standard fields; Marine 6 policy fields / 8 risk values (manual only). All five source premium identities reconciled. No source attestation or booking authorization was returned from this replay.

The three Non-Motor source→existing manual-creator preview checks produced:
| Intake | Money equation from actual original | Payload field mapping | Missing authorized/canonical values and owner | Actual n8n ID | Nonproduction booking |
|---|---|---|---|---|---|
| CPM `41FF80` | 14830.00 + 2669.40 = 17499.40 | Source complete risk, dated end | A/coordinator: customer type/phone/ID, intermediary/RM/lead, insurerId/category/status, assigned reviewer, secure autonomous Non-Motor transaction | **None** (Agent B) | **Not executed** |
| Flexi `9A7F7D` | 816.49 + 146.97 − 0.46 = 963.00 | Source complete risk, dated end, separate rounding retained | Above + **−0.46 payable-rounding accounting rule** (Agent A/coordinator) | **None** (Agent B) | **Not executed** |
| Marine `26A988` | 4600.02 + 828.00 + 1.00 − 0.02 = 5429.00 | Event term retained; **endDate=null** | Coordinator decision B: authorized **manual-only** routing, reviewer currently absent; cannot call calendar creator | **None** (Agent B) | **Disallowed** |

Motor/Non-Motor canonical **business authorization** is outside Agent C's source parser. For Sompo the original full **five-page** PDF was independently examined: pages 2 and 4 both print a total GST ₹1,820 but CGST/SGST/IGST amount cells are all blank quoted placeholders. It is source-impossible to certify an itemized head allocation from this original; Agent A must authorize a total-only accounting rule or require an insurer invoice. For Oriental, source-defined Misc Class D is **not yet a validated vehicle master foreign key** and independent TP term evidence is not printed.

**Actual Agent B inactive n8n execution IDs** for these five: none verified as of this checkpoint. Workflow `Oum88IdV3q25yJwW` remained inactive; its observed executions `4150–4152` were not Agent C original PDF positive replays. Agent C has made no edits or executions in Agent B's workflow. **Actual nonproduction canonical booking transactions** for the four potential candidates: 0/4; a disposable PostgreSQL CI pattern exists in Agent A's separate PRs #5465/#5466, but this Agent C bridge has not invoked/impersonated Agent A's finalizer. Current source SHA-256 verification is coordinator-owned and pending.

**Not complete:** code and isolated source-to-review-contract mapping pass, but no authorized end-to-end automatic booking can be claimed. Continue only corrections to Agent C-owned fields when B returns exact inactive original-PDF execution mismatches or A reports concrete canonical field mismatches. No shared n8n/web dispatcher edit or production mutation.

---

## Agent D / Agent E executable canonical integration checkpoint — 3 December 2026

**Authoritative source-side module added:** `infra/n8n-local/extensions/agent-c-agent-d-nonmotor-evidence.mjs`, with 5 focused positive/negative tests `infra/n8n-local/tests/agent-c-agent-d-nonmotor-evidence.test.mjs` on Node 22 CI. This is a **no-write** source evidence envelope compatible with Agent D's `agent_d_nonmotor_certified_source` input column names, except for documented D-owned schema constraints. It deliberately leaves document ID, SHA, fingerprint, operator/partner/RM/customer/insurer foreign keys and issuance-verification provenance null; these can ONLY come from a separate trusted private source verifier.

**Independent actual-original replay (not synthetic source):**
- CPM `41FF80`: original source sum insured **685000000 paise**, net **1483000**, IGST **266940**, rounding **0**, gross **1749940**. All seven equipment coverage limits individually sourced; original explicitly prints `Premises/Project Site:` with **no project name**, while equipment model, serial, engine, financier and `Risk Location: ALL OVER INDIA` are present. D currently requires `risk.projectName`, which cannot be truthfully invented.
- Flexi `9A7F7D`: original sum insured **78470000 paise**, net **81649**, IGST **14697**, rounding **−46**, gross **96300**. D candidate SQL currently checks `gross_paise=net_paise+igst_paise`, which incorrectly rejects this insurer's real −46 paise gross adjustment. Adapter preserves `rounding_paise=-46` as a separate source value rather than mutating net/tax/gross.
- **Both** original issuance dates are November 2026 (CPM 25 November, Flexi 20 November). Agent D's candidate SQL requires current-month issuance (`date_trunc('month',issuance_date)=date_trunc('month',today)`). On 3 December 2026 this rejects both; requires authorized previous-month issuance policy/date approval or a genuine hold, not changed source dates.

These three discrepancies were sent directly to **Agent D PR #5474** for owner-resolved SQL / canonical-rule changes and **Agent E PR #5473** for exact-source disposable PostgreSQL 16 adversarial tests. **Do not interpret the positive synthetic Agent D PostgreSQL fixtures as the real November CPM/Flexi originals being bookable.** Actual source-side adapter replay returns both `ok:true`, `moneySourceReconciled:true`, and specific `agentDSqlCompatibilityHolds`. Neither is `certifiedForDatabaseInsert` or `autoBookAllowed`.

### Five-case updated evidence / real execution scoreboard

| Intake | Actual privately uploaded original → Agent C source/map | Independent current production PDF SHA | Agent B inactive original PDF execution ID | Agent D canonical transaction on exact source | Agent E independent disposable PostgreSQL exact-case test | Blocking owner / exact next action | Authorized automatic test |
|---|---|---|---|---|---|---|---|
| `PIR-261202-41FF80` CPM | **PASS** all cover limits, engine, serial, sum/net/IGST/gross; no printed project name | **Not verified** (coordinator) | **None** | **Not passed for actual source**; projectName + November issuance SQL guards | **Not yet evidenced** | D: accept model/serial/risk without invented project name if business permits; approve November issuance; B: 1 original inactive run; E: exact PG | **NO** |
| `PIR-261202-9A7F7D` Flexi | **PASS** premises/coverages; −46-paise rounding preserved | **Not verified** | **None** | **Not passed for actual source**; D gross check and November issuance SQL guards | **Not yet evidenced** | D: signed rounding preservation + authorized earlier issuance; B: original inactive run; E: exact PG | **NO** |
| `PIR-261202-D95E82` Sompo | **PASS** private car, zero CPA, net+tax gross | **Not verified** | **None** | **Not exercised through Motor finalizer** | **Not yet evidenced** | D: canonical Motor route, total-GST-only rule or genuine invoice hold, verified TP period/partner/customer | **NO** |
| `PIR-261202-C18AE5` Oriental | **PASS** Class D vehicle/source title; IGNORE printed ₹0.50 stamp for payable | **Not verified** | **None** | **Not exercised through Motor finalizer** | **Not yet evidenced** | D: verify Class D product/vehicle master, independent Motor coverage/ownership; B: inactive original run | **NO** |
| `PIR-261202-26A988` Marine | **PASS** cargo/voyage event; event end, no calendar date | **Not verified** | **None** | **Disallowed (manual only)** | **Must prove no auto-booking** | Coordinator: approved manual-reviews workflow + assigned authorized reviewer; B: original extraction run; E: negative Marine hold | **NO — MANUAL** |

**Agent B current inactive workflow:** `Oum88IdV3q25yJwW` remains inactive, its latest visible runs at this checkpoint are `4150`–`4152` for non-Agent-C cases. **0/5 Agent C original-PDF execution IDs verified**. It has `joinPages:true`; C's adapter safely permits merged-text smoke extraction without claiming page evidence, and refuses certified admission until actual individually preserved pages and trusted current signed bytes are provided. No Agent C changes to Agent B's inactive workflow were made.

**No four-case completion claim:** 0/4 actual automatic policy booking transactions on source-specific canonical contracts, 0/5 B inactive original-PDF proof, 0/5 current production Storage SHA proof. Source-side D-envelope incompatibilities are now demonstrated and assigned to Agent D/E. No production mutations, deployment, active workflow changes or main merge.

---

## Exact four-case Agent D + independent Agent E integration — 3 December 2026 (current)

**Executable additions on Agent C-owned branch** (NOT a production source-certified evidence write):
- `extensions/agent-c-agent-d-nonmotor-evidence.mjs` + `tests/agent-c-agent-d-nonmotor-evidence.test.mjs`: maps the two true original policy PDFs to the **Agent D #5474 atomic PostgreSQL candidate's own field and money column names**. Preserves exact source paise, seven CPM cover limits, page evidence, and `rounding_paise`; leaves source credential/actor/customer/master foreign keys null.
- `extensions/agent-c-agent-d-motor-preflight.mjs` + `tests/agent-c-agent-d-motor-preflight.test.mjs`: maps Sompo and Oriental to **Agent D #5472's own `AGENT_D_CASES` exact source product identifiers** and `evaluateAgentDCanonicalRoute`-shaped metadata. Its protected actor/source/master/ledger flags are **all false** pending authorized independent checks; `taxBasisVerified=false` until source-specific approval. Neither module can call a finalizer or claim policy booking.
- Both tests are included in `.github/workflows/verify-agent-c-layouts.yml`. Coordinator branch remains draft, not merged.

**Original privately supplied PDF page-text replay: 4/4 source-to-D payload candidates parse correctly** (two Non-Motor and two Motor), with no synthetic value substitution or booking. Five original PDF signatures / exact current production object bytes remain independent certification requirements, and Agent B has not returned five original inactive n8n execution IDs. Latest confirmed inactive B executions for the connected workflow were 4150–4152 for other cases.

| Intake | Exact source→Agent D compatibility test | Unresolved owner-specific contract discrepancy | Independent Agent E disposable PostgreSQL exact-original result | Agent B actual original PDF inactive execution ID | Current auto-booking test clearance |
|---|---|---|---|---|---|
| CPM `41FF80` | **PASS source envelope**; `net=1483000`, `igst=266940`, `gross=1749940` paise; sourced risk location, model, serial, 7 cover limits | **Agent D #5474:** PDF's `Premises/Project Site:` is blank; SQL requires `risk.projectName`; also SQL rejects November 25 issue date on December 3. Need business-approved risk fields/previous-month approval; can't invent project name or alter issuance | **Not demonstrated** | **None** | **NO** |
| Flexi `9A7F7D` | **PASS source envelope**; `net=81649`, `igst=14697`, `rounding=-46`, `gross=96300` paise | **Agent D #5474:** SQL `gross=net+igst` cannot represent actual −46 rounding, and current-month gate rejects Nov 20 issue. D must change schema/authorized date rule or hold | **Not demonstrated** | **None** | **NO** |
| Sompo `D95E82` | **PASS source→D Motor preflight mapping**: `verifiedProduct='sompo_private_car'`, source IDV + zero CPA, net=1011300, tax=182000, gross=1193300 | **Agent D / Coordinator:** verified source has total GST only; printed individual tax heads blank, no authorized per-head rule; independent TP period, customer/partner/master/actor/source and duplicate gates remain | **Not demonstrated** | **None** | **NO** |
| Oriental `C18AE5` | **PASS source→D Motor preflight mapping**: `verifiedProduct='oriental_class_d'`, source registration/class, net=870300, IGST=156700, gross=1027000; separately printed 50-paise stamp excluded from gross | **Agent D:** Class D canonical vehicle/product master and TP/ownership verification require authenticated evidence; no guessed master FK | **Not demonstrated** | **None** | **NO** |
| Marine `26A988` | **PASS original extraction**, typed `end_of_voyage` | Coordinator Option B: **manual-only**. Authorized reviewer not yet assigned; do not feed calendar Non-Motor or auto finalizer | Must prove **negative auto-booking hold** | **None** | **DISALLOWED** |

**Direct PR owner handoffs:** Exact D SQL source bugs and improvements posted on **Agent D #5474**, Sompo/Oriental preflight on **Agent D #5474**, independent adversarial source money/issuance/unknown GST vectors posted on **Agent E #5473**. Agent B #5461 has the generated no-write inactive Code node, separate pages requirement, and exact five-input request. **No actual 4/4 source-certified policy booking occurred**, and no private source data/hashes are committed in this file.

---

## Latest verified cross-agent contract state — authoritative update, 3 December 2026

**Supersedes earlier D SQL incompatibility statements** about Flexi rounding and CPM missing project name. Agent D PR #5474 at **`e9583fef0f462c4ce147ed3eb21e845133a408a9`** now includes separately printed, bounded signed `rounding_paise`, checks `gross=net+igst+rounding`, and requires actual equipment serial/machine type/risk location rather than a fabricated project name. It also requires exact source `risk.riskPremises` and `risk.occupancy` for Property.

**New actual Agent C fixes:** `agent-c-agent-d-nonmotor-evidence.mjs` now emits `risk.machineType`, `risk.equipmentSerial`, `risk.riskLocation` for CPM and `risk.riskPremises`, `risk.occupancy`, `risk.riskLocation` for Flexi, while retaining all cover limits, original project-site null, and Flexi −46 paise. Source-admission/regression tests updated accordingly.

**Replayed both privately uploaded original PDF page texts** through the updated exact Agent C → D source envelope (no synthetic data): CPM `ok:true`, `net=1483000`, `igst=266940`, `rounding=0`, `gross=1749940` paise; Flexi `ok:true`, `net=81649`, `igst=14697`, `rounding=-46`, `gross=96300` paise. After these fixes the **sole detected current D SQL rule conflict for both** is `agent_d_current_month_only_issuance_gate_rejects_original`: verified original issue dates in November (25th/20th), but Dec 3 candidate SQL rejects issuance outside current month. **Agent D/coordinator must establish authorized previous-month issuance approval or hold**; Agent C cannot change signed source dates. D's synthetic current-date PG successes must not be mistaken for actual original-source policy booking.

**Source-to-Agent D Motor preflight also implemented**: `agent-c-agent-d-motor-preflight.mjs` + dedicated tests, with Sompo `verifiedProduct=sompo_private_car`, Oriental `verifiedProduct=oriental_class_d` and source-back money, vehicle, true zero CPA and separate printed stamp where applicable. The module deliberately sets all trusted source, master, customer/partner/actor/ledger, tax-policy and TP-period verification booleans to **false**; no authorized Motor finalizer is invoked. Source and test vectors were delivered to Agents D and E directly on PRs #5474/#5473.

| Intake | Current original-source mapping | Agent B inactive n8n original run | Agent D exact-source canonical compliance | Agent E exact-source disposable PG transaction | Authorized release |
|---|---|---|---|---|---|
| `41FF80` CPM | PASS; complete printed risk/money and correct D keys | **None** | Source producer shape fits updated D risk/money; November issuance rule still rejects actual original, plus trusted actor/identity/Storage certification | **Not demonstrated** | NO |
| `9A7F7D` Flexi | PASS; -46 paise rounding correctly modeled in latest D contract | **None** | Rounding/risk field mismatches resolved; November issuance rule still rejects actual original, plus trusted actor/identity/Storage certification | **Not demonstrated** | NO |
| `D95E82` Sompo | PASS; exact Motor D preflight product, IDV, zero CPA, total tax | **None** | Unprinted individual GST heads; approved total-only tax rule, independent TP dates and Motor master/identity proof still missing | **Not demonstrated** | NO |
| `C18AE5` Oriental | PASS; exact D product key, Class D printed, IGST, stamp exclusion | **None** | Class D master and TP/ownership/source authorization required | **Not demonstrated** | NO |
| `26A988` Marine | PASS; voyage-event expiry, no invented calendar date | **None** | Coordinator Option B: **manual only**; authorized reviewer routing pending | Auto-booking MUST be rejected | MANUAL ONLY |

**Last direct inactive n8n check:** Agent B workflow `Oum88IdV3q25yJwW` still inactive. Actual new executions **4153–4156** inspect as United India private-car bundled and two-wheeler liability tests, **not** these five C originals. No five actual Agent C execution IDs are known. Nonproduction original-PDF-to-policy completion remains **0/4 demonstrated**, no current-production-document SHA proof. No production mutations, live n8n edit, merge or deployment by Agent C.

---

## Latest source compatibility versus protected booking authorization — 3 December 2026

**Authoritative correction to earlier issuance-blocker notes:** Agent D #5474 **actually changed its SQL** on branch commit `d6b4bbb25dba9cbb1dfd5c902cb1e7a2e3bd0fae` to accept issue dates in the current month, or the previous month if the current Asia/Kolkata calendar day is **1–15 inclusive**, provided the issuance date is not in the future. Earlier statements that CPM/Flexi are categorically blocked by November issuance on **December 3** are **superseded**. Agent C's stale month-equality logic has been replaced with `evaluateAgentDIssuanceWindow` in `extensions/agent-c-agent-d-nonmotor-evidence.mjs`. Source money, signed rounding, and source risk JSON are unchanged. Date compatibility is not evidence of a real booking.

**Date test evidence (source compatibility only):**

| Issue date from original | Test processing date (IST calendar date) | Agent D window source preflight | Authorized booking |
|---|---|---|---|
| CPM 2026-11-25 | **2026-12-03** | PASS | **NO** — current original PDF identity, signed/queue certification, customer/partner/actor/master and safe canonical transaction pending |
| Flexi 2026-11-20 | **2026-12-03** | PASS | **NO** — same protected gates |
| CPM 2026-11-25 | **2026-12-15** | PASS | **NO** — protected gates remain |
| Flexi 2026-11-20 | **2026-12-15** | PASS | **NO** — protected gates remain |
| CPM 2026-11-25 | **2026-12-16** | **REJECT** previous-month window | **NO** — needs proper human date approval/disposition |
| Flexi 2026-11-20 | **2026-12-16** | **REJECT** previous-month window | **NO** |
| Older 2026-10-31 | 2026-12-03 | **REJECT** older month | **NO** |
| Future 2026-12-04 | 2026-12-03 | **REJECT** future source | **NO** |
| Malformed Feb 29 2026 / Nov 31 2026 | 2026-12-03 | **REJECT** invalid calendar dates | **NO** |

Both original **November** policy dates are retained exactly; no substitution of today's date. Unit tests additionally cover current-month validity, December→January rollover and 15/16 inclusion. The test suite calls the source adapter against synthetic text with the real issuance dates, and the pure date helper directly. These are **not** original-PDF n8n execution proofs.

**Status per intake after this change:**

| Intake | Original source mapping and money | Independent current live PDF SHA / signed-byte identity | Agent B original PDF inactive n8n execution ID | Agent D/E authenticated canonical PG booking | Precise remaining owner/blocker |
|---|---|---|---|---|---|
| CPM `41FF80` | PASS. Engineering risk, seven cover limits; net1483000/tax266940/rounding0/gross1749940 paise. **Date passes Dec 3/15** | **NOT verified** — coordinator/private verifier | **None returned** | **Not demonstrated on authenticated current PDF** | B: signed original inactive run with pages; D: certification/identity and actual Non-Motor transaction; E: independent exact-case disposable PG proof; coordinator: production bytes |
| Flexi `9A7F7D` | PASS. Property/occupancy; net81649/tax14697/rounding−46/gross96300 paise. **Date passes Dec 3/15** | **NOT verified** | **None returned** | **Not demonstrated** | B/D/E/coordinator same, preserve -46 paise |
| Sompo `D95E82` | PASS source Motor product/vehicle and exact total GST182000 paise; printed tax heads remain blank | **NOT verified** | **None returned** | **Not demonstrated** | D/coordinator: approved total-GST-only allocation rule or source invoice, TP coverage/verified master; B source n8n |
| Oriental `C18AE5` | PASS source Motor, Class D text, printed IGST156700 paise, 50-paise stamp NOT re-added | **NOT verified** | **None returned** | **Not demonstrated** | D: canonical Class D vehicle/product master + ownership, B/E/coordinator source/transaction |
| Marine `26A988` | PASS source Marine cargo/event expiry, no calendar endDate | **NOT verified** | **None returned** | **NOT allowed to auto-book** | Coordinator: authorized manual reviewer route; B: exact original inactive extraction; E: confirm no auto-book |

**Boundary and execution:** Source compatibility `ok:true` is merely parsed source fields conforming to Agent D's current *shape and allowed date window*. Protected certification requires actual current-PDF Storage bytes/SHA and CMS, matching queue fingerprint/revision, authorized operator, resolved customer/partner/RM, insurer/product masters, duplicate/ownership checks and independently executed disposable PostgreSQL financial/document/ledger transaction. None of those can be inferred from local parser flags. Agent C has **not** invoked `certify_agent_d_nonmotor_source_v1` or `finalize_agent_d_nonmotor_v1`, installed an active n8n node, changed production, or provided fake privileged inputs.

**Agent B inactive workflow** `Oum88IdV3q25yJwW` remained inactive at last read. Verified executions `4153–4156` cover Agent B's United India bundled/two-wheeler source cases, **not** these five PDFs; **0/5 actual Agent C original PDF n8n execution IDs** available. Requested actual executions and individual page provenance on Agent B #5461. Agent D #5474 and Agent E #5473 received the exact test matrix, with no fabricated booking claim.

**Remaining objective:** 0/4 authenticated original-PDF→n8n→canonical PostgreSQL auto-booking proofs and 0/5 protected current-source identity checks. Marine remains manual under coordinator Option B. No deployment, merge, migration, database mutation or production booking authorized.

---

## Real uploaded binaries + first actual Agent B original-PDF execution (3 Dec 2026)

**Executable source-side boundary now implemented**, NOT a new booking path:
- `extensions/agent-c-original-pdf-binary.mjs`: takes real PDF **binary bytes**, computes local SHA-256, checks PDF header/EOF/size, extracts **each page separately** using Poppler `pdfinfo` + `pdftotext`, records private per-page text SHA-256 and local `pdfsig` status, and explicitly marks all current-Storage/queue/source-authority/booking flags **false**. CLI emits no policyholder/PDF/hash details and never calls a network endpoint.
- `extensions/agent-c-original-binary-to-agent-d.mjs`: integrates binary → original page list → existing `parseAgentCCanonicalSourcePages` → **existing** Agent C-to-D Non-Motor or Motor source contract, while preserving Marine's typed manual-only expiry. CLI supports `--intake ... --pdf /private/path --today YYYY-MM-DD`; returns a redacted integration report with `n8nExecutionId:null` unless Agent B actually supplies one. **No Agent D SQL call, fake certification flags or booking side effects**.
- New actual binary negative integration tests `tests/agent-c-original-pdf-binary.test.mjs` and `tests/agent-c-original-binary-to-agent-d.test.mjs`, added to the dedicated Node22 workflow. Fixtures are explicitly synthetic; not treated as authenticated original PDFs.

**Independent local private-upload binary audit** (NOT production-object SHA proof): Compared all five uploaded original PDF **bytes** against their protected private upload manifest's SHA-256 and recorded file size, then ran real `pdfinfo`, per-page `pdftotext -raw`, and `pdfsig` locally. **5/5 upload file hashes and sizes matched**, with **48 actual source pages extracted**. No raw PDFs, private fingerprints, hashes, storage paths or policyholder details are committed. The results were:

| Intake | Uploaded original PDF bytes vs protected upload SHA | Poppler individual text pages | Local PDF signature statuses | Actual Agent B inactive execution |
|---|---|---:|---|---|
| CPM `41FF80` | MATCH local upload manifest, **not live Storage** | 17/17 | 17 signature entries valid locally; trust chain unknown | **NONE** |
| Flexi `9A7F7D` | MATCH local upload manifest, **not live Storage** | 16/16 | 16 entries valid locally; trust chain unknown | **NONE** |
| Sompo `D95E82` | MATCH local upload manifest, **not live Storage** | 5/5 | 1 entry valid locally; trust chain unknown | **4157 success** (real original binary downloaded by the existing active source path and passed as **pin data** to INACTIVE workflow; see below) |
| Oriental `C18AE5` | MATCH local upload manifest, **not live Storage** | 3/3 | 1 valid signature and 1 additional signature entry **without full validation result**; do not certify all signatures; trust chain unknown | **NONE** |
| Marine `26A988` | MATCH local upload manifest, **not live Storage** | 7/7 | 7 entries valid locally; trust chain unknown | **NONE** |

**The first actual original binary n8n run — independent live tool inspection**:
- Agent B located the current Sompo document binary from **active source-download execution 3863**, matching its protected document UUID per Agent B's report. B pinned that original binary to the **inactive** workflow `Oum88IdV3q25yJwW`, execution **4157**, which **succeeded** and extracted **5 pages / 19,554 characters**.
- Current inactive workflow's UIIC parser properly rejected `issuer_mismatch` for Sompo. This **is NOT** an Agent C parser execution in the n8n node and produced **no original-page boundaries**, because the B Extract From File node has `joinPages:true` and its output contains no page separators.
- **Agent C independently ran its current real source parser and Motor-to-Agent-D adapter in memory against execution 4157's actual extracted full PDF text**, not copied manual text. This exposed a **real defect**: the Sompo make/variant regex assumed `MARUTI 1.0 LXI` on one line while actual PDF displays MARUTI / WAGON R / 1.0 LXI on separate lines. Fixed ONLY C's source enrichment regex and added an exact layout-wrapping regression without PII. Replaying **the same real n8n execution 4157 PDF text** now yields `layout=sompo_car`, `ok:true`, make/model/variant source-present, `canonicalEnrichmentRequired=[]`, total net=1011300/tax=182000/gross=1193300 paise, `Agent D Motor preflight ok:true` with **no missing source Motor fields**. Individual GST head amounts remain **unprinted/unverified**. This **is a cross-tool real-binary extraction-to-Agent-C-source-adapter smoke result**, not full original per-page signed source certification, and not a completed booking.
- Recent inactive execution **4158** also returned 5 pages/19,554 characters, but per-document identity/queue fingerprint were **not independently established for that run** in this audit. Other latest inactive runs 4159–4162 were UIIC family and do not count as the other four C intakes.

**Demonstrated input-path blocker for 4 remaining cases**: B's current manual-trigger workflow cannot receive an original PDF in the trigger payload through `execute_workflow` (manual triggers forbid external inputs). The approved path for Sompo was **pinning the saved filesystem-v2 binary reference** from a source-download execution into the inactive test. The other four need equally verified saved binary references and page-preserving extraction in the B-owned inactive workflow. Agent C's binary CLI can be run offline on the five private uploads, but those runs do NOT create genuine n8n execution IDs, or prove present protected Storage objects match the uploads. Do not replace B's protected input with invented JSON/page strings.

**Remaining per-intake state:** CPM/Flexi source and Agent D field/date/money compatibility are established (November issuance passes Dec 3/15, rejects Dec 16); B original in-n8n execution/current source proof pending; D/E exact-current original→certifier→protected disposable PG transaction pending. Sompo has first actual 4157 binary extraction and Agent C source parsing **separately**, but no page-level attestation or approved total-GST accounting route. Oriental original upload bytes extracted locally, but current-product master and full-signature proof unresolved. Marine original upload binary extracted locally, **manual review only** and reviewer assignment still pending. **Authenticated full-path booking 0/4**; Marine manual disposition not yet executed.

**Do not confuse statuses:**
- `SOURCE PARSER VERIFIED` = C source facts and numeric reconciliation tested; local extraction may be real original.
- `ORIGINAL BINARY VERIFIED` = exact **current protected** Storage bytes tied to queue document + independent SHA/CMS and page evidence; **NOT YET** established for any five in the complete integrated chain. Local private-upload SHA equality alone is NOT sufficient.
- `CANONICAL CONTRACT VERIFIED` = producer mapping and synthetic isolated D contract tests, not authenticated certifier execution for these exact originals.
- `AUTHENTICATED FULL-PATH VERIFIED` = n8n / backend / protected PostgreSQL complete policy, finance, copy, and final intake status; **0/4**.
- `MANUAL ONLY` = Marine's release hold, not an executed reviewer-routing transaction.

No production merge, migration, deployment, active workflow edit, database mutation, policy booking or paid provisioning.
