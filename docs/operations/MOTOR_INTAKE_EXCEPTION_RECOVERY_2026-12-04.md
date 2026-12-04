# INSUREIT Motor Intake Exception Recovery — Living Handoff

> **Status:** Active / investigation and implementation. **Started:** 2026-12-04 IST. **Repository:** `Frontier-Group-IT/insureit_new`. **Working branch:** `fix/motor-intake-exception-backlog-20261204`. This document is the authoritative working handoff for the current Motor exception backlog; update it after each code change, test, recovery action, and production reconciliation. Do **not** confuse diagnostic n8n execution success with a verified extraction or booked policy.

## User-approved scope and hard exclusions

- Original displayed backlog: **23 nonduplicate, unfinalized automation intakes** submitted since December 1, 2026.
- **21 Motor intakes** remain in this recovery scope; **two Non-Motor intakes are expressly reassigned to manual onboarding**: `PIR-261202-9A7F7D` (Fire/Property) and `PIR-261202-41FF80` (Engineering). Read-only production SQL on Dec 4 confirms both `processing_lane='manual'` and `policy_type='non_motor'`; do not auto-retry, requeue, change lane, or book either.
- Do not alter successful parsers, bypass source/identity/duplicate/premium checks, synthesize source evidence, or write/merge/deploy/retry live intakes without explicit controlled release/operational authorization.
- Production is read-only during code review and diagnostics. The old A/B/C/D/E isolated integration PRs are **not** a prerequisite for fixing the live intake exceptions. Work on scoped Motor changes and verify regressions before deployment.
- Counts below are dated snapshots; refresh before recovery actions. No live finalized-policy success is claimed.

## Baseline evidence (Dec 4, 2026)

Evidence sources: read-only `policy_intake_requests`, `policy_intake_ai_processing_queue`, `policy_intake_ai_auto_booking_attempts`, selected native n8n workflow `0uGscm0WUegvxa6V` execution node outputs, and Vercel production runtime log around 04:20–05:00 UTC. The n8n workflow **returns HTTP success with JSON `ok:false` for many review-only outcomes**. Live runtime logged repeated `n8n_bridge_http_failure_530` and `n8n_nontata_http_530`, with verified n8n successes later that morning. Do not infer that a 530 caused each later failure without a request-level correlation.

### 21 Motor intake-by-intake list

| Intake suffix | Queue state | Latest reviewed n8n execution | Confirmed blocker / gate | Recovery family |
| --- | --- | --- | --- | --- |
| `4A0A08` | exception | 4176 | Tata AIG: vehicle_registration_status_verified failed | Tata verification |
| `8D0360` | verified | 3771 | `canonical_booking_review`; no linked final policy | Canonical booking |
| `C18AE5` | unsupported | not verified in this handoff | Oriental Misc Class D package layout untrained | Layout training |
| `075015` | exception | 4175 | Magma registration and fuel-source evidence | Magma |
| `90CD57` | exception | 4174 (parser `ok:true`) | App queue `missing_field`, no fuel source field in saved keys | IFFCO handoff |
| `D95E82` | unsupported | 4173 | ICICI unrecognized product code | ICICI layout |
| `083DC5` | verified | 4057 | `canonical_booking_review` | Canonical booking |
| `148AAF` | exception | 4186 | IFFCO CV checks failed on this source / classifier mismatch | IFFCO classification |
| `797E39` | verified | 3885 | `commercial_identity_review` | Canonical booking |
| `BC71C0` | exception | 4187 | United India GCV make/IDV/GST/tax/layout | United India |
| `0801B5` | exception | 4188 | United India GCV make/IDV/GST/tax/layout | United India |
| `EF9191` | exception | 4184 | United India GCV make/IDV/GST/tax/layout | United India |
| `A76C08` | exception | 4183 | United India GCV incl. dates and tax/layout | United India |
| `8E1C54` | verified | 4012 | `vehicle_ownership` | Canonical booking |
| `265C52` | exception | 4185 | United India make/model, net-gross-tax, stamp | United India |
| `323CB7` | exception | 4182 | SBI make/model, OD-plus-addons reconciliation | SBI |
| `D9D0E4` | exception | 4181 | Tata AIG liability components reconciliation | Tata verification |
| `870A0B` | exception | 4180 | Magma fuel source, TP/CPA/paid driver reconciliation | Magma |
| `2A31F2` | failed | 4179 (`ok:true` with review warnings) | `worker_retryable_failure`; n8n/worker correlation needed | Bridge / worker |
| `8D97D4` | failed | 4178 (`ok:true` with review warnings) | `worker_retryable_failure`; n8n/worker correlation needed | Bridge / worker |
| `53C0E4` | failed | 4177 (`ok:true` with review warnings) | `worker_retryable_failure`; n8n/worker correlation needed | Bridge / worker |

**Not all listed n8n executions are necessarily the latest attempt across all workflows.** IDs are the most recent correlated and inspected executions from the initial incident investigation. Before any retry, match the actual current `intake_id`, `document_id`, current Storage PDF and parser revision. The four verified queue rows are *not* bookings. A parser pass is *not* an approval to override canonical review.

## Planned phases and acceptance criteria

- [ ] **P0 — Bridge and worker observability:** classify network 530, timeout, upstream response invalid, canonical lookup, OCR-sync RPC, duplicate lookup, lease-stale and other internal failures into allowlisted diagnostic categories (never raw errors/tokens/PII). Keep existing retry bounds and lease/document compare-and-set. Add regression tests proving no raw exception leaks and no booking gate changes. Check origin/tunnel health separately: `/healthz` can pass while webhook requests fail.
- [ ] **P0 — Trace new three failures:** correlate `2A31F2`, `8D97D4`, `53C0E4` to exact n8n run and application stage. Confirm human-review warnings and correct follow-up state, not an invented auto-bookable result.
- [ ] **P1 — United India (5):** compare current original PDFs with field source text; fix only trained layout recognition, vehicle identity/make/IDV and invoice IGST/stamp reconciliation under regression fixtures. Do not default missing charges.
- [ ] **P1 — Magma (2), Tata AIG (2), SBI (1), IFFCO (2):** handle each layout’s failed checks with current PDF evidence; preserve negative fixtures. IFFCO `90CD57` needs application missing-field reconciliation despite n8n passing.
- [ ] **P2 — Unsupported Motor formats:** Oriental Misc Class D `C18AE5`, ICICI unrecognized `D95E82`; add targeted classifier/parser contract with samples and negative tests. **No Non-Motor work in this milestone.**
- [ ] **P3 — Verified canonical review:** `8D0360`, `083DC5`, `797E39`, `8E1C54` — inspect exact ownership, customer, intermediary and booking preflight records individually, correct mapping defects, keep real conflicts on hold.
- [ ] **P4 — Safe deployment/recovery:** reviewed PR + passing CI; explicit production approval; controlled one-at-a-time re-extraction only for eligible Motor cases with current document identity, no duplicates, verified source and accounting/ledger postconditions.
- [ ] **P5 — AI Studio UI:** show separate parser/queue/booking statuses; exact allowlisted blocker, latest execution ID where available, last attempt and action; avoid generic ‘Processing’ for unsupported/review cases.

## Implementation ledger

| Time (IST) | Action / commit / CI | Outcome | Next step |
| --- | --- | --- | --- |
| 2026-12-04 | Created dedicated scoped Motor branch and this living handoff. | Baseline frozen. 21 Motor cases in scope; two Non-Motor confirmed manual. | Implement P0 allowlisted worker-stage diagnostics with tests; then check CI. |

## Required handoff at every fresh-agent switch

1. Read this file and the latest commits on `fix/motor-intake-exception-backlog-20261204`; check exact CI results before claiming any fix succeeded.
2. Requery current `policy_intake_requests` and queue/booking rows; distinguish `verified`, `exception`, `unsupported`, `failed`, `duplicate`, `finalized`.
3. Fetch latest n8n execution and failing node by `intake_id` **and current `document_id`**, plus Vercel worker logs. n8n `success` alone is not semantic validation success.
4. Reconfirm `9A7F7D` and `41FF80` remain manual and excluded.
5. Work only on narrow Motor fixes; always update this ledger and the remaining-count snapshot.
6. Never assert live policy booking unless its actual finalized policy, finance rows, current policy copy and ledger are independently verified.

## 2026-12-04 — P0 implementation checkpoint

- [x] Dedicated scoped branch `fix/motor-intake-exception-backlog-20261204`, tracked in draft PR [#5482](https://github.com/Frontier-Group-IT/insureit_new/pull/5482).
- [x] Added `ai-policy-onboarding-queue-error.mjs` and typed `.d.mts` module. Unexpected worker exceptions now receive an allowlisted stage/kind diagnostic and sanitized logging instead of the single `worker_retryable_failure` bucket; never persist raw errors, signed URLs, PDF text, names or policy numbers.
- [x] Added exact transport diagnostics for HTTP 530 at the extraction bridge, but **kept the canonical SQL `n8n_unavailable` queue error unchanged**. The production RPC `claim_policy_intake_ai_queue_v3` uses that exact value for the 5-to-12-attempt transient recovery rule. Structured logs may show the 530 detail; the saved queue error must not shorten retries.
- [x] Added regression test `apps/web-portal/lib/ai-policy-onboarding-queue-error.test.mjs` and `.github/workflows/verify-motor-intake-worker.yml`. Focused CI passed on previous heads (run #47270059418 and #47270445062); latest focused CI run #47270837452 passed.
- [ ] Full web portal CI: earlier run #47270059263 failed a static retry-code assertion, fixed by restoring canonical `n8n_unavailable`; run #47270445206 then passed all earlier regressions but failed TypeScript due to missing `.d.mts`, addressed in commit `e0703a82e753035ba116df82a80197b80f180900`. Run #47270837447 **in progress at checkpoint**. Do not call P0 release-ready until this job passes.
- [x] Production Cloudflare Tunnel `insureit-n8n-windows` (ID `7c83db71-8a2a-47ee-a496-f97608f64864`) was found healthy (4 connections), but its rules forwarded **only** `/webhook/insureit-policy-intake-icici-v1` to Nginx port 8787. The local source `infra/n8n-local/webhook-proxy.conf` already allows exact `/healthz` (GET only) and `/webhook/insureit-nontata-motor-pdf-candidate-v1` (POST only).
- [x] With user approval to implement the bridge fix, added those **exact two ingress rules** for both `n8n.insureit.in` and `n8n.nishant.uk` to Cloudflare tunnel configuration. Read-after-write independently confirmed 9 ingress rules, both allowed webhook paths + `/healthz` per hostname, same localhost:8787 Nginx target, unchanged admin/editor hostnames and last `http_status:404` catchall. Tunnel remained `healthy` with 4 connections. **This is a live routing change; no app deployment or database update.** HTTP 530 root cause may additionally involve local origin availability; monitor after rollout.
- [x] Production read-only SQL confirmed **21 Motor automation intakes and 2 Non-Motor manual intakes, 0/23 finalized** at this checkpoint. `claim_policy_intake_ai_queue_v3` explicitly selects `processing_lane='automation'`, providing current protection against claiming transferred manual cases. Never move or requeue manual Non-Motor cases as part of this work.

### P1 printed-source evidence already inspected (read-only)

- `265C52`, n8n run **4185**: United India GCV parser failed `vehicle_make_model_verified`, `gross_net_tax_reconciled`, and `stamp_charge_reconciled`. The original PDF text includes **multiple endorsement/accounting sections**: early zero-valued IGST/stamp lines and a later policy section explicitly printing `IGST-Others(18%): 656.00`, `IGST-Basic TP(5%): 802.00`, `Stamp Duty: 1.00`. Investigate schedule/endorsement scoping and which certificate/current section governs before patching regexes. A first-match regex may select an earlier zero; this is a hypothesis, not yet a validated correction.
- `D9D0E4`, n8n run **4181**: Tata AIG fails only `liability_components_reconciled`. Source text explicitly shows `Total Liability Premium (B) ₹3,683.00`, `Net Premium (A+B+C) ₹6,134.00`, and SGST/CGST ₹552 each. Compare liability component rows to printed B total; don't add or suppress CPA without its own printed charge.
- `323CB7`, n8n run **4182**: SBI General fails `make_model_evidenced` and `od_including_addons_reconciled`. Original PDF has a separate ADD ON DETAILS section. Require source-supported model and add-on composition before a parser adjustment.
- `90CD57`, n8n run **4174**: IFFCO parser returned `ok:true`, no failed extraction checks, but only 24 fields; `vehicle_fuel_type` is absent from both n8n fields and saved queue `field_keys`. Scanning its native PDF text did not identify a clearly labeled fuel source (generic insurance terms like “Bi-Fuel Kit” are not proof of the actual fuel). The website's mandatory-field rule requires `vehicle_fuel_type`. **Do not infer fuel from model or unselected kit coverage**; seek independent source/master evidence or approved exact insurer-specific fallback.

### Remaining immediate steps after P0

1. Check **full web CI** for latest commit and resolve any real regression/typecheck failure. Keep PR draft until CI green.
2. Verify live health response and n8n webhook origin independently (do not equate Cloudflare tunnel connection count with healthy Docker/n8n). Only after the app code is reviewed/deployed will the improved error taxonomy appear in Vercel logs.
3. Train isolated United India 5-policy variant with explicit current-versus-endorsement accounting evidence, positive/negative fixtures, and no impact to working UIIC parsers; then Magma/Tata/SBI/IFFCO grouped cases.
4. Do not retry 21 Motor cases in bulk. Confirm current document/ownership/finalized policy and transport health for each. Never reroute `9A7F7D` or `41FF80` to automation.

## 2026-12-04 — DNS, public health and environment-gate checkpoint

- The first public-health CI test used `n8n.insureit.in` and failed `ENOTFOUND`. The Cloudflare zone `insureit.in` is **pending**, with no Cloudflare-managed n8n DNS record; its configured nameservers are `jade.ns.cloudflare.com` and `trace.ns.cloudflare.com`. Do **not** infer that new tunnel ingress makes the still-pending DNS zone publicly resolvable. Changing authoritative nameservers at the domain registrar is outside this scoped Motor fix.
- Production Vercel's encrypted `INSUREIT_N8N_OCR_WEBHOOK_URL` was inspected for **hostname only**, without copying credentials: it already points at **`n8n.nishant.uk`**, not the pending `insureit.in` hostname. The Cloudflare `nishant.uk` zone is active; its proxied `n8n.nishant.uk` CNAME targets the existing tunnel `7c83db71-8a2a-47ee-a496-f97608f64864.cfargotunnel.com`.
- The second health-check CI edit accidentally inserted a literal `\\n` and failed with `ReferenceError: url is not defined`; fixed. A subsequent external GET-only health probe of the **actual configured production host** `https://n8n.nishant.uk/healthz` **passed** in GitHub Actions run **#47271477499**. It validates a moment-in-time reachable origin and expected JSON, **not** continuous n8n availability or a successful policy parser.
- Vercel production settings originally had no `INSUREIT_AI_N8N_HEALTH_GUARD` key. After the actual public health probe passed, created an encrypted production-target environment variable `INSUREIT_AI_N8N_HEALTH_GUARD=true` in Vercel project `insureit_new` (ID `prj_OLXA2UB1LwMd0UidP8MNa1O9MLuq`). **This is a stored configuration change, not evidence that a running production deployment has adopted it.** The active production deployment observed was `dpl_EBFvun1rZQZsDH3iHmygp2rLZdA9` at commit `353911f98d0e965d466a09ee671bd3645b0a8e43`; it predates this env key. Do not redeploy unreviewed later main changes merely to activate the flag.
- Latest worker diagnostic branch CI confirmed P0 taxonomy tests pass, with health route validated; full web typecheck/build remains a release gate. The exact worker code remains on draft PR #5482 and **has not been merged or deployed**.
- Safety: when the env guard is eventually active it prevents queue lease/retry consumption during an unhealthy n8n tunnel. It does not auto-book or clear review/duplicate/source validation exceptions.
- **Next**: verify full CI on exact code head, inspect safe P1 UIIC section-selection versus the source PDF, test isolated parser changes, and stage a reviewed deployment that activates health guard and diagnostics without disturbing production onboarding. Record before/after live queue counts only after verification.


## 2026-12-04 — P1 United India product-family split and original source

**Important correction to baseline grouping:** The five UIIC cases are NOT five identical GCV PDFs. Read-only original n8n source text inspection establishes:

| Intake | Latest original-source run | Printed product family | Appropriate action |
| --- | --- | --- | --- |
| `0801B5` | 4188 | **Motorcycle / Scooter — Liability Only** | Train dedicated UIIC two-wheeler TP/CPA contract; current GCV checks are wrong |
| `BC71C0` | 4187 | **Motorcycle / Scooter — Liability Only** | Same exact product-family parser |
| `EF9191` | 4184 | **Motorcycle / Scooter — Liability Only** | Same exact product-family parser |
| `A76C08` | 4183 | **Private Car — 1-year Own Damage + 3-year Liability bundle** | Train separate UIIC bundled private-car rules |
| `265C52` | 4185 | **GCV replacement-of-vehicle endorsement** followed by certificate and policy | Segment endorsement from current schedule, then canonical endorsement/vehicle-ownership review |

**Numerical confirmation for `265C52`:** Existing n8n GCV parser returns `od=3219`, `tp=16474`, `net=19693`, `igstOthers=656`, `igstBasicTp=802`, `gst=1458` but **wrong `gross=0`, `stampDuty=0`**. Original PDF section 1 is "ENDORSEMENT SCHEDULE", prints separate zero endorsement premium/IGST/stamp. Actual later certificate/policy schedule explicitly prints **Premium 19,693; IGST Others 656; IGST Basic TP 802; Stamp Duty 1; Total (Rounded Off) 21,151**, and the make/model is split across lines with `ACE GOLD+ DIESEL XL CLB BSVI`. This establishes a first-match/section-selection bug. **Critically, it is a replacement vehicle endorsement**: do not treat financial extraction correction as proof a new standalone policy should be auto-booked; reconcile ownership/policy endorsement against canonical master first.

- [x] Created a **read-only, fail-closed United India product classifier** `infra/policy-learning/motor-recovery/uiic-source-family.mjs` with regression tests `uiic-source-family.test.mjs`. It distinguishes MC liability, bundled private car, GCV and GCV vehicle-replacement endorsement using insurer/product text printed near the source header, and rejects missing/conflicting signatures. Tests added to dedicated focused GitHub Actions workflow. This is a scoped **nonproduction prototype**; it is **not yet wired into the active n8n parser**, and it cannot book a policy.
- [ ] Before active n8n edits: extract current node version and source fixture; run exact positive/negative regression for the product selector and premium section choices. Add dedicated reviews/parsers without altering already-working GCV logic. Record node version and comparison output.
- [ ] For endorsement `265C52`: match current PDF certificate and endorsement numbers, immutable original policy, vehicle owner, prior and replacement chassis; choose one canonical endorsed vehicle version. Do not auto-create duplicate full policy for endorsement.
- [ ] For MC liability cases: verify basic TP, optional/removed CPA, date, registration, engine/chassis, customer, and new-vs-renewal decision under the product-specific check contract. These are **not** GCV IDV/OD requirements.
- [ ] For bundled private car `A76C08`: verify OD and TP coverage intervals independently, premiums and GST and CPA with canonical booking gate; do not pass to GCV checker.

## 2026-12-04 — Portal-side UIIC product-routing implementation checkpoint

**Change from prior isolated-only prototype:** The verified native-source product signatures have now been integrated into the **portal's pre-existing trained/untrained policy layout classifier**. This is a proposed branch change, **not** production deployment and **not** a complete auto-booking parser.

- Commit `80bd0dc56fab5d424513f832c17a337042c42b8d`: `apps/web-portal/lib/policy-known-layout-classification.ts` detects exact original-issuer/header signature:
  - UIIC Motorcycle/Scooter Liability Only => `n8n_layout_untrained_uiic_motorcycle_liability` (`0801B5`, `BC71C0`, `EF9191`).
  - UIIC Private Car 1-year OD / 3-year TP bundled => `n8n_layout_untrained_uiic_private_car_bundled` (`A76C08`).
  - UIIC vehicle replacement endorsement followed by GCV certificate => `held_uiic_replacement_endorsement_requires_review` (`265C52`).
- Commit `eafaa63802caee5e325ccbb3f17b2a3ddee97d9d`: `recognizeNonTataCommercialPdf` rejects those exact mismatched product families **before** generic commercial GCV validation. Normal source-certified GCV stays on existing parser.
- Commit `7f84f02ea8f026567139913803559ae2c361f4fb`: preserves allowlisted machine-readable codes and operator-facing product-specific review messages. The endorsement code is a **hold for canonical review**, not `unsupported` training-only; TP/bundle family codes are genuine untrained parser cases, not misleading GCV financial failures.
- Commits `440795f1c99fd364f472c864a678c9d6046ce07b`, `6fe4775e8133baf036b958987eef1079a58608ba`: added portal native classifier positive/negative fixtures and focused CI runner alongside original P0 tests. **Run #47272377332 passed focused suite**. Larger portal regression run **#47272377420** reached production build after passing prior regressions, TS and lint; outcome was not yet complete at this checkpoint. Check live status before any deployment.
- Native original-PDF texts for n8n runs **4188, 4187, 4184, 4183, 4185** were independently reclassified in a read-only check; all **five signatures** matched the new product groups. Three motorcycle policies are liability-only and must not require comprehensive GCV IDV/OD. Example `4188` prints `IDV 0`, `Total Liability Premium 714`, `CGST 64`, `SGST 64`, `Total Rounded Off 842`. Do not assume all three policies have identical premiums without current-PDF verification.
- **Important**: The active n8n 53-node workflow has **not been modified**. This routing fix will take effect only after reviewed portal code deployment. TP/bundled/endorsement cases still require genuine approved extraction and booking rules; do not claim they are onboarded.
- Latest read-only production reconciliation on Dec 4: **21 Motor automated, 0 finalized**; **2 Non-Motor manual, 0 finalized**, intentionally out of this fix.
- **Next implementation gate**: finish full portal CI and review PR #5482; after source-certified original-PDF fixtures, implement dedicated UIIC motorcycle TP and private-car bundled parsers with complete independent source/CPA/date checks; maintain hold on replacement endorsement until canonical owner/vehicle accounting. Then tackle Magma, Tata, SBI and IFFCO, plus four canonical booking reviews. Record every newly executed run and final-policy proof before updating counts.


## 2026-12-04 — Continuation: source financial contracts and safe recovery inventory

- [x] Added `infra/policy-learning/motor-recovery/uiic-motor-source-financial.mjs` (commit `64e6d95ea7543675a62eabc559bfd43180474eab`): **review-only** original-native-PDF financial preflight for two distinct United India products. The motorcycle liability contract requires printed zero OD, positive basic TP matching total liability and certificate net, separate CGST/SGST at 9%, gross net+tax excluding separately printed stamp, explicit CPA-removal evidence, matching issuance/receipt dates, and vehicle engine/chassis evidence. The private-car bundled contract requires separately evidenced OD basic+additions, TP basic+CPA+paid driver, OD 1-year/TP 3-year periods, IGST 18%, gross and separate stamp; it never treats all covered periods as one year.
- [x] Added `uiic-motor-source-financial.test.mjs` (commit `5b73072468c23f34fba1e1838b9dc19733772073`), with numerical fixtures grounded in **run 4188** (TP=714, CGST=64, SGST=64, gross=842, separately printed stamp=1, CPA removed) and **run 4183** (OD basic=13,023.23, additions=13,678.16, rounded OD=26,701, TP basic=10,640, CPA=325, paid driver=150, TP=11,115, net=37,816, IGST=6,807, gross=44,623, stamp=1), as well as negative tests for modified taxes/CPA/coverage intervals. Added isolated suite to `verify-motor-intake-worker.yml` (commit `bd2b1660a038e13f3eae20a78e3e5e83f57567ea`). Focused CI **#47274233885** passed; full web CI **#47274233887** was still in progress at checkpoint. Do NOT call full release green until confirmed.
- [ ] These validators are **not yet invoked by production** and do **not** replace trained n8n source extraction, its field/check identity contract, or canonical policy booking. Isolated script acceptance **does not justify** changing queue status to verified or triggering automatic recovery. Next agent must integrate via correctly versioned n8n/portal contracts and verify against all original PDFs and negative/working-layout regression cases before a release.
- [x] New read-only production query on Dec 4 confirmed `2A31F2`, `53C0E4`, `8D97D4` remain `state='failed'`, `last_error_code='worker_retryable_failure'`, **attempts=5 each**; no final policy. They have exhausted the ordinary SQL retry allowance and will not resume simply because HTTP connectivity improves. **Never globally reset their attempts or downgrade them to transient `n8n_unavailable`**. After diagnostic code is deployed, a narrowly authorized per-intake current-PDF recovery mechanism must preserve the original attempt history and distinct lease/duplicate/booking safeguards; first examine the failing worker stage.
- [x] Verified four canonical held intakes still have `state='verified'` but no final policy: `8D0360` (Tata SAOD), `083DC5` (ICICI OD), `797E39` (IFFCO), `8E1C54` (ICICI). These are **booking hold investigations**, not parser retries; inspect the relevant canonical booking failure row/ownership preflight before any correction. A verified extraction alone never authorizes booking.
- [x] Production reconciliation remains **21 Motor automation, 2 Non-Motor manual, zero finalized** among 23 tracked. `9A7F7D` and `41FF80` must remain manual. No live rows, historical policies, money figures or queue retry counters were altered in this continuation.
- [ ] **Controlled recovery readiness**: (1) full portal CI green on exact reviewed head, (2) product-specific parser contracts tested against current original PDF and known successful negative fixtures, (3) deploy and verify healthy tunnel+guard, (4) prove document ID/current Storage reference and no prior final policy, (5) resolve real ownership/customer and insurer finance exceptions, (6) run only explicitly eligible Motor intake one at a time, (7) verify inserted final policy + accounting + policy-copy + idempotency, (8) record before/after evidence here.


## 2026-12-04 — Phase 1 implementation staged: n8n draft + portal contract + controlled recovery

**Release state:** NOT production-ready; draft PR #5482. No Motor backlog booking, retry, or row update was performed. Two Non-Motor manual intakes `9A7F7D` and `41FF80` remain entirely out of scope.

### UIIC original-source implementation

1. Commit `2b19a1ed9977b69f8b2b84192b64a9dba0f8e7b3`: added `uiic-motor-source-candidate.mjs` as a source-only extraction candidate. It derives Motor policy/product, insured and vehicle identifiers, fuel, capacity, year, registration, issue and separate OD/TP dates, IDV and premiums only when the independently reconciled source check passes. It explicitly marks `autoFinalizeAllowed=false`; missing fields remain review holds. The standalone synthetic source-field tests `uiic-motor-source-candidate.test.mjs` passed in focused CI #47274872582.
2. **n8n draft updated; production published workflow unchanged:** workflow ID `0uGscm0WUegvxa6V` draft `d4eb08ce-c796-4adf-99ba-9fee43f3b540` contains **56 nodes** (previously 53). Added `Is United India Motorcycle Liability?`, `Is United India Private Car Bundled?`, `United India Motor Source Candidate Parser`. These are connected on the **false branch of `Is United Tractor Liability Only?`** ahead of the pre-existing broad `Is United India?` GCV node, preserving ordinary GCV fallback. The new source Code node embeds the exact GitHub source family, financial and field candidate modules and feeds the existing review-only variant return node; two new parser IDs were added to its allowlist.
3. Read-after-write verified **published/active version remains `a5c25ba9-4634-46a2-bf1a-1d0187df62b4`** with `activeVersion.sameAsDraft=false`. Thus this editing session **did not publish** the new n8n paths. The 56-node draft generated an existing-style canvas top-level grouping warning, not a runtime test pass. **Do not publish until original PDF executions, contract tests and negative fixtures pass.**
4. Portal `policy-nontata-commercial-n8n.ts`: commit `45134ece50c905924c6d75dcfa3fb4d8c982e5d1` introduces `united_india_motorcycle_tp_native_pdf` (17 source checks) and `united_india_private_car_bundled_native_pdf` (18 source checks), exclusively under `INSUREIT_UIIC_MOTOR_CANDIDATES_ENABLED==="true"`. The environment flag is **not enabled** in production. Commit `e534209f4ffdd3b077b4bae65e5950a235ec3b3d` adds strict product-specific response checks, separate NEW registration-pending handling (never a fake registered plate), zero OD and CPA-waiver on TP, source CPA+driver+OD add-on reconciliation on bundle, and no changes to existing SBI/Liberty validation contracts. Commit `ebc34b6175e17f8b7fd76772496b8b385b3a2650` classifies known new-product source-check failures as review rather than n8n transport failures.
5. CI source contracts: new `uiic-portal-contract-regression.mjs` and workflow tests for default-off flag, strict check-set and vehicle gates; focused CI #47275515418 passed before final source-rejection classification update. Full portal CI must be verified on **the final exact PR head**, not an earlier canceled run.
6. **Still not eligible for automatic booking:** the AI onboarding eligibility parser registry intentionally does **not** recognize the new UIIC IDs yet. Do not add them or switch the flag on until n8n draft is tested against each current PDF, negative/working parser fixtures, and a controlled deployment plan. Example `A76C08` source splits its printed engine identifier; do not silently invent its normalized value without independent source evidence.
7. All original-source parsing/financial check code is in `infra/policy-learning/motor-recovery/`; n8n draft embeds a snapshot. **Keep both in sync** when making changes and record node version + SHA.

### Controlled recovery mechanism: prepared, NOT applied

- Migration `supabase/migrations/20261204095000_motor_worker_diagnostic_replay_guard.sql` (commit `7ffa0847b53e01ce17e38fb3c59347dfe4e3a341`, hardened by `2cdfb4801e6e678f595f09af968b3c488996ae08`) provides service-role-only `queue_motor_worker_diagnostic_replay_v1(uuid,uuid,text)`, with an audit ledger keyed by intake+document. It is limited to **Dec 4 Motor** `2A31F2`, `8D97D4`, `53C0E4`, exact current document, failed code `worker_retryable_failure`, exactly five exhausted attempts, unassigned/open/unfinalized automation lane and no previous booking/recovery attempt. **It does not run automatically, and the migration is not applied.** Each future call requires `p_reason='post_p0_diagnostic_worker_release'`. It retains the prior five attempts in the ledger, allowing at most one explicitly initiated diagnostic claim per current PDF.
- Regression `motor-diagnostic-replay-regression.mjs` verifies strict table/RPC access, exact intake/window/document filters, one-time ledger and absence of booking/delete calls. Focused CI #47274642789 passed on its then-current head. Review SQL and database release window separately.
- Added privacy-safe read-only `infra/policy-learning/motor-recovery/recovery-preflight-readonly.sql` for before/after queue and finalization checks. **No production replay is authorized until the new diagnostic code is running and the source/booking barriers are met.**

### Four verified-but-not-booked Motor records — real canonical blockers

Production read-only inspection confirms:
- `8D0360`: Tata SAOD 18 checks; `canonical_booking_review`. No customer master matched by phone; no final policy.
- `083DC5`: ICICI OD 13 checks; `canonical_booking_review` on both booking and recovery attempt. The intake phone matches many customer records but **no exact insured-name identity**; no final policy.
- `797E39`: IFFCO 18 checks; `commercial_identity_review`. No customer master matched by phone; no final policy.
- `8E1C54`: ICICI 13 checks; `vehicle_ownership`. The intake phone matches many customer records but **no exact insured-name identity**; no final policy.

Do not change customer/vehicle ownership or approve these by guessing. These must be resolved using actual existing customer/KYC/ownership evidence and canonical preflight, not re-OCR.

### Fresh-agent continuation order (no extra permission to deploy inferred)

1. Check PR #5482 final head, all focused + web CI, and whether n8n published version is still the pre-edit `a5c25ba9-4634-46a2-bf1a-1d0187df62b4`. If any published version changed, reassess live blast radius immediately.
2. Run the new UIIC **draft** candidate against original current PDF text for `0801B5`, `BC71C0`, `EF9191`, `A76C08`. Confirm all exact check names, customer/policy/vehicle source, and normalized engine identifiers; test negative and pre-existing UIIC GCV. Resolve any source-only check failures without inventing values.
3. Complete insurer/source-specific Motor parsers for Magma, Tata AIG, SBI, IFFCO and unsupported Oriental/ICICI product, preserving existing successful profiles. No Non-Motor effort in this milestone.
4. Only after full source fixtures, CI, reviewed PR and deployment gates: publish approved n8n draft, deploy reviewed portal branch, then enable feature flag explicitly. Do not globally change parser-revision fingerprint or reopen unrelated historical intake rows.
5. Confirm tunnel health, guard in *active* Vercel deployment, current PDF identity and no duplicate. Apply the audited replay migration only after review; invoke at most one known exhausted worker per explicit follow-up. Resolve each canonical hold separately. Verify policy, original copy, finance ledger, and idempotency before marking complete here.


## 2026-12-04 — Final draft synchronization and Motor-only release gates

### Further source fix and n8n draft synchronization

- United India `A76C08` certificate and vehicle schedule both print the engine as **two tokens** beside the same chassis; the previous candidate would have rejected it despite matching source evidence. `uiic-motor-source-candidate.mjs` now joins those two tokens **only** when the certificate repeats exactly the same pair, the certificate chassis matches the vehicle schedule, and the length is valid. No guess from make/model or a different vehicle is allowed. Its manufacturing-year parser also tolerates a source-printed intervening "Vehicle Weight(Kg.)" label. Commit `56429004506907c06fac13509772f9ef32143a60`; positive and negative cross-document/chassis tests in `uiic-motor-source-candidate.test.mjs` commit `7611fdbfafa3d4157782903260b7631242869bca`, focused CI #47275888183 **passed**.
- Synchronized the exact updated GitHub source helper into n8n draft Code node `United India Motor Source Candidate Parser`; post-write draft version **`a3258cf3-34d8-4db4-93ea-de67e7b1a190`**. **Published production version remains `a5c25ba9-4634-46a2-bf1a-1d0187df62b4`.** No publish, webhook replay or booking occurred.
- Added portal source rejection taxonomy: commits `ebc34b6175e17f8b7fd76772496b8b385b3a2650` and `ea3db0739ad2b8f9f26cd47e2bdb5e2dfe69a3ff` preserve locally allowlisted UIIC source/identity/tax and malformed extension-contract codes as **review holds**, not transient n8n outages.
- Independent Vercel production environment inspection confirmed **`INSUREIT_UIIC_MOTOR_CANDIDATES_ENABLED` is absent** (feature disabled); the previously configured `INSUREIT_AI_N8N_HEALTH_GUARD` key exists, but activation on an actual production deployment requires a deployment verification. Neither flag permits bypass of customer, duplicate, vehicle ownership or canonical booking checks.
- Current production read-only reconciliation continues at **21 Motor automation**, **2 Non-Motor manual**, and **zero finalized** across this 23-intake incident scope. No production queue, retry counter, customer master, original PDF or insurer premium was modified here.

### Exact release and recovery checklist — NOT YET SATISFIED

- [x] Focused CI regression suites for worker diagnostics, UIIC product classification, source finance, field candidate, negative engine fixtures, public n8n health, portal feature gate and replay migration
- [ ] Full web portal CI green at the final reviewed PR commit (previously running; check fresh GitHub runs)
- [ ] Run the **draft** UIIC parser with original current PDFs for all three Motorcycle/Scooter TP cases and the bundled private-car case; verify strict 17/18 checks, immutable request/document IDs, correct engine/chassis, separate coverage periods, manufacturer master alignment, and existing trained-parser negative fixtures
- [ ] Source-certified fix/review for United India vehicle replacement endorsement `265C52`; do not create a second policy for an endorsement
- [ ] Complete other Motor insurer failures: Magma, Tata AIG, SBI, IFFCO, Oriental and ICICI; do not infer fuel or finance from unselected proposal boxes or missing amounts
- [ ] Resolve four already source-verified canonical booking holds using real customer master and vehicle ownership records; never bypass identity/duplicate safeguards
- [ ] Review the PR, approve and deploy the portal code, explicitly publish the n8n draft and then enable the feature flag **only after** end-to-end original-PDF results and regression signoff
- [ ] Review/apply the exact-three-intake diagnostic replay migration and perform **one-at-a-time** reclaims only after the new worker diagnostic release is demonstrably live; preserve previous attempts in the ledger and verify each final policy and finance ledger before closing
- [ ] Re-run `infra/policy-learning/motor-recovery/recovery-preflight-readonly.sql` and update the exact remaining count and case states in this handoff

**Operator caution:** an `ok:true` n8n run, a successful review-only source candidate, a green focused test, and a `verified` queue row are all distinct from a finalized policy. Automatic onboarding remains blocked until canonical booking integrity is independently proven.


## 2026-12-04 — Full original-source dry-run acceptance and final CI handoff

**New important test evidence:** Tested the **exact current n8n draft Code node** `United India Motor Source Candidate Parser`, followed by its `Return New Insurer Variant Review JSON` wrapper, in an isolated in-memory JS harness. The inputs were the **original native PDF texts** retrieved read-only from historical n8n executions (not manually constructed fixture PDFs). The test did not execute an n8n webhook, write a queue record, or touch booking.

| Existing n8n run | Intake | Draft parser ID | Checks | Fields | Source premium reconciliation |
| --- | --- | --- | --- | --- | --- |
| `4188` | `0801B5` | `united_india_motorcycle_tp_native_pdf` | **17/17** | 23 | OD 0; TP/net 714; CGST+SGST 128; gross 842 |
| `4187` | `BC71C0` | `united_india_motorcycle_tp_native_pdf` | **17/17** | 23 | OD 0; TP/net 714; CGST+SGST 128; gross 842 |
| `4184` | `EF9191` | `united_india_motorcycle_tp_native_pdf` | **17/17** | 23 | OD 0; TP/net 714; CGST+SGST 128; gross 842 |
| `4183` | `A76C08` | `united_india_private_car_bundled_native_pdf` | **18/18** | 23 | OD 26,701; TP 11,115; net 37,816; IGST 6,807; gross 44,623 |

Every `ok:true` draft response was also `review_required:true`, `auto_finalize_allowed:false`, contained **zero failed checks**, and the check keys matched the current exact `NEW_VARIANT_CHECKS` array for that parser ID in `apps/web-portal/lib/policy-nontata-commercial-n8n.ts`. The bundled candidate's split engine required matching schedule and certificate tokens **and matching chassis**. Original-policy positive validation and synthetic negative checks are therefore supported; **actual end-to-end webhook execution, canonical customer/ownership and database booking remain unverified**.

**Release verification:** focused Motor GitHub Actions run [#47276175903](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47276175903) completed **success** for prior code/head `0a05d2318843c447f2f34861da0a551f498577e5`. Full web portal run [#47276175964](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47276175964) was **in_progress/pending (Production build)** at this checkpoint; typecheck and lint had passed before production build. After this documentation-only commit, verify checks on the new PR head if GitHub reruns them; never describe in-progress CI as passed.

**Isolation reconfirmed:** n8n draft `a3258cf3-34d8-4db4-93ea-de67e7b1a190` is unpublished; published version remains `a5c25ba9-4634-46a2-bf1a-1d0187df62b4`; exact draft Code node begins with the same helper module contents as GitHub; production Vercel `INSUREIT_UIIC_MOTOR_CANDIDATES_ENABLED` was absent (OFF); un-applied diagnostic replay migration; 21 Motor automated and two explicitly manual Non-Motor, none finalized.

**Next fresh agent:** (1) verify latest full CI; (2) confirm the existing native-PDF source and response on *actual* n8n draft test execution without publishing; (3) resolve the remaining motor source failures for Magma, Tata, SBI, IFFCO, Oriental and ICICI without weakening successful contracts; (4) investigate four verified canonical holds with actual customer master and ownership evidence; (5) keep endorsements and any missing independent fuel or CPA source evidence in review; (6) only after approved deploy+flag gate and exact PDF preflight, apply one-time migration and replay each eligible exhausted worker individually, checking policy copy, canonical policy and ledger before recording a successful booking.

**No production policy was finalized by this work.**


## 2026-12-04 — Fresh-agent continuation: CI and live state reconfirmation

**Scope:** Read-only release-gate verification and production queue/booking reconciliation. No production SQL writes, n8n publish, app deployment, live webhook replay, policy finalization or migration application performed during this checkpoint.

### Release and workflow integrity verified independently

- PR [#5482](https://github.com/Frontier-Group-IT/insureit_new/pull/5482) remains **open / draft / unmerged**, exact inspected GitHub HEAD `81b60c0cf1247dbc00d62368f64ce009aae8dc8b`.
- **Full web portal check green on this exact head:** `regressions, typecheck, lint and build` completed `success`, [GitHub Actions #47276572547](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47276572547). This closes the prior handoff's pending final CI-build gate **for that inspected head only**; rerun/check again after future commits.
- **Focused Motor worker diagnostic suite green on this exact head:** `worker-diagnostics` completed `success`, [GitHub Actions #47276572540](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47276572540).
- The **connected local INSUREIT n8n instance** returned workflow `0uGscm0WUegvxa6V` with 56 draft nodes, **draft version `a3258cf3-34d8-4db4-93ea-de67e7b1a190`** and **published active version `a5c25ba9-4634-46a2-bf1a-1d0187df62b4`**. They differ, confirming the UIIC Motor candidate changes **remain unpublished**. Exact nodes present in draft: `Is United India Motorcycle Liability?`, `Is United India Private Car Bundled?`, `United India Motor Source Candidate Parser`, `Return New Insurer Variant Review JSON`. This is graph verification, **not actual end-to-end test execution**.
- Previous original-native-PDF in-memory evidence (17/17 on 4188/4187/4184; 18/18 on 4183) remains historical evidence, not a new webhook test. Do not mark the end-to-end n8n gate satisfied.

### Read-only production queue and booking-attempt reconciliation

Query joined `policy_intake_requests`, `policy_intake_ai_processing_queue` and the latest `policy_intake_ai_auto_booking_attempts` by intake UUID; no customer names, phone numbers or original identifiers copied here.

| Intake | Intake status / lane | Queue state / attempts | Latest booking failure | Correct next action |
| --- | --- | --- | --- | --- |
| `8D0360` | in_review / automation | verified / 1 | `canonical_booking_review` | Customer identity / canonical preflight; no OCR retry |
| `083DC5` | in_review / automation | verified / 1 | `canonical_booking_review` | Exact insured customer match; no OCR retry |
| `797E39` | in_review / automation | verified / 1 | `commercial_identity_review` | Commercial/customer identity; no OCR retry |
| `8E1C54` | in_review / automation | verified / 1 | `vehicle_ownership` | Vehicle/customer ownership evidence; no OCR retry |
| `2A31F2` | processing / automation | failed / 5 | no booking attempt | Post-deploy one-time diagnostic replay only after approval |
| `8D97D4` | processing / automation | failed / 5 | no booking attempt | Same |
| `53C0E4` | processing / automation | failed / 5 | no booking attempt | Same |
| `0801B5`, `BC71C0`, `EF9191`, `A76C08` | processing / automation | exception / 1 | no booking attempt | Complete draft webhook/product response validation; old published parser currently review-only |
| `265C52` | processing / automation | exception / 1 | no booking attempt | Replacement-vehicle endorsement reconciliation, never standalone duplicate booking |
| `9A7F7D` | processing / **manual** | unsupported / 1 | no booking attempt | Excluded Non-Motor |
| `41FF80` | in_review / **manual** | unsupported / 1 | no booking attempt | Excluded Non-Motor |

- All three exhausted failures still show `last_error_code=worker_retryable_failure`; do **not** reset attempts, infer error stage from an unrelated n8n success or apply the unapplied replay migration prematurely.
- All four existing canonical booking attempts show `state=review_required` and no `policy_id` in the latest attempt. This is **not a full cross-table finalized-policy/ledger audit**.
- Read-only status aggregation for the 23 explicitly tracked intake suffixes: **17 Motor processing + 4 Motor in_review**, both automation; **1 Non-Motor processing + 1 Non-Motor in_review**, both manual. All 23 current Intake status values are non-final. This is a dated snapshot, not proof of no canonical policy outside the attempt table.
- The UIIC draft's origin identity and source validation remain fail-closed. No change was made to other insurer parsers, the existing published workflow or production flags.

### Continued execution gates

1. **CI head gate: SATISFIED on `81b60c0`**. Re-check on every new commit.
2. **Draft n8n end-to-end gate: OPEN**. Need safe current-PDF webhook/test execution with exact node results and current document identity; the earlier in-memory original-source passes do not satisfy this.
3. **Other Motor insurer layouts: OPEN**. Work source-first, per-family; keep missing fuel/CPA/financial evidence on review rather than fabricate values.
4. **Four canonical customer/vehicle holds: OPEN**. Do not run parser retries to solve identity decisions.
5. **Replay SQL application and live production booking: NOT AUTHORIZED / NOT DONE**. Review one-time RPC, approve deployment, prove new worker diagnostics actually live, then replay at most one eligible Motor intake at a time and verify final policy/copy/finance/idempotency.
6. Preserve **Non-Motor manual** exclusions `9A7F7D`, `41FF80` under all circumstances in this Motor milestone.

**Next agent:** Compare this checkpoint with current PR HEAD, current draft vs published version, and live queue before any execution. Continue from draft end-to-end UIIC test and remaining per-insurer source fixes; do not equate a successful CI or source fixture with an on-boarded policy.


### Follow-up: actual native-PDF routing predicates checked without executing webhook

- Used local n8n `get_workflow_execution` on historical runs **4188, 4187, 4184, 4183 and 4185**, reading *only* the prior `Read Policy PDF Text` node output in memory. Compared the actual current draft's two IF-node case-insensitive `contains` conditions against the first 15,000 native-text characters, without printing/storing policy/customer details in the handoff.
- Runs **4188**, **4187**, **4184** (Motorcycle/Scooter TP) each satisfy the draft `Is United India Motorcycle Liability?` predicate and **do not** satisfy the bundled-private-car predicate.
- Run **4183** (Bundled Private Car) satisfies `Is United India Private Car Bundled?` and **does not** satisfy Motorcycle TP.
- Existing UIIC GCV vehicle-replacement endorsement **4185** satisfies **neither** newly added product predicate: source routing does not redirect this endorsement to the new product-specific candidate. This **does not** certify endorsement booking or legacy GCV extraction.
- The n8n safe test tool requires pinning credential-bearing HTTP download and webhook input, while the actual PDF parsing node executes from a binary PDF. A reconstructed JSON-only pin cannot establish a real file-download/PDF-parser/webhook end-to-end pass. **End-to-end draft execution is STILL OPEN**; do not substitute this routing-only check for it.
- Post-documentation commit CI: previous head `81b60c0` had both jobs green. New documentation commit `50cf1df6a6b96d3217d80ee20d348a83281392f5` showed focused Motor job **success** and full portal job **in progress** when checked. Any new head must have its own CI rechecked.


### P1 source-route regression added to PR #5482 (continuation)

- Commit `0ca04316054189d1674c30ec15ec92d892ba47dd` updates `infra/policy-learning/motor-recovery/uiic-native-route.test.mjs` with a **synthetic snapshot** of the exact two n8n draft IF-node routing predicates. It checks three TP product fixtures, bundled private car, ordinary UIIC GCV, replacement endorsement and a negative non-UIIC insurer. This supplements the already present portal-level classification tests without altering active parser/booking code.
- Separate from the synthetic test, the **actual historical native PDF texts** for n8n runs 4188, 4187, 4184 and 4183 matched the intended draft branch conditions, while historical GCV endorsement 4185 matched neither. This was read-only evaluation; the source text and policyholder identifiers were not committed.
- At initial check, focused Motor workflow for `0ca0431` was queued ([Actions run #47277898397](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47277898397)). **Requery the final check status and full web portal CI before relying on this HEAD.**
- No production queue/booking/metadata record changes or workflow publication. Continue toward *genuine n8n draft PDF + webhook* execution with authenticated test-only inputs and existing PDF bytes; a synthetic snapshot alone does not close the end-to-end gate.


## 2026-12-04 — P1 United India replacement-endorsement source fix (draft only)

**Important:** This is a narrow ORIGINAL-PDF source-section correction for `265C52` (historical n8n run **4185**). It does **not** authorize automatic booking, create an endorsement, link a vehicle, or change production parser/queue records.

### Code and negative fixtures

- Branch commit `7a28918d6ffe20dfb6bd1c8e9df57da6d423d894`: new `infra/policy-learning/motor-recovery/uiic-replacement-certificate-scope.mjs`. The helper identifies only UIIC **Replacement of Vehicle** endorsement documents with a **single** present-day GCV motor certificate, printed matching policy numbers in original endorsement and later certificate, issuer adjacent to the selected certificate, and a printed current OD/TP/total/stamp schedule. Absent/ambiguous evidence returns null (no guessed policy identity).
- Branch commit `3b3c5ba54942da49e48ce8e2d1839a8a681282ec`: synthetic positive and fail-closed source fixtures for zero-value endorsement vs current certificate, mismatched policy, missing source financial table, multiple certificate headings, wrong insurer and ordinary GCV.
- Branch commit `1994fa57a0ffee28efc89ee6c9b544119ec6b917`: focused CI workflow includes `node --test infra/policy-learning/motor-recovery/uiic-replacement-certificate-scope.test.mjs`. Full and focused GitHub CI were **running** when this entry was first written; verify final status on subsequent HEAD.

### Actual prior n8n PDF — draft parser in-memory validation

- Read-only original native PDF text from **run 4185** showed an earlier `Endorsement Premium: 0.00`, `Stamp Duty: 0.00`, `Total (Rounded Off): 0.00` in the endorsement schedule, then a distinct current GCV certificate and premium schedule. Policy numbers in both sections matched in memory (numbers not persisted in this log).
- Prior n8n source parser selected **gross=0, stamp=0**, although OD=3,219, TP=16,474, net=19,693, taxes=656+802=1,458. That created false `gross_net_tax_reconciled` and `stamp_charge_reconciled` failures.
- Executed **the exact 43KB n8n Code node JavaScript in an isolated in-memory JS harness** on original native text, with the scoped helper inserted. Result: **OD ₹3,219 + TP ₹16,474 = net ₹19,693; IGST ₹656+₹802=₹1,458; gross ₹21,151; stamp duty ₹1; 18/18 source checks true.** Also requires **review_required=true, auto_finalize_allowed=false, ok=false**, warning `replacement of vehicle endorsement; canonical ownership and original policy must be verified`. A source financial correction is **never** standalone issuance/booking approval.
- Original versus patched parser JSON was **byte-for-byte identical** for an ordinary source slice with no endorsement and for a deliberately mismatched endorsement policy number. Other GCV and insurer code paths were not modified.
- New helper tested in memory against actual run 4185 native text and negative mutations: matching current certificate selected; mismatched policy number, missing replacement evidence, missing financial schedule and ambiguous current certificate fail closed.

### n8n draft synchronized, published unaffected

- On connected local n8n workflow `0uGscm0WUegvxa6V`, updated the existing **United India GCV Parser** Code node in **draft only** with the exact GitHub source helper and narrow endorsement branch; no nodes or connections were added/removed.
- Post-write **draft version `7d4b75a5-bbe3-408c-9437-2d2926358920`**, **published/active version remains `a5c25ba9-4634-46a2-bf1a-1d0187df62b4`**, node count remains 56.
- Read-back compiled the **saved** n8n draft Code node against original source 4185 again and reconfirmed exact reconciled finance, 18 existing check keys, `ok=false`, `review_required=true`, `auto_finalize_allowed=false`, explicit review warning. This is NOT a real PDF webhook execution or booking.
- Existing n8n canvas warns pre-existing 56 ungrouped top-level boxes; warning is unrelated to parser syntax.

### Remaining gates

1. Verify focused and full CI after helper/tests and after this docs commit; do not assume green from prior heads.
2. Execute actual draft n8n PDF/webhook path (read-only, no canonical writes) and verify current document ID + exact response. The in-memory source check does **not** satisfy this.
3. Independently reconcile the endorsement's original policy, replacement chassis, current registered vehicle and owner before any canonical write; never create a second standalone policy for the endorsement.
4. Continue other Motor insurer-specific source failures (Magma/Tata/SBI/IFFCO/Oriental/ICICI), existing working parser regression and four canonical ownership/customer holds.
5. Production code merge/deploy, n8n publish, replay SQL migration/application and recovery attempts remain **not done**. The two Non-Motor manual cases remain excluded.


## 2026-12-04 — P1 Tata AIG two-wheeler liability source correction (draft only)

**Scope:** This changes only the n8n **draft** interpretation of explicit IMT 17 paid-driver Personal Accident premium in **Tata AIG Bundled Two-Wheeler** policies, using exact source evidence. No private-car PA/TP logic changed. No production workflow publication, portal deployment, queue replay, canonical policy or financial write.

### Original PDF finding and exact regression

- Historical n8n execution **4181** (Tata AIG two-wheeler bundled) had 17/18 checks; **only** `liability_components_reconciled` failed. Original native PDF's Section II explicitly prints **Basic TP ₹3,273**, **Owner-Driver CPA ₹375**, **Personal Accident Cover to Paid Driver (IMT 17) ₹35**, and **Total Liability Premium (B) ₹3,683**. This is a **printed PA** component, not the separate private-car “Legal liability to paid driver” field.
- Existing `Tata AIG Private Car 18-Check Parser` Code node set `legal=isTw?0:...` in its two-wheeler branch, losing the ₹35 and making the sum ₹3,648 instead of ₹3,683, despite source proof.
- In-memory replay of **the exact current n8n Code-node JavaScript** with a two-wheeler-only source parser added changed run **4181 from 17/18 to 18/18 checks**, adding ₹35 to `paid_driver_liability`. The only check whose value changed was `liability_components_reconciled`, and the printed premium/OD/add-on/net/tax figures were left intact.
- Same replay against prior real Tata AIG **private-car SAOD** PDF execution **4176** yielded **byte-for-byte identical original and patched output**, still 17/18 with pre-existing `vehicle_registration_status_verified` review hold. This is evidence of scoped noninterference; it does not cure that registration hold.

### GitHub implementation and automated negative fixtures

- Commit `23316a6f5a663bf4d8649f8c608f37f9cc37645f` added **`infra/policy-learning/motor-recovery/tata-aig-two-wheeler-imt17.mjs`**, which accepts a single explicitly labelled IMT17 paid-driver PA row, a printed number of persons, printed insured sum and an **immediately following** rupee-rated charge. No printed row means 0; a malformed/ambiguous/duplicate row returns null to fail the main reconciliation rather than guessing.
- Commit `c292e2162cd5a9f1791fe7c8160414e52f32239c` added **`tata-aig-two-wheeler-imt17.test.mjs`** positive and negative fixtures (₹35 source, owner CPA isolation, missing amount, duplicate IMT17 rows, invalid person count and unrelated printed liability).
- Commit `3a16633541c1e6aa4d3eee61e804641f9df0ff17` adds this new test to **`.github/workflows/verify-motor-intake-worker.yml`**.

### n8n draft synchronized and independently read back

- Updated `Tata AIG Private Car 18-Check Parser` Code node in connected local workflow `0uGscm0WUegvxa6V`, inserting the GitHub source helper and calling it **only when `isTw`**, with null resulting in `NaN` and a failed reconciliation. No node or connection changed; prior stable private-car code preserved.
- Saved draft version is now **`650ae769-cc58-4a29-a751-abb0e1d449f7`**. Published production version remains **`a5c25ba9-4634-46a2-bf1a-1d0187df62b4`** with 56 nodes in draft.
- Independently fetched the **saved n8n draft code** after update and reran it in memory on the original PDF texts: **4181 = 18/18, ₹35 paid-driver, ₹3,683 liability, review_required=true, auto_finalize_allowed=false**; **4176 private-car SAOD = 17/18, unchanged `vehicle_registration_status_verified` hold**.
- **End-to-end webhook execution and canonical booking remain untested and unauthorized**. A parser passing all checks does not itself release any customer/vehicle or financial preflight.

### Handoff / release requirements

1. Confirm final focused Motor CI and full portal CI on the latest GitHub HEAD after these commits and Markdown update; earlier exact heads do not certify a new head.
2. Test the actual n8n **draft** PDF/webhook response and negative layouts, without changing the published workflow.
3. Retain current signed-PDF, customer-master, ownership, duplicate, finance, lease/attempt and manual Non-Motor protections.
4. Move on to SBI **4182**, Magma **4180/4175**, IFFCO **4186/4174**, unsupported Oriental/ICICI formats and the four canonical booking holds. Use source-backed modifications only; do not synthesize fuel or missing insurer charges.
5. Do not apply diagnostic replay migration, merge or publish before controlled release gates.


## 2026-12-04 — P1 SBI General Private Car exact Swift Zxi+ source fix (draft only)

**Scope:** Source-specific vehicle make/model extension for original PDF execution **4182**. Current master/ownership, insurer premiums, OCR sync and booking rules are unchanged. No live policies or queue rows modified.

### Original-source diagnosis and premium proof

- Original native PDF **4182** prints a separately labelled **Vehicle Make: Maruti Suzuki; Vehicle Model: Swift; Vehicle Variant: Zxi +**, Year of Manufacture 2021, Petrol, 1,197 CC. Current n8n `SBI General Private Car Package Parser` hardcoded only Tata Punch Adventure, Mahindra XUV300 W8(O) and Maruti Vitara Brezza LXI, so `variant=null` and `make_model_evidenced` and `od_including_addons_reconciled` failed despite otherwise valid source.
- Printed OD figures verified independently: **Basic OD ₹1,446.88**, six printed add-ons (₹431.78, ₹1,942.99, ₹431.78, ₹500, ₹250 and ₹130) total **₹3,686.55**; NCB **20%** on basic OD = **₹289.38** discount; **net OD ₹4,844.05**. TP ₹3,416 + CPA ₹325 = TP with CPA ₹3,741; printed total net ₹8,585.05, GST ₹1,545.30 and gross ₹10,130.
- In-memory execution of actual n8n parser Code-node JS against native PDF source 4182, with **only** the strict source-derived Swift Zxi+ classifier added, cleared the two checks and changed exactly the two `make_model_evidenced` and `od_including_addons_reconciled` values. No premium amount was overwritten or invented.
- A negative counterfixture mutating original PDF variant to Swift Vxi+ produced **byte-for-byte identical original and new parser output**, demonstrating fail-closed variant routing. No broadened default for other Maruti vehicles.

### Repository commits and draft synchronization

- `40cd8e9f394238823eb84bc936835c502f7f2084` adds `infra/policy-learning/motor-recovery/sbi-general-swift-zxi-plus.mjs` — requires insurer, `YOUR VEHICLE DETAILS`, and exactly one explicit `Vehicle Make Maruti Suzuki / Vehicle Model Swift / Vehicle Variant Zxi +` source block; fuel/year/cc/chassis/registration and finance remain separate existing checks.
- `9eb2e8c893cc8a2d75f4a06c9338c1323e7bc0c7` adds synthetic positive/negative classifier fixtures, including other Swift variants, other model/insurer, marketing text, missing vehicle details and duplicated exact model blocks.
- `200c95214eb66edf5be5d4178160127d5ccbb118` adds `sbi-general-swift-zxi-plus.test.mjs` to focused Motor workflow. **GitHub Actions #47279909151 passed** for focused `worker-diagnostics` on that commit. Exact full portal CI on latest subsequent head still requires checking.
- Synchronized exact helper into `SBI General Private Car Package Parser` in the **unpublished local n8n draft**. Saved version is now **`37ae1902-ae58-45e2-8796-b4cd674ff463`**, published version still **`a5c25ba9-4634-46a2-bf1a-1d0187df62b4`**, 56 nodes; no node/connection edits.
- Independently read the SAVED draft Code node, reran original PDF native text in memory: **20/20 source checks, no failed checks, parser `sbi_general_private_car_package_native_pdf`, correct Swift Zxi+ fields and printed premium, `review_required=true`, `auto_finalize_allowed=false`**.

### Remaining release gates / handoff

1. Keep PR #5482 draft and check new HEAD full portal CI + focused Motor CI; the full check on prior docs commit `1c9ee1ab` was in progress when checked.
2. All three newly fixed source families **UIIC GCV replacement**, **Tata AIG bundled two-wheeler IMT17**, and **SBI General Swift Zxi+** are updated in **draft only**, and require actual n8n draft PDF webhook execution, portal exact-contract validation, negative/known-success regression and canonical eligibility before any live booking.
3. The UIIC replacement must remain a canonical *endorsement* review hold; do not treat its 18 source checks as standalone policy approval.
4. Continue Magma, IFFCO, unsupported Oriental and ICICI variants, UIIC motorcycle/bundled activation gate, four customer/vehicle canonical holds, and three exhausted worker claims.
5. No production workflow publish, portal merge/deploy, feature-flag activation, migration application, bulk retry, or ledger write. Non-Motor manual `9A7F7D` and `41FF80` remain explicitly excluded.


## 2026-12-04 — P1 Magma Honda Amaze source-backed fuel/PA correction (draft only)

**Scope:** One original Motor case `870A0B`, n8n native source run **4180**. This correction reads *explicit source* rather than unselected proposal-checkbox options or generic model-based guesses. No published n8n workflow, database, production booking or existing successful parser was changed.

### Evidence from the actual policy PDF

- Source labels `Vehicle Make/Model HONDA / AMAZE 1.2 S MT PETROL SPECIAL EDITION`; the vehicle-schedule capacity is 1199cc. **PETROL is expressly printed in the insured-vehicle model row**, unlike generic proposal checkboxes listing all fuels.
- Source explicitly states `Reason for not opting PA Cover of Owner Driver: Own multiple vehicles and have opted for PA to Owner Driver cover in the another vehicle insurance policy`. The actual liability schedule prints **Basic TP ₹3,416**, **PA Paid Drivers, Cleaners and Conductors ₹50**, and **Total Liability Premium ₹3,466**, with **no separate CPA charge**. The earlier parser recognized only `PA Owner Driver - SI Rs.1500000` and `LL to Paid Driver IMT 28`, so both CPA and driver were null and `tp_cpa_paid_driver_reconciled` failed.
- New narrow source helper only applies when insurer, exact **Honda Amaze 1.2 S MT PETROL SPECIAL EDITION**, 1199cc and exactly one label-matching `Vehicle Make/Model` heading agree. It records printed petrol, conditionally records an exact waiver as CPA=0, and takes paid-driver PA only from the single printed liability schedule line. Missing/duplicate/conflicting source evidence remains a review hold.

### Implementation and verified isolation

- Commit `e9116e93458113746eaa5d01a3c34ce741aa8fbc`: new `infra/policy-learning/motor-recovery/magma-honda-amaze-source.mjs`; commit `8075d4f253ca5f437600777e17b1a58e496e69b7`: source-only positive and negative fixtures; commit `aab8cbd53b014c58484efc02ebd468df9af6c9d8`: focused CI test registration.
- Original focused CI run **#47280156744** failed one **test expectation only**: the fixture incorrectly expected a repeated vehicle heading to pass, but the helper correctly returned `null` because the source was ambiguous. Follow-up commit `cf540adb8a75537905e80dc02b58be10c20af631` corrected the expectation to require fail-closed rejection. Verify the subsequent CI result on the final HEAD; don't claim this suite passed until observed.
- In-memory test executed the exact previous n8n Magma Code node with only this source helper added against original PDF run **4180**: both previous failed keys cleared, **18/18 source checks**. Premium **OD ₹6,742 + TP ₹3,466 = net ₹10,208; CGST ₹918.72 + SGST ₹918.72 = GST ₹1,837.44; printed rounded gross ₹12,045**, CPA 0 based on waiver, driver PA ₹50. `review_required=true`, `auto_finalize_allowed=false`.
- **Regression control case 4175** (different Magma layout): original and revised parser JSON were byte-for-byte identical, remaining **16/18**, with `vehicle_registration_verified` and `vehicle_fuel_source_verified` still false. Its unselected `Fuel Used: Petrol Diesel Bi Fuel...` form is **not sufficient source evidence**; do not infer fuel, invent a plate or mark it auto-bookable.
- Saved the exact GitHub helper into the connected unpublished n8n `Magma Private Car Package Parser`. Post-read-back draft version **`538ed128-3ca9-426e-b007-58369c4b4870`**, published active version still **`a5c25ba9-4634-46a2-bf1a-1d0187df62b4`**, unchanged 56 nodes. Read-back replay of exact SAVED draft code gave **4180 18/18** and **4175 16/18** with the above source-gate outcomes.

### Next handoff gates

1. Verify fresh focused Motor and full portal GitHub Actions CI after commit `cf540adb` and this documentation change.
2. Execute real n8n **draft** PDF/webhook path and verify current document/reference and portal response. In-memory code execution alone is not end-to-end certification.
3. Continue unsupported Oriental and ICICI, IFFCO fuel/classification, Magma 4175 independent registration/fuel evidence, verified canonical customer/ownership review, and exhausted-worker replay diagnostics.
4. Leave PR #5482 **draft**. Do not publish n8n, merge/deploy, enable source flags, apply one-time replay SQL, requeue or book production policies until release gates pass. Non-Motor manual exclusions `9A7F7D` and `41FF80` remain in place.


## 2026-12-04 — P1 IFFCO Commercial Vehicle endorsement admission gate

**Scope:** Diagnose Motor `148AAF`, n8n native PDF execution **4186**. This is a *commercial-vehicle endorsement invoice*, not the previously trained full CV policy/certificate format. Do not interpret 15 failed ordinary IFFCO CV checks as proof the existing full-policy parser is broken; do not auto-create a second policy for an endorsement.

### Source-specific finding

- Original native PDF 4186 is **3,723 text characters**. Its header reads **IFFCO - TOKIO GENERAL INSURANCE CO. LTD**, **Endorsement Commercial Vehicle Package Policy**, **Policy Schedule Cum Tax Invoice**, **ORIGINAL FOR RECIPIENT**. The existing full CV parser returned only six fields and **15 failed checks out of 18**, because the required full-policy OD/TP/IDV/certificate evidence is absent.
- Historical successfully parsed full CV PDF execution **4174** is a different ~36KB text layout; its prior parser passed **18/18** and returned 24 fields. Read-only comparison of the exact proposed three-header source predicate against original texts: 4186 **matched**, 4174 **did not match**.
- Thus classify 4186 as **`held_iffco_commercial_vehicle_endorsement_requires_review`**: match existing canonical policy, insurer endorsement nature, insured owner/current vehicle and accounting before any authorised change. No fresh full-policy booking and no fabricated premiums.

### Code, fixtures and safeguards

- Commit `852b8481611543d56acd5430fda619be4f7b976c` extends `apps/web-portal/lib/policy-known-layout-classification.ts` with the exact IFFCO header + endorsement + invoice condition. Existing United India, Oriental and full IFFCO layouts remain separate.
- Commit `69d42766cd000e29ba40afa7f5f07fe4816fdd8f` makes `policy-nontata-commercial-n8n.ts` fail closed on that specific code **before** dispatch to the normal commercial PDF parser. This is diagnostic review, not transport failure and not a retriable OCR problem.
- Commit `d3e15ae1122098afaf6fe076336a3cb286abf3bd` allowlists the diagnostic and adds a precise operator-facing explanation in `policy-intake-semi-auto-n8n.ts`, with no raw PDF/PII leakage.
- Commit `be787fc013f0029c996023a98b402f3e7df0d7a1` adds `infra/policy-learning/motor-recovery/iffco-cv-endorsement-hold.test.mjs`; commit `0e68b43c8d4a0d2ddebbbf822e5bd1769ec7a3cc` registers this positive/negative TypeScript-source test in focused Motor CI. Verify final CI status on exact latest HEAD before claiming success.
- No n8n workflow change for IFFCO; existing published IFFCO parser is preserved, and ordinary IFFCO CV stays on its previous route. This portal classification is currently **branch-only** and not active in production.

### Pending

1. Verify focused Motor and full web CI after this change; compile and test IFFCO endorsement admission before release.
2. Obtain existing policy/endorsement identity and owner/vehicle canonical evidence for `148AAF`; keep review until that is independently reconciled.
3. `90CD57` remains separately blocked by absent independently printed vehicle fuel. An unselected kit/vehicle model is NOT source proof.
4. Complete genuine end-to-end n8n draft webhook PDF path for the newly fixed UIIC / Tata / SBI / Magma cases, then review PR, source contracts and controlled rollout. Do not publish, deploy or book without release gates.


## 2026-12-04 — Latest production reconciliation after draft parser source fixes

Read-only query to production `Insureit_Web` Supabase after branch commit `6804e785a1f391bc0f19548d75497490df4db116`. This snapshot **supersedes the old assertion that all 23 remain open**. No SQL writes, retries, policy bookings or migration application were performed by the agent during this reconciliation.

| Scope | Intake status | Queue state | Count |
| --- | --- | --- | ---: |
| Motor / automation | in_review | verified | **4** |
| Motor / automation | processing | exception | **12** |
| Motor / automation | processing | failed | **3** |
| Motor / automation | processing | unsupported | **2** |
| Non-Motor / manual | completed | unsupported (historical extraction queue) | **1** |
| Non-Motor / manual | in_review | unsupported | **1** |
| **Total tracked** | | | **23** |

**Important delta:** Non-Motor `41FF80` is **now marked `completed` in the manual lane** (previous snapshot was in_review). Non-Motor `9A7F7D` remains `in_review` / manual. Both stay expressly **excluded from Motor automation**. The completed intake status does not independently prove policy-copy and finance-ledger parity; the manual team may have completed it separately. Do NOT requeue or rebook it.

**Motor status:** all **21 Motor intakes remain non-finalized by intake status**: 4 verified-but-held, 12 parser exceptions, 3 failed exhausted workers, 2 unsupported layouts. The in-memory n8n draft parser fixes have **not** been published/deployed/replayed; therefore no automatic production status change from those code edits is claimed. Distinguish queue `verified` from finalized canonical policy.

**Current release isolation:** GitHub PR #5482 remains a draft branch. Local n8n workflow `0uGscm0WUegvxa6V` saved draft `538ed128-3ca9-426e-b007-58369c4b4870` with the UIIC endorsement, Tata two-wheeler, SBI Swift and Magma Honda source changes. Production published version remains `a5c25ba9-4634-46a2-bf1a-1d0187df62b4`. IFFCO endorsement hold is portal branch code only.

**Next verification gate:** check full/focused GitHub CI on exact current HEAD (prior heads were superseded during commits), then original-PDF n8n draft webhook execution, negative successful-layout regression, canonical customer/vehicle identity, endorsement handling and controlled release. Do not merge/publish or run replay migration solely because standalone source checks pass.


## 2026-12-04 — Urgent backlog continuation: new NIA families, real n8n draft graph tests, and safe replay preparation

**User goal:** Stop accumulating Processing intakes while protecting canonical customer/vehicle/finance integrity. The prior UI showed 25 Motor items in Processing. This checkpoint covers **newly arrived** December 4 New India Assurance cases in addition to the original 21-case Motor backlog; do not confuse the categories.

### Fresh read-only production reconciliation (entire intake table, not just old 23)

- **25 Motor / automation Processing** currently: 12 `exception` with previous classification reasons plus 3 new NIA `nia_nia_registration_must_remain_unregistered` and 1 new NIA `nia_nia_untrained_vehicle_or_product_variant`, 3 exhausted `failed`, 2 `unsupported`, and 4 `duplicate` (see live queue; the exact grouping of source error rows is the source of truth). Four Motor source-verified canonical holds remain `in_review` / `verified`.
- Duplicate queue records are **not new policies**. Broader live review groups include 122 Motor `ready_for_review/duplicate`, 48 null-policy-type `ready_for_review/duplicate` and 25 null-policy-type `in_review/duplicate` (status counts may drift as operators work). Never “auto-onboard” duplicates into second canonical policies.
- The **four NIA new cases** are:
  - `C506B0` (original n8n run `4201`): registered Tata Signa 5532.S, 16/16 n8n original-PDF checks.
  - `5E6746` (`4202`): registered Tata Signa 4832.TK, 16/16.
  - `88FAE1` (`4203`): registered Tata Signa 5532.S, 16/16.
  - `F7DCB2` (`4204`/`4205`): Tata T.1921 UTLRA with printed **MP-22 partial RTO prefix**; **unregistered by design**, not a fabricated license plate; 16/16.
- Each of the four source PDFs contains matching printed mixed 18%/5% tax, NO separately charged owner-driver CPA, and a “none” owner-driver nominee. The existing `certifyNiaZeroChargedCpa` source proof (original PDF, line-item and tax-base checks) succeeded against the original texts with the adapter's five numeric premium fields. `n8n` raw `premium_components` also contains a non-numeric `tax_basis` explanation; pass only the typed numeric `{od,tp,net,gst,gross}` object to that certification function. The portal queue already reports `cpa_premium` in all four certified `field_keys`.
- All four were blocked not by extraction, but by old **limited canonical eligibility**: `assessNiaNamedAuthorityUnregisteredConversion` only admitted legacy unregistered AZURA/Intra V30, and the worker only normalized the manufacturer label `TATA MOTOR` to active master brand `TATA` under that old contract.

### NIA source-certified eligibility implementation

- `apps/web-portal/lib/policy-nia-additional-gcv-source.mjs` and `.d.mts` added in commits `43763a17e2faeff6b4b5ceb5544b7bf49654f1cd` and `6e67420d8f35f459f2cccf58f0b3a7b4e839b6f6`. Exact **registered Signa 4832.TK (46,000–49,000 capacity)**, **registered Signa 5532.S (53,000–57,000)** and **MP-22 unregistered T.1921 UTLRA (18,000–20,000)** only. Full MP-20 registered plates stay registered, MP-22 remains source-backed unregistered. Requires 16/16, zero warnings, printed evidence, valid chassis/engine, exact model family, year and dates, existing independent zero-charged-CPA source stamp and OD/TP/net/GST/gross arithmetic. NO global NIA/brand alias and no bypass of customer/ownership/finance booking gates.
- In-memory execution of the **exact saved GitHub helper** against original n8n extraction outputs `4201–4204`, with the independently source-certified zero CPA field and adapter's removal of the partial MP-22 number, returned `eligible:true` for all four. These are **eligibility/preflight inputs**, not canonical booking approvals.
- `apps/web-portal/lib/ai-policy-onboarding-queue-server.ts` updated in commit `2dac0f21cf4ddf2d28bfbc42095bd1f443b4d0a0`: retains old AZURA/Intra source contract; admits certified additional family separately; restricts exact `TATA MOTOR` → active `TATA` brand mapping to these certified models and suppresses generic NIA `booking_review_required` only if one of the certified contracts passes. The production master has active `Tata` rows (read-only checked). No automatic customer creation or owner change happens in the queue worker.
- `infra/policy-learning/motor-recovery/nia-additional-gcv-source.test.mjs` added (`dea2de2b5a640438b053b8cfa624f05210240c4a`) and focused CI registered (`c32c5d958888999cbcbd6daf9b1d08133fd86067`): registered+unregistered positive, wrong model/capacity, wrong RTO/plate, missing/incorrect zero CPA evidence, bad financials, duplicates, wrong insurer, unsupported brand and missing chassis negative fixtures.
- Chassis/engine token check tightened to fully anchored exact source tokens in commit `012f15c5cb5c955d0cd97ba96927d5f88fa9fb24`; revalidated all four original NIA source identifiers against that exact constraint (all matched).
- **CI repair:** Full web CI first failed on commit `012f15c5` because `apps/web-portal/scripts/ai-queue-transient-n8n-retry-regression.mjs` source-asserted the old string `const recognizedNiaTata=niaModelCertified`. Commit `f0a2ab561d9303457aac67c87996b41ab0f9d4f5` updated this regression to require BOTH old certified NIA contract and new extra contract without weakening source guards. Focused Motor CI passed on that new commit; full web CI needs fresh final check on the latest PR head.

### New n8n DRAFT graph-level tests using original native PDF text

- **No real external PDF download, webhook HTTP call, Supabase write, canonical policy booking, production workflow publish or live queue retry.** Tested the **actual saved local n8n DRAFT graph** with test trigger and HTTP download nodes pinned, and the `Read Policy PDF Text` node pinned to the unchanged native text captured from historical execution. This goes beyond standalone in-memory JS: real n8n IF routing, parser Code node and final wrapper Code node ran in new manual test executions, with synthetic test-only UUIDs and mock URL.
- Verified **test `4207` (original `4188`)**, **`4209` (`4187`)**, **`4210` (`4184`)**: United India Motorcycle TP candidate `ok:true`, exact **17/17**, 23 fields, `review_required:true`, `auto_finalize_allowed:false`.
- **`4211` (`4183`)**: United India bundled private car `ok:true`, **18/18**, 23 fields.
- **`4212` (`4185`)**: United India GCV replacement endorsement, **18/18 source checks** but deliberately `ok:false` with mandatory original-policy/vehicle replacement review. No second standalone policy.
- **`4213` (`4181`)**: Tata AIG bundled two-wheeler IMT17 `ok:true`, **18/18**; **`4214` (`4182`)**: SBI Swift Zxi+ `ok:true`, **20/20**; **`4215` (`4180`)**: Magma Honda source `ok:true`, **18/18**.
- Negative and legacy control: **`4216` (`4176`)** Tata AIG SAOD `ok:false`, original registration hold preserved; **`4217` (`4175`)** Magma `ok:false`, original fuel/registration holds preserved; **`4218` (`4174`)** ordinary IFFCO GCV `ok:true`, **18/18**, existing parser preserved; **`4219` (`4186`)** IFFCO endorsement `ok:false`, old full-policy parser fails as expected (the new **portal** source classifier holds it before this route when deployed).
- NIA existing published parser regressions: **`4220` (`4201`)** and **`4221` (`4204`)** `ok:true`, **16/16**, before applying new portal eligibility rules. These confirm new blockage is downstream, not NIA source parsing.
- **All 14 new manual n8n graph runs reported `status:success`**, which is not automatic booking, live webhook success, binary PDF validation or proof of canonical customer/ownership readiness.
- Saved DRAFT n8n `538ed128-3ca9-426e-b007-58369c4b4870`; published version still `a5c25ba9-4634-46a2-bf1a-1d0187df62b4`. Do not publish until web code and end-to-end release gate checked.

### Prepared exact-four NIA replay — not applied

- Created source-bound, service-only, audit-ledger migration `supabase/migrations/20261204110000_ai_nia_additional_gcv_source_replay.sql` in commit `6883ce0046be6d912b2d64f179938f27e5951ce9`. It **only defines** a one-time RPC `queue_nia_additional_gcv_source_replay_v1` and ledger. Migration alone does not requeue or book anything.
- RPC permits exactly the four suffixes with the two exact prior error codes and must have current document + matching storage path, 16/16 previous NIA checks, 1 prior worker attempt, no active lease, unassigned Motor automation, no final policy, no booking or canonical attempts, and certified CPA/chassis/engine field-keys. It requires `service_role`, an explicit reason `post_verified_nia_source_release`, and a unique ledger insertion before requeue. Original attempts/error are retained in audit.
- Read-only production SQL applying all the stated preconditions returned **exactly four qualifying rows**, one per suffix. **No migration/application or RPC invocation was made.**
- Added static safeguard test `infra/policy-learning/motor-recovery/nia-additional-gcv-replay.test.mjs` (`fb2070fef3b7902e685c5c79134483c54950b69c`), registered in focused Motor CI (`512d65580c2c5588c10b9fc4362bb98d8bdfdf81`). Recheck its check run before declaring it green.

### Exact next steps (fresh agent)

1. **Check CI on newest PR HEAD**; don't confuse canceled older full builds with green. If failure, read the exact GitHub job logs and fix only the failing contract. Old `recognizedNiaTata` textual assertion was updated already.
2. Review NIA helper against all four original source outputs including 16/16, independent CPA, manufacturer master; inspect final portal TypeScript and bundled app tests. The n8n draft/manual-pin tests above do **not** exercise external PDF download or live canonical booking.
3. Complete safe actual original-PDF signed-url webhook/binary path and portal response/booking preflight before publishing or merging. Do not reveal signed URLs or use fake refs for live booking.
4. Only after deploy verification, use the exact service-only NIA replay RPC **one intake at a time**, verify queue re-extraction, policy/customer/vehicle/finance ledger and idempotency before the next. Do not globally reset all exceptions or duplicate states.
5. Finish remaining Oriental/Magma/IFFCO/ICICI specific exceptions; four canonical identity/ownership holds and three exhausted diagnostic-worker cases still need independent recovery gates.
6. Non-Motor manual exclusions, source-uncertain CPA/fuel, duplicate policy records and replacement endorsements must never be forcibly booked.

**Production remains untouched in this checkpoint; branch PR #5482 is the only code change.**


### Follow-up: certified NIA queue diagnostic consistency

- Source-level audit found a separate diagnostic bug after the NIA extension: `finishClaim` would set queue state `verified` for newly certified Signa/T.1921, **but still write the OLD `nia_nia_registration_must_remain_unregistered` / `nia_nia_untrained_vehicle_or_product_variant` error code** because the `last_error_code` expression used only the legacy `niaReview` result.
- Commit `6f80654e122a58bd1481bba23ef293e5ea960ea8` now sets that NIA diagnostic only if **neither** the original nor the new source-certified preflight accepts the PDF. Commit `f83f17809eb8afda643fb610daf7c66cd84143e7` adds a source-guard assertion to the existing transient-NIA regression test. No original acceptance contract was weakened.
- The previous full web CI failure on `012f15c5` was caused by the old source-text assertion; commit `f0a2ab561d9303457aac67c87996b41ab0f9d4f5` corrected it to verify that both old NIA and new NIA families are explicitly guarded.
- The current code branch is still **draft and unmerged**, n8n published workflow is untouched, and the new NIA replay RPC is **prepared but not deployed or called**. Check *full and focused* CI on the final current HEAD after these docs changes, never rely on canceled prior builds.


## 2026-12-04 — Critical second-pass: canonical booking/handoff gap and newly arriving Motor records

**Why this appendix exists:** The initial four extra NIA layouts were correctly admitted in the queue, but this alone was insufficient for automatic booking. Source-verified records must also pass the final `Verify & Convert` admission AND canonical onboarding draft manufacturer mapping. Both independent downstream blockers have now been fixed in PR #5482. These changes are still **unreleased**.

### Final NIA conversion and canonical draft gate fixes

- `apps/web-portal/app/development/ai-policy-onboarding/actions.ts` previously called **only** `assessNiaNamedAuthorityUnregisteredConversion` (AZURA and Intra V30) in its `else if(nia)` final booking preflight, so newly source-certified Signa/T.1921 would be marked Verified by the queue then inevitably rejected by `Verify & Convert`. Commit `55531a91f556766841c1634947f7157cc199953f` now checks **both** the old exact source rule and `assessNiaAdditionalGcvSource`; accepts only when one independently passes. It leaves the existing `mapVerifiedNiaCommercialPremium`, signed current-PDF, identity, saved-draft, chassis/overlap, canonical `onboardPolicy` and finance safety gates unchanged. It never itself books a policy.
- `apps/web-portal/app/policy-intakes/handoff-actions.ts`: building the canonical draft ran `buildPolicyOcrOnboardingUpdate` with source make `TATA MOTOR`, while the active manufacturer master stores `Tata`. The generic source alias helper doesn't admit NIA (16/16 vs other insurers' 18/18), so the draft could remain with an unknown manufacturer. Commit `3303f7589fb50650bcb8b25969f31d32cfce3778` now maps **only the freshly prepared draft make** to the existing active `Tata` master **if** either fully source-certified NIA rule passes and the original source make is explicitly `TATA MOTOR`. It does NOT rewrite extracted PDF fields, change vehicle masters, infer another model or override customer ownership.
- Regression `infra/policy-learning/motor-recovery/nia-additional-gcv-source.test.mjs` expanded in commits `cf9980062315dc02d0329352770cfea96b7a9627` and `295a671200d13b380ff8d645db272ff04e4ea212` to check queue/final booking rule parity, preserved duplicate/customer/premium/ownership checks, and the source-certified handoff mapping to the real active master.
- A booking attempt remains **unauthorized** without the current signed PDF, canonical customer identity, current vehicle and coverage history, exact finance mapping, verified saved draft and atomic idempotency. Do not interpret this new eligibility as a guaranteed new policy.

### New production arrivals while working: 25 → 31 Processing Motor

Fresh read-only aggregate after the first checkpoint:
| Production Intake status | AI queue state | Count |
| --- | --- | ---: |
| Motor / automation / processing | exception | **20** |
| Motor / automation / processing | duplicate | **6** |
| Motor / automation / processing | failed | **3** |
| Motor / automation / processing | unsupported | **2** |
| **Motor processing total** | | **31** |

Other Motor rows: 4 `in_review / verified`, 4 `in_review / duplicate`, 2 `in_review / manual verified`, 1 `in_review / manual exception`, 122 `ready_for_review / duplicate`. These totals are as-of-query, **not** a permanent count. Duplicates MUST NOT create a second policy. Queue state `duplicate` in Processing should be surfaced as a duplicate/reconciliation item, not solved by pretending it is new business.

Six new Processing suffixes observed on December 4:
- `6C850A`: United India GCV **vehicle replacement endorsement**; production parser still picks the preceding zero accounting block. New draft handling tested on matching original source, but **must remain endorsement/manual canonical hold**, not fresh standalone booking. Historical n8n execution `4225` confirmed same source/product family.
- `11F1A8`, `1C6FAB`: New India queue classifies as **duplicate** with 16/16 source; n8n historical runs `4224`, `4223` show printed **partial MP-65** and unregistered Bharat Benz 2828C. Never force another canonical booking; duplicate linkage should be reviewed.
- `17BD3E`: New India `n8n_failed_checks__registration_complete`. n8n execution `4222` shows printed partial **RJ-02**, BharatBenz 5532T, and **0cc** in vehicle table with 55,000 GVW. RJ-02 is NOT a full registration, and **GVW is not cubic capacity**; no inferred registration or cc permitted. Requires separate source-certified product/vehicle family, correct capacity evidence and safe canonical mapping. The new Tata-only extra admission **does not** cover this unrelated BharatBenz family.
- `FD4D02`, `C5458C`: New India `n8n_failed_checks__registration_complete`; remain source-incomplete and need source-specific evidence investigation. Do not batch requeue or treat these as fully registered without printed plates.

### Environment / release integrity

- Read-only Vercel project `insureit_new` (project `prj_OLXA2UB1LwMd0UidP8MNa1O9MLuq`) latest production deployment was **READY** on main commit `4500f66ffbda2d45eb9208e509625adf64817828`; **NOT** the draft PR. Branch-specific Vercel deployment lookup returned none at inspection. Neither production web nor published local n8n `a5c25ba9-4634-46a2-bf1a-1d0187df62b4` is serving the new Motor changes.
- Verified production Vercel flags `INSUREIT_AI_QUEUE_ENABLED=true` and `INSUREIT_AI_AUTO_BOOKING_ENABLED=true` (never disclose operator credential values). Automation is already enabled; stale source/eligibility rules and identity holds, not an OFF switch, cause the accumulating cases.
- Local n8n DRAFT remains `538ed128-3ca9-426e-b007-58369c4b4870`, with fourteen saved graph-level *pin-data tests* `4207`, `4209-4221` reporting success for positive and negative source families. These tests simulate the external binary download and use historic original native PDF text; no genuine HTTP/webhook/binary end-to-end or booking claim has been made.
- **CI**: focused Motor `worker-diagnostics` passed after the new NIA queue/final action/handoff assertions; full web `regressions, typecheck, lint and build` was still in progress on code commit `295a671200d13b380ff8d645db272ff04e4ea212` when checked. Check latest HEAD status after this documentation commit; prior runs are often auto-canceled when newer commits are pushed.

**Next agent priority:** 1. Verify full/focused CI final exact PR head. 2. Real signed-URL/binary HTTP end-to-end and portal current PDF preflight, especially NIA registered vs MP-22 unregistered. 3. Controlled code deploy with n8n candidate activation only after gating. 4. Apply exact-four NIA audit migration and replay one intake at a time after worker release; keep 21 older Motor holds separate. 5. Source-verify new BHARATBENZ RJ-02/other partial-prefix cases, diagnose four canonical holds and three exhausted workers. 6. Reconcile duplicates against existing registered policy rather than create extra policies. No automatic policy was finalized by the assistant in this checkpoint.


## 2026-12-04 follow-through — initial live release and exact NIA handoff incident

**Release completed:** PR #5482 was merged to main as `6bde8fd940a57475ea6fde76a9d5d38087fcad77`. A Vercel production deployment was manually built from this **exact** SHA because project Ignored Build Step normally runs `exit 0` and skips Git-triggered builds. The explicitly overridden one-deployment build `dpl_6qjpvR6KoJ88JncMgw6yULS6NDtr` was READY, and Vercel attached `portal.insureit.in` to it. Original source PDF download/validation nodes were unchanged; n8n workflow `0uGscm0WUegvxa6V` was published to tested draft version `538ed128-3ca9-426e-b007-58369c4b4870`, preserving previous `a5c25ba9-4634-46a2-bf1a-1d0187df62b4` for rollback.

**Database schema migration completed, no mass replay:** `20261204095000_motor_worker_diagnostic_replay_guard.sql` and `20261204110000_ai_nia_additional_gcv_source_replay.sql` were applied with service-role-only RPCs and RLS-enabled immutable replay audits. Three exhausted worker records `2A31F2`, `8D97D4`, `53C0E4` remain untouched. Source uncertain and duplicate intakes were not forced into new policies.

**One live NIA replay, with terminal booking-stage failure (DO NOT REPEAT original attempt):**
- NIA registered Tata Signa 4832.TK intake `cfa26e42-e25b-4e62-be6e-38daad0d6bd8` (suffix `5E6746`) was safely requeued ONCE through `queue_nia_additional_gcv_source_replay_v1`. A single audited original-document re-evaluation passed 16/16 and moved `exception` → `verified` with no last error.
- The automatic canonical booking worker attempted the verified record. Its `prepareVerifiedN8nIntakeHandoff` recalculated queue state using **only** the old `assessNiaNamedAuthorityUnregisteredConversion` (AZURA / Intra), not the new source-certified `assessNiaAdditionalGcvSource` (registered Signa/T.1921). It **demoted** the current source back to `exception`, code `booking_review_required`, `last_error_code=nia_registration_must_remain_unregistered`. The original booking ledger is terminal `review_required` / `canonical_booking_review`, exact document/fingerprint, no policy, one saved draft, no other canonical recovery, no linked policy document.
- **No policy created or booked. Do not clear/reset original booking attempt.** Other three NIA `C506B0`, `88FAE1`, `F7DCB2` are still original exceptions and have NOT been requeued.

**Follow-up PR #5495** `fix/nia-certified-handoff-recovery-20261204`:
- `apps/web-portal/app/policy-intakes/handoff-actions.ts`: add the independently certified additional NIA family to **all three** missed handoff steps: verified empty-source fill eligibility, `markFreshParseForReview` queue readiness, and exact-source NIA premium/zero charged CPA split. Preserve old contract and all source, customer/vehicle/duplicate/finance/OTP controls.
- `apps/web-portal/lib/ai-policy-auto-booking-server.ts` and new `supabase/migrations/20261204131500_ai_nia_handoff_canonical_once.sql`: service-only, exact-one UUID, immutable separate canonical recovery ledger, gate to fresh source, saved draft/current document/fingerprint, exact terminal prior booking result, no policy/conflicting recovery. Only when installed after web release, cron claims the one previous failed case and invokes the existing canonical `convertVerifiedAiIntake` with fresh checks, finishing new ledger once. The original attempt remains unchanged. **This migration is not yet deployed at this checkpoint.**
- Regression tests `nia-handoff-parity.test.mjs` and `nia-handoff-once.test.mjs` verify source admission, queue parity, canonical CPA split, proper booking fail-closed guards.
- The full portal CI also uncovered an **unrelated baseline report export test** that expected a direct `loadManagementPack(profile,...)` call while the existing route correctly protects `archived?.pack ?? await loadManagementPack(profile,...)`. Test updated to assert unchanged scope and snapshot protections, with **no report code or permissions changes**. Check full CI on newest head; do not assume it green from focused tests.

**Next operator progression:** green PR #5495 full CI → merge exact reviewed head → force Vercel build at merged SHA using one-deployment `commandForIgnoringBuildStep=exit 1` → verify `portal.insureit.in` alias and runtime → apply new exact-NIA canonical recovery migration → let standard auto-book cron claim **only** `5E6746` once; reconcile policy/customer/vehicle/finance ledger and date/ownership before proceeding with other NIA source replays. If it stops in real identity/coverage review, preserve hold and document reason; no fabricated policy. Three NIA untouched remain queued for controlled separate source-rule re-evaluation; three exhausted diagnostic worker cases remain separate.

Current claims are not evidence that **all** Motor exceptions can be auto-booked: duplicates, source-unverified registration/CPA, replacement endorsements and ownership conflicts remain rightly non-bookable until verified.
